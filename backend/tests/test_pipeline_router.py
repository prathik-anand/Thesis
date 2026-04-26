"""Tests for the pipeline router (feature flag routing)."""

import pytest
from unittest.mock import patch
from app.services.pipeline_router import get_pipeline_runner


class TestPipelineRouter:
    """Tests for get_pipeline_runner function."""

    @patch("app.services.pipeline_router.get_settings")
    def test_default_returns_langgraph(self, mock_settings):
        """Default PIPELINE_ENGINE returns langgraph runner."""
        mock_settings.return_value.PIPELINE_ENGINE = "langgraph"
        runner_type = get_pipeline_runner()
        assert runner_type == "langgraph"

    @patch("app.services.pipeline_router.get_settings")
    def test_crewai_setting_returns_crewai(self, mock_settings):
        """PIPELINE_ENGINE=crewai returns crewai runner."""
        mock_settings.return_value.PIPELINE_ENGINE = "crewai"
        runner_type = get_pipeline_runner()
        assert runner_type == "crewai"

    @patch("app.services.pipeline_router.get_settings")
    def test_invalid_value_raises(self, mock_settings):
        """Invalid PIPELINE_ENGINE value raises ValueError."""
        mock_settings.return_value.PIPELINE_ENGINE = "invalid"
        with pytest.raises(ValueError, match="Unknown pipeline engine"):
            get_pipeline_runner()
