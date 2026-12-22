"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ENV } from "@/config/env";
import { fetchNativeXlmBalance } from "@/services/stellar.service";
import {
  connectFreighterWallet,
  isFreighterDetected,
  isTargetNetwork,
} from "@/services/wallet.service";
import type { Wallet } from "@/types/market";

interface WalletContextValue extends Wallet {
  connect: () => Promise<void>;
  disconnect: () => void;
  refreshBalance: () => Promise<void>;
  clearError: () => void;
}

const INITIAL_WALLET: Wallet = {
  isInstalled: false,
  isConnected: false,
  isConnecting: false,
  publicKey: null,
  network: null,
  networkMismatch: false,
  balanceXlm: null,
  balanceLoading: false,
  error: null,
};

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [wallet, setWallet] = useState<Wallet>(INITIAL_WALLET);

  useEffect(() => {
    setWallet((prev) => ({ ...prev, isInstalled: isFreighterDetected() }));
  }, []);

  const refreshBalance = useCallback(async (targetKey?: string | null) => {
    const key = targetKey ?? wallet.publicKey;
    if (!key) return;
    setWallet((prev) => ({ ...prev, balanceLoading: true }));
    const balance = await fetchNativeXlmBalance(key);
    setWallet((prev) => ({
      ...prev,
      balanceXlm: balance,
      balanceLoading: false,
    }));
  }, [wallet.publicKey]);

  const connect = useCallback(async () => {
    setWallet((prev) => ({ ...prev, isConnecting: true, error: null }));
    try {
      const { publicKey, network } = await connectFreighterWallet();
      const mismatch = !isTargetNetwork(network);

      setWallet((prev) => ({
        ...prev,
        isInstalled: true,
        isConnected: true,
        isConnecting: false,
        publicKey,
        network,
        networkMismatch: mismatch,
        error: mismatch
          ? `Network mismatch: please switch Freighter to Stellar ${ENV.stellarNetwork.toUpperCase()}.`
          : null,
      }));

      await refreshBalance(publicKey);
    } catch (err) {
      const code = err instanceof Error ? err.message : "UNKNOWN_ERROR";
      let friendly = code;
      if (code === "FREIGHTER_NOT_INSTALLED") {
        friendly = "Freighter wallet extension was not detected. Install Freighter to connect.";
      } else if (code === "WALLET_REJECTED") {
        friendly = "Wallet connection request was rejected.";
      }
      setWallet((prev) => ({
        ...prev,
        isConnected: false,
        isConnecting: false,
        publicKey: null,
        error: friendly,
      }));
    }
  }, [refreshBalance]);

  const disconnect = useCallback(() => {
    setWallet({
      ...INITIAL_WALLET,
      isInstalled: isFreighterDetected(),
    });
  }, []);

  const clearError = useCallback(() => {
    setWallet((prev) => ({ ...prev, error: null }));
  }, []);

  return (
    <WalletContext.Provider
      value={{
        ...wallet,
        connect,
        disconnect,
        refreshBalance: () => refreshBalance(),
        clearError,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error("useWallet must be used inside WalletProvider");
  }
  return ctx;
}
