import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Position } from "@/types/market";

export function PositionCard({ position }: { position: Position }) {
  const pnlPositive = position.unrealizedPnlXlm >= 0;

  return (
    <Card className="border-slate-400/15 bg-[#0c1222]">
      <CardContent className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge variant={position.outcome === "YES" ? "yes" : "no"}>
              {position.outcome}
            </Badge>
            <Badge variant="accent">{position.category}</Badge>
            {position.isMock && <Badge variant="violet">MOCK</Badge>}
          </div>
          <span
            className={`text-sm font-semibold ${
              pnlPositive ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {pnlPositive ? "+" : ""}
            {position.unrealizedPnlXlm.toFixed(2)} XLM
          </span>
        </div>

        <Link
          href={`/markets/${position.marketId}`}
          className="block text-sm font-semibold text-slate-100 hover:text-blue-400"
        >
          {position.marketQuestion}
        </Link>

        <div className="grid grid-cols-2 gap-3 border-t border-slate-400/10 pt-3 text-xs sm:grid-cols-4">
          <div>
            <div className="text-slate-400">Shares</div>
            <div className="font-semibold text-slate-200">{position.shares}</div>
          </div>
          <div>
            <div className="text-slate-400">Avg Entry</div>
            <div className="font-semibold text-slate-200">{position.avgEntryPriceXlm} XLM</div>
          </div>
          <div>
            <div className="text-slate-400">Current Value</div>
            <div className="font-semibold text-slate-200">{position.currentValueXlm} XLM</div>
          </div>
          <div>
            <div className="text-slate-400">Max Payout</div>
            <div className="font-semibold text-emerald-400">
              {position.potentialPayoutXlm} XLM
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
