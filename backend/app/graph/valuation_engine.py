"""
Valuation Engine for Thesis Quant Agent.

Provides Reverse DCF (implied growth rate) and Monte Carlo simulation
(fair value probability distribution) using NumPy vectorized operations.

All functions are pure (no side effects, no API calls) — data fetching
is handled by the LangChain tool wrapper in tools.py.
"""

from typing import Dict

import numpy as np
from scipy.optimize import brentq


def calc_wacc(
    risk_free_rate: float,
    beta: float,
    equity_risk_premium: float = 4.5,
) -> float:
    """
    Calculate WACC using simplified CAPM (cost of equity only).

    Args:
        risk_free_rate: 10-Year US Treasury yield as percentage (e.g., 4.3)
        beta: Stock beta from yFinance (default 1.0 if unavailable)
        equity_risk_premium: US equity risk premium (default 4.5%)

    Returns:
        WACC as percentage (e.g., 9.7 for 9.7%)
    """
    cost_of_equity = risk_free_rate + beta * equity_risk_premium
    return round(cost_of_equity, 2)


def _dcf_enterprise_value(
    last_revenue: float,
    growth_rate: float,
    terminal_margin: float,
    wacc: float,
    terminal_growth: float = 0.03,
    projection_years: int = 5,
) -> float:
    """
    Calculate enterprise value given a growth rate assumption.
    Uses FCFF = Revenue * Terminal Margin as simplified FCF proxy.

    Args:
        last_revenue: Most recent annual revenue
        growth_rate: Annual revenue growth rate (decimal, e.g., 0.15 for 15%)
        terminal_margin: Assumed terminal FCF margin (decimal, e.g., 0.25)
        wacc: Discount rate (decimal, e.g., 0.10 for 10%)
        terminal_growth: Perpetuity growth rate (decimal)
        projection_years: Number of projection years

    Returns:
        Enterprise value
    """
    if wacc <= terminal_growth:
        return float("inf")

    pv_fcfs = 0.0
    revenue = last_revenue
    for year in range(1, projection_years + 1):
        revenue *= 1 + growth_rate
        fcf = revenue * terminal_margin
        pv_fcfs += fcf / (1 + wacc) ** year

    # Terminal value (Gordon Growth Model) — year N+1 at terminal growth, not explicit growth
    terminal_fcf = revenue * (1 + terminal_growth) * terminal_margin
    terminal_value = terminal_fcf / (wacc - terminal_growth)
    pv_terminal = terminal_value / ((1 + wacc) ** projection_years)

    return pv_fcfs + pv_terminal


def reverse_dcf(
    current_price: float,
    last_revenue: float,
    shares_outstanding: float,
    wacc: float,
    terminal_growth: float = 0.03,
    projection_years: int = 5,
    terminal_margin: float = 0.25,
    net_debt: float = 0.0,
) -> float:
    """
    Reverse DCF: find the implied revenue CAGR that produces the current stock price.

    Uses scipy.optimize.brentq to solve for the growth rate where:
    (Enterprise Value - Net Debt) / Shares = Current Price

    Args:
        current_price: Current stock price
        last_revenue: Most recent annual revenue
        shares_outstanding: Total shares outstanding
        wacc: WACC as decimal (e.g., 0.10)
        terminal_growth: Terminal growth rate as decimal
        projection_years: Number of years to project
        terminal_margin: Terminal FCF margin as decimal
        net_debt: Total Debt - Cash (positive means more debt)

    Returns:
        Implied revenue CAGR as percentage (e.g., 28.5 for 28.5%)
    """
    target_ev = current_price * shares_outstanding + net_debt

    def objective(growth_rate: float) -> float:
        ev = _dcf_enterprise_value(
            last_revenue,
            growth_rate,
            terminal_margin,
            wacc,
            terminal_growth,
            projection_years,
        )
        return ev - target_ev

    try:
        # Search for growth rate between -50% and 200%
        implied_growth = brentq(objective, -0.50, 2.00, xtol=1e-6)
        return round(implied_growth * 100, 2)
    except ValueError:
        # If no solution found in range, return NaN
        return float("nan")


def monte_carlo_valuation(
    last_revenue: float,
    shares_outstanding: float,
    wacc: float,
    growth_mean: float,
    growth_std: float,
    margin_low: float,
    margin_mode: float,
    margin_high: float,
    terminal_growth: float = 0.03,
    projection_years: int = 5,
    net_debt: float = 0.0,
    num_simulations: int = 10000,
    seed: int = 42,
) -> Dict[str, float]:
    """
    Monte Carlo simulation for fair value per share.

    Varies:
    - Revenue growth rate: Normal(growth_mean, growth_std)
    - Terminal margin: Triangular(margin_low, margin_mode, margin_high)
    - WACC: Uniform(wacc - 0.02, wacc + 0.02)

    Args:
        last_revenue: Most recent annual revenue
        shares_outstanding: Total shares outstanding
        wacc: Base WACC as decimal
        growth_mean: Mean revenue growth rate (decimal)
        growth_std: Std dev of revenue growth rate (decimal)
        margin_low: Lower bound for terminal margin (decimal)
        margin_mode: Mode (most likely) terminal margin (decimal)
        margin_high: Upper bound for terminal margin (decimal)
        terminal_growth: Terminal growth rate (decimal)
        projection_years: Number of projection years
        net_debt: Total Debt - Cash
        num_simulations: Number of Monte Carlo runs
        seed: Random seed for reproducibility

    Returns:
        Dict with p10, p25, p50, p75, p90, mean, std fair values per share
    """
    rng = np.random.default_rng(seed)

    # Sample parameters
    growth_samples = rng.normal(growth_mean, max(growth_std, 0.01), num_simulations)
    growth_samples = np.clip(growth_samples, -0.30, 1.50)

    margin_samples = rng.triangular(margin_low, margin_mode, margin_high, num_simulations)

    wacc_low = max(wacc - 0.02, 0.04)
    wacc_high = min(wacc + 0.02, 0.25)
    wacc_samples = rng.uniform(wacc_low, wacc_high, num_simulations)

    # Calculate fair values for each simulation
    fair_values = np.zeros(num_simulations)

    for i in range(num_simulations):
        g = float(growth_samples[i])
        m = float(margin_samples[i])
        w = float(wacc_samples[i])

        ev = _dcf_enterprise_value(
            last_revenue, g, m, w, terminal_growth, projection_years
        )
        equity_value = ev - net_debt
        fair_value_per_share = equity_value / shares_outstanding
        fair_values[i] = max(fair_value_per_share, 0)  # Floor at 0

    return {
        "p10": round(float(np.percentile(fair_values, 10)), 2),
        "p25": round(float(np.percentile(fair_values, 25)), 2),
        "p50": round(float(np.percentile(fair_values, 50)), 2),
        "p75": round(float(np.percentile(fair_values, 75)), 2),
        "p90": round(float(np.percentile(fair_values, 90)), 2),
        "mean": round(float(np.mean(fair_values)), 2),
        "std": round(float(np.std(fair_values)), 2),
    }
