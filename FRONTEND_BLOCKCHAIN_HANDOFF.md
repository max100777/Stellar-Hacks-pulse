# Frontend ↔ Blockchain Handoff (`pulse_market`)

This document summarizes what is ready in the frontend today and the exact integration steps needed after deploying `contracts/pulse_market` to Stellar Testnet.

## Already Completed on Frontend
- Freighter detection, connection, disconnect, copy address, network mismatch detection, and real Horizon XLM balance lookup (`src/services/wallet.service.ts`, `src/services/stellar.service.ts`, `src/context/wallet-context.tsx`).
- Clean separation of UI, Mock Data (`src/data/mock-markets.ts`), Backend API (`src/services/api.ts`), Wallet, and Stellar layers.
- `signTransactionWithFreighter(xdr)` helper ready in `src/services/wallet.service.ts`.

## Required Tomorrow (After Testnet Deployment)
1. **Contract ID:** Deploy `contracts/pulse_market/target/wasm32v1-none/release/pulse_market.wasm` to Stellar Testnet, initialize it with `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`, and set `NEXT_PUBLIC_CONTRACT_ID`.
2. **Contract Read Methods to Wire (`docs/CONTRACTS.md`):**
   - `get_market(market_id)`
   - `get_pool_percentages(market_id)` / `get_pool_state(market_id)` for `PARI_MUTUEL`
   - `get_amm_prices(market_id)` / `get_amm_state(market_id)` for `BINARY_AMM`
   - `quote_buy(market_id, side, shares)` before trade submission
3. **Contract Write Methods to Wire:**
   - `place_bet(user, market_id, side, amount)` (Pooled, in stroops: `1 XLM = 10_000_000`)
   - `buy_shares(user, market_id, side, shares, max_cost)` (AMM, in stroop-shares)
   - `claim_pooled_payout(user, market_id)` / `claim_amm_payout(user, market_id)`
4. **Transaction Confirmation:** Submit signed XDR to `NEXT_PUBLIC_SOROBAN_RPC_URL` (`sendTransaction`) and poll `getTransaction(hash)` until `status === "SUCCESS"` before updating UI or displaying the Stellar Expert link.
