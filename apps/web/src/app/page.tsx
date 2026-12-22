"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, BarChart3, ShieldCheck, Trophy, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MarketCard } from "@/components/markets/MarketCard";
import { WalletModal } from "@/components/wallet/WalletModal";
import { useMarkets } from "@/hooks/useMarkets";
import { useWallet } from "@/context/wallet-context";
import { isLiveMode } from "@/config/env";
import React, { useState } from "react";

export default function LandingPage() {
  const { data } = useMarkets();
  const wallet = useWallet();
  const [walletOpen, setWalletOpen] = useState(false);
  const live = isLiveMode();

  const markets = data?.markets ?? [];
  const featured = markets.slice(0, 3);
  const totalVolume = markets.reduce((sum, m) => sum + m.volumeXlm, 0);

  return (
    <div className="space-y-14">
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="rounded-2xl border border-slate-400/15 bg-[#0c1222] p-7 sm:p-10"
      >
        <div className="flex flex-wrap items-center gap-2.5 mb-4">
          <Badge variant={live ? "yes" : "violet"}>
            {live ? "Stellar Testnet Live" : "Development Mock Mode"}
          </Badge>
          <Badge variant="accent">Soroban Smart Contracts</Badge>
          <Badge variant="default">Native XLM</Badge>
        </div>

        <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-white sm:text-5xl">
          Predict Sports Outcomes. Trade Probability. Earn Your Reputation.
        </h1>

        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
          PULSE is a decentralized sports prediction exchange built on Stellar and Soroban.
          Stake native XLM in pari-mutuel pools or trade YES/NO outcome shares with transparent,
          on-chain settlement.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/markets">
            <Button variant="primary">
              <span>Explore Markets</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Button variant="secondary" onClick={() => setWalletOpen(true)}>
            <Wallet className="h-4 w-4 text-blue-400" />
            <span>{wallet.isConnected ? "Wallet Connected" : "Connect Freighter"}</span>
          </Button>
        </div>
      </motion.section>

      {/* Platform Stats */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
            Platform Snapshot
          </h2>
          {!live && <Badge variant="violet">Demo / Mock Data</Badge>}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="text-xs font-medium text-slate-400">Active Markets</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold text-white">{markets.length}</CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="text-xs font-medium text-slate-400">
                {live ? "On-Chain Volume" : "Simulated Volume (Mock)"}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold text-emerald-400">
              {totalVolume.toLocaleString()} XLM
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="text-xs font-medium text-slate-400">Settlement Asset</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold text-blue-400">Native XLM</CardContent>
          </Card>
        </div>
      </section>

      {/* Featured Markets */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Featured Markets</h2>
          <Link href="/markets" className="text-sm font-medium text-blue-400 hover:underline">
            View all markets →
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {featured.map((market) => (
            <MarketCard key={market.id} market={market} />
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-white">How PULSE Works</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="h-4 w-4 text-blue-400" />
                1. Pick an Event &amp; Side
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-400">
              Compare YES/NO market probabilities across Football, Cricket, Basketball, and more.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                2. Sign via Freighter
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-400">
              Authorize XLM transfers directly from your Stellar wallet. Contract collateral stays
              escrowed on Soroban.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Trophy className="h-4 w-4 text-violet-400" />
                3. Claim &amp; Build Reputation
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-400">
              Redeem winning positions for XLM after match resolution and improve your Brier Score.
            </CardContent>
          </Card>
        </div>
      </section>

      <WalletModal open={walletOpen} onClose={() => setWalletOpen(false)} />
    </div>
  );
}
