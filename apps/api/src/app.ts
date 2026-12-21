import Fastify from "fastify";
import cors from "@fastify/cors";
import type { Env } from "./config/env.js";
import { createDependencies, type Dependencies } from "./dependencies.js";
import { registerErrorHandling } from "./middleware/error-handler.js";
import { catalogRoutes } from "./routes/catalog.js";
import { healthRoutes } from "./routes/health.js";

export function buildApp(env: Env, deps: Dependencies = createDependencies(env)) {
  const app = Fastify({
    logger: {
      level: env.API_LOG_LEVEL,
    },
  });

  registerErrorHandling(app);
  app.register(cors, { origin: env.CORS_ORIGIN });

  app.register(healthRoutes, { prefix: "/api/v1", env });
  app.register(catalogRoutes, { prefix: "/api/v1", deps });

  return app;
}
