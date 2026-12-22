"use client";

import React, { useState } from "react";
import { Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WalletModal } from "@/components/wallet/WalletModal";
import { useWallet } from "@/context/wallet-context";
import { truncateAddress } from "@/services/stellar.service";

export function WalletConnect() {
  const [open, setOpen] = useState(false);
  const wallet = useWallet();

  return (
    <>
      <Button
        variant={wallet.isConnected ? "secondary" : "primary"}
        onClick={() => setOpen(true)}
        className="text-xs sm:text-sm"
      >
        <Wallet className="h-4 w-4" />
        {wallet.isConnected && wallet.publicKey ? (
          <span className="flex items-center gap-2">
            <span>{truncateAddress(wallet.publicKey)}</span>
            {wallet.balanceXlm !== null && (
              <span className="hidden sm:inline text-slate-400">
                ({wallet.balanceXlm.toFixed(1)} XLM)
              </span>
            )}
          </span>
        ) : (
          <span>Connect Wallet</span>
        )}
      </Button>

      <WalletModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
