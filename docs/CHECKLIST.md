# PULSE — Two-Developer Task Checklist

## Developer A — Blockchain, Contracts & Wallet Integration
- [x] **Phase 1:** Scaffold `contracts/pulse_market` (`soroban-sdk 30.1.0`) & `packages/stellar`
- [ ] **Phase 2:** Implement `create_market`, `place_bet`, `close_market`, `propose_resolution`, `finalize_resolution`, `claim_pool_payout`, `cancel_market`, `refund_position`
- [ ] **Phase 2:** Write Rust unit tests for all pool transitions, overflow, auth, and duplicate claims
- [ ] **Phase 2:** Deploy `pulse_market` to Stellar Testnet and record `NEXT_PUBLIC_PULSE_CONTRACT_ID`
- [ ] **Phase 3:** Implement Freighter wallet connection & Soroban transaction signing in `packages/stellar` and `apps/web`
- [ ] **Phase 4:** Implement isolated collateralized Binary AMM (`buy_shares`, `sell_shares`, `redeem_shares`) + randomized invariant tests

## Developer B — Backend, Database, Sports Data & Frontend UI
- [x] **Phase 1:** Scaffold pnpm monorepo (`apps/web`, `apps/api`, `packages/shared`, `packages/database`) & PULSE terminal design system
- [ ] **Phase 3:** Build Markets discovery, Market details, and Portfolio pages wired to real Testnet reads/writes
- [ ] **Phase 5:** Write Supabase PostgreSQL migrations (`users`, `sports`, `teams`, `events`, `markets`, `bets`, `positions`, `transactions`, `resolutions`, `predictions`, `user_stats`, `achievements`, `user_achievements`) + RLS policies
- [ ] **Phase 5:** Implement `/api/v1` endpoints, Stellar tx verification, and `SportsDataProvider` adapter
- [ ] **Phase 6:** Implement Brier Score tracking, XP, streaks, achievements, Profile, Leaderboard, and Admin pages
- [ ] **Phase 7:** Run Playwright E2E tests, security audit, and deploy to Vercel + Supabase
