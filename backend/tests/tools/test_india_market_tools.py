"""
Unit tests for India-specific market data tools (EQU-1).

Covers:
  - Ticker detection (is_indian_ticker)
  - Pydantic schema validation
  - Promoter pledge alert threshold (> 5% QoQ)
  - Tool behavior with mocked httpx / settings
  - Graceful degradation when TRENDLYNE_API_KEY is absent
  - Graceful error for non-Indian tickers
"""

from __future__ import annotations

import json
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest
from pydantic import ValidationError

from app.graph.schemas.india_data import (
    FIIDIIFlow,
    PromoterPledge,
)
from app.tools.india_market_tools import (
    get_bulk_block_deals,
    get_fii_dii_flows,
    get_promoter_pledge,
    get_sebi_orders,
)
from app.utils.ticker_utils import is_indian_ticker, normalize_indian_ticker


FIXTURES_DIR = Path(__file__).parent.parent / "fixtures" / "india"


def load_fixture(name: str) -> dict:
    return json.loads((FIXTURES_DIR / name).read_text())


# ------------------- Ticker Detection ---------------------------------


def test_is_indian_ticker_nse():
    assert is_indian_ticker("RELIANCE.NS") is True


def test_is_indian_ticker_bse_symbolic():
    assert is_indian_ticker("RELIANCE.BO") is True


def test_is_indian_ticker_bse_numeric_suffixed():
    assert is_indian_ticker("500325.BO") is True


def test_is_indian_ticker_bse_numeric_bare():
    # Bare 6-digit BSE security code should also be recognized.
    assert is_indian_ticker("500325") is True


def test_is_indian_ticker_us_rejected():
    assert is_indian_ticker("AAPL") is False


def test_is_indian_ticker_empty():
    assert is_indian_ticker("") is False


def test_is_indian_ticker_none():
    assert is_indian_ticker(None) is False  # type: ignore[arg-type]


def test_is_indian_ticker_case_insensitive():
    assert is_indian_ticker("reliance.ns") is True


def test_normalize_strips_suffix():
    assert normalize_indian_ticker("RELIANCE.NS") == "RELIANCE"
    assert normalize_indian_ticker("500325.BO") == "500325"
    assert normalize_indian_ticker("RELIANCE") == "RELIANCE"


# ------------------- Pydantic Schema Validation -----------------------


def test_promoter_pledge_alert_triggers_above_5pct():
    pledge = PromoterPledge(current=45.0, prev=38.0, change=7.0, alert=True)
    assert pledge.alert is True


def test_promoter_pledge_no_alert_below_5pct():
    pledge = PromoterPledge(current=40.0, prev=37.0, change=3.0, alert=False)
    assert pledge.alert is False


def test_fii_dii_flow_rejects_missing_fields():
    with pytest.raises(ValidationError):
        # missing dii_net_crore and net_institutional_crore
        FIIDIIFlow(date="2024-01-01", fii_net_crore=100.0)  # type: ignore[call-arg]


def test_fii_dii_flow_accepts_full_payload():
    flow = FIIDIIFlow(
        date="2024-01-01",
        fii_net_crore=100.0,
        dii_net_crore=-50.0,
        net_institutional_crore=50.0,
    )
    assert flow.net_institutional_crore == 50.0


# ------------------- Helpers for HTTP mocking -------------------------


def _mock_settings_with_key(key: str | None = "test-key"):
    return SimpleNamespace(TRENDLYNE_API_KEY=key)


def _mock_http_response(json_payload: dict):
    resp = MagicMock()
    resp.raise_for_status = MagicMock()
    resp.json = MagicMock(return_value=json_payload)
    return resp


def _patch_httpx(json_payload: dict):
    """Context-free helper: returns a patcher for httpx.Client as used in the tools."""
    client = MagicMock()
    client.__enter__ = MagicMock(return_value=client)
    client.__exit__ = MagicMock(return_value=False)
    client.get = MagicMock(return_value=_mock_http_response(json_payload))
    return patch("app.tools.india_market_tools.httpx.Client", return_value=client)


# ------------------- get_fii_dii_flows --------------------------------


def test_fii_dii_flows_non_indian_ticker_rejected():
    # Non-Indian tickers short-circuit with an error, no HTTP call made.
    result = json.loads(get_fii_dii_flows.invoke({"ticker": "AAPL", "days": 30}))
    assert result["ticker"] == "AAPL"
    assert "not an Indian listing" in result["error"]
    assert result["flows"] == []


def test_fii_dii_flows_missing_api_key_degrades_gracefully():
    with patch(
        "app.tools.india_market_tools.get_settings",
        return_value=_mock_settings_with_key(None),
    ):
        result = json.loads(get_fii_dii_flows.invoke({"ticker": "RELIANCE.NS", "days": 30}))
    assert result["ticker"] == "RELIANCE.NS"
    assert "TRENDLYNE_API_KEY not configured" in result["error"]


def test_fii_dii_flows_happy_path():
    fixture = load_fixture("fii_dii_reliance.json")
    with patch(
        "app.tools.india_market_tools.get_settings",
        return_value=_mock_settings_with_key(),
    ), _patch_httpx(fixture):
        result = json.loads(get_fii_dii_flows.invoke({"ticker": "RELIANCE.NS", "days": 30}))

    assert result["ticker"] == "RELIANCE.NS"
    assert result["error"] is None
    assert len(result["flows"]) == 3
    assert result["flows"][0]["fii_net_crore"] == -1245.7
    # Totals computed by the tool, not read from the fixture.
    assert result["total_fii_crore"] == round(-1245.7 + -2104.5 + 890.2, 2)
    assert result["total_dii_crore"] == round(1810.3 + 1998.2 + -340.1, 2)


# ------------------- get_promoter_pledge ------------------------------


def test_promoter_pledge_alert_fires_on_large_jump():
    """Adani fixture: 48.5 -> 40.0 (delta 8.5) should trigger alert=True."""
    fixture = load_fixture("promoter_pledge_adanient.json")
    with patch(
        "app.tools.india_market_tools.get_settings",
        return_value=_mock_settings_with_key(),
    ), _patch_httpx(fixture):
        result = json.loads(get_promoter_pledge.invoke({"ticker": "ADANIENT.NS"}))

    assert result["error"] is None
    assert result["pledge"]["current"] == 48.5
    assert result["pledge"]["prev"] == 40.0
    assert result["pledge"]["change"] == 8.5
    assert result["pledge"]["alert"] is True
    # Oldest quarter has no older neighbor → change should be 0, alert False.
    assert result["history"][-1]["change"] == 0.0
    assert result["history"][-1]["alert"] is False


def test_promoter_pledge_no_alert_for_clean_company():
    """Infosys fixture: flat 0% across quarters → alert=False."""
    fixture = load_fixture("promoter_pledge_infy.json")
    with patch(
        "app.tools.india_market_tools.get_settings",
        return_value=_mock_settings_with_key(),
    ), _patch_httpx(fixture):
        result = json.loads(get_promoter_pledge.invoke({"ticker": "INFY.NS"}))

    assert result["pledge"]["current"] == 0.0
    assert result["pledge"]["alert"] is False


def test_promoter_pledge_non_indian_ticker_rejected():
    result = json.loads(get_promoter_pledge.invoke({"ticker": "MSFT"}))
    assert "not an Indian listing" in result["error"]
    assert result["pledge"] is None


# ------------------- get_bulk_block_deals -----------------------------


def test_bulk_block_deals_happy_path():
    fixture = load_fixture("bulk_deals_infy.json")
    with patch(
        "app.tools.india_market_tools.get_settings",
        return_value=_mock_settings_with_key(),
    ), _patch_httpx(fixture):
        result = json.loads(get_bulk_block_deals.invoke({"ticker": "INFY.NS", "days": 90}))

    assert result["error"] is None
    assert len(result["deals"]) == 2
    first = result["deals"][0]
    assert first["deal_type"] == "block"
    assert first["client_name"] == "SBI Mutual Fund"
    assert first["buy_sell"] == "BUY"
    assert first["quantity"] == 500000


def test_bulk_block_deals_missing_key():
    with patch(
        "app.tools.india_market_tools.get_settings",
        return_value=_mock_settings_with_key(None),
    ):
        result = json.loads(get_bulk_block_deals.invoke({"ticker": "INFY.NS", "days": 30}))
    assert "TRENDLYNE_API_KEY not configured" in result["error"]


# ------------------- get_sebi_orders ----------------------------------


def test_sebi_orders_returns_list():
    fixture = load_fixture("sebi_orders_adanient.json")
    with patch(
        "app.tools.india_market_tools.get_settings",
        return_value=_mock_settings_with_key(),
    ), _patch_httpx(fixture):
        result = json.loads(get_sebi_orders.invoke({"ticker": "ADANIENT.NS"}))

    assert result["error"] is None
    assert len(result["orders"]) == 1
    order = result["orders"][0]
    assert order["order_type"] == "Show-cause"
    assert "related-party" in order["subject"].lower()
    assert order["url"].startswith("https://www.sebi.gov.in/")


def test_sebi_orders_non_indian_ticker_rejected():
    result = json.loads(get_sebi_orders.invoke({"ticker": "AAPL"}))
    assert "not an Indian listing" in result["error"]
    assert result["orders"] == []


# ------------------- HTTP error handling ------------------------------


def test_tool_wraps_http_errors_into_error_field():
    client = MagicMock()
    client.__enter__ = MagicMock(return_value=client)
    client.__exit__ = MagicMock(return_value=False)
    client.get = MagicMock(side_effect=RuntimeError("boom"))

    with patch(
        "app.tools.india_market_tools.get_settings",
        return_value=_mock_settings_with_key(),
    ), patch("app.tools.india_market_tools.httpx.Client", return_value=client):
        result = json.loads(get_fii_dii_flows.invoke({"ticker": "RELIANCE.NS", "days": 30}))

    assert "FII/DII fetch failed" in result["error"]
    assert result["flows"] == []
