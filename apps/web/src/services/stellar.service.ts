import { Horizon, StrKey } from "@stellar/stellar-sdk";
import { ENV } from "@/config/env";

export function isValidStellarPublicKey(address: string): boolean {
  return StrKey.isValidEd25519PublicKey(address);
}

export function truncateAddress(address: string, start = 6, end = 4): string {
  if (address.length <= start + end + 3) return address;
  return `${address.slice(0, start)}...${address.slice(-end)}`;
}

export function getStellarExpertTxUrl(hash: string | null): string | null {
  if (!hash || !/^[a-fA-F0-9]{64}$/.test(hash)) {
    return null;
  }
  const net = ENV.stellarNetwork.toLowerCase() === "mainnet" ? "public" : "testnet";
  return `https://stellar.expert/explorer/${net}/tx/${hash}`;
}

export async function fetchNativeXlmBalance(publicKey: string): Promise<number | null> {
  if (!ENV.horizonUrl || !isValidStellarPublicKey(publicKey)) {
    return null;
  }

  try {
    const server = new Horizon.Server(ENV.horizonUrl);
    const account = await server.loadAccount(publicKey);
    const nativeBalance = account.balances.find((b) => b.asset_type === "native");
    if (!nativeBalance) return 0;
    const parsed = Number.parseFloat(nativeBalance.balance);
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    // Unfunded Testnet account or Horizon unreachable
    return null;
  }
}
