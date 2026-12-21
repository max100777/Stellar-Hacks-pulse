#![no_std]

mod amm;
mod errors;
mod events;
mod lmsr;
mod market;
mod pool;
mod resolution;
mod storage;
mod token;

#[cfg(test)]
mod tests;

use errors::PulseError;
use market::{
    AmmPosition, AmmPrices, AmmQuote, AmmState, Market, Outcome, PoolPercentages, PooledPosition,
    PooledState, Side, MAX_FEE_BPS,
};
use soroban_sdk::{contract, contractimpl, Address, Env, String};
use storage::{extend_instance_ttl, DataKey};

#[contract]
pub struct PulseMarketContract;

#[contractimpl]
impl PulseMarketContract {
    /// Initializes the contract with an administrator, native XLM SAC token address,
    /// and default platform fee in basis points (`0..=1000`, max 10%).
    pub fn initialize(
        env: Env,
        admin: Address,
        xlm_token: Address,
        fee_bps: u32,
    ) -> Result<(), PulseError> {
        if env.storage().instance().has(&DataKey::Admin) {
            return Err(PulseError::AlreadyInitialized);
        }
        if fee_bps > MAX_FEE_BPS {
            return Err(PulseError::InvalidInput);
        }
        admin.require_auth();
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::XlmToken, &xlm_token);
        env.storage().instance().set(&DataKey::DefaultFeeBps, &fee_bps);
        env.storage().instance().set(&DataKey::NextMarketId, &1u32);
        extend_instance_ttl(&env);
        Ok(())
    }

    pub fn get_admin(env: Env) -> Result<Address, PulseError> {
        env.storage()
            .instance()
            .get(&DataKey::Admin)
            .ok_or(PulseError::NotInitialized)
    }

    pub fn get_xlm_token(env: Env) -> Result<Address, PulseError> {
        env.storage()
            .instance()
            .get(&DataKey::XlmToken)
            .ok_or(PulseError::NotInitialized)
    }

    pub fn get_market(env: Env, market_id: u32) -> Result<Market, PulseError> {
        env.storage()
            .persistent()
            .get(&DataKey::Market(market_id))
            .ok_or(PulseError::MarketNotFound)
    }

    // -------------------------------------------------------------------------
    // Pooled (Pari-Mutuel) Markets
    // -------------------------------------------------------------------------

    pub fn create_pooled_market(
        env: Env,
        creator: Address,
        question: String,
        close_timestamp: u64,
    ) -> Result<u32, PulseError> {
        pool::create_pooled_market(&env, creator, question, close_timestamp)
    }

    pub fn place_bet(
        env: Env,
        user: Address,
        market_id: u32,
        side: Side,
        amount: i128,
    ) -> Result<(), PulseError> {
        pool::place_bet(&env, user, market_id, side, amount)
    }

    pub fn get_pool_state(env: Env, market_id: u32) -> Result<PooledState, PulseError> {
        pool::get_pool_state(&env, market_id)
    }

    pub fn get_position(
        env: Env,
        market_id: u32,
        user: Address,
    ) -> Result<PooledPosition, PulseError> {
        pool::get_position(&env, market_id, user)
    }

    pub fn get_pool_percentages(env: Env, market_id: u32) -> Result<PoolPercentages, PulseError> {
        pool::get_pool_percentages(&env, market_id)
    }

    pub fn claim_pooled_payout(
        env: Env,
        user: Address,
        market_id: u32,
    ) -> Result<i128, PulseError> {
        pool::claim_pooled_payout(&env, user, market_id)
    }

    pub fn refund_pooled(env: Env, user: Address, market_id: u32) -> Result<i128, PulseError> {
        pool::refund_pooled(&env, user, market_id)
    }

    // -------------------------------------------------------------------------
    // AMM (LMSR) Markets
    // -------------------------------------------------------------------------

    pub fn create_amm_market(
        env: Env,
        creator: Address,
        question: String,
        close_timestamp: u64,
        liquidity_b: i128,
        subsidy: i128,
    ) -> Result<u32, PulseError> {
        amm::create_amm_market(&env, creator, question, close_timestamp, liquidity_b, subsidy)
    }

    pub fn quote_buy(
        env: Env,
        market_id: u32,
        side: Side,
        shares: i128,
    ) -> Result<AmmQuote, PulseError> {
        amm::quote_buy(&env, market_id, side, shares)
    }

    pub fn quote_sell(
        env: Env,
        market_id: u32,
        side: Side,
        shares: i128,
    ) -> Result<AmmQuote, PulseError> {
        amm::quote_sell(&env, market_id, side, shares)
    }

    pub fn buy_shares(
        env: Env,
        user: Address,
        market_id: u32,
        side: Side,
        shares: i128,
        max_cost: i128,
    ) -> Result<i128, PulseError> {
        amm::buy_shares(&env, user, market_id, side, shares, max_cost)
    }

    pub fn sell_shares(
        env: Env,
        user: Address,
        market_id: u32,
        side: Side,
        shares: i128,
        min_proceeds: i128,
    ) -> Result<i128, PulseError> {
        amm::sell_shares(&env, user, market_id, side, shares, min_proceeds)
    }

    pub fn get_amm_state(env: Env, market_id: u32) -> Result<AmmState, PulseError> {
        amm::get_amm_state(&env, market_id)
    }

    pub fn get_share_balance(
        env: Env,
        market_id: u32,
        user: Address,
    ) -> Result<AmmPosition, PulseError> {
        amm::get_share_balance(&env, market_id, user)
    }

    pub fn get_amm_prices(env: Env, market_id: u32) -> Result<AmmPrices, PulseError> {
        amm::get_amm_prices(&env, market_id)
    }

    pub fn claim_amm_payout(env: Env, user: Address, market_id: u32) -> Result<i128, PulseError> {
        amm::claim_amm_payout(&env, user, market_id)
    }

    pub fn refund_amm(env: Env, user: Address, market_id: u32) -> Result<i128, PulseError> {
        amm::refund_amm(&env, user, market_id)
    }

    // -------------------------------------------------------------------------
    // Shared Lifecycle (Admin-Controlled Resolution & Cancellation)
    // -------------------------------------------------------------------------

    pub fn close_market(env: Env, market_id: u32) -> Result<(), PulseError> {
        resolution::close_market(&env, market_id)
    }

    pub fn resolve_market(env: Env, market_id: u32, outcome: Outcome) -> Result<(), PulseError> {
        resolution::resolve_market(&env, market_id, outcome)
    }

    pub fn cancel_market(env: Env, market_id: u32) -> Result<(), PulseError> {
        resolution::cancel_market(&env, market_id)
    }
}
