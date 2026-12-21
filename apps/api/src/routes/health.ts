import type { FastifyInstance } from "fastify";
import type { Env } from "../config/env.js";

export async function healthRoutes(app: FastifyInstance, { env }: { env: Env }) {
  app.get("/health", async () => {
    return {
      status: "ok",
      service: "pulse-api",
      network: env.NEXT_PUBLIC_STELLAR_NETWORK,
      timestamp: new Date().toISOString(),
    };
  });
}
