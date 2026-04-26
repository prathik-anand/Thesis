"""Deterministic governance gate evaluator.

This module contains pure functions (no LLM calls) that evaluate
quantitative thresholds for the governance veto gate. The gate
enforces hard-stop rules that cannot be overridden by agent reasoning.
"""

from typing import Optional
from app.graph.schemas.crewai_state import GovernanceCheckResult


# Thresholds from FDD:
# Beneish M-Score > -1.78 => likely earnings manipulation
# Altman Z-Score < 1.8 => financial distress
BENEISH_THRESHOLD = -1.78
ALTMAN_THRESHOLD = 1.8


def evaluate_governance(
    beneish_m_score: Optional[float],
    altman_z_score: Optional[float],
) -> GovernanceCheckResult:
    """Evaluate governance thresholds and return pass/veto result.

    Args:
        beneish_m_score: Beneish M-Score (< -1.78 is healthy).
            None if data unavailable (defaults to pass).
        altman_z_score: Altman Z-Score (> 1.8 is healthy).
            None if data unavailable (defaults to pass).

    Returns:
        GovernanceCheckResult with passed=True if all checks pass,
        or passed=False with specific veto reasons if any threshold
        is breached.
    """
    veto_reasons = []

    if beneish_m_score is not None and beneish_m_score > BENEISH_THRESHOLD:
        veto_reasons.append({
            "metric": "beneish_m_score",
            "value": beneish_m_score,
            "threshold": BENEISH_THRESHOLD,
            "interpretation": (
                f"Score {beneish_m_score} above {BENEISH_THRESHOLD} "
                "indicates likely earnings manipulation"
            ),
        })

    if altman_z_score is not None and altman_z_score < ALTMAN_THRESHOLD:
        veto_reasons.append({
            "metric": "altman_z_score",
            "value": altman_z_score,
            "threshold": ALTMAN_THRESHOLD,
            "interpretation": (
                f"Score {altman_z_score} below {ALTMAN_THRESHOLD} "
                "indicates financial distress"
            ),
        })

    return GovernanceCheckResult(
        passed=len(veto_reasons) == 0,
        veto_reasons=veto_reasons,
        altman_z_score=altman_z_score,
        beneish_m_score=beneish_m_score,
    )
