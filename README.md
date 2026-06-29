# IRONLOG — Gym Tracker

Shared training log for two profiles (Me + Ashwani) on one login.
React + Vite + Tailwind + Supabase. Works on phone and desktop.

## Setup (10 min)

### 1. Supabase
1. Create a project at supabase.com.
2. SQL Editor → paste `supabase_schema.sql` → Run.
3. Authentication → Providers → Email: turn OFF "Confirm email"
   (so you don't need email verification for a 2-person app).
4. Project Settings → API → copy the Project URL and anon public key.

### 2. Local env
Copy `.env.example` to `.env` and fill in:
```
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
```

### 3. Run
```
npm install
npm run dev
```
Create one account (this is the shared login). Sign in.
Both you and Ashwani use this same account — switch with the
"Me / Ashwani" toggle at the top.

## Deploy (Vercel)
1. Push to GitHub.
2. Import the repo in Vercel.
3. Add the two env vars in Vercel → Settings → Environment Variables.
4. Deploy. Auto-deploys on every push after that.

## How the profile model works
- One Supabase auth account = the shared login.
- Every workout and body-metric row is tagged `profile` = 'me' or 'ashwani'.
- The toggle filters everything to one person at a time.
- Row Level Security ensures only your account can read/write its rows.

## Notes
- Units are kg throughout.
- Add exercises from the Log tab; they're saved to a shared library.
- History and charts are per-profile.

## v2 features
- **Learn tab** — searchable glossary: supersets, drop sets, hypertrophy,
  progressive overload, RPE, 1RM, deloads, PPL and more. Tap a card to expand.
- **Suggestions** — data-driven nudges on the Home tab: progressive-overload
  prompts ("held 60kg for 2 sessions → try 62.5kg"), rest-day reminders.
- **Animated journey graph** — your weight line draws itself on load.
- **Estimated 1RM** — auto-calculated from your sets (Epley formula),
  best-per-exercise shown on the History tab.
- **PR detection + confetti** — beat a personal record and the app fires
  confetti with a banner.
- **Weekly volume ring** — total tonnage (sets × reps × weight) over 7 days.

No schema change needed — v2 runs on the same Supabase tables as v1.

## v3 — shared-session logging
The Log tab now has **Me / Ashwani tabs** (like browser tabs). During a
workout you do together:
- Log your set under the **Me** tab.
- Tap the **Ashwani** tab — your in-progress sets are kept, his are separate.
- Log his set, tap back to Me, continue.
- **Save session** writes each lifter's sets to their own profile in one go.
The tab badge shows how many sets are queued for each person.
"Repeat last" copies the previous row (exercise + weight) for fast straight sets.

### Schema note
Sets are now profile-tagged. **If you already created the database with v1/v2**,
run `supabase_migration_v3.sql` once. Fresh setups just run `supabase_schema.sql`.
