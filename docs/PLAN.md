# HearMe — Development Plan (DRAFT v0.5)

> Status: draft for review. v0.5 includes the decisions from review rounds 1–4
> (section 0). The remaining open questions are in section 12.
> Working title was "MyVoice".

## 0. Decisions so far

| # | Topic | Decision |
|---|---|---|
| D1 | Languages | MVP supports **Russian (home) and Spanish (school)**. English and other languages come later. The design is multilingual from day one. |
| D2 | Primary user | **The child operates the phone himself**: he speaks, picks the right word and corrects it. |
| D3 | Backend platform | **Supabase** (EU region) |
| D4 | AI provider | **Google Gemini API**, paid through the ~$10/month Google Cloud credits that come with **Google AI Pro**. It sits behind a provider interface so OpenAI or others can be added later. |
| D5 | Example sound pattern | He says **"к" instead of "д"** (/d/ → /k/), for example *дом → "ком"*, *дай → "кай"*, and possibly *dame → "kame"* in Spanish. |
| D6 | Rollout | **Family pilot first**, then a closed beta with other families |
| D7 | Platform | **Installable web app (PWA)** first. A native app (Capacitor) comes in a later phase. |
| D8 | Child | **10 years old, reads well in Russian and Spanish, types with support.** The UI leads with text and uses pictures as a helper. The design should feel age-appropriate, not babyish. Correction relies on typing with strong word prediction. |
| D9 | Device | **iPhone 14 Pro Max, latest iOS** → the main target is an **iOS Safari PWA** (added to the Home Screen). All current Safari PWA features are available. Android/Chrome is a secondary target. |
| D10 | Code-switching | He **sometimes mixes Russian and Spanish in one sentence**. The pipeline, data model and text-to-speech must handle mixed-language utterances (see section 4). |
| D11 | Source control & CI | **Private GitHub repository** with **GitHub Actions** for CI. The PWA deploys to Vercel through its GitHub integration. |
| D12 | Name | **HearMe** (repo: `hearme`). Taglines: *"HearMe — я тебя понял"* / *"HearMe — te entiendo"*. ⚠️ An existing App Store app already uses "HearMe.app" (emotional wellness). Keep "HearMe" for the pilot PWA, and settle on a unique store name (e.g. *HearMe Talk*) and domain before the beta or Phase 7. |

## 1. Vision

HearMe helps a child with a speech sound disorder be understood by other people.
The child speaks into a phone in Russian or Spanish. The app works out what he meant,
lets him confirm it with one tap, and then shows it in large text and says it aloud
in a clear voice.

The app learns from him. Caregivers build a personal dictionary in both languages.
The app records which sounds he replaces, such as /d/ → /k/. An LLM uses these
patterns, his confirmed history and the conversation context to also guess words
that are not in the dictionary yet.

## 2. Users and roles

| Role | Description | Main device |
|---|---|---|
| **Child (speaker)** | Main user of the phone app. Speaks, picks or corrects the interpretation, and plays it to the listener. Uses a large-button, text-first UI and has no login of his own (the device stays signed in to the caregiver's account). | Phone / tablet |
| **Caregiver** (account owner) | Creates the account and child profiles, manages the dictionary and patterns, reviews history | Computer (browser) + phone |
| **Listener** | Teacher, classmate or relative. Reads the screen or hears the voice output. | No account |
| *Later:* family member, therapist | Invited to a profile with limited rights | Browser |

## 3. MVP scope

### In scope
1. **Accounts (invite-only for the pilot)**: email login (magic link or password) and
   password reset. Public sign-up stays off until the beta.
2. **Child profiles**: name, avatar, birth year, **languages** (`ru`, `es`) and a default
   language. One account can manage several children.
3. **Bilingual personal dictionary** (managed mainly in the browser):
   - A word or phrase, its **language**, a category and an optional picture. The picture
     makes cards quicker to scan.
   - **Linked translations**: one "concept" (💧) can have labels in several languages
     (*вода* / *agua*). It shares one picture and appears in both languages.
   - Audio samples of how he says it, plus an optional written pronunciation ("ком" for *дом*).
4. **Sound substitution rules**, stored at the sound level:
   - Example: `/d/ → /k/`, position: any, languages: all.
   - Rules can apply to all languages or only to one.
   - The app suggests new rules from confirmed corrections.
5. **Speak & Translate (child UI)**:
   - Language switch 🇷🇺 / 🇪🇸 / **auto (default)**. Auto mode detects the language
     per word, so mixed sentences work. Picking a flag is only a hint for when
     detection goes wrong, for example a quick switch to 🇪🇸 at school.
   - **Hold to talk**, then **up to 3 candidate cards**. Each card shows large text first,
     with a small picture if one exists.
   - **Tap a card to hear it** quietly, then press ✓ to show it full screen and speak it
     aloud to the listener.
   - ✗ "Not this one" opens **"Fix it"**: more candidates, then a **text field with a
     prediction bar**. The bar suggests his own dictionary words first, then
     LLM-completed words and phrases from the first 1–2 letters, using his sound rules,
     so typing "ко…" also offers "дом". A category picture grid is the fallback. Every
     correction is saved as a learning example.
   - **Edit before speaking**: he can change one word of a candidate phrase (tap the word,
     then pick an alternative) instead of retyping the whole phrase.
6. **Quick phrases board**: a picture grid in each language ("Я хочу пить", "Quiero ir al baño").
   It works without speech recognition.
7. **Child mode lock**: settings and the dictionary editor are behind a caregiver PIN.
8. **Sync across devices**: data lives in Supabase and changes appear on all signed-in
   devices within seconds.
9. **History review** (browser): every utterance with its audio, recognised text and
   chosen meaning. A caregiver can confirm or fix it.
10. **UI languages**: the child UI uses Russian or Spanish (following the selected
    language) with icons. The caregiver UI is in Russian and English. The app is
    set up for translation (i18n) from the start.

### Out of scope (later)
- Native store apps (Capacitor), offline recognition, continuous listening
- English and more languages. Only translation files and model prompts are needed, not a redesign.
- Therapist and family invitations, sharing between families
- Custom or fine-tuned speech models

## 4. Translation pipeline

```
 hold-to-talk                                      Supabase Edge Function "interpret"
 ┌─────────┐ audio+lang ┌────────────────────────────────────────────────────────────────┐
 │  Child  │──────────▶│ 1. Gemini (audio in): VERBATIM transcription – "write exactly    │
 │  phone  │            │    what you hear, do not correct" (+ detected language)          │
 └────▲────┘            │ 2. Candidate generation (deterministic):                          │
      │                 │    – reverse his sound rules (ком → дом, кай → дай)               │
      │                 │    – phonetic/fuzzy match vs. his dictionary (both languages)      │
      │                 │ 3. Gemini re-ranking (text): raw transcription + candidates +       │
      │                 │    rules + recent confirmed examples (few-shot) + last utterances   │
      │                 │    → JSON: top-3 {text, segments[{text, lang}], confidence}         │
      │   top-3 cards   └────────────────────────────────────────────────────────────────┘
      └──────────────────────────────────┘
 ✓ / correction ──▶ utterances log ──▶ rule statistics & few-shot examples (learning loop)
```

Key design points:
- **Verbatim first, interpret second.** Speech models tend to "fix" unclear speech into
  other real words, which hides his actual sounds. So step 1 asks for a literal
  transcription, and the interpretation is done explicitly in steps 2–3. Phase 0 tests
  whether a single combined Gemini call (audio in, interpretation out) works just as well.
  It would be faster and cheaper.
- **Mixed-language sentences (code-switching)**: Gemini returns each candidate as
  **language segments**, for example
  `[{"text":"Я хочу","lang":"ru"},{"text":"el bocadillo","lang":"es"}]`.
  - Candidate matching and the prediction bar search both languages at once.
  - Sound rules apply to each segment according to that segment's language.
  - **Text-to-speech speaks segment by segment** with the matching voice (ru-RU or es-ES),
    so each part is pronounced correctly.
  - The language switch only adds a hint to the prompt. It never blocks the other language.
- **Sound rules work on phonemes**, not letters. That way the /d/→/k/ rule works for
  Cyrillic and Latin script alike. For the MVP, simple per-language letter-to-sound
  tables are enough for Russian and Spanish, since both are spelled close to how they sound.
- **No model training in the MVP.** The app "learns" through data: his rules, his
  dictionary and his confirmed examples are added to the prompt.
- **Provider interface** `SpeechInterpreter` with a `GeminiInterpreter` implementation.
  An `OpenAIInterpreter` can be added later without changing the app.

## 5. Architecture & tech stack

| Layer | Choice |
|---|---|
| Frontend | React + TypeScript + Vite, PWA (vite-plugin-pwa), Tailwind + shadcn/ui, i18next |
| Data fetching / sync | supabase-js + TanStack Query + Supabase Realtime |
| Auth | Supabase Auth (email magic link / password). Invite-only for the pilot. |
| Database | Supabase Postgres (EU, Frankfurt) + Row Level Security |
| Files (audio, pictures) | Supabase Storage (private buckets, signed URLs) |
| Server logic | Supabase Edge Functions (TypeScript/Deno). This keeps the Gemini key secret and enforces rate limits. |
| AI (speech + LLM) | Gemini **Interactions API** (`@google/genai`). Candidates: `gemini-3.5-flash-lite` (cheapest) and `gemini-helium` (stronger); Phase 0 picks one. Audio input supports ru/es and iOS `audio/m4a`. Paid tier, using AI Pro Cloud credits, with `store: false`. |
| Text-to-speech | Browser Web Speech API (ru-RU / es-ES voices) in the MVP, one utterance per language segment. Cloud TTS later if the voice quality is poor on his phone. |
| Audio capture | MediaRecorder API (works in iOS Safari and Android Chrome PWAs) |
| Hosting | Vercel (static PWA, GitHub integration with preview deployments per pull request) + Supabase |
| Quality | ESLint/Prettier, Vitest, Playwright end-to-end tests (incl. the **WebKit** engine) + manual tests on his iPhone |
| Source control / CI | Private GitHub repo, GitHub Actions (lint, type-check, test, Supabase migration check), Dependabot. Secrets are stored in GitHub/Vercel/Supabase secrets and never committed. |

### iPhone (iOS Safari PWA) considerations
| Topic | Plan |
|---|---|
| Install | Safari → Share → "Add to Home Screen". The app shows a one-time install guide on first visit. |
| Microphone | `getUserMedia` works in Home Screen PWAs. Recording starts only on a tap (user gesture). We handle iOS asking for microphone permission again by showing a clear hint. |
| Audio format | Safari's MediaRecorder records **`audio/mp4` (AAC)**, not WebM. Gemini accepts it as `audio/m4a`, so no conversion is needed. Phase 0 confirms this with real recordings. |
| Text-to-speech | iOS includes Russian and Spanish voices. A setup tip tells the parent to download the **"Enhanced" voices** (Settings → Accessibility → Spoken Content) for much clearer output. We test whether the **ring/silent switch** mutes speech, and if so show a "turn the sound on" hint. |
| Storage | When installed to the Home Screen, local data persists. All real data lives in Supabase anyway, so only a cache is kept locally. |
| Screen | Supports the safe-area insets (notch / Dynamic Island), large hit targets (≥ 56 px), Dynamic Type-friendly font sizes and a dark mode. |

Monorepo layout (proposal):
```
apps/web            PWA (child UI + caregiver UI)
supabase/migrations SQL schema + RLS policies
supabase/functions  interpret, suggest-rules, export-data
packages/core       shared types, phoneme tables, candidate generator (unit-tested)
tools/spike         Phase 0 evaluation scripts
```

## 6. Data model (v1)

```
profiles             id, owner_user_id, display_name, avatar_url, birth_year,
                     languages text[] ('ru','es'), default_language, pin_hash, created_at
profile_members      profile_id, user_id, role (owner|editor|viewer)
concepts             id, profile_id, image_url, category                 -- language-neutral meaning
vocabulary_entries   id, profile_id, concept_id (nullable), language, target_text,
                     child_pronunciation_text, is_favorite, usage_count, created_at
recordings           id, profile_id, vocabulary_entry_id (nullable), language, audio_path,
                     duration_ms, transcript_verbatim, created_at
substitution_rules   id, profile_id, from_phoneme, to_phoneme, position (any|start|middle|end),
                     languages text[] (empty = all), source (manual|suggested),
                     hits, misses, active
utterances           id, profile_id, recording_id, languages text[], language_hint,
                     transcript_verbatim, candidates jsonb (incl. segments), chosen_text,
                     chosen_segments jsonb, chosen_entry_id, was_corrected,
                     session_id, created_at
quick_phrases        id, profile_id, concept_id (nullable), language, text, sort_order
```
RLS rule: a user can access rows only for profiles where they are listed in `profile_members`.

## 7. Screens

**Phone: child mode (default after login)**
1. **Speak**: flag switch 🇷🇺/🇪🇸/auto, a big microphone button, the last spoken phrase,
   and a ⭐ button to the quick phrases board.
2. **Choose**: up to 3 large text-first cards with small pictures. Tap = hear it,
   ✓ = say it, ✗ = fix it, and tapping a single word lets him swap it.
3. **Say it**: the chosen text in full screen, large and high-contrast, spoken aloud,
   with "repeat" and "back" buttons. The phone can be turned toward the listener.
4. **Fix it**: a text field with the prediction bar (his dictionary + LLM). The category
   picture grid is the fallback.
5. **Quick phrases** grid.

**Browser: caregiver mode (PIN on phone, normal login on desktop)**
1. Login and invite acceptance
2. Profiles: languages, default language and PIN
3. Dictionary: a table per language, linked translations, pictures, recording samples,
   CSV import, and a starter word pack (about 100 core words in ru and es)
4. Sound rules: editor, suggested rules, and hit/miss statistics
5. History review and accuracy dashboard (per language)
6. Settings: TTS voice and speed, privacy, export, delete

## 8. Privacy & safety

- A child's voice is **sensitive personal data under GDPR**. Requirements:
  - Explicit caregiver consent screen. A privacy notice is needed before the beta.
  - Supabase in an EU region, private storage buckets and RLS on every table.
  - **Gemini paid tier only.** The free tier of AI Studio may use data to improve Google's
    models, so it must not be used. Before the beta with other families, consider
    **Vertex AI in an EU region**, which offers data residency. The same credits apply there.
  - The Interactions API **stores requests for 55 days by default**. Every call sends
    `store: false` so the child's audio is not kept.
  - Export and delete for a recording, a profile or the whole account. Configurable
    audio retention, for example deleting raw audio after 90 days while keeping the text pairs.
- The API key is used only inside Edge Functions. Each profile has rate limits and a
  monthly cost cap so usage stays within the credits.
- Disclaimer: the app is a communication aid, not a medical or therapy device.

## 9. Cost estimate (pilot)

- Supabase **Free** tier is enough for the pilot. Upgrade to Pro ($25/month) for the beta
  for backups and no pausing.
- Gemini: each utterance is a few seconds of audio (32 tokens/second) plus about 1.5k
  tokens of prompt and a few hundred output tokens. At 100 utterances a day
  (December 2026 prices):
  - `gemini-3.5-flash-lite` ($0.30 / $2.50 per 1M tokens): about $0.0013 per utterance,
    **about $4/month**, within the $10 AI Pro credits.
  - `gemini-helium` ($1.50 / $7.50): about $0.005 per utterance, **about $15/month**,
    above the credits.
  - Phase 0 measures the real cost, and a cost cap enforces the limit.
- Hosting the PWA on Vercel: free (Hobby) tier. GitHub private repo and Actions: free tier.

## 10. Delivery plan

| Phase | Goal | Main deliverables | Est.* |
|---|---|---|---|
| **0. Feasibility spike** ✅ *done 2026-12-20* | Prove that the AI understands *him* in ru and es | A simple recording page **opened on his iPhone**, plus a script. Record about 40 words **and short phrases** in **each** language, plus about **10 mixed ru+es sentences**. Check that iOS `audio/mp4` is accepted by Gemini. Compare: (A) one Gemini call with audio in and interpretation out, (B) verbatim transcription + rules + Gemini re-ranking, (C) optionally a phoneme model (wav2vec2-xlsr IPA). Measure top-1 and top-3 accuracy, latency and cost per language. Write a decision report. | 1 wk |
| **1. Foundation** ✅ *built 2026-12-20, cloud deploy pending* | Accounts, profiles, sync | Private GitHub monorepo, GitHub Actions CI, Vercel deploy, PWA shell, i18n (ru/es/en), Supabase project (EU), schema + RLS, invite-only login, profile management, deployment to a test URL | 1–2 wk |
| **2. Dictionary** | Caregivers can build the database | Bilingual dictionary editor, concepts/translations, pictures, audio samples, CSV import + starter pack, sound-rule editor | 1–2 wk |
| **3. Speak & Translate** | Core value | `interpret` Edge Function (chosen approach from Phase 0), child UI (speak, choose, say it, fix it), language switch, TTS, quick phrases, PIN lock | 2 wk |
| **4. Learning loop** | Improves with use | Utterance log, correction flow, history review, rule suggestions and statistics, few-shot example selection, accuracy dashboard | 1–2 wk |
| **5. Pilot hardening** | Daily family use | Consent/export/delete, cost caps, poor-network UX, error states, Playwright (WebKit) tests + a checklist on his iPhone, TTS voice setup guide, accessibility check. **Pilot starts.** | 1 wk |
| **6. Closed beta** *(after the pilot)* | Other families | Invite codes, privacy policy and terms, consider moving to Vertex AI EU, feedback form, Supabase Pro, monitoring | 1–2 wk |
| **7. Native app** *(later)* | App stores | Capacitor wrapper, native audio, push notifications, store listings | 2+ wk |

\*Rough estimates for one developer working part-time with AI-assisted coding.

Phase 0 is a go/no-go gate. If approaches A and B are not accurate enough, we try the
phoneme model or matching against his own recordings before building Phases 3–4.

### Phase 0 interim results (Russian + Spanish, 80 words/phrases, 2026-12-20)

Approach B (verbatim transcription → rule-based candidates → re-ranking) with his full sound profile:

| Model | ru top-1 / top-3 | es top-1 / top-3 | Latency | Est. cost / month (100/day) |
|---|---|---|---|---|
| **gemini-3.5-flash-lite** | 73 % / 95 % | 88 % / 95 % | **1.7 s** | **$2.8** |
| gemini-helium | 80 % / 90 % | 88 % / 95 % | 4.3 s | $21.9 |
| helium (listen) + flash-lite (re-rank) | 83 % / 95 % | 75 % / 90 % | 2.8 s | $10.0 |

Approach A (one call with audio + vocabulary) reached at most 75 % / 88 %. Without a
vocabulary (A0) accuracy was about 50 %.

Findings:
- **Decision candidate: approach B with gemini-3.5-flash-lite.** It meets every pilot
  target (≥ 60 % top-1, ≥ 80 % top-3, ≤ 3 s, within the AI Pro credits). gemini-helium
  is not better enough to justify 8× the cost and 2.5× the latency. It could serve as an
  optional "try harder" fallback after ✗.
- **The sound profile and the rule-aware matcher matter most.** Accuracy roughly doubled
  for flash-lite (38 % → 80 % top-1) through the full profile and matching improvements:
  several alternatives per sound, dropped sounds, near-match for similar vowels, and
  Spanish words transcribed in Cyrillic. The model choice mattered less.
- His substitutions are **the same in both languages**, so rules default to "all
  languages". The profile stays private (`tools/spike/data/profile.json`, not committed).
- Results come from 40 samples per language, so the numbers vary by about ±7 %.

**Phase 0 decision (2026-12-20): GO** with approach B + `gemini-3.5-flash-lite`.
Known limitation: the test only measured words from a closed list of about 90 phrases.
Understanding **open vocabulary** (words not in his dictionary) was much weaker (A0 ≈ 15–50 %).
Phase 3 therefore adds a **general lexicon** (the 5–10k most frequent ru/es words) to
candidate generation, and re-tests with mixed and spontaneous phrases before the pilot.

## 11. Success criteria (pilot)

- A caregiver adds 50+ words per language in the browser, and they appear on the phone
  within seconds.
- For words in the dictionary, the correct meaning is in the **top 3 in ≥ 80 %** of
  attempts and **top 1 in ≥ 60 %**, measured **per language** and separately for mixed
  sentences. The targets get adjusted after Phase 0.
- Time from releasing the button to showing the cards is **≤ 3 s** on 4G.
- He can confirm in **1 tap** and correct in **≤ 3 taps** without adult help.
- Top-1 accuracy improves over the first 2 weeks of use.
- AI costs stay within the AI Pro credits.

## 12. Remaining open questions

1. **More sound patterns**: besides д→к, which other sounds does he swap, drop or
   distort (e.g. р, ш/с, clusters)? Does the same thing happen in Spanish? These can
   also be collected during Phase 0 recordings, so this does not block the start.
