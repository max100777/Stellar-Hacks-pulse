import { describe, expect, it } from "vitest";
import { createMockSportsProvider } from "./mock-sports.js";

const at = (iso: string) => createMockSportsProvider(() => Date.parse(iso));

describe("mock sports provider", () => {
  it.each(["2026-12-21T09:00:00Z", "2026-12-21T19:00:00Z"])(
    "returns seven future matches at %s",
    async (now) => {
      const fixtures = await at(now).fetchUpcomingFixtures("FOOTBALL");
      expect(fixtures).toHaveLength(7);
      expect(new Set(fixtures.map((f) => f.externalEventId)).size).toBe(7);
      for (const fixture of fixtures) {
        expect(Date.parse(fixture.startsAt)).toBeGreaterThan(Date.parse(now));
        expect(fixture.homeTeam).not.toBe(fixture.awayTeam);
      }
    },
  );

  it("moves a match from scheduled to live to finished", async () => {
    const id = "mock-football-2026-12-21";
    const before = await at("2026-12-21T17:59:00Z").fetchFixtureResult(id);
    const during = await at("2026-12-21T19:00:00Z").fetchFixtureResult(id);
    const after = await at("2026-12-21T20:00:00Z").fetchFixtureResult(id);
    expect(before).toMatchObject({ status: "SCHEDULED", homeScore: null });
    expect(during).toMatchObject({ status: "LIVE", homeScore: null });
    expect(after).toMatchObject({ status: "FINISHED", homeScore: expect.any(Number) });
    expect(after?.homeTeam).toBe(before?.homeTeam);
  });

  it("returns null for ids it does not know", async () => {
    const provider = at("2026-12-21T09:00:00Z");
    expect(await provider.fetchFixtureResult("other-1")).toBeNull();
    expect(await provider.fetchFixtureResult("mock-football-2026-99-99")).toBeNull();
  });
});
