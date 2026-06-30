import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { mapCheckIn } from "../lib/mappers";

const score = z.number().int().min(0).max(10).nullable().optional();
const level = z.enum(["none", "mild", "moderate", "severe", "unknown"]).nullable().optional();

export const checkInSchema = z.object({
  checkInType: z.enum(["daily", "flare", "itch_moment", "product_reaction"]).default("daily"),
  loggedAt: z.string().datetime().optional(),
  photoEntryId: z.string().nullable().optional(),
  knownTriggerIds: z.array(z.string()).default([]),
  itchScore: score,
  drynessScore: score,
  inflammationScore: score,
  painBurningScore: score,
  sleepImpact: z.boolean().nullable().optional(),
  scratchingTouchingScore: score,
  bleedingLevel: level,
  weepingOozingLevel: level,
  crackingLevel: level,
  flakingLevel: level,
  eyeAreaInvolved: z.boolean().nullable().optional(),
  rapidSpreading: z.boolean().nullable().optional(),
  feverOrSystemicSymptoms: z.boolean().nullable().optional(),
  crustingLevel: level,
  infectionLikeDescription: z.string().nullable().optional(),
  stressScore: score,
  sleepQualityScore: score,
  workoutSweat: z.boolean().nullable().optional(),
  sunExposure: z.string().nullable().optional(),
  showerTemperature: z.string().nullable().optional(),
  alcohol: z.boolean().nullable().optional(),
  dietNote: z.string().nullable().optional(),
  weatherNote: z.string().nullable().optional(),
  newProductUsed: z.boolean().nullable().optional(),
  fragranceOrDetergentExposure: z.boolean().nullable().optional(),
  freeformNote: z.string().nullable().optional(),
  zones: z
    .array(
      z.object({
        skinZoneId: z.string(),
        itchScore: score,
        drynessScore: score,
        inflammationScore: score,
        note: z.string().nullable().optional()
      })
    )
    .default([])
});

export async function checkInRoutes(app: FastifyInstance) {
  app.get("/check-ins", { preHandler: app.authenticate }, async (request) => {
    const checkIns = await prisma.checkIn.findMany({
      where: { userId: request.user.sub },
      include: { zones: true, triggerLogs: true },
      orderBy: { loggedAt: "desc" },
      take: 100
    });

    return checkIns.map(mapCheckIn);
  });

  app.post("/check-ins", { preHandler: app.authenticate }, async (request, reply) => {
    const body = checkInSchema.parse(request.body);
    if (body.photoEntryId) {
      await prisma.photoEntry.findFirstOrThrow({
        where: { id: body.photoEntryId, userId: request.user.sub }
      });
    }
    const knownTriggerIds = Array.from(new Set(body.knownTriggerIds));
    if (knownTriggerIds.length > 0) {
      const ownedTriggers = await prisma.knownTrigger.findMany({
        where: { id: { in: knownTriggerIds }, userId: request.user.sub, active: true },
        select: { id: true }
      });
      if (ownedTriggers.length !== knownTriggerIds.length) {
        return reply.code(400).send({ message: "All known triggers must belong to the current user and be active." });
      }
    }

    const checkIn = await prisma.checkIn.create({
      data: {
        userId: request.user.sub,
        photoEntryId: body.photoEntryId,
        checkInType: body.checkInType,
        loggedAt: body.loggedAt ? new Date(body.loggedAt) : undefined,
        itchScore: body.itchScore,
        drynessScore: body.drynessScore,
        inflammationScore: body.inflammationScore,
        painBurningScore: body.painBurningScore,
        sleepImpact: body.sleepImpact,
        scratchingTouchingScore: body.scratchingTouchingScore,
        bleedingLevel: body.bleedingLevel,
        weepingOozingLevel: body.weepingOozingLevel,
        crackingLevel: body.crackingLevel,
        flakingLevel: body.flakingLevel,
        eyeAreaInvolved: body.eyeAreaInvolved,
        rapidSpreading: body.rapidSpreading,
        feverOrSystemicSymptoms: body.feverOrSystemicSymptoms,
        crustingLevel: body.crustingLevel,
        infectionLikeDescription: body.infectionLikeDescription,
        stressScore: body.stressScore,
        sleepQualityScore: body.sleepQualityScore,
        workoutSweat: body.workoutSweat,
        sunExposure: body.sunExposure,
        showerTemperature: body.showerTemperature,
        alcohol: body.alcohol,
        dietNote: body.dietNote,
        weatherNote: body.weatherNote,
        newProductUsed: body.newProductUsed,
        fragranceOrDetergentExposure: body.fragranceOrDetergentExposure,
        freeformNote: body.freeformNote,
        zones: {
          create: body.zones.map((zone) => ({
            skinZoneId: zone.skinZoneId,
            itchScore: zone.itchScore,
            drynessScore: zone.drynessScore,
            inflammationScore: zone.inflammationScore,
            note: zone.note
          }))
        },
        triggerLogs: {
          create: knownTriggerIds.map((knownTriggerId) => ({ knownTriggerId }))
        }
      },
      include: { zones: true, triggerLogs: true }
    });

    return mapCheckIn(checkIn);
  });
}
