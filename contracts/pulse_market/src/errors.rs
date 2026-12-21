use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum PulseError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    Unauthorized = 3,
    InvalidInput = 4,
    MarketNotFound = 5,
    InvalidMarketState = 6,
    TradingClosed = 7,
    AlreadyClaimed = 8,
    InsufficientLiquidity = 9,
    MathOverflow = 10,
    WrongMarketKind = 11,
    SlippageExceeded = 12,
    InsufficientShares = 13,
    InsufficientCollateral = 14,
    NoWinningStake = 15,
    InvalidToken = 16,
}
