"use client";

import React, { useMemo, useState } from "react";
import { MarketCard } from "@/components/markets/MarketCard";
import { MarketFilters, type CategoryFilter, type SortOption } from "@/components/markets/MarketFilters";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { useMarkets } from "@/hooks/useMarkets";
import { isLiveMode } from "@/config/env";

export default function MarketsPage() {
  const { data, isLoading, error } = useMarkets();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("ALL");
  const [sortBy, setSortBy] = useState<SortOption>("volume");
  const live = isLiveMode();

  const markets = useMemo(() => data?.markets ?? [], [data?.markets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return markets
      .filter((m) => (category === "ALL" ? true : m.category === category))
      .filter((m) =>
        q
          ? m.question.toLowerCase().includes(q) ||
            m.event.homeTeam.name.toLowerCase().includes(q) ||
            m.event.awayTeam.name.toLowerCase().includes(q) ||
            m.event.league.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => {
        if (sortBy === "volume") return b.volumeXlm - a.volumeXlm;
        if (sortBy === "popular") return b.tradersCount - a.tradersCount;
        return new Date(a.closesAt).getTime() - new Date(b.closesAt).getTime();
      });
  }, [markets, category, search, sortBy]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Prediction Markets</h1>
          <p className="text-sm text-slate-400">
            Explore YES/NO sports and ecosystem markets denominated in native XLM.
          </p>
        </div>
        <Badge variant={live ? "yes" : "violet"}>
          {live ? "LIVE DATA" : "MOCK DATA"}
        </Badge>
      </div>

      <MarketFilters
        search={search}
        onSearchChange={setSearch}
        category={category}
        onCategoryChange={setCategory}
        sortBy={sortBy}
        onSortChange={setSortBy}
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
        </div>
      ) : error ? (
        <EmptyState
          title="Failed to load markets"
          description={error instanceof Error ? error.message : "Live API unavailable."}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No markets found"
          description="Adjust your filters or search terms to see available prediction markets."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((market) => (
            <MarketCard key={market.id} market={market} />
          ))}
        </div>
      )}
    </div>
  );
}
