import Fastify from "fastify";
import cors from "@fastify/cors";

export function buildApp() {
  const app = Fastify({
    logger: {
      level: process.env.API_LOG_LEVEL ?? "info",
    },
  });

  app.register(cors, {
    origin: process.env.CORS_ORIGIN ?? "http://localhost:3000",
  });

  app.get("/api/v1/health", async () => {
    return {
      status: "ok",
      service: "pulse-api",
      network: process.env.NEXT_PUBLIC_STELLAR_NETWORK ?? "TESTNET",
      timestamp: new Date().toISOString(),
    };
  });

  return app;
}
