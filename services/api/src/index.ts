import path from "node:path";
import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import { ZodError } from "zod";
import { config } from "./lib/config";
import { prisma } from "./lib/prisma";
import { authRoutes } from "./routes/auth";
import { consentRoutes } from "./routes/consents";
import { medicalSourceRoutes } from "./routes/medicalSources";
import { skinZoneRoutes } from "./routes/skinZones";
import { productRoutes } from "./routes/products";
import { routineRoutes } from "./routes/routines";
import { checkInRoutes } from "./routes/checkIns";
import { itchEventRoutes } from "./routes/itchEvents";
import { photoRoutes } from "./routes/photos";
import { timelineRoutes } from "./routes/timeline";
import { insightRoutes } from "./routes/insights";
import { reportRoutes } from "./routes/reports";
import { reminderPreferenceRoutes } from "./routes/reminderPreferences";
import { knownTriggerRoutes } from "./routes/knownTriggers";

async function buildServer() {
  const app = Fastify({ logger: true });

  await app.register(cors, { origin: true, credentials: true });
  await app.register(jwt, { secret: config.jwtSecret });
  await app.register(multipart, { limits: { fileSize: 12 * 1024 * 1024 } });
  await app.register(fastifyStatic, {
    root: config.uploadDir,
    prefix: "/uploads/"
  });

  app.decorate("authenticate", async (request, reply) => {
    try {
      await request.jwtVerify();
    } catch {
      reply.code(401).send({ message: "Authentication required" });
    }
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({ message: "Validation failed", issues: error.issues });
    }

    const statusCode = typeof error === "object" && error !== null && "statusCode" in error ? Number(error.statusCode) : null;
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return reply.code(statusCode).send({ message: error instanceof Error ? error.message : "Invalid request" });
    }

    app.log.error(error);
    return reply.code(500).send({ message: "Unexpected server error" });
  });

  app.get("/health", async () => ({ ok: true, uploadDir: path.basename(config.uploadDir) }));

  await app.register(authRoutes);
  await app.register(consentRoutes);
  await app.register(medicalSourceRoutes);
  await app.register(skinZoneRoutes);
  await app.register(productRoutes);
  await app.register(routineRoutes);
  await app.register(checkInRoutes);
  await app.register(itchEventRoutes);
  await app.register(photoRoutes);
  await app.register(timelineRoutes);
  await app.register(insightRoutes);
  await app.register(reportRoutes);
  await app.register(reminderPreferenceRoutes);
  await app.register(knownTriggerRoutes);

  return app;
}

buildServer()
  .then((app) => app.listen({ host: config.apiHost, port: config.apiPort }))
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
