export type MarketMechanism = "PARI_MUTUEL" | "BINARY_AMM";

export type MarketStatus =
  | "CREATED"
  | "OPEN"
  | "CLOSED"
  | "RESOLUTION_PROPOSED"
  | "RESOLVED"
  | "CLAIMABLE"
  | "FINALIZED"
  | "CANCELLED";

export type Outcome = "YES" | "NO" | "CANCELLED";

export interface SportsFixture {
  externalEventId: string;
  sport: "FOOTBALL";
  league: string;
  homeTeam: string;
  awayTeam: string;
  startsAt: string;
  status: "SCHEDULED" | "LIVE" | "FINISHED" | "POSTPONED" | "CANCELLED" | "ABANDONED";
  homeScore: number | null;
  awayScore: number | null;
}

export interface SportsDataProvider {
  readonly providerName: string;
  fetchUpcomingFixtures(sport: string): Promise<SportsFixture[]>;
  fetchFixtureResult(externalEventId: string): Promise<SportsFixture | null>;
}

/**
 * Computes Brier Score: BS = average((predicted_probability - actual_outcome)^2).
 * Lower is better (0.0 = perfect calibration, 1.0 = worst possible).
 */
export function calculateBrierScore(
  forecasts: ReadonlyArray<{ predictedProbability: number; actualOutcome: 0 | 1 }>,
): number {
  if (forecasts.length === 0) {
    return 0;
  }
  let sumSquaredError = 0;
  for (const f of forecasts) {
    if (f.predictedProbability < 0 || f.predictedProbability > 1) {
      throw new RangeError("predictedProbability must be between 0 and 1");
    }
    const diff = f.predictedProbability - f.actualOutcome;
    sumSquaredError += diff * diff;
  }
  return sumSquaredError / forecasts.length;
}
