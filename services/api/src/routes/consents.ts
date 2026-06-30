import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { mapConsent } from "../lib/mappers";
import { upsertConsent } from "../lib/consent";

const consentSchema = z.object({
  consentType: z.string(),
  granted: z.boolean(),
  consentVersion: z.string().default("v1")
});

export async function consentRoutes(app: FastifyInstance) {
  app.get("/consents", { preHandler: app.authenticate }, async (request) => {
    const consents = await prisma.userConsent.findMany({
      where: { userId: request.user.sub },
      orderBy: { createdAt: "desc" }
    });

    return consents.map(mapConsent);
  });

  app.post("/consents", { preHandler: app.authenticate }, async (request) => {
    const body = consentSchema.parse(request.body);
    const consent = await upsertConsent(request.user.sub, body.consentType, body.granted, body.consentVersion);
    return mapConsent(consent);
  });
}
