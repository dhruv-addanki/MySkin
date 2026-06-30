import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { mapKnownTrigger } from "../lib/mappers";

const knownTriggerTypes = [
  "sweat",
  "heat",
  "sun",
  "stress",
  "low_sleep",
  "alcohol",
  "diet",
  "fragrance",
  "detergent",
  "skincare",
  "hair_products",
  "weather",
  "dust",
  "pets",
  "other"
] as const;

export const knownTriggerSchema = z.object({
  triggerType: z.enum(knownTriggerTypes),
  label: z.string().trim().min(1),
  notes: z.string().trim().nullable().optional(),
  active: z.boolean().default(true)
});

const knownTriggerPatchSchema = knownTriggerSchema.partial();

export async function knownTriggerRoutes(app: FastifyInstance) {
  app.get("/known-triggers", { preHandler: app.authenticate }, async (request) => {
    const triggers = await prisma.knownTrigger.findMany({
      where: { userId: request.user.sub },
      orderBy: [{ active: "desc" }, { triggerType: "asc" }, { label: "asc" }]
    });

    return triggers.map(mapKnownTrigger);
  });

  app.post("/known-triggers", { preHandler: app.authenticate }, async (request) => {
    const body = knownTriggerSchema.parse(request.body);
    const trigger = await prisma.knownTrigger.upsert({
      where: {
        userId_triggerType_label: {
          userId: request.user.sub,
          triggerType: body.triggerType,
          label: body.label
        }
      },
      update: {
        notes: body.notes,
        active: body.active
      },
      create: {
        userId: request.user.sub,
        triggerType: body.triggerType,
        label: body.label,
        notes: body.notes,
        active: body.active
      }
    });

    return mapKnownTrigger(trigger);
  });

  app.patch("/known-triggers/:id", { preHandler: app.authenticate }, async (request) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    const body = knownTriggerPatchSchema.parse(request.body);
    await prisma.knownTrigger.findFirstOrThrow({
      where: { id: params.id, userId: request.user.sub }
    });

    const trigger = await prisma.knownTrigger.update({
      where: { id: params.id },
      data: {
        triggerType: body.triggerType,
        label: body.label,
        notes: body.notes,
        active: body.active
      }
    });

    return mapKnownTrigger(trigger);
  });

  app.delete("/known-triggers/:id", { preHandler: app.authenticate }, async (request) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    const result = await prisma.knownTrigger.deleteMany({
      where: { id: params.id, userId: request.user.sub }
    });

    return { deleted: result.count };
  });
}
