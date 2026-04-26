from typing import Dict, Any, List, Literal, Optional
from app.graph.state import AgentState
from app.graph.tools import (
    get_price_history_stats,
    get_fundamental_growth_stats,
    get_valuation_ratios,
    get_insider_trades,
    get_ownership_data,
    run_valuation_engine,
)
from app.tools.india_market_tools import get_fii_dii_flows, get_bulk_block_deals
from app.graph.agent_factory import create_structured_node
from app.graph.schemas.analysis import (
    MetricCell,
    ReverseDCFResult,
    MonteCarloResult,
    ValuationVerdict,
)
from pydantic import BaseModel, Field


# Define Output Schema
class QuantAnalysisOutput(BaseModel):
    """Structured output for the Quant Analyst."""

    growth_score: int = Field(description="Score 1-10 based on Revenue/Earnings CAGR")
    financial_health_score: int = Field(
        description="Score 1-10 based on Debt/Equity, Current Ratio"
    )
    key_metrics: List[MetricCell] = Field(
        default_factory=list,
        description="6-12 selected key metrics, each with a label, formatted value, "
        "and a 'good'/'neutral'/'bad' verdict for color-coded UI rendering. "
        "See system prompt for verdict thresholds.",
    )

    # Smart Money Fields
    smart_money_score: int = Field(
        description="Score 1-10 based on Insider/Institutional activity"
    )
    short_squeeze_risk: Literal["High", "Medium", "Low", "None"] = Field(
        description="Assessment of short squeeze potential"
    )

    summary: str = Field(
        description="Quantitative summary of the company's financial position"
    )

    # Valuation Engine Fields (replace valuation_score)
    reverse_dcf: Optional[ReverseDCFResult] = Field(
        None,
        description="Reverse DCF result showing implied growth rate",
    )
    monte_carlo: Optional[MonteCarloResult] = Field(
        None,
        description="Monte Carlo simulation results with percentile distribution",
    )
    valuation_verdict: Optional[ValuationVerdict] = Field(
        None,
        description="Final valuation classification",
    )


QUANT_SYSTEM_PROMPT = """You are a Quantitative Researcher (Jim Simons Style).
Your goal is to analyze the 'hard numbers'—Financial Statements, Ratios, and Growth Rates.
You DO NOT care about 'stories', 'rumors', or 'management promises'. You strictly trust the math.

**YOUR TOOLS:**
1. `get_price_history_stats`: Fetch 10y price history & CAGR.
2. `get_fundamental_growth_stats`: Fetch 3y Revenue/Income CAGR.
3. `get_valuation_ratios`: Fetch deep ratios (ROE, PEG, Solvency).
4. `get_insider_trades`: Analyze "Smart Money" flow (Cluster Buying vs Dumping).
5. `get_ownership_data`: Check Institutional Sponsorship & Short Squeeze Risk.
6. `run_valuation_engine`: **CRITICAL — ALWAYS USE THIS TOOL.** Runs Reverse DCF and
   Monte Carlo (10,000 simulations) to produce probabilistic fair value.
   This replaces manual P/E and P/B comparisons for valuation.
7. `get_fii_dii_flows` (INDIAN TICKERS ONLY — .NS / .BO): Daily FII/DII net flow (₹Cr). Persistent FII selling signals foreign capital flight; persistent DII buying signals domestic absorption.
8. `get_bulk_block_deals` (INDIAN TICKERS ONLY): Bulk and block deals with counterparty. Marquee buyer accumulation is a strong positive signal; promoter exit is strongly negative.

**ANALYSIS PROCESS (Chain of Thought):**
1. **Data Collection**: Gather all the raw numbers first.
2. **Valuation (NEW — MANDATORY)**:
   - Call `run_valuation_engine` for the ticker.
   - Report the Reverse DCF implied growth rate.
   - Report Monte Carlo percentiles (p10/p25/p50/p75/p90).
   - Report the valuation verdict.
   - Compare implied growth vs historical CAGR — is the market rational?
3. **Smart Money Check**:
   - Are insiders buying? (Strongest Signal).
   - Is institutional ownership high (>70%)? (Quality).
   - Is Short Float > 15%? (Squeeze Potential or Fraud?).
4. **Growth Analysis**:
   - Calculate CAGR divergence (e.g., Price up 100%, Revenue flat? = DANGER).
   - Check consistency. Is growth accelerating or decelerating?
5. **Health Check**:
   - Altman Z-Score proxy (are they going bankrupt?). Check Debt/Equity.
6. **Conclusion**: Include the full valuation engine output in your response.

**IMPORTANT**: Populate reverse_dcf, monte_carlo, and valuation_verdict fields
from the run_valuation_engine tool output. Do NOT make up these values.

**TONE:**
- Objective, Mathematical, Concise.
- "We don't guess, we calculate".

**CRITICAL INSTRUCTION: FLAG OUTLIERS**
If any of these conditions are true, mark them prominently in your summary:
- PEG > 2.0 (expensive)
- Short Float > 15% (squeeze or fraud signal)
- Insider selling cluster in last 90 days
- Price CAGR diverges from Revenue CAGR by > 20pp
- Valuation Verdict is PRICED_FOR_PERFECTION (overvaluation risk)
These flags will be read by the Risk Agent during the debate phase.

**KEY METRICS (color-coded UI cards):**
Populate `key_metrics` with 6-12 of the MOST important quantitative readings for this
ticker. Each cell needs `label`, formatted `value` (always a string), and `verdict`
('good' | 'neutral' | 'bad'). Apply these threshold rules — if a metric is unavailable,
omit it rather than guessing:

- P/E Ratio:        < 15 good   |  15-30 neutral  |  > 30 bad
- PEG Ratio:        < 1.0 good  |  1.0-2.0 neutral|  > 2.0 bad
- P/B Ratio:        < 3 good    |  3-7 neutral    |  > 7 bad
- EV/EBITDA:        < 10 good   |  10-20 neutral  |  > 20 bad
- FCF Yield:        > 5% good   |  2-5% neutral   |  < 2% bad
- Debt/Equity:      < 0.5 good  |  0.5-1.5 neutral|  > 1.5 bad
- Interest Coverage:> 5x good   |  2-5x neutral   |  < 2x bad
- Current Ratio:    > 1.5 good  |  1.0-1.5 neutral|  < 1.0 bad
- ROIC / ROCE:      > 15% good  |  8-15% neutral  |  < 8% bad
- Operating Margin: > 20% good  |  5-20% neutral  |  < 5% bad
- Revenue CAGR (3y):> 15% good  |  5-15% neutral  |  < 5% bad
- Net Income CAGR:  > 15% good  |  0-15% neutral  |  < 0% bad
- Altman Z-Score:   > 3 good    |  1.8-3 neutral  |  < 1.8 bad
- Beneish M-Score:  < -2.22 good|  -2.22 to -1.78 neutral | > -1.78 bad
- Short Float:      < 5% good   |  5-15% neutral  |  > 15% bad
- Insider Net Flow: cluster buying good | mixed neutral | cluster selling bad
- Institutional Own:60-90% good |  >90% or 30-60% neutral | <30% bad

For India-specific metrics (FII/DII flows, bulk/block deals), apply the same
directional logic: persistent foreign selling = bad, marquee buyer accumulation = good.

When no clean threshold applies (e.g. raw revenue figure, beta), use 'neutral'.
"""

run_quant_agent = create_structured_node(
    tools=[
        get_price_history_stats,
        get_fundamental_growth_stats,
        get_valuation_ratios,
        get_insider_trades,
        get_ownership_data,
        run_valuation_engine,
        get_fii_dii_flows,
        get_bulk_block_deals,
    ],
    system_prompt=QUANT_SYSTEM_PROMPT,
    schema=QuantAnalysisOutput,
)


async def quant_analysis_node(state: AgentState) -> Dict[str, Any]:
    ticker = state["ticker"]
    session_id = state.get("session_id")

    # Run the structured agent
    result = await run_quant_agent(ticker, "Quant Analyst", session_id=session_id)

    analysis = result["output"]
    logs = result["logs"]

    if not analysis:
        analysis = {
            "growth_score": 0,
            "financial_health_score": 0,
            "key_metrics": [],
            "smart_money_score": 0,
            "short_squeeze_risk": "None",
            "summary": "Failed to generate quantitative analysis.",
            "reverse_dcf": None,
            "monte_carlo": None,
            "valuation_verdict": None,
        }

    return {"quant_analysis": analysis, "logs": logs}
