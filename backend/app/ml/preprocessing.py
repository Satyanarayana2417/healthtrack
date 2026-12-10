"""Turns raw symptom entries into one row per calendar day (UTC)."""
from collections.abc import Iterable
from datetime import date, datetime

import pandas as pd

DAILY_COLUMNS = ["date", "average_severity", "entry_count"]


def entries_to_frame(entries: Iterable[tuple[datetime, int]]) -> pd.DataFrame:
    """(timestamp, severity) pairs -> DataFrame. Timestamps are naive UTC, as stored."""
    frame = pd.DataFrame(list(entries), columns=["timestamp", "severity"])
    if frame.empty:
        return frame
    frame["timestamp"] = pd.to_datetime(frame["timestamp"])
    frame["date"] = frame["timestamp"].dt.date
    return frame


def daily_averages(frame: pd.DataFrame) -> pd.DataFrame:
    """Average severity and entry count for each day that HAS entries.

    Days without entries are left out on purpose: a missing day means "not recorded",
    not "severity 0", so it must not pull the average or the trend down.
    """
    if frame.empty:
        return pd.DataFrame(columns=DAILY_COLUMNS)
    daily = (
        frame.groupby("date", sort=True)["severity"]
        .agg(average_severity="mean", entry_count="count")
        .reset_index()
    )
    return daily[DAILY_COLUMNS]


def add_days_elapsed(daily: pd.DataFrame, origin: date | None = None) -> pd.DataFrame:
    """Adds `days_elapsed`: whole days since the first observed day (the model's input feature)."""
    daily = daily.copy()
    if daily.empty:
        daily["days_elapsed"] = pd.Series(dtype="int64")
        return daily
    origin = origin or daily["date"].min()
    daily["days_elapsed"] = [(d - origin).days for d in daily["date"]]
    return daily
