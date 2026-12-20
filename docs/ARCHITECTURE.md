# PULSE Architecture

**Tagline:** Predict. Compete. Earn your reputation.

## 1. System Overview

PULSE is a decentralized sports prediction exchange built on Stellar Testnet and Soroban smart contracts.

```
[ Next.js Terminal (apps/web) ]
       |                \
       | (Freighter/RPC) \ (REST /api/v1)
       v                  v
[ Soroban Contract ]   [ Fastify API (apps/api) ]
(contracts/pulse_market)       |
       ^                       v
       +---(Tx Indexing)---[ Supabase PostgreSQL ]
```

### Source of Truth Boundaries
- **Soroban (`pulse_market`):** Authoritative for token collateral, YES/NO pool stakes, AMM reserves/shares, market lifecycle state, resolution outcomes, and payouts/refunds.
- **Supabase PostgreSQL:** Indexing, search, sports fixtures, user profiles, Brier Score history, XP, achievements, and leaderboards. Never treated as financial truth.
- **Backend API (`apps/api`):** Validates requests with Zod, verifies Stellar transaction hashes against Horizon/Soroban RPC before marking transactions confirmed, and abstracts sports data behind `SportsDataProvider`.

## 2. Monorepo Layout
- `apps/web` — Next.js 16 + React 19 + Tailwind CSS v4 terminal UI
- `apps/api` — Fastify 5 REST API (`/api/v1`)
- `packages/shared` — Domain types, `SportsDataProvider` interface, Brier Score math
- `packages/stellar` — Stellar Testnet RPC/Horizon client helpers
- `packages/database` — Supabase client factory
- `contracts/pulse_market` — Soroban smart contract (`soroban-sdk 30.1.0`)
- `supabase/` — PostgreSQL migrations and seed data
- `tests/` — Integration and Playwright E2E suites

## 3. Security & Accounting Principles
1. Integer-only fixed-point arithmetic in smart contracts; no floating-point financial math.
2. Strict isolation between Pari-Mutuel Pool collateral and Binary AMM reserves.
3. No automatic settlement solely from an external sports API; 2-of-3 resolver authorization + challenge period.
4. No private keys or `SUPABASE_SERVICE_ROLE_KEY` exposed to client bundles.
