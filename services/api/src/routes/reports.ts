import type { FastifyInstance } from "fastify";
import { z } from "zod";
import PDFDocument from "pdfkit";
import { prisma } from "../lib/prisma";
import { hasActiveConsent } from "../lib/consent";
import { REPORT_SUMMARY_PROMPT, promptTrace } from "../lib/promptVersions";

export const reportSchema = z.object({
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  includedZoneIds: z.array(z.string()).default([]),
  includedSections: z
    .array(z.string())
    .default(["photos", "check_ins", "products", "routines", "insights", "medical_sources"])
});

export const annotationSchema = z.object({
  sectionKey: z.string().min(1),
  note: z.string().nullable().optional(),
  replacementText: z.string().nullable().optional(),
  hidden: z.boolean().default(false)
});

export function reportIncludes(report: { includedSections: string[] }, sectionKey: string) {
  return report.includedSections.length === 0 || report.includedSections.includes(sectionKey);
}

export function reportSummaryPromptTrace() {
  return promptTrace(REPORT_SUMMARY_PROMPT);
}

function average(values: Array<number | null | undefined>) {
  const numeric = values.filter((value): value is number => typeof value === "number");
  if (!numeric.length) return null;
  return Math.round((numeric.reduce((sum, value) => sum + value, 0) / numeric.length) * 10) / 10;
}

function symptomScore(checkIn: any) {
  return [
    checkIn.itchScore,
    checkIn.drynessScore,
    checkIn.inflammationScore,
    checkIn.painBurningScore,
    checkIn.scratchingTouchingScore
  ].reduce((sum, value) => sum + (typeof value === "number" ? value : 0), 0);
}

function trendFor(checkIns: any[], field: string) {
  if (checkIns.length < 4) return null;
  const midpoint = Math.floor(checkIns.length / 2);
  const first = checkIns.slice(0, midpoint);
  const second = checkIns.slice(midpoint);
  const firstAverage = average(first.map((checkIn) => checkIn[field]));
  const secondAverage = average(second.map((checkIn) => checkIn[field]));
  if (firstAverage == null || secondAverage == null) return null;
  const delta = Math.round((secondAverage - firstAverage) * 10) / 10;
  const direction = Math.abs(delta) < 0.5 ? "stable" : delta > 0 ? "higher" : "lower";
  return { field, firstAverage, secondAverage, delta, direction };
}

function countLevels(checkIns: any[], field: string) {
  return checkIns.reduce<Record<string, number>>((acc, checkIn) => {
    const value = checkIn[field];
    if (value && value !== "none" && value !== "unknown") acc[value] = (acc[value] ?? 0) + 1;
    return acc;
  }, {});
}

function safetyContextReasons(checkIn: any) {
  const reasons: string[] = [];
  if ((checkIn.painBurningScore ?? 0) >= 8) reasons.push("severe pain or burning score");
  if (checkIn.eyeAreaInvolved) reasons.push("eye-area involvement");
  if (checkIn.rapidSpreading) reasons.push("rapid spreading");
  if (checkIn.feverOrSystemicSymptoms) reasons.push("fever or systemic symptoms");
  if (checkIn.weepingOozingLevel === "moderate" || checkIn.weepingOozingLevel === "severe") reasons.push(`${checkIn.weepingOozingLevel} weeping or oozing`);
  if (checkIn.crustingLevel === "moderate" || checkIn.crustingLevel === "severe") reasons.push(`${checkIn.crustingLevel} crusting`);
  if (checkIn.infectionLikeDescription?.trim()) reasons.push("infection-like concern described by user");
  return reasons;
}

function topLevel(values: string[]) {
  const counts = values.reduce<Record<string, number>>((acc, value) => {
    if (value && value !== "unknown") acc[value] = (acc[value] ?? 0) + 1;
    return acc;
  }, {});
  const [level, count] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0] ?? [];
  return level ? { level, count } : null;
}

function routineCompletionSummary(completion: any) {
  const steps = [...(completion.stepCompletions ?? [])]
    .sort((a: any, b: any) => (a.routineStep?.sortOrder ?? 0) - (b.routineStep?.sortOrder ?? 0))
    .map((stepCompletion: any) => ({
      actionLabel: stepCompletion.routineStep?.actionLabel ?? "Routine step",
      productName: stepCompletion.routineStep?.product?.name ?? null,
      zoneName: stepCompletion.routineStep?.skinZone?.name ?? null,
      completed: stepCompletion.completed,
      skippedReason: stepCompletion.skippedReason ?? null
    }));
  const completedStepCount = steps.filter((step: any) => step.completed).length;
  const skippedSteps = steps.filter((step: any) => !step.completed);
  return {
    id: completion.id,
    completedAt: completion.completedAt,
    routineName: completion.routine?.name ?? "Routine",
    note: completion.note ?? null,
    completedStepCount,
    skippedStepCount: skippedSteps.length,
    totalStepCount: steps.length,
    steps,
    skippedSteps
  };
}

export function buildReportDerivedSections(data: {
  user: any;
  skinZones: any[];
  photos: any[];
  checkIns: any[];
  products: any[];
  productUsageLogs: any[];
  routineCompletions: any[];
  insights: any[];
}) {
  const sortedCheckIns = [...data.checkIns].sort((a, b) => Date.parse(a.loggedAt) - Date.parse(b.loggedAt));
  const worstFlareDays = [...data.checkIns]
    .map((checkIn) => ({
      id: checkIn.id,
      loggedAt: checkIn.loggedAt,
      zoneNames: (checkIn.zones ?? []).map((zone: any) => zone.skinZone?.name).filter(Boolean),
      itchScore: checkIn.itchScore,
      drynessScore: checkIn.drynessScore,
      inflammationScore: checkIn.inflammationScore,
      painBurningScore: checkIn.painBurningScore,
      totalTrackedSymptomScore: symptomScore(checkIn),
      note: checkIn.freeformNote
    }))
    .filter((entry) => entry.totalTrackedSymptomScore > 0)
    .sort((a, b) => b.totalTrackedSymptomScore - a.totalTrackedSymptomScore)
    .slice(0, 5);

  const symptomTrends = ["itchScore", "drynessScore", "inflammationScore", "painBurningScore", "sleepQualityScore"]
    .map((field) => trendFor(sortedCheckIns, field))
    .filter((trend): trend is NonNullable<ReturnType<typeof trendFor>> => Boolean(trend));

  const poemInspiredWeeklySummary =
    data.checkIns.length >= 3
      ? {
          checkInCount: data.checkIns.length,
          averageItch: average(data.checkIns.map((checkIn) => checkIn.itchScore)),
          averageDryness: average(data.checkIns.map((checkIn) => checkIn.drynessScore)),
          sleepImpactLogs: data.checkIns.filter((checkIn) => checkIn.sleepImpact === true).length,
          bleeding: countLevels(data.checkIns, "bleedingLevel"),
          weeping: countLevels(data.checkIns, "weepingOozingLevel"),
          cracking: countLevels(data.checkIns, "crackingLevel"),
          flaking: countLevels(data.checkIns, "flakingLevel"),
          label: "POEM-inspired symptom concepts; not an official POEM score."
        }
      : null;

  const observations = data.photos.map((photo) => photo.aiObservation).filter(Boolean);
  const visualObservationSummary = observations.length
    ? {
        label: "EASI-inspired visual observation concepts; not a clinical EASI score.",
        observationCount: observations.length,
        poorQualityCount: observations.filter((observation: any) => observation.imageQuality === "poor").length,
        commonDrynessLevel: topLevel(observations.map((observation: any) => observation.drynessLevel)),
        commonInflammationColorChangeLevel: topLevel(observations.map((observation: any) => observation.inflammationColorChangeLevel)),
        commonExcoriationSignsLevel: topLevel(observations.map((observation: any) => observation.excoriationSignsLevel)),
        commonAffectedAreaSize: topLevel(observations.map((observation: any) => observation.affectedAreaSize))
      }
    : null;

  const triggerAssociations = data.insights
    .filter((insight) => insight.insightType === "trigger_association")
    .map((insight) => ({
      title: insight.title,
      summary: insight.summary,
      confidence: insight.confidence,
      evidenceType: insight.evidenceType
    }));

  const prescribedProducts = data.products.filter((product) => product.prescription || product.productType === "prescription_topical");
  const prescribedProductIds = new Set(prescribedProducts.map((product) => product.id));
  const prescribedTopicalUsage = data.productUsageLogs
    .filter((log) => prescribedProductIds.has(log.productId))
    .map((log) => ({
      usedAt: log.usedAt,
      productName: log.product?.name ?? "Prescription product",
      zoneName: log.skinZone?.name ?? null,
      amount: log.amount ?? null,
      reactionNote: log.reactionNote ?? null
    }));

  const routineCompletionSummaries = data.routineCompletions.map(routineCompletionSummary);

  const clinicianDiscussionContext = data.checkIns
    .map((checkIn) => ({
      id: checkIn.id,
      loggedAt: checkIn.loggedAt,
      zoneNames: (checkIn.zones ?? []).map((zone: any) => zone.skinZone?.name).filter(Boolean),
      reasons: safetyContextReasons(checkIn),
      userDescription: checkIn.infectionLikeDescription ?? null
    }))
    .filter((entry) => entry.reasons.length > 0)
    .slice(0, 8);

  const questions = new Set<string>();
  if (worstFlareDays.length) questions.add("Which details from my worst flare days are most useful for treatment decisions?");
  if (triggerAssociations.length) questions.add("Do any of these repeated trigger associations warrant allergy, irritant, or routine review?");
  if (prescribedTopicalUsage.length) questions.add("Is my prescribed topical use pattern appropriate for the zones where I am using it?");
  if (clinicianDiscussionContext.length) questions.add("Do any of these logged symptoms or context details warrant follow-up or a different monitoring plan?");
  if (visualObservationSummary) questions.add("Do my photo observations suggest anything I should monitor more closely between visits?");
  if (data.routineCompletions.length) questions.add("How should I adjust or simplify my routine if symptoms continue despite regular completion?");
  if (!questions.size) questions.add("What should I track before my next visit to make follow-up more useful?");

  return {
    userSummary: {
      name: data.user.name,
      ageRange: data.user.ageRange,
      skinToneDescription: data.user.skinToneDescription,
      eczemaHistorySummary: data.user.eczemaHistorySummary,
      clinicianDiagnosisStatus: data.user.clinicianDiagnosisStatus
    },
    activeZones: data.skinZones.map((zone) => ({ id: zone.id, name: zone.name, bodyRegion: zone.bodyRegion })),
    worstFlareDays,
    symptomTrends,
    poemInspiredWeeklySummary,
    visualObservationSummary,
    triggerAssociations,
    prescribedTopicalUsage,
    routineCompletionSummaries,
    clinicianDiscussionContext,
    questionsForDermatologist: Array.from(questions)
  };
}

async function loadReportPreview(userId: string, reportId: string) {
  const report = await prisma.dermReport.findFirstOrThrow({
    where: { id: reportId, userId }
  });

  const zoneFilter = report.includedZoneIds.length
    ? { zones: { some: { skinZoneId: { in: report.includedZoneIds } } } }
    : {};

  const [user, skinZones, photos, checkIns, products, productUsageLogs, routines, routineCompletions, insights, sources, annotations] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.skinZone.findMany({
      where: { userId, ...(report.includedZoneIds.length ? { id: { in: report.includedZoneIds } } : {}) },
      orderBy: { createdAt: "asc" }
    }),
    reportIncludes(report, "photos")
      ? prisma.photoEntry.findMany({
          where: {
            userId,
            capturedAt: { gte: report.startDate, lte: report.endDate },
            ...(report.includedZoneIds.length ? { skinZoneId: { in: report.includedZoneIds } } : {})
          },
          include: { aiObservation: true, skinZone: true },
          orderBy: { capturedAt: "asc" }
        })
      : Promise.resolve([]),
    reportIncludes(report, "check_ins")
      ? prisma.checkIn.findMany({
          where: {
            userId,
            loggedAt: { gte: report.startDate, lte: report.endDate },
            ...zoneFilter
          },
          include: { zones: { include: { skinZone: true } } },
          orderBy: { loggedAt: "asc" }
        })
      : Promise.resolve([]),
    reportIncludes(report, "products") ? prisma.product.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }) : Promise.resolve([]),
    reportIncludes(report, "products")
      ? prisma.productUsageLog.findMany({
          where: {
            userId,
            usedAt: { gte: report.startDate, lte: report.endDate },
            ...(report.includedZoneIds.length ? { skinZoneId: { in: report.includedZoneIds } } : {})
          },
          include: { product: true, skinZone: true },
          orderBy: { usedAt: "asc" }
        })
      : Promise.resolve([]),
    reportIncludes(report, "routines")
      ? prisma.routine.findMany({ where: { userId }, include: { steps: { include: { product: true, skinZone: true }, orderBy: { sortOrder: "asc" } } } })
      : Promise.resolve([]),
    reportIncludes(report, "routines")
      ? prisma.routineCompletion.findMany({
          where: { userId, completedAt: { gte: report.startDate, lte: report.endDate } },
          include: {
            routine: true,
            stepCompletions: {
              include: { routineStep: { include: { product: true, skinZone: true } } }
            }
          },
          orderBy: { completedAt: "asc" }
        })
      : Promise.resolve([]),
    reportIncludes(report, "insights")
      ? prisma.aIInsight.findMany({
          where: { userId, generatedAt: { gte: report.startDate, lte: report.endDate } },
          orderBy: { generatedAt: "asc" }
        })
      : Promise.resolve([]),
    reportIncludes(report, "medical_sources") ? prisma.medicalSource.findMany({ where: { active: true }, orderBy: { organization: "asc" } }) : Promise.resolve([]),
    prisma.dermReportAnnotation.findMany({
      where: { userId, dermReportId: reportId },
      orderBy: { updatedAt: "desc" }
    })
  ]);

  return {
    report,
    sections: {
      summary: {
        photos: photos.length,
        checkIns: checkIns.length,
        products: products.length,
        productUsageLogs: productUsageLogs.length,
        routines: routines.length,
        routineCompletions: routineCompletions.length,
        insights: insights.length
      },
      photos,
      checkIns,
      products,
      productUsageLogs,
      routines,
      routineCompletions,
      insights,
      medicalSources: sources,
      annotations,
      derived: buildReportDerivedSections({
        user,
        skinZones,
        photos,
        checkIns,
        products,
        productUsageLogs,
        routineCompletions,
        insights
      })
    }
  };
}

function annotationFor(annotations: any[], sectionKey: string) {
  return annotations.find((annotation) => annotation.sectionKey === sectionKey);
}

function isHidden(annotations: any[], sectionKey: string) {
  return annotationFor(annotations, sectionKey)?.hidden === true;
}

function addPdfSection(doc: PDFKit.PDFDocument, title: string) {
  doc.moveDown(0.8);
  doc.fontSize(14).fillColor("#18211f").text(title, { underline: false });
  doc.moveDown(0.3);
  doc.fontSize(10).fillColor("#18211f");
}

function dateText(value: Date | string) {
  return new Date(value).toLocaleDateString();
}

export async function reportRoutes(app: FastifyInstance) {
  app.get("/reports", { preHandler: app.authenticate }, async (request) => {
    return prisma.dermReport.findMany({
      where: { userId: request.user.sub },
      orderBy: { generatedAt: "desc" }
    });
  });

  app.post("/reports", { preHandler: app.authenticate }, async (request, reply) => {
    if (!(await hasActiveConsent(request.user.sub, "report_generation"))) {
      return reply.code(403).send({ message: "Report generation consent is required." });
    }

    const body = reportSchema.parse(request.body);
    return prisma.dermReport.create({
      data: {
        userId: request.user.sub,
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
        includedZoneIds: body.includedZoneIds,
        includedSections: body.includedSections,
        ...reportSummaryPromptTrace()
      }
    });
  });

  app.get("/reports/:id/preview", { preHandler: app.authenticate }, async (request) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    return loadReportPreview(request.user.sub, params.id);
  });

  app.post("/reports/:id/annotations", { preHandler: app.authenticate }, async (request) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = annotationSchema.parse(request.body);

    const report = await prisma.dermReport.findFirstOrThrow({
      where: { id: params.id, userId: request.user.sub }
    });

    return prisma.dermReportAnnotation.create({
      data: {
        userId: request.user.sub,
        dermReportId: report.id,
        sectionKey: body.sectionKey,
        note: body.note,
        replacementText: body.replacementText,
        hidden: body.hidden
      }
    });
  });

  app.get("/reports/:id/pdf", async (request, reply) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    const query = z.object({ token: z.string().optional() }).parse(request.query);
    const authHeader = request.headers.authorization;
    const token = query.token ?? (authHeader?.startsWith("Bearer ") ? authHeader.slice("Bearer ".length) : undefined);

    if (!token) {
      return reply.code(401).send({ message: "Authentication required" });
    }

    let userId: string;
    try {
      const decoded = app.jwt.verify<{ sub: string; email: string }>(token);
      userId = decoded.sub;
    } catch {
      return reply.code(401).send({ message: "Invalid report download token" });
    }

    const data = await loadReportPreview(userId, params.id);
    const doc = new PDFDocument({ size: "LETTER", margin: 48 });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    const complete = new Promise<Buffer>((resolve) => {
      doc.on("end", () => resolve(Buffer.concat(chunks)));
    });

    doc.fontSize(22).fillColor("#18211f").text("MySkin Dermatologist Report");
    doc.moveDown(0.4);
    doc
      .fontSize(10)
      .fillColor("#65736f")
      .text(
        `${data.report.startDate.toLocaleDateString()} to ${data.report.endDate.toLocaleDateString()}`
      );
    doc.moveDown(0.8);
    doc
      .fontSize(9)
      .fillColor("#65736f")
      .text(
        "MySkin is for personal tracking and clinician-prep support. This report includes user-entered data, photo-derived observations, and source-backed education. It is not a diagnosis or treatment plan."
      );

    addPdfSection(doc, "Summary");
    doc.text(`Photos: ${data.sections.summary.photos}`);
    doc.text(`Check-ins: ${data.sections.summary.checkIns}`);
    doc.text(`Products: ${data.sections.summary.products}`);
    doc.text(`Routines: ${data.sections.summary.routines}`);
    doc.text(`Insights: ${data.sections.summary.insights}`);
    if (data.report.promptKey && data.report.promptVersion) {
      doc.text(`Report summary rules: ${data.report.promptKey} ${data.report.promptVersion}`);
    }

    addPdfSection(doc, "User Summary");
    const userSummary = data.sections.derived.userSummary;
    doc.text(`Name: ${userSummary.name ?? "Not provided"}`);
    doc.text(`Age range: ${userSummary.ageRange ?? "Not provided"}`);
    doc.text(`Clinician diagnosis status: ${userSummary.clinicianDiagnosisStatus ?? "Not provided"}`);
    if (userSummary.eczemaHistorySummary) doc.fillColor("#65736f").text(userSummary.eczemaHistorySummary).fillColor("#18211f");
    if (data.sections.derived.activeZones.length) {
      doc.text(`Active zones: ${data.sections.derived.activeZones.map((zone: any) => zone.name).join(", ")}`);
    }

    if (reportIncludes(data.report, "check_ins") && !isHidden(data.sections.annotations, "check_ins")) {
      addPdfSection(doc, "Worst Flare Days");
      if (data.sections.derived.worstFlareDays.length === 0) doc.text("No higher-symptom check-ins in this report range.");
      for (const day of data.sections.derived.worstFlareDays) {
        doc.text(
          `${dateText(day.loggedAt)} · ${day.zoneNames.join(", ") || "No zone"} · tracked symptom total ${day.totalTrackedSymptomScore}`
        );
        if (day.note) doc.fillColor("#65736f").text(day.note).fillColor("#18211f");
      }

      addPdfSection(doc, "Symptom Trends");
      if (data.sections.derived.symptomTrends.length === 0) doc.text("Not enough check-ins for a directional symptom trend.");
      for (const trend of data.sections.derived.symptomTrends) {
        doc.text(`${trend.field}: ${trend.direction} (${trend.firstAverage} to ${trend.secondAverage})`);
      }

      addPdfSection(doc, "POEM-Inspired Symptom Summary");
      const poem = data.sections.derived.poemInspiredWeeklySummary;
      if (!poem) {
        doc.text("Not enough detailed symptom check-ins for a POEM-inspired summary.");
      } else {
        doc.text(poem.label);
        doc.text(`Check-ins: ${poem.checkInCount}`);
        doc.text(`Average itch: ${poem.averageItch ?? "-"}`);
        doc.text(`Average dryness: ${poem.averageDryness ?? "-"}`);
        doc.text(`Sleep impact logs: ${poem.sleepImpactLogs}`);
        doc.text(`Bleeding logs: ${Object.values(poem.bleeding).reduce((sum: number, count: any) => sum + Number(count), 0)}`);
        doc.text(`Weeping logs: ${Object.values(poem.weeping).reduce((sum: number, count: any) => sum + Number(count), 0)}`);
        doc.text(`Cracking logs: ${Object.values(poem.cracking).reduce((sum: number, count: any) => sum + Number(count), 0)}`);
        doc.text(`Flaking logs: ${Object.values(poem.flaking).reduce((sum: number, count: any) => sum + Number(count), 0)}`);
      }

      addPdfSection(doc, "Clinician Discussion Context");
      if (data.sections.derived.clinicianDiscussionContext.length === 0) {
        doc.text("No specific clinician-discussion context was logged in this report range.");
      } else {
        doc.text("User-entered context only. MySkin is not diagnosing the cause.");
        for (const entry of data.sections.derived.clinicianDiscussionContext.slice(0, 6)) {
          doc.text(`${dateText(entry.loggedAt)} · ${entry.zoneNames.join(", ") || "No zone"} · ${entry.reasons.join(", ")}`);
          if (entry.userDescription) doc.fillColor("#65736f").text(entry.userDescription).fillColor("#18211f");
        }
      }
    }

    if (reportIncludes(data.report, "photos") && !isHidden(data.sections.annotations, "photos")) {
      addPdfSection(doc, "Non-Clinical Visual Observation Summary");
      const visual = data.sections.derived.visualObservationSummary;
      if (!visual) {
        doc.text("No AI photo observations in this report range.");
      } else {
        doc.text(visual.label);
        doc.text(`Observed photos: ${visual.observationCount}`);
        doc.text(`Poor-quality observations: ${visual.poorQualityCount}`);
        if (visual.commonDrynessLevel) doc.text(`Common dryness level: ${visual.commonDrynessLevel.level}`);
        if (visual.commonInflammationColorChangeLevel) doc.text(`Common color-change level: ${visual.commonInflammationColorChangeLevel.level}`);
        if (visual.commonExcoriationSignsLevel) doc.text(`Common scratching/excoriation signs: ${visual.commonExcoriationSignsLevel.level}`);
        if (visual.commonAffectedAreaSize) doc.text(`Common affected area size: ${visual.commonAffectedAreaSize.level}`);
      }
    }

    if (reportIncludes(data.report, "insights") && !isHidden(data.sections.annotations, "insights")) {
      addPdfSection(doc, "Potential Trigger Associations");
      if (data.sections.derived.triggerAssociations.length === 0) doc.text("No trigger-association insight cards in this report range.");
      for (const association of data.sections.derived.triggerAssociations.slice(0, 5)) {
        doc.text(`${association.title} (${association.confidence} confidence)`);
        doc.fillColor("#65736f").text(association.summary).fillColor("#18211f");
      }
    }

    if (reportIncludes(data.report, "products") && !isHidden(data.sections.annotations, "products")) {
      addPdfSection(doc, "Prescribed Topical Usage");
      if (data.sections.derived.prescribedTopicalUsage.length === 0) doc.text("No prescribed topical usage logs in this report range.");
      for (const usage of data.sections.derived.prescribedTopicalUsage.slice(0, 12)) {
        const zoneName = usage.zoneName ? ` · ${usage.zoneName}` : "";
        const amount = usage.amount ? ` · ${usage.amount}` : "";
        doc.text(`${dateText(usage.usedAt)} · ${usage.productName}${zoneName}${amount}`);
      }
    }

    addPdfSection(doc, "Questions To Ask Dermatologist");
    for (const question of data.sections.derived.questionsForDermatologist) {
      doc.text(`- ${question}`);
    }

    if (reportIncludes(data.report, "photos") && !isHidden(data.sections.annotations, "photos")) {
      addPdfSection(doc, "Photo Timeline");
      const photoAnnotation = annotationFor(data.sections.annotations, "photos");
      if (photoAnnotation?.replacementText) doc.fillColor("#65736f").text(photoAnnotation.replacementText).fillColor("#18211f");
      if (data.sections.photos.length === 0) doc.text("No photos in this report range.");
      for (const photo of data.sections.photos.slice(0, 12)) {
        doc.text(`${dateText(photo.capturedAt)} · ${photo.skinZone.name}`);
        doc.fillColor("#65736f").text(photo.aiObservation?.summary ?? photo.userNote ?? "Photo logged.").fillColor("#18211f");
        doc.moveDown(0.2);
      }
    }

    if (reportIncludes(data.report, "check_ins") && !isHidden(data.sections.annotations, "check_ins")) {
      addPdfSection(doc, "Symptom Check-ins");
      const checkInAnnotation = annotationFor(data.sections.annotations, "check_ins");
      if (checkInAnnotation?.replacementText) doc.fillColor("#65736f").text(checkInAnnotation.replacementText).fillColor("#18211f");
      if (data.sections.checkIns.length === 0) doc.text("No check-ins in this report range.");
      for (const checkIn of data.sections.checkIns.slice(0, 18)) {
        const zoneNames = checkIn.zones.map((zone: { skinZone: { name: string } }) => zone.skinZone.name).join(", ") || "No zone";
        doc.text(
          `${dateText(checkIn.loggedAt)} · ${zoneNames} · itch ${checkIn.itchScore ?? "-"} · dryness ${checkIn.drynessScore ?? "-"} · inflammation ${checkIn.inflammationScore ?? "-"}`
        );
        if (checkIn.freeformNote) doc.fillColor("#65736f").text(checkIn.freeformNote).fillColor("#18211f");
        doc.moveDown(0.2);
      }
    }

    if (reportIncludes(data.report, "insights") && !isHidden(data.sections.annotations, "insights")) {
      addPdfSection(doc, "Insight Cards");
      const insightAnnotation = annotationFor(data.sections.annotations, "insights");
      if (insightAnnotation?.replacementText) doc.fillColor("#65736f").text(insightAnnotation.replacementText).fillColor("#18211f");
      if (data.sections.insights.length === 0) doc.text("No insight cards in this report range.");
      for (const insight of data.sections.insights.slice(0, 10)) {
        doc.text(`${insight.title} (${insight.evidenceType}, ${insight.confidence} confidence)`);
        doc.fillColor("#65736f").text(insight.summary).fillColor("#18211f");
        doc.moveDown(0.2);
      }
    }

    if (reportIncludes(data.report, "products") && !isHidden(data.sections.annotations, "products")) {
      addPdfSection(doc, "Products And Usage");
      const productAnnotation = annotationFor(data.sections.annotations, "products");
      if (productAnnotation?.replacementText) doc.fillColor("#65736f").text(productAnnotation.replacementText).fillColor("#18211f");
      if (data.sections.products.length === 0 && data.sections.productUsageLogs.length === 0) doc.text("No product records in this report.");
      for (const product of data.sections.products.slice(0, 12)) {
        doc.text(`Product: ${product.name} · ${product.productType}${product.prescription ? " · prescription" : ""}`);
      }
      for (const usage of data.sections.productUsageLogs.slice(0, 18)) {
        const zoneName = usage.skinZone?.name ? ` · ${usage.skinZone.name}` : "";
        const amount = usage.amount ? ` · ${usage.amount}` : "";
        doc.fillColor("#65736f").text(`${dateText(usage.usedAt)} · used ${usage.product.name}${zoneName}${amount}`).fillColor("#18211f");
      }
    }

    if (reportIncludes(data.report, "routines") && !isHidden(data.sections.annotations, "routines")) {
      addPdfSection(doc, "Routines");
      const routineAnnotation = annotationFor(data.sections.annotations, "routines");
      if (routineAnnotation?.replacementText) doc.fillColor("#65736f").text(routineAnnotation.replacementText).fillColor("#18211f");
      if (data.sections.routines.length === 0 && data.sections.routineCompletions.length === 0) doc.text("No routine records in this report.");
      for (const routine of data.sections.routines.slice(0, 8)) {
        doc.text(`Routine: ${routine.name} · ${routine.steps.length} steps`);
        for (const step of routine.steps.slice(0, 6)) {
          const productName = step.product?.name ? ` · ${step.product.name}` : "";
          const zoneName = step.skinZone?.name ? ` · ${step.skinZone.name}` : "";
          const frequency = step.frequency ? ` · ${step.frequency}` : "";
          doc.fillColor("#65736f").text(`- ${step.actionLabel}${productName}${zoneName}${frequency}`).fillColor("#18211f");
        }
      }
      for (const completion of data.sections.derived.routineCompletionSummaries.slice(0, 18)) {
        const total = completion.totalStepCount ? `/${completion.totalStepCount}` : "";
        const skipped = completion.skippedStepCount ? ` · skipped ${completion.skippedStepCount}` : "";
        doc
          .fillColor("#65736f")
          .text(`${dateText(completion.completedAt)} · ${completion.routineName} · completed ${completion.completedStepCount}${total} steps${skipped}`)
          .fillColor("#18211f");
        for (const skippedStep of completion.skippedSteps.slice(0, 4)) {
          const reason = skippedStep.skippedReason ? ` · reason: ${skippedStep.skippedReason}` : "";
          doc.fillColor("#65736f").text(`Skipped: ${skippedStep.actionLabel}${reason}`).fillColor("#18211f");
        }
        if (completion.note) doc.fillColor("#65736f").text(`Note: ${completion.note}`).fillColor("#18211f");
      }
    }

    if (reportIncludes(data.report, "medical_sources") && !isHidden(data.sections.annotations, "medical_sources")) {
      addPdfSection(doc, "Medical Source Appendix");
      for (const source of data.sections.medicalSources.slice(0, 8)) {
        doc.text(`${source.organization}: ${source.sourceName}`);
        doc.fillColor("#65736f").text(source.url).fillColor("#18211f");
      }
    }

    if (data.sections.annotations.some((annotation: any) => annotation.note)) {
      addPdfSection(doc, "User Review Notes");
      for (const annotation of data.sections.annotations.filter((item: any) => item.note)) {
        doc.text(`${annotation.sectionKey}: ${annotation.note}`);
      }
    }

    doc.end();
    const pdf = await complete;
    reply.header("Content-Type", "application/pdf");
    reply.header("Content-Disposition", `attachment; filename="myskin-report-${data.report.id}.pdf"`);
    return reply.send(pdf);
  });
}
