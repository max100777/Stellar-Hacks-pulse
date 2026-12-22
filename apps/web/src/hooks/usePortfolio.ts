"use client";

import { useQuery } from "@tanstack/react-query";
import { isLiveMode } from "@/config/env";
import { fetchPortfolio } from "@/services/portfolio.service";

export function usePortfolio(walletAddress: string | null) {
  return useQuery({
    queryKey: ["portfolio", walletAddress ?? "disconnected", isLiveMode() ? "live" : "mock"],
    queryFn: () => fetchPortfolio(walletAddress),
    refetchInterval: isLiveMode() && walletAddress ? 15_000 : false,
  });
}
