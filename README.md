# PULSE

**Predict. Compete. Earn your reputation.**

PULSE is a decentralized sports prediction exchange built on the **Stellar** blockchain using **Soroban** smart contracts.

## Monorepo Structure
- `apps/web` — Next.js 16 sports trading terminal UI
- `apps/api` — Fastify 5 backend API (`/api/v1`)
- `packages/shared` — Shared domain types, Brier Score math, and `SportsDataProvider` interface
- `packages/stellar` — Stellar Testnet RPC/Horizon helpers (`@stellar/stellar-sdk`)
- `packages/database` — Supabase PostgreSQL client
- `contracts/pulse_market` — Soroban Rust smart contract (`soroban-sdk 30.1.0`, `wasm32v1-none`)
- `docs/` — Architecture, contracts, API, demo, and developer checklist

## Quick Commands

```powershell
# Install workspace dependencies
pnpm install

# Typecheck & run TypeScript tests
pnpm typecheck
pnpm test

# Load demo fixtures and draft markets. First run the files in supabase/migrations
# in the Supabase SQL editor, and fill in the Supabase values in apps/api/.env
pnpm db:seed

# Run the API on http://localhost:4000
pnpm dev:api

# Build Next.js & Fastify apps
pnpm build

# Build & test Soroban contract
pnpm contract:test
pnpm contract:build
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/CHECKLIST.md](docs/CHECKLIST.md) for details.
