# PULSE Smart Contract Specification (`pulse_market`)

- **SDK:** `soroban-sdk 30.1.0`
- **Target:** `wasm32v1-none`
- **Build command:** `stellar contract build --manifest-path contracts/pulse_market/Cargo.toml`
- **Native XLM SAC (Stellar Testnet):** `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` (verified via `stellar contract id asset --asset native --network testnet`)
- **Unit:** `1 XLM = 10_000_000 stroops` (all amounts and AMM stroop-shares are `i128`)

## Modules
- `lib.rs` — Public contract interface (24 exported functions)
- `market.rs` — `Market`, `MarketKind` (`Pooled` | `Amm`), `Side` (`Yes` | `No`), `MarketStatus`, `Outcome`, `PooledState`, `PooledPosition`, `PoolPercentages`, `AmmState`, `AmmPosition`, `AmmPrices`, `AmmQuote`
- `storage.rs` — `DataKey` and instance/persistent TTL extension helpers
- `token.rs` — Native XLM SAC `transfer_in` / `transfer_out`
- `events.rs` — Typed `#[contractevent]` definitions (`MarketCreated`, `BetPlaced`, `SharesBought`, `SharesSold`, `MarketClosed`, `MarketResolved`, `MarketCancelled`, `PayoutClaimed`, `RefundClaimed`)
- `pool.rs` — Pari-mutuel pooled prediction market operations
- `lmsr.rs` — Deterministic fixed-point (`10^9` / `10^12`) LMSR math
- `amm.rs` — Collateralized LMSR AMM trading and redemption
- `resolution.rs` — Admin-controlled `close_market`, `resolve_market`, `cancel_market`
- `errors.rs` — `PulseError` enum (`1..=16`)

## Public Contract API

### Initialization & Metadata
- `initialize(admin: Address, xlm_token: Address, fee_bps: u32) -> Result<(), PulseError>`
- `get_admin() -> Result<Address, PulseError>`
- `get_xlm_token() -> Result<Address, PulseError>`
- `get_market(market_id: u32) -> Result<Market, PulseError>`

### Pooled Markets (`MarketKind::Pooled`)
- `create_pooled_market(creator: Address, question: String, close_timestamp: u64) -> Result<u32, PulseError>`
- `place_bet(user: Address, market_id: u32, side: Side, amount: i128) -> Result<(), PulseError>`
- `get_pool_state(market_id: u32) -> Result<PooledState, PulseError>`
- `get_position(market_id: u32, user: Address) -> Result<PooledPosition, PulseError>`
- `get_pool_percentages(market_id: u32) -> Result<PoolPercentages, PulseError>` — returns `{ yes_bps, no_bps }` (`0..=10_000`, where `6250 = 62.50%`)
- `claim_pooled_payout(user: Address, market_id: u32) -> Result<i128, PulseError>`
- `refund_pooled(user: Address, market_id: u32) -> Result<i128, PulseError>`

### AMM Markets (`MarketKind::Amm`)
- `create_amm_market(creator: Address, question: String, close_timestamp: u64, liquidity_b: i128, subsidy: i128) -> Result<u32, PulseError>`
- `quote_buy(market_id: u32, side: Side, shares: i128) -> Result<AmmQuote, PulseError>` — returns `{ base_amount, fee, total_amount }`
- `quote_sell(market_id: u32, side: Side, shares: i128) -> Result<AmmQuote, PulseError>`
- `buy_shares(user: Address, market_id: u32, side: Side, shares: i128, max_cost: i128) -> Result<i128, PulseError>`
- `sell_shares(user: Address, market_id: u32, side: Side, shares: i128, min_proceeds: i128) -> Result<i128, PulseError>`
- `get_amm_state(market_id: u32) -> Result<AmmState, PulseError>`
- `get_share_balance(market_id: u32, user: Address) -> Result<AmmPosition, PulseError>`
- `get_amm_prices(market_id: u32) -> Result<AmmPrices, PulseError>` — returns `{ yes_price, no_price }` in stroops (`yes_price + no_price == 10_000_000`)
- `claim_amm_payout(user: Address, market_id: u32) -> Result<i128, PulseError>`
- `refund_amm(user: Address, market_id: u32) -> Result<i128, PulseError>`

### Shared Lifecycle (Admin-Authorized)
- `close_market(market_id: u32) -> Result<(), PulseError>`
- `resolve_market(market_id: u32, outcome: Outcome) -> Result<(), PulseError>`
- `cancel_market(market_id: u32) -> Result<(), PulseError>`

## Backend Integration Guide
1. **Read market state & prices (read-only simulation via Soroban RPC `simulateTransaction`):**
   - Call `get_market(market_id)` for status, kind, and close time.
   - For `Pooled`: call `get_pool_state(market_id)` and `get_pool_percentages(market_id)`.
   - For `Amm`: call `get_amm_state(market_id)` and `get_amm_prices(market_id)`.
2. **Quote before trade submission:**
   - Simulate `quote_buy(market_id, side, shares)` or `quote_sell(market_id, side, shares)` to obtain `{ base_amount, fee, total_amount }` and apply user slippage tolerance for `max_cost` / `min_proceeds`.
3. **Submit & confirm transactions:**
   - Frontend builds & signs the Soroban invocation via Freighter/Wallets Kit and submits to Soroban RPC `sendTransaction` (initially returns `PENDING`).
   - Backend/frontend polls `getTransaction(hash)` until `status === "SUCCESS"` (confirmed) or `"FAILED"`. Never mark a transaction confirmed on `PENDING` or from client-supplied status.
4. **Refresh state from confirmed events:**
   - Parse `BetPlaced`, `SharesBought`, `SharesSold`, `MarketResolved`, `MarketCancelled`, `PayoutClaimed`, `RefundClaimed` from the confirmed transaction's `events` / `getEvents` RPC endpoint and re-read on-chain state if needed.
