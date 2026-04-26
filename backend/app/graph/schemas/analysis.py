from pydantic import BaseModel, Field
from typing import Dict, List, Literal, Optional


class ReverseDCFResult(BaseModel):
    """Result of Reverse DCF analysis: what growth does the market imply?"""

    implied_revenue_cagr: float = Field(
        description="The revenue CAGR (%) that the current stock price implies. "
        "E.g., 28.5 means the market is pricing in 28.5% annual revenue growth."
    )
    wacc_used: float = Field(
        description="The WACC (%) used as the discount rate. "
        "E.g., 10.2 means 10.2% discount rate."
    )
    risk_free_rate: float = Field(
        description="10-Year US Treasury yield (%) used as the risk-free rate"
    )
    beta: float = Field(
        description="Beta coefficient used (from yFinance or default 1.0)"
    )
    equity_risk_premium: float = Field(
        default=4.5,
        description="US equity risk premium (%) used in WACC calculation",
    )
    terminal_growth_rate: float = Field(
        default=3.0,
        description="Terminal growth rate (%) assumed for perpetuity value",
    )
    projection_years: int = Field(
        default=5,
        description="Number of years projected before terminal value",
    )
    current_price: float = Field(
        description="Current stock price used in the reverse DCF"
    )
    is_edge_case: bool = Field(
        default=False,
        description="True if implied growth is extreme (>100% or <-30%)",
    )
    edge_case_note: Optional[str] = Field(
        None,
        description="Explanation if is_edge_case is True",
    )


class MonteCarloResult(BaseModel):
    """Result of Monte Carlo fair value simulation."""

    num_simulations: int = Field(
        default=10000,
        description="Number of Monte Carlo simulations run",
    )
    fair_value_p10: float = Field(
        description="10th percentile fair value per share (pessimistic)"
    )
    fair_value_p25: float = Field(
        description="25th percentile fair value per share"
    )
    fair_value_p50: float = Field(
        description="50th percentile (median) fair value per share"
    )
    fair_value_p75: float = Field(
        description="75th percentile fair value per share"
    )
    fair_value_p90: float = Field(
        description="90th percentile fair value per share (optimistic)"
    )
    fair_value_mean: float = Field(
        description="Mean fair value across all simulations"
    )
    fair_value_std: float = Field(
        description="Standard deviation of fair value distribution"
    )
    current_price: float = Field(
        description="Current stock price for comparison"
    )
    margin_of_safety: float = Field(
        description="(p50 - current_price) / p50 as percentage. "
        "Positive means stock is below median fair value (cheap)."
    )
    percentile_of_current_price: float = Field(
        description="Where the current price falls in the distribution (0-100). "
        "E.g., 15.0 means current price is at the 15th percentile (cheap)."
    )


class ValuationVerdict(BaseModel):
    """Final valuation classification based on Monte Carlo distribution."""

    verdict: Literal[
        "PRICED_FOR_PERFECTION",
        "REASONABLE",
        "CHEAP",
        "EXTREMELY_CHEAP",
    ] = Field(
        description="Valuation category based on where current price falls "
        "in the Monte Carlo distribution"
    )
    reasoning: str = Field(
        description="1-2 sentence explanation of the verdict"
    )
    margin_of_safety_pct: float = Field(
        description="Margin of safety as a percentage (positive = cheap, negative = expensive)"
    )
    implied_vs_historical_growth: str = Field(
        description="Comparison of implied growth rate vs historical CAGR"
    )


class MetricCell(BaseModel):
    """A single quantitative metric with a color-coded verdict for the UI."""

    label: str = Field(
        description="Human-readable label, e.g. 'P/E Ratio', 'ROIC', 'Insider Buying'"
    )
    value: str = Field(
        description="Formatted display value as a string, e.g. '28.5', '$210', "
        "'150%', '0.18x'. Always serialize as string for direct rendering."
    )
    verdict: Literal["good", "neutral", "bad"] = Field(
        description="Color-coded assessment of this specific metric. "
        "'good' = bullish/healthy/safe (renders green), "
        "'bad' = bearish/risky/distressed (renders red), "
        "'neutral' = mixed signal or no strong directional read (renders default)."
    )


class TechnicalMetrics(BaseModel):
    current_price: float = Field(..., description="Current trading price")
    support_level: Optional[float] = Field(None, description="Nearest support level")
    resistance_level: Optional[float] = Field(
        None, description="Nearest resistance level"
    )
    rsi: Optional[float] = Field(None, description="RSI (14) value")
    macd_signal: Optional[Literal["Bullish", "Bearish", "Neutral"]] = Field(
        None, description="MACD signal status"
    )
    moving_average_signals: Dict[str, Literal["Bullish", "Bearish", "Neutral"]] = Field(
        default_factory=dict,
        description="Signals for SMA 20, 50, 200 (e.g., {'sma_50': 'Bullish'})",
    )
    volume_analysis: Optional[Literal["High", "Low", "Neutral"]] = Field(
        None, description="Relative volume analysis"
    )
    trend: Literal["Uptrend", "Downtrend", "Sideways"] = Field(
        ..., description="Primary trend direction"
    )


class TechnicalAnalysis(BaseModel):
    signal: Literal["BUY", "SELL", "HOLD"] = Field(
        ..., description="Final trading signal based on technicals"
    )
    confidence: float = Field(
        ..., ge=0.0, le=1.0, description="Confidence score between 0.0 and 1.0"
    )
    metrics: TechnicalMetrics = Field(
        ..., description="Key technical indicators and price levels"
    )
    reasoning: str = Field(..., description="Concise analysis explaining the signal")


class FundamentalDetails(BaseModel):
    financial_health: Literal["Strong", "Weak", "Stable"] = Field(
        ..., description="Overall balance sheet health"
    )
    growth_trajectory: Literal["Accelerating", "Decelerating", "Stagnant"] = Field(
        ..., description="Revenue/Earnings growth trend"
    )
    valuation: Literal["Overvalued", "Undervalued", "Fair"] = Field(
        ..., description="Current valuation assessment"
    )
    # Specific Metrics for Visuals
    pe_ratio: Optional[float] = Field(None, description="Price to Earnings Ratio")
    pb_ratio: Optional[float] = Field(None, description="Price to Book Ratio")
    peg_ratio: Optional[float] = Field(
        None, description="Price/Earnings-to-Growth Ratio"
    )
    debt_to_equity: Optional[float] = Field(None, description="Debt to Equity Ratio")
    revenue_growth: Optional[float] = Field(None, description="YoY Revenue Growth %")
    profit_margin: Optional[float] = Field(None, description="Net Profit Margin %")
    dividend_yield: Optional[float] = Field(None, description="Dividend Yield %")

    # New Advanced Metrics (Moat/Efficiency)
    return_on_capital: Optional[float] = Field(
        None, description="Return on Invested Capital (ROIC) %"
    )
    free_cash_flow_yield: Optional[float] = Field(
        None, description="Free Cash Flow Yield %"
    )
    payout_ratio: Optional[float] = Field(None, description="Dividend Payout Ratio %")
    insider_ownership: Optional[float] = Field(None, description="Insider Ownership %")
    institutional_ownership: Optional[float] = Field(
        None, description="Institutional Ownership %"
    )
    short_interest_ratio: Optional[float] = Field(None, description="Days to Cover")

    # Risk Metrics (New)
    altman_z_score: Optional[float] = Field(
        None, description="Altman Z-Score (Bankruptcy)"
    )
    beneish_m_score: Optional[float] = Field(
        None, description="Beneish M-Score (Manipulation)"
    )
    return_on_capital_employed: Optional[float] = Field(None, description="ROCE %")
    interest_coverage: Optional[float] = Field(
        None, description="Interest Coverage Ratio"
    )
    days_sales_in_inventory: Optional[float] = Field(None, description="DSI (Days)")

    # User Requested Visuals
    ev_to_ebitda: Optional[float] = Field(
        None, description="Enterprise Value to EBITDA"
    )
    revenue_cagr_3y: Optional[float] = Field(None, description="3-Year Revenue CAGR %")
    net_income_cagr_3y: Optional[float] = Field(
        None, description="3-Year Net Income CAGR %"
    )


class FundamentalAnalysis(BaseModel):
    signal: Literal["BUY", "SELL", "HOLD"] = Field(
        ..., description="Final investment signal based on fundamentals"
    )
    confidence: float = Field(
        ..., ge=0.0, le=1.0, description="Confidence score between 0.0 and 1.0"
    )
    details: FundamentalDetails = Field(
        ..., description="Categorical assessment of health, growth, and valuation"
    )
    reasoning: str = Field(
        ..., description="Detailed financial analysis citing specific numbers"
    )


class SectorMetrics(BaseModel):
    sector_performance: str = Field(
        ...,
        description="Brief description of how the sector is performing (e.g., 'Leading Market')",
    )
    top_competitors: List[str] = Field(
        ..., description="List of top 3 direct competitors"
    )
    peer_comparison: Literal["Outperforming", "In-line", "Lagging"] = Field(
        ..., description="Relative performance vs peers"
    )


class SectorAnalysis(BaseModel):
    sector: str = Field(..., description="Name of the industry sector")
    signal: Literal["BULLISH", "BEARISH", "NEUTRAL"] = Field(
        ..., description="Sector outlook signal"
    )
    confidence: float = Field(
        ..., ge=0.0, le=1.0, description="Confidence score between 0.0 and 1.0"
    )
    metrics: SectorMetrics = Field(
        ..., description="Sector-specific key performance indicators"
    )
    reasoning: str = Field(
        ..., description="Analysis of sector trends and competitive positioning"
    )


class ManagementAnalysis(BaseModel):
    signal: Literal["BUY", "SELL", "HOLD"] = Field(
        ..., description="Governance signal: BUY=Visionary, SELL=Risky, HOLD=Stable"
    )
    confidence: float = Field(
        ..., ge=0.0, le=1.0, description="Confidence score between 0.0 and 1.0"
    )
    summary: str = Field(..., description="Executive summary of leadership capability")
    risks: List[str] = Field(
        default_factory=list,
        description="List of specific governance risks or scandals if any",
    )
    reasoning: str = Field(
        ..., description="Deep dive into management quality and track record"
    )


class PortfolioManagerOutput(BaseModel):
    """Output schema for the Aggregator (CIO) Agent."""

    final_signal: Literal["BUY", "SELL", "HOLD"] = Field(
        description="The final Buy/Sell/Hold decision"
    )
    confidence_score: float = Field(
        ...,
        ge=0.0,
        le=1.0,
        description="Confidence score between 0.0 and 1.0 (e.g., 0.85 for 85%). Do NOT use 0-100 scale.",
    )
    executive_summary: str = Field(
        description="High-level summary (2-3 sentences) for the dashboard header"
    )
    investment_thesis: str = Field(
        description="The 'Bull Case': key reasons to own this stock"
    )
    bear_case_risks: str = Field(
        description="The 'Bear Case': key risks and reasons to sell"
    )
    strategy_recommendation: str = Field(
        description="Actionable advice (e.g. 'Buy on dips to $200', 'Wait for earnings')"
    )
