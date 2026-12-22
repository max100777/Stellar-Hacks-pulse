# PULSE Frontend Integration Checklist

## Environment & Configuration
- [ ] Set `NEXT_PUBLIC_DATA_MODE=live` in `apps/web/.env.local`
- [ ] Set `NEXT_PUBLIC_STELLAR_NETWORK=testnet`
- [ ] Set `NEXT_PUBLIC_STELLAR_HORIZON_URL=https://horizon-testnet.stellar.org`
- [ ] Set `NEXT_PUBLIC_SOROBAN_RPC_URL=https://soroban-testnet.stellar.org`
- [ ] Set `NEXT_PUBLIC_CONTRACT_ID=<DEPLOYED_C_ADDRESS>`
- [ ] Set `NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1`

## Blockchain & Wallet Integration
- [ ] Verify Freighter connects on Stellar Testnet and displays real Horizon XLM balance
- [ ] Wire `quoteBet()` in `apps/web/src/services/market.service.ts` to Soroban RPC simulation (`quote_buy` / `get_pool_percentages`) or backend `/markets/:id/quote`
- [ ] Wire `submitBet()` to build Soroban XDR (`place_bet` or `buy_shares`), sign via `signTransactionWithFreighter()`, submit to Soroban RPC, and poll `getTransaction(hash)` until `SUCCESS`
- [ ] Verify real transaction hashes link to `https://stellar.expert/explorer/testnet/tx/<hash>`

## Backend API Integration
- [ ] Verify `GET /api/v1/markets` and `GET /api/v1/markets/:id` match `Market` shape
- [ ] Verify `GET /api/v1/users/:wallet/profile` and `GET /api/v1/users/:wallet/history` are live
- [ ] Confirm error states render cleanly when API or RPC is unreachable (no silent mock fallback)
