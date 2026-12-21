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

// --- API responses (documented in docs/API.md) ---

export interface Sport {
  code: string;
  name: string;
}

export interface Team {
  id: string;
  name: string;
}

export interface SportEvent {
  id: string;
  /** Where the fixture came from. "mock" means demo data. */
  provider: string;
  sport: Sport;
  league: string;
  homeTeam: Team;
  awayTeam: Team;
  startsAt: string;
  status: SportsFixture["status"];
  homeScore: number | null;
  awayScore: number | null;
}

export interface Market {
  id: string;
  question: string;
  mechanism: MarketMechanism;
  status: MarketStatus;
  outcome: Outcome | null;
  opensAt: string;
  closesAt: string;
  /** Null until the market exists on Stellar. Betting is impossible until then. */
  onChain: { contractId: string; marketId: string } | null;
  event: SportEvent;
}

export interface ItemResponse<T> {
  data: T;
}

export interface ListResponse<T> {
  data: T[];
  pagination: { limit: number; offset: number; total: number };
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
