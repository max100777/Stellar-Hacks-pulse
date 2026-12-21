import { loadEnv, loadEnvFile } from "../config/env.js";
import { createDependencies } from "../dependencies.js";
import { createMockSportsProvider } from "../providers/mock-sports.js";
import { seedCatalog } from "../services/seed-catalog.js";

try {
  loadEnvFile();
  const count = await seedCatalog(createMockSportsProvider(), createDependencies(loadEnv()));
  console.log(`Seeded ${count} upcoming events with a draft market each.`);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
