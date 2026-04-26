"""CrewAI Flow for Thesis two-phase analysis pipeline.

Phase 1: Parallel data gathering (6 agents run concurrently)
Governance Gate: Deterministic veto check on M-Score / Z-Score
Phase 2: Sequential debate (Risk challenges Fundamental, Pre-Mortem, Lead PM)
"""

import asyncio
import json
from datetime import datetime
from typing import Dict, Any, Optional

from crewai.flow.flow import Flow, start, listen, router, and_

from app.graph.schemas.crewai_state import (
    CrewAIFlowState,
    Phase1Outputs,
    GovernanceCheckResult,
    DebateExchange,
)
from app.flows.governance import evaluate_governance
from app.flows.debate import (
    build_risk_challenge_prompt,
    build_fundamental_rebuttal_prompt,
    build_pre_mortem_prompt,
    build_lead_pm_verdict_prompt,
)
from app.core.log_stream import stream_manager
from app.graph.logger import AgentLogger


def _now() -> str:
    """Return current time as HH:MM:SS string."""
    return datetime.now().strftime("%H:%M:%S")


class EquityAnalysisFlow(Flow[CrewAIFlowState]):
    """Two-phase equity analysis flow with governance gate and debate."""

    # ------------------------------------------------------------------ #
    #  Helpers
    # ------------------------------------------------------------------ #

    def _get_logger(self, agent_name: str) -> AgentLogger:
        """Create an AgentLogger bound to the current session."""
        return AgentLogger(agent_name, session_id=self.state.session_id)

    def _broadcast_sync(self, message: dict):
        """Broadcast a message to the SSE stream (sync wrapper)."""
        if self.state.session_id:
            try:
                loop = asyncio.get_event_loop()
                if loop.is_running():
                    loop.create_task(
                        stream_manager.broadcast(self.state.session_id, message)
                    )
                else:
                    loop.run_until_complete(
                        stream_manager.broadcast(self.state.session_id, message)
                    )
            except RuntimeError:
                pass  # No event loop available

    def _run_async(self, coro):
        """Run an async coroutine from a sync Flow method."""
        try:
            loop = asyncio.get_event_loop()
            if loop.is_running():
                # We're inside an already-running loop (e.g. FastAPI),
                # use nest_asyncio or create a new thread
                import concurrent.futures
                with concurrent.futures.ThreadPoolExecutor() as pool:
                    future = pool.submit(asyncio.run, coro)
                    return future.result()
            else:
                return loop.run_until_complete(coro)
        except RuntimeError:
            return asyncio.run(coro)

    async def _run_phase1_agent(
        self, agent_runner, ticker: str, agent_name: str, session_id: str
    ) -> Dict[str, Any]:
        """Run a Phase 1 agent using the existing LangGraph node runners."""
        result = await agent_runner(ticker, agent_name, session_id=session_id)
        return result

    # ------------------------------------------------------------------ #
    #  Phase 1: Start
    # ------------------------------------------------------------------ #

    @start()
    def start_analysis(self):
        """Entry point: initialize state and emit Phase 1 start event."""
        self.state.status = "phase1"
        self.state.phase1 = Phase1Outputs(ticker=self.state.ticker)
        self._broadcast_sync({
            "type": "lifecycle",
            "timestamp": _now(),
            "agent": "Orchestrator",
            "content": "PHASE 1: Data Gathering -- 6 agents running in parallel",
            "phase": "phase1",
        })
        return self.state.ticker

    # ------------------------------------------------------------------ #
    #  Phase 1: Parallel agent execution (6 agents)
    # ------------------------------------------------------------------ #

    @listen(start_analysis)
    def run_fundamental(self, ticker):
        """Phase 1: Run Fundamental Analyst in parallel."""
        from app.graph.nodes.fundamental import run_fundamental_agent

        result = self._run_async(
            self._run_phase1_agent(
                run_fundamental_agent,
                self.state.ticker,
                "Fundamental Analyst",
                self.state.session_id,
            )
        )
        self.state.phase1.fundamental = result["output"]
        return result["output"]

    @listen(start_analysis)
    def run_technical(self, ticker):
        """Phase 1: Run Technical Analyst in parallel."""
        from app.graph.nodes.technical import run_technical_agent

        result = self._run_async(
            self._run_phase1_agent(
                run_technical_agent,
                self.state.ticker,
                "Technical Analyst",
                self.state.session_id,
            )
        )
        self.state.phase1.technical = result["output"]
        return result["output"]

    @listen(start_analysis)
    def run_quant(self, ticker):
        """Phase 1: Run Quant Analyst in parallel."""
        from app.graph.nodes.quant import run_quant_agent

        result = self._run_async(
            self._run_phase1_agent(
                run_quant_agent,
                self.state.ticker,
                "Quant Analyst",
                self.state.session_id,
            )
        )
        self.state.phase1.quant = result["output"]
        return result["output"]

    @listen(start_analysis)
    def run_sector(self, ticker):
        """Phase 1: Run Sector Analyst in parallel."""
        from app.graph.nodes.sector import run_sector_agent

        result = self._run_async(
            self._run_phase1_agent(
                run_sector_agent,
                self.state.ticker,
                "Sector Analyst",
                self.state.session_id,
            )
        )
        self.state.phase1.sector = result["output"]
        return result["output"]

    @listen(start_analysis)
    def run_management(self, ticker):
        """Phase 1: Run Management/Forensic Analyst in parallel."""
        from app.graph.nodes.management import run_management_agent

        result = self._run_async(
            self._run_phase1_agent(
                run_management_agent,
                self.state.ticker,
                "Management Analyst",
                self.state.session_id,
            )
        )
        self.state.phase1.management = result["output"]
        return result["output"]

    @listen(start_analysis)
    def run_risk_data(self, ticker):
        """Phase 1: Run Risk Analyst data gathering (no debate yet)."""
        from app.graph.nodes.risk_management import run_risk_agent

        result = self._run_async(
            self._run_phase1_agent(
                run_risk_agent,
                self.state.ticker,
                "Risk Analyst",
                self.state.session_id,
            )
        )
        self.state.phase1.risk = result["output"]
        return result["output"]

    # ------------------------------------------------------------------ #
    #  Governance Gate (after all Phase 1 agents complete)
    # ------------------------------------------------------------------ #

    @listen(and_(
        run_fundamental, run_technical, run_quant,
        run_sector, run_management, run_risk_data
    ))
    def phase1_complete(self):
        """All Phase 1 agents done. Prepare for governance gate."""
        self.state.status = "governance"
        self._broadcast_sync({
            "type": "lifecycle",
            "timestamp": _now(),
            "agent": "Orchestrator",
            "content": "PHASE 1 COMPLETE -- Running Governance Gate",
            "phase": "governance",
        })

        # Extract scores from fundamental output for governance check
        beneish = None
        altman = None
        fund = self.state.phase1.fundamental
        if fund and isinstance(fund, dict):
            details = fund.get("details", {})
            if isinstance(details, dict):
                beneish = details.get("beneish_m_score")
                altman = details.get("altman_z_score")

        self.state.governance = evaluate_governance(
            beneish_m_score=beneish,
            altman_z_score=altman,
        )
        return self.state.governance

    @router(phase1_complete)
    def governance_gate(self):
        """Route based on governance check result."""
        if self.state.governance and not self.state.governance.passed:
            self._broadcast_sync({
                "type": "lifecycle",
                "timestamp": _now(),
                "agent": "Governance Gate",
                "content": f"GOVERNANCE VETO: Analysis halted. Reasons: {json.dumps(self.state.governance.veto_reasons)}",
                "phase": "governance",
            })
            return "abort"
        return "proceed_to_debate"

    # ------------------------------------------------------------------ #
    #  ABORT terminal
    # ------------------------------------------------------------------ #

    @listen("abort")
    def handle_abort(self):
        """Terminal state: governance veto."""
        self.state.status = "vetoed"
        self.state.final_report = {
            "ticker": self.state.ticker,
            "final_signal": "ABORT",
            "overall_confidence": 0.0,
            "summary": None,
            "detailed_breakdown": {
                "technical": self.state.phase1.technical if self.state.phase1 else None,
                "fundamental": self.state.phase1.fundamental if self.state.phase1 else None,
                "sector": self.state.phase1.sector if self.state.phase1 else None,
                "management": self.state.phase1.management if self.state.phase1 else None,
                "quant": self.state.phase1.quant if self.state.phase1 else None,
                "risk": self.state.phase1.risk if self.state.phase1 else None,
            },
            "veto_reasons": self.state.governance.veto_reasons if self.state.governance else [],
            "investment_thesis": None,
            "bear_case_risks": None,
            "strategy_recommendation": None,
        }
        return self.state.final_report

    # ------------------------------------------------------------------ #
    #  Phase 2: Sequential Debate
    # ------------------------------------------------------------------ #

    @listen("proceed_to_debate")
    def start_debate(self):
        """Begin Phase 2: Sequential agent debate."""
        self.state.status = "phase2"
        self._broadcast_sync({
            "type": "lifecycle",
            "timestamp": _now(),
            "agent": "Orchestrator",
            "content": "PHASE 2: Agent Debate -- Sequential challenge-response",
            "phase": "phase2",
        })

        # --- Step 1: Risk Agent challenges Fundamental ---
        from app.graph.agent_factory import create_structured_node
        from app.graph.nodes.risk_management import RiskAnalysisOutput

        risk_challenge_prompt = build_risk_challenge_prompt(
            ticker=self.state.ticker,
            fundamental_output=self.state.phase1.fundamental,
            quant_output=self.state.phase1.quant,
            technical_output=self.state.phase1.technical,
        )

        run_risk_debate = create_structured_node(
            tools=[],
            system_prompt=risk_challenge_prompt,
            schema=RiskAnalysisOutput,
        )

        risk_result = self._run_async(
            run_risk_debate(
                self.state.ticker, "Risk Agent (Debate)", session_id=self.state.session_id
            )
        )
        risk_challenge_text = ""
        if risk_result["output"]:
            risk_challenge_text = json.dumps(risk_result["output"], default=str)
        self.state.debate_history.append(
            DebateExchange(agent="Risk Agent", role="challenge", content=risk_challenge_text)
        )

        # --- Step 2: Fundamental Agent rebuts ---
        from app.graph.schemas.analysis import FundamentalAnalysis

        rebuttal_prompt = build_fundamental_rebuttal_prompt(
            ticker=self.state.ticker,
            risk_challenge=risk_challenge_text,
            original_fundamental=self.state.phase1.fundamental,
        )

        run_fundamental_rebuttal = create_structured_node(
            tools=[],
            system_prompt=rebuttal_prompt,
            schema=FundamentalAnalysis,
        )

        rebuttal_result = self._run_async(
            run_fundamental_rebuttal(
                self.state.ticker,
                "Fundamental Analyst (Rebuttal)",
                session_id=self.state.session_id,
            )
        )
        rebuttal_text = ""
        if rebuttal_result["output"]:
            rebuttal_text = json.dumps(rebuttal_result["output"], default=str)
        self.state.debate_history.append(
            DebateExchange(agent="Fundamental Agent", role="rebuttal", content=rebuttal_text)
        )

        # --- Step 3: Pre-Mortem Agent ---
        pre_mortem_prompt = build_pre_mortem_prompt(
            ticker=self.state.ticker,
            fundamental_output=self.state.phase1.fundamental,
            risk_challenge=risk_challenge_text,
            fundamental_rebuttal=rebuttal_text,
            quant_output=self.state.phase1.quant,
            technical_output=self.state.phase1.technical,
            management_output=self.state.phase1.management,
            sector_output=self.state.phase1.sector,
        )

        run_pre_mortem = create_structured_node(
            tools=[],
            system_prompt=pre_mortem_prompt,
            schema=RiskAnalysisOutput,
        )

        pre_mortem_result = self._run_async(
            run_pre_mortem(
                self.state.ticker,
                "Pre-Mortem Assessor",
                session_id=self.state.session_id,
            )
        )
        pre_mortem_text = ""
        if pre_mortem_result["output"]:
            pre_mortem_text = json.dumps(pre_mortem_result["output"], default=str)
        self.state.debate_history.append(
            DebateExchange(agent="Pre-Mortem Agent", role="pre_mortem", content=pre_mortem_text)
        )

        # --- Step 4: Lead PM Verdict ---
        from app.graph.schemas.analysis import PortfolioManagerOutput

        verdict_prompt = build_lead_pm_verdict_prompt(
            ticker=self.state.ticker,
            fundamental_output=self.state.phase1.fundamental,
            risk_challenge=risk_challenge_text,
            fundamental_rebuttal=rebuttal_text,
            pre_mortem=pre_mortem_text,
            quant_output=self.state.phase1.quant,
            technical_output=self.state.phase1.technical,
            management_output=self.state.phase1.management,
            sector_output=self.state.phase1.sector,
            risk_data=self.state.phase1.risk,
        )

        run_lead_pm = create_structured_node(
            tools=[],
            system_prompt=verdict_prompt,
            schema=PortfolioManagerOutput,
        )

        verdict_result = self._run_async(
            run_lead_pm(
                self.state.ticker,
                "Lead Portfolio Manager",
                session_id=self.state.session_id,
            )
        )
        verdict_output = verdict_result["output"]
        if not verdict_output:
            verdict_output = {
                "final_signal": "HOLD",
                "confidence_score": 0.0,
                "executive_summary": "Error generating verdict.",
                "investment_thesis": "N/A",
                "bear_case_risks": "N/A",
                "strategy_recommendation": "Review logs.",
            }
        self.state.debate_history.append(
            DebateExchange(
                agent="Lead PM", role="verdict",
                content=json.dumps(verdict_output, default=str),
            )
        )

        # --- Build final report in same format as LangGraph aggregator ---
        self.state.status = "completed"
        self.state.final_report = {
            "ticker": self.state.ticker,
            "final_signal": verdict_output.get("final_signal", "HOLD"),
            "overall_confidence": verdict_output.get("confidence_score", 0.0),
            "summary": verdict_output.get("executive_summary", ""),
            "detailed_breakdown": {
                "technical": self.state.phase1.technical,
                "fundamental": self.state.phase1.fundamental,
                "sector": self.state.phase1.sector,
                "management": self.state.phase1.management,
                "quant": self.state.phase1.quant,
                "risk": risk_result["output"] if risk_result["output"] else self.state.phase1.risk,
            },
            "investment_thesis": verdict_output.get("investment_thesis"),
            "bear_case_risks": verdict_output.get("bear_case_risks"),
            "strategy_recommendation": verdict_output.get("strategy_recommendation"),
            "debate_history": [ex.model_dump() for ex in self.state.debate_history],
            "veto_reasons": None,
        }

        self._broadcast_sync({
            "type": "lifecycle",
            "timestamp": _now(),
            "agent": "Orchestrator",
            "content": "PHASE 2 COMPLETE -- Final verdict issued",
            "phase": "completed",
        })

        return self.state.final_report
