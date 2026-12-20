use soroban_sdk::contracttype;

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    FeeBps,
    MarketCount,
    Market(u64),
    Position(u64, soroban_sdk::Address),
}
