"""
Pydantic schemas for India-specific market data tools.

Covers:
  - FII / DII daily flows (Foreign / Domestic Institutional Investors)
  - Promoter pledging (shares pledged by company promoters)
  - Bulk / block deals (large on-exchange transactions)
  - SEBI enforcement orders (regulatory actions)

Each tool returns a *wrapper* output model (with ``ticker`` + ``error`` plumbing
matching existing tool conventions) containing the domain objects.
"""

from pydantic import BaseModel, Field
from typing import List, Optional


PLEDGE_ALERT_THRESHOLD_PCT = 5.0


class FIIDIIFlow(BaseModel):
    """One day of Foreign / Domestic Institutional Investor net flows (in ₹Cr)."""

    date: str = Field(..., description="ISO date (YYYY-MM-DD)")
    fii_net_crore: float = Field(..., description="FII net buy (+) / sell (-) in ₹Cr")
    dii_net_crore: float = Field(..., description="DII net buy (+) / sell (-) in ₹Cr")
    net_institutional_crore: float = Field(
        ...,
        description="Combined FII + DII net flow in ₹Cr",
    )


class PromoterPledge(BaseModel):
    """Promoter pledge snapshot with QoQ change and alert flag.

    Field names mirror the tests in EQU-1: ``current``, ``prev``, ``change``
    are used directly. ``alert`` is True when ``abs(change) > 5.0`` percentage
    points — the threshold used historically to flag distress patterns like
    DHFL / IL&FS.
    """

    current: float = Field(..., description="Current quarter pledge % of promoter holding")
    prev: float = Field(..., description="Previous quarter pledge %")
    change: float = Field(..., description="Change in pledge % (current - prev)")
    alert: bool = Field(
        ...,
        description=f"True if |change| > {PLEDGE_ALERT_THRESHOLD_PCT}% QoQ",
    )


class BulkBlockDeal(BaseModel):
    """A bulk or block deal reported by the exchange."""

    date: str = Field(..., description="Trade date (YYYY-MM-DD)")
    deal_type: str = Field(..., description="'bulk' or 'block'")
    client_name: str = Field(..., description="Counterparty / client name")
    buy_sell: str = Field(..., description="'BUY' or 'SELL'")
    quantity: int = Field(..., description="Number of shares traded")
    trade_price: float = Field(..., description="Trade price in ₹")


class SEBIOrder(BaseModel):
    """A SEBI enforcement order or show-cause notice against the company."""

    date: str = Field(..., description="Order date (YYYY-MM-DD)")
    order_type: str = Field(
        ...,
        description="e.g. 'Enforcement', 'Show-cause', 'Adjudication'",
    )
    subject: str = Field(..., description="Subject / title of the order")
    url: Optional[str] = Field(None, description="Link to the full order PDF / page")


# ---- Tool output wrappers ------------------------------------------------


class FIIDIIFlowOutput(BaseModel):
    ticker: str
    flows: List[FIIDIIFlow] = Field(default_factory=list)
    total_fii_crore: Optional[float] = Field(
        None, description="Sum of FII net flows over the window"
    )
    total_dii_crore: Optional[float] = Field(
        None, description="Sum of DII net flows over the window"
    )
    error: Optional[str] = None


class PromoterPledgeOutput(BaseModel):
    ticker: str
    pledge: Optional[PromoterPledge] = None
    history: List[PromoterPledge] = Field(
        default_factory=list,
        description="Up to last 4 quarters of pledge snapshots",
    )
    error: Optional[str] = None


class BulkBlockDealsOutput(BaseModel):
    ticker: str
    deals: List[BulkBlockDeal] = Field(default_factory=list)
    error: Optional[str] = None


class SEBIOrdersOutput(BaseModel):
    ticker: str
    orders: List[SEBIOrder] = Field(default_factory=list)
    error: Optional[str] = None


# ---- Tool input schemas --------------------------------------------------


class IndianTickerInput(BaseModel):
    ticker: str = Field(
        ...,
        description="Indian stock ticker (NSE suffix .NS or BSE suffix .BO, e.g. RELIANCE.NS)",
    )


class FIIDIIFlowInput(IndianTickerInput):
    days: int = Field(
        30,
        ge=1,
        le=365,
        description="Lookback window in days for FII/DII flows (default 30)",
    )


class BulkBlockDealsInput(IndianTickerInput):
    days: int = Field(
        90,
        ge=1,
        le=365,
        description="Lookback window in days for bulk/block deals (default 90)",
    )
