use crate::errors::PulseError;
use crate::market::STROOPS_PER_XLM;

/// Fixed-point scale: 10^9 (9 decimal places).
/// All intermediate `i128` calculations stay well within `i128::MAX` (~1.7e38).
pub const FP_SCALE: i128 = 1_000_000_000;

/// ln(2) * 10^9 rounded to nearest integer.
pub const LN2_FP: i128 = 693_147_181;

/// Threshold above which exp(-u) < 10^-13 (0 at 10^-9 scale).
const EXP_ZERO_THRESHOLD_FP: i128 = 30 * FP_SCALE;

/// Computes `exp(-u_fp / FP_SCALE) * FP_SCALE` for `u_fp >= 0`.
/// Result is deterministically in `[0, FP_SCALE]`.
pub fn exp_neg(u_fp: i128) -> Result<i128, PulseError> {
    if u_fp < 0 {
        return Err(PulseError::InvalidInput);
    }
    if u_fp == 0 {
        return Ok(FP_SCALE);
    }
    if u_fp >= EXP_ZERO_THRESHOLD_FP {
        return Ok(0);
    }

    let k = u_fp / LN2_FP;
    let r = u_fp % LN2_FP; // 0 <= r < LN2_FP

    // 14-term Taylor series for exp(-r): sum_{n=0..14} (-r)^n / n!
    let mut sum: i128 = FP_SCALE;
    let mut term: i128 = FP_SCALE;
    let mut n: i128 = 1;
    while n <= 14 {
        term = term
            .checked_mul(-r)
            .ok_or(PulseError::MathOverflow)?
            / (n * FP_SCALE);
        sum = sum.checked_add(term).ok_or(PulseError::MathOverflow)?;
        n += 1;
    }

    if sum < 0 {
        sum = 0;
    }

    if k >= 63 {
        return Ok(0);
    }
    Ok(sum >> (k as u32))
}

/// Computes `ln(1 + t_fp / FP_SCALE) * FP_SCALE` for `0 <= t_fp <= FP_SCALE`.
/// Uses `ln(1 + t) = 2 * atanh(t / (2 + t))` at `10^12` internal precision, then rounds to `10^9`.
pub fn ln_1p(t_fp: i128) -> Result<i128, PulseError> {
    if t_fp < 0 || t_fp > FP_SCALE {
        return Err(PulseError::InvalidInput);
    }
    if t_fp == 0 {
        return Ok(0);
    }

    const HI_MULT: i128 = 1_000;
    const S_HI: i128 = FP_SCALE * HI_MULT; // 10^12

    let t_hi = t_fp.checked_mul(HI_MULT).ok_or(PulseError::MathOverflow)?;
    let denom = 2i128
        .checked_mul(S_HI)
        .and_then(|v| v.checked_add(t_hi))
        .ok_or(PulseError::MathOverflow)?;
    let z = (t_hi.checked_mul(S_HI).ok_or(PulseError::MathOverflow)?) / denom;
    let z2 = (z.checked_mul(z).ok_or(PulseError::MathOverflow)?) / S_HI;

    let mut sum = z;
    let mut z_pow = z;
    let mut k: i128 = 3;
    while k <= 17 {
        z_pow = (z_pow.checked_mul(z2).ok_or(PulseError::MathOverflow)?) / S_HI;
        sum = sum
            .checked_add(z_pow / k)
            .ok_or(PulseError::MathOverflow)?;
        k += 2;
    }

    let res_hi = sum.checked_mul(2).ok_or(PulseError::MathOverflow)?;
    Ok((res_hi + HI_MULT / 2) / HI_MULT)
}

/// Computes minimum required market-maker subsidy in stroops: `ceil(b * ln(2))`.
pub fn min_subsidy(b: i128) -> Result<i128, PulseError> {
    if b <= 0 {
        return Err(PulseError::InvalidInput);
    }
    let num = b
        .checked_mul(LN2_FP)
        .and_then(|v| v.checked_add(FP_SCALE - 1))
        .ok_or(PulseError::MathOverflow)?;
    Ok(num / FP_SCALE)
}

/// Computes `C(q_yes, q_no) * FP_SCALE` in scaled stroops using the log-sum-exp identity:
/// `C(q) = max(q_yes, q_no) + b * ln(1 + exp(-|q_yes - q_no| / b))`.
pub fn lmsr_cost_fp(q_yes: i128, q_no: i128, b: i128) -> Result<i128, PulseError> {
    if b <= 0 || q_yes < 0 || q_no < 0 {
        return Err(PulseError::InvalidInput);
    }

    let (m, diff) = if q_yes >= q_no {
        (q_yes, q_yes - q_no)
    } else {
        (q_no, q_no - q_yes)
    };

    let u_fp = diff
        .checked_mul(FP_SCALE)
        .ok_or(PulseError::MathOverflow)?
        / b;
    let exp_term = exp_neg(u_fp)?;
    let ln_term = ln_1p(exp_term)?;

    let m_fp = m.checked_mul(FP_SCALE).ok_or(PulseError::MathOverflow)?;
    let b_ln_fp = b.checked_mul(ln_term).ok_or(PulseError::MathOverflow)?;
    m_fp.checked_add(b_ln_fp).ok_or(PulseError::MathOverflow)
}

/// Cost in stroops to buy `shares` (rounded UP so the market never undercharges).
pub fn buy_cost_stroops(
    q_yes_old: i128,
    q_no_old: i128,
    q_yes_new: i128,
    q_no_new: i128,
    b: i128,
) -> Result<i128, PulseError> {
    let c_old = lmsr_cost_fp(q_yes_old, q_no_old, b)?;
    let c_new = lmsr_cost_fp(q_yes_new, q_no_new, b)?;
    let diff_fp = c_new.checked_sub(c_old).ok_or(PulseError::MathOverflow)?;
    if diff_fp <= 0 {
        return Ok(0);
    }
    let ceil_num = diff_fp
        .checked_add(FP_SCALE - 1)
        .ok_or(PulseError::MathOverflow)?;
    Ok(ceil_num / FP_SCALE)
}

/// Proceeds in stroops from selling `shares` (rounded DOWN so the market never overpays).
pub fn sell_proceeds_stroops(
    q_yes_old: i128,
    q_no_old: i128,
    q_yes_new: i128,
    q_no_new: i128,
    b: i128,
) -> Result<i128, PulseError> {
    let c_old = lmsr_cost_fp(q_yes_old, q_no_old, b)?;
    let c_new = lmsr_cost_fp(q_yes_new, q_no_new, b)?;
    let diff_fp = c_old.checked_sub(c_new).ok_or(PulseError::MathOverflow)?;
    if diff_fp <= 0 {
        return Ok(0);
    }
    Ok(diff_fp / FP_SCALE)
}

/// Indicative YES and NO prices in stroops (`0..=10_000_000`), guaranteed to sum to `10_000_000`.
pub fn lmsr_prices_stroops(
    q_yes: i128,
    q_no: i128,
    b: i128,
) -> Result<(i128, i128), PulseError> {
    if b <= 0 || q_yes < 0 || q_no < 0 {
        return Err(PulseError::InvalidInput);
    }

    if q_yes >= q_no {
        let u_fp = (q_yes - q_no)
            .checked_mul(FP_SCALE)
            .ok_or(PulseError::MathOverflow)?
            / b;
        let e_fp = exp_neg(u_fp)?;
        let denom = FP_SCALE.checked_add(e_fp).ok_or(PulseError::MathOverflow)?;
        let p_yes = (STROOPS_PER_XLM
            .checked_mul(FP_SCALE)
            .ok_or(PulseError::MathOverflow)?)
            / denom;
        let p_no = STROOPS_PER_XLM - p_yes;
        Ok((p_yes, p_no))
    } else {
        let u_fp = (q_no - q_yes)
            .checked_mul(FP_SCALE)
            .ok_or(PulseError::MathOverflow)?
            / b;
        let e_fp = exp_neg(u_fp)?;
        let denom = FP_SCALE.checked_add(e_fp).ok_or(PulseError::MathOverflow)?;
        let p_no = (STROOPS_PER_XLM
            .checked_mul(FP_SCALE)
            .ok_or(PulseError::MathOverflow)?)
            / denom;
        let p_yes = STROOPS_PER_XLM - p_no;
        Ok((p_yes, p_no))
    }
}
