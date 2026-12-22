import { isLiveMode } from "@/config/env";
import { MOCK_TRANSACTIONS } from "@/data/mock-markets";
import { apiFetch } from "@/services/api";
import type { ListResponse, Transaction } from "@/types/market";

export async function fetchTransactions(
  walletAddress: string | null,
): Promise<{ transactions: Transaction[]; isMock: boolean }> {
  if (!isLiveMode()) {
    return { transactions: MOCK_TRANSACTIONS, isMock: true };
  }

  if (!walletAddress) {
    return { transactions: [], isMock: false };
  }

  const res = await apiFetch<ListResponse<Transaction>>(
    `/users/${encodeURIComponent(walletAddress)}/history`,
  );
  return { transactions: res.data ?? [], isMock: false };
}
