use soroban_sdk::{Address, Env, String};

use crate::errors::PulseError;
use crate::events::{MarketCreated, PayoutClaimed, RefundClaimed, SharesBought, SharesSold};
use crate::lmsr;
use crate::market::{
    AmmPosition, AmmPrices, AmmQuote, AmmState, Market, MarketKind, MarketStatus, Outcome, Side,
    STROOPS_PER_XLM,
};
use crate::storage::{extend_instance_ttl, extend_persistent_ttl, DataKey};
use crate::token;

pub fn create_amm_market(
    env: &Env,
    creator: Address,
    question: String,
    close_timestamp: u64,
    liquidity_b: i128,
    subsidy: i128,
) -> Result<u32, PulseError> {
    creator.require_auth();

    if question.is_empty()
        || close_timestamp <= env.ledger().timestamp()
        || liquidity_b < STROOPS_PER_XLM
    {
        return Err(PulseError::InvalidInput);
    }

    let required_subsidy = lmsr::min_subsidy(liquidity_b)?;
    if subsidy < required_subsidy {
        return Err(PulseError::InsufficientCollateral);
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

    // Transfer initial market-maker subsidy into the contract
    token::transfer_in(env, &token_addr, &creator, subsidy)?;

    let market = Market {
        id: market_id,
        kind: MarketKind::Amm,
        creator: creator.clone(),
        question,
        token: token_addr,
        created_at: env.ledger().timestamp(),
        close_timestamp,
        status: MarketStatus::Open,
        outcome: Outcome::Undecided,
        fee_bps,
    };

    let state = AmmState {
        market_id,
        liquidity_b,
        subsidy,
        q_yes: 0,
        q_no: 0,
        collateral_balance: subsidy,
        fee_collected: 0,
        total_redeemed: 0,
    };

    let a_key = DataKey::AmmState(market_id);
    env.storage().persistent().set(&m_key, &market);
    env.storage().persistent().set(&a_key, &state);
    extend_persistent_ttl(env, &m_key);
    extend_persistent_ttl(env, &a_key);

    env.storage().instance().set(&DataKey::NextMarketId, &next_id);
    extend_instance_ttl(env);

    MarketCreated {
        market_id,
        kind: MarketKind::Amm,
        creator,
        close_timestamp,
    }
    .publish(env);

    Ok(market_id)
}

pub fn get_amm_state(env: &Env, market_id: u32) -> Result<AmmState, PulseError> {
    let m_key = DataKey::Market(market_id);
    let market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;
    if market.kind != MarketKind::Amm {
        return Err(PulseError::WrongMarketKind);
    }

    let a_key = DataKey::AmmState(market_id);
    env.storage()
        .persistent()
        .get(&a_key)
        .ok_or(PulseError::MarketNotFound)
}

pub fn get_share_balance(
    env: &Env,
    market_id: u32,
    user: Address,
) -> Result<AmmPosition, PulseError> {
    let m_key = DataKey::Market(market_id);
    let market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;
    if market.kind != MarketKind::Amm {
        return Err(PulseError::WrongMarketKind);
    }

    let pos_key = DataKey::AmmPos(market_id, user);
    Ok(env
        .storage()
        .persistent()
        .get(&pos_key)
        .unwrap_or(AmmPosition {
            yes_shares: 0,
            no_shares: 0,
            claimed: false,
        }))
}

pub fn get_amm_prices(env: &Env, market_id: u32) -> Result<AmmPrices, PulseError> {
    let state = get_amm_state(env, market_id)?;
    let (yes_price, no_price) = lmsr::lmsr_prices_stroops(state.q_yes, state.q_no, state.liquidity_b)?;
    Ok(AmmPrices {
        yes_price,
        no_price,
    })
}

fn compute_fee_ceil(amount: i128, fee_bps: u32) -> Result<i128, PulseError> {
    if fee_bps == 0 || amount <= 0 {
        return Ok(0);
    }
    let num = amount
        .checked_mul(fee_bps as i128)
        .and_then(|v| v.checked_add(9_999))
        .ok_or(PulseError::MathOverflow)?;
    Ok(num / 10_000)
}

pub fn quote_buy(
    env: &Env,
    market_id: u32,
    side: Side,
    shares: i128,
) -> Result<AmmQuote, PulseError> {
    if shares <= 0 {
        return Err(PulseError::InvalidInput);
    }
    let m_key = DataKey::Market(market_id);
    let market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;
    if market.kind != MarketKind::Amm {
        return Err(PulseError::WrongMarketKind);
    }
    if market.status != MarketStatus::Open {
        return Err(PulseError::TradingClosed);
    }

    let state = get_amm_state(env, market_id)?;
    let (q_yes_new, q_no_new) = match side {
        Side::Yes => (
            state.q_yes.checked_add(shares).ok_or(PulseError::MathOverflow)?,
            state.q_no,
        ),
        Side::No => (
            state.q_yes,
            state.q_no.checked_add(shares).ok_or(PulseError::MathOverflow)?,
        ),
    };

    let base_amount = lmsr::buy_cost_stroops(
        state.q_yes,
        state.q_no,
        q_yes_new,
        q_no_new,
        state.liquidity_b,
    )?;
    let fee = compute_fee_ceil(base_amount, market.fee_bps)?;
    let total_amount = base_amount.checked_add(fee).ok_or(PulseError::MathOverflow)?;

    Ok(AmmQuote {
        base_amount,
        fee,
        total_amount,
    })
}

pub fn quote_sell(
    env: &Env,
    market_id: u32,
    side: Side,
    shares: i128,
) -> Result<AmmQuote, PulseError> {
    if shares <= 0 {
        return Err(PulseError::InvalidInput);
    }
    let m_key = DataKey::Market(market_id);
    let market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;
    if market.kind != MarketKind::Amm {
        return Err(PulseError::WrongMarketKind);
    }
    if market.status != MarketStatus::Open {
        return Err(PulseError::TradingClosed);
    }

    let state = get_amm_state(env, market_id)?;
    let (q_yes_new, q_no_new) = match side {
        Side::Yes => {
            if shares > state.q_yes {
                return Err(PulseError::InsufficientShares);
            }
            (state.q_yes - shares, state.q_no)
        }
        Side::No => {
            if shares > state.q_no {
                return Err(PulseError::InsufficientShares);
            }
            (state.q_yes, state.q_no - shares)
        }
    };

    let base_amount = lmsr::sell_proceeds_stroops(
        state.q_yes,
        state.q_no,
        q_yes_new,
        q_no_new,
        state.liquidity_b,
    )?;
    let raw_fee = compute_fee_ceil(base_amount, market.fee_bps)?;
    let fee = if raw_fee > base_amount {
        base_amount
    } else {
        raw_fee
    };
    let total_amount = base_amount.checked_sub(fee).ok_or(PulseError::MathOverflow)?;

    Ok(AmmQuote {
        base_amount,
        fee,
        total_amount,
    })
}

pub fn buy_shares(
    env: &Env,
    user: Address,
    market_id: u32,
    side: Side,
    shares: i128,
    max_cost: i128,
) -> Result<i128, PulseError> {
    user.require_auth();

    if shares <= 0 || max_cost <= 0 {
        return Err(PulseError::InvalidInput);
    }

    let m_key = DataKey::Market(market_id);
    let market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;

    if market.kind != MarketKind::Amm {
        return Err(PulseError::WrongMarketKind);
    }
    if market.status != MarketStatus::Open || env.ledger().timestamp() >= market.close_timestamp {
        return Err(PulseError::TradingClosed);
    }

    let quote = quote_buy(env, market_id, side, shares)?;
    if quote.total_amount > max_cost {
        return Err(PulseError::SlippageExceeded);
    }

    // Transfer total_amount (base_amount + fee) from user to contract
    if quote.total_amount > 0 {
        token::transfer_in(env, &market.token, &user, quote.total_amount)?;
    }

    let a_key = DataKey::AmmState(market_id);
    let mut state: AmmState = env
        .storage()
        .persistent()
        .get(&a_key)
        .ok_or(PulseError::MarketNotFound)?;

    match side {
        Side::Yes => {
            state.q_yes = state
                .q_yes
                .checked_add(shares)
                .ok_or(PulseError::MathOverflow)?;
        }
        Side::No => {
            state.q_no = state
                .q_no
                .checked_add(shares)
                .ok_or(PulseError::MathOverflow)?;
        }
    }

    state.collateral_balance = state
        .collateral_balance
        .checked_add(quote.base_amount)
        .ok_or(PulseError::MathOverflow)?;
    state.fee_collected = state
        .fee_collected
        .checked_add(quote.fee)
        .ok_or(PulseError::MathOverflow)?;

    let max_liability = if state.q_yes >= state.q_no {
        state.q_yes
    } else {
        state.q_no
    };
    if state.collateral_balance < max_liability {
        return Err(PulseError::InsufficientCollateral);
    }

    let pos_key = DataKey::AmmPos(market_id, user.clone());
    let mut pos: AmmPosition = env
        .storage()
        .persistent()
        .get(&pos_key)
        .unwrap_or(AmmPosition {
            yes_shares: 0,
            no_shares: 0,
            claimed: false,
        });

    match side {
        Side::Yes => {
            pos.yes_shares = pos
                .yes_shares
                .checked_add(shares)
                .ok_or(PulseError::MathOverflow)?;
        }
        Side::No => {
            pos.no_shares = pos
                .no_shares
                .checked_add(shares)
                .ok_or(PulseError::MathOverflow)?;
        }
    }

    env.storage().persistent().set(&a_key, &state);
    env.storage().persistent().set(&pos_key, &pos);
    extend_persistent_ttl(env, &a_key);
    extend_persistent_ttl(env, &pos_key);

    let (yes_price, no_price) =
        lmsr::lmsr_prices_stroops(state.q_yes, state.q_no, state.liquidity_b)?;

    SharesBought {
        market_id,
        user,
        side,
        shares,
        total_cost: quote.total_amount,
        fee: quote.fee,
        yes_price,
        no_price,
    }
    .publish(env);

    Ok(quote.total_amount)
}

pub fn sell_shares(
    env: &Env,
    user: Address,
    market_id: u32,
    side: Side,
    shares: i128,
    min_proceeds: i128,
) -> Result<i128, PulseError> {
    user.require_auth();

    if shares <= 0 || min_proceeds < 0 {
        return Err(PulseError::InvalidInput);
    }

    let m_key = DataKey::Market(market_id);
    let market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;

    if market.kind != MarketKind::Amm {
        return Err(PulseError::WrongMarketKind);
    }
    if market.status != MarketStatus::Open || env.ledger().timestamp() >= market.close_timestamp {
        return Err(PulseError::TradingClosed);
    }

    let pos_key = DataKey::AmmPos(market_id, user.clone());
    let mut pos: AmmPosition = env
        .storage()
        .persistent()
        .get(&pos_key)
        .ok_or(PulseError::InsufficientShares)?;

    match side {
        Side::Yes => {
            if pos.yes_shares < shares {
                return Err(PulseError::InsufficientShares);
            }
        }
        Side::No => {
            if pos.no_shares < shares {
                return Err(PulseError::InsufficientShares);
            }
        }
    }

    let quote = quote_sell(env, market_id, side, shares)?;
    if quote.total_amount < min_proceeds {
        return Err(PulseError::SlippageExceeded);
    }

    let a_key = DataKey::AmmState(market_id);
    let mut state: AmmState = env
        .storage()
        .persistent()
        .get(&a_key)
        .ok_or(PulseError::MarketNotFound)?;

    if state.collateral_balance < quote.base_amount {
        return Err(PulseError::InsufficientCollateral);
    }

    // Effects before interaction
    match side {
        Side::Yes => {
            pos.yes_shares -= shares;
            state.q_yes -= shares;
        }
        Side::No => {
            pos.no_shares -= shares;
            state.q_no -= shares;
        }
    }

    state.collateral_balance = state
        .collateral_balance
        .checked_sub(quote.base_amount)
        .ok_or(PulseError::MathOverflow)?;
    state.fee_collected = state
        .fee_collected
        .checked_add(quote.fee)
        .ok_or(PulseError::MathOverflow)?;

    let max_liability = if state.q_yes >= state.q_no {
        state.q_yes
    } else {
        state.q_no
    };
    if state.collateral_balance < max_liability {
        return Err(PulseError::InsufficientCollateral);
    }

    env.storage().persistent().set(&pos_key, &pos);
    env.storage().persistent().set(&a_key, &state);
    extend_persistent_ttl(env, &pos_key);
    extend_persistent_ttl(env, &a_key);

    if quote.total_amount > 0 {
        token::transfer_out(env, &market.token, &user, quote.total_amount)?;
    }

    let (yes_price, no_price) =
        lmsr::lmsr_prices_stroops(state.q_yes, state.q_no, state.liquidity_b)?;

    SharesSold {
        market_id,
        user,
        side,
        shares,
        net_proceeds: quote.total_amount,
        fee: quote.fee,
        yes_price,
        no_price,
    }
    .publish(env);

    Ok(quote.total_amount)
}

pub fn claim_amm_payout(env: &Env, user: Address, market_id: u32) -> Result<i128, PulseError> {
    user.require_auth();

    let m_key = DataKey::Market(market_id);
    let market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;

    if market.kind != MarketKind::Amm {
        return Err(PulseError::WrongMarketKind);
    }
    if market.status != MarketStatus::Resolved {
        return Err(PulseError::InvalidMarketState);
    }

    let pos_key = DataKey::AmmPos(market_id, user.clone());
    let mut pos: AmmPosition = env
        .storage()
        .persistent()
        .get(&pos_key)
        .ok_or(PulseError::NoWinningStake)?;

    if pos.claimed {
        return Err(PulseError::AlreadyClaimed);
    }

    let winning_shares = match market.outcome {
        Outcome::Yes => pos.yes_shares,
        Outcome::No => pos.no_shares,
        _ => return Err(PulseError::InvalidMarketState),
    };

    if winning_shares <= 0 {
        return Err(PulseError::NoWinningStake);
    }

    let a_key = DataKey::AmmState(market_id);
    let mut state: AmmState = env
        .storage()
        .persistent()
        .get(&a_key)
        .ok_or(PulseError::MarketNotFound)?;

    let new_redeemed = state
        .total_redeemed
        .checked_add(winning_shares)
        .ok_or(PulseError::MathOverflow)?;
    if new_redeemed > state.collateral_balance {
        return Err(PulseError::InsufficientCollateral);
    }

    pos.claimed = true;
    state.total_redeemed = new_redeemed;

    env.storage().persistent().set(&pos_key, &pos);
    env.storage().persistent().set(&a_key, &state);
    extend_persistent_ttl(env, &pos_key);
    extend_persistent_ttl(env, &a_key);

    token::transfer_out(env, &market.token, &user, winning_shares)?;

    PayoutClaimed {
        market_id,
        user,
        kind: MarketKind::Amm,
        amount: winning_shares,
    }
    .publish(env);

    Ok(winning_shares)
}

pub fn refund_amm(env: &Env, user: Address, market_id: u32) -> Result<i128, PulseError> {
    user.require_auth();

    let m_key = DataKey::Market(market_id);
    let market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;

    if market.kind != MarketKind::Amm {
        return Err(PulseError::WrongMarketKind);
    }
    if market.status != MarketStatus::Cancelled {
        return Err(PulseError::InvalidMarketState);
    }

    let pos_key = DataKey::AmmPos(market_id, user.clone());
    let mut pos: AmmPosition = env
        .storage()
        .persistent()
        .get(&pos_key)
        .ok_or(PulseError::InvalidInput)?;

    if pos.claimed {
        return Err(PulseError::AlreadyClaimed);
    }

    let user_total_shares = pos
        .yes_shares
        .checked_add(pos.no_shares)
        .ok_or(PulseError::MathOverflow)?;
    if user_total_shares <= 0 {
        return Err(PulseError::InvalidInput);
    }

    let a_key = DataKey::AmmState(market_id);
    let mut state: AmmState = env
        .storage()
        .persistent()
        .get(&a_key)
        .ok_or(PulseError::MarketNotFound)?;

    let total_outstanding = state
        .q_yes
        .checked_add(state.q_no)
        .ok_or(PulseError::MathOverflow)?;
    if total_outstanding <= 0 {
        return Err(PulseError::InvalidMarketState);
    }

    // Pro-rata share of market collateral, capped at 1 XLM per share (1:1 stroop-share)
    let pro_rata = (user_total_shares
        .checked_mul(state.collateral_balance)
        .ok_or(PulseError::MathOverflow)?)
        / total_outstanding;
    let refund = if pro_rata > user_total_shares {
        user_total_shares
    } else {
        pro_rata
    };

    let new_redeemed = state
        .total_redeemed
        .checked_add(refund)
        .ok_or(PulseError::MathOverflow)?;
    if new_redeemed > state.collateral_balance {
        return Err(PulseError::InsufficientCollateral);
    }

    pos.claimed = true;
    state.total_redeemed = new_redeemed;

    env.storage().persistent().set(&pos_key, &pos);
    env.storage().persistent().set(&a_key, &state);
    extend_persistent_ttl(env, &pos_key);
    extend_persistent_ttl(env, &a_key);

    if refund > 0 {
        token::transfer_out(env, &market.token, &user, refund)?;
    }

    RefundClaimed {
        market_id,
        user,
        kind: MarketKind::Amm,
        amount: refund,
    }
    .publish(env);

    Ok(refund)
}
