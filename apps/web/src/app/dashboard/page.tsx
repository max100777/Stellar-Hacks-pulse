"use client";

import React, { useMemo, useState } from "react";
import { Activity, Flame, Layers, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MarketCard } from "@/components/markets/MarketCard";
import { MarketFilters, type CategoryFilter, type SortOption } from "@/components/markets/MarketFilters";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { useMarkets } from "@/hooks/useMarkets";
import { isLiveMode } from "@/config/env";

export default function DashboardPage() {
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
            m.event.awayTeam.name.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => {
        if (sortBy === "volume") return b.volumeXlm - a.volumeXlm;
        if (sortBy === "popular") return b.tradersCount - a.tradersCount;
        return new Date(a.closesAt).getTime() - new Date(b.closesAt).getTime();
      });
  }, [markets, category, search, sortBy]);

  const trending = useMemo(() => markets.filter((m) => m.isTrending), [markets]);
  const totalVolume = markets.reduce((sum, m) => sum + m.volumeXlm, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Market Dashboard</h1>
          <p className="text-sm text-slate-400">
            Overview of active sports prediction markets and live order activity.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-400/20 bg-[#0c1222] px-3 py-1 text-xs text-slate-300">
            <span
              className={`h-2 w-2 rounded-full ${live ? "bg-emerald-400 animate-pulse" : "bg-violet-400"}`}
            />
            {live ? "Live API Polling" : "Mock Mode Active"}
          </span>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-xs text-slate-400">
              <Layers className="h-4 w-4 text-blue-400" /> Total Markets
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold text-white">{markets.length}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-xs text-slate-400">
              <Flame className="h-4 w-4 text-amber-400" /> Trending
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold text-white">{trending.length}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-xs text-slate-400">
              <TrendingUp className="h-4 w-4 text-emerald-400" /> Total Volume
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold text-emerald-400">
            {totalVolume.toLocaleString()} XLM
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-xs text-slate-400">
              <Activity className="h-4 w-4 text-violet-400" /> Data Source
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant={live ? "yes" : "violet"}>{live ? "LIVE API" : "MOCK DEMO"}</Badge>
          </CardContent>
        </Card>
      </div>

      {/* Trending */}
      {trending.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-white">Trending Markets</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {trending.slice(0, 3).map((m) => (
              <MarketCard key={m.id} market={m} />
            ))}
          </div>
        </section>
      )}

      {/* Filterable Markets */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-white">Browse &amp; Filter</h2>
        <MarketFilters
          search={search}
          onSearchChange={setSearch}
          category={category}
          onCategoryChange={setCategory}
          sortBy={sortBy}
          onSortChange={setSortBy}
        />

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-56" />
            <Skeleton className="h-56" />
            <Skeleton className="h-56" />
          </div>
        ) : error ? (
          <EmptyState
            title="Unable to load markets"
            description={error instanceof Error ? error.message : "API request failed."}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No matching markets"
            description="Try clearing your search query or switching sport categories."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((m) => (
              <MarketCard key={m.id} market={m} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
