import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { DEFAULT_SKIN_ZONES } from "@myskin/shared";
import { prisma } from "../lib/prisma";
import { mapSkinZone } from "../lib/mappers";

const zoneSchema = z.object({
  name: z.string().min(1),
  bodyRegion: z.string().optional(),
  notes: z.string().optional()
});

export function missingDefaultSkinZones(existingZoneNames: string[]) {
  const existing = new Set(existingZoneNames.map((name) => name.trim().toLowerCase()).filter(Boolean));
  return DEFAULT_SKIN_ZONES.filter((name) => !existing.has(name.toLowerCase()));
}

async function ensureDefaultSkinZones(userId: string) {
  const zones = await prisma.skinZone.findMany({
    where: { userId },
    select: { name: true }
  });
  const missing = missingDefaultSkinZones(zones.map((zone) => zone.name));
  if (!missing.length) return;

  await prisma.skinZone.createMany({
    data: missing.map((zone) => ({
      userId,
      name: zone,
      bodyRegion: zone,
      isDefault: true
    }))
  });
}

export async function skinZoneRoutes(app: FastifyInstance) {
  app.get("/skin-zones", { preHandler: app.authenticate }, async (request) => {
    await ensureDefaultSkinZones(request.user.sub);

    const zones = await prisma.skinZone.findMany({
      where: { userId: request.user.sub },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }]
    });

    return zones.map(mapSkinZone);
  });

  app.post("/skin-zones", { preHandler: app.authenticate }, async (request) => {
    const body = zoneSchema.parse(request.body);
    const zone = await prisma.skinZone.create({
      data: {
        userId: request.user.sub,
        name: body.name,
        bodyRegion: body.bodyRegion,
        notes: body.notes,
        isDefault: false
      }
    });

    return mapSkinZone(zone);
  });
}
