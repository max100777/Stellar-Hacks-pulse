#![no_std]

mod amm;
mod errors;
mod market;
mod pool;
mod resolution;
mod storage;

use errors::PulseError;
use soroban_sdk::{contract, contractimpl, Address, Env};
use storage::DataKey;

#[contract]
pub struct PulseMarketContract;

#[contractimpl]
impl PulseMarketContract {
    /// Initializes the contract with an administrator and default platform fee (in bps).
    /// Full market creation, pooling, AMM, and resolution are implemented in Phase 2 & Phase 4.
    pub fn initialize(env: Env, admin: Address, fee_bps: u32) -> Result<(), PulseError> {
        if env.storage().instance().has(&DataKey::Admin) {
            return Err(PulseError::AlreadyInitialized);
        }
        if fee_bps > 1_000 {
            return Err(PulseError::InvalidInput);
        }
        admin.require_auth();
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::FeeBps, &fee_bps);
        env.storage().instance().set(&DataKey::MarketCount, &0u64);
        Ok(())
    }

    pub fn get_admin(env: Env) -> Result<Address, PulseError> {
        env.storage()
            .instance()
            .get(&DataKey::Admin)
            .ok_or(PulseError::NotInitialized)
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::{testutils::Address as _, Env};

    #[test]
    fn test_initialize_sets_admin() {
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = env.register(PulseMarketContract, ());
        let client = PulseMarketContractClient::new(&env, &contract_id);

        let admin = Address::generate(&env);
        client.initialize(&admin, &200);
        assert_eq!(client.get_admin(), admin);
    }
}
