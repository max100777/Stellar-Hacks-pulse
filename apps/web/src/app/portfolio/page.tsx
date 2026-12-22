"use client";

import { Wallet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PositionCard } from "@/components/portfolio/PositionCard";
import { PortfolioChart } from "@/components/portfolio/PortfolioChart";
import { useWallet } from "@/context/wallet-context";
import { usePortfolio } from "@/hooks/usePortfolio";
import { MOCK_PORTFOLIO_HISTORY } from "@/data/mock-markets";
import { isLiveMode } from "@/config/env";

export default function PortfolioPage() {
  const wallet = useWallet();
  const { data, isLoading, error } = usePortfolio(wallet.publicKey);
  const live = isLiveMode();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Portfolio</h1>
          <p className="text-sm text-slate-400">
            Track active YES/NO positions, cost basis, and unrealized performance.
          </p>
        </div>
        <Badge variant={live ? "yes" : "violet"}>
          {live ? "LIVE HOLDINGS" : "MOCK PORTFOLIO (NOT WALLET HOLDINGS)"}
        </Badge>
      </div>

      {!live && (
        <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-3 text-xs text-violet-200">
          <strong>Development Mode:</strong> Below are simulated sample positions for UI testing.
          They do not represent actual balances in your Freighter wallet.
        </div>
      )}

      {live && !wallet.isConnected ? (
        <EmptyState
          title="Connect your Freighter wallet"
          description="Connect a Stellar Testnet wallet to view your on-chain prediction positions."
          action={
            <div className="inline-flex items-center gap-2 text-xs text-slate-400">
              <Wallet className="h-4 w-4 text-blue-400" /> Use the Connect Wallet button in the top
              bar.
            </div>
          }
        />
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : error ? (
        <EmptyState
          title="Unable to load portfolio"
          description={error instanceof Error ? error.message : "Failed to fetch portfolio."}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-slate-400">Total Position Value</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold text-white">
                {data?.totalValueXlm.toFixed(2)} XLM
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-slate-400">Unrealized P&amp;L</CardTitle>
              </CardHeader>
              <CardContent
                className={`text-2xl font-bold ${
                  (data?.unrealizedPnlXlm ?? 0) >= 0 ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {(data?.unrealizedPnlXlm ?? 0) >= 0 ? "+" : ""}
                {data?.unrealizedPnlXlm.toFixed(2)} XLM
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs text-slate-400">Active Positions</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold text-blue-400">
                {data?.activeCount ?? 0}
              </CardContent>
            </Card>
          </div>

          {!live && (
            <Card>
              <CardHeader>
                <CardTitle>Simulated Value History (Mock)</CardTitle>
              </CardHeader>
              <CardContent>
                <PortfolioChart data={MOCK_PORTFOLIO_HISTORY} />
              </CardContent>
            </Card>
          )}

          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-white">Positions</h2>
            {!data || data.positions.length === 0 ? (
              <EmptyState
                title="No positions yet"
                description="Explore open markets to place your first YES/NO prediction."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {data.positions.map((pos) => (
                  <PositionCard key={pos.id} position={pos} />
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
