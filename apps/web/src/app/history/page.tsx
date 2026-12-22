"use client";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { TransactionTable } from "@/components/history/TransactionTable";
import { useWallet } from "@/context/wallet-context";
import { useTransactions } from "@/hooks/useTransactions";
import { isLiveMode } from "@/config/env";

export default function HistoryPage() {
  const wallet = useWallet();
  const { data, isLoading, error } = useTransactions(wallet.publicKey);
  const live = isLiveMode();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Transaction History</h1>
          <p className="text-sm text-slate-400">
            Review stakes, share purchases, payouts, and Stellar Testnet transaction hashes.
          </p>
        </div>
        <Badge variant={live ? "yes" : "violet"}>
          {live ? "ON-CHAIN INDEXED" : "MOCK HISTORY"}
        </Badge>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : error ? (
        <EmptyState
          title="Unable to load transaction history"
          description={error instanceof Error ? error.message : "Failed to fetch transactions."}
        />
      ) : !data || data.transactions.length === 0 ? (
        <EmptyState
          title="No transactions found"
          description={
            live && !wallet.isConnected
              ? "Connect your Freighter wallet to inspect your transaction history."
              : "Your prediction transactions will appear here."
          }
        />
      ) : (
        <TransactionTable transactions={data.transactions} />
      )}
    </div>
  );
}
