"use client";

import React from "react";
import { AlertTriangle, Check, Copy, ExternalLink, LogOut, RefreshCw, Wallet } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useWallet } from "@/context/wallet-context";
import { useToast } from "@/components/ui/toast";
import { truncateAddress } from "@/services/stellar.service";
import { ENV } from "@/config/env";

export function WalletModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const wallet = useWallet();
  const { pushToast } = useToast();
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    if (!wallet.publicKey) return;
    await navigator.clipboard.writeText(wallet.publicKey);
    setCopied(true);
    pushToast({ title: "Address copied", variant: "info" });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal open={open} onClose={onClose} title="Stellar Wallet (Freighter)">
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-xl border border-slate-400/15 bg-[#121b31] px-4 py-3 text-sm">
          <span className="text-slate-400">Target Network</span>
          <Badge variant="violet">{ENV.stellarNetwork.toUpperCase()}</Badge>
        </div>

        {wallet.error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{wallet.error}</span>
          </div>
        )}

        {!wallet.isConnected ? (
          <div className="space-y-3">
            {!wallet.isInstalled && (
              <div className="rounded-xl border border-blue-500/25 bg-blue-500/10 p-3.5 text-xs text-slate-300">
                <p className="font-medium text-blue-300">Freighter extension not detected</p>
                <p className="mt-1 text-slate-400">
                  Install the official Freighter browser extension to connect your Stellar Testnet
                  account.
                </p>
                <a
                  href="https://www.freighter.app/"
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 font-medium text-blue-400 hover:underline"
                >
                  Install Freighter <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}

            <Button
              variant="primary"
              className="w-full"
              onClick={wallet.connect}
              disabled={wallet.isConnecting}
            >
              <Wallet className="h-4 w-4" />
              {wallet.isConnecting ? "Requesting Freighter..." : "Connect Freighter Wallet"}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-400/15 bg-[#121b31] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Connected Public Key</span>
                <Badge variant={wallet.networkMismatch ? "no" : "yes"}>
                  {wallet.network ?? "UNKNOWN"}
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-2">
                <code className="text-sm font-mono text-slate-100">
                  {wallet.publicKey ? truncateAddress(wallet.publicKey, 8, 6) : ""}
                </code>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-400/20 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>

              <div className="flex items-center justify-between border-t border-slate-400/15 pt-2.5 text-sm">
                <span className="text-slate-400">Native XLM Balance</span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">
                    {wallet.balanceLoading
                      ? "Loading..."
                      : wallet.balanceXlm !== null
                        ? `${wallet.balanceXlm.toLocaleString(undefined, { maximumFractionDigits: 2 })} XLM`
                        : ENV.horizonUrl
                          ? "Unfunded / Unavailable"
                          : "Horizon URL not set"}
                  </span>
                  <button
                    type="button"
                    onClick={() => wallet.refreshBalance()}
                    aria-label="Refresh balance"
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <Button
              variant="secondary"
              className="w-full"
              onClick={() => {
                wallet.disconnect();
                onClose();
              }}
            >
              <LogOut className="h-4 w-4" />
              Disconnect
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
