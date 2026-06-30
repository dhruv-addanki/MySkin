import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { mapReminderPreference } from "../lib/mappers";

const reminderSchema = z.object({
  reminderType: z.enum(["check_in", "routine"]),
  label: z.string().trim().min(1),
  hour: z.number().int().min(0).max(23),
  minute: z.number().int().min(0).max(59),
  enabled: z.boolean().default(true),
  routineId: z.string().nullable().optional(),
  skinZoneId: z.string().nullable().optional()
});

const reminderPatchSchema = reminderSchema.partial();

async function verifyLinkedRecords(userId: string, routineId?: string | null, skinZoneId?: string | null) {
  if (routineId) {
    await prisma.routine.findFirstOrThrow({
      where: { id: routineId, userId }
    });
  }

  if (skinZoneId) {
    await prisma.skinZone.findFirstOrThrow({
      where: { id: skinZoneId, userId }
    });
  }
}

export async function reminderPreferenceRoutes(app: FastifyInstance) {
  app.get("/reminder-preferences", { preHandler: app.authenticate }, async (request) => {
    const reminders = await prisma.reminderPreference.findMany({
      where: { userId: request.user.sub },
      orderBy: [{ enabled: "desc" }, { reminderType: "asc" }, { createdAt: "desc" }]
    });

    return reminders.map(mapReminderPreference);
  });

  app.post("/reminder-preferences", { preHandler: app.authenticate }, async (request) => {
    const body = reminderSchema.parse(request.body);
    await verifyLinkedRecords(request.user.sub, body.routineId, body.skinZoneId);

    const reminder = await prisma.reminderPreference.create({
      data: {
        userId: request.user.sub,
        reminderType: body.reminderType,
        label: body.label,
        hour: body.hour,
        minute: body.minute,
        enabled: body.enabled,
        routineId: body.routineId,
        skinZoneId: body.skinZoneId
      }
    });

    return mapReminderPreference(reminder);
  });

  app.patch("/reminder-preferences/:id", { preHandler: app.authenticate }, async (request) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = reminderPatchSchema.parse(request.body);
    await prisma.reminderPreference.findFirstOrThrow({
      where: { id: params.id, userId: request.user.sub }
    });
    await verifyLinkedRecords(request.user.sub, body.routineId, body.skinZoneId);

    const reminder = await prisma.reminderPreference.update({
      where: { id: params.id },
      data: {
        reminderType: body.reminderType,
        label: body.label,
        hour: body.hour,
        minute: body.minute,
        enabled: body.enabled,
        routineId: body.routineId,
        skinZoneId: body.skinZoneId
      }
    });

    return mapReminderPreference(reminder);
  });

  app.delete("/reminder-preferences/:id", { preHandler: app.authenticate }, async (request) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    const result = await prisma.reminderPreference.deleteMany({
      where: { id: params.id, userId: request.user.sub }
    });

    return { deleted: result.count };
  });
}
