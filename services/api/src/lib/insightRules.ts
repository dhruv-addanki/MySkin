import type { Prisma } from "@prisma/client";

export interface InsightDraft {
  insightType: string;
  title: string;
  summary: string;
  evidenceJson: Prisma.InputJsonObject;
  evidenceType: string;
  medicalSourceIds: string[];
  confidence: "low" | "medium" | "high";
  safetyCategory: string;
  relatedPhotoIds: string[];
  relatedCheckInIds: string[];
}

export interface CheckInForInsight {
  id: string;
  loggedAt: Date;
  itchScore: number | null;
  drynessScore: number | null;
  inflammationScore: number | null;
  painBurningScore?: number | null;
  sleepImpact?: boolean | null;
  weepingOozingLevel?: string | null;
  crustingLevel?: string | null;
  eyeAreaInvolved?: boolean | null;
  rapidSpreading?: boolean | null;
  feverOrSystemicSymptoms?: boolean | null;
  infectionLikeDescription?: string | null;
}

export interface RoutineCompletionForInsight {
  completedAt: Date;
  routine: { name: string };
}

export interface ProductForInsight {
  id: string;
  name: string;
  productType: string;
}

export interface ProductUsageForInsight {
  usedAt: Date;
  productId: string;
  product: ProductForInsight;
}

export interface SourceForInsight {
  id: string;
  sourceName: string;
  organization: string;
  relevantAppAreas: string[];
}

export function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function mean(values: number[]) {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function symptomScore(checkIn: CheckInForInsight) {
  const scores = [checkIn.itchScore, checkIn.drynessScore, checkIn.inflammationScore].filter((value): value is number => typeof value === "number");
  return mean(scores);
}

function rounded(value: number) {
  return Math.round(value * 10) / 10;
}

function isMoisturizer(product: ProductForInsight) {
  const text = `${product.productType} ${product.name}`.toLowerCase();
  return text.includes("moisturizer") || text.includes("moisturiser") || text.includes("emollient");
}

function hasModerateOrSevereLevel(value?: string | null) {
  return value === "moderate" || value === "severe";
}

export function safetyEscalationInsight(checkIns: CheckInForInsight[], sources: SourceForInsight[]): InsightDraft | null {
  const safetySources = sources
    .filter(
      (source) =>
        source.relevantAppAreas.includes("safety_escalation") ||
        source.relevantAppAreas.includes("clinician_followup") ||
        /atopic|eczema|dermatitis/i.test(source.sourceName)
    )
    .map((source) => source.id);
  if (safetySources.length === 0) return null;

  const concernEntries = checkIns
    .flatMap((checkIn) => {
      const reasons: string[] = [];
      if ((checkIn.painBurningScore ?? 0) >= 8) reasons.push("severe pain or burning score");
      if (checkIn.eyeAreaInvolved) reasons.push("eye-area involvement");
      if (checkIn.rapidSpreading) reasons.push("rapid spreading");
      if (checkIn.feverOrSystemicSymptoms) reasons.push("fever or systemic symptoms");
      if (hasModerateOrSevereLevel(checkIn.weepingOozingLevel)) reasons.push(`${checkIn.weepingOozingLevel} weeping or oozing`);
      if (hasModerateOrSevereLevel(checkIn.crustingLevel)) reasons.push(`${checkIn.crustingLevel} crusting`);
      if (checkIn.infectionLikeDescription?.trim()) reasons.push("infection-like concern described by user");
      if (reasons.length === 0) return [];
      return [{ checkIn, reasons }];
    })
    .slice(0, 8);

  if (concernEntries.length === 0) return null;

  const reasonCounts = concernEntries
    .flatMap((entry) => entry.reasons)
    .reduce<Record<string, number>>((acc, reason) => {
      acc[reason] = (acc[reason] ?? 0) + 1;
      return acc;
    }, {});
  const hasHigherRiskContext = concernEntries.some((entry) =>
    entry.reasons.some((reason) => ["eye-area involvement", "rapid spreading", "fever or systemic symptoms"].includes(reason))
  );

  return {
    insightType: "clinician_prep",
    title: "Some logged symptoms may be worth discussing",
    summary:
      "You logged symptoms or context that can be useful to discuss with a clinician, especially if they persist, worsen, or feel unusual for you. MySkin is not diagnosing the cause.",
    evidenceJson: {
      matchedCheckIns: concernEntries.length,
      reasons: reasonCounts,
      sourceUse: "Guideline-backed clinician-discussion prompt based on user-entered check-in context."
    },
    evidenceType: "safety_escalation",
    medicalSourceIds: safetySources,
    confidence: hasHigherRiskContext || concernEntries.length >= 2 ? "medium" : "low",
    safetyCategory: "clinician_discussion",
    relatedPhotoIds: [],
    relatedCheckInIds: concernEntries.map((entry) => entry.checkIn.id)
  };
}

export function routineAssociationInsight(checkIns: CheckInForInsight[], routineCompletions: RoutineCompletionForInsight[]): InsightDraft | null {
  const routineDays = new Set(routineCompletions.map((completion) => dayKey(completion.completedAt)));
  if (routineDays.size < 3) return null;

  const scoredCheckIns = checkIns
    .map((checkIn) => ({ checkIn, score: symptomScore(checkIn), day: dayKey(checkIn.loggedAt) }))
    .filter((entry): entry is { checkIn: CheckInForInsight; score: number; day: string } => entry.score !== null);
  const routineDayCheckIns = scoredCheckIns.filter((entry) => routineDays.has(entry.day));
  const otherDayCheckIns = scoredCheckIns.filter((entry) => !routineDays.has(entry.day));
  if (routineDayCheckIns.length < 3 || otherDayCheckIns.length < 3) return null;

  const routineAverage = mean(routineDayCheckIns.map((entry) => entry.score));
  const otherAverage = mean(otherDayCheckIns.map((entry) => entry.score));
  if (routineAverage === null || otherAverage === null) return null;

  const routineNames = Array.from(new Set(routineCompletions.map((completion) => completion.routine.name))).slice(0, 4);
  const evidenceJson = {
    routineLoggedDays: routineDays.size,
    routineDayCheckIns: routineDayCheckIns.length,
    otherDayCheckIns: otherDayCheckIns.length,
    averageSymptomScoreOnRoutineDays: rounded(routineAverage),
    averageSymptomScoreOnOtherLoggedDays: rounded(otherAverage),
    routineNames
  };
  const relatedCheckInIds = [...routineDayCheckIns, ...otherDayCheckIns].slice(0, 12).map((entry) => entry.checkIn.id);
  const confidence = routineDayCheckIns.length >= 5 && otherDayCheckIns.length >= 5 ? "medium" : "low";

  if (routineAverage + 1 <= otherAverage) {
    return {
      insightType: "routine_association",
      title: "Symptoms are lower on logged routine days",
      summary:
        "On days when you logged a routine completion, your average symptom score was lower than on other check-in days. This is an association in your logs, not proof that the routine caused the change.",
      evidenceJson,
      evidenceType: "user_history",
      medicalSourceIds: [],
      confidence,
      safetyCategory: "tracking",
      relatedPhotoIds: [],
      relatedCheckInIds
    };
  }

  if (routineAverage >= otherAverage + 1) {
    return {
      insightType: "routine_association",
      title: "Routine days still include higher symptoms",
      summary:
        "Your routine completions often appear on higher-symptom days. This may mean you log routines during flares, so keep pairing routine timing with photos and check-ins before drawing conclusions.",
      evidenceJson,
      evidenceType: "user_history",
      medicalSourceIds: [],
      confidence,
      safetyCategory: "tracking",
      relatedPhotoIds: [],
      relatedCheckInIds
    };
  }

  return null;
}

export function moisturizerConsistencyInsight(
  products: ProductForInsight[],
  productUsageLogs: ProductUsageForInsight[],
  sources: SourceForInsight[],
  now = new Date()
): InsightDraft | null {
  const moisturizerProducts = products.filter(isMoisturizer);
  if (moisturizerProducts.length === 0) return null;

  const moisturizerIds = new Set(moisturizerProducts.map((product) => product.id));
  const windowStart = new Date(now);
  windowStart.setUTCDate(windowStart.getUTCDate() - 6);
  windowStart.setUTCHours(0, 0, 0, 0);
  const usageDays = new Set(
    productUsageLogs
      .filter((log) => moisturizerIds.has(log.productId) && log.usedAt >= windowStart && log.usedAt <= now)
      .map((log) => dayKey(log.usedAt))
  );

  if (usageDays.size >= 3) return null;

  const sourceIds = sources
    .filter((source) => source.relevantAppAreas.includes("routine_tracking") || /atopic|eczema/i.test(source.sourceName))
    .map((source) => source.id);
  if (sourceIds.length === 0) return null;

  return {
    insightType: "guideline_education",
    title: "Moisturizer logging can strengthen routine insights",
    summary:
      "Eczema care guidance commonly emphasizes moisturizer or emollient routines. You logged moisturizer use on fewer than three days this week, so more consistent logging can make future routine insights stronger.",
    evidenceJson: {
      moisturizerProductIds: Array.from(moisturizerIds),
      moisturizerLoggedDaysLast7: usageDays.size,
      sourceUse: "Guideline-backed education; not a personalized treatment instruction."
    },
    evidenceType: "clinical_guideline",
    medicalSourceIds: sourceIds,
    confidence: "low",
    safetyCategory: "education",
    relatedPhotoIds: [],
    relatedCheckInIds: []
  };
}
