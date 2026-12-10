"""Unit tests for the ML module (no database needed)."""
from datetime import date, datetime, timedelta

import numpy as np
import pandas as pd

from app.ml.insights import build_trend_insight
from app.ml.preprocessing import add_days_elapsed, daily_averages, entries_to_frame
from app.ml.severity_model import MIN_DAYS_FOR_TREND, evaluate_chronologically, fit_trend

START = date(2026, 11, 1)


def daily_frame(severities_by_offset: dict[int, float]) -> pd.DataFrame:
    return pd.DataFrame(
        {
            "date": [START + timedelta(days=o) for o in severities_by_offset],
            "average_severity": list(severities_by_offset.values()),
            "entry_count": [1] * len(severities_by_offset),
        }
    )


def test_daily_averages_skip_days_without_entries_instead_of_using_zero():
    entries = [
        (datetime(2026, 11, 1, 8), 4),
        (datetime(2026, 11, 1, 20), 6),
        (datetime(2026, 11, 4, 9), 8),  # Nov 2 and 3 have no entries
    ]
    daily = daily_averages(entries_to_frame(entries))
    assert list(daily["date"]) == [date(2026, 11, 1), date(2026, 11, 4)]
    assert list(daily["average_severity"]) == [5.0, 8.0]
    assert list(daily["entry_count"]) == [2, 1]
    assert list(add_days_elapsed(daily)["days_elapsed"]) == [0, 3]


def test_days_are_grouped_by_utc_calendar_day():
    entries = [(datetime(2026, 11, 1, 23, 59, 59), 2), (datetime(2026, 11, 2, 0, 0, 1), 9)]
    assert len(daily_averages(entries_to_frame(entries))) == 2


def test_linear_regression_recovers_a_known_slope():
    x = np.arange(10)
    fit = fit_trend(x, 2 + 0.5 * x)
    assert abs(fit.slope_per_day - 0.5) < 1e-9
    assert abs(fit.r_squared - 1.0) < 1e-9


def test_estimates_are_clipped_to_the_severity_scale():
    fit = fit_trend(np.arange(5), np.array([6.0, 7.5, 9.0, 10.0, 10.0]))
    assert fit.predict(np.array([40])).item() == 10.0


def test_evaluation_trains_on_earlier_days_and_tests_on_later_days():
    x = np.arange(12)
    evaluation = evaluate_chronologically(x, 3 + 0.4 * x)
    assert (evaluation.train_days, evaluation.test_days) == (9, 3)
    assert evaluation.mae < 1e-6  # a perfect line is predicted perfectly on unseen later days
    assert evaluation.baseline_mae > 1  # while "always the training mean" is clearly worse


def test_no_evaluation_with_too_few_days():
    assert evaluate_chronologically(np.arange(6), np.arange(6) * 1.0) is None


def test_increasing_trend():
    insight = build_trend_insight(daily_frame({i: 3 + 0.3 * i for i in range(0, 20, 2)}))
    assert insight["status"] == "ok"
    assert insight["direction"] == "increasing"
    assert "rising" in insight["summary"]


def test_decreasing_trend():
    insight = build_trend_insight(daily_frame({i: 9 - 0.25 * i for i in range(12)}))
    assert insight["direction"] == "decreasing"


def test_noisy_flat_series_is_stable():
    insight = build_trend_insight(daily_frame({i: 5 + (0.5 if i % 2 else -0.5) for i in range(14)}))
    assert insight["direction"] == "stable"
    assert insight["fit_quality"] == "weak"


def test_constant_series_is_stable_without_crashing():
    insight = build_trend_insight(daily_frame({i: 4 for i in range(7)}))
    assert insight["direction"] == "stable"
    assert insight["r_squared"] == 1.0


def test_insufficient_and_empty_data():
    few = build_trend_insight(daily_frame({i: 5 for i in range(MIN_DAYS_FOR_TREND - 1)}))
    assert few["status"] == "insufficient_data"
    assert few["trend_line"] == []
    assert build_trend_insight(daily_frame({}))["status"] == "no_data"


def test_trend_line_covers_observed_span_without_extrapolating():
    insight = build_trend_insight(daily_frame({0: 5, 2: 6, 3: 6, 7: 7, 9: 8}))
    dates = [p["date"] for p in insight["trend_line"]]
    assert dates[0] == START.isoformat()
    assert dates[-1] == (START + timedelta(days=9)).isoformat()
    assert len(dates) == 10
