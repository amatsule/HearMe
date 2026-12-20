# HearMe

HearMe helps children with speech sound disorders be understood. The child speaks,
the app works out what he meant (Russian, Spanish or both mixed), he confirms it with a tap,
and the app shows it in large text and says it aloud.

See the full development plan in [docs/PLAN.md](docs/PLAN.md).

## Repository layout

```
apps/web        The HearMe app (React PWA): runs on the phone and in the browser
packages/core   Shared logic: phonetics (ru/es), sound-substitution rules, candidate matching
supabase/       Database schema (migrations), row-level security tests, local config
tools/spike     Phase 0 feasibility spike: iPhone recording page + Gemini evaluation script
docs/           Plan and decision documents
```

## Setup

Requires Node.js 20+ and Docker (for the local database).

```bash
npm install
cp .env.example .env.local                     # Gemini key (Phase 0 spike)
cp apps/web/.env.example apps/web/.env.local   # local Supabase URL and key
```

`.env.local` and `.env` files are git-ignored. Never commit API keys.

```bash
npm test          # unit tests
npm run typecheck # TypeScript checks
npm run db:test   # database row-level security tests (needs the local database running)
```

## Running the app locally

```bash
npm run db:start   # local Supabase in Docker (first start downloads images)
npm run dev        # app on http://localhost:3000
```

Sign in with the local test account **dev@hearme.local / hearme-dev-123**. It is created by
`supabase/seed.sql` and exists only in the local database.

| Local service | URL |
|---|---|
| App | http://localhost:3000 |
| Supabase Studio (database UI) | http://127.0.0.1:54323 |
| Mailpit (catches all emails: invites, magic links) | http://127.0.0.1:54324 |

Other database commands: `npm run db:reset` (recreate from migrations + seed),
`npm run db:types` (regenerate `apps/web/src/lib/database.types.ts` after schema changes),
`npm run db:stop`.

Schema changes go into a new file in `supabase/migrations/`. Never edit a migration that is
already deployed.

## Deploying

### 1. Supabase (database and accounts)

1. Create a project at [supabase.com](https://supabase.com) in an **EU region** (e.g. Frankfurt).
2. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up" (invite-only pilot).
3. **Authentication → URL Configuration**: set **Site URL** to the app URL (e.g. `https://hearme.vercel.app`)
   and add `https://hearme.vercel.app/**` to **Redirect URLs**.
4. Push the schema from this repository:
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>   # from the project URL
   npx supabase db push
   ```
5. Invite caregivers via **Authentication → Users → Invite user**. They receive an email,
   open the link and choose a password in the app.

### 2. Vercel (the app)

1. Import the GitHub repository at [vercel.com/new](https://vercel.com/new).
2. Set **Root Directory** to `apps/web`. The framework preset is Vite.
3. Add environment variables `VITE_SUPABASE_URL` (Project URL) and
   `VITE_SUPABASE_PUBLISHABLE_KEY` (publishable key), both from the Supabase dashboard
   (**Project Settings → API Keys**).
4. Deploy. Every push to `main` redeploys, and every pull request gets a preview URL.

On the iPhone, open the app URL in Safari, then **Share → Add to Home Screen**.

## Phase 0: does Gemini understand him?

### 1. Record on his iPhone

```bash
npm run spike:record
```

1. Your Mac and the iPhone must be on the **same Wi-Fi**. The terminal prints a
   `Network:` address such as `https://192.168.1.93:5173/`.
2. Open that address in **Safari on the iPhone**. Safari warns about the certificate
   (it is a self-signed local certificate): tap **Show Details → visit this website → Visit Website**.
3. Allow the microphone when asked.
4. For each word: tap **Record**, let him read the word aloud, tap **Stop**, check with
   **Play**, then **Save**. Aim for all words in *Русский*, *Español* and *Mixed*.
5. Use **Custom** for spontaneous phrases: record first, then type what he meant.

Recordings are saved only on your Mac in `tools/spike/data/` (git-ignored).
Recording a word again replaces the previous take. Stop the server with `Ctrl+C`.

### 2. Describe his sound patterns

```bash
cp tools/spike/profile.example.json tools/spike/data/profile.json
```

Edit `data/profile.json` to add the sounds he swaps (`from` = intended sound, `to` = what
he says, empty `to` = dropped), optionally limited by `position` (`start`/`middle`/`end`)
and `languages` (`["ru"]`, `["es"]`).

### 3. Run the evaluation

Your Gemini project must be on the **paid tier** (see the plan, section 8), so the
recordings are not used to train Google's models. Requests are sent with `store: false`,
so Google does not keep them for the 55-day log.

```bash
npm run spike:eval -- --check            # dry run: counts calls, checks key and files
npm run spike:eval                       # all approaches × models from .env.local
npm run spike:eval -- --category ru --limit 5 --approaches A   # quick, cheap test
```

| Option | Default | Meaning |
|---|---|---|
| `--models` | `HEARME_MODELS` | Comma-separated Gemini models. `hear>rerank` (e.g. `gemini-helium>gemini-3.5-flash-lite`) uses different models for the two steps of approach B |
| `--approaches` | `A,A0,B` | `A` audio + vocabulary · `A0` audio without vocabulary · `B` verbatim → rule-based candidates → re-ranking |
| `--category` | all | `ru`, `es`, `mixed` or `custom` |
| `--limit` | all | Only the first N recordings |
| `--thinking` | `low` | Gemini thinking level (`minimal`…`high`) |
| `--per-day` | `100` | Utterances per day for the monthly cost estimate |

The report (accuracy per language, latency, cost and a list of misses) is printed and saved
to `tools/spike/data/results/<timestamp>/report.md`. Use the misses table to find new sound
patterns and add them to `data/profile.json`, then run again.