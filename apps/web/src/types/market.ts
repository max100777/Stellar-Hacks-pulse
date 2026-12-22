import type {
  ItemResponse,
  ListResponse,
  Market as SharedMarket,
  MarketMechanism,
  MarketStatus,
  Outcome,
  Sport,
  SportEvent,
} from "@pulse/shared";

export type {
  ItemResponse,
  ListResponse,
  MarketMechanism,
  MarketStatus,
  Outcome,
  Sport,
  SportEvent,
};

export type MarketOutcome = "YES" | "NO";

export interface MarketPrice {
  yesProbability: number; // 0..100 percentage
  noProbability: number; // 0..100 percentage
  yesPriceXlm: number; // 0..1 XLM
  noPriceXlm: number; // 0..1 XLM
  source: "MOCK" | "ON_CHAIN";
}

export interface PricePoint {
  time: string;
  yes: number;
  no: number;
}

export interface Market extends SharedMarket {
  description: string;
  category: "Football" | "Cricket" | "Basketball" | "General";
  volumeXlm: number;
  liquidityXlm: number;
  tradersCount: number;
  resolutionSource: string;
  isTrending?: boolean;
  price: MarketPrice;
  priceHistory: PricePoint[];
}

export interface Position {
  id: string;
  marketId: string;
  marketQuestion: string;
  category: Market["category"];
  outcome: MarketOutcome;
  shares: number;
  avgEntryPriceXlm: number;
  currentPriceXlm: number;
  costBasisXlm: number;
  currentValueXlm: number;
  potentialPayoutXlm: number;
  unrealizedPnlXlm: number;
  status: "ACTIVE" | "SETTLED" | "CANCELLED";
  isMock: boolean;
}

export type TransactionType = "BUY_YES" | "BUY_NO" | "STAKE" | "CLAIM" | "REFUND";
export type TransactionStatus = "PENDING" | "SUCCESS" | "FAILED";

export interface Transaction {
  id: string;
  type: TransactionType;
  marketId: string;
  marketQuestion: string;
  amountXlm: number;
  timestamp: string;
  hash: string | null;
  status: TransactionStatus;
  isMock: boolean;
}

export interface Wallet {
  isInstalled: boolean;
  isConnected: boolean;
  isConnecting: boolean;
  publicKey: string | null;
  network: string | null;
  networkMismatch: boolean;
  balanceXlm: number | null;
  balanceLoading: boolean;
  error: string | null;
}

export interface UserPortfolio {
  walletAddress: string | null;
  totalValueXlm: number;
  totalCostBasisXlm: number;
  unrealizedPnlXlm: number;
  activeCount: number;
  positions: Position[];
  isMock: boolean;
}

export interface BetQuote {
  outcome: MarketOutcome;
  amountXlm: number;
  sharePriceXlm: number;
  estimatedShares: number;
  estimatedPayoutXlm: number;
  estimatedFeeXlm: number;
  isMockQuote: boolean;
}
