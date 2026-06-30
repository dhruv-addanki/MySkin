import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma";
import { buildTimeline } from "../lib/mappers";

export async function timelineRoutes(app: FastifyInstance) {
  app.get("/timeline", { preHandler: app.authenticate }, async (request) => {
    const query = request.query as { skinZoneId?: string };

    const [photos, checkIns, itchEvents, productUsageLogs, routineCompletions] = await Promise.all([
      prisma.photoEntry.findMany({
        where: { userId: request.user.sub, ...(query.skinZoneId ? { skinZoneId: query.skinZoneId } : {}) },
        include: { aiObservation: true },
        orderBy: { capturedAt: "desc" },
        take: 100
      }),
      prisma.checkIn.findMany({
        where: {
          userId: request.user.sub,
          ...(query.skinZoneId ? { zones: { some: { skinZoneId: query.skinZoneId } } } : {})
        },
        include: { zones: true, triggerLogs: true },
        orderBy: { loggedAt: "desc" },
        take: 100
      }),
      prisma.itchEvent.findMany({
        where: { userId: request.user.sub, ...(query.skinZoneId ? { skinZoneId: query.skinZoneId } : {}) },
        orderBy: { startedAt: "desc" },
        take: 100
      }),
      prisma.productUsageLog.findMany({
        where: { userId: request.user.sub, ...(query.skinZoneId ? { skinZoneId: query.skinZoneId } : {}) },
        include: { product: true },
        orderBy: { usedAt: "desc" },
        take: 100
      }),
      prisma.routineCompletion.findMany({
        where: {
          userId: request.user.sub,
          ...(query.skinZoneId
            ? {
                routine: {
                  steps: {
                    some: {
                      OR: [{ skinZoneId: query.skinZoneId }, { skinZoneId: null }]
                    }
                  }
                }
              }
            : {})
        },
        include: { routine: { include: { steps: { orderBy: { sortOrder: "asc" } } } }, stepCompletions: { include: { routineStep: true } } },
        orderBy: { completedAt: "desc" },
        take: 100
      })
    ]);

    return buildTimeline(photos, checkIns, itchEvents, productUsageLogs, routineCompletions);
  });
}
