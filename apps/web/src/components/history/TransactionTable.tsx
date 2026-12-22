import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getStellarExpertTxUrl, truncateAddress } from "@/services/stellar.service";
import type { Transaction } from "@/types/market";

export function TransactionTable({ transactions }: { transactions: Transaction[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-400/15 bg-[#0c1222]">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-400/15 bg-[#121b31]/60 text-xs uppercase text-slate-400">
          <tr>
            <th className="px-4 py-3">Type</th>
            <th className="px-4 py-3">Market</th>
            <th className="px-4 py-3">Amount</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Tx Hash</th>
            <th className="px-4 py-3">Time</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-400/10">
          {transactions.map((tx) => {
            const explorerUrl = getStellarExpertTxUrl(tx.hash);
            return (
              <tr key={tx.id} className="hover:bg-slate-800/30">
                <td className="px-4 py-3 font-medium text-slate-200">
                  <div className="flex items-center gap-1.5">
                    <span>{tx.type}</span>
                    {tx.isMock && <Badge variant="violet">MOCK</Badge>}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/markets/${tx.marketId}`}
                    className="text-slate-300 hover:text-blue-400"
                  >
                    {tx.marketQuestion}
                  </Link>
                </td>
                <td className="px-4 py-3 font-semibold text-white">{tx.amountXlm} XLM</td>
                <td className="px-4 py-3">
                  <Badge
                    variant={
                      tx.status === "SUCCESS"
                        ? "yes"
                        : tx.status === "FAILED"
                          ? "no"
                          : "accent"
                    }
                  >
                    {tx.status}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-xs text-slate-400">
                  {explorerUrl && tx.hash ? (
                    <a
                      href={explorerUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-blue-400 hover:underline"
                    >
                      {truncateAddress(tx.hash, 6, 4)}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span>Simulated</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-slate-400">
                  {new Date(tx.timestamp).toLocaleString()}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
