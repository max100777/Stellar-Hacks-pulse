import { createSupabaseClient } from "@pulse/database";
import type { Env } from "./config/env.js";
import { createEventsRepository, type EventsRepository } from "./repositories/events.repository.js";
import {
  createMarketsRepository,
  type MarketsRepository,
} from "./repositories/markets.repository.js";
import { createSportsRepository, type SportsRepository } from "./repositories/sports.repository.js";

/** Everything the routes need from outside. Tests pass in fakes instead. */
export interface Dependencies {
  sports: SportsRepository;
  events: EventsRepository;
  markets: MarketsRepository;
}

export function createDependencies(env: Env): Dependencies {
  const db = createSupabaseClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  return {
    sports: createSportsRepository(db),
    events: createEventsRepository(db),
    markets: createMarketsRepository(db),
  };
}
