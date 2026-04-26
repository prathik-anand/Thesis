"""Tests for the deterministic governance gate evaluator."""

import pytest
from app.flows.governance import evaluate_governance
from app.graph.schemas.crewai_state import GovernanceCheckResult


class TestGovernanceEvaluator:
    """Tests for evaluate_governance function."""

    def test_healthy_company_passes(self):
        """Company with good scores passes governance."""
        result = evaluate_governance(
            beneish_m_score=-2.5,
            altman_z_score=3.5,
        )
        assert result.passed is True
        assert result.veto_reasons == []
        assert result.beneish_m_score == -2.5
        assert result.altman_z_score == 3.5

    def test_high_beneish_triggers_veto(self):
        """Beneish M-Score above -1.78 indicates manipulation."""
        result = evaluate_governance(
            beneish_m_score=-1.2,
            altman_z_score=3.5,
        )
        assert result.passed is False
        assert len(result.veto_reasons) >= 1
        assert any(r["metric"] == "beneish_m_score" for r in result.veto_reasons)

    def test_low_altman_triggers_veto(self):
        """Altman Z-Score below 1.8 indicates financial distress."""
        result = evaluate_governance(
            beneish_m_score=-2.5,
            altman_z_score=1.4,
        )
        assert result.passed is False
        assert len(result.veto_reasons) >= 1
        assert any(r["metric"] == "altman_z_score" for r in result.veto_reasons)

    def test_both_bad_triggers_veto_with_two_reasons(self):
        """Both scores bad produces two veto reasons."""
        result = evaluate_governance(
            beneish_m_score=-1.2,
            altman_z_score=1.4,
        )
        assert result.passed is False
        assert len(result.veto_reasons) == 2

    def test_borderline_beneish_passes(self):
        """Exactly -1.78 is the threshold boundary (inclusive pass)."""
        result = evaluate_governance(
            beneish_m_score=-1.78,
            altman_z_score=3.0,
        )
        assert result.passed is True

    def test_borderline_altman_passes(self):
        """Exactly 1.8 is the threshold boundary (inclusive pass)."""
        result = evaluate_governance(
            beneish_m_score=-2.0,
            altman_z_score=1.8,
        )
        assert result.passed is True

    def test_missing_scores_passes_with_defaults(self):
        """When scores are None (data unavailable), pass by default."""
        result = evaluate_governance(
            beneish_m_score=None,
            altman_z_score=None,
        )
        assert result.passed is True
        assert result.veto_reasons == []

    def test_result_is_correct_type(self):
        """evaluate_governance returns GovernanceCheckResult."""
        result = evaluate_governance(
            beneish_m_score=-2.5,
            altman_z_score=3.5,
        )
        assert isinstance(result, GovernanceCheckResult)
