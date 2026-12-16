# Vote it Up

Groups nominate TV shows and movies, rate them 1–10, and get one ranked list of what to watch next.
Free only: no ads, no subscriptions, no paid features.

Specification: URS REV CL5 · Database design REV CL1 · Brand: Ticket Stub.

## Status: Phase 1 (core MVP), live on Supabase

- **Sign-in:** username + password (no email needed). Supabase needs an address, so a username is stored as `<username>@users.voteitup.invalid`, a reserved domain that can never receive mail. Password resets need email, so they wait until an email service is set up.
- **Groups:** create, join by 6-character code or invite link (`/join/<token>`), max 50 members; admins reset invites, change roles, remove members, delete the group.
- **Nominate** from the 20 sample titles in the database (TMDB search comes next), with an optional reason (280 characters).
- **Rate 1–10.** Only you can see your own rating, enforced by the database.
- **Live ranked list:** re-ranks for everyone in the group as ratings come in (Supabase Realtime).
- **Demo mode:** "Try the demo" runs the same app on sample data saved in the browser.

Ranking: `score = v/(v+m)·R + m/(v+m)·C`, with `m = max(3, ceil(20% of members))` and `C` the group's mean rating.
Ties go to more ratings, then the earlier nomination. Unrated titles are listed last, newest first.

## Run it

```bash
npm install
cp .env.example .env.local   # fill in the project URL and publishable key (or leave empty for demo only)
npm run dev                  # http://localhost:3000
npm test                     # ranking and data-rule tests
npm run lint
npm run build
```

## Database

Apply the migrations in order (Supabase SQL Editor or the Management API):

1. `supabase/migrations/0001_schema.sql`: tables, triggers, functions, ranking view, row-level security
2. `supabase/migrations/0002_live_phase1.sql`: sample titles and `invite_preview()`
3. `supabase/migrations/0003_grants.sql`: explicit table grants (newer Supabase projects grant nothing by default)

Auth settings: email provider on, "Confirm email" off (no emails are sent), minimum password length 8 with letters and digits.

## Layout

- `src/lib/api/`: one data interface (`types.ts`) with two versions: `live.ts` (Supabase) and `demo.ts` (browser)
- `src/lib/ranking.ts`: the ranking formula
- `src/lib/demo-db.ts`, `store.ts`, `seed.ts`, `catalogue.ts`: demo-mode rules and sample data
- `src/app/`: screens (sign-in, groups, ranked list, title, nominate, group settings, invite link)

## Next

TMDB search, posters and where to watch (through a Supabase Edge Function, so the key stays secret), then Phase 2: watched + reviews, comments and notifications.
