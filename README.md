# MySkin

MySkin is a continuous, photo-first eczema tracking app. The V1 implementation follows the PRD in `PRD.md`: users build a private skin-zone timeline from photos, check-ins, products, routines, and conservative source-backed insights.

## Stack

- Mobile: Expo, React Native, TypeScript
- API: Fastify, TypeScript
- Database: Postgres, Prisma
- AI: OpenAI when `OPENAI_API_KEY` is configured for photo observations and insight-summary refinement; safe fallbacks otherwise

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy environment variables:

   ```bash
   cp .env.example .env
   ```

3. Start Postgres:

   ```bash
   docker compose -f infra/docker-compose.yml up -d
   ```

   If Docker is unavailable but local Postgres is installed, run a local database however you prefer and set `DATABASE_URL` to it. The implementation was verified against Postgres 15 on port `55432` with:

   ```bash
   /opt/homebrew/opt/postgresql@15/bin/initdb -D /tmp/myskin-pg
   /opt/homebrew/opt/postgresql@15/bin/pg_ctl -D /tmp/myskin-pg -o '-p 55432' -l /tmp/myskin-pg.log start
   /opt/homebrew/opt/postgresql@15/bin/createdb -p 55432 myskin_test
   export DATABASE_URL='postgresql://dhruv@localhost:55432/myskin_test?schema=public'
   ```

4. Generate and migrate the database:

   ```bash
   npm run db:generate
   npm run db:migrate -w services/api -- --name init
   npm run db:seed
   ```

5. Run the API:

   ```bash
   npm run dev:api
   ```

6. Run the mobile app:

   ```bash
   EXPO_PUBLIC_API_URL=http://localhost:4000 npm run dev:mobile
   ```

## Implemented V1 Surface

- Account registration and login with explicit safety acknowledgement and photo-storage consent
- Consent records for safety acknowledgement, photo storage, AI photo analysis, insight generation, and reports
- Seeded medical source registry
- Seeded prompt/rules version registry for photo observations, insight generation, report summaries, and medical-copy safety filtering
- Full default skin-zone set with automatic missing-default backfill, plus custom skin zones
- Known trigger and sensitivity setup
- Photo upload with per-photo AI analysis permission
- Server-derived photo metadata, guided capture quality warnings, optional symptom scores at capture, re-analysis, metadata correction, previous/baseline/similar-flare/product-change/routine-log/selected-reference comparison records, and deletion
- Selected-zone photo timeline with photos, AI observations, symptom scores, product usage, routine events, and symptom/comparison change markers
- AI photo observation helper with safe fallback
- Generated photo observations and insight cards persist prompt key, version, and hash for auditability
- Daily, flare, itch-moment, and reaction check-ins with optional symptom/context details, including user-reported clinician-discussion context
- Backfilled check-ins and optional latest-photo attachment
- Check-ins can attach saved trigger exposures for future association insights
- Itch Emergency Mode with selected zone, before/after itch score, 2-minute hands-off timer, intervention label, scratch status, and context note
- Product setup with brand, type, fragrance-free status, prescription flag, active ingredient, dates, zones used, patch-test notes, and reaction notes
- Product usage logging with zone, amount, reaction note, and routine linkage
- Routine setup with type, multiple user-defined steps, optional product, zone, frequency, clinician-instruction note, reminder preference, and step-level completion or skipped-step logging
- Timeline endpoint
- Early insight generation with source/evidence metadata, optional OpenAI summary refinement, and source-backed clinician-discussion prompts from user-entered safety context
- Insight cards display linked medical source names when guideline or validated-measure source IDs are attached
- Insight usefulness feedback, including inaccurate/not useful ratings that suppress repeated weak cards
- Report metadata, structured clinician-prep preview, date range, zone selection, included-section selection, derived clinician-prep summaries, routine adherence detail, and PDF export sections
- Report records persist report-summary prompt key, version, and hash for auditability
- Protected dermatologist PDF export endpoint
- Report review annotations, replacement notes, and section hiding before PDF export
- Expo app shell with Today, Photos, Insights, Routines, and Reports tabs
- Guided baseline setup on the Today tab for first photo, check-in, profile context, and reminders
- Home dashboard current-state summary with active flare zones, quick photo/itch actions, routine status, last photo comparison, and recent insight cards
- Profile, consent, broader data export, and account deletion controls
- Custom skin-zone setup from Settings
- Product usage and step-level routine completion logging in timeline and reports
- Persisted routine and check-in reminder preferences with daily local notification scheduling
- Photo comparison controls for previous photo, baseline photo, similar prior flare, product change, routine log, and selected same-zone reference photo, plus a rules-based longitudinal insight generator
- Disabled chatbot V2 placeholder, keeping V1 focused on structured insight cards

## Medical Boundary

MySkin is for tracking, education, and clinician-prep support. It does not diagnose, prescribe, or replace medical care.

## Verification

Current verification commands:

```bash
npm run db:generate
npm run typecheck
npm run test
npm run build
DATABASE_URL='postgresql://dhruv@localhost:55432/myskin_test?schema=public' npm exec -w services/api -- prisma validate
```

The API happy path has been exercised against a real local Postgres database: register, fetch zones, create check-ins, create product, log product usage, create routine, complete routine, upload photos, create photo comparisons, generate an insight, create report, preview report, export PDF, and export user data.

Additional PRD flows verified against local Postgres:

- update photo quality metadata
- create previous, baseline, and selected-reference photo comparisons without duplicating existing comparison records
- save optional itch, dryness, inflammation, and pain/burning scores at photo capture time
- compare current photos against similar prior flares and before/after product or routine logs
- save eye-area, rapid-spreading, fever/systemic, crusting, and infection-like check-in context
- generate a cautious, source-backed clinician-discussion insight from user-entered safety context
- display linked medical source names on insight cards
- export known triggers, trigger logs, reminders, report annotations, and medical source registry context
- persist server-derived image dimensions, file size, MIME type, and quality warnings
- create, update, list, and delete reminder preferences
- generate source-backed insight cards and save insight feedback
- save rich check-in context, backfill dates, and attached photo references
- create known triggers and attach them to check-ins
- create rich product/routine records and verify usage/completion history appears in selected report sections
- delete a photo and confirm it is removed from `/photos`
- save report review annotations
- include report annotations in preview and PDF export
- render report preview sections for user summary, photo timeline, symptom trends, POEM/EASI-inspired summaries, clinician-discussion context, trigger associations, prescribed topical use, questions, and source appendix
- validate and save timer-based itch events with after-rating, scratch status, intervention, and context
- run medical-copy safety tests with `npm run test`
- run image-metadata parser tests with `npm run test`
