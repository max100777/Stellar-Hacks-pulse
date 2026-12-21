use soroban_sdk::{contracttype, Address, String};

pub const STROOPS_PER_XLM: i128 = 10_000_000;
pub const MAX_FEE_BPS: u32 = 1_000; // 10% hard cap

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum MarketKind {
    Pooled = 0,
    Amm = 1,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Side {
    Yes = 0,
    No = 1,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum MarketStatus {
    Created = 0,
    Open = 1,
    Closed = 2,
    Resolved = 3,
    Cancelled = 4,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Outcome {
    Undecided = 0,
    Yes = 1,
    No = 2,
    Cancelled = 3,
}

/// Shared metadata for every market (Pooled or AMM).
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Market {
    pub id: u32,
    pub kind: MarketKind,
    pub creator: Address,
    pub question: String,
    pub token: Address,
    pub created_at: u64,
    pub close_timestamp: u64,
    pub status: MarketStatus,
    pub outcome: Outcome,
    pub fee_bps: u32,
}

/// Isolated accounting state for a Pooled (pari-mutuel) market.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PooledState {
    pub market_id: u32,
    pub yes_pool: i128,
    pub no_pool: i128,
    pub total_deposited: i128,
    pub fee_collected: i128,
    pub distributable_pool: i128,
    pub total_claimed: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PooledPosition {
    pub yes_stake: i128,
    pub no_stake: i128,
    pub claimed: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PoolPercentages {
    /// Scaled by 100 (basis points of 100%): 0..=10_000 (e.g., 6250 = 62.50%)
    pub yes_bps: u32,
    pub no_bps: u32,
}

/// Isolated accounting state for an LMSR AMM market.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AmmState {
    pub market_id: u32,
    pub liquidity_b: i128,
    pub subsidy: i128,
    pub q_yes: i128,
    pub q_no: i128,
    pub collateral_balance: i128,
    pub fee_collected: i128,
    pub total_redeemed: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AmmPosition {
    pub yes_shares: i128,
    pub no_shares: i128,
    pub claimed: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AmmPrices {
    /// Indicative YES/NO prices in stroops (0..=10_000_000, where 10_000_000 = 1.0 XLM)
    pub yes_price: i128,
    pub no_price: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AmmQuote {
    /// Base LMSR cost (for buy) or gross proceeds (for sell) in stroops
    pub base_amount: i128,
    /// Platform fee in stroops
    pub fee: i128,
    /// Total XLM paid (for buy: base + fee) or net XLM received (for sell: base - fee)
    pub total_amount: i128,
}
