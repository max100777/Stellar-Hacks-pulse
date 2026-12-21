import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  /** One origin, or several separated by commas. */
  CORS_ORIGIN: z
    .string()
    .default("http://localhost:3000")
    .transform((value) => value.split(",").map((origin) => origin.trim()))
    .pipe(z.array(z.url())),
  NEXT_PUBLIC_STELLAR_NETWORK: z.literal("TESTNET").default("TESTNET"),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string(),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Loads apps/api/.env if it exists. Variables already set by the host
 * (for example in production) take priority over the file.
 */
export function loadEnvFile(): void {
  // Two levels up from both src/config/ and dist/config/.
  const path = fileURLToPath(new URL("../../.env", import.meta.url));
  if (existsSync(path)) {
    process.loadEnvFile(path);
  }
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // `.env.example` leaves unset values as `KEY=`, which arrives as "". Treat that as missing.
  const provided = Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== ""),
  );

  const result = envSchema.safeParse(provided);
  if (!result.success) {
    // Names and reasons only: never print the values, which may be secrets.
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${problems}`);
  }
  return result.data;
}
