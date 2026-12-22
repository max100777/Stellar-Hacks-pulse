"use client";

import { useQuery } from "@tanstack/react-query";
import { isLiveMode } from "@/config/env";
import { fetchTransactions } from "@/services/transaction.service";

export function useTransactions(walletAddress: string | null) {
  return useQuery({
    queryKey: ["transactions", walletAddress ?? "disconnected", isLiveMode() ? "live" : "mock"],
    queryFn: () => fetchTransactions(walletAddress),
    refetchInterval: isLiveMode() && walletAddress ? 10_000 : false,
  });
}
