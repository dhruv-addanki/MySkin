import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { mapProduct } from "../lib/mappers";

export const productSchema = z.object({
  name: z.string().min(1),
  brand: z.string().optional(),
  productType: z.string().min(1),
  fragranceFree: z.boolean().optional(),
  prescription: z.boolean().default(false),
  activeIngredient: z.string().optional(),
  ingredientText: z.string().optional(),
  startedAt: z.string().datetime().optional(),
  stoppedAt: z.string().datetime().optional(),
  zoneIdsUsed: z.array(z.string()).default([]),
  patchTestResult: z.string().optional(),
  notes: z.string().optional()
});

export const usageSchema = z.object({
  productId: z.string(),
  skinZoneId: z.string().optional(),
  usedAt: z.string().datetime().optional(),
  amount: z.string().optional(),
  usedAsPartOfRoutine: z.boolean().optional(),
  reactionNote: z.string().optional()
});

export async function productRoutes(app: FastifyInstance) {
  app.get("/products", { preHandler: app.authenticate }, async (request) => {
    const products = await prisma.product.findMany({
      where: { userId: request.user.sub },
      orderBy: { createdAt: "desc" }
    });

    return products.map(mapProduct);
  });

  app.post("/products", { preHandler: app.authenticate }, async (request) => {
    const body = productSchema.parse(request.body);
    if (body.zoneIdsUsed.length > 0) {
      const zones = await prisma.skinZone.findMany({
        where: { id: { in: body.zoneIdsUsed }, userId: request.user.sub },
        select: { id: true }
      });
      if (zones.length !== new Set(body.zoneIdsUsed).size) {
        throw Object.assign(new Error("All product zones must belong to the current user."), { statusCode: 400 });
      }
    }
    const product = await prisma.product.create({
      data: {
        userId: request.user.sub,
        name: body.name,
        brand: body.brand,
        productType: body.productType,
        fragranceFree: body.fragranceFree,
        prescription: body.prescription,
        activeIngredient: body.activeIngredient,
        ingredientText: body.ingredientText,
        startedAt: body.startedAt ? new Date(body.startedAt) : undefined,
        stoppedAt: body.stoppedAt ? new Date(body.stoppedAt) : undefined,
        zoneIdsUsed: Array.from(new Set(body.zoneIdsUsed)),
        patchTestResult: body.patchTestResult,
        notes: body.notes
      }
    });

    return mapProduct(product);
  });

  app.post("/product-usage", { preHandler: app.authenticate }, async (request) => {
    const body = usageSchema.parse(request.body);
    await prisma.product.findFirstOrThrow({
      where: { id: body.productId, userId: request.user.sub }
    });
    if (body.skinZoneId) {
      await prisma.skinZone.findFirstOrThrow({
        where: { id: body.skinZoneId, userId: request.user.sub }
      });
    }

    const log = await prisma.productUsageLog.create({
      data: {
        userId: request.user.sub,
        productId: body.productId,
        skinZoneId: body.skinZoneId,
        usedAt: body.usedAt ? new Date(body.usedAt) : undefined,
        amount: body.amount,
        usedAsPartOfRoutine: body.usedAsPartOfRoutine,
        reactionNote: body.reactionNote
      },
      include: { product: true }
    });

    return log;
  });
}
