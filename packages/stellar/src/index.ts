import { Horizon, Networks, rpc } from "@stellar/stellar-sdk";

export interface StellarNetworkConfig {
  networkPassphrase: string;
  rpcUrl: string;
  horizonUrl: string;
}

export const STELLAR_TESTNET_CONFIG: StellarNetworkConfig = {
  networkPassphrase: Networks.TESTNET,
  rpcUrl: "https://soroban-testnet.stellar.org",
  horizonUrl: "https://horizon-testnet.stellar.org",
};

export function createSorobanServer(
  rpcUrl: string = STELLAR_TESTNET_CONFIG.rpcUrl,
): rpc.Server {
  return new rpc.Server(rpcUrl);
}

export function createHorizonServer(
  horizonUrl: string = STELLAR_TESTNET_CONFIG.horizonUrl,
): Horizon.Server {
  return new Horizon.Server(horizonUrl);
}
