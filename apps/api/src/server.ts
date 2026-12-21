import { buildApp } from "./app.js";
import { loadEnv, loadEnvFile, type Env } from "./config/env.js";

let env: Env;
try {
  loadEnvFile();
  env = loadEnv();
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}

const app = buildApp(env);

app.listen({ port: env.PORT, host: env.HOST }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
