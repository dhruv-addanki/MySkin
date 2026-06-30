import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma";

export const itchEventSchema = z.object({
  skinZoneId: z.string().optional(),
  startedAt: z.string().datetime().optional(),
  endedAt: z.string().datetime().optional(),
  itchBefore: z.number().int().min(0).max(10),
  itchAfter: z.number().int().min(0).max(10).optional(),
  scratched: z.boolean().optional(),
  interventionUsed: z.string().optional(),
  contextNote: z.string().optional()
});

export async function itchEventRoutes(app: FastifyInstance) {
  app.get("/itch-events", { preHandler: app.authenticate }, async (request) => {
    return prisma.itchEvent.findMany({
      where: { userId: request.user.sub },
      orderBy: { startedAt: "desc" },
      take: 100
    });
  });

  app.post("/itch-events", { preHandler: app.authenticate }, async (request) => {
    const body = itchEventSchema.parse(request.body);
    return prisma.itchEvent.create({
      data: {
        userId: request.user.sub,
        skinZoneId: body.skinZoneId,
        startedAt: body.startedAt ? new Date(body.startedAt) : undefined,
        endedAt: body.endedAt ? new Date(body.endedAt) : undefined,
        itchBefore: body.itchBefore,
        itchAfter: body.itchAfter,
        scratched: body.scratched,
        interventionUsed: body.interventionUsed,
        contextNote: body.contextNote
      }
    });
  });
}
