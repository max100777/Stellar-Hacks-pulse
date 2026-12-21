use soroban_sdk::{contractevent, Address};

use crate::market::{MarketKind, Outcome, Side};

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MarketCreated {
    #[topic]
    pub market_id: u32,
    pub kind: MarketKind,
    pub creator: Address,
    pub close_timestamp: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BetPlaced {
    #[topic]
    pub market_id: u32,
    #[topic]
    pub user: Address,
    pub side: Side,
    pub amount: i128,
    pub yes_bps: u32,
    pub no_bps: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SharesBought {
    #[topic]
    pub market_id: u32,
    #[topic]
    pub user: Address,
    pub side: Side,
    pub shares: i128,
    pub total_cost: i128,
    pub fee: i128,
    pub yes_price: i128,
    pub no_price: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SharesSold {
    #[topic]
    pub market_id: u32,
    #[topic]
    pub user: Address,
    pub side: Side,
    pub shares: i128,
    pub net_proceeds: i128,
    pub fee: i128,
    pub yes_price: i128,
    pub no_price: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MarketClosed {
    #[topic]
    pub market_id: u32,
    pub kind: MarketKind,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MarketResolved {
    #[topic]
    pub market_id: u32,
    pub kind: MarketKind,
    pub outcome: Outcome,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MarketCancelled {
    #[topic]
    pub market_id: u32,
    pub kind: MarketKind,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PayoutClaimed {
    #[topic]
    pub market_id: u32,
    #[topic]
    pub user: Address,
    pub kind: MarketKind,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RefundClaimed {
    #[topic]
    pub market_id: u32,
    #[topic]
    pub user: Address,
    pub kind: MarketKind,
    pub amount: i128,
}
