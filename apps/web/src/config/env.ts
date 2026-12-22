export type AppDataMode = "mock" | "live";

const rawMode = process.env.NEXT_PUBLIC_DATA_MODE?.toLowerCase();

export const ENV = {
  dataMode: (rawMode === "live" ? "live" : "mock") as AppDataMode,
  stellarNetwork: process.env.NEXT_PUBLIC_STELLAR_NETWORK ?? "testnet",
  stellarNetworkPassphrase:
    process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE ?? "Test SDF Network ; September 2015",
  horizonUrl: process.env.NEXT_PUBLIC_STELLAR_HORIZON_URL ?? process.env.NEXT_PUBLIC_HORIZON_URL ?? "",
  sorobanRpcUrl:
    process.env.NEXT_PUBLIC_SOROBAN_RPC_URL ?? process.env.NEXT_PUBLIC_STELLAR_RPC_URL ?? "",
  contractId:
    process.env.NEXT_PUBLIC_CONTRACT_ID ?? process.env.NEXT_PUBLIC_PULSE_CONTRACT_ID ?? "",
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "",
  wsUrl: process.env.NEXT_PUBLIC_WS_URL ?? "",
} as const;

export function isLiveMode(): boolean {
  return ENV.dataMode === "live";
}
