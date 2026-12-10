import type { Analytics } from '../types/api'

export interface TrendRow {
  date: string
  observed: number | null
  estimate: number | null
  count: number
}

/** Joins observed daily averages and model estimates by date. Missing days stay null, never 0. */
export function buildTrendRows(analytics: Analytics): TrendRow[] {
  const estimates = new Map(analytics.trend.trend_line.map((p) => [p.date, p.estimated_severity]))
  return analytics.daily.map((d) => ({
    date: d.date,
    observed: d.average_severity,
    estimate: estimates.get(d.date) ?? null,
    count: d.entry_count,
  }))
}
