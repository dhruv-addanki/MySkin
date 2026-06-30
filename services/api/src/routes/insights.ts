import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { hasActiveConsent } from "../lib/consent";
import { mapInsight } from "../lib/mappers";
import { moisturizerConsistencyInsight, routineAssociationInsight, safetyEscalationInsight, type InsightDraft } from "../lib/insightRules";
import { INSIGHT_GENERATION_PROMPT, promptTrace } from "../lib/promptVersions";
import { sanitizeMedicalCopy } from "../lib/safety";
import { refineInsightDraftWithOpenAI } from "../ai/insightSummary";

const feedbackSchema = z.object({
  userFeedback: z.enum(["useful", "not_useful", "inaccurate"])
});

async function createEarlyInsight(userId: string) {
  const [photos, checkIns, routineCompletions, productUsageLogs, products, comparisons, sources, rejectedInsights] = await Promise.all([
    prisma.photoEntry.findMany({
      where: { userId },
      include: { aiObservation: true },
      orderBy: { capturedAt: "desc" },
      take: 25
    }),
    prisma.checkIn.findMany({
      where: { userId },
      include: { zones: true, triggerLogs: { include: { knownTrigger: true } } },
      orderBy: { loggedAt: "desc" },
      take: 60
    }),
    prisma.routineCompletion.findMany({
      where: { userId },
      include: { routine: true },
      orderBy: { completedAt: "desc" },
      take: 30
    }),
    prisma.productUsageLog.findMany({
      where: { userId },
      include: { product: true },
      orderBy: { usedAt: "desc" },
      take: 80
    }),
    prisma.product.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50
    }),
    prisma.photoComparison.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 10
    }),
    prisma.medicalSource.findMany({
      where: { active: true, sourceType: { in: ["validated_measure", "clinical_guideline"] } },
      take: 6,
      select: { id: true, sourceName: true, organization: true, relevantAppAreas: true }
    }),
    prisma.aIInsight.findMany({
      where: { userId, userFeedback: { in: ["not_useful", "inaccurate"] } },
      select: { title: true },
      orderBy: { generatedAt: "desc" },
      take: 50
    })
  ]);

  const rejectedTitles = new Set(rejectedInsights.map((insight) => insight.title));
  const createInsight = async (draft: InsightDraft) => {
    const refinedDraft = await refineInsightDraftWithOpenAI(draft);
    return prisma.aIInsight.create({
      data: {
        userId,
        ...refinedDraft,
        summary: sanitizeMedicalCopy(refinedDraft.summary),
        ...promptTrace(INSIGHT_GENERATION_PROMPT)
      }
    });
  };
  const createDraft = (draft: InsightDraft | null) => {
    if (!draft || rejectedTitles.has(draft.title)) return null;
    return createInsight(draft);
  };
  const photoCount = photos.length;
  const checkInCount = checkIns.length;
  const sourceIds = sources.map((source) => source.id);
  const highItch = checkIns.filter((checkIn) => (checkIn.itchScore ?? 0) >= 7);
  const alcoholHighItch = highItch.filter((checkIn) => checkIn.alcohol === true);
  const sweatHighItch = highItch.filter((checkIn) => checkIn.workoutSweat === true);
  const fragranceHighItch = highItch.filter((checkIn) => checkIn.fragranceOrDetergentExposure === true);
  const highItchKnownTriggerCounts = highItch
    .flatMap((checkIn) =>
      (checkIn.triggerLogs ?? []).map((triggerLog) => ({
        checkIn,
        knownTriggerId: triggerLog.knownTriggerId,
        label: triggerLog.knownTrigger.label
      }))
    )
    .reduce<Record<string, { label: string; checkIns: typeof checkIns }>>((acc, entry) => {
      if (!acc[entry.knownTriggerId]) acc[entry.knownTriggerId] = { label: entry.label, checkIns: [] };
      acc[entry.knownTriggerId].checkIns.push(entry.checkIn);
      return acc;
    }, {});
  const repeatedKnownTrigger = Object.entries(highItchKnownTriggerCounts).find(([, entry]) => entry.checkIns.length >= 3);
  const persistentZone = checkIns
    .flatMap((checkIn) => checkIn.zones.map((zone) => ({ ...zone, loggedAt: checkIn.loggedAt })))
    .reduce<Record<string, number>>((acc, zone) => {
      if ((zone.itchScore ?? 0) >= 6 || (zone.inflammationScore ?? 0) >= 6) {
        acc[zone.skinZoneId] = (acc[zone.skinZoneId] ?? 0) + 1;
      }
      return acc;
    }, {});
  const persistentZoneEntry = Object.entries(persistentZone).find(([, count]) => count >= 7);

  const safetyDraft = await createDraft(safetyEscalationInsight(checkIns, sources));
  if (safetyDraft) return safetyDraft;

  const persistentTitle = "Persistent symptoms worth preparing for";
  if (persistentZoneEntry && !rejectedTitles.has(persistentTitle)) {
    const relatedCheckIns = checkIns
      .filter((checkIn) => checkIn.zones.some((zone) => zone.skinZoneId === persistentZoneEntry[0]))
      .slice(0, 10)
      .map((checkIn) => checkIn.id);

    return createInsight({
        insightType: "clinician_prep",
        title: persistentTitle,
        summary:
          "You have repeated higher symptom logs for one zone. This may be worth bringing to a clinician, especially if it persists or worsens.",
        evidenceJson: { zoneId: persistentZoneEntry[0], repeatedHigherSymptomLogs: persistentZoneEntry[1] },
        evidenceType: "safety_escalation",
        medicalSourceIds: sourceIds,
        confidence: "medium",
        safetyCategory: "clinician_discussion",
        relatedPhotoIds: [],
        relatedCheckInIds: relatedCheckIns
    });
  }

  const alcoholTitle = "Alcohol appears in higher-itch logs";
  if (alcoholHighItch.length >= 3 && !rejectedTitles.has(alcoholTitle)) {
    return createInsight({
        insightType: "trigger_association",
        title: alcoholTitle,
        summary:
          "At least three of your higher-itch check-ins also logged alcohol. This is an association in your history, not proof of cause.",
        evidenceJson: { highItchCheckIns: highItch.length, alcoholHighItchCheckIns: alcoholHighItch.length },
        evidenceType: "user_history",
        medicalSourceIds: [],
        confidence: highItch.length >= 5 ? "medium" : "low",
        safetyCategory: "tracking",
        relatedPhotoIds: [],
        relatedCheckInIds: alcoholHighItch.map((checkIn) => checkIn.id)
    });
  }

  const sweatTitle = "Sweat shows up near higher-itch days";
  if (sweatHighItch.length >= 3 && !rejectedTitles.has(sweatTitle)) {
    return createInsight({
        insightType: "trigger_association",
        title: sweatTitle,
        summary:
          "Several higher-itch check-ins also logged workout or sweat. Keep pairing sweat context with photos to see whether this pattern repeats.",
        evidenceJson: { highItchCheckIns: highItch.length, sweatHighItchCheckIns: sweatHighItch.length },
        evidenceType: "user_history",
        medicalSourceIds: [],
        confidence: highItch.length >= 5 ? "medium" : "low",
        safetyCategory: "tracking",
        relatedPhotoIds: [],
        relatedCheckInIds: sweatHighItch.map((checkIn) => checkIn.id)
    });
  }

  const fragranceTitle = "Fragrance or detergent exposure may be worth watching";
  if (fragranceHighItch.length >= 3 && !rejectedTitles.has(fragranceTitle)) {
    const triggerSources = sources
      .filter((source) => source.relevantAppAreas.includes("trigger_tracking"))
      .map((source) => source.id);
    return createInsight({
        insightType: "trigger_association",
        title: fragranceTitle,
        summary:
          "You logged fragrance or detergent exposure on multiple higher-symptom days. This is a tracking signal to review, not a diagnosis or allergy determination.",
        evidenceJson: { highItchCheckIns: highItch.length, fragranceHighItchCheckIns: fragranceHighItch.length },
        evidenceType: "clinical_guideline",
        medicalSourceIds: triggerSources,
        confidence: "medium",
        safetyCategory: "tracking",
        relatedPhotoIds: [],
        relatedCheckInIds: fragranceHighItch.map((checkIn) => checkIn.id)
    });
  }

  if (repeatedKnownTrigger) {
    const [knownTriggerId, entry] = repeatedKnownTrigger;
    const title = `${entry.label} appears in higher-itch logs`;
    if (!rejectedTitles.has(title)) {
      return createInsight({
          insightType: "trigger_association",
          title,
          summary:
            `You logged ${entry.label} on at least three higher-itch check-ins. This is an association in your history, not proof that the trigger caused symptoms.`,
          evidenceJson: { knownTriggerId, highItchCheckIns: highItch.length, matchingHighItchCheckIns: entry.checkIns.length },
          evidenceType: "user_history",
          medicalSourceIds: [],
          confidence: entry.checkIns.length >= 5 ? "medium" : "low",
          safetyCategory: "tracking",
          relatedPhotoIds: [],
          relatedCheckInIds: entry.checkIns.map((checkIn) => checkIn.id)
      });
    }
  }

  const routineDraft = await createDraft(routineAssociationInsight(checkIns, routineCompletions));
  if (routineDraft) return routineDraft;

  const moisturizerDraft = await createDraft(moisturizerConsistencyInsight(products, productUsageLogs, sources));
  if (moisturizerDraft) return moisturizerDraft;

  const routineContextTitle = "Routine history is ready for comparison";
  if (routineCompletions.length >= 3 && checkIns.length >= 3 && !rejectedTitles.has(routineContextTitle)) {
    const recentRoutineNames = Array.from(new Set(routineCompletions.slice(0, 7).map((completion) => completion.routine.name)));
    return createInsight({
        insightType: "routine_context",
        title: routineContextTitle,
        summary:
          "You have enough routine completions to compare against symptom and photo history. Keep logging skipped days too so the pattern is not one-sided.",
        evidenceJson: { routineCompletions: routineCompletions.length, recentRoutineNames },
        evidenceType: "user_history",
        medicalSourceIds: [],
        confidence: "medium",
        safetyCategory: "tracking",
        relatedPhotoIds: [],
        relatedCheckInIds: checkIns.slice(0, 8).map((checkIn) => checkIn.id)
    });
  }

  const photoTrendTitle = "Photo comparisons are accumulating";
  if (comparisons.length >= 2 && !rejectedTitles.has(photoTrendTitle)) {
    return createInsight({
        insightType: "photo_trend",
        title: photoTrendTitle,
        summary:
          "You now have multiple same-zone photo comparisons. Use consistent lighting and angle before treating visual changes as a trend.",
        evidenceJson: { comparisonCount: comparisons.length },
        evidenceType: "user_history",
        medicalSourceIds: [],
        confidence: "medium",
        safetyCategory: "visual_tracking",
        relatedPhotoIds: comparisons.flatMap((comparison) =>
          [comparison.photoEntryId, comparison.comparisonPhotoEntryId].filter((id): id is string => Boolean(id))
        ),
        relatedCheckInIds: []
    });
  }

  const baselineTitle = "Start your visual baseline";
  if (photoCount === 0 && !rejectedTitles.has(baselineTitle)) {
    return createInsight({
        insightType: "baseline_setup",
        title: baselineTitle,
        summary: "Add a first photo for one skin zone. A few consistent photos will make future comparisons more useful.",
        evidenceJson: { photoCount, checkInCount },
        evidenceType: "user_history",
        medicalSourceIds: [],
        confidence: "low",
        safetyCategory: "baseline_building",
        relatedPhotoIds: [],
        relatedCheckInIds: []
    });
  }

  const comparisonSetTitle = "Build a stronger comparison set";
  if (photoCount < 3 && !rejectedTitles.has(comparisonSetTitle)) {
    return createInsight({
        insightType: "photo_quality_setup",
        title: comparisonSetTitle,
        summary: "You have started a photo history. Keep using similar lighting and angles so future trend insights can be more reliable.",
        evidenceJson: { photoCount, checkInCount },
        evidenceType: "user_history",
        medicalSourceIds: [],
        confidence: "low",
        safetyCategory: "baseline_building",
        relatedPhotoIds: [],
        relatedCheckInIds: []
    });
  }

  const fallbackTitle = "Keep symptoms and photos paired";
  return createInsight({
      insightType: "guided_tracking",
      title: rejectedTitles.has(fallbackTitle) ? "More context will improve future insights" : fallbackTitle,
      summary: rejectedTitles.has(fallbackTitle)
        ? "Your previous feedback is saved. Keep logging photos, symptoms, products, and routines so future cards can use stronger evidence."
        : "Your logs are ready for early trend review. Pairing photos with itch, dryness, products, and routines makes future associations stronger.",
      evidenceJson: { photoCount, checkInCount, rejectedInsightTitles: Array.from(rejectedTitles) },
      evidenceType: "general_education",
      medicalSourceIds: sourceIds,
      confidence: "medium",
      safetyCategory: "education",
      relatedPhotoIds: [],
      relatedCheckInIds: []
  });
}

export async function insightRoutes(app: FastifyInstance) {
  app.get("/insights", { preHandler: app.authenticate }, async (request) => {
    const insights = await prisma.aIInsight.findMany({
      where: { userId: request.user.sub },
      orderBy: { generatedAt: "desc" },
      take: 50
    });

    return insights.map(mapInsight);
  });

  app.post("/insights/generate", { preHandler: app.authenticate }, async (request, reply) => {
    if (!(await hasActiveConsent(request.user.sub, "ai_insight_generation"))) {
      return reply.code(403).send({ message: "AI insight generation consent is required." });
    }

    const insight = await createEarlyInsight(request.user.sub);
    if (!insight) {
      return reply.code(409).send({ message: "No new insight candidate is ready after applying your recent feedback." });
    }
    return mapInsight(insight);
  });

  app.patch("/insights/:id/feedback", { preHandler: app.authenticate }, async (request) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = feedbackSchema.parse(request.body);
    await prisma.aIInsight.findFirstOrThrow({
      where: { id: params.id, userId: request.user.sub }
    });
    const insight = await prisma.aIInsight.update({
      where: { id: params.id },
      data: { userFeedback: body.userFeedback }
    });

    return mapInsight(insight);
  });
}
