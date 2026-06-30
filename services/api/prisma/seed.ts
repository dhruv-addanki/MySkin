import { PrismaClient } from "@prisma/client";
import {
  INSIGHT_GENERATION_PROMPT,
  MEDICAL_COPY_SAFETY_PROMPT,
  PHOTO_OBSERVATION_PROMPT,
  REPORT_SUMMARY_PROMPT,
  promptHash,
  type PromptVersionSpec
} from "../src/lib/promptVersions";

const prisma = new PrismaClient();

const accessed = new Date("2026-06-28T00:00:00.000Z");

async function upsertSource(sourceName: string, data: any) {
  const existing = await prisma.medicalSource.findFirst({ where: { sourceName } });
  if (existing) {
    return prisma.medicalSource.update({ where: { id: existing.id }, data });
  }

  return prisma.medicalSource.create({ data: { sourceName, ...data } });
}

async function main() {
  const aad = await upsertSource("Atopic Dermatitis Clinical Guideline", {
    organization: "American Academy of Dermatology",
    url: "https://www.aad.org/member/clinical-quality/guidelines/atopic-dermatitis",
    sourceType: "clinical_guideline",
    dateAccessed: accessed,
    lastReviewedAt: accessed,
    relevantAppAreas: ["routine_tracking", "medical_copy", "clinician_followup"],
    implementationNote: "Guideline anchor for moisturizers, topical therapies, and cautious clinician-facing education.",
    active: true
  });

  const nice = await upsertSource("Atopic eczema in under 12s recommendations", {
    organization: "NICE",
    url: "https://www.nice.org.uk/guidance/CG57/chapter/Recommendations",
    sourceType: "clinical_guideline",
    dateAccessed: accessed,
    lastReviewedAt: accessed,
    relevantAppAreas: ["trigger_tracking", "routine_tracking", "safety_escalation"],
    implementationNote: "Guideline anchor for irritants, allergens, stepped care concepts, and clinician discussion prompts.",
    active: true
  });

  const poem = await upsertSource("Patient-Oriented Eczema Measure", {
    organization: "University of Nottingham",
    url: "https://www.nottingham.ac.uk/research/groups/cebd/resources/poem.aspx",
    sourceType: "validated_measure",
    dateAccessed: accessed,
    lastReviewedAt: accessed,
    relevantAppAreas: ["check_ins", "reports", "symptom_tracking"],
    implementationNote: "Validated patient-reported symptom concepts for itch, sleep, bleeding, weeping, cracking, flaking, and dryness.",
    active: true
  });

  const easi = await upsertSource("EASI score overview", {
    organization: "DermNet",
    url: "https://dermnetnz.org/topics/easi-score",
    sourceType: "validated_measure",
    dateAccessed: accessed,
    lastReviewedAt: accessed,
    relevantAppAreas: ["photo_observation", "reports", "visual_tracking"],
    implementationNote: "Visual tracking concepts for affected area and signs such as color change, excoriation, and lichenification.",
    active: true
  });

  const fda = await upsertSource("Clinical Decision Support Software guidance", {
    organization: "U.S. Food and Drug Administration",
    url: "https://www.fda.gov/regulatory-information/search-fda-guidance-documents/clinical-decision-support-software",
    sourceType: "regulatory_guidance",
    dateAccessed: accessed,
    lastReviewedAt: accessed,
    relevantAppAreas: ["ai_safety", "medical_boundaries", "copy_review"],
    implementationNote: "Regulatory framing for avoiding diagnostic and treatment-directive software claims.",
    active: true
  });

  const ftc = await upsertSource("Health Breach Notification Rule guidance", {
    organization: "Federal Trade Commission",
    url: "https://www.ftc.gov/business-guidance/resources/complying-ftcs-health-breach-notification-rule-0",
    sourceType: "privacy_guidance",
    dateAccessed: accessed,
    lastReviewedAt: accessed,
    relevantAppAreas: ["privacy", "consent", "breach_planning"],
    implementationNote: "Privacy and breach-notification anchor for health apps and sensitive data handling.",
    active: true
  });

  await prisma.medicalSourceUsage.createMany({
    data: [
      { medicalSourceId: aad.id, usageType: "copy", usageKey: "routine_tracking", notes: "General education only." },
      { medicalSourceId: nice.id, usageType: "copy", usageKey: "trigger_tracking", notes: "General tracking categories." },
      { medicalSourceId: nice.id, usageType: "safety", usageKey: "clinician_discussion_context", notes: "Cautious clinician-discussion prompts from user-reported safety context." },
      { medicalSourceId: poem.id, usageType: "schema", usageKey: "check_ins", notes: "POEM-inspired symptoms; not official POEM scoring." },
      { medicalSourceId: easi.id, usageType: "schema", usageKey: "photo_observation", notes: "EASI-inspired visual signs; not official EASI scoring." },
      { medicalSourceId: fda.id, usageType: "safety", usageKey: "ai_guardrails", notes: "No diagnosis or treatment directives." },
      { medicalSourceId: ftc.id, usageType: "privacy", usageKey: "consent", notes: "Consent and sensitive data handling." }
    ],
    skipDuplicates: true
  });

  async function upsertPromptVersion(spec: PromptVersionSpec, medicalSourceIds: string[]) {
    await prisma.aIPromptVersion.upsert({
      where: { promptKey_version: { promptKey: spec.promptKey, version: spec.version } },
      update: {
        purpose: spec.purpose,
        medicalSourceIds,
        promptHash: promptHash(spec),
        active: true,
        retiredAt: null
      },
      create: {
        promptKey: spec.promptKey,
        version: spec.version,
        purpose: spec.purpose,
        medicalSourceIds,
        promptHash: promptHash(spec),
        active: true
      }
    });
  }

  await upsertPromptVersion(PHOTO_OBSERVATION_PROMPT, [easi.id, fda.id]);
  await upsertPromptVersion(INSIGHT_GENERATION_PROMPT, [aad.id, nice.id, poem.id, easi.id, fda.id]);
  await upsertPromptVersion(MEDICAL_COPY_SAFETY_PROMPT, [aad.id, nice.id, fda.id]);
  await upsertPromptVersion(REPORT_SUMMARY_PROMPT, [aad.id, nice.id, poem.id, easi.id, fda.id]);
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
