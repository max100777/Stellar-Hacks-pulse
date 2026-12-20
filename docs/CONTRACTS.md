# PULSE Smart Contract Specification (`pulse_market`)

- **SDK:** `soroban-sdk 30.1.0`
- **Target:** `wasm32v1-none`
- **Build command:** `stellar contract build --manifest-path contracts/pulse_market/Cargo.toml`

## Modules
- `lib.rs` — Public contract entrypoint (`initialize`, `get_admin`, and Phase 2/4 market methods)
- `storage.rs` — Soroban storage keys (`DataKey`) and TTL management
- `market.rs` — `Market`, `MarketMechanism`, `MarketStatus`, `Outcome` types
- `pool.rs` — Pari-mutuel YES/NO pooled prediction accounting (Phase 2)
- `amm.rs` — Collateralized binary constant-product AMM (Phase 4)
- `resolution.rs` — 2-of-3 resolver proposals, challenge window, finalization (Phase 2)
- `errors.rs` — Custom `PulseError` enum

## Lifecycle
`CREATED → OPEN → CLOSED → RESOLUTION_PROPOSED → RESOLVED → CLAIMABLE → FINALIZED`
(Plus `CANCELLED` path for postponed/abandoned/disputed matches with full refunds.)
