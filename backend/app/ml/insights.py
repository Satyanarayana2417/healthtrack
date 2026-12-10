"""Turns the regression result into a plain-language trend insight for the dashboard."""
from datetime import timedelta

import numpy as np
import pandas as pd

from app.ml.preprocessing import add_days_elapsed
from app.ml.severity_model import MIN_DAYS_FOR_TREND, evaluate_chronologically, fit_trend

# A slope inside +/-0.05 points per day (about 1.5 points over 30 days) counts as "stable".
STABLE_SLOPE_PER_DAY = 0.05

DISCLAIMER = (
    "This is a statistical summary of the severity numbers you recorded. "
    "It is not a diagnosis, a prediction of medical events, or treatment advice."
)


def _fit_quality(r_squared: float) -> str:
    if r_squared >= 0.5:
        return "strong"
    if r_squared >= 0.2:
        return "moderate"
    return "weak"


def build_trend_insight(daily: pd.DataFrame) -> dict:
    """`daily` holds one row per observed day: date, average_severity (missing days are absent)."""
    observed_days = len(daily)
    base = {
        "observed_days": observed_days,
        "min_days_required": MIN_DAYS_FOR_TREND,
        "direction": None,
        "slope_per_day": None,
        "change_per_week": None,
        "r_squared": None,
        "fit_quality": None,
        "evaluation": None,
        "trend_line": [],
        "disclaimer": DISCLAIMER,
    }
    if observed_days == 0:
        return {**base, "status": "no_data", "summary": "No entries in the last 30 days yet."}
    if observed_days < MIN_DAYS_FOR_TREND:
        return {
            **base,
            "status": "insufficient_data",
            "summary": (
                f"Entries on {observed_days} of the {MIN_DAYS_FOR_TREND} different days needed. "
                "Keep logging on more days to see a trend."
            ),
        }

    daily = add_days_elapsed(daily)
    x = daily["days_elapsed"].to_numpy()
    y = daily["average_severity"].to_numpy(dtype=float)
    fit = fit_trend(x, y)

    if fit.slope_per_day >= STABLE_SLOPE_PER_DAY:
        direction, verb = "increasing", "rising"
    elif fit.slope_per_day <= -STABLE_SLOPE_PER_DAY:
        direction, verb = "decreasing", "falling"
    else:
        direction, verb = "stable", "relatively stable"

    change_per_week = fit.slope_per_day * 7
    if direction == "stable":
        summary = f"Recorded severity has stayed relatively stable across {observed_days} days with entries."
    else:
        summary = (
            f"Recorded severity has been {verb} by about {abs(change_per_week):.1f} points per week "
            f"across {observed_days} days with entries."
        )

    # Estimated line for every calendar day between the first and last observed day (no extrapolation).
    first_day = daily["date"].min()
    span = int(x.max())
    all_days = np.arange(span + 1)
    estimates = fit.predict(all_days)
    trend_line = [
        {"date": (first_day + timedelta(days=int(d))).isoformat(), "estimated_severity": round(float(v), 2)}
        for d, v in zip(all_days, estimates)
    ]

    evaluation = evaluate_chronologically(x, y)
    return {
        **base,
        "status": "ok",
        "direction": direction,
        "summary": summary,
        "slope_per_day": round(fit.slope_per_day, 4),
        "change_per_week": round(change_per_week, 2),
        "r_squared": round(fit.r_squared, 3),
        "fit_quality": _fit_quality(fit.r_squared),
        "evaluation": None
        if evaluation is None
        else {
            "method": "chronological holdout (train on earlier days, test on later days)",
            "train_days": evaluation.train_days,
            "test_days": evaluation.test_days,
            "mae": round(evaluation.mae, 2),
            "baseline_mae": round(evaluation.baseline_mae, 2),
            "beats_baseline": evaluation.mae < evaluation.baseline_mae,
        },
        "trend_line": trend_line,
    }
