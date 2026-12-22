"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useWallet } from "@/context/wallet-context";
import { useToast } from "@/components/ui/toast";
import { isLiveMode } from "@/config/env";
import { quoteBet, submitBet } from "@/services/market.service";
import type { BetQuote, Market, MarketOutcome } from "@/types/market";

export function BettingPanel({ market }: { market: Market }) {
  const wallet = useWallet();
  const { pushToast } = useToast();
  const live = isLiveMode();

  const [outcome, setOutcome] = useState<MarketOutcome>("YES");
  const [amountInput, setAmountInput] = useState<string>("10");
  const [quote, setQuote] = useState<BetQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [txStatus, setTxStatus] = useState<"IDLE" | "PENDING" | "SUCCESS" | "FAILED">("IDLE");
  const [txMessage, setTxMessage] = useState<string | null>(null);

  const parsedAmount = Number.parseFloat(amountInput);
  const isValidAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const insufficientBalance =
    wallet.isConnected &&
    wallet.balanceXlm !== null &&
    isValidAmount &&
    parsedAmount > wallet.balanceXlm;

  useEffect(() => {
    let cancelled = false;
    if (!isValidAmount) {
      setQuote(null);
      setQuoteError("Enter an XLM amount greater than 0.");
      return;
    }

    quoteBet(market, outcome, parsedAmount)
      .then((q) => {
        if (!cancelled) {
          setQuote(q);
          setQuoteError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setQuote(null);
          setQuoteError(err instanceof Error ? err.message : "Failed to compute quote.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [market, outcome, parsedAmount, isValidAmount]);

  const handleConfirm = async () => {
    if (txStatus === "PENDING") return; // Double-submit guard
    setTxStatus("PENDING");
    setTxMessage(null);
    try {
      const res = await submitBet({
        market,
        outcome,
        amountXlm: parsedAmount,
        walletAddress: wallet.publicKey,
      });
      setTxStatus("SUCCESS");
      setTxMessage(res.message);
      pushToast({
        title: res.simulated ? "Simulated Order Complete" : "Transaction Submitted",
        description: res.message,
        variant: "success",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Transaction failed.";
      setTxStatus("FAILED");
      setTxMessage(msg);
      pushToast({ title: "Order Failed", description: msg, variant: "error" });
    }
  };

  return (
    <Card className="border-slate-400/20 bg-[#0c1222]">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Trade Outcome</CardTitle>
          <Badge variant={live ? "yes" : "violet"}>
            {live ? "LIVE TESTNET" : "MOCK QUOTE"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Outcome Selector */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setOutcome("YES")}
            className={`rounded-xl border p-3 text-left transition-all ${
              outcome === "YES"
                ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                : "border-slate-400/15 bg-[#121b31] text-slate-300 hover:border-slate-400/30"
            }`}
          >
            <div className="text-xs text-slate-400">YES</div>
            <div className="mt-0.5 text-lg font-bold">{market.price.yesProbability}%</div>
          </button>

          <button
            type="button"
            onClick={() => setOutcome("NO")}
            className={`rounded-xl border p-3 text-left transition-all ${
              outcome === "NO"
                ? "border-red-500/60 bg-red-500/15 text-red-300"
                : "border-slate-400/15 bg-[#121b31] text-slate-300 hover:border-slate-400/30"
            }`}
          >
            <div className="text-xs text-slate-400">NO</div>
            <div className="mt-0.5 text-lg font-bold">{market.price.noProbability}%</div>
          </button>
        </div>

        {/* Amount Input */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <label htmlFor="xlm-amount">Amount (XLM)</label>
            {wallet.isConnected && wallet.balanceXlm !== null && (
              <span>Balance: {wallet.balanceXlm.toFixed(2)} XLM</span>
            )}
          </div>
          <input
            id="xlm-amount"
            type="number"
            min="0.1"
            step="0.1"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            className="w-full rounded-lg border border-slate-400/20 bg-[#121b31] px-3 py-2.5 text-sm font-medium text-white focus:border-blue-500 focus:outline-none"
          />
          {insufficientBalance && (
            <p className="text-xs text-red-400">Insufficient wallet XLM balance.</p>
          )}
        </div>

        {/* Quote Summary */}
        {quoteError && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
            {quoteError}
          </div>
        )}

        {quote && (
          <div className="space-y-2 rounded-xl border border-slate-400/15 bg-[#121b31] p-3.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Share Price</span>
              <span className="font-medium text-slate-200">{quote.sharePriceXlm} XLM</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Estimated Shares</span>
              <span className="font-medium text-slate-200">{quote.estimatedShares}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Estimated Fee (2%)</span>
              <span className="font-medium text-slate-200">{quote.estimatedFeeXlm} XLM</span>
            </div>
            <div className="flex justify-between border-t border-slate-400/15 pt-2">
              <span className="text-slate-300 font-medium">Estimated Potential Payout</span>
              <span className="font-semibold text-emerald-400">
                {quote.estimatedPayoutXlm} XLM
              </span>
            </div>
          </div>
        )}

        <Button
          variant={outcome === "YES" ? "yes" : "no"}
          className="w-full"
          disabled={!isValidAmount || insufficientBalance || !quote || (live && !wallet.isConnected)}
          onClick={() => {
            setTxStatus("IDLE");
            setTxMessage(null);
            setConfirmOpen(true);
          }}
        >
          {live && !wallet.isConnected
            ? "Connect Freighter to Trade"
            : `Review ${outcome} Order`}
        </Button>

        {!live && (
          <p className="text-center text-[11px] text-slate-500">
            Mock Mode: simulated quote only — no real Stellar transaction is submitted.
          </p>
        )}
      </CardContent>

      {/* Confirmation Modal */}
      <Modal
        open={confirmOpen}
        onClose={() => txStatus !== "PENDING" && setConfirmOpen(false)}
        title="Confirm Prediction Order"
      >
        <div className="space-y-4 text-sm">
          <div className="rounded-xl border border-slate-400/15 bg-[#121b31] p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Market</span>
              <span className="max-w-[220px] truncate font-medium text-slate-200">
                {market.question}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Selected Outcome</span>
              <Badge variant={outcome === "YES" ? "yes" : "no"}>{outcome}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Amount</span>
              <span className="font-semibold text-white">{parsedAmount} XLM</span>
            </div>
            {quote && (
              <div className="flex justify-between">
                <span className="text-slate-400">Est. Payout</span>
                <span className="font-semibold text-emerald-400">
                  {quote.estimatedPayoutXlm} XLM
                </span>
              </div>
            )}
          </div>

          {txStatus === "PENDING" && (
            <div className="flex items-center gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 p-3 text-xs text-blue-300">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Processing order...</span>
            </div>
          )}

          {txStatus === "SUCCESS" && txMessage && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{txMessage}</span>
            </div>
          )}

          {txStatus === "FAILED" && txMessage && (
            <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{txMessage}</span>
            </div>
          )}

          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="flex-1"
              disabled={txStatus === "PENDING"}
              onClick={() => setConfirmOpen(false)}
            >
              Close
            </Button>
            {txStatus !== "SUCCESS" && (
              <Button
                variant="primary"
                className="flex-1"
                disabled={txStatus === "PENDING"}
                onClick={handleConfirm}
              >
                {live ? "Sign in Freighter" : "Simulate Order"}
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </Card>
  );
}
