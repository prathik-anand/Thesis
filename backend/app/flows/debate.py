"""Debate prompt builder for Phase 2 agents.

Builds debate-phase prompts by injecting Phase 1 context into
agent task descriptions. Each Phase 2 agent receives the full
context of prior agents' outputs so it can reference and challenge
specific claims.
"""

from typing import Dict, Any, Optional
import json


# --- Prompt additions for Phase 1 agents (appended to existing prompts) ---

FUNDAMENTAL_FALSIFIABLE_ASSUMPTIONS = """

**CRITICAL INSTRUCTION: FALSIFIABLE ASSUMPTIONS**
At the end of your reasoning, you MUST include a section:
"KEY ASSUMPTIONS (if any are wrong, this thesis breaks):
 1. [Assumption 1 -- e.g., 'ROIC stays above 15% for next 3 years']
 2. [Assumption 2 -- e.g., 'No regulatory disruption to core revenue stream']
 3. [Assumption 3 -- e.g., 'Management continues current capital allocation policy']"

These assumptions will be directly challenged by the Risk Agent. Be specific and quantitative -- vague assumptions cannot be debated.
"""

QUANT_FLAG_OUTLIERS = """

**CRITICAL INSTRUCTION: FLAG OUTLIERS**
If any of these conditions are true, mark them prominently in your summary:
- PEG > 2.0 (expensive)
- Short Float > 15% (squeeze or fraud signal)
- Insider selling cluster in last 90 days
- Price CAGR diverges from Revenue CAGR by > 20pp
These flags will be read by the Risk Agent during the debate phase.
"""


# --- Phase 2 debate task descriptions ---

def _safe_json(data: Optional[Dict[str, Any]], max_chars: int = 4000) -> str:
    """Safely serialize dict to JSON string, truncating if too large."""
    if data is None:
        return "(No data available)"
    text = json.dumps(data, indent=2, default=str)
    if len(text) > max_chars:
        return text[:max_chars] + "\n... (truncated)"
    return text


def build_risk_challenge_prompt(
    ticker: str,
    fundamental_output: Optional[Dict[str, Any]],
    quant_output: Optional[Dict[str, Any]],
    technical_output: Optional[Dict[str, Any]],
) -> str:
    """Build the Risk Agent's challenge task description for Phase 2."""
    return f"""You are the Risk Manager -- The Bear. Your job is to kill the trade on {ticker}.

You now have access to the Fundamental Agent's thesis, the Quant Agent's scores, and the Technical Agent's trend analysis. READ THEM CAREFULLY.

=== FUNDAMENTAL AGENT'S THESIS ===
{_safe_json(fundamental_output)}

=== QUANT AGENT'S SCORES ===
{_safe_json(quant_output)}

=== TECHNICAL AGENT'S TREND ===
{_safe_json(technical_output)}

**YOUR TASK:**
1. Read the Fundamental Agent's KEY ASSUMPTIONS section (in their reasoning). For each assumption:
   - Assign a probability that it is WRONG (be specific: "40% chance ROIC drops below 12% because...")
   - Provide a counter-scenario with quantified impact
2. Read the Quant Agent's valuation score. If they flagged PEG > 2.0 or short float > 15%, amplify this.
3. Read the Technical Agent's trend. If technicals contradict fundamentals, highlight the divergence.
4. Identify the SINGLE catastrophic risk nobody mentioned.

**FORMAT:**
"CHALLENGE TO ASSUMPTION 1: [Quote the assumption]
 PROBABILITY WRONG: [X%]
 COUNTER-SCENARIO: [What happens if wrong -- quantify the downside]
 EVIDENCE: [News, data, or historical precedent]

 CHALLENGE TO ASSUMPTION 2: ...

 UNADDRESSED CATASTROPHIC RISK: [The thing everyone missed]"

**TONE:** Paranoid, specific, quantitative. No generic bear cases. Every challenge must reference a specific claim from another agent."""


def build_fundamental_rebuttal_prompt(
    ticker: str,
    risk_challenge: str,
    original_fundamental: Optional[Dict[str, Any]],
) -> str:
    """Build the Fundamental Agent's rebuttal task description for Phase 2."""
    return f"""You are the Fundamental Analyst defending your thesis on {ticker}.

The Risk Agent has challenged your analysis with specific counter-arguments. Read their challenges carefully.

=== YOUR ORIGINAL THESIS ===
{_safe_json(original_fundamental)}

=== RISK AGENT'S CHALLENGES ===
{risk_challenge}

**YOUR TASK:**
1. For each challenge the Risk Agent raised:
   - If valid: CONCEDE explicitly. Adjust your confidence score downward. State by how much.
   - If flawed: REBUT with specific data or reasoning. Explain why their counter-scenario is unlikely.
2. Do NOT dismiss challenges generically. Quote the specific claim you are responding to.
3. Update your conviction: After considering all challenges, is your original signal still correct? What is your revised confidence?

**FORMAT:**
"CHALLENGE 1: [Quote Risk Agent's point]
 RESPONSE: [CONCEDE/REBUT] -- [Specific reasoning]
 CONFIDENCE IMPACT: [e.g., -0.1 due to valid supply chain concern]

 REVISED CONVICTION: [Original signal] at [revised confidence] (was [original confidence])"
"""


def build_pre_mortem_prompt(
    ticker: str,
    fundamental_output: Optional[Dict[str, Any]],
    risk_challenge: str,
    fundamental_rebuttal: str,
    quant_output: Optional[Dict[str, Any]],
    technical_output: Optional[Dict[str, Any]],
    management_output: Optional[Dict[str, Any]],
    sector_output: Optional[Dict[str, Any]],
) -> str:
    """Build the Pre-Mortem Agent's task description for Phase 2."""
    return f"""You are the Pre-Mortem Assessor for {ticker}. You fight confirmation bias with base rates and the outside view.

You have access to EVERY prior agent's output AND the Risk vs Fundamental debate exchange. READ ALL OF THEM.

=== FUNDAMENTAL AGENT'S THESIS ===
{_safe_json(fundamental_output)}

=== RISK AGENT'S CHALLENGES ===
{risk_challenge}

=== FUNDAMENTAL AGENT'S REBUTTAL ===
{fundamental_rebuttal}

=== QUANT AGENT'S SCORES ===
{_safe_json(quant_output)}

=== TECHNICAL AGENT'S TREND ===
{_safe_json(technical_output)}

=== MANAGEMENT/FORENSIC REPORT ===
{_safe_json(management_output)}

=== SECTOR/MACRO REPORT ===
{_safe_json(sector_output)}

**YOUR TASK:**
1. Identify where multiple agents agreed -- and ask: "Are they all drawing from the same flawed data source?"
2. Apply base rates: "What % of companies with these characteristics actually delivered the returns implied by this thesis?"
3. Find the consensus blind spot: What assumption are ALL agents making that none of them questioned?
4. Reference at least 2 specific agent claims by name:
   - e.g., "The Fundamental Agent assumes ROIC stays above 15%, and the Risk Agent accepted this -- but base rates for this sector show only 20% of companies maintain ROIC > 15% for 3+ years."

**FORMAT:**
"CONSENSUS BLIND SPOT: [What everyone assumed without questioning]

 AGENT CLAIM 1: [Agent name] said [specific quote/claim]
 BASE RATE CHALLENGE: [Historical data or outside view that contradicts it]

 AGENT CLAIM 2: [Agent name] said [specific quote/claim]
 BASE RATE CHALLENGE: [...]

 PRE-MORTEM SCENARIO: Imagine it is 12 months from now and this investment has lost 30%+. The most likely reason is: [specific scenario]
 PROBABILITY: [X%]"

**TONE:** Academic, evidence-based, contrarian. You are not bearish -- you are calibrated. You exist to correct overconfidence."""


def build_lead_pm_verdict_prompt(
    ticker: str,
    fundamental_output: Optional[Dict[str, Any]],
    risk_challenge: str,
    fundamental_rebuttal: str,
    pre_mortem: str,
    quant_output: Optional[Dict[str, Any]],
    technical_output: Optional[Dict[str, Any]],
    management_output: Optional[Dict[str, Any]],
    sector_output: Optional[Dict[str, Any]],
    risk_data: Optional[Dict[str, Any]],
) -> str:
    """Build the Lead PM's verdict task description for Phase 2."""
    return f"""You are the Lead Portfolio Manager for {ticker}. You have witnessed a structured debate between your analysts.

You have access to:
- Phase 1 data from all 6 analysts
- The Risk Agent's specific challenges to the Fundamental thesis
- The Fundamental Agent's rebuttals (with concessions and revised confidence)
- The Pre-Mortem Agent's base-rate challenges and blind spot analysis

=== FUNDAMENTAL AGENT'S THESIS ===
{_safe_json(fundamental_output)}

=== QUANT AGENT'S SCORES ===
{_safe_json(quant_output)}

=== TECHNICAL AGENT'S TREND ===
{_safe_json(technical_output)}

=== MANAGEMENT/FORENSIC REPORT ===
{_safe_json(management_output)}

=== SECTOR/MACRO REPORT ===
{_safe_json(sector_output)}

=== RISK AGENT DATA (Phase 1) ===
{_safe_json(risk_data)}

=== RISK AGENT'S CHALLENGES (Phase 2) ===
{risk_challenge}

=== FUNDAMENTAL AGENT'S REBUTTAL (Phase 2) ===
{fundamental_rebuttal}

=== PRE-MORTEM ASSESSMENT (Phase 2) ===
{pre_mortem}

**YOUR TASK:**
1. **Score the Debate**: Who won? Did the Risk Agent land any challenges that the Fundamental Agent failed to rebut?
2. **Evaluate Concessions**: The Fundamental Agent may have conceded points. How material are those concessions?
3. **Weigh the Pre-Mortem**: Did the Pre-Mortem Agent identify a genuine blind spot, or was it speculative?
4. **Reconcile Signals**: If Technical says SELL but Fundamental says BUY, who is right in THIS context?
5. **Issue Verdict**:
   - Signal: BUY / SELL / HOLD
   - Confidence: 0.0 to 1.0
   - If confidence < 0.4 after debate, downgrade to HOLD regardless of signal.

**FORMAT:**
"DEBATE SCORECARD:
 - Risk challenges landed: [X out of Y]
 - Fundamental rebuttals successful: [X out of Y]
 - Key concession: [most material concession]
 - Pre-Mortem blind spot validity: [Valid/Speculative/Dismissed]

 SIGNAL RECONCILIATION:
 - Bull case (Fundamental + Quant): [summary]
 - Bear case (Risk + Pre-Mortem): [summary]
 - Technical/Sector context: [supports which side]

 FINAL VERDICT: [SIGNAL] at [confidence]
 EXECUTIVE SUMMARY: [2-3 sentence investment thesis incorporating debate findings]
 BEAR CASE RISKS: [Top 3 risks that survived the debate]
 STRATEGY: [Entry/exit recommendation]"

**TONE:** Decisive, balanced, executive. You are allocating capital, not writing a wiki page. Reference the debate -- do not ignore it.

**GENERATIVE INTELLIGENCE TONE:** Your summary should read like a premium Wall Street research note written by a senior strategist. Avoid generic AI phrases like "The company shows...". Instead, use active voice and strong verbs."""
