import type { SportsDataProvider, SportsFixture } from "@pulse/shared";

const DAY_MS = 86_400_000;
const MATCH_MS = 2 * 3_600_000;
const DAYS_AHEAD = 7;
const ID_PATTERN = /^mock-football-(\d{4}-\d{2}-\d{2})$/;

// Invented names, so nobody mistakes demo fixtures for real matches.
const TEAMS = ["Northgate FC", "Harbour United", "Redwood City", "Valley Rovers", "Kingsport Athletic"];

/** Builds the one match played on a given UTC day. The same day always gives the same match. */
function fixtureForDay(day: number, now: number): SportsFixture {
  const kickoff = day * DAY_MS + 18 * 3_600_000;
  const home = day % TEAMS.length;
  // Between 1 and 4 places further on, so a team never plays itself.
  const away = (home + 1 + (Math.floor(day / TEAMS.length) % (TEAMS.length - 1))) % TEAMS.length;
  const finished = now >= kickoff + MATCH_MS;

  return {
    externalEventId: `mock-football-${new Date(kickoff).toISOString().slice(0, 10)}`,
    sport: "FOOTBALL",
    league: "Demo League",
    homeTeam: TEAMS[home]!,
    awayTeam: TEAMS[away]!,
    startsAt: new Date(kickoff).toISOString(),
    status: finished ? "FINISHED" : now >= kickoff ? "LIVE" : "SCHEDULED",
    homeScore: finished ? day % 4 : null,
    awayScore: finished ? day % 3 : null,
  };
}

/** Demo fixtures: one match a day at 18:00 UTC for the next week. */
export function createMockSportsProvider(now: () => number = Date.now): SportsDataProvider {
  return {
    providerName: "mock",

    async fetchUpcomingFixtures(sport) {
      if (sport !== "FOOTBALL") return [];
      const today = Math.floor(now() / DAY_MS);
      return Array.from({ length: DAYS_AHEAD + 1 }, (_, i) => fixtureForDay(today + i, now()))
        .filter((fixture) => fixture.status === "SCHEDULED")
        .slice(0, DAYS_AHEAD);
    },

    async fetchFixtureResult(externalEventId) {
      const date = ID_PATTERN.exec(externalEventId)?.[1];
      const time = date ? Date.parse(date) : NaN;
      return Number.isNaN(time) ? null : fixtureForDay(time / DAY_MS, now());
    },
  };
}
