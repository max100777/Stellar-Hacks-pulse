import { isLiveMode } from "@/config/env";
import { MOCK_POSITIONS } from "@/data/mock-markets";
import { apiFetch } from "@/services/api";
import type { ItemResponse, UserPortfolio } from "@/types/market";

export async function fetchPortfolio(walletAddress: string | null): Promise<UserPortfolio> {
  if (!isLiveMode()) {
    const totalValueXlm = MOCK_POSITIONS.reduce((acc, p) => acc + p.currentValueXlm, 0);
    const totalCostBasisXlm = MOCK_POSITIONS.reduce((acc, p) => acc + p.costBasisXlm, 0);
    return {
      walletAddress,
      totalValueXlm: Number(totalValueXlm.toFixed(2)),
      totalCostBasisXlm: Number(totalCostBasisXlm.toFixed(2)),
      unrealizedPnlXlm: Number((totalValueXlm - totalCostBasisXlm).toFixed(2)),
      activeCount: MOCK_POSITIONS.filter((p) => p.status === "ACTIVE").length,
      positions: MOCK_POSITIONS,
      isMock: true,
    };
  }

  if (!walletAddress) {
    return {
      walletAddress: null,
      totalValueXlm: 0,
      totalCostBasisXlm: 0,
      unrealizedPnlXlm: 0,
      activeCount: 0,
      positions: [],
      isMock: false,
    };
  }

  const res = await apiFetch<ItemResponse<UserPortfolio>>(
    `/users/${encodeURIComponent(walletAddress)}/profile`,
  );
  return { ...res.data, isMock: false };
}
