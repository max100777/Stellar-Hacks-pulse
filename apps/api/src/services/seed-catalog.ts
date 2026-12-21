import type { SportsDataProvider } from "@pulse/shared";
import type { Dependencies } from "../dependencies.js";

/**
 * Loads upcoming fixtures and prepares one draft market for each.
 * Safe to run again: it adds new days and never duplicates or resets a market.
 */
export async function seedCatalog(
  provider: SportsDataProvider,
  { events, markets }: Pick<Dependencies, "events" | "markets">,
): Promise<number> {
  const fixtures = await provider.fetchUpcomingFixtures("FOOTBALL");
  const saved = await events.saveFixtures(provider.providerName, fixtures);

  const opensAt = new Date().toISOString();
  await markets.addDrafts(
    saved.map(({ eventId, fixture }) => ({
      eventId,
      // A draw resolves to NO, so every normal result has an answer.
      question: `Will ${fixture.homeTeam} beat ${fixture.awayTeam}?`,
      opensAt,
      closesAt: fixture.startsAt,
    })),
  );
  return saved.length;
}
