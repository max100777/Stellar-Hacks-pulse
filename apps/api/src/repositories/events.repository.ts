import type { SupabaseClient } from "@pulse/database";
import type { SportEvent, SportsFixture } from "@pulse/shared";
import { z } from "zod";
import type { EventQuery } from "../schemas/queries.js";
import { assertNoError, isOffsetOutOfRange, timestamp, type Page } from "./query.js";

export interface SavedFixture {
  eventId: string;
  fixture: SportsFixture;
}

export interface EventsRepository {
  list(query: EventQuery): Promise<Page<SportEvent>>;
  findById(id: string): Promise<SportEvent | null>;
  /** Inserts new fixtures and updates the ones already stored. */
  saveFixtures(provider: string, fixtures: SportsFixture[]): Promise<SavedFixture[]>;
}

// `teams` is linked twice, so each join names the foreign key it follows.
export const EVENT_COLUMNS = `
  id, provider, league, starts_at, status, home_score, away_score,
  sport:sports!events_sport_code_fkey(code, name),
  home_team:teams!events_home_team_id_fkey(id, name),
  away_team:teams!events_away_team_id_fkey(id, name)
`;

const teamRow = z.object({ id: z.string(), name: z.string() });

export const eventRow = z
  .object({
    id: z.string(),
    provider: z.string(),
    league: z.string(),
    starts_at: timestamp,
    status: z.string(),
    home_score: z.number().nullable(),
    away_score: z.number().nullable(),
    sport: z.object({ code: z.string(), name: z.string() }),
    home_team: teamRow,
    away_team: teamRow,
  })
  .transform(
    (row): SportEvent => ({
      id: row.id,
      provider: row.provider,
      sport: row.sport,
      league: row.league,
      homeTeam: row.home_team,
      awayTeam: row.away_team,
      startsAt: row.starts_at,
      status: row.status as SportEvent["status"], // guaranteed by a check constraint
      homeScore: row.home_score,
      awayScore: row.away_score,
    }),
  );

export function createEventsRepository(db: SupabaseClient): EventsRepository {
  function filtered({ sport, status, upcoming }: EventQuery, countOnly: boolean) {
    let query = db.from("events").select(EVENT_COLUMNS, { count: "exact", head: countOnly });
    if (sport) query = query.eq("sport_code", sport);
    if (status) query = query.eq("status", status);
    if (upcoming) query = query.gt("starts_at", new Date().toISOString());
    return query;
  }

  return {
    async list(query) {
      const { data, error, count } = await filtered(query, false)
        .order("starts_at")
        .order("id")
        .range(query.offset, query.offset + query.limit - 1);
      if (isOffsetOutOfRange(error)) {
        const total = await filtered(query, true);
        assertNoError(total.error, "counting events");
        return { items: [], total: total.count ?? 0 };
      }
      assertNoError(error, "listing events");
      return { items: z.array(eventRow).parse(data), total: count ?? 0 };
    },

    async findById(id) {
      const { data, error } = await db
        .from("events")
        .select(EVENT_COLUMNS)
        .eq("id", id)
        .maybeSingle();
      assertNoError(error, "finding an event");
      return data ? eventRow.parse(data) : null;
    },

    async saveFixtures(provider, fixtures) {
      if (fixtures.length === 0) return [];

      // Keyed by sport and name, because one upsert cannot contain the same row twice.
      const teams = new Map<string, { sport_code: string; name: string }>();
      for (const { sport, homeTeam, awayTeam } of fixtures) {
        for (const name of [homeTeam, awayTeam]) {
          teams.set(`${sport}:${name}`, { sport_code: sport, name });
        }
      }
      const savedTeams = await db
        .from("teams")
        .upsert([...teams.values()], { onConflict: "sport_code,name" })
        .select("id, sport_code, name");
      assertNoError(savedTeams.error, "saving teams");
      const teamIds = new Map(
        z
          .array(teamRow.extend({ sport_code: z.string() }))
          .parse(savedTeams.data)
          .map((team) => [`${team.sport_code}:${team.name}`, team.id]),
      );

      const savedEvents = await db
        .from("events")
        .upsert(
          fixtures.map((fixture) => ({
            provider,
            external_event_id: fixture.externalEventId,
            sport_code: fixture.sport,
            league: fixture.league,
            home_team_id: teamIds.get(`${fixture.sport}:${fixture.homeTeam}`),
            away_team_id: teamIds.get(`${fixture.sport}:${fixture.awayTeam}`),
            starts_at: fixture.startsAt,
            status: fixture.status,
            home_score: fixture.homeScore,
            away_score: fixture.awayScore,
          })),
          { onConflict: "provider,external_event_id" },
        )
        .select("id, external_event_id");
      assertNoError(savedEvents.error, "saving events");

      const byExternalId = new Map(fixtures.map((f) => [f.externalEventId, f]));
      return z
        .array(z.object({ id: z.string(), external_event_id: z.string() }))
        .parse(savedEvents.data)
        .map((row) => ({ eventId: row.id, fixture: byExternalId.get(row.external_event_id)! }));
    },
  };
}
