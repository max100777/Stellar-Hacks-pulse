"use client";

import { useQuery } from "@tanstack/react-query";
import { isLiveMode } from "@/config/env";
import { fetchMarketById } from "@/services/market.service";

export function useMarket(marketId: string) {
  return useQuery({
    queryKey: ["market", marketId, isLiveMode() ? "live" : "mock"],
    queryFn: () => fetchMarketById(marketId),
    enabled: Boolean(marketId),
    refetchInterval: isLiveMode() ? 10_000 : false,
  });
}
