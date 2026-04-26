"""Pydantic state schemas for the CrewAI Flow pipeline."""

from pydantic import BaseModel, Field
from typing import Optional, Literal, Dict, Any, List


class Phase1Outputs(BaseModel):
    """Accumulated outputs from all Phase 1 (parallel) agents."""
    ticker: str
    quant: Optional[Dict[str, Any]] = None
    technical: Optional[Dict[str, Any]] = None
    fundamental: Optional[Dict[str, Any]] = None
    sector: Optional[Dict[str, Any]] = None
    management: Optional[Dict[str, Any]] = None
    risk: Optional[Dict[str, Any]] = None


class GovernanceCheckResult(BaseModel):
    """Result of the deterministic governance gate evaluation."""
    passed: bool
    veto_reasons: List[Dict[str, Any]] = Field(default_factory=list)
    altman_z_score: Optional[float] = None
    beneish_m_score: Optional[float] = None


class VetoResponse(BaseModel):
    """Response returned when governance gate vetoes the analysis."""
    signal: Literal["ABORT"] = "ABORT"
    ticker: str
    veto_reasons: List[Dict[str, Any]]
    phase1_summary: Optional[str] = None


class DebateExchange(BaseModel):
    """A single exchange in the Phase 2 debate."""
    agent: str
    role: str  # "challenge", "rebuttal", "pre_mortem", "verdict"
    content: str


class CrewAIFlowState(BaseModel):
    """Top-level state for the CrewAI Flow pipeline."""
    ticker: str = ""
    session_id: str = ""
    phase1: Optional[Phase1Outputs] = None
    governance: Optional[GovernanceCheckResult] = None
    debate_history: List[DebateExchange] = Field(default_factory=list)
    final_report: Optional[Dict[str, Any]] = None
    logs: List[str] = Field(default_factory=list)
    status: Literal[
        "starting", "phase1", "governance", "phase2", "completed", "vetoed"
    ] = "starting"
