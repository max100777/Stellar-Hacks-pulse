use soroban_sdk::{contracttype, String};

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum MarketMechanism {
    PariMutuel = 0,
    BinaryAmm = 1,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum MarketStatus {
    Created = 0,
    Open = 1,
    Closed = 2,
    ResolutionProposed = 3,
    Resolved = 4,
    Claimable = 5,
    Finalized = 6,
    Cancelled = 7,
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

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Market {
    pub id: u64,
    pub event_id: String,
    pub question: String,
    pub mechanism: MarketMechanism,
    pub start_timestamp: u64,
    pub close_timestamp: u64,
    pub status: MarketStatus,
    pub outcome: Outcome,
    pub yes_pool: i128,
    pub no_pool: i128,
}
