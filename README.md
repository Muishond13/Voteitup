# Vote it Up

Groups nominate TV shows and movies, rate them 1–10, and get one ranked list of what to watch next.
Free only: no ads, no subscriptions, no paid features.

Specification: URS REV CL5 · Database design REV CL1 · Brand: Ticket Stub.

## Status: Phase 1 (core MVP), demo mode

Runs entirely in the browser with sample data saved in `localStorage`. No accounts or API keys needed.

- Sign in (name only in demo), create a group, join by 6-character code or invite link (`/join/<token>`)
- Nominate from a 20-title sample catalogue (TMDB search comes later), with an optional reason (280 characters)
- Rate 1–10; only you see your own rating
- Live ranked list with All / Movies / TV filters; other open tabs re-rank immediately
- Admin: reset invite, make admin, remove member, delete group; anyone can leave (max 50 members)

Ranking: `score = v/(v+m)·R + m/(v+m)·C`, with `m = max(3, ceil(20% of members))` and `C` the group's mean rating.
Ties go to more ratings, then the earlier nomination. Unrated titles are listed last, newest first.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # ranking and data-rule tests
npm run lint
npm run build
```

## Layout

- `src/lib/ranking.ts`: the ranking formula
- `src/lib/demo-db.ts`: data rules (these mirror the database triggers and RLS)
- `src/lib/store.ts`: localStorage store, synced across tabs
- `src/lib/seed.ts`, `src/lib/catalogue.ts`: sample group and titles
- `supabase/migrations/0001_schema.sql`: Postgres schema with RLS, tested against Postgres

## Next

Connect Supabase (auth, database, realtime) and TMDB (search, posters, where to watch) through the migration.
Keys are kept in Supabase secrets, never in the browser or this repo.
