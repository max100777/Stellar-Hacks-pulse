import { isLiveMode } from "@/config/env";
import { MOCK_MARKETS } from "@/data/mock-markets";
import { apiFetch, ApiClientError } from "@/services/api";
import type {
  BetQuote,
  ItemResponse,
  ListResponse,
  Market,
  MarketOutcome,
  Market as SharedMarketView,
} from "@/types/market";

export async function fetchMarkets(): Promise<{ markets: Market[]; isMock: boolean }> {
  if (!isLiveMode()) {
    return { markets: MOCK_MARKETS, isMock: true };
  }

  const res = await apiFetch<ListResponse<SharedMarketView>>("/markets");
  if (!Array.isArray(res.data)) {
    throw new ApiClientError("Invalid markets response from API.", "INVALID_RESPONSE", 502);
  }
  return { markets: res.data, isMock: false };
}

export async function fetchMarketById(
  marketId: string,
): Promise<{ market: Market | null; isMock: boolean }> {
  if (!isLiveMode()) {
    const found = MOCK_MARKETS.find((m) => m.id === marketId) ?? null;
    return { market: found, isMock: true };
  }

  const res = await apiFetch<ItemResponse<Market>>(`/markets/${encodeURIComponent(marketId)}`);
  return { market: res.data ?? null, isMock: false };
}

/**
 * Computes an indicative quote.
 * In MOCK mode, uses isolated local mock math clearly flagged `isMockQuote: true`.
 * In LIVE mode, requires backend /markets/:id/quote endpoint (never falls back to mock math).
 */
export async function quoteBet(
  market: Market,
  outcome: MarketOutcome,
  amountXlm: number,
): Promise<BetQuote> {
  if (!Number.isFinite(amountXlm) || amountXlm <= 0) {
    throw new Error("Enter a valid positive XLM amount.");
  }

  if (!isLiveMode()) {
    const feeRate = 0.02;
    const fee = Number((amountXlm * feeRate).toFixed(4));
    const netAmount = amountXlm - fee;
    const sharePrice =
      outcome === "YES" ? market.price.yesPriceXlm : market.price.noPriceXlm;
    const safePrice = sharePrice > 0 ? sharePrice : 0.5;
    const estimatedShares = Number((netAmount / safePrice).toFixed(4));
    const estimatedPayoutXlm =
      market.mechanism === "BINARY_AMM"
        ? estimatedShares
        : Number((netAmount / safePrice).toFixed(4));

    return {
      outcome,
      amountXlm,
      sharePriceXlm: safePrice,
      estimatedShares,
      estimatedPayoutXlm,
      estimatedFeeXlm: fee,
      isMockQuote: true,
    };
  }

  throw new ApiClientError(
    "Live quoting (/api/v1/markets/:id/quote) requires the deployed Soroban contract and backend quote endpoint.",
    "LIVE_QUOTE_UNAVAILABLE",
    501,
  );
}

export async function submitBet(params: {
  market: Market;
  outcome: MarketOutcome;
  amountXlm: number;
  walletAddress: string | null;
}): Promise<{ simulated: boolean; hash: string | null; message: string }> {
  if (!isLiveMode()) {
    return {
      simulated: true,
      hash: null,
      message: `Simulated ${params.outcome} order for ${params.amountXlm} XLM (Mock Mode — no on-chain transaction submitted).`,
    };
  }

  if (!params.walletAddress) {
    throw new Error("Connect your Freighter wallet before submitting a live transaction.");
  }

  throw new ApiClientError(
    "Live Soroban transaction submission is disabled until the contract is deployed to Stellar Testnet.",
    "CONTRACT_NOT_DEPLOYED",
    501,
  );
}
