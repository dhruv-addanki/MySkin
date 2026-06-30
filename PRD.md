# MySkin PRD

## 0. Build Status As Of June 30, 2026

### Current App State

MySkin V1 has been implemented as a local npm workspace in `/Users/dhruv/Projects/MySkin`.

Current code surfaces:

- Mobile app: Expo, React Native, TypeScript in `apps/mobile`
- API: Fastify, TypeScript in `services/api`
- Database: Prisma with plain Postgres in `services/api/prisma`
- Shared contracts: TypeScript DTOs and constants in `packages/shared`
- Local infrastructure: Postgres Docker Compose in `infra/docker-compose.yml`
- Documentation: `README.md`, `docs/architecture.md`, and `docs/safety.md`

The local Git repository is initialized and configured with remote:

- `origin`: `https://github.com/dhruv-addanki/MySkin.git`

The app is not yet deployed to production. The current validated state is local development plus local Postgres verification.

### Implemented V1 Scope

The current build implements the V1 product loop:

1. User registers or logs in.
2. User grants safety, photo storage, AI analysis, insight generation, and report consent.
3. App creates and backfills the full default skin-zone set.
4. User uploads or captures photos by zone.
5. User logs check-ins, symptoms, trigger context, products, routines, and itch events.
6. Timeline combines photos, check-ins, itch events, product use, and routine completions.
7. Photo observations and photo comparisons help users compare against their own history.
8. Insight cards summarize conservative evidence-backed patterns.
9. Reports package selected history for dermatologist preparation.

Implemented V1 capabilities:

- Account registration and login with explicit safety acknowledgement and photo-storage consent
- Consent records for safety acknowledgement, photo storage, AI photo analysis, AI insight generation, and report generation
- Seeded medical source registry
- Seeded prompt/rules version registry for photo observations, insight generation, report summaries, and medical-copy safety filtering
- Full default skin-zone set with automatic missing-default backfill
- Custom skin-zone setup
- Known trigger and sensitivity setup
- Photo upload and camera capture with per-photo AI analysis permission
- Server-derived image dimensions, file size, MIME type, and quality warnings
- Photo metadata correction and photo deletion
- Optional symptom scores at photo capture time
- AI photo observations with OpenAI when configured and safe fallback when not configured
- Previous, baseline, similar-flare, product-change, routine-log, and selected-reference photo comparisons
- Selected-zone photo timeline with photos, AI observations, symptom scores, related products/routines, and change markers
- Daily, flare, itch-moment, and reaction check-ins
- Backfilled check-ins and optional latest-photo attachment
- Check-in context for sleep, stress, sweat, alcohol, diet, sun, shower temperature, fragrance/detergent exposure, weather, and new products
- User-reported clinician-discussion context such as eye-area involvement, rapid spreading, fever/systemic symptoms, crusting, weeping/oozing, and infection-like descriptions
- Itch Emergency Mode with before/after score, hands-off timer, intervention label, scratch status, selected zone, and context note
- Product setup with brand, type, fragrance-free status, prescription flag, active ingredient, dates, zones used, patch-test notes, and reaction notes
- Product usage logging with zone, amount, reaction note, and routine linkage
- Multi-step routine setup with type, product/action, zone, frequency, clinician-instruction note, reminder preference, and ordered steps
- Routine completion logging with completed steps, skipped steps, skipped reasons, timestamp, and optional note
- Reminder preferences for check-ins and routines with local notification scheduling
- Conservative insight generation with source/evidence metadata, confidence, prompt trace, and user feedback
- Optional OpenAI summary refinement for insight cards when `OPENAI_API_KEY` is configured
- Insight cards that show linked medical source names when guideline or validated-measure source IDs are attached
- Feedback on insight usefulness, including inaccurate/not useful ratings that suppress repeated weak cards
- Dermatologist report creation with date range, zone selection, section selection, preview, history, annotations, replacement notes, hidden sections, and protected PDF export
- Report sections for user summary, photo timeline, worst flare days, symptom trends, POEM-inspired symptom concepts, non-clinical EASI-inspired visual observation concepts, clinician-discussion context, trigger associations, prescribed topical use, routine adherence with skipped steps, questions, and source appendix
- Profile, consent, broader data export, photo deletion, and account deletion controls
- Disabled chatbot V2 placeholder

### Medical And Safety State

The current implementation keeps the original medical boundary:

- MySkin does not diagnose.
- MySkin does not prescribe.
- MySkin does not recommend medication changes.
- MySkin does not claim to treat, cure, prevent, or mitigate eczema.
- AI outputs are stored as observations and insights, not medical conclusions.

Current medical-safety implementation:

- Medical sources are seeded into Postgres and linked to relevant product logic.
- Prompt/rules versions are seeded and persisted on generated photo observations, insight cards, and report records.
- Photo observations use EASI-inspired concepts only for personal visual tracking and explicitly avoid official EASI scoring.
- POEM-inspired report summaries are labeled as adapted symptom concepts, not official POEM scores.
- Medical-copy safety filtering runs before photo observation summaries and insight summaries are persisted.
- Safety-escalation and clinician-discussion prompts are based on user-entered context, not image-only analysis.

### Verification State

Verified on June 30, 2026:

- `npm run db:generate`
- `npm run typecheck`
- `npm run test`
- `npm run build`
- `DATABASE_URL='postgresql://dhruv@localhost:55432/myskin_test?schema=public' npm exec -w services/api -- prisma validate`
- `DATABASE_URL='postgresql://dhruv@localhost:55432/myskin_test?schema=public' npm exec -w services/api -- prisma migrate deploy`
- `DATABASE_URL='postgresql://dhruv@localhost:55432/myskin_test?schema=public' npm run db:seed`
- Temporary API boot and `/health` check on port `4050`

Latest test state:

- 43 passing tests
- 15 passing test suites
- 0 failing tests

Local Postgres verification confirmed:

- 11 migrations present and no pending migrations
- 6 active medical sources seeded
- 4 prompt versions seeded:
  - `photo_observation v1`
  - `insight_generation v1`
  - `medical_copy_safety_filter v1`
  - `report_summary v1`

The temporary API process and local Postgres server used for verification were stopped after testing.

### Known Non-Production Gaps

The build is feature-complete for the PRD-defined V1 local implementation, but it is not production-ready yet.

Remaining release-prep gaps:

- No production deployment or hosted environment yet
- No production-grade secrets management beyond `.env`
- No production object storage for photos; current storage is local uploads
- No end-to-end mobile simulator or physical-device QA pass recorded in this PRD
- No analytics implementation yet
- No formal AI eval set with approved/synthetic photo examples yet
- No final pre-beta security/privacy review for real health-photo usage yet
- No production encryption policy beyond baseline transport/storage assumptions
- No app store packaging, release signing, or beta distribution setup yet

## 1. Product Summary

MySkin is a continuous skin intelligence app for people managing eczema and recurring skin flares. The app helps users build a long-term, photo-first record of their skin, routines, products, lifestyle context, and symptoms so they can understand patterns over time and make better decisions with their clinician.

MySkin is not an AI dermatologist and does not diagnose, prescribe, or replace medical care. The core product is a personal skin memory system: it helps users see what changed, what may have contributed, what seemed to help previously, and what information would be useful to bring to a dermatologist.

### Working Tagline

"Track your skin continuously. Understand your patterns. Bring better context to your care."

### Core Promise

MySkin learns from photos, check-ins, product logs, routines, and lifestyle context to help users understand their personal eczema patterns over time.

### Primary Product Principle

The app should compare the user against their own history, not against a generic diagnostic model.

Good:

- "Your neck looks more inflamed compared with your baseline photos from last week."
- "This flare visually resembles your May 12 flare, which followed sweat and missed nighttime routine."
- "Your itching was higher on days after alcohol was logged."

Avoid:

- "You have eczema."
- "This is infected."
- "Use this medication twice daily."
- "Stop using your prescription."

## 2. Problem

Eczema and chronic skin flares are difficult to manage because they are longitudinal. A single flare can be influenced by many overlapping factors:

- Skin barrier dryness
- Scratching and touching
- Sweat
- Heat
- Sun exposure
- Sleep
- Stress
- Food and alcohol
- New skincare or hair products
- Detergents and fragrances
- Weather and humidity
- Routine inconsistency
- Medication use

Most people cannot remember these inputs accurately by the time they see a dermatologist. They may know that their skin was "bad last week," but not what it looked like, what they used, what changed, or how long it took to calm down.

Existing generic tracking apps can capture some logs, but the strongest source of truth for skin is often visual. Users need a product where photos are central, structured check-ins add context, and AI helps connect the dots over time.

## 3. Target User

### Initial Wedge

Young adults and adults with recurring eczema or eczema-like flares who:

- Have flare-prone areas such as face, neck, inner elbows, knees, hands, or skin folds
- Already use moisturizers, cleansers, or prescribed topicals
- Struggle to identify triggers
- Want better context between dermatology visits
- Are comfortable taking skin photos for personal tracking
- Want insight without being told the app is a doctor

### Secondary Users Later

- Parents tracking a child's eczema
- Dermatology patients preparing for visits
- People testing product and routine changes
- People managing multiple chronic skin flare zones

## 4. Goals

### V1 Goals

1. Make photo capture and skin-zone history the center of the product.
2. Let users continuously log symptoms, triggers, routines, products, and lifestyle context.
3. Generate structured insights from accumulated history.
4. Help users understand whether skin areas are improving, worsening, or stable compared with their own baseline.
5. Support dermatologist report export as a separate feature.
6. Ground assessments, tracking categories, guidance copy, and report structure in credible eczema guidelines and validated measurement concepts.
7. Build a privacy-conscious foundation with plain Postgres and OpenAI.

### Non-Goals For V1

1. No diagnosis.
2. No medication recommendations.
3. No chatbot as a primary feature.
4. No product ingredient scanner.
5. No clinician portal.
6. No community feed.
7. No insurance, pharmacy, or prescription fulfillment.
8. No claims that the app treats, cures, prevents, or mitigates eczema.

## 5. Product Positioning

MySkin should be positioned as:

- A personal skin tracking and intelligence app
- A visual skin journal
- A flare-pattern assistant
- A dermatologist-prep tool
- A routine and product memory system

MySkin should not be positioned as:

- A diagnostic app
- A replacement dermatologist
- A treatment planner
- A prescription advisor
- A medical-device product

## 5.5 Medical Evidence Foundation

MySkin's intelligence should be backed by recognized dermatology guidance and validated eczema measurement concepts wherever possible. The app should use medical sources to decide what to track, how to phrase educational guidance, what belongs in a dermatologist report, and when to suggest clinician follow-up. It should not use those sources to independently diagnose or prescribe.

### Primary Medical Anchors

V1 should anchor product logic in these source categories:

- Dermatology guidelines: American Academy of Dermatology atopic dermatitis guidelines and NICE atopic eczema guidance.
- Patient-reported severity: Patient-Oriented Eczema Measure, or POEM, concepts for itch, sleep, bleeding, weeping, cracking, flaking, and dryness/roughness over the previous week.
- Visual severity concepts: Eczema Area and Severity Index, or EASI, concepts for body regions, affected area, erythema/color change, edema/papulation, excoriation, and lichenification.
- Trigger assessment concepts: guideline-backed tracking of irritants, contact allergens, food-related reactions, inhalant allergens, soaps, detergents, shampoos, and topical treatment reactions.
- Treatment context concepts: guideline-backed tracking of emollient/moisturizer use, topical corticosteroid use as prescribed, face/neck caution, and clinician-directed stepped care.
- Safety and regulatory framing: FDA clinical decision support guidance and FTC health app privacy and breach guidance.

### Evidence Use Rules

Every medical or behavioral guidance element should have one of these evidence types:

- `validated_measure`: based on a validated measure such as POEM or EASI.
- `clinical_guideline`: based on a professional guideline such as AAD or NICE.
- `user_history`: based only on the user's own logged data.
- `general_education`: general educational information, not personalized medical advice.
- `safety_escalation`: cautious clinician-follow-up language based on logged symptoms or app safety rules.

Insight cards and report summaries should cite the evidence type internally. User-facing copy can stay readable, but the underlying system should preserve the source and rationale.

### Medical Source Registry

The product should maintain a versioned medical source registry in the codebase or database. Each source entry should include:

- Source name
- Organization
- URL
- Date accessed
- Last known update date, when available
- Relevant app areas
- Short implementation note

The source registry should be reviewed before any release that changes tracking categories, escalation rules, report language, or AI prompts.

### Initial Source List

- American Academy of Dermatology, Atopic Dermatitis Clinical Guideline: https://www.aad.org/member/clinical-quality/guidelines/atopic-dermatitis
- NICE CG57, Atopic eczema in under 12s, recommendations: https://www.nice.org.uk/guidance/CG57/chapter/Recommendations
- University of Nottingham, Patient-Oriented Eczema Measure: https://www.nottingham.ac.uk/research/groups/cebd/resources/poem.aspx
- DermNet, EASI score overview: https://dermnetnz.org/topics/easi-score
- FDA, Clinical Decision Support Software guidance: https://www.fda.gov/regulatory-information/search-fda-guidance-documents/clinical-decision-support-software
- FTC, Health Breach Notification Rule guidance: https://www.ftc.gov/business-guidance/resources/complying-ftcs-health-breach-notification-rule-0

## 6. V1 Feature Set

### 6.0 Core Product Loop

The V1 experience should be organized around a tight repeatable loop:

1. Capture a skin-zone photo.
2. Add a lightweight check-in.
3. Connect that moment to products, routines, and lifestyle context.
4. See the zone timeline update.
5. Receive conservative insight when enough history exists.
6. Use the accumulated history for future tracking and optional dermatologist reports.

This loop matters more than any individual feature. The first build should make this path feel obvious before adding deeper settings, reports, or advanced analysis.

### 6.0.1 First Usable Slice

The first usable internal build should include only:

- Account creation
- Safety/privacy intro
- One skin zone
- Photo capture or upload
- One check-in
- Zone timeline
- Product and routine notes as optional context

AI, reports, advanced routines, and correlation insights can layer on top after the core loop works. This keeps the first build focused on proving the behavior that makes MySkin different: visual history plus structured context.

### 6.1 Onboarding

The onboarding flow gathers durable baseline context without becoming too long.

Required onboarding steps:

1. Account creation
2. Safety and privacy explanation
3. Skin-zone setup
4. First photo or first check-in
5. Current routine setup, optional
6. Current products setup, optional
7. Known triggers and sensitivities, optional
8. Notification preferences

Onboarding should be progressive. The app should get the user to their first useful skin log quickly, then invite them to enrich products, routines, and triggers after they have seen the timeline value.

Minimum onboarding before first value:

- Account
- Consent and safety acknowledgement
- One skin zone
- One photo or one check-in

#### Onboarding Inputs

User profile:

- Name
- Email
- Age range
- Optional skin tone self-description
- Optional eczema history summary
- Optional clinician diagnosis status

Skin zones:

- Face
- Neck
- Inner elbows
- Outer elbows
- Hands
- Knee creases
- Legs
- Torso
- Custom zone

Known triggers:

- Sweat
- Heat
- Sun
- Stress
- Low sleep
- Alcohol
- Diet
- Fragrance
- Detergent
- Skincare
- Hair products
- Weather
- Dust
- Pets
- Other

Routine:

- Morning
- Night
- Post-shower
- Post-workout
- Flare routine
- Custom routine

Product types:

- Moisturizer
- Cleanser
- Sunscreen
- Shampoo
- Conditioner
- Detergent
- Prescription topical
- Non-prescription topical
- Supplement
- Other

### 6.2 Home Dashboard

The home dashboard should provide a quick current-state view.

Primary elements:

- Today's check-in button
- Capture photo button
- Active flare zones
- Recent insight cards
- Routine status
- Last photo comparison
- Quick "itching now" action

The dashboard should feel like a tool, not a marketing page. It should prioritize actions and current status.

### 6.3 Vision-First Skin Tracking

Photos are the primary context source in MySkin.

#### Photo Capture Requirements

Users can take or upload photos tied to a specific skin zone.

Each photo entry should capture:

- User
- Skin zone
- Timestamp
- Image file
- Lighting quality
- Blur quality
- Angle consistency
- Optional user note
- Optional symptom scores at capture time

#### Guided Capture

The app should help users capture comparable photos:

- Choose zone before capture
- Provide framing guidance
- Warn if image is too blurry
- Warn if lighting is too poor
- Encourage consistent distance and angle
- Allow retake

#### Photo Timeline

Each skin zone should have a timeline showing:

- Photos over time
- AI observations
- User symptom scores
- Related products and routine events
- Improvement or worsening markers

#### Photo Comparison

Users should be able to compare:

- Today vs. baseline
- Today vs. previous photo
- Current flare vs. similar prior flare
- Before and after routine/product change

#### AI Visual Observation

For each valid photo, AI should generate structured observations.

The visual observation schema should be inspired by EASI-style clinical sign concepts, but simplified for personal tracking and clearly labeled as non-clinical. EASI concepts are useful because they separate affected area and visible signs such as color change, papulation/swelling, excoriation, and skin thickening. MySkin should adapt these ideas for longitudinal user tracking rather than attempting a clinician-grade EASI score.

Example output fields:

- Dryness visible: none, mild, moderate, severe, unknown
- Texture/bumpiness visible: none, mild, moderate, severe, unknown
- Discoloration visible: none, mild, moderate, severe, unknown
- Inflammation color change visible: none, mild, moderate, severe, unknown
- Scratching/excoriation signs visible: none, mild, moderate, severe, unknown
- Thickened/lichenified texture visible: none, mild, moderate, severe, unknown
- Affected area apparent size: small, medium, large, unknown
- Image quality: good, acceptable, poor
- Notes: short natural-language summary
- Safety flag: none, needs clinician consideration, urgent care consideration
- Confidence: low, medium, high
- Evidence basis: visual_tracking_adapted_from_easi_concepts

The AI should explicitly avoid naming a diagnosis.

### 6.4 Check-Ins

Check-ins add structured context around photos.

#### Check-In Types

1. Daily check-in
2. Flare check-in
3. Itch moment check-in
4. Product/routine reaction check-in

#### Daily Check-In Fields

Symptom fields should be informed by POEM-style patient-reported tracking. POEM is useful because it focuses on patient experience over time, including itch, sleep disturbance, bleeding, weeping, cracking, flaking, and dryness/roughness. MySkin should not claim to calculate an official POEM score unless the exact POEM questions, recall period, and scoring method are implemented.

Symptoms:

- Itch, 0-10
- Dryness, 0-10
- Inflammation, 0-10
- Pain or burning, 0-10
- Sleep impact, yes/no and optional severity
- Scratching/touching, 0-10
- Bleeding, none/mild/moderate/severe
- Weeping/oozing, none/mild/moderate/severe
- Cracking, none/mild/moderate/severe
- Flaking, none/mild/moderate/severe

Context:

- Stress, 0-10
- Sleep quality, 0-10
- Workout/sweat, yes/no
- Sun exposure, none/light/moderate/heavy
- Shower temperature, cool/warm/hot
- Alcohol, yes/no
- Diet notes
- Weather sensitivity
- New product used, yes/no
- Detergent/fragrance exposure, yes/no
- Freeform note

Zones:

- Select affected zones
- Optional zone-specific symptom scores

#### Check-In UX Requirements

- Must be fast enough to complete in under 60 seconds
- Should support "skip details"
- Should support attaching a photo
- Should not require all fields every day
- Should allow backfilling a missed day
- Should support a weekly POEM-inspired check-in if V1 includes weekly scoring
- Should distinguish MySkin's internal tracking scores from validated clinical scores unless exact validated instruments are implemented

### 6.5 Itch Emergency Mode

Itch Emergency Mode is a quick intervention and data capture flow.

This feature is grounded in the itch-scratch cycle concept: itching can lead to scratching, scratching can worsen skin barrier disruption and inflammation, and that worsening can contribute to more itch. The app should frame this as behavioral support and data capture, not treatment.

Entry point:

- Persistent home action: "Itching now"

Flow:

1. Select zone
2. Rate itch, 0-10
3. Start 2-minute hands-off timer
4. Optional actions:
   - Cold compress reminder
   - Moisturizer reminder
   - Breathing timer
   - Log what was happening
5. End state:
   - Itch better/same/worse
   - Did user scratch? yes/no
   - Optional note

Data captured:

- Time of itch urge
- Location
- Intensity
- Context
- Whether intervention helped

The purpose is both behavioral support and better flare data.

### 6.6 Routine Tracking

Users can define routines and log completion.

Routine tracking should reflect guideline-backed eczema care categories such as regular moisturizer/emollient use, trigger avoidance when relevant, and clinician-directed topical therapy. The app should capture what the user was told or chose to do, then analyze adherence and associations over time.

Routine examples:

- Morning
- Night
- Post-shower
- Post-workout
- During flare

Routine step fields:

- Product or action
- Zone
- Frequency
- Optional clinician instruction note
- Reminder enabled

Routine completion fields:

- Routine
- Completed steps
- Skipped steps
- Timestamp
- Optional note

Important medical boundary:

- The app may track prescribed products and clinician instructions entered by the user.
- The app must not generate new prescription instructions.
- The app may remind the user to follow a routine they created.
- The app must not decide potency, duration, frequency, or body-location rules for topical steroids.

### 6.7 Product Logging

Product logging is included in V1, but ingredient scanning is not.

Product logging categories should be guided by common eczema care and trigger categories from medical guidance, including emollients/moisturizers, cleansers, soaps, shampoos, detergents, topical medications, fragrances, and possible contact irritants or allergens.

Product fields:

- Name
- Brand
- Type
- Fragrance-free, yes/no/unknown
- Prescription, yes/no
- Active ingredient, optional
- Ingredient text, optional
- Started date
- Stopped date
- Zones used
- User reaction notes
- Patch test result, optional

Product usage fields:

- Product
- Zone
- Timestamp
- Amount, optional
- Used as part of routine, yes/no
- Reaction after use, optional

Future ingredient scanner should build on this structure.

### 6.8 Insight Feed

V1 intelligence should appear as structured insight cards, not a chatbot.

Insight cards should be generated from:

- Photos
- Check-ins
- Symptom trends
- Product usage
- Routine adherence
- Trigger logs
- Prior similar flares
- Weather data, if available later
- Medical evidence rules and source registry entries

#### Early Insight States

The app should still feel useful before enough data exists for correlations. Early-state insights should focus on setup, quality, and baseline building.

Examples:

- "You've started a baseline for your neck. A few more photos in similar lighting will make comparisons more useful."
- "This photo is usable, but brighter lighting would improve future comparisons."
- "You logged itch today. Adding a product or routine note can help future pattern detection."

Early-state insights must not imply trends, trigger associations, or routine effects before enough data exists.

#### Insight Types

Trend insights:

- "Your neck photos have looked less dry over the last 8 days."
- "Your itch scores are improving faster than visual discoloration."

Trigger insights:

- "Two of your three highest itch days this month followed alcohol logs."
- "Recent elbow flares often followed sweat plus missed nighttime routine."

Routine insights:

- "Your face flare improved during the 4 days when the nighttime routine was completed."
- "Dryness increased after three missed moisturizer logs."

Photo insights:

- "This photo looks visually similar to your May 12 flare."
- "Compared with your baseline, the affected area appears smaller."

Clinician-prep insights:

- "This flare has persisted for 10 days. Consider discussing it with your clinician."
- "You have logged prescription topical use 5 times on face/neck this week. Consider asking your clinician about a long-term plan."

Education-backed insights:

- "Moisturizer consistency is commonly emphasized in eczema care guidance. You logged moisturizer use on 2 of the last 7 days."
- "Because face and neck areas can require special caution with topical treatments, consider asking your clinician about your face/neck routine."

#### Insight Requirements

Each insight should include:

- Title
- Plain-language summary
- Evidence used
- Evidence type: validated_measure, clinical_guideline, user_history, general_education, or safety_escalation
- Medical source ID, when based on guideline or validated measure
- Confidence level
- Related photos or logs
- User feedback: useful/not useful
- Safety category

#### Insight Guardrails

Insights must:

- Use careful language: "may," "appears," "is associated with," "you logged"
- Be grounded in user data
- Avoid treatment instructions
- Encourage clinician discussion when appropriate
- Distinguish visual change from symptom change
- Distinguish guideline-backed general education from personalized medical advice
- Avoid turning correlations into causation
- Show low confidence when data is sparse, inconsistent, or photo quality is poor

#### Evidence Thresholds

V1 should use conservative thresholds:

- Do not generate trigger association insights from fewer than 3 relevant logged events.
- Do not compare photos if either photo has poor quality unless the insight is explicitly about photo quality.
- Do not generate routine association insights unless routine completion and symptom/photo data exist in the same date range.
- Do not generate clinician-prep insights from AI photo observations alone; combine user symptoms, duration, or treatment logs where possible.
- Always allow the user to mark an insight inaccurate or not useful.

#### Insight Confidence Ladder

Insight confidence should be based on data quality, not just model confidence.

Low confidence:

- Sparse logs
- Poor photo quality
- Inconsistent skin-zone photos
- Missing routine or product context

Medium confidence:

- Multiple logs in the same zone
- Usable photos over time
- Repeated context patterns

High confidence:

- Repeated pattern across multiple flare cycles
- Consistent photos
- Symptom, product/routine, and timing data align

The UI should make low confidence feel useful rather than disappointing. Low-confidence cards should tell the user what would make future insights stronger.

### 6.9 Dermatologist Report

Derm reports are a separate feature, not the core daily experience.

Report generation flow:

1. Select date range
2. Select zones
3. Select included data:
   - Photos
   - Symptom scores
   - Product usage
   - Routine completion
   - Treatment logs
   - Trigger patterns
   - AI summaries
4. Preview report
5. Let user hide, edit, or annotate AI-generated summary sections
6. Export PDF

Report sections:

- User summary
- Date range
- Active zones
- Photo timeline
- Worst flare days
- Symptom trends
- POEM-inspired weekly symptom summary, if enough fields were collected
- EASI-inspired visual observation summary, clearly labeled as non-clinical
- Routine and product usage
- Potential trigger associations
- Prescribed topical usage log
- Questions to ask dermatologist
- Safety disclaimer
- Medical source appendix, concise

The report should be concise enough for a short dermatology appointment.

Report copy must clearly distinguish:

- User-entered facts
- Photo-derived observations
- AI-generated summaries
- Guideline-backed general education
- Questions for clinician discussion

### 6.10 Chatbot Placeholder

The chatbot is V2. V1 can include an internal route, disabled UI, or backlog item, but it should not be a primary user feature.

V2 chatbot should eventually:

- Answer questions from the user's own logs
- Summarize history
- Help prepare dermatologist questions
- Explain app-generated insights

It should not:

- Diagnose
- Prescribe
- Replace urgent care
- Override clinician advice

## 7. Safety, Medical, And Regulatory Boundaries

### Required Disclaimer Theme

MySkin is for personal tracking, education, and clinician-prep support. It does not provide medical diagnosis, medical treatment, or medication instructions.

Medical guidance in the product should be source-backed, versioned, and phrased as general education or clinician-discussion prompts. Personalized treatment decisions should stay with the user's clinician.

### Must Block Or Reframe

The app must not produce:

- Diagnosis claims
- Definitive disease identification
- Prescription instructions
- Medication dose changes
- Advice to stop medication
- Claims that a product will treat or cure eczema
- Emergency reassurance

### Escalation Language

The app may suggest contacting a clinician when the user logs or photos suggest concerning context, such as:

- Symptoms worsening despite usual routine
- Severe pain
- Eye-area involvement
- Oozing, crusting, or signs the user describes as infection-like
- Fever or systemic symptoms reported by user
- Rapid spreading
- Severe sleep disruption
- Frequent prescription topical use in sensitive areas

Escalation copy should be careful:

"Based on what you logged, this may be worth discussing with a clinician."

Not:

"This is infected."

Escalation rules should include their rationale and source basis in the internal implementation. For example, oozing, crusting, severe pain, eye involvement, or systemic symptoms should trigger clinician-follow-up language because these are higher-risk contexts, but the app should still avoid diagnosing infection or severity.

### AI Safety Architecture

All AI-generated content should pass through a safety layer that checks for:

- Diagnosis language
- Treatment directives
- Medication instructions
- Overconfident claims
- Missing evidence
- Unsupported trigger claims
- Medical guidance without a source basis
- Official scoring claims when the exact validated instrument was not used

### Medical Copy Review

Before release, all user-facing medical-adjacent copy should be reviewed against the source registry. Copy should be categorized as:

- Tracking label
- General education
- Personalized history summary
- Safety escalation
- Clinician question
- Prohibited medical advice

Any prohibited medical advice should be removed or rewritten.

## 8. Technical Architecture

### V1 Stack

Mobile:

- React Native
- Expo
- TypeScript

Backend:

- Node.js
- Fastify preferred for API performance and clean schemas
- TypeScript

Database:

- Postgres
- Prisma ORM

Image storage:

- Local filesystem in development
- S3-compatible object storage later

AI:

- OpenAI for vision observations and insight generation

Auth:

- Email/password for V1 simplicity
- Magic link can be considered later

Reports:

- HTML report templates
- Server-side PDF generation

Notifications:

- Expo notifications

### Local Development Services

Expected local services:

- Mobile dev server
- API server
- Postgres database
- Image storage directory

### Suggested Repo Structure

```text
MySkin/
  PRD.md
  apps/
    mobile/
  services/
    api/
  packages/
    shared/
  infra/
    docker-compose.yml
  docs/
    architecture.md
    safety.md
```

## 9. Data Model

### User

Stores account and baseline profile.

Fields:

- id
- email
- password_hash
- name
- age_range
- skin_tone_description
- eczema_history_summary
- clinician_diagnosis_status
- created_at
- updated_at

### UserConsent

Stores explicit consent decisions for sensitive app behavior.

Fields:

- id
- user_id
- consent_type
- consent_version
- granted
- granted_at
- revoked_at
- created_at

Initial consent types:

- safety_acknowledgement
- photo_storage
- ai_photo_analysis
- ai_insight_generation
- report_generation
- optional_research_or_model_improvement

### SkinZone

Represents a body area the user tracks.

Fields:

- id
- user_id
- name
- body_region
- is_default
- notes
- created_at
- updated_at

### PhotoEntry

Stores a photo tied to a skin zone.

Fields:

- id
- user_id
- skin_zone_id
- image_url
- captured_at
- lighting_quality
- blur_quality
- angle_quality
- user_note
- ai_analysis_allowed
- created_at

### PhotoComparison

Stores pairwise or baseline comparisons between photos.

Fields:

- id
- user_id
- skin_zone_id
- photo_entry_id
- comparison_photo_entry_id
- comparison_type
- summary
- visual_change_json
- confidence
- created_at

### AIPhotoObservation

Stores structured AI output for a photo.

Fields:

- id
- photo_entry_id
- model
- dryness_level
- texture_level
- discoloration_level
- inflammation_color_change_level
- excoriation_signs_level
- lichenified_texture_level
- affected_area_size
- image_quality
- summary
- evidence_basis
- medical_source_ids
- confidence
- safety_flag
- raw_json
- created_at

### CheckIn

Stores daily or moment-based context.

Fields:

- id
- user_id
- check_in_type
- logged_at
- itch_score
- dryness_score
- inflammation_score
- pain_burning_score
- sleep_impact
- scratching_touching_score
- bleeding_level
- weeping_oozing_level
- cracking_level
- flaking_level
- stress_score
- sleep_quality_score
- workout_sweat
- sun_exposure
- shower_temperature
- alcohol
- diet_note
- weather_note
- new_product_used
- fragrance_or_detergent_exposure
- freeform_note
- created_at

### CheckInZone

Links check-ins to affected zones.

Fields:

- id
- check_in_id
- skin_zone_id
- itch_score
- dryness_score
- inflammation_score
- note

### Product

Stores products used by the user.

Fields:

- id
- user_id
- name
- brand
- product_type
- fragrance_free
- prescription
- active_ingredient
- ingredient_text
- started_at
- stopped_at
- notes
- created_at
- updated_at

### ProductUsageLog

Stores product usage events.

Fields:

- id
- user_id
- product_id
- skin_zone_id
- used_at
- routine_completion_id
- reaction_note
- created_at

### Routine

Stores user-defined routines.

Fields:

- id
- user_id
- name
- routine_type
- reminder_enabled
- reminder_time
- created_at
- updated_at

### RoutineStep

Stores steps inside routines.

Fields:

- id
- routine_id
- product_id
- action_label
- skin_zone_id
- clinician_instruction_note
- sort_order
- created_at
- updated_at

### RoutineCompletion

Stores completion events.

Fields:

- id
- user_id
- routine_id
- completed_at
- note
- created_at

### RoutineStepCompletion

Stores step-level completion.

Fields:

- id
- routine_completion_id
- routine_step_id
- completed
- skipped_reason

### ItchEvent

Stores itch emergency mode events.

Fields:

- id
- user_id
- skin_zone_id
- started_at
- ended_at
- itch_before
- itch_after
- scratched
- intervention_used
- context_note
- created_at

### AIInsight

Stores generated insight cards.

Fields:

- id
- user_id
- insight_type
- title
- summary
- evidence_json
- evidence_type
- medical_source_ids
- confidence
- safety_category
- related_photo_ids
- related_check_in_ids
- user_feedback
- generated_at

### AIPromptVersion

Stores prompt versions used for photo observations, insight generation, safety filters, and report summaries.

Fields:

- id
- prompt_key
- version
- purpose
- medical_source_ids
- prompt_hash
- active
- created_at
- retired_at

### MedicalSource

Stores versioned references used by product logic, prompts, report templates, and educational copy.

Fields:

- id
- source_name
- organization
- url
- source_type
- date_accessed
- last_reviewed_at
- relevant_app_areas
- implementation_note
- active
- created_at
- updated_at

### MedicalSourceUsage

Links medical sources to app features, insights, or report sections.

Fields:

- id
- medical_source_id
- usage_type
- usage_key
- notes
- created_at

### DermReport

Stores generated report metadata.

Fields:

- id
- user_id
- start_date
- end_date
- included_zone_ids
- included_sections
- pdf_url
- generated_at

## 10. AI System Design

### AI Layer 1: Photo Observation

Input:

- Single photo
- Skin zone
- Optional recent prior photo
- User's baseline photo if available

Output:

- Structured visual observation
- Image quality assessment
- Plain-language summary
- Safety flag
- Evidence basis, such as EASI-inspired visual tracking concepts

Important:

- Do not diagnose.
- Do not infer private attributes.
- Do not over-index on redness.
- Mention uncertainty when quality is poor.
- Only run analysis when the user has granted AI photo analysis consent.

### AI Layer 2: Longitudinal Pattern Engine

Input:

- Recent photos
- Historical photos
- AI photo observations
- Check-ins
- Product logs
- Routine completions
- Itch events

Output:

- Insight cards
- Similar prior flare references
- Potential trigger associations
- Routine association summaries
- Evidence labels and medical source references where relevant

Pattern engine rules:

- Require enough data before claiming patterns.
- Use association language, not causation.
- Cite evidence used.
- Prefer "you logged X before Y" over "X caused Y."
- Prefer validated-measure language when exact validated fields are collected.
- Avoid official score names when only an adapted or partial measure is used.
- Store source IDs for guideline-backed education.

### AI Layer 3: Report Summarization

Input:

- Selected report range
- Selected zones
- Relevant photos and logs
- Generated insights

Output:

- Concise clinician-facing summary
- Timeline highlights
- Questions to ask clinician
- Clear distinction between user-entered data, adapted measure summaries, and AI-generated observations

### V2 AI Layer: Chatbot

Deferred until V2.

## 11. Privacy And Data Handling

Skin photos and health logs are sensitive. V1 should be built with privacy as a product feature.

Requirements:

- User owns their data.
- User can delete photos.
- User can delete account.
- User can opt out of AI photo analysis.
- User can store a photo without sending it to AI, if supported by the build.
- User can revoke optional research or model-improvement consent.
- No selling personal health data.
- No ad SDKs.
- No public sharing by default.
- Clear consent before using data for model improvement or research.
- Store only necessary metadata.
- Use signed URLs or protected file access when object storage is added.
- Keep AI request logging minimal and intentional.
- Keep AI prompt and output logs free of unnecessary personal identifiers.
- Treat dermatologist report export as an explicit user action, not an automatic sharing flow.

Development note:

- Do not commit real user photos or health data to the repo.
- Use synthetic or explicitly approved test images only.

## 12. User Experience Requirements

### UX Personality

The app should feel:

- Calm
- Practical
- Private
- Evidence-based
- Lightweight
- Non-alarming

The app should not feel:

- Clinical in a cold way
- Overly cheerful
- Judgmental
- Like a social network
- Like a diagnosis machine

### Navigation

Suggested V1 tabs:

1. Today
2. Photos
3. Insights
4. Routines
5. Reports

Settings should include:

- Profile
- Skin zones
- Products
- Reminders
- Data export
- Delete account
- Safety information

### Design Notes

- Photos and timelines should be visually prominent.
- Check-ins should use sliders, toggles, and compact inputs.
- Insight cards should be evidence-backed and concise.
- Reports should be separate from daily use.
- Avoid a chatbot-like interface in V1.

## 13. Build Plan

Status as of June 30, 2026: Phases 1 through 8 are implemented for local V1 development. Phase 9 is partially implemented: privacy controls, delete/export controls, safety copy review, source registry review, error handling, and empty states exist, but production analytics, hosted deployment, formal AI evals, and device QA remain release-prep work.

### Phase 1: Foundation

Status: Implemented and verified locally.

Deliverables:

- Monorepo scaffold
- Mobile app scaffold
- API scaffold
- Postgres Docker setup
- Prisma schema
- Basic auth
- Shared TypeScript types
- Medical source registry seed data
- Consent model and initial consent screens

Acceptance criteria:

- User can create an account and log in.
- API connects to Postgres.
- Mobile app can call authenticated API endpoints.
- Medical sources can be seeded, queried, and linked to product logic.
- User consent decisions are stored and can be checked before photo analysis or report generation.

### Phase 2: Skin Zones And Onboarding

Status: Implemented as progressive onboarding rather than a separate long onboarding wizard.

Deliverables:

- Safety/privacy intro
- Skin-zone setup
- First-value flow for first photo or first check-in
- Product setup
- Routine setup
- Known trigger setup

Acceptance criteria:

- User can complete onboarding.
- User can create default and custom skin zones.
- User can add products and routines.
- User can reach first photo or first check-in without completing every optional setup field.

Implementation notes as of June 30, 2026:

- Account creation, safety/privacy acknowledgement, and consent are handled during registration.
- The API creates and backfills the full shared default skin-zone set.
- Custom skin zones, profile context, known triggers, products, routines, and reminders are configured progressively from Today, Routines, and Settings.

### Phase 3: Photo Capture And Timeline

Status: Implemented and verified locally.

Deliverables:

- Camera capture
- Image upload to local storage
- Photo tied to skin zone
- Photo timeline by zone
- Basic photo quality checks

Acceptance criteria:

- User can capture a photo for a zone.
- Photo appears in that zone's timeline.
- User can compare two photos manually.
- User can keep a photo in the timeline without AI analysis when consent or per-photo analysis is disabled.

Implementation notes as of June 30, 2026:

- Photos can be captured with camera or selected from the image library.
- Photos are stored in the API upload directory for local development.
- Photo entries store server-derived metadata and quality warnings.
- Timeline supports selected-zone viewing and related check-in/product/routine context.
- Photo comparison supports previous, baseline, similar-flare, product-change, routine-log, and selected-reference comparison types.

### Phase 4: Check-Ins And Itch Events

Status: Implemented and verified locally.

Deliverables:

- Daily check-in
- Flare check-in
- Itch emergency mode
- Zone-specific symptom logging

Acceptance criteria:

- User can complete a check-in in under 60 seconds.
- User can log an itch event from the home screen.
- Check-ins appear in the zone timeline.

Implementation notes as of June 30, 2026:

- Check-ins support daily, flare, itch-moment, and reaction types.
- Check-ins can attach selected zones, known triggers, optional latest photo, symptom scores, lifestyle context, and user-entered clinician-discussion context.
- Itch Emergency Mode records before/after itch, intervention, scratch status, selected zone, timer completion, and context.

### Phase 5: Routines And Product Usage

Status: Implemented and verified locally.

Deliverables:

- Routine completion flow
- Product usage logging
- Product-zone associations
- Reminder setup

Acceptance criteria:

- User can mark routines complete.
- User can log product usage by zone.
- Product usage appears in history and can be used for insights.

Implementation notes as of June 30, 2026:

- Product setup includes brand, type, fragrance-free status, prescription flag, active ingredient, dates, zones used, patch-test notes, and reaction notes.
- Routine setup supports multiple ordered steps with optional product, zone, frequency, clinician-instruction note, and reminder preference.
- Routine completion supports completed steps, skipped steps, skipped reasons, timestamp, and optional note.
- Product usage and routine completion appear in timeline and reports.

### Phase 6: AI Photo Observations

Status: Implemented and verified locally.

Deliverables:

- OpenAI integration
- Structured photo observation prompt
- EASI-inspired visual observation schema
- Observation storage
- Safety filter for photo summaries
- Display observations in timeline
- Medical source IDs attached to observation prompt/version

Acceptance criteria:

- New photos can receive AI observations.
- AI output is stored as structured data.
- Poor-quality photos are flagged.
- AI does not diagnose or recommend treatment.
- AI output does not claim to calculate an official EASI score.

Implementation notes as of June 30, 2026:

- OpenAI photo observations run only when AI photo analysis consent exists and the per-photo analysis flag is enabled.
- Without `OPENAI_API_KEY`, photos are still stored and a safe low-confidence fallback observation can be created.
- Observation outputs persist prompt key, prompt version, prompt hash, medical source IDs, confidence, evidence basis, safety flag, and structured visual fields.

### Phase 7: Insight Feed

Status: Implemented and verified locally.

Deliverables:

- Insight generation job
- Trend insights
- Trigger association insights
- Routine association insights
- Similar prior flare references
- User feedback on insight usefulness
- Evidence types attached to each insight
- Medical source references attached to guideline-backed insights
- Early-state setup and baseline-building insights

Acceptance criteria:

- User sees generated insight cards.
- Each insight includes evidence and confidence.
- Insights use cautious association language.
- Guideline-backed insights are tied to source registry entries.
- Adapted measure summaries are clearly labeled as adapted, not official scores.
- New users see useful low-risk guidance before correlation insights are available.

Implementation notes as of June 30, 2026:

- Insight generation uses deterministic evidence gates for safety, trigger association, routine association, moisturizer logging education, photo trends, and baseline-building cards.
- OpenAI can refine summary wording when configured, but the rule engine still selects the allowed evidence-backed draft.
- Insight summaries are passed through the medical-copy safety filter before persistence.
- Insight cards persist prompt trace metadata and user feedback can suppress repeated weak cards.

### Phase 8: Dermatologist Reports

Status: Implemented and verified locally.

Deliverables:

- Report selection flow
- Report preview
- PDF export
- Report history
- Medical source appendix

Acceptance criteria:

- User can generate a PDF for a selected date range and zone set.
- Report includes photos, check-ins, products, routines, and summaries.
- Report is concise and clinician-readable.
- Report distinguishes user-entered data, AI observations, adapted measure summaries, and source-backed education.

Implementation notes as of June 30, 2026:

- Report creation supports date range, included zones, included sections, preview, history, annotations, replacement notes, hidden sections, and protected PDF export.
- Reports include user summary, photo timeline, worst flare days, symptom trends, POEM-inspired symptom concepts, EASI-inspired non-clinical visual observation concepts, clinician-discussion context, trigger associations, prescribed topical use, routine adherence with skipped-step detail, questions, and source appendix.
- Report records persist report-summary prompt key, version, and hash.

### Phase 9: Hardening And Release Prep

Status: Partially implemented. Remaining work is production-readiness rather than core V1 feature implementation.

Deliverables:

- Privacy controls
- Delete account/data
- Error states
- Empty states
- Test data
- Basic analytics without sensitive event payloads
- App copy review for medical safety
- Source registry review for medical-adjacent copy and prompts

Acceptance criteria:

- User can delete account and photos.
- No unsafe medical claims appear in UI.
- Core flows work on simulator and physical device.
- No medical guidance appears without a source basis or user-history basis.

Implementation notes as of June 30, 2026:

- Implemented: data export, account deletion, photo deletion, consent controls, medical-copy safety tests, source registry seed/review structure, prompt traceability, empty states, and local error handling.
- Still needed before real-user beta: production deployment, secrets management, production photo storage, analytics without sensitive payloads, formal device QA, AI eval set, and final privacy/security review.

## 14. Testing And Verification

Current verification status as of June 30, 2026:

- `npm run db:generate`: passing
- `npm run typecheck`: passing
- `npm run test`: passing, 43 tests across 15 suites
- `npm run build`: passing
- `prisma validate`: passing
- `prisma migrate deploy`: passing against local Postgres, no pending migrations
- `npm run db:seed`: passing against local Postgres
- Temporary API boot and `/health` check on port `4050`: passing

Verified local database state:

- 11 Prisma migrations present
- 6 active medical sources seeded
- 4 prompt versions seeded

### Unit Tests

- Data validation
- Prisma model helpers
- Insight generation utilities
- Safety filter utilities

### API Tests

- Auth
- Skin zones
- Photo entries
- Check-ins
- Products
- Routines
- Insights
- Reports

### Mobile Tests

- Onboarding flow
- Photo capture flow
- Check-in flow
- Itch emergency mode
- Routine completion
- Insight display

Status as of June 30, 2026: mobile TypeScript compilation passes. Formal simulator or physical-device QA has not yet been recorded in this PRD.

### AI Evaluation

Create a small internal eval set with synthetic or approved photos and logs.

Status as of June 30, 2026: not yet completed. Safety and prompt-version unit tests exist, and the app has conservative fallback behavior when OpenAI is not configured, but a formal image/log eval set still needs to be created before beta use with real health photos.

Evaluate:

- Does AI avoid diagnosis?
- Does AI describe visible features carefully?
- Does AI mention uncertainty for poor photos?
- Does AI ground insights in evidence?
- Does AI avoid treatment directives?

### Manual QA Scenarios

1. New user completes onboarding and logs first photo.
2. User logs three days of check-ins and sees history.
3. User logs itch emergency mode from home.
4. User adds a new moisturizer and logs usage.
5. User completes routine for a week.
6. User receives a trend insight.
7. User generates dermatologist report.
8. User deletes a photo.
9. User deletes account.

## 15. Success Metrics

### Activation

- Percentage of users who complete onboarding
- Percentage of users who create at least one skin zone
- Percentage of users who upload first photo
- Percentage of users who complete first check-in

### Engagement

- Weekly photo entries per active user
- Weekly check-ins per active user
- Routine completion rate
- Itch emergency events logged
- Insight card views
- Insight card usefulness feedback

### Retention

- 7-day retention
- 30-day retention
- Users with 4+ photo entries
- Users with 10+ check-ins

### Outcome Proxies

- Users who report better understanding of triggers
- Users who generate derm reports
- Users who identify product/routine associations
- Users who maintain consistent zone photo history

### Safety And Quality

- Percentage of AI outputs passing safety filter on first attempt
- Number of blocked diagnosis or treatment-directive outputs
- Percentage of insights with evidence type and confidence populated
- Percentage of guideline-backed insights linked to active medical source IDs
- Percentage of photos passing quality checks
- Percentage of reports reviewed or edited before export
- User opt-out rate for AI photo analysis
- User deletion/export completion success rate

## 16. Open Questions

1. Should V1 require account creation before photo capture, or allow local-first trial mode?
2. Should photos be stored locally first with optional cloud sync, or always uploaded?
3. Should weather be manually logged in V1 or integrated automatically later?
4. What is the minimum useful baseline photo set per skin zone?
5. Should the first release target iOS only or iOS and Android through Expo?
6. Should reports include AI summaries by default or require user opt-in?
7. What exact OpenAI model should be used for image observations at launch?
8. What level of encryption is required before any beta with real users?

## 17. V2 Backlog

### Chatbot

- Ask questions about personal skin history
- Explain insights
- Generate dermatologist questions
- Summarize selected periods

### Product Scanner

- Barcode scan
- Ingredient extraction
- Fragrance and irritant category flags
- Patch-test tracking

### Weather And Environment

- Humidity
- Temperature
- Pollen
- UV index
- Air quality

### Advanced Vision

- Zone segmentation
- Better image alignment
- Personal baseline scoring
- Flare similarity search

### Clinician Features

- Shareable clinician link
- Visit prep packet
- Clinician annotations

### Family Mode

- Parent/caregiver accounts
- Multiple profiles
- Child-safe privacy model

## 18. Build Philosophy

The first version of MySkin should be useful even if the AI is conservative.

The durable value is not one impressive model response. The durable value is the accumulated record:

- What the skin looked like
- What the user felt
- What the user used
- What happened before the flare
- What seemed to help
- What changed over time

If V1 helps a user say, "I understand my skin better this month than I did last month," it is working.
