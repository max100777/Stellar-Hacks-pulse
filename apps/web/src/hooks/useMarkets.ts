"use client";

import { useQuery } from "@tanstack/react-query";
import { isLiveMode } from "@/config/env";
import { fetchMarkets } from "@/services/market.service";

export function useMarkets() {
  return useQuery({
    queryKey: ["markets", isLiveMode() ? "live" : "mock"],
    queryFn: fetchMarkets,
    refetchInterval: isLiveMode() ? 15_000 : false,
  });
}
