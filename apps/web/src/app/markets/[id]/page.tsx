"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, ShieldCheck, Trophy, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ProbabilityBar } from "@/components/markets/ProbabilityBar";
import { MarketChart } from "@/components/markets/MarketChart";
import { BettingPanel } from "@/components/betting/BettingPanel";
import { useMarket } from "@/hooks/useMarket";

export default function MarketDetailPage() {
  const params = useParams<{ id: string }>();
  const marketId = params?.id ?? "";
  const { data, isLoading, error } = useMarket(marketId);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error || !data?.market) {
    return (
      <EmptyState
        title="Market not found"
        description={
          error instanceof Error
            ? error.message
            : "This market does not exist or could not be loaded."
        }
        action={
          <Link href="/markets" className="text-sm font-medium text-blue-400 hover:underline">
            ← Back to Markets
          </Link>
        }
      />
    );
  }

  const market = data.market;

  return (
    <div className="space-y-6">
      <Link
        href="/markets"
        className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Markets
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 Columns: Market Info + Chart */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <Badge variant="accent">{market.category}</Badge>
                <Badge variant="default">
                  {market.mechanism === "BINARY_AMM" ? "Binary AMM" : "Pari-Mutuel Pool"}
                </Badge>
                <Badge variant={market.status === "OPEN" ? "yes" : "default"}>
                  {market.status}
                </Badge>
                {market.price.source === "MOCK" && <Badge variant="violet">MOCK DATA</Badge>}
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Trophy className="h-3.5 w-3.5" />
                <span>{market.event.league}</span>
                <span>•</span>
                <span>
                  {market.event.homeTeam.name} vs {market.event.awayTeam.name}
                </span>
              </div>

              <h1 className="mt-2 text-2xl font-bold text-white">{market.question}</h1>
            </CardHeader>

            <CardContent className="space-y-5">
              <p className="text-sm leading-relaxed text-slate-400">{market.description}</p>

              <ProbabilityBar
                yesProbability={market.price.yesProbability}
                noProbability={market.price.noProbability}
              />

              <div className="grid grid-cols-2 gap-3 border-t border-slate-400/10 pt-4 text-xs sm:grid-cols-3">
                <div>
                  <div className="text-slate-400">Market Volume</div>
                  <div className="mt-0.5 text-sm font-semibold text-white">
                    {market.volumeXlm.toLocaleString()} XLM
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" /> Traders
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-white">
                    {market.tradersCount}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" /> Closes
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-white">
                    {new Date(market.closesAt).toLocaleDateString()}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Probability History</CardTitle>
            </CardHeader>
            <CardContent>
              <MarketChart data={market.priceHistory} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-blue-400" />
                Resolution Rules &amp; Source
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-slate-400">
              <p>
                <strong className="text-slate-200">Source:</strong> {market.resolutionSource}
              </p>
              <p>
                <strong className="text-slate-200">On-Chain Status:</strong>{" "}
                {market.onChain
                  ? `Contract ${market.onChain.contractId} (Market #${market.onChain.marketId})`
                  : "Pending Testnet Deployment (Mock Mode)"}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Betting Interface */}
        <div>
          <BettingPanel market={market} />
        </div>
      </div>
    </div>
  );
}
