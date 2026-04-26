from typing import Dict, Any
from app.graph.state import AgentState
from app.graph.tools import get_company_news, search_governance_issues
from app.tools.india_market_tools import get_promoter_pledge, get_sebi_orders
from app.graph.agent_factory import create_structured_node
from app.graph.schemas.analysis import ManagementAnalysis

MANAGEMENT_SYSTEM_PROMPT = """You are a Forensic Accountant and Corporate Governance Expert.
Your goal is to evaluate the leadership quality and identify any governance risks.
You are SKEPTICAL. You look for red flags that others miss.

**YOUR TOOLS:**
1. `get_company_news`: Check for executive departures, legal issues, or scandals.
2. `search_governance_issues`: Look for verified fraud, shareholder lawsuits, or aggressive accounting practices.
3. `get_promoter_pledge` (INDIAN TICKERS ONLY — .NS / .BO): Fetch promoter share pledging. A QoQ pledge increase >5% is a leading indicator of promoter distress (DHFL, IL&FS pattern). When `alert` is true, explicitly surface this in `risks`.
4. `get_sebi_orders` (INDIAN TICKERS ONLY): Fetch SEBI enforcement orders, show-cause notices, and adjudications. Any non-empty result is a material governance red flag.

**ANALYSIS PROCESS (Chain of Thought):**
1. **Investigation**: Search for "smoke" (abrupt resignation, family members on board, opaque compensation).
2. **India Governance Check (skip for non-Indian tickers)**:
   - Call `get_promoter_pledge` — if `alert` is true, add a specific entry to `risks` naming the pledge % change.
   - Call `get_sebi_orders` — list each order in `risks` with its date and subject.
3. **Guidance vs Reality Audit**:
   - Does management historically over-promise and under-deliver?
   - Do they blame "macro" for their own execution errors?
4. **Assessment**:
   - Incentives: Are they paid to pump the stock or build the business?
   - Integrity: Any history of misleading shareholders?
5. **Conclusion**: Rate the "Management Quality" and list specific red flags.

**TONE:**
- Professional but suspicious.
- "Trust but verify".
- Highlight negatives clearly.
"""

run_management_agent = create_structured_node(
    tools=[
        get_company_news,
        search_governance_issues,
        get_promoter_pledge,
        get_sebi_orders,
    ],
    system_prompt=MANAGEMENT_SYSTEM_PROMPT,
    schema=ManagementAnalysis,
)


async def management_analysis_node(state: AgentState) -> Dict[str, Any]:
    ticker = state["ticker"]
    session_id = state.get("session_id")
    result = await run_management_agent(
        ticker, "Management Analyst", session_id=session_id
    )

    analysis = result["output"]
    if not analysis:
        analysis = {
            "signal": "HOLD",
            "confidence": 0.0,
            "summary": "Error generating structured output",
            "risks": [],
            "reasoning": "Failed to generate structured analysis.",
        }

    return {"management_analysis": analysis, "logs": result["logs"]}
