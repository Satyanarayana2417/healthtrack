"""Linear Regression baseline for one patient's daily average severity.

Feature (x): days elapsed since the patient's first observed day in the window.
Target  (y): that day's average severity.
The slope says how many severity points the line moves per day. One patient's data only.
"""
from dataclasses import dataclass

import numpy as np
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error

SEVERITY_MIN, SEVERITY_MAX = 1.0, 10.0
MIN_DAYS_FOR_TREND = 5  # fewer distinct days than this: a straight line says nothing useful
MIN_DAYS_FOR_EVALUATION = 8  # need enough days to hold some back for testing
TEST_FRACTION = 0.25  # the most recent quarter of the observed days is the test set


@dataclass(frozen=True)
class TrendFit:
    slope_per_day: float
    intercept: float
    r_squared: float
    model: LinearRegression

    def predict(self, days_elapsed: np.ndarray) -> np.ndarray:
        raw = self.model.predict(np.asarray(days_elapsed, dtype=float).reshape(-1, 1))
        return np.clip(raw, SEVERITY_MIN, SEVERITY_MAX)  # estimates stay on the 1-10 scale


@dataclass(frozen=True)
class Evaluation:
    train_days: int
    test_days: int
    mae: float
    baseline_mae: float


def fit_trend(days_elapsed: np.ndarray, severity: np.ndarray) -> TrendFit:
    x = np.asarray(days_elapsed, dtype=float).reshape(-1, 1)
    y = np.asarray(severity, dtype=float)
    model = LinearRegression().fit(x, y)
    # R^2 is undefined when every day has the same severity; a flat line then fits perfectly.
    r_squared = float(model.score(x, y)) if np.ptp(y) > 0 else 1.0
    return TrendFit(float(model.coef_[0]), float(model.intercept_), r_squared, model)


def evaluate_chronologically(days_elapsed: np.ndarray, severity: np.ndarray) -> Evaluation | None:
    """Train on the earlier days, test on the later days (never shuffled: no peeking at the future).

    The baseline always predicts the training mean. A useful trend should beat it.
    Returns None when there are too few days to hold any back.
    """
    n = len(days_elapsed)
    if n < MIN_DAYS_FOR_EVALUATION:
        return None
    n_test = max(2, round(n * TEST_FRACTION))
    x, y = np.asarray(days_elapsed, dtype=float), np.asarray(severity, dtype=float)
    train_x, test_x, train_y, test_y = x[:-n_test], x[-n_test:], y[:-n_test], y[-n_test:]

    fit = fit_trend(train_x, train_y)
    mae = mean_absolute_error(test_y, fit.predict(test_x))
    baseline_mae = mean_absolute_error(test_y, np.full_like(test_y, train_y.mean()))
    return Evaluation(len(train_x), n_test, float(mae), float(baseline_mae))
