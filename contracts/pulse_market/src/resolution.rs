use soroban_sdk::{Address, Env};

use crate::errors::PulseError;
use crate::events::{MarketCancelled, MarketClosed, MarketResolved};
use crate::market::{Market, MarketKind, MarketStatus, Outcome};
use crate::pool;
use crate::storage::{extend_persistent_ttl, DataKey};

fn require_admin(env: &Env) -> Result<Address, PulseError> {
    let admin: Address = env
        .storage()
        .instance()
        .get(&DataKey::Admin)
        .ok_or(PulseError::NotInitialized)?;
    admin.require_auth();
    Ok(admin)
}

pub fn close_market(env: &Env, market_id: u32) -> Result<(), PulseError> {
    require_admin(env)?;

    let m_key = DataKey::Market(market_id);
    let mut market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;

    if market.status != MarketStatus::Open {
        return Err(PulseError::InvalidMarketState);
    }

    market.status = MarketStatus::Closed;
    env.storage().persistent().set(&m_key, &market);
    extend_persistent_ttl(env, &m_key);

    MarketClosed {
        market_id,
        kind: market.kind,
    }
    .publish(env);

    Ok(())
}

pub fn resolve_market(env: &Env, market_id: u32, outcome: Outcome) -> Result<(), PulseError> {
    require_admin(env)?;

    if outcome != Outcome::Yes && outcome != Outcome::No {
        return Err(PulseError::InvalidInput);
    }

    let m_key = DataKey::Market(market_id);
    let mut market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;

    if market.status != MarketStatus::Open && market.status != MarketStatus::Closed {
        return Err(PulseError::InvalidMarketState);
    }

    match market.kind {
        MarketKind::Pooled => {
            pool::finalize_pool_resolution(env, &mut market, outcome)?;
        }
        MarketKind::Amm => {
            market.status = MarketStatus::Resolved;
            market.outcome = outcome;
        }
    }

    env.storage().persistent().set(&m_key, &market);
    extend_persistent_ttl(env, &m_key);

    if market.status == MarketStatus::Cancelled {
        MarketCancelled {
            market_id,
            kind: market.kind,
        }
        .publish(env);
    } else {
        MarketResolved {
            market_id,
            kind: market.kind,
            outcome,
        }
        .publish(env);
    }

    Ok(())
}

pub fn cancel_market(env: &Env, market_id: u32) -> Result<(), PulseError> {
    require_admin(env)?;

    let m_key = DataKey::Market(market_id);
    let mut market: Market = env
        .storage()
        .persistent()
        .get(&m_key)
        .ok_or(PulseError::MarketNotFound)?;

    if market.status != MarketStatus::Open && market.status != MarketStatus::Closed {
        return Err(PulseError::InvalidMarketState);
    }

    market.status = MarketStatus::Cancelled;
    market.outcome = Outcome::Cancelled;

    env.storage().persistent().set(&m_key, &market);
    extend_persistent_ttl(env, &m_key);

    MarketCancelled {
        market_id,
        kind: market.kind,
    }
    .publish(env);

    Ok(())
}
