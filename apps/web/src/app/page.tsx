import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck, Layers, Cpu, Database } from "lucide-react";

export default function HomePage() {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-400/15 bg-[#0c1222] p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <Badge variant="accent">Phase 1: Foundation</Badge>
          <Badge variant="yes">Stellar Testnet</Badge>
          <Badge variant="violet">Soroban Smart Contracts</Badge>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          PULSE Sports Prediction Exchange
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
          Predict. Compete. Earn your reputation. Monorepo foundation initialized for pooled
          pari-mutuel markets, collateralized binary AMM shares, and Brier Score forecasting
          reputation on Stellar.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-blue-400" />
              Soroban Contract
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-400">
            <code className="text-slate-200">contracts/pulse_market</code> scaffolded for
            Soroban SDK 30.1.0 &amp; <code className="text-slate-200">wasm32v1-none</code>.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-violet-400" />
              Dual Mechanisms
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-400">
            Isolated Pari-Mutuel Pool (Phase 2) and Binary Constant-Product AMM (Phase 4).
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-emerald-400" />
              API &amp; Indexing
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-400">
            Fastify <code className="text-slate-200">/api/v1</code> service and Supabase
            PostgreSQL indexing layer ready for Phase 5.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-blue-400" />
              On-Chain Truth
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-400">
            No simulated balances or fake transactions. All financial state lives on Stellar.
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
