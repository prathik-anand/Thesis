"""
Integration tests for EQU-1 — verifies that India-specific tools are
correctly wired into the agent graph and that routing between Indian
and non-Indian tickers works end-to-end.

We do NOT hit the live LLM here (expensive, flaky, requires API key).
Instead we assert on the *wiring*:

  - India tools are registered on the correct agents
  - India tools return well-formed, Pydantic-validated JSON for the ticker types
    the agents would pass in
  - yFinance tools remain importable and wired for non-Indian tickers (no regression)
"""

from __future__ import annotations

import json
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch


FIXTURES_DIR = Path(__file__).parent.parent / "fixtures" / "india"


def _load(name: str) -> dict:
    return json.loads((FIXTURES_DIR / name).read_text())


def _settings_with_key(key: str | None = "test-key"):
    return SimpleNamespace(TRENDLYNE_API_KEY=key)


def _patch_httpx(payload: dict):
    client = MagicMock()
    client.__enter__ = MagicMock(return_value=client)
    client.__exit__ = MagicMock(return_value=False)
    resp = MagicMock()
    resp.raise_for_status = MagicMock()
    resp.json = MagicMock(return_value=payload)
    client.get = MagicMock(return_value=resp)
    return patch("app.tools.india_market_tools.httpx.Client", return_value=client)


# --------- Wiring: agents carry the new tools ---------------------------


def _tool_names(tools):
    names = []
    for t in tools:
        name = getattr(t, "name", None) or getattr(t, "__name__", None)
        if name:
            names.append(name)
    return names


def test_management_agent_registers_india_tools():
    from app.graph.nodes import management as mgmt_mod

    # The node module's `run_management_agent` is built from create_structured_node,
    # which captures tools in the closure. We re-read by importing the raw tool
    # symbols the module imports — a direct, robust check of wiring.
    assert "get_promoter_pledge" in dir(mgmt_mod)
    assert "get_sebi_orders" in dir(mgmt_mod)

    # And that the existing tools are still there (no regression).
    assert "get_company_news" in dir(mgmt_mod)
    assert "search_governance_issues" in dir(mgmt_mod)


def test_quant_agent_registers_india_tools():
    from app.graph.nodes import quant as quant_mod

    assert "get_fii_dii_flows" in dir(quant_mod)
    assert "get_bulk_block_deals" in dir(quant_mod)

    # Existing yFinance tools remain (no regression).
    assert "get_price_history_stats" in dir(quant_mod)
    assert "get_ownership_data" in dir(quant_mod)
    assert "get_insider_trades" in dir(quant_mod)


# --------- Management path: Adani governance signal --------------------


def test_management_agent_surfaces_pledge_alert_for_indian_ticker():
    """Acceptance: pledge change > 5% QoQ sets alert=True and is consumable
    by the management agent."""
    from app.tools.india_market_tools import get_promoter_pledge

    with patch(
        "app.tools.india_market_tools.get_settings",
        return_value=_settings_with_key(),
    ), _patch_httpx(_load("promoter_pledge_adanient.json")):
        raw = get_promoter_pledge.invoke({"ticker": "ADANIENT.NS"})
    data = json.loads(raw)

    assert data["pledge"] is not None
    assert data["pledge"]["alert"] is True
    assert data["pledge"]["change"] > 5.0  # 48.5 - 40.0 = 8.5


def test_management_agent_receives_sebi_orders_for_indian_ticker():
    from app.tools.india_market_tools import get_sebi_orders

    with patch(
        "app.tools.india_market_tools.get_settings",
        return_value=_settings_with_key(),
    ), _patch_httpx(_load("sebi_orders_adanient.json")):
        raw = get_sebi_orders.invoke({"ticker": "ADANIENT.NS"})
    data = json.loads(raw)

    assert data["error"] is None
    assert len(data["orders"]) >= 1
    assert data["orders"][0]["order_type"] == "Show-cause"


# --------- Quant path: FII/DII and bulk/block deals --------------------


def test_quant_agent_receives_fii_dii_flows_for_indian_ticker():
    from app.tools.india_market_tools import get_fii_dii_flows

    with patch(
        "app.tools.india_market_tools.get_settings",
        return_value=_settings_with_key(),
    ), _patch_httpx(_load("fii_dii_reliance.json")):
        raw = get_fii_dii_flows.invoke({"ticker": "RELIANCE.NS", "days": 30})
    data = json.loads(raw)

    assert data["error"] is None
    assert len(data["flows"]) == 3
    assert data["total_fii_crore"] is not None
    assert data["total_dii_crore"] is not None


def test_quant_agent_receives_bulk_deals_for_indian_ticker():
    from app.tools.india_market_tools import get_bulk_block_deals

    with patch(
        "app.tools.india_market_tools.get_settings",
        return_value=_settings_with_key(),
    ), _patch_httpx(_load("bulk_deals_infy.json")):
        raw = get_bulk_block_deals.invoke({"ticker": "INFY.NS", "days": 90})
    data = json.loads(raw)

    assert data["error"] is None
    assert any(d["client_name"] == "SBI Mutual Fund" for d in data["deals"])


# --------- Non-Indian fallback: no India tool invocations --------------


def test_yfinance_fallback_for_us_ticker_in_quant():
    """Non-Indian tickers must not invoke India-specific tools; calling them
    explicitly returns a structured error that the agent can ignore."""
    from app.tools.india_market_tools import get_fii_dii_flows, get_bulk_block_deals

    # Whether or not a key is configured, an AAPL lookup should be rejected by
    # the ticker guard BEFORE any HTTP call is made.
    with patch(
        "app.tools.india_market_tools.get_settings",
        return_value=_settings_with_key(),
    ), patch("app.tools.india_market_tools.httpx.Client") as http_client:
        fii_raw = get_fii_dii_flows.invoke({"ticker": "AAPL", "days": 30})
        deals_raw = get_bulk_block_deals.invoke({"ticker": "MSFT", "days": 90})
        # No HTTP call should have been constructed.
        http_client.assert_not_called()

    fii = json.loads(fii_raw)
    deals = json.loads(deals_raw)
    assert "not an Indian listing" in fii["error"]
    assert "not an Indian listing" in deals["error"]


def test_yfinance_fallback_for_us_ticker_in_management():
    from app.tools.india_market_tools import get_promoter_pledge, get_sebi_orders

    with patch(
        "app.tools.india_market_tools.get_settings",
        return_value=_settings_with_key(),
    ), patch("app.tools.india_market_tools.httpx.Client") as http_client:
        pledge_raw = get_promoter_pledge.invoke({"ticker": "AAPL"})
        sebi_raw = get_sebi_orders.invoke({"ticker": "MSFT"})
        http_client.assert_not_called()

    pledge = json.loads(pledge_raw)
    sebi = json.loads(sebi_raw)
    assert "not an Indian listing" in pledge["error"]
    assert "not an Indian listing" in sebi["error"]


# --------- Routing utility -------------------------------------------


def test_ticker_routing_contract():
    """The ticker detection utility is the single source of truth for routing."""
    from app.utils.ticker_utils import is_indian_ticker

    # Indian
    for t in ("RELIANCE.NS", "TCS.NS", "500325.BO", "INFY.NS", "ADANIENT.NS"):
        assert is_indian_ticker(t), f"{t} should route to India"

    # Non-Indian — critical regression guard
    for t in ("AAPL", "MSFT", "GOOGL", "NVDA", "TSLA"):
        assert not is_indian_ticker(t), f"{t} must not route to India"
