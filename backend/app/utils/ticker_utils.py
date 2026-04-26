"""
Ticker utilities — detection and routing logic for exchange-specific data feeds.
"""

import re


_NSE_SUFFIX = ".NS"
_BSE_SUFFIX = ".BO"

# BSE numeric security codes are 6 digits (e.g. "500325" for Reliance).
# Accept the raw code with no suffix as a BSE ticker.
_BSE_NUMERIC_RE = re.compile(r"^\d{6}$")


def is_indian_ticker(ticker: str) -> bool:
    """Return True if the ticker belongs to an Indian exchange (NSE or BSE).

    Accepts:
      - ``*.NS`` — NSE-listed symbols (e.g. ``RELIANCE.NS``)
      - ``*.BO`` — BSE-listed symbols (e.g. ``RELIANCE.BO``, ``500325.BO``)
      - Bare 6-digit BSE numeric codes (e.g. ``500325``)

    Empty or non-string input returns False.
    """
    if not ticker or not isinstance(ticker, str):
        return False

    upper = ticker.strip().upper()
    if not upper:
        return False

    if upper.endswith(_NSE_SUFFIX) or upper.endswith(_BSE_SUFFIX):
        return True

    if _BSE_NUMERIC_RE.match(upper):
        return True

    return False


def normalize_indian_ticker(ticker: str) -> str:
    """Strip exchange suffix so API calls can use the plain symbol."""
    upper = ticker.strip().upper()
    if upper.endswith(_NSE_SUFFIX):
        return upper[: -len(_NSE_SUFFIX)]
    if upper.endswith(_BSE_SUFFIX):
        return upper[: -len(_BSE_SUFFIX)]
    return upper
