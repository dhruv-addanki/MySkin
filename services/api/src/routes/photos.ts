import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { config } from "../lib/config";
import { prisma } from "../lib/prisma";
import { hasActiveConsent } from "../lib/consent";
import { mapPhoto } from "../lib/mappers";
import { generatePhotoObservation } from "../ai/photoObservation";
import { inspectImageMetadata } from "../lib/imageMetadata";

const analyzeSchema = z.object({
  aiAnalysisAllowed: z.boolean().default(true)
});

const symptomScoreSchema = z.number().int().min(0).max(10).nullable().optional();

export const metadataSchema = z.object({
  lightingQuality: z.enum(["good", "acceptable", "poor", "unknown"]).optional(),
  blurQuality: z.enum(["good", "acceptable", "poor", "unknown"]).optional(),
  angleQuality: z.enum(["good", "acceptable", "poor", "unknown"]).optional(),
  userNote: z.string().nullable().optional(),
  symptomItchScore: symptomScoreSchema,
  symptomDrynessScore: symptomScoreSchema,
  symptomInflammationScore: symptomScoreSchema,
  symptomPainBurningScore: symptomScoreSchema
});

const requestedComparisonTypeSchema = z.enum(["previous_photo", "baseline_photo", "manual_reference", "similar_flare", "product_change", "routine_change"]);

export const comparisonRequestSchema = z.object({
  comparisonType: requestedComparisonTypeSchema.default("previous_photo"),
  comparisonPhotoEntryId: z.string().min(1).optional(),
  productId: z.string().min(1).optional(),
  routineId: z.string().min(1).optional()
});

type RequestedComparisonType = z.infer<typeof requestedComparisonTypeSchema>;
type StoredComparisonType = RequestedComparisonType | "baseline_start";
type PhotoForComparison = Prisma.PhotoEntryGetPayload<{ include: { aiObservation: true; skinZone: true } }>;
type ReferenceSelection = { reference: PhotoForComparison | null; context?: Prisma.InputJsonObject };

const visualObservationComparisonFields = [
  "drynessLevel",
  "textureLevel",
  "discolorationLevel",
  "inflammationColorChangeLevel",
  "excoriationSignsLevel",
  "lichenifiedTextureLevel"
] as const;

function clientError(message: string, statusCode = 400) {
  return Object.assign(new Error(message), { statusCode });
}

function comparisonLabel(comparisonType: StoredComparisonType) {
  switch (comparisonType) {
    case "baseline_start":
      return "baseline";
    case "baseline_photo":
      return "baseline photo";
    case "manual_reference":
      return "selected reference photo";
    case "similar_flare":
      return "similar prior flare photo";
    case "product_change":
      return "photo before the product change";
    case "routine_change":
      return "photo before the routine log";
    case "previous_photo":
    default:
      return "previous photo";
  }
}

function scoreDistance(current?: number | null, reference?: number | null) {
  if (typeof current !== "number" || typeof reference !== "number") return null;
  return Math.abs(current - reference);
}

function levelDistance(current?: string | null, reference?: string | null) {
  const order = ["none", "mild", "moderate", "severe"];
  const currentIndex = current ? order.indexOf(current) : -1;
  const referenceIndex = reference ? order.indexOf(reference) : -1;
  if (currentIndex === -1 || referenceIndex === -1) return null;
  return Math.abs(currentIndex - referenceIndex);
}

export function photoSimilarityScore(current: PhotoForComparison, reference: PhotoForComparison) {
  const distances = [
    scoreDistance(current.symptomItchScore, reference.symptomItchScore),
    scoreDistance(current.symptomDrynessScore, reference.symptomDrynessScore),
    scoreDistance(current.symptomInflammationScore, reference.symptomInflammationScore),
    scoreDistance(current.symptomPainBurningScore, reference.symptomPainBurningScore),
    levelDistance(current.aiObservation?.drynessLevel, reference.aiObservation?.drynessLevel),
    levelDistance(current.aiObservation?.inflammationColorChangeLevel, reference.aiObservation?.inflammationColorChangeLevel),
    levelDistance(current.aiObservation?.excoriationSignsLevel, reference.aiObservation?.excoriationSignsLevel),
    levelDistance(current.aiObservation?.affectedAreaSize, reference.aiObservation?.affectedAreaSize)
  ].filter((value): value is number => typeof value === "number");

  if (distances.length === 0) return null;
  return distances.reduce((sum, value) => sum + value, 0) / distances.length;
}

export function summarizePhotoComparison(
  current: PhotoForComparison,
  previous: PhotoForComparison | null,
  comparisonType: StoredComparisonType = "previous_photo"
) {
  const currentObservation = current.aiObservation;
  const previousObservation = previous?.aiObservation;
  const label = comparisonLabel(comparisonType);

  if (!previous) {
    return {
      summary: "This is the first saved photo for this zone, so it starts the visual baseline.",
      visualChangeJson: { baseline: true },
      confidence: "low"
    };
  }

  if (!currentObservation || !previousObservation) {
    return {
      summary: `Photo comparison against the ${label} saved. Add AI observations or consistent notes to make future comparisons more detailed.`,
      visualChangeJson: { currentPhotoId: current.id, comparisonPhotoId: previous.id, comparisonType },
      confidence: "low"
    };
  }

  const changedFields = visualObservationComparisonFields.filter((field) => currentObservation[field] !== previousObservation[field]);

  return {
    summary:
      changedFields.length > 0
        ? `Compared with the ${label} for ${current.skinZone.name}, ${changedFields.length} visual tracking fields changed. Review the photo pair before treating this as a trend.`
        : `Compared with the ${label} for ${current.skinZone.name}, tracked visual fields look broadly similar.`,
    visualChangeJson: {
      currentPhotoId: current.id,
      comparisonPhotoId: previous.id,
      comparisonType,
      changedFields,
      currentObservationId: currentObservation.id,
      previousObservationId: previousObservation.id
    },
    confidence: currentObservation.imageQuality === "poor" || previousObservation.imageQuality === "poor" ? "low" : "medium"
  };
}

async function loadCurrentPhoto(photoId: string, userId: string) {
  return prisma.photoEntry.findFirstOrThrow({
    where: { id: photoId, userId },
    include: { aiObservation: true, skinZone: true }
  });
}

async function findReferencePhoto({
  current,
  userId,
  comparisonType,
  comparisonPhotoEntryId,
  productId,
  routineId
}: {
  current: PhotoForComparison;
  userId: string;
  comparisonType: RequestedComparisonType;
  comparisonPhotoEntryId?: string;
  productId?: string;
  routineId?: string;
}): Promise<ReferenceSelection> {
  if (comparisonType === "manual_reference") {
    if (!comparisonPhotoEntryId) {
      throw clientError("comparisonPhotoEntryId is required for selected reference comparisons.");
    }

    const reference = await prisma.photoEntry.findFirst({
      where: {
        userId,
        skinZoneId: current.skinZoneId,
        id: { equals: comparisonPhotoEntryId, not: current.id }
      },
      include: { aiObservation: true, skinZone: true }
    });

    if (!reference) {
      throw clientError("Selected reference photo must belong to the same skin zone.", 404);
    }

    return { reference };
  }

  if (comparisonType === "baseline_photo") {
    const reference = await prisma.photoEntry.findFirst({
      where: {
        userId,
        skinZoneId: current.skinZoneId,
        id: { not: current.id },
        capturedAt: { lt: current.capturedAt }
      },
      include: { aiObservation: true, skinZone: true },
      orderBy: { capturedAt: "asc" }
    });
    return { reference };
  }

  if (comparisonType === "similar_flare") {
    const candidates = await prisma.photoEntry.findMany({
      where: {
        userId,
        skinZoneId: current.skinZoneId,
        id: { not: current.id },
        capturedAt: { lt: current.capturedAt }
      },
      include: { aiObservation: true, skinZone: true },
      orderBy: { capturedAt: "desc" },
      take: 50
    });

    const ranked = candidates
      .map((candidate) => ({ candidate, score: photoSimilarityScore(current, candidate) }))
      .filter((entry): entry is { candidate: PhotoForComparison; score: number } => entry.score !== null)
      .sort((a, b) => a.score - b.score);

    return { reference: ranked[0]?.candidate ?? null, context: ranked[0] ? { similarityScore: ranked[0].score } : undefined };
  }

  if (comparisonType === "product_change") {
    const products = await prisma.product.findMany({
      where: {
        userId,
        ...(productId ? { id: productId } : {}),
        OR: [{ zoneIdsUsed: { isEmpty: true } }, { zoneIdsUsed: { has: current.skinZoneId } }]
      },
      orderBy: { createdAt: "desc" },
      take: productId ? 1 : 50
    });
    const product = products
      .map((entry) => ({ product: entry, changeDate: entry.startedAt ?? entry.createdAt }))
      .filter((entry) => entry.changeDate < current.capturedAt)
      .sort((a, b) => b.changeDate.getTime() - a.changeDate.getTime())[0];

    if (!product) {
      throw clientError("Add a product with this zone selected before creating a product-change comparison.", 404);
    }

    const reference = await prisma.photoEntry.findFirst({
      where: {
        userId,
        skinZoneId: current.skinZoneId,
        id: { not: current.id },
        capturedAt: { lt: product.changeDate }
      },
      include: { aiObservation: true, skinZone: true },
      orderBy: { capturedAt: "desc" }
    });

    return {
      reference,
      context: {
        productId: product.product.id,
        productName: product.product.name,
        productType: product.product.productType,
        productChangeDate: product.changeDate.toISOString()
      }
    };
  }

  if (comparisonType === "routine_change") {
    const completion = await prisma.routineCompletion.findFirst({
      where: {
        userId,
        completedAt: { lt: current.capturedAt },
        ...(routineId ? { routineId } : {}),
        routine: {
          steps: {
            some: {
              OR: [{ skinZoneId: null }, { skinZoneId: current.skinZoneId }]
            }
          }
        }
      },
      include: { routine: true },
      orderBy: { completedAt: "desc" }
    });

    if (!completion) {
      throw clientError("Complete a routine for this zone before creating a routine-change comparison.", 404);
    }

    const reference = await prisma.photoEntry.findFirst({
      where: {
        userId,
        skinZoneId: current.skinZoneId,
        id: { not: current.id },
        capturedAt: { lt: completion.completedAt }
      },
      include: { aiObservation: true, skinZone: true },
      orderBy: { capturedAt: "desc" }
    });

    return {
      reference,
      context: {
        routineId: completion.routineId,
        routineName: completion.routine.name,
        routineCompletedAt: completion.completedAt.toISOString()
      }
    };
  }

  const reference = await prisma.photoEntry.findFirst({
    where: {
      userId,
      skinZoneId: current.skinZoneId,
      id: { not: current.id },
      capturedAt: { lt: current.capturedAt }
    },
    include: { aiObservation: true, skinZone: true },
    orderBy: { capturedAt: "desc" }
  });
  return { reference };
}

async function createPhotoComparison({
  photoId,
  userId,
  comparisonType,
  comparisonPhotoEntryId,
  productId,
  routineId
}: {
  photoId: string;
  userId: string;
  comparisonType: RequestedComparisonType;
  comparisonPhotoEntryId?: string;
  productId?: string;
  routineId?: string;
}) {
  const current = await loadCurrentPhoto(photoId, userId);
  const { reference, context } = await findReferencePhoto({ current, userId, comparisonType, comparisonPhotoEntryId, productId, routineId });
  const storedComparisonType: StoredComparisonType = reference ? comparisonType : "baseline_start";
  const comparison = summarizePhotoComparison(current, reference, storedComparisonType);
  const visualChangeJson = { ...(comparison.visualChangeJson as Prisma.InputJsonObject), ...(context ?? {}) };

  const existing = await prisma.photoComparison.findFirst({
    where: {
      userId,
      skinZoneId: current.skinZoneId,
      photoEntryId: current.id,
      comparisonPhotoEntryId: reference?.id,
      comparisonType: storedComparisonType,
      visualChangeJson: { equals: visualChangeJson }
    }
  });

  if (existing) return existing;

  return prisma.photoComparison.create({
    data: {
      userId,
      skinZoneId: current.skinZoneId,
      photoEntryId: current.id,
      comparisonPhotoEntryId: reference?.id,
      comparisonType: storedComparisonType,
      summary: comparison.summary,
      visualChangeJson,
      confidence: comparison.confidence
    }
  });
}

async function createAutomaticComparisons(photoId: string, userId: string) {
  const previousComparison = await createPhotoComparison({ photoId, userId, comparisonType: "previous_photo" });
  if (previousComparison.comparisonType !== "previous_photo" || !previousComparison.comparisonPhotoEntryId) {
    return [previousComparison];
  }

  const current = await prisma.photoEntry.findFirstOrThrow({
    where: { id: photoId, userId },
    include: { aiObservation: true, skinZone: true }
  });

  const baseline = await prisma.photoEntry.findFirst({
    where: {
      userId,
      skinZoneId: current.skinZoneId,
      id: { not: current.id },
      capturedAt: { lt: current.capturedAt }
    },
    include: { aiObservation: true, skinZone: true },
    orderBy: { capturedAt: "asc" }
  });

  if (!baseline || baseline.id === previousComparison.comparisonPhotoEntryId) {
    return [previousComparison];
  }

  const baselineComparison = await createPhotoComparison({ photoId, userId, comparisonType: "baseline_photo" });
  return [previousComparison, baselineComparison];
}

function fieldValue(fields: Record<string, any>, key: string) {
  const value = fields[key];
  if (!value) return undefined;
  if (typeof value.value === "string") return value.value;
  return undefined;
}

function boolField(fields: Record<string, any>, key: string) {
  const value = fieldValue(fields, key);
  return value === "true" || value === "1" || value === "yes";
}

function intField(fields: Record<string, any>, key: string) {
  const value = fieldValue(fields, key);
  if (value === undefined || value.trim() === "") return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 10) {
    throw clientError(`${key} must be a whole number from 0 to 10.`);
  }
  return parsed;
}

export async function photoRoutes(app: FastifyInstance) {
  app.get("/photos", { preHandler: app.authenticate }, async (request) => {
    const query = request.query as { skinZoneId?: string };
    const photos = await prisma.photoEntry.findMany({
      where: { userId: request.user.sub, ...(query.skinZoneId ? { skinZoneId: query.skinZoneId } : {}) },
      include: { aiObservation: true },
      orderBy: { capturedAt: "desc" },
      take: 100
    });

    return photos.map(mapPhoto);
  });

  app.get("/photo-comparisons", { preHandler: app.authenticate }, async (request) => {
    const query = request.query as { skinZoneId?: string };
    return prisma.photoComparison.findMany({
      where: { userId: request.user.sub, ...(query.skinZoneId ? { skinZoneId: query.skinZoneId } : {}) },
      orderBy: { createdAt: "desc" },
      take: 100
    });
  });

  app.post("/photos", { preHandler: app.authenticate }, async (request, reply) => {
    if (!(await hasActiveConsent(request.user.sub, "photo_storage"))) {
      return reply.code(403).send({ message: "Photo storage consent is required before uploading photos." });
    }

    const file = await request.file();
    if (!file) {
      return reply.code(400).send({ message: "Image file is required." });
    }

    const fields = file.fields as Record<string, any>;
    const skinZoneId = fieldValue(fields, "skinZoneId");
    if (!skinZoneId) {
      return reply.code(400).send({ message: "skinZoneId is required." });
    }

    const zone = await prisma.skinZone.findFirstOrThrow({
      where: { id: skinZoneId, userId: request.user.sub }
    });

    await fs.mkdir(config.uploadDir, { recursive: true });
    const extension = path.extname(file.filename || "").toLowerCase() || ".jpg";
    const safeName = `${request.user.sub}-${randomUUID()}${extension}`;
    const absolutePath = path.join(config.uploadDir, safeName);
    const buffer = await file.toBuffer();
    const imageMetadata = inspectImageMetadata(buffer, file.mimetype);
    await fs.writeFile(absolutePath, buffer);

    const wantsAnalysis = boolField(fields, "aiAnalysisAllowed");
    const analysisConsent = await hasActiveConsent(request.user.sub, "ai_photo_analysis");
    const aiAnalysisAllowed = wantsAnalysis && analysisConsent;

    const photo = await prisma.photoEntry.create({
      data: {
        userId: request.user.sub,
        skinZoneId,
        imageUrl: `${config.publicApiUrl}/uploads/${safeName}`,
        capturedAt: fieldValue(fields, "capturedAt") ? new Date(fieldValue(fields, "capturedAt")!) : undefined,
        lightingQuality: fieldValue(fields, "lightingQuality") ?? "unknown",
        blurQuality: fieldValue(fields, "blurQuality") ?? "unknown",
        angleQuality: fieldValue(fields, "angleQuality") ?? "unknown",
        imageWidth: imageMetadata.imageWidth,
        imageHeight: imageMetadata.imageHeight,
        fileSizeBytes: imageMetadata.fileSizeBytes,
        imageMimeType: imageMetadata.imageMimeType,
        qualityWarnings: imageMetadata.qualityWarnings,
        userNote: fieldValue(fields, "userNote"),
        symptomItchScore: intField(fields, "symptomItchScore"),
        symptomDrynessScore: intField(fields, "symptomDrynessScore"),
        symptomInflammationScore: intField(fields, "symptomInflammationScore"),
        symptomPainBurningScore: intField(fields, "symptomPainBurningScore"),
        aiAnalysisAllowed
      }
    });

    if (aiAnalysisAllowed) {
      const visualSources = await prisma.medicalSource.findMany({
        where: {
          active: true,
          OR: [
            { sourceName: { contains: "EASI", mode: "insensitive" } },
            { implementationNote: { contains: "visual", mode: "insensitive" } }
          ]
        },
        select: { id: true }
      });

      const observation = await generatePhotoObservation({
        imagePath: absolutePath,
        skinZoneName: zone.name,
        userNote: photo.userNote,
        medicalSourceIds: visualSources.map((source) => source.id)
      });

      await prisma.aIPhotoObservation.create({
        data: {
          photoEntryId: photo.id,
          ...observation
        }
      });
    }

    await createAutomaticComparisons(photo.id, request.user.sub);

    const saved = await prisma.photoEntry.findUniqueOrThrow({
      where: { id: photo.id },
      include: { aiObservation: true }
    });

    return mapPhoto(saved);
  });

  app.post("/photos/:id/compare", { preHandler: app.authenticate }, async (request) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = comparisonRequestSchema.parse(request.body ?? {});
    return createPhotoComparison({
      photoId: params.id,
      userId: request.user.sub,
      comparisonType: body.comparisonType,
      comparisonPhotoEntryId: body.comparisonPhotoEntryId,
      productId: body.productId,
      routineId: body.routineId
    });
  });

  app.patch("/photos/:id", { preHandler: app.authenticate }, async (request) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = metadataSchema.parse(request.body);
    const photo = await prisma.photoEntry.update({
      where: { id: params.id, userId: request.user.sub },
      data: {
        lightingQuality: body.lightingQuality,
        blurQuality: body.blurQuality,
        angleQuality: body.angleQuality,
        userNote: body.userNote,
        symptomItchScore: body.symptomItchScore,
        symptomDrynessScore: body.symptomDrynessScore,
        symptomInflammationScore: body.symptomInflammationScore,
        symptomPainBurningScore: body.symptomPainBurningScore
      },
      include: { aiObservation: true }
    });

    return mapPhoto(photo);
  });

  app.delete("/photos/:id", { preHandler: app.authenticate }, async (request) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    const photo = await prisma.photoEntry.findFirstOrThrow({
      where: { id: params.id, userId: request.user.sub }
    });

    await prisma.photoEntry.delete({ where: { id: photo.id } });

    await fs.unlink(path.join(config.uploadDir, path.basename(new URL(photo.imageUrl).pathname))).catch(() => undefined);

    return { deleted: true };
  });

  app.post("/photos/:id/analyze", { preHandler: app.authenticate }, async (request, reply) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = analyzeSchema.parse(request.body ?? {});
    if (!body.aiAnalysisAllowed || !(await hasActiveConsent(request.user.sub, "ai_photo_analysis"))) {
      return reply.code(403).send({ message: "AI photo analysis consent is required." });
    }

    const photo = await prisma.photoEntry.findFirstOrThrow({
      where: { id: params.id, userId: request.user.sub },
      include: { skinZone: true }
    });

    const filename = path.basename(new URL(photo.imageUrl).pathname);
    const absolutePath = path.join(config.uploadDir, filename);
    const visualSources = await prisma.medicalSource.findMany({
      where: {
        active: true,
        OR: [
          { sourceName: { contains: "EASI", mode: "insensitive" } },
          { implementationNote: { contains: "visual", mode: "insensitive" } }
        ]
      },
      select: { id: true }
    });

    const observation = await generatePhotoObservation({
      imagePath: absolutePath,
      skinZoneName: photo.skinZone.name,
      userNote: photo.userNote,
      medicalSourceIds: visualSources.map((source) => source.id)
    });

    await prisma.photoEntry.update({
      where: { id: photo.id },
      data: { aiAnalysisAllowed: true }
    });

    await prisma.aIPhotoObservation.upsert({
      where: { photoEntryId: photo.id },
      update: observation,
      create: { photoEntryId: photo.id, ...observation }
    });

    const saved = await prisma.photoEntry.findUniqueOrThrow({
      where: { id: photo.id },
      include: { aiObservation: true }
    });

    return mapPhoto(saved);
  });
}
