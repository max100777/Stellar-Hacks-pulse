# PULSE Frontend (`apps/web`)

Next.js 16 App Router frontend for the **PULSE** decentralized sports prediction exchange on Stellar.

## Installation & Development

From the monorepo root:

```powershell
pnpm install
pnpm --filter @pulse/web dev
```

Open `http://localhost:3000`.

## Environment Variables

Copy `.env.example` to `apps/web/.env.local` and configure:

- `NEXT_PUBLIC_DATA_MODE` — `mock` (default) or `live`
- `NEXT_PUBLIC_STELLAR_NETWORK` — `testnet`
- `NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE` — `"Test SDF Network ; September 2015"`
- `NEXT_PUBLIC_STELLAR_HORIZON_URL` — `https://horizon-testnet.stellar.org`
- `NEXT_PUBLIC_SOROBAN_RPC_URL` — `https://soroban-testnet.stellar.org`
- `NEXT_PUBLIC_CONTRACT_ID` — Deployed `pulse_market` Soroban contract ID (`C...`)
- `NEXT_PUBLIC_API_URL` — Backend REST base URL (e.g. `http://localhost:4000/api/v1`)

## Folder Structure (`apps/web/src/`)

- `app/` — App Router pages (`/`, `/dashboard`, `/markets`, `/markets/[id]`, `/portfolio`, `/history`)
- `components/` — Modular UI (`layout/`, `markets/`, `betting/`, `wallet/`, `portfolio/`, `history/`, `ui/`)
- `config/` — Environment configuration (`env.ts`)
- `context/` — `WalletProvider` (Freighter) & TanStack `QueryClientProvider`
- `data/` — Isolated development mock data (`mock-markets.ts`)
- `hooks/` — `useMarkets`, `useMarket`, `usePortfolio`, `useTransactions`
- `services/` — `api.ts`, `market.service.ts`, `portfolio.service.ts`, `transaction.service.ts`, `wallet.service.ts`, `stellar.service.ts`
- `types/` — Shared frontend & `@pulse/shared` types

## Mock Mode vs. Live Mode

- **Mock Mode (`NEXT_PUBLIC_DATA_MODE=mock`):** Uses isolated sample markets, quotes, positions, and transactions in `src/data/mock-markets.ts`. Every mock card/quote/position is clearly labeled `MOCK`. No real blockchain transactions are submitted.
- **Live Mode (`NEXT_PUBLIC_DATA_MODE=live`):** Fetches from `NEXT_PUBLIC_API_URL`, queries Horizon for real XLM balances, and requires Freighter signing. Never silently falls back to mock data if the API or contract is unavailable.

## Freighter & Stellar Testnet Setup

1. Install the [Freighter browser extension](https://www.freighter.app/).
2. Switch Freighter's active network to **Testnet**.
3. Fund your Testnet account via [Stellar Friendbot](https://developers.stellar.org/docs/tools/testnet-faucet).

## Missing Integration Info Needed Later

- **From Blockchain:** Deployed `NEXT_PUBLIC_CONTRACT_ID` on Stellar Testnet and XDR transaction builder wiring in `market.service.ts`.
- **From Backend:** Live quote (`POST /markets/:id/quote`), portfolio (`GET /users/:wallet/profile`), and transaction history (`GET /users/:wallet/history`) endpoints.
