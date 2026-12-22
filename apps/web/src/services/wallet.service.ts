import { ENV } from "@/config/env";

export interface FreighterConnectionResult {
  publicKey: string;
  network: string;
}

declare global {
  interface Window {
    freighterApi?: unknown;
  }
}

let kitInitialized = false;

export function isFreighterDetected(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(window.freighterApi);
}

export function isTargetNetwork(network: string | null): boolean {
  if (!network) return false;
  const normalized = network.trim().toLowerCase();
  const target = ENV.stellarNetwork.trim().toLowerCase();
  if (target === "testnet") {
    return normalized.includes("testnet");
  }
  return normalized === target;
}

async function ensureKitInitialized() {
  const [{ StellarWalletsKit, Networks }, { FreighterModule, FREIGHTER_ID }] = await Promise.all([
    import("@creit.tech/stellar-wallets-kit"),
    import("@creit.tech/stellar-wallets-kit/modules/freighter"),
  ]);

  const network =
    ENV.stellarNetwork.toLowerCase() === "mainnet" ? Networks.PUBLIC : Networks.TESTNET;

  if (!kitInitialized) {
    StellarWalletsKit.init({
      network,
      modules: [new FreighterModule()],
    });
    kitInitialized = true;
  }
  StellarWalletsKit.setWallet(FREIGHTER_ID);
  return { StellarWalletsKit };
}

/**
 * Connects to Freighter via @creit.tech/stellar-wallets-kit v2.8.0.
 * Never requests or stores private keys or recovery phrases.
 */
export async function connectFreighterWallet(): Promise<FreighterConnectionResult> {
  if (typeof window === "undefined") {
    throw new Error("Wallet connection is only available in the browser.");
  }

  try {
    const { StellarWalletsKit } = await ensureKitInitialized();
    const { address } = await StellarWalletsKit.getAddress();
    if (!address) {
      throw new Error("Freighter did not return a public key.");
    }
    return {
      publicKey: address,
      network: ENV.stellarNetwork.toUpperCase(),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.toLowerCase().includes("not installed") || !isFreighterDetected()) {
      throw new Error("FREIGHTER_NOT_INSTALLED");
    }
    if (message.toLowerCase().includes("reject") || message.toLowerCase().includes("cancel")) {
      throw new Error("WALLET_REJECTED");
    }
    throw new Error(message || "Failed to connect Freighter wallet.");
  }
}

export async function signTransactionWithFreighter(xdr: string): Promise<string> {
  if (typeof window === "undefined") {
    throw new Error("Transaction signing is only available in the browser.");
  }

  const { StellarWalletsKit } = await ensureKitInitialized();
  const { signedTxXdr } = await StellarWalletsKit.signTransaction(xdr, {
    networkPassphrase: ENV.stellarNetworkPassphrase,
  });
  return signedTxXdr;
}
