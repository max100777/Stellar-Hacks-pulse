use soroban_sdk::{token, Address, Env};

use crate::errors::PulseError;

/// Transfers native XLM (via SAC) from `from` into the contract.
/// Caller (`from`) must have authorized this transfer.
pub fn transfer_in(env: &Env, token_addr: &Address, from: &Address, amount: i128) -> Result<(), PulseError> {
    if amount <= 0 {
        return Err(PulseError::InvalidInput);
    }
    let client = token::Client::new(env, token_addr);
    client.transfer(from, &env.current_contract_address(), &amount);
    Ok(())
}

/// Transfers native XLM (via SAC) from the contract to `to`.
pub fn transfer_out(env: &Env, token_addr: &Address, to: &Address, amount: i128) -> Result<(), PulseError> {
    if amount <= 0 {
        return Err(PulseError::InvalidInput);
    }
    let client = token::Client::new(env, token_addr);
    client.transfer(&env.current_contract_address(), to, &amount);
    Ok(())
}
