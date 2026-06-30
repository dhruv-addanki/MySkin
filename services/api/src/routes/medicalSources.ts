import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma";
import { mapMedicalSource } from "../lib/mappers";

export async function medicalSourceRoutes(app: FastifyInstance) {
  app.get("/medical-sources", { preHandler: app.authenticate }, async () => {
    const sources = await prisma.medicalSource.findMany({
      where: { active: true },
      orderBy: [{ organization: "asc" }, { sourceName: "asc" }]
    });

    return sources.map(mapMedicalSource);
  });
}
