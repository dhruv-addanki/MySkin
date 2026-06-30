import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { mapRoutine } from "../lib/mappers";

export const routineSchema = z.object({
  name: z.string().min(1),
  routineType: z.string().min(1),
  reminderEnabled: z.boolean().default(false),
  reminderTime: z.string().optional(),
  steps: z
    .array(
      z.object({
        productId: z.string().optional(),
        actionLabel: z.string().min(1),
        skinZoneId: z.string().optional(),
        frequency: z.string().optional(),
        clinicianInstructionNote: z.string().optional(),
        sortOrder: z.number().int().default(0)
      })
    )
    .default([])
});

export const completionSchema = z.object({
  routineId: z.string(),
  completedAt: z.string().datetime().optional(),
  note: z.string().optional(),
  stepCompletions: z
    .array(
      z.object({
        routineStepId: z.string(),
        completed: z.boolean().default(true),
        skippedReason: z.string().optional()
      })
    )
    .default([])
});

export async function routineRoutes(app: FastifyInstance) {
  app.get("/routines", { preHandler: app.authenticate }, async (request) => {
    const routines = await prisma.routine.findMany({
      where: { userId: request.user.sub },
      include: { steps: { orderBy: { sortOrder: "asc" } } },
      orderBy: { createdAt: "desc" }
    });

    return routines.map(mapRoutine);
  });

  app.post("/routines", { preHandler: app.authenticate }, async (request) => {
    const body = routineSchema.parse(request.body);
    const productIds = Array.from(new Set(body.steps.map((step) => step.productId).filter((id): id is string => Boolean(id))));
    const zoneIds = Array.from(new Set(body.steps.map((step) => step.skinZoneId).filter((id): id is string => Boolean(id))));
    const [products, zones] = await Promise.all([
      productIds.length
        ? prisma.product.findMany({ where: { id: { in: productIds }, userId: request.user.sub }, select: { id: true } })
        : Promise.resolve([]),
      zoneIds.length
        ? prisma.skinZone.findMany({ where: { id: { in: zoneIds }, userId: request.user.sub }, select: { id: true } })
        : Promise.resolve([])
    ]);
    if (products.length !== productIds.length || zones.length !== zoneIds.length) {
      throw Object.assign(new Error("Routine products and zones must belong to the current user."), { statusCode: 400 });
    }

    const routine = await prisma.routine.create({
      data: {
        userId: request.user.sub,
        name: body.name,
        routineType: body.routineType,
        reminderEnabled: body.reminderEnabled,
        reminderTime: body.reminderTime,
        steps: {
          create: body.steps.map((step) => ({
            productId: step.productId,
            actionLabel: step.actionLabel,
            skinZoneId: step.skinZoneId,
            frequency: step.frequency,
            clinicianInstructionNote: step.clinicianInstructionNote,
            sortOrder: step.sortOrder
          }))
        }
      },
      include: { steps: { orderBy: { sortOrder: "asc" } } }
    });

    return mapRoutine(routine);
  });

  app.post("/routine-completions", { preHandler: app.authenticate }, async (request) => {
    const body = completionSchema.parse(request.body);
    await prisma.routine.findFirstOrThrow({
      where: { id: body.routineId, userId: request.user.sub }
    });
    const routineStepIds = Array.from(new Set(body.stepCompletions.map((step) => step.routineStepId)));
    if (routineStepIds.length) {
      const matchingSteps = await prisma.routineStep.findMany({
        where: { id: { in: routineStepIds }, routineId: body.routineId },
        select: { id: true }
      });
      if (matchingSteps.length !== routineStepIds.length) {
        throw Object.assign(new Error("Routine completion steps must belong to the selected routine."), { statusCode: 400 });
      }
    }

    const completion = await prisma.routineCompletion.create({
      data: {
        userId: request.user.sub,
        routineId: body.routineId,
        completedAt: body.completedAt ? new Date(body.completedAt) : undefined,
        note: body.note,
        stepCompletions: {
          create: body.stepCompletions.map((step) => ({
            routineStepId: step.routineStepId,
            completed: step.completed,
            skippedReason: step.skippedReason
          }))
        }
      },
      include: { routine: true, stepCompletions: true }
    });

    return completion;
  });
}
