-- HearMe initial schema (Phase 1).
-- Every child profile is shared with its members (owner / editor / viewer) through
-- profile_members; all child data is protected by row-level security on profile membership.

create type public.language as enum ('ru', 'es', 'en');
create type public.member_role as enum ('owner', 'editor', 'viewer');
create type public.rule_position as enum ('any', 'start', 'middle', 'end');

-- ---------------------------------------------------------------------------
-- Profiles and membership
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  avatar text not null default '🙂' check (char_length(avatar) between 1 and 16),
  birth_year smallint check (birth_year between 1990 and 2100),
  languages public.language[] not null default '{ru,es}' check (cardinality(languages) between 1 and 3),
  default_language public.language not null default 'ru',
  pin_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint default_language_is_spoken check (default_language = any (languages))
);

create table public.profile_members (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null,
  created_at timestamptz not null default now(),
  primary key (profile_id, user_id)
);
create index profile_members_user_idx on public.profile_members (user_id);

-- Security definer so policies can check membership without recursive RLS evaluation.
create function public.is_profile_member(
  p_profile_id uuid,
  p_roles public.member_role[] default '{owner,editor,viewer}'
) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profile_members m
    where m.profile_id = p_profile_id and m.user_id = auth.uid() and m.role = any (p_roles)
  );
$$;
revoke execute on function public.is_profile_member from public, anon;
grant execute on function public.is_profile_member to authenticated;

create function public.add_profile_owner() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profile_members (profile_id, user_id, role)
  values (new.id, new.owner_user_id, 'owner');
  return new;
end;
$$;
create trigger profiles_add_owner after insert on public.profiles
  for each row execute function public.add_profile_owner();

create function public.set_updated_at() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Child data (all rows belong to one profile)
-- ---------------------------------------------------------------------------

create table public.concepts (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  category text,
  image_path text,
  created_at timestamptz not null default now(),
  unique (id, profile_id)
);

create table public.vocabulary_entries (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  concept_id uuid,
  language public.language not null,
  target_text text not null check (char_length(btrim(target_text)) between 1 and 200),
  child_pronunciation_text text check (char_length(child_pronunciation_text) <= 200),
  is_favorite boolean not null default false,
  usage_count integer not null default 0 check (usage_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, profile_id),
  -- Composite keys keep linked rows inside the same profile.
  foreign key (concept_id, profile_id) references public.concepts (id, profile_id) on delete set null (concept_id)
);
create trigger vocabulary_entries_updated_at before update on public.vocabulary_entries
  for each row execute function public.set_updated_at();

create table public.recordings (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  vocabulary_entry_id uuid,
  language public.language,
  audio_path text not null,
  mime_type text,
  duration_ms integer check (duration_ms >= 0),
  transcript_verbatim text,
  created_at timestamptz not null default now(),
  unique (id, profile_id),
  foreign key (vocabulary_entry_id, profile_id)
    references public.vocabulary_entries (id, profile_id) on delete set null (vocabulary_entry_id)
);

create table public.substitution_rules (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  from_phoneme text not null check (char_length(from_phoneme) between 1 and 4),
  -- Empty string = the sound is dropped.
  to_phoneme text not null default '' check (char_length(to_phoneme) <= 4),
  position public.rule_position not null default 'any',
  -- Empty array = applies to all languages.
  languages public.language[] not null default '{}',
  source text not null default 'manual' check (source in ('manual', 'suggested')),
  hits integer not null default 0 check (hits >= 0),
  misses integer not null default 0 check (misses >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.utterances (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  recording_id uuid,
  languages public.language[] not null default '{}',
  language_hint public.language,
  transcript_verbatim text,
  candidates jsonb not null default '[]',
  chosen_text text,
  chosen_segments jsonb,
  chosen_entry_id uuid,
  was_corrected boolean not null default false,
  session_id uuid,
  created_at timestamptz not null default now(),
  foreign key (recording_id, profile_id)
    references public.recordings (id, profile_id) on delete set null (recording_id),
  foreign key (chosen_entry_id, profile_id)
    references public.vocabulary_entries (id, profile_id) on delete set null (chosen_entry_id)
);

create table public.quick_phrases (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  concept_id uuid,
  language public.language not null,
  text text not null check (char_length(btrim(text)) between 1 and 200),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (concept_id, profile_id) references public.concepts (id, profile_id) on delete set null (concept_id)
);

create index concepts_profile_idx on public.concepts (profile_id);
create index vocabulary_entries_profile_idx on public.vocabulary_entries (profile_id, language);
create index recordings_profile_idx on public.recordings (profile_id);
create index substitution_rules_profile_idx on public.substitution_rules (profile_id);
create index utterances_profile_idx on public.utterances (profile_id, created_at desc);
create index quick_phrases_profile_idx on public.quick_phrases (profile_id, sort_order);

-- ---------------------------------------------------------------------------
-- Privileges and row-level security
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;

alter table public.profiles enable row level security;
alter table public.profile_members enable row level security;

grant select, insert, delete on public.profiles to authenticated;
-- owner_user_id and pin_hash cannot be changed through the API.
grant update (display_name, avatar, birth_year, languages, default_language) on public.profiles to authenticated;
grant select on public.profile_members to authenticated;

-- The owner check lets "insert ... returning" see the new row before the trigger adds membership.
create policy "members read profiles" on public.profiles for select to authenticated
  using (owner_user_id = (select auth.uid()) or public.is_profile_member(id));
create policy "users create own profiles" on public.profiles for insert to authenticated
  with check (owner_user_id = (select auth.uid()));
create policy "editors update profiles" on public.profiles for update to authenticated
  using (public.is_profile_member(id, '{owner,editor}'))
  with check (public.is_profile_member(id, '{owner,editor}'));
create policy "owners delete profiles" on public.profiles for delete to authenticated
  using (public.is_profile_member(id, '{owner}'));

create policy "members read memberships" on public.profile_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_profile_member(profile_id));

do $$
declare
  t text;
begin
  foreach t in array array['concepts', 'vocabulary_entries', 'recordings', 'substitution_rules', 'utterances', 'quick_phrases']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "members read" on public.%I for select to authenticated using (public.is_profile_member(profile_id))', t);
    execute format(
      'create policy "editors insert" on public.%I for insert to authenticated with check (public.is_profile_member(profile_id, ''{owner,editor}''))', t);
    execute format(
      'create policy "editors update" on public.%I for update to authenticated using (public.is_profile_member(profile_id, ''{owner,editor}'')) with check (public.is_profile_member(profile_id, ''{owner,editor}''))', t);
    execute format(
      'create policy "editors delete" on public.%I for delete to authenticated using (public.is_profile_member(profile_id, ''{owner,editor}''))', t);
  end loop;
end;
$$;

-- Live sync between a family's devices.
alter publication supabase_realtime add table
  public.profiles, public.concepts, public.vocabulary_entries, public.substitution_rules, public.quick_phrases;

-- ---------------------------------------------------------------------------
-- Storage: private buckets, objects stored under "<profile_id>/..."
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('recordings', 'recordings', false, 5242880, array['audio/webm', 'audio/mp4', 'audio/m4a', 'audio/aac', 'audio/ogg', 'audio/wav']),
  ('images', 'images', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

create function public.storage_profile_id(object_name text) returns uuid
language sql immutable set search_path = ''
as $$
  select case
    when split_part(object_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then split_part(object_name, '/', 1)::uuid
  end;
$$;

create policy "members read child files" on storage.objects for select to authenticated
  using (bucket_id in ('recordings', 'images') and public.is_profile_member(public.storage_profile_id(name)));
create policy "editors upload child files" on storage.objects for insert to authenticated
  with check (bucket_id in ('recordings', 'images') and public.is_profile_member(public.storage_profile_id(name), '{owner,editor}'));
create policy "editors update child files" on storage.objects for update to authenticated
  using (bucket_id in ('recordings', 'images') and public.is_profile_member(public.storage_profile_id(name), '{owner,editor}'));
create policy "editors delete child files" on storage.objects for delete to authenticated
  using (bucket_id in ('recordings', 'images') and public.is_profile_member(public.storage_profile_id(name), '{owner,editor}'));
