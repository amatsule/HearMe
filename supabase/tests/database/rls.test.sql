begin;
select plan(13);

-- Two caregivers from different families.
insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'parent-a@test.local', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'parent-b@test.local', 'authenticated', 'authenticated');

-- Parent A creates a profile.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}', true);

insert into public.profiles (id, display_name, languages, default_language)
values ('cccccccc-0000-4000-8000-000000000003', 'Child A', '{ru,es}', 'ru');

select is(
  (select role::text from public.profile_members where profile_id = 'cccccccc-0000-4000-8000-000000000003'),
  'owner', 'creator becomes owner automatically');

select is(
  (select owner_user_id::text from public.profiles where id = 'cccccccc-0000-4000-8000-000000000003'),
  'aaaaaaaa-0000-4000-8000-000000000001', 'owner_user_id defaults to the current user');

insert into public.vocabulary_entries (profile_id, language, target_text)
values ('cccccccc-0000-4000-8000-000000000003', 'ru', 'дом');
select is((select count(*)::int from public.vocabulary_entries), 1, 'owner can add vocabulary');

select throws_ok(
  $$ insert into public.profiles (display_name, owner_user_id) values ('Fake', 'bbbbbbbb-0000-4000-8000-000000000002') $$,
  '42501', null, 'cannot create a profile for another user');

select throws_ok(
  $$ update public.profiles set owner_user_id = 'bbbbbbbb-0000-4000-8000-000000000002' $$,
  '42501', null, 'owner_user_id cannot be changed');

select throws_ok(
  $$ insert into public.profiles (display_name, languages, default_language) values ('X', '{ru}', 'es') $$,
  '23514', null, 'default language must be one of the profile languages');

-- Parent B must not see or change Parent A's child.
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","role":"authenticated"}', true);

select is((select count(*)::int from public.profiles), 0, 'other family cannot see the profile');
select is((select count(*)::int from public.vocabulary_entries), 0, 'other family cannot see vocabulary');
select is((select count(*)::int from public.profile_members), 0, 'other family cannot see memberships');

update public.profiles set display_name = 'Hacked';
delete from public.vocabulary_entries;

select throws_ok(
  $$ insert into public.vocabulary_entries (profile_id, language, target_text)
     values ('cccccccc-0000-4000-8000-000000000003', 'ru', 'x') $$,
  '42501', null, 'other family cannot add vocabulary');

-- Back to Parent A: nothing was changed by Parent B.
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((select display_name from public.profiles), 'Child A', 'update by other family had no effect');
select is((select count(*)::int from public.vocabulary_entries), 1, 'delete by other family had no effect');

-- Anonymous visitors get nothing.
reset role;
set local role anon;
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anonymous users have no access');

select * from finish();
rollback;
