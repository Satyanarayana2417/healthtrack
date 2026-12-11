import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TrendInsightPanel } from '../components/dashboard/TrendInsightPanel'
import type { TrendInsight } from '../types/api'

const base: TrendInsight = {
  status: 'ok',
  summary: 'Recorded severity has been falling by about 1.1 points per week across 10 days with entries.',
  direction: 'decreasing',
  observed_days: 10,
  min_days_required: 5,
  slope_per_day: -0.158,
  change_per_week: -1.11,
  r_squared: 0.76,
  fit_quality: 'strong',
  evaluation: {
    method: 'chronological',
    train_days: 8,
    test_days: 2,
    mae: 0.97,
    baseline_mae: 1.25,
    beats_baseline: true,
  },
  trend_line: [
    { date: '2026-11-23', estimated_severity: 7.2 },
    { date: '2026-12-11', estimated_severity: 4.4 },
  ],
  disclaimer: 'This is a statistical summary, not medical advice.',
}

describe('TrendInsightPanel', () => {
  it('explains a falling trend in plain words, with earlier and now scores', () => {
    render(<TrendInsightPanel trend={base} />)
    expect(screen.getByText('Getting better')).toBeInTheDocument()
    expect(screen.getByText('7.2')).toBeInTheDocument()
    expect(screen.getByText('High')).toBeInTheDocument()
    expect(screen.getByText('4.4')).toBeInTheDocument()
    expect(screen.getByText('That is about 1 point lower each week, on a scale of 1 to 10.')).toBeInTheDocument()
    expect(screen.getByText('Clear pattern')).toBeInTheDocument()
  })

  it('never shows model terms to patients', () => {
    const { container } = render(<TrendInsightPanel trend={base} />)
    expect(container.textContent).not.toMatch(/Technical|Regression|R²|MAE|slope|model|statistical/i)
  })

  it('shows administrators the model numbers, open', () => {
    render(<TrendInsightPanel trend={base} showTechnical />)
    expect(screen.getByText('Technical details')).toBeInTheDocument()
    expect(screen.getByText('0.76')).toBeVisible()
  })

  it('tells a patient how many more days are needed', () => {
    render(<TrendInsightPanel trend={{ ...base, status: 'insufficient_data', direction: null, observed_days: 2 }} />)
    expect(screen.getByText(/Log on 3 more different days/)).toBeInTheDocument()
  })
})
