import Link from "next/link";
import { Clock, Flame, Trophy, Users } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProbabilityBar } from "@/components/markets/ProbabilityBar";
import type { Market } from "@/types/market";

function formatClosingDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function MarketCard({ market }: { market: Market }) {
  const isMock = market.price.source === "MOCK";

  return (
    <Link href={`/markets/${market.id}`} className="group block">
      <Card className="h-full border-slate-400/15 bg-[#0c1222] transition-all duration-200 group-hover:border-blue-500/45 group-hover:bg-[#10182d]">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Badge variant="accent">{market.category}</Badge>
              <Badge variant="default">
                {market.mechanism === "BINARY_AMM" ? "AMM" : "Pooled"}
              </Badge>
              {isMock && <Badge variant="violet">MOCK</Badge>}
            </div>
            {market.isTrending && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-400">
                <Flame className="h-3.5 w-3.5" /> Trending
              </span>
            )}
          </div>

          <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-400">
            <Trophy className="h-3.5 w-3.5 text-slate-500" />
            <span>{market.event.league}</span>
            <span>•</span>
            <span>
              {market.event.homeTeam.name} vs {market.event.awayTeam.name}
            </span>
          </div>

          <h3 className="mt-1.5 text-base font-semibold leading-snug text-slate-100 group-hover:text-white">
            {market.question}
          </h3>
        </CardHeader>

        <CardContent className="space-y-4">
          <ProbabilityBar
            yesProbability={market.price.yesProbability}
            noProbability={market.price.noProbability}
          />

          <div className="flex items-center justify-between border-t border-slate-400/10 pt-3 text-xs text-slate-400">
            <span className="font-medium text-slate-300">
              {market.volumeXlm.toLocaleString()} XLM vol
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" /> {market.tradersCount}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> {formatClosingDate(market.closesAt)}
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
