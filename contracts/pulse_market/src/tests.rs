use soroban_sdk::{
    testutils::{Address as _, Ledger as _},
    token as stellar_token, Address, Env, String,
};

use crate::{
    errors::PulseError,
    lmsr,
    market::{MarketKind, MarketStatus, Outcome, Side, STROOPS_PER_XLM},
    PulseMarketContract, PulseMarketContractClient,
};

fn deploy_contract(env: &Env, fee_bps: u32) -> (Address, Address, Address) {
    env.ledger().with_mut(|li| {
        li.timestamp = 1_700_000_000;
    });
    let admin = Address::generate(env);
    let sac = env.register_stellar_asset_contract_v2(admin.clone());
    let xlm_addr = sac.address();
    let contract_id = env.register(PulseMarketContract, ());
    let client = PulseMarketContractClient::new(env, &contract_id);
    client.initialize(&admin, &xlm_addr, &fee_bps);
    (admin, xlm_addr, contract_id)
}

// =============================================================================
// LMSR FIXED-POINT MATH TESTS
// =============================================================================

#[test]
fn test_lmsr_exp_and_ln_identities() {
    assert_eq!(lmsr::exp_neg(0).unwrap(), lmsr::FP_SCALE);
    let exp_ln2 = lmsr::exp_neg(lmsr::LN2_FP).unwrap();
    assert!((exp_ln2 - lmsr::FP_SCALE / 2).abs() <= 5);
    assert_eq!(lmsr::exp_neg(35 * lmsr::FP_SCALE).unwrap(), 0);

    assert_eq!(lmsr::ln_1p(0).unwrap(), 0);
    let ln2 = lmsr::ln_1p(lmsr::FP_SCALE).unwrap();
    assert!((ln2 - lmsr::LN2_FP).abs() <= 5);
}

#[test]
fn test_lmsr_prices_symmetry_and_extremes() {
    let b = 100 * STROOPS_PER_XLM;
    let (p_yes, p_no) = lmsr::lmsr_prices_stroops(0, 0, b).unwrap();
    assert_eq!(p_yes, 5_000_000);
    assert_eq!(p_no, 5_000_000);
    assert_eq!(p_yes + p_no, STROOPS_PER_XLM);

    // Extreme q_yes >> q_no
    let (p_y_ext, p_n_ext) = lmsr::lmsr_prices_stroops(10_000 * STROOPS_PER_XLM, 0, b).unwrap();
    assert_eq!(p_y_ext, STROOPS_PER_XLM);
    assert_eq!(p_n_ext, 0);
    assert_eq!(p_y_ext + p_n_ext, STROOPS_PER_XLM);

    // Buy-then-sell round trip never loses money for the AMM
    let cost = lmsr::buy_cost_stroops(0, 0, 10 * STROOPS_PER_XLM, 0, b).unwrap();
    let proceeds = lmsr::sell_proceeds_stroops(10 * STROOPS_PER_XLM, 0, 0, 0, b).unwrap();
    assert!(cost >= proceeds);
    assert!(cost - proceeds <= 2); // At most 1-2 stroops rounding dust
}

// =============================================================================
// POOLED MARKET TESTS
// =============================================================================

#[test]
fn test_pooled_full_lifecycle_payouts_and_token_movement() {
    let env = Env::default();
    env.mock_all_auths();
    let (admin, xlm_addr, contract_id) = deploy_contract(&env, 200); // 2% fee
    let client = PulseMarketContractClient::new(&env, &contract_id);
    let sac_admin = stellar_token::StellarAssetClient::new(&env, &xlm_addr);
    let xlm = stellar_token::Client::new(&env, &xlm_addr);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let carol = Address::generate(&env);

    sac_admin.mint(&alice, &(100 * STROOPS_PER_XLM));
    sac_admin.mint(&bob, &(100 * STROOPS_PER_XLM));
    sac_admin.mint(&carol, &(100 * STROOPS_PER_XLM));

    let q = String::from_str(&env, "Will Arsenal beat Chelsea?");
    let m_id = client.create_pooled_market(&admin, &q, &1_700_005_000);

    // Empty percentages = 0 / 0
    let pct0 = client.get_pool_percentages(&m_id);
    assert_eq!(pct0.yes_bps, 0);
    assert_eq!(pct0.no_bps, 0);

    // Alice bets 30 XLM YES, Bob bets 10 XLM YES, Carol bets 60 XLM NO (Total = 100 XLM)
    client.place_bet(&alice, &m_id, &Side::Yes, &(30 * STROOPS_PER_XLM));
    client.place_bet(&bob, &m_id, &Side::Yes, &(10 * STROOPS_PER_XLM));
    client.place_bet(&carol, &m_id, &Side::No, &(60 * STROOPS_PER_XLM));

    assert_eq!(xlm.balance(&contract_id), 100 * STROOPS_PER_XLM);
    assert_eq!(xlm.balance(&alice), 70 * STROOPS_PER_XLM);

    let state = client.get_pool_state(&m_id);
    assert_eq!(state.yes_pool, 40 * STROOPS_PER_XLM);
    assert_eq!(state.no_pool, 60 * STROOPS_PER_XLM);
    assert_eq!(state.total_deposited, 100 * STROOPS_PER_XLM);

    let pct = client.get_pool_percentages(&m_id);
    assert_eq!(pct.yes_bps, 4_000); // 40.00%
    assert_eq!(pct.no_bps, 6_000); // 60.00%

    let alice_pos = client.get_position(&m_id, &alice);
    assert_eq!(alice_pos.yes_stake, 30 * STROOPS_PER_XLM);
    assert_eq!(alice_pos.no_stake, 0);
    assert!(!alice_pos.claimed);

    // Close and resolve YES
    client.close_market(&m_id);
    client.resolve_market(&m_id, &Outcome::Yes);

    // Distributable = 98 XLM (2 XLM fee). Alice has 3/4 of YES -> 73.5 XLM, Bob has 1/4 -> 24.5 XLM
    let alice_payout = client.claim_pooled_payout(&alice, &m_id);
    let bob_payout = client.claim_pooled_payout(&bob, &m_id);
    assert_eq!(alice_payout, 735_000_000); // 73.5 XLM
    assert_eq!(bob_payout, 245_000_000); // 24.5 XLM
    assert_eq!(xlm.balance(&alice), 70 * STROOPS_PER_XLM + 735_000_000);
    assert_eq!(xlm.balance(&bob), 90 * STROOPS_PER_XLM + 245_000_000);

    // Carol (losing side) cannot claim
    assert_eq!(
        client.try_claim_pooled_payout(&carol, &m_id),
        Err(Ok(PulseError::NoWinningStake))
    );

    // Double claim rejected
    assert_eq!(
        client.try_claim_pooled_payout(&alice, &m_id),
        Err(Ok(PulseError::AlreadyClaimed))
    );
}

#[test]
fn test_pooled_validations_closed_and_insufficient_balance() {
    let env = Env::default();
    env.mock_all_auths();
    let (admin, xlm_addr, contract_id) = deploy_contract(&env, 100);
    let client = PulseMarketContractClient::new(&env, &contract_id);
    let sac_admin = stellar_token::StellarAssetClient::new(&env, &xlm_addr);

    let alice = Address::generate(&env);
    sac_admin.mint(&alice, &(5 * STROOPS_PER_XLM));

    let m_id = client.create_pooled_market(
        &admin,
        &String::from_str(&env, "Test match?"),
        &1_700_005_000,
    );

    // Zero & negative rejected
    assert_eq!(
        client.try_place_bet(&alice, &m_id, &Side::Yes, &0),
        Err(Ok(PulseError::InvalidInput))
    );
    assert_eq!(
        client.try_place_bet(&alice, &m_id, &Side::Yes, &-100),
        Err(Ok(PulseError::InvalidInput))
    );

    // Insufficient balance fails at SAC transfer and leaves position untouched
    assert!(client
        .try_place_bet(&alice, &m_id, &Side::Yes, &(10 * STROOPS_PER_XLM))
        .is_err());
    assert_eq!(client.get_pool_state(&m_id).total_deposited, 0);

    // Closed market rejects bets
    client.close_market(&m_id);
    assert_eq!(
        client.try_place_bet(&alice, &m_id, &Side::Yes, &STROOPS_PER_XLM),
        Err(Ok(PulseError::TradingClosed))
    );
}

#[test]
#[should_panic]
fn test_pooled_unauthorized_bet_rejected() {
    let env = Env::default();
    // Only mock auth for setup, then clear or don't mock for unauthorized call
    env.mock_all_auths();
    let (admin, _xlm_addr, contract_id) = deploy_contract(&env, 100);
    let client = PulseMarketContractClient::new(&env, &contract_id);
    let m_id = client.create_pooled_market(
        &admin,
        &String::from_str(&env, "Auth check?"),
        &1_700_005_000,
    );

    env.set_auths(&[]);
    let attacker = Address::generate(&env);
    client.place_bet(&attacker, &m_id, &Side::Yes, &STROOPS_PER_XLM);
}

#[test]
fn test_pooled_cancelled_and_empty_winning_side_refund() {
    let env = Env::default();
    env.mock_all_auths();
    let (admin, xlm_addr, contract_id) = deploy_contract(&env, 500);
    let client = PulseMarketContractClient::new(&env, &contract_id);
    let sac_admin = stellar_token::StellarAssetClient::new(&env, &xlm_addr);
    let xlm = stellar_token::Client::new(&env, &xlm_addr);

    let alice = Address::generate(&env);
    sac_admin.mint(&alice, &(20 * STROOPS_PER_XLM));

    let m_id = client.create_pooled_market(
        &admin,
        &String::from_str(&env, "Only YES bettors?"),
        &1_700_005_000,
    );
    client.place_bet(&alice, &m_id, &Side::Yes, &(15 * STROOPS_PER_XLM));

    // Resolve NO when NO pool == 0 -> auto-cancels for full refund
    client.resolve_market(&m_id, &Outcome::No);
    let market = client.get_market(&m_id);
    assert_eq!(market.status, MarketStatus::Cancelled);

    let refund = client.refund_pooled(&alice, &m_id);
    assert_eq!(refund, 15 * STROOPS_PER_XLM);
    assert_eq!(xlm.balance(&alice), 20 * STROOPS_PER_XLM);

    // Double refund rejected
    assert_eq!(
        client.try_refund_pooled(&alice, &m_id),
        Err(Ok(PulseError::AlreadyClaimed))
    );
}

#[test]
fn test_pooled_rounding_dust_bounded() {
    let env = Env::default();
    env.mock_all_auths();
    let (admin, xlm_addr, contract_id) = deploy_contract(&env, 0);
    let client = PulseMarketContractClient::new(&env, &contract_id);
    let sac_admin = stellar_token::StellarAssetClient::new(&env, &xlm_addr);

    let u1 = Address::generate(&env);
    let u2 = Address::generate(&env);
    let u3 = Address::generate(&env);
    let loser = Address::generate(&env);
    for u in [&u1, &u2, &u3, &loser] {
        sac_admin.mint(u, &1_000);
    }

    let m_id = client.create_pooled_market(
        &admin,
        &String::from_str(&env, "Rounding dust?"),
        &1_700_005_000,
    );
    client.place_bet(&u1, &m_id, &Side::Yes, &1);
    client.place_bet(&u2, &m_id, &Side::Yes, &1);
    client.place_bet(&u3, &m_id, &Side::Yes, &1);
    client.place_bet(&loser, &m_id, &Side::No, &1); // Total 4 stroops / 3 winners = 1 each, 1 dust

    client.resolve_market(&m_id, &Outcome::Yes);
    let p1 = client.claim_pooled_payout(&u1, &m_id);
    let p2 = client.claim_pooled_payout(&u2, &m_id);
    let p3 = client.claim_pooled_payout(&u3, &m_id);
    assert_eq!(p1 + p2 + p3, 3);
    assert!(p1 + p2 + p3 <= client.get_pool_state(&m_id).distributable_pool);
}

// =============================================================================
// AMM (LMSR) MARKET TESTS
// =============================================================================

#[test]
fn test_amm_pricing_trading_slippage_and_redemption() {
    let env = Env::default();
    env.mock_all_auths();
    let (admin, xlm_addr, contract_id) = deploy_contract(&env, 100); // 1% fee
    let client = PulseMarketContractClient::new(&env, &contract_id);
    let sac_admin = stellar_token::StellarAssetClient::new(&env, &xlm_addr);
    let xlm = stellar_token::Client::new(&env, &xlm_addr);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let b = 50 * STROOPS_PER_XLM;
    let subsidy = 35 * STROOPS_PER_XLM; // ceil(50 * 0.69315) = 34.66 XLM -> 35 XLM

    sac_admin.mint(&admin, &(100 * STROOPS_PER_XLM));
    sac_admin.mint(&alice, &(100 * STROOPS_PER_XLM));
    sac_admin.mint(&bob, &(100 * STROOPS_PER_XLM));

    // Insufficient subsidy rejected
    assert_eq!(
        client.try_create_amm_market(
            &admin,
            &String::from_str(&env, "Underfunded AMM?"),
            &1_700_005_000,
            &b,
            &(10 * STROOPS_PER_XLM),
        ),
        Err(Ok(PulseError::InsufficientCollateral))
    );

    let m_id = client.create_amm_market(
        &admin,
        &String::from_str(&env, "Will Real Madrid win?"),
        &1_700_005_000,
        &b,
        &subsidy,
    );

    // Initial prices 50/50
    let p0 = client.get_amm_prices(&m_id);
    assert_eq!(p0.yes_price, 5_000_000);
    assert_eq!(p0.no_price, 5_000_000);

    // Alice buys 20 YES shares
    let shares_20 = 20 * STROOPS_PER_XLM;
    let q_buy = client.quote_buy(&m_id, &Side::Yes, &shares_20);
    assert!(q_buy.base_amount > 10 * STROOPS_PER_XLM); // > 0.5 per share due to price impact
    assert!(q_buy.fee > 0);

    // Slippage check: max_cost below quote fails
    assert_eq!(
        client.try_buy_shares(&alice, &m_id, &Side::Yes, &shares_20, &(q_buy.total_amount - 1)),
        Err(Ok(PulseError::SlippageExceeded))
    );

    let paid = client.buy_shares(&alice, &m_id, &Side::Yes, &shares_20, &q_buy.total_amount);
    assert_eq!(paid, q_buy.total_amount);

    // YES price increased, NO price decreased, sum == 1 XLM
    let p1 = client.get_amm_prices(&m_id);
    assert!(p1.yes_price > 5_000_000);
    assert!(p1.no_price < 5_000_000);
    assert_eq!(p1.yes_price + p1.no_price, STROOPS_PER_XLM);

    // Bob buys 10 NO shares -> NO price moves up from p1.no_price
    let shares_10 = 10 * STROOPS_PER_XLM;
    let q_bob = client.quote_buy(&m_id, &Side::No, &shares_10);
    client.buy_shares(&bob, &m_id, &Side::No, &shares_10, &q_bob.total_amount);
    let p2 = client.get_amm_prices(&m_id);
    assert!(p2.no_price > p1.no_price);
    assert_eq!(p2.yes_price + p2.no_price, STROOPS_PER_XLM);

    // Alice sells 5 YES shares
    let shares_5 = 5 * STROOPS_PER_XLM;
    let q_sell = client.quote_sell(&m_id, &Side::Yes, &shares_5);
    assert_eq!(
        client.try_sell_shares(&alice, &m_id, &Side::Yes, &shares_5, &(q_sell.total_amount + 1)),
        Err(Ok(PulseError::SlippageExceeded))
    );
    // Cannot sell more than owned
    assert_eq!(
        client.try_sell_shares(&alice, &m_id, &Side::Yes, &(25 * STROOPS_PER_XLM), &0),
        Err(Ok(PulseError::InsufficientShares))
    );
    let proceeds = client.sell_shares(&alice, &m_id, &Side::Yes, &shares_5, &q_sell.total_amount);
    assert_eq!(proceeds, q_sell.total_amount);

    // Selling YES shares decreases YES price and increases NO price
    let p3 = client.get_amm_prices(&m_id);
    assert!(p3.yes_price < p2.yes_price);
    assert!(p3.no_price > p2.no_price);
    assert_eq!(p3.yes_price + p3.no_price, STROOPS_PER_XLM);

    // Verify collateral invariant: collateral_balance >= max(q_yes, q_no)
    let st = client.get_amm_state(&m_id);
    let max_q = if st.q_yes >= st.q_no { st.q_yes } else { st.q_no };
    assert!(st.collateral_balance >= max_q);
    assert_eq!(client.get_share_balance(&m_id, &alice).yes_shares, 15 * STROOPS_PER_XLM);

    // Close & resolve YES
    client.close_market(&m_id);
    assert_eq!(
        client.try_buy_shares(&bob, &m_id, &Side::No, &STROOPS_PER_XLM, &(10 * STROOPS_PER_XLM)),
        Err(Ok(PulseError::TradingClosed))
    );

    client.resolve_market(&m_id, &Outcome::Yes);

    // Alice redeems 15 YES shares for 15 XLM
    let bal_before = xlm.balance(&alice);
    let redeemed = client.claim_amm_payout(&alice, &m_id);
    assert_eq!(redeemed, 15 * STROOPS_PER_XLM);
    assert_eq!(xlm.balance(&alice), bal_before + 15 * STROOPS_PER_XLM);

    // Bob (NO shares) cannot redeem
    assert_eq!(
        client.try_claim_amm_payout(&bob, &m_id),
        Err(Ok(PulseError::NoWinningStake))
    );
    // Double claim rejected
    assert_eq!(
        client.try_claim_amm_payout(&alice, &m_id),
        Err(Ok(PulseError::AlreadyClaimed))
    );
}

#[test]
fn test_amm_cancelled_refunds() {
    let env = Env::default();
    env.mock_all_auths();
    let (admin, xlm_addr, contract_id) = deploy_contract(&env, 0);
    let client = PulseMarketContractClient::new(&env, &contract_id);
    let sac_admin = stellar_token::StellarAssetClient::new(&env, &xlm_addr);

    let alice = Address::generate(&env);
    let b = 20 * STROOPS_PER_XLM;
    let subsidy = 15 * STROOPS_PER_XLM;
    sac_admin.mint(&admin, &(50 * STROOPS_PER_XLM));
    sac_admin.mint(&alice, &(50 * STROOPS_PER_XLM));

    let m_id = client.create_amm_market(
        &admin,
        &String::from_str(&env, "Cancelled AMM?"),
        &1_700_005_000,
        &b,
        &subsidy,
    );

    let shares = 10 * STROOPS_PER_XLM;
    let q = client.quote_buy(&m_id, &Side::Yes, &shares);
    client.buy_shares(&alice, &m_id, &Side::Yes, &shares, &q.total_amount);

    client.cancel_market(&m_id);
    let refund = client.refund_amm(&alice, &m_id);
    assert!(refund > 0 && refund <= shares);

    // Double refund rejected
    assert_eq!(
        client.try_refund_amm(&alice, &m_id),
        Err(Ok(PulseError::AlreadyClaimed))
    );
}

// =============================================================================
// CROSS-MARKET ISOLATION TEST
// =============================================================================

#[test]
fn test_cross_market_isolation() {
    let env = Env::default();
    env.mock_all_auths();
    let (admin, xlm_addr, contract_id) = deploy_contract(&env, 100);
    let client = PulseMarketContractClient::new(&env, &contract_id);
    let sac_admin = stellar_token::StellarAssetClient::new(&env, &xlm_addr);
    let xlm = stellar_token::Client::new(&env, &xlm_addr);

    let alice = Address::generate(&env);
    sac_admin.mint(&admin, &(100 * STROOPS_PER_XLM));
    sac_admin.mint(&alice, &(100 * STROOPS_PER_XLM));

    let pooled_id = client.create_pooled_market(
        &admin,
        &String::from_str(&env, "Pooled Market"),
        &1_700_005_000,
    );
    let amm_id = client.create_amm_market(
        &admin,
        &String::from_str(&env, "AMM Market"),
        &1_700_005_000,
        &(20 * STROOPS_PER_XLM),
        &(15 * STROOPS_PER_XLM),
    );

    assert_eq!(client.get_market(&pooled_id).kind, MarketKind::Pooled);
    assert_eq!(client.get_market(&amm_id).kind, MarketKind::Amm);

    // Mismatched market kind calls are rejected
    assert_eq!(
        client.try_place_bet(&alice, &amm_id, &Side::Yes, &STROOPS_PER_XLM),
        Err(Ok(PulseError::WrongMarketKind))
    );
    assert_eq!(
        client.try_buy_shares(&alice, &pooled_id, &Side::Yes, &STROOPS_PER_XLM, &(5 * STROOPS_PER_XLM)),
        Err(Ok(PulseError::WrongMarketKind))
    );

    // Stake 10 XLM in Pooled, buy 5 shares in AMM
    client.place_bet(&alice, &pooled_id, &Side::Yes, &(10 * STROOPS_PER_XLM));
    let q = client.quote_buy(&amm_id, &Side::Yes, &(5 * STROOPS_PER_XLM));
    client.buy_shares(&alice, &amm_id, &Side::Yes, &(5 * STROOPS_PER_XLM), &q.total_amount);

    // Cancel pooled market; Alice can only refund her 10 XLM from pooled, AMM collateral untouched
    client.cancel_market(&pooled_id);
    let refunded = client.refund_pooled(&alice, &pooled_id);
    assert_eq!(refunded, 10 * STROOPS_PER_XLM);

    let amm_state = client.get_amm_state(&amm_id);
    assert_eq!(xlm.balance(&contract_id), amm_state.collateral_balance + amm_state.fee_collected);
}

// =============================================================================
// INDEPENDENT SECURITY & INVARIANT AUDIT TESTS
// =============================================================================

#[test]
fn test_audit_lmsr_reference_values_and_extremes() {
    let b = 100 * STROOPS_PER_XLM;

    // Independent reference: at q_yes = b, q_no = 0:
    // P_yes = 1 / (1 + e^-1) = 0.7310585786... -> 7_310_585 or 7_310_586 stroops
    let (p_yes, p_no) = lmsr::lmsr_prices_stroops(b, 0, b).unwrap();
    assert!((p_yes - 7_310_586).abs() <= 2);
    assert_eq!(p_yes + p_no, STROOPS_PER_XLM);

    // Independent reference: C(b, 0) - C(0, 0) = b * (ln(1 + e^-1) + 1 - ln(2))
    // = 100 XLM * (0.3132616875 + 1 - 0.6931471806) = 62.0114507 XLM = 620_114_507 stroops
    let cost_b = lmsr::buy_cost_stroops(0, 0, b, 0, b).unwrap();
    assert!((cost_b - 620_114_507).abs() <= 10);

    // Very YES-heavy & very NO-heavy markets stay bounded in [0, 1 XLM]
    let (py_hi, pn_lo) = lmsr::lmsr_prices_stroops(20 * b, 0, b).unwrap();
    assert!(py_hi <= STROOPS_PER_XLM && pn_lo >= 0);
    assert_eq!(py_hi + pn_lo, STROOPS_PER_XLM);

    let (py_lo, pn_hi) = lmsr::lmsr_prices_stroops(0, 20 * b, b).unwrap();
    assert!(py_lo >= 0 && pn_hi <= STROOPS_PER_XLM);
    assert_eq!(py_lo + pn_hi, STROOPS_PER_XLM);

    // Extreme liquidity parameter b = 100,000 XLM
    let big_b = 100_000 * STROOPS_PER_XLM;
    let (p_y_big, p_n_big) = lmsr::lmsr_prices_stroops(1_000 * STROOPS_PER_XLM, 0, big_b).unwrap();
    assert!(p_y_big > 5_000_000 && p_y_big < 5_100_000);
    assert_eq!(p_y_big + p_n_big, STROOPS_PER_XLM);
}

#[test]
fn test_audit_amm_adversarial_sequence_solvency() {
    let env = Env::default();
    env.mock_all_auths();
    let (admin, xlm_addr, contract_id) = deploy_contract(&env, 150); // 1.5% fee
    let client = PulseMarketContractClient::new(&env, &contract_id);
    let sac_admin = stellar_token::StellarAssetClient::new(&env, &xlm_addr);
    let xlm = stellar_token::Client::new(&env, &xlm_addr);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let carol = Address::generate(&env);
    let b = 40 * STROOPS_PER_XLM;
    let subsidy = 28 * STROOPS_PER_XLM; // ceil(40 * ln(2)) = 27.726 XLM -> 28 XLM

    sac_admin.mint(&admin, &(100 * STROOPS_PER_XLM));
    for u in [&alice, &bob, &carol] {
        sac_admin.mint(u, &(500 * STROOPS_PER_XLM));
    }

    let m_id = client.create_amm_market(
        &admin,
        &String::from_str(&env, "Adversarial AMM Solvency"),
        &1_700_005_000,
        &b,
        &subsidy,
    );

    let assert_invariants = || {
        let st = client.get_amm_state(&m_id);
        let pr = client.get_amm_prices(&m_id);
        assert!(pr.yes_price >= 0 && pr.yes_price <= STROOPS_PER_XLM);
        assert!(pr.no_price >= 0 && pr.no_price <= STROOPS_PER_XLM);
        assert_eq!(pr.yes_price + pr.no_price, STROOPS_PER_XLM);
        let max_q = if st.q_yes >= st.q_no { st.q_yes } else { st.q_no };
        assert!(st.collateral_balance >= max_q);
        assert_eq!(xlm.balance(&contract_id), st.collateral_balance + st.fee_collected);
    };

    assert_invariants();

    // Sequence of interleaved buys & sells
    let trades: [(&Address, bool, Side, i128); 8] = [
        (&alice, true, Side::Yes, 15 * STROOPS_PER_XLM),
        (&bob, true, Side::No, 25 * STROOPS_PER_XLM),
        (&carol, true, Side::Yes, 50 * STROOPS_PER_XLM),
        (&bob, false, Side::No, 10 * STROOPS_PER_XLM),
        (&alice, true, Side::No, 30 * STROOPS_PER_XLM),
        (&carol, false, Side::Yes, 20 * STROOPS_PER_XLM),
        (&bob, true, Side::Yes, 40 * STROOPS_PER_XLM),
        (&alice, false, Side::Yes, 5 * STROOPS_PER_XLM),
    ];

    for (user, is_buy, side, shares) in trades {
        if is_buy {
            let q = client.quote_buy(&m_id, &side, &shares);
            client.buy_shares(user, &m_id, &side, &shares, &q.total_amount);
        } else {
            let q = client.quote_sell(&m_id, &side, &shares);
            client.sell_shares(user, &m_id, &side, &shares, &q.total_amount);
        }
        assert_invariants();
    }

    // Resolve YES and redeem all YES holders
    client.resolve_market(&m_id, &Outcome::Yes);
    let mut total_paid = 0i128;
    for u in [&alice, &bob, &carol] {
        let pos = client.get_share_balance(&m_id, u);
        if pos.yes_shares > 0 {
            total_paid += client.claim_amm_payout(u, &m_id);
        }
    }

    let st_after = client.get_amm_state(&m_id);
    assert_eq!(total_paid, st_after.q_yes);
    assert!(xlm.balance(&contract_id) >= st_after.fee_collected);
}

#[test]
fn test_audit_access_control_and_timestamp_expiry() {
    let env = Env::default();
    env.mock_all_auths();
    let (admin, xlm_addr, contract_id) = deploy_contract(&env, 100);
    let client = PulseMarketContractClient::new(&env, &contract_id);
    let sac_admin = stellar_token::StellarAssetClient::new(&env, &xlm_addr);

    let alice = Address::generate(&env);
    sac_admin.mint(&alice, &(20 * STROOPS_PER_XLM));

    // Cannot re-initialize
    assert_eq!(
        client.try_initialize(&alice, &xlm_addr, &100),
        Err(Ok(PulseError::AlreadyInitialized))
    );

    let m_id = client.create_pooled_market(
        &admin,
        &String::from_str(&env, "Timestamp & Lifecycle"),
        &1_700_005_000,
    );

    // Advance ledger past close_timestamp -> bet rejected even though status is Open
    env.ledger().with_mut(|li| {
        li.timestamp = 1_700_005_000;
    });
    assert_eq!(
        client.try_place_bet(&alice, &m_id, &Side::Yes, &STROOPS_PER_XLM),
        Err(Ok(PulseError::TradingClosed))
    );

    // Resolve YES -> cannot re-resolve or cancel afterwards
    client.resolve_market(&m_id, &Outcome::Yes);
    assert_eq!(
        client.try_resolve_market(&m_id, &Outcome::No),
        Err(Ok(PulseError::InvalidMarketState))
    );
    assert_eq!(
        client.try_cancel_market(&m_id),
        Err(Ok(PulseError::InvalidMarketState))
    );
}

// =============================================================================
// PRE-TESTNET SOLVENCY & RECONCILIATION TESTS
// =============================================================================

#[test]
fn test_verify_amm_subsidy_actual_sac_transfer_and_failure() {
    let env = Env::default();
    env.mock_all_auths();
    let (_admin, xlm_addr, contract_id) = deploy_contract(&env, 200);
    let client = PulseMarketContractClient::new(&env, &contract_id);
    let sac_admin = stellar_token::StellarAssetClient::new(&env, &xlm_addr);
    let xlm = stellar_token::Client::new(&env, &xlm_addr);

    let creator = Address::generate(&env);
    let poor_creator = Address::generate(&env);
    let b = 50 * STROOPS_PER_XLM;
    let min_sub = lmsr::min_subsidy(b).unwrap();
    assert_eq!(min_sub, 346_573_591); // ceil(50 * 0.693147181) = 34.6573591 XLM

    sac_admin.mint(&creator, &(50 * STROOPS_PER_XLM));
    sac_admin.mint(&poor_creator, &(10 * STROOPS_PER_XLM));

    let contract_bal_before = xlm.balance(&contract_id);
    let creator_bal_before = xlm.balance(&creator);

    // Poor creator fails SAC transfer -> no market created, contract balance unchanged
    assert!(client
        .try_create_amm_market(
            &poor_creator,
            &String::from_str(&env, "Unfunded AMM"),
            &1_700_005_000,
            &b,
            &min_sub,
        )
        .is_err());
    assert_eq!(xlm.balance(&contract_id), contract_bal_before);
    assert_eq!(client.try_get_market(&1), Err(Ok(PulseError::MarketNotFound)));

    // Funded creator deposits exact min_sub -> balances reconcile 1:1
    let m_id = client.create_amm_market(
        &creator,
        &String::from_str(&env, "Funded AMM"),
        &1_700_005_000,
        &b,
        &min_sub,
    );
    assert_eq!(xlm.balance(&contract_id), contract_bal_before + min_sub);
    assert_eq!(xlm.balance(&creator), creator_bal_before - min_sub);
    assert_eq!(client.get_amm_state(&m_id).collateral_balance, min_sub);
}

#[test]
fn test_verify_amm_cancellation_adversarial_multi_user_solvency() {
    let env = Env::default();
    env.mock_all_auths();
    let (admin, xlm_addr, contract_id) = deploy_contract(&env, 200); // 2% fee
    let client = PulseMarketContractClient::new(&env, &contract_id);
    let sac_admin = stellar_token::StellarAssetClient::new(&env, &xlm_addr);
    let xlm = stellar_token::Client::new(&env, &xlm_addr);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let carol = Address::generate(&env);
    let b = 30 * STROOPS_PER_XLM;
    let subsidy = 21 * STROOPS_PER_XLM; // ceil(30 * ln(2)) = 20.794 XLM

    sac_admin.mint(&admin, &(100 * STROOPS_PER_XLM));
    for u in [&alice, &bob, &carol] {
        sac_admin.mint(u, &(200 * STROOPS_PER_XLM));
    }

    let m_id = client.create_amm_market(
        &admin,
        &String::from_str(&env, "Multi-User Cancelled AMM"),
        &1_700_005_000,
        &b,
        &subsidy,
    );

    // Unequal YES/NO buys and repeated sells with 2% fees
    let q1 = client.quote_buy(&m_id, &Side::Yes, &(25 * STROOPS_PER_XLM));
    client.buy_shares(&alice, &m_id, &Side::Yes, &(25 * STROOPS_PER_XLM), &q1.total_amount);

    let q2 = client.quote_buy(&m_id, &Side::No, &(15 * STROOPS_PER_XLM));
    client.buy_shares(&bob, &m_id, &Side::No, &(15 * STROOPS_PER_XLM), &q2.total_amount);

    let q3 = client.quote_buy(&m_id, &Side::Yes, &(10 * STROOPS_PER_XLM));
    client.buy_shares(&carol, &m_id, &Side::Yes, &(10 * STROOPS_PER_XLM), &q3.total_amount);

    let qs = client.quote_sell(&m_id, &Side::Yes, &(5 * STROOPS_PER_XLM));
    client.sell_shares(&alice, &m_id, &Side::Yes, &(5 * STROOPS_PER_XLM), &qs.total_amount);

    client.cancel_market(&m_id);

    let st_before = client.get_amm_state(&m_id);
    let r_alice = client.refund_amm(&alice, &m_id);
    let r_bob = client.refund_amm(&bob, &m_id);
    let r_carol = client.refund_amm(&carol, &m_id);

    // Double claim rejected
    assert_eq!(
        client.try_refund_amm(&alice, &m_id),
        Err(Ok(PulseError::AlreadyClaimed))
    );

    let total_refunded = r_alice + r_bob + r_carol;
    let st_after = client.get_amm_state(&m_id);
    assert_eq!(st_after.total_redeemed, total_refunded);
    assert!(total_refunded <= st_before.collateral_balance);

    // Full reconciliation: actual contract XLM == (collateral - redeemed) + untouched fees
    let dust = st_after.collateral_balance - st_after.total_redeemed;
    assert!(dust >= 0 && dust < 3); // At most 1 stroop rounding dust per user
    assert_eq!(xlm.balance(&contract_id), dust + st_after.fee_collected);
}
