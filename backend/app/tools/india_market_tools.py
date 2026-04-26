"""
India-specific market-data tools for BSE/NSE equities.

These tools fetch signals that are not covered by yFinance and which matter
disproportionately for Indian listings:

  - ``get_fii_dii_flows``      — daily FII/DII net activity (₹Cr)
  - ``get_promoter_pledge``    — promoter share pledging, with QoQ alert flag
  - ``get_bulk_block_deals``   — bulk / block deal log from the exchanges
  - ``get_sebi_orders``        — SEBI enforcement actions against the company

Primary data source is the Trendlyne API (gated behind ``TRENDLYNE_API_KEY``).
When no key is configured the tools return a structured "unavailable"
response instead of raising — this keeps the agent graph resilient for US
tickers that never hit these code paths and for local dev without keys.
"""

from __future__ import annotations

import json
from typing import Any, Dict, List, Optional

import httpx
from langchain.tools import tool

from app.core.config import get_settings
from app.graph.schemas.india_data import (
    PLEDGE_ALERT_THRESHOLD_PCT,
    BulkBlockDeal,
    BulkBlockDealsInput,
    BulkBlockDealsOutput,
    FIIDIIFlow,
    FIIDIIFlowInput,
    FIIDIIFlowOutput,
    IndianTickerInput,
    PromoterPledge,
    PromoterPledgeOutput,
    SEBIOrder,
    SEBIOrdersOutput,
)
from app.utils.ticker_utils import is_indian_ticker, normalize_indian_ticker

TRENDLYNE_BASE_URL = "https://api.trendlyne.com/v1"
HTTP_TIMEOUT_SECONDS = 10.0


def _trendlyne_api_key() -> Optional[str]:
    """Read the Trendlyne key lazily so tests can patch get_settings."""
    return getattr(get_settings(), "TRENDLYNE_API_KEY", None)


def _http_get(path: str, params: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """GET a Trendlyne endpoint and return parsed JSON.

    Raises ``httpx.HTTPError`` on network / status failures so callers can
    wrap them into structured tool errors.
    """
    api_key = _trendlyne_api_key()
    headers = {"Authorization": f"Bearer {api_key}"} if api_key else {}
    url = f"{TRENDLYNE_BASE_URL}{path}"
    with httpx.Client(timeout=HTTP_TIMEOUT_SECONDS) as client:
        response = client.get(url, params=params or {}, headers=headers)
        response.raise_for_status()
        return response.json()


def _guard_indian_ticker(ticker: str) -> Optional[str]:
    """Return an error message if the ticker is not Indian, else None."""
    if not is_indian_ticker(ticker):
        return (
            f"Ticker '{ticker}' is not an Indian listing; use yFinance-based tools "
            "for non-Indian equities."
        )
    return None


def _unavailable(reason: str) -> str:
    return reason


# ---- get_fii_dii_flows ---------------------------------------------------


@tool(args_schema=FIIDIIFlowInput)
def get_fii_dii_flows(ticker: str, days: int = 30) -> str:
    """
    Fetch daily FII (Foreign Institutional Investor) and DII (Domestic Institutional
    Investor) net flows for an Indian ticker.

    FII/DII flows reveal whether large money is entering or exiting Indian equities.
    Persistent FII selling combined with DII buying (or vice versa) signals a
    divergence of conviction that often precedes regime shifts.

    Returns JSON with:
      - flows: list of {date, fii_net_crore, dii_net_crore, net_institutional_crore}
      - total_fii_crore / total_dii_crore: sums over the window

    Only applies to Indian tickers (NSE ``.NS`` or BSE ``.BO``).
    """
    err = _guard_indian_ticker(ticker)
    if err:
        return FIIDIIFlowOutput(ticker=ticker, error=err).model_dump_json()

    if not _trendlyne_api_key():
        return FIIDIIFlowOutput(
            ticker=ticker,
            error=_unavailable("TRENDLYNE_API_KEY not configured; FII/DII feed unavailable"),
        ).model_dump_json()

    try:
        payload = _http_get(
            f"/flows/fii-dii/{normalize_indian_ticker(ticker)}",
            params={"days": days},
        )
        raw_flows: List[Dict[str, Any]] = payload.get("flows", [])
        flows = [
            FIIDIIFlow(
                date=row["date"],
                fii_net_crore=float(row["fii_net_crore"]),
                dii_net_crore=float(row["dii_net_crore"]),
                net_institutional_crore=float(
                    row.get(
                        "net_institutional_crore",
                        float(row["fii_net_crore"]) + float(row["dii_net_crore"]),
                    )
                ),
            )
            for row in raw_flows
        ]
        total_fii = round(sum(f.fii_net_crore for f in flows), 2) if flows else None
        total_dii = round(sum(f.dii_net_crore for f in flows), 2) if flows else None
        return FIIDIIFlowOutput(
            ticker=ticker,
            flows=flows,
            total_fii_crore=total_fii,
            total_dii_crore=total_dii,
        ).model_dump_json()
    except Exception as exc:  # network, parse, or schema errors
        return FIIDIIFlowOutput(
            ticker=ticker, error=f"FII/DII fetch failed: {exc}"
        ).model_dump_json()


# ---- get_promoter_pledge -------------------------------------------------


def _build_promoter_pledge(current: float, prev: float) -> PromoterPledge:
    change = round(current - prev, 2)
    alert = abs(change) > PLEDGE_ALERT_THRESHOLD_PCT
    return PromoterPledge(current=current, prev=prev, change=change, alert=alert)


@tool(args_schema=IndianTickerInput)
def get_promoter_pledge(ticker: str) -> str:
    """
    Fetch promoter pledge data for an Indian company — the % of promoter holding
    pledged against loans. Sharp QoQ increases in pledge % are a classic leading
    indicator of promoter financial distress (see DHFL, IL&FS).

    An ``alert`` flag is set when ``|change| > 5%`` QoQ.

    Returns JSON with:
      - pledge: {current, prev, change, alert}
      - history: up to last 4 quarters of {current, prev, change, alert}

    Only applies to Indian tickers. Non-Indian tickers return an error payload
    (caller should not invoke for non-Indian listings).
    """
    err = _guard_indian_ticker(ticker)
    if err:
        return PromoterPledgeOutput(ticker=ticker, error=err).model_dump_json()

    if not _trendlyne_api_key():
        return PromoterPledgeOutput(
            ticker=ticker,
            error=_unavailable("TRENDLYNE_API_KEY not configured; pledge feed unavailable"),
        ).model_dump_json()

    try:
        payload = _http_get(f"/promoter-pledge/{normalize_indian_ticker(ticker)}")
        snapshots = payload.get("quarters", [])
        history: List[PromoterPledge] = []
        for i, q in enumerate(snapshots):
            current = float(q["pledge_pct"])
            prev_val = float(snapshots[i + 1]["pledge_pct"]) if i + 1 < len(snapshots) else current
            history.append(_build_promoter_pledge(current, prev_val))

        latest = history[0] if history else None
        return PromoterPledgeOutput(
            ticker=ticker, pledge=latest, history=history
        ).model_dump_json()
    except Exception as exc:
        return PromoterPledgeOutput(
            ticker=ticker, error=f"Promoter pledge fetch failed: {exc}"
        ).model_dump_json()


# ---- get_bulk_block_deals ------------------------------------------------


@tool(args_schema=BulkBlockDealsInput)
def get_bulk_block_deals(ticker: str, days: int = 90) -> str:
    """
    Fetch bulk and block deals for an Indian ticker over the last ``days``.

    Bulk deals (>0.5% of equity in a single trade) and block deals (large off-
    market-sized prints) often reveal which large holders are rotating in or
    out. Counterparty names matter: watch for marquee buyers accumulating on
    the bid side versus promoter entities exiting.

    Returns JSON with:
      - deals: list of {date, deal_type, client_name, buy_sell, quantity, trade_price}

    Only applies to Indian tickers.
    """
    err = _guard_indian_ticker(ticker)
    if err:
        return BulkBlockDealsOutput(ticker=ticker, error=err).model_dump_json()

    if not _trendlyne_api_key():
        return BulkBlockDealsOutput(
            ticker=ticker,
            error=_unavailable(
                "TRENDLYNE_API_KEY not configured; bulk/block deal feed unavailable"
            ),
        ).model_dump_json()

    try:
        payload = _http_get(
            f"/deals/{normalize_indian_ticker(ticker)}",
            params={"days": days},
        )
        raw_deals: List[Dict[str, Any]] = payload.get("deals", [])
        deals = [
            BulkBlockDeal(
                date=row["date"],
                deal_type=row.get("deal_type", "bulk"),
                client_name=row.get("client_name", "Unknown"),
                buy_sell=row.get("buy_sell", "").upper(),
                quantity=int(row.get("quantity", 0)),
                trade_price=float(row.get("trade_price", 0.0)),
            )
            for row in raw_deals
        ]
        return BulkBlockDealsOutput(ticker=ticker, deals=deals).model_dump_json()
    except Exception as exc:
        return BulkBlockDealsOutput(
            ticker=ticker, error=f"Bulk/block deals fetch failed: {exc}"
        ).model_dump_json()


# ---- get_sebi_orders -----------------------------------------------------


@tool(args_schema=IndianTickerInput)
def get_sebi_orders(ticker: str) -> str:
    """
    Fetch recent SEBI enforcement orders, show-cause notices, and adjudications
    naming the company or its key insiders.

    SEBI action is a hard-signal governance red flag. Even an unresolved show-
    cause notice materially changes the risk profile of a position.

    Returns JSON with:
      - orders: list of {date, order_type, subject, url}

    Only applies to Indian tickers.
    """
    err = _guard_indian_ticker(ticker)
    if err:
        return SEBIOrdersOutput(ticker=ticker, error=err).model_dump_json()

    if not _trendlyne_api_key():
        return SEBIOrdersOutput(
            ticker=ticker,
            error=_unavailable(
                "TRENDLYNE_API_KEY not configured; SEBI order feed unavailable"
            ),
        ).model_dump_json()

    try:
        payload = _http_get(f"/sebi-orders/{normalize_indian_ticker(ticker)}")
        raw_orders: List[Dict[str, Any]] = payload.get("orders", [])
        orders = [
            SEBIOrder(
                date=row["date"],
                order_type=row.get("order_type", "Unknown"),
                subject=row.get("subject", ""),
                url=row.get("url"),
            )
            for row in raw_orders
        ]
        return SEBIOrdersOutput(ticker=ticker, orders=orders).model_dump_json()
    except Exception as exc:
        return SEBIOrdersOutput(
            ticker=ticker, error=f"SEBI order fetch failed: {exc}"
        ).model_dump_json()
