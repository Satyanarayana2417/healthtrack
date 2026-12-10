"""Response schemas for GET /api/analytics/{patient_id}."""
from typing import Literal

from pydantic import BaseModel, Field


class DailyPoint(BaseModel):
    date: str = Field(description="Calendar day in UTC (YYYY-MM-DD).")
    average_severity: float | None = Field(description="Mean severity that day; null when nothing was logged.")
    entry_count: int


class SymptomCount(BaseModel):
    symptom: str
    count: int


class SeverityCount(BaseModel):
    severity: int
    count: int


class AnalyticsSummary(BaseModel):
    total_entries_all_time: int
    entries_last_30_days: int
    days_with_entries_last_30_days: int
    average_severity_last_30_days: float | None = Field(description="Mean over every entry in the window.")
    most_frequent_symptom: SymptomCount | None = Field(description="Most logged symptom in the window.")


class TrendPoint(BaseModel):
    date: str
    estimated_severity: float


class TrendEvaluation(BaseModel):
    method: str
    train_days: int
    test_days: int
    mae: float = Field(description="Mean absolute error of the trend line on the held-out later days.")
    baseline_mae: float = Field(description="Same error for a baseline that always predicts the training mean.")
    beats_baseline: bool


class TrendInsight(BaseModel):
    status: Literal["ok", "insufficient_data", "no_data"]
    summary: str
    direction: Literal["increasing", "decreasing", "stable"] | None
    observed_days: int
    min_days_required: int
    slope_per_day: float | None
    change_per_week: float | None
    r_squared: float | None
    fit_quality: Literal["strong", "moderate", "weak"] | None
    evaluation: TrendEvaluation | None
    trend_line: list[TrendPoint] = Field(description="Model estimates, kept separate from observed values.")
    disclaimer: str


class AnalyticsData(BaseModel):
    patient_id: str
    window_start: str
    window_end: str
    window_days: int
    summary: AnalyticsSummary
    daily: list[DailyPoint] = Field(description="One point per day in the window, oldest first.")
    symptom_distribution: list[SymptomCount]
    severity_distribution: list[SeverityCount]
    trend: TrendInsight
