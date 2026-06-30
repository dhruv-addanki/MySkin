import fs from "node:fs/promises";
import path from "node:path";
import type { FastifyInstance } from "fastify";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { DEFAULT_SKIN_ZONES } from "@myskin/shared";
import { prisma } from "../lib/prisma";
import { mapConsent, mapUser } from "../lib/mappers";
import { upsertConsent } from "../lib/consent";
import { config } from "../lib/config";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().optional(),
  safetyAcknowledgement: z.literal(true),
  photoStorageConsent: z.literal(true),
  aiPhotoAnalysisConsent: z.boolean().default(false),
  aiInsightGenerationConsent: z.boolean().default(true),
  reportGenerationConsent: z.boolean().default(true)
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

const profileSchema = z.object({
  name: z.string().nullable().optional(),
  ageRange: z.string().nullable().optional(),
  skinToneDescription: z.string().nullable().optional(),
  eczemaHistorySummary: z.string().nullable().optional(),
  clinicianDiagnosisStatus: z.string().nullable().optional()
});

export async function authRoutes(app: FastifyInstance) {
  app.post("/auth/register", async (request, reply) => {
    const body = registerSchema.parse(request.body);
    const existing = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });

    if (existing) {
      return reply.code(409).send({ message: "Email already registered" });
    }

    const passwordHash = await bcrypt.hash(body.password, 12);
    const user = await prisma.user.create({
      data: {
        email: body.email.toLowerCase(),
        passwordHash,
        name: body.name,
        skinZones: {
          create: DEFAULT_SKIN_ZONES.map((zone) => ({
            name: zone,
            bodyRegion: zone,
            isDefault: true
          }))
        }
      }
    });

    await Promise.all([
      upsertConsent(user.id, "safety_acknowledgement", body.safetyAcknowledgement),
      upsertConsent(user.id, "photo_storage", body.photoStorageConsent),
      upsertConsent(user.id, "ai_photo_analysis", body.aiPhotoAnalysisConsent),
      upsertConsent(user.id, "ai_insight_generation", body.aiInsightGenerationConsent),
      upsertConsent(user.id, "report_generation", body.reportGenerationConsent)
    ]);

    const token = app.jwt.sign({ sub: user.id, email: user.email });
    return { token, user: mapUser(user) };
  });

  app.post("/auth/login", async (request, reply) => {
    const body = loginSchema.parse(request.body);
    const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });

    if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
      return reply.code(401).send({ message: "Invalid email or password" });
    }

    const token = app.jwt.sign({ sub: user.id, email: user.email });
    return { token, user: mapUser(user) };
  });

  app.get("/me", { preHandler: app.authenticate }, async (request) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: request.user.sub },
      include: { consents: { orderBy: { createdAt: "desc" } } }
    });

    return {
      user: mapUser(user),
      consents: user.consents.map(mapConsent)
    };
  });

  app.patch("/me", { preHandler: app.authenticate }, async (request) => {
    const body = profileSchema.parse(request.body);
    const user = await prisma.user.update({
      where: { id: request.user.sub },
      data: {
        name: body.name,
        ageRange: body.ageRange,
        skinToneDescription: body.skinToneDescription,
        eczemaHistorySummary: body.eczemaHistorySummary,
        clinicianDiagnosisStatus: body.clinicianDiagnosisStatus
      }
    });

    return mapUser(user);
  });

  app.get("/me/export", { preHandler: app.authenticate }, async (request) => {
    const userId = request.user.sub;
    const [
      user,
      consents,
      skinZones,
      photos,
      checkIns,
      products,
      productUsageLogs,
      routines,
      routineCompletions,
      itchEvents,
      insights,
      reports,
      reportAnnotations,
      knownTriggers,
      reminderPreferences,
      medicalSources,
      medicalSourceUsages
    ] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: userId } }),
      prisma.userConsent.findMany({ where: { userId } }),
      prisma.skinZone.findMany({ where: { userId } }),
      prisma.photoEntry.findMany({ where: { userId }, include: { aiObservation: true, comparisons: true, comparedAgainst: true } }),
      prisma.checkIn.findMany({ where: { userId }, include: { zones: true, triggerLogs: true } }),
      prisma.product.findMany({ where: { userId } }),
      prisma.productUsageLog.findMany({ where: { userId } }),
      prisma.routine.findMany({ where: { userId }, include: { steps: true } }),
      prisma.routineCompletion.findMany({ where: { userId }, include: { stepCompletions: true } }),
      prisma.itchEvent.findMany({ where: { userId } }),
      prisma.aIInsight.findMany({ where: { userId } }),
      prisma.dermReport.findMany({ where: { userId } }),
      prisma.dermReportAnnotation.findMany({ where: { userId } }),
      prisma.knownTrigger.findMany({ where: { userId } }),
      prisma.reminderPreference.findMany({ where: { userId } }),
      prisma.medicalSource.findMany({ where: { active: true } }),
      prisma.medicalSourceUsage.findMany({ include: { medicalSource: true } })
    ]);

    return {
      exportedAt: new Date().toISOString(),
      user: mapUser(user),
      consents,
      skinZones,
      photos,
      checkIns,
      products,
      productUsageLogs,
      routines,
      routineCompletions,
      itchEvents,
      insights,
      reports,
      reportAnnotations,
      knownTriggers,
      reminderPreferences,
      medicalSources,
      medicalSourceUsages
    };
  });

  app.delete("/me", { preHandler: app.authenticate }, async (request) => {
    const photos = await prisma.photoEntry.findMany({
      where: { userId: request.user.sub },
      select: { imageUrl: true }
    });

    await prisma.user.delete({ where: { id: request.user.sub } });

    await Promise.allSettled(
      photos.map(async (photo) => {
        const filename = path.basename(new URL(photo.imageUrl).pathname);
        await fs.unlink(path.join(config.uploadDir, filename));
      })
    );

    return { deleted: true };
  });
}
