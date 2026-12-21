import type { Market, SportEvent } from "@pulse/shared";
import { buildApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import type { Dependencies } from "./dependencies.js";

/** Helpers for tests only: an app that needs no .env file and no database. */

export const testEnvVars = {
  API_LOG_LEVEL: "silent",
  NEXT_PUBLIC_SUPABASE_URL: "http://supabase.test",
  SUPABASE_SERVICE_ROLE_KEY: "test-key",
};

export const testEvent: SportEvent = {
  id: "0b7e6a52-6c0b-4c39-9a55-0d6a5a1f0001",
  provider: "mock",
  sport: { code: "FOOTBALL", name: "Football" },
  league: "Demo League",
  homeTeam: { id: "0b7e6a52-6c0b-4c39-9a55-0d6a5a1f0002", name: "Northgate FC" },
  awayTeam: { id: "0b7e6a52-6c0b-4c39-9a55-0d6a5a1f0003", name: "Harbour United" },
  startsAt: "2027-01-01T18:00:00.000Z",
  status: "SCHEDULED",
  homeScore: null,
  awayScore: null,
};

export const testMarket: Market = {
  id: "0b7e6a52-6c0b-4c39-9a55-0d6a5a1f0004",
  question: "Will Northgate FC beat Harbour United?",
  mechanism: "PARI_MUTUEL",
  status: "CREATED",
  outcome: null,
  opensAt: "2026-12-21T00:00:00.000Z",
  closesAt: "2027-01-01T18:00:00.000Z",
  onChain: null,
  event: testEvent,
};

export function buildTestApp(overrides: Partial<Dependencies> = {}) {
  const deps: Dependencies = {
    sports: { list: async () => [testEvent.sport] },
    events: {
      list: async () => ({ items: [testEvent], total: 1 }),
      findById: async (id) => (id === testEvent.id ? testEvent : null),
      saveFixtures: async () => [],
    },
    markets: {
      list: async () => ({ items: [testMarket], total: 1 }),
      findById: async (id) => (id === testMarket.id ? testMarket : null),
      addDrafts: async () => {},
    },
    ...overrides,
  };
  return buildApp(loadEnv(testEnvVars), deps);
}
