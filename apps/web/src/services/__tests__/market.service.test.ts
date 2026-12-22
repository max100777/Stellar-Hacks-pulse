import { describe, expect, it } from "vitest";
import { MOCK_MARKETS } from "@/data/mock-markets";
import { quoteBet, submitBet } from "@/services/market.service";
import { getStellarExpertTxUrl, truncateAddress } from "@/services/stellar.service";
import { isTargetNetwork } from "@/services/wallet.service";

describe("Frontend Services & Stellar Helpers", () => {
  it("computes deterministic mock bet quotes", async () => {
    const market = MOCK_MARKETS[0];
    const quote = await quoteBet(market, "YES", 10);
    expect(quote.isMockQuote).toBe(true);
    expect(quote.estimatedFeeXlm).toBeCloseTo(0.2, 4);
    expect(quote.estimatedShares).toBeGreaterThan(0);
    expect(quote.estimatedPayoutXlm).toBeGreaterThan(0);
  });

  it("rejects zero or negative bet amounts", async () => {
    const market = MOCK_MARKETS[0];
    await expect(quoteBet(market, "YES", 0)).rejects.toThrow();
    await expect(quoteBet(market, "NO", -5)).rejects.toThrow();
  });

  it("simulates order submission in mock mode without fake tx hash", async () => {
    const market = MOCK_MARKETS[0];
    const res = await submitBet({
      market,
      outcome: "YES",
      amountXlm: 10,
      walletAddress: null,
    });
    expect(res.simulated).toBe(true);
    expect(res.hash).toBeNull();
  });

  it("truncates Stellar public keys and validates explorer URLs", () => {
    const addr = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
    expect(truncateAddress(addr)).toBe("GAAAAA...AWHF");
    expect(getStellarExpertTxUrl(null)).toBeNull();
    expect(getStellarExpertTxUrl("not-a-hash")).toBeNull();
    const validHash = "a".repeat(64);
    expect(getStellarExpertTxUrl(validHash)).toBe(
      `https://stellar.expert/explorer/testnet/tx/${validHash}`,
    );
    expect(isTargetNetwork("TESTNET")).toBe(true);
    expect(isTargetNetwork("PUBLIC")).toBe(false);
  });
});
