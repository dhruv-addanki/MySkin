# Architecture

The current implementation is an npm workspace with three code surfaces:

- `apps/mobile`: Expo mobile app.
- `services/api`: Fastify API backed by Prisma/Postgres.
- `packages/shared`: shared DTOs, constants, and product enums.

## Core Data Loop

1. User creates an account and grants required consent.
2. API creates and backfills the full shared default skin-zone set for each user.
3. User uploads a photo or logs a check-in.
4. Photo entries can include optional capture-time symptom scores for itch, dryness, inflammation, and pain/burning.
5. Photo comparison records can compare a zone photo with the previous photo, baseline photo, similar prior flare, before/after product change, before/after routine log, or a selected same-zone reference photo.
6. Check-ins can capture symptom, trigger, lifestyle, and user-reported clinician-discussion context such as eye-area involvement, rapid spreading, fever/systemic symptoms, crusting, and infection-like descriptions.
7. Itch Emergency Mode captures a timer-based urge event with selected zone, before/after itch score, intervention, scratch status, and context.
8. Timeline combines photos, check-ins, itch events, product usage, and routine completions. Routine setup supports multiple ordered user-defined steps with optional product, zone, frequency, clinician-instruction note, and reminder preference. Routine completion logging supports completed/skipped steps, optional skipped reasons, completion date, and notes. Routine timeline entries preserve routine step zone context where the completion is tied to a single skin zone.
9. The Photos tab presents a selected-zone timeline with photos, AI observations, capture-time symptom scores, related product/routine events, and symptom/comparison change markers.
10. The Today dashboard summarizes the current state from that timeline: active flare zones, quick photo and itch actions, routine completion status, latest photo comparison, and recent insight cards.
11. Persisted reminder preferences help reinforce check-ins and routine logging over time.
12. Insight generation uses available history to create conservative evidence-labeled cards, including source-backed clinician-discussion prompts from user-entered safety context. The rule engine selects only allowed evidence-backed drafts; OpenAI can refine the summary wording when configured, with deterministic fallback and medical-copy filtering before persistence. The mobile UI resolves linked source IDs to readable source names for guideline and validated-measure cards.
13. Reports package selected history for clinician discussion, honoring the user's date range, zone filter, and included-section choices. Preview and PDF output include user summary, photo timeline, worst flare days, symptom trends, POEM-inspired symptoms, non-clinical visual observations, clinician-discussion context, trigger associations, prescribed topical usage, routine adherence details with skipped steps, questions for the dermatologist, and a concise medical source appendix. Report records persist the report-summary prompt key, version, and hash used for derived sections.

## AI Handling

Photo observation uses OpenAI only when:

- user has active `ai_photo_analysis` consent, and
- the specific photo upload allows analysis.

Without an API key, the app stores the photo and creates a safe low-confidence fallback observation only when analysis is requested. Insight cards still use deterministic evidence rules without OpenAI summary refinement.

## Source-Backed Guidance

Medical source records are seeded into Postgres. Insights and observations store evidence type and source IDs where relevant so future UI can expose or audit the basis for guidance.

Prompt and rules versions are seeded alongside medical sources. Generated photo observations and insight cards persist the prompt key, version, and hash used to produce them, so AI-adjacent outputs can be audited against the active registry.

The user export includes user-owned health records plus source registry context used to back generated guidance, including known triggers, check-in trigger logs, reminders, report annotations, medical sources, and source usage records.
