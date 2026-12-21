use soroban_sdk::{Address, Env, String};

use crate::errors::PulseError;
use crate::events::{BetPlaced, MarketCreated, PayoutClaimed, RefundClaimed};
use crate::market::{
    Market, MarketKind, MarketStatus, Outcome, PoolPercentages, PooledPosition, PooledState, Side,
};
use crate::storage::{extend_instance_ttl, extend_persistent_ttl, DataKey};
use crate::token;

pub fn create_pooled_market(
    env: &Env,
    creator: Address,
    question: String,
    close_timestamp: u64,
) -> Result<u32, PulseError> {
    creator.require_auth();

    if question.is_empty() || close_timestamp <= env.ledger().timestamp() {
        return Err(PulseError::InvalidInput);
    }

    let token_addr: Address = env
        .storage()
        .instance()
        .get(&DataKey::XlmToken)
        .ok_or(PulseError::NotInitialized)?;
    let fee_bps: u32 = env
        .storage()
        .instance()
        .get(&DataKey::DefaultFeeBps)
        .unwrap_or(0);

    let market_id: u32 = env
        .storage()
        .instance()
        .get(&DataKey::NextMarketId)
        .unwrap_or(1u32);
    let next_id = market_id.checked_add(1).ok_or(PulseError::MathOverflow)?;

    let m_key = DataKey::Market(market_id);
    if env.storage().persistent().has(&m_key) {
        return Err(PulseError::InvalidMarketState);
    }

    let market = Market {
        id: market_id,
        kind: MarketKind::Pooled,
        creator: creator.clone(),
        question,
        token: token_addr,
        created_at: env.ledger().timestamp(),
        close_timestamp,
        status: MarketStatus::Open,
        outcome: Outcome::Undecided,
        fee_bps,
    };

    let state = PooledState {
        market_id,
        yes_pool: 0,
        no_pool: 0,
        total_deposited: 0,
        fee_collected: 0,
        distributable_pool: 0,
        total_claimed: 0,
    };

    let p_key = DataKey::PooledState(market_id);
    env.storage().persistent().set(&m_key, &market);
    env.storage().persistent().set(&p_key, &state);
    extend_persistent_ttl(env, &m_key);
    extend_persistent_ttl(env, &p_key);

    env.storage().instance().set(&DataKey::NextMarketId, &next_id);
    extend_instance_ttl(env);

    MarketCreated {
        market_id,
        kind: MarketKind::Pooled,
        creator,
        close_timestamp,
    }
    .publish(env);

    Ok(market_id)
}

pub fn place_bet(
    env: &Env,
    user: Address,
    market_id: u32,
    side: Side,
    amount: i128,
) -> Result<(), PulseError> {
    user.require_auth();

    if amount <= 0 {
        return Err(PulseError::InvalidInput);
    }

    let m_key = DataKey::Market(market_id);
    let market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;

    if market.kind != MarketKind::Pooled {
        return Err(PulseError::WrongMarketKind);
    }
    if market.status != MarketStatus::Open {
        return Err(PulseError::TradingClosed);
    }
    if env.ledger().timestamp() >= market.close_timestamp {
        return Err(PulseError::TradingClosed);
    }

    // Transfer XLM SAC before mutating accounting state
    token::transfer_in(env, &market.token, &user, amount)?;

    let s_key = DataKey::PooledState(market_id);
    let mut state: PooledState = env
        .storage()
        .persistent()
        .get(&s_key)
        .ok_or(PulseError::MarketNotFound)?;

    match side {
        Side::Yes => {
            state.yes_pool = state
                .yes_pool
                .checked_add(amount)
                .ok_or(PulseError::MathOverflow)?;
        }
        Side::No => {
            state.no_pool = state
                .no_pool
                .checked_add(amount)
                .ok_or(PulseError::MathOverflow)?;
        }
    }
    state.total_deposited = state
        .total_deposited
        .checked_add(amount)
        .ok_or(PulseError::MathOverflow)?;

    let pos_key = DataKey::PooledPos(market_id, user.clone());
    let mut pos: PooledPosition = env
        .storage()
        .persistent()
        .get(&pos_key)
        .unwrap_or(PooledPosition {
            yes_stake: 0,
            no_stake: 0,
            claimed: false,
        });

    match side {
        Side::Yes => {
            pos.yes_stake = pos
                .yes_stake
                .checked_add(amount)
                .ok_or(PulseError::MathOverflow)?;
        }
        Side::No => {
            pos.no_stake = pos
                .no_stake
                .checked_add(amount)
                .ok_or(PulseError::MathOverflow)?;
        }
    }

    env.storage().persistent().set(&s_key, &state);
    env.storage().persistent().set(&pos_key, &pos);
    extend_persistent_ttl(env, &s_key);
    extend_persistent_ttl(env, &pos_key);

    let pct = compute_percentages(&state)?;
    BetPlaced {
        market_id,
        user,
        side,
        amount,
        yes_bps: pct.yes_bps,
        no_bps: pct.no_bps,
    }
    .publish(env);

    Ok(())
}

pub fn get_pool_state(env: &Env, market_id: u32) -> Result<PooledState, PulseError> {
    let m_key = DataKey::Market(market_id);
    let market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;
    if market.kind != MarketKind::Pooled {
        return Err(PulseError::WrongMarketKind);
    }

    let s_key = DataKey::PooledState(market_id);
    env.storage()
        .persistent()
        .get(&s_key)
        .ok_or(PulseError::MarketNotFound)
}

pub fn get_position(env: &Env, market_id: u32, user: Address) -> Result<PooledPosition, PulseError> {
    let m_key = DataKey::Market(market_id);
    let market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;
    if market.kind != MarketKind::Pooled {
        return Err(PulseError::WrongMarketKind);
    }

    let pos_key = DataKey::PooledPos(market_id, user);
    Ok(env
        .storage()
        .persistent()
        .get(&pos_key)
        .unwrap_or(PooledPosition {
            yes_stake: 0,
            no_stake: 0,
            claimed: false,
        }))
}

pub fn get_pool_percentages(env: &Env, market_id: u32) -> Result<PoolPercentages, PulseError> {
    let state = get_pool_state(env, market_id)?;
    compute_percentages(&state)
}

pub fn compute_percentages(state: &PooledState) -> Result<PoolPercentages, PulseError> {
    let total = state.total_deposited;
    if total == 0 {
        return Ok(PoolPercentages {
            yes_bps: 0,
            no_bps: 0,
        });
    }
    let yes_num = state
        .yes_pool
        .checked_mul(10_000)
        .ok_or(PulseError::MathOverflow)?;
    let yes_bps = (yes_num / total) as u32;
    let no_bps = 10_000u32.saturating_sub(yes_bps);
    Ok(PoolPercentages { yes_bps, no_bps })
}

pub fn finalize_pool_resolution(
    env: &Env,
    market: &mut Market,
    outcome: Outcome,
) -> Result<(), PulseError> {
    let s_key = DataKey::PooledState(market.id);
    let mut state: PooledState = env
        .storage()
        .persistent()
        .get(&s_key)
        .ok_or(PulseError::MarketNotFound)?;

    let winning_pool = match outcome {
        Outcome::Yes => state.yes_pool,
        Outcome::No => state.no_pool,
        _ => return Err(PulseError::InvalidInput),
    };

    // If winning side has zero stake, cancel market so all bettors get refunded safely
    if winning_pool == 0 {
        market.status = MarketStatus::Cancelled;
        market.outcome = Outcome::Cancelled;
        state.fee_collected = 0;
        state.distributable_pool = state.total_deposited;
        env.storage().persistent().set(&s_key, &state);
        extend_persistent_ttl(env, &s_key);
        return Ok(());
    }

    let fee_num = state
        .total_deposited
        .checked_mul(market.fee_bps as i128)
        .ok_or(PulseError::MathOverflow)?;
    let fee = fee_num / 10_000;
    let distributable = state
        .total_deposited
        .checked_sub(fee)
        .ok_or(PulseError::MathOverflow)?;

    state.fee_collected = fee;
    state.distributable_pool = distributable;
    market.status = MarketStatus::Resolved;
    market.outcome = outcome;

    env.storage().persistent().set(&s_key, &state);
    extend_persistent_ttl(env, &s_key);
    Ok(())
}

pub fn claim_pooled_payout(env: &Env, user: Address, market_id: u32) -> Result<i128, PulseError> {
    user.require_auth();

    let m_key = DataKey::Market(market_id);
    let market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;

    if market.kind != MarketKind::Pooled {
        return Err(PulseError::WrongMarketKind);
    }
    if market.status != MarketStatus::Resolved {
        return Err(PulseError::InvalidMarketState);
    }

    let pos_key = DataKey::PooledPos(market_id, user.clone());
    let mut pos: PooledPosition = env
        .storage()
        .persistent()
        .get(&pos_key)
        .ok_or(PulseError::NoWinningStake)?;

    if pos.claimed {
        return Err(PulseError::AlreadyClaimed);
    }

    let s_key = DataKey::PooledState(market_id);
    let mut state: PooledState = env
        .storage()
        .persistent()
        .get(&s_key)
        .ok_or(PulseError::MarketNotFound)?;

    let (user_stake, winning_pool) = match market.outcome {
        Outcome::Yes => (pos.yes_stake, state.yes_pool),
        Outcome::No => (pos.no_stake, state.no_pool),
        _ => return Err(PulseError::InvalidMarketState),
    };

    if user_stake <= 0 || winning_pool <= 0 {
        return Err(PulseError::NoWinningStake);
    }

    // Floor division guarantees total claimed <= distributable_pool
    let numerator = user_stake
        .checked_mul(state.distributable_pool)
        .ok_or(PulseError::MathOverflow)?;
    let payout = numerator / winning_pool;

    // Effects before interaction
    pos.claimed = true;
    state.total_claimed = state
        .total_claimed
        .checked_add(payout)
        .ok_or(PulseError::MathOverflow)?;

    if state.total_claimed > state.distributable_pool {
        return Err(PulseError::InsufficientCollateral);
    }

    env.storage().persistent().set(&pos_key, &pos);
    env.storage().persistent().set(&s_key, &state);
    extend_persistent_ttl(env, &pos_key);
    extend_persistent_ttl(env, &s_key);

    if payout > 0 {
        token::transfer_out(env, &market.token, &user, payout)?;
    }

    PayoutClaimed {
        market_id,
        user,
        kind: MarketKind::Pooled,
        amount: payout,
    }
    .publish(env);

    Ok(payout)
}

pub fn refund_pooled(env: &Env, user: Address, market_id: u32) -> Result<i128, PulseError> {
    user.require_auth();

    let m_key = DataKey::Market(market_id);
    let market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;

    if market.kind != MarketKind::Pooled {
        return Err(PulseError::WrongMarketKind);
    }
    if market.status != MarketStatus::Cancelled {
        return Err(PulseError::InvalidMarketState);
    }

    let pos_key = DataKey::PooledPos(market_id, user.clone());
    let mut pos: PooledPosition = env
        .storage()
        .persistent()
        .get(&pos_key)
        .ok_or(PulseError::InvalidInput)?;

    if pos.claimed {
        return Err(PulseError::AlreadyClaimed);
    }

    let refund = pos
        .yes_stake
        .checked_add(pos.no_stake)
        .ok_or(PulseError::MathOverflow)?;
    if refund <= 0 {
        return Err(PulseError::InvalidInput);
    }

    pos.claimed = true;
    env.storage().persistent().set(&pos_key, &pos);
    extend_persistent_ttl(env, &pos_key);

    token::transfer_out(env, &market.token, &user, refund)?;

    RefundClaimed {
        market_id,
        user,
        kind: MarketKind::Pooled,
        amount: refund,
    }
    .publish(env);

    Ok(refund)
}
