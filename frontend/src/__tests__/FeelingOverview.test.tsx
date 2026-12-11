import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FeelingOverview } from '../components/dashboard/FeelingOverview'
import { renderWithProviders } from '../test/renderWithProviders'
import type { Analytics, SymptomEntry } from '../types/api'
import { feelingMessage, latestDiscomfort } from '../utils/feeling'

const NOW = new Date(2026, 11, 11, 18, 0) // 11 Dec 2026, 6 pm local
const at = (day: number, hour = 9) => new Date(2026, 11, day, hour).toISOString()
const entry = (id: number, day: number, severity: number, hour = 9): SymptomEntry => ({
  id,
  patient_id: 'P1007',
  symptom_description: 'Headache',
  severity,
  timestamp: at(day, hour),
})

describe('feeling helpers', () => {
  it("uses today's average as the discomfort level", () => {
    const entries = [entry(1, 9, 7), entry(2, 11, 3, 8), entry(3, 11, 5, 12)]
    expect(latestDiscomfort(entries, NOW)).toEqual({ score: 4, day: '2026-12-11', isToday: true })
  })

  it('falls back to the last logged day', () => {
    expect(latestDiscomfort([entry(1, 8, 6)], NOW)).toMatchObject({ score: 6, isToday: false })
    expect(latestDiscomfort([], NOW)).toBeNull()
  })

  it('compares the latest day with earlier this week', () => {
    expect(feelingMessage([entry(1, 7, 7), entry(2, 9, 6), entry(3, 11, 4)], null, NOW)).toEqual({
      tone: 'better',
      text: "You're feeling better than earlier this week!",
    })
    expect(feelingMessage([entry(1, 8, 3), entry(2, 11, 6)], null, NOW).tone).toBe('worse')
    expect(feelingMessage([entry(1, 8, 5), entry(2, 11, 5)], null, NOW).tone).toBe('same')
  })

  it('uses the longer trend when this week has one day or none', () => {
    expect(feelingMessage([entry(1, 1, 7)], 'decreasing', NOW).text).toBe(
      "You've been feeling better over the last few weeks!",
    )
    expect(feelingMessage([], null, NOW).text).toBe('Log how you feel today to get started.')
  })
})

describe('FeelingOverview (patient dashboard)', () => {
  it('shows the message, the discomfort level and the graph, with no model terms', () => {
    const analytics = {
      patient_id: 'P1007',
      window_start: '2026-11-12',
      window_end: '2026-12-11',
      window_days: 30,
      summary: {
        total_entries_all_time: 1,
        entries_last_30_days: 0,
        days_with_entries_last_30_days: 0,
        average_severity_last_30_days: null,
        most_frequent_symptom: null,
      },
      daily: [],
      symptom_distribution: [],
      severity_distribution: [],
      trend: {
        status: 'insufficient_data',
        summary: '',
        direction: null,
        observed_days: 1,
        min_days_required: 5,
        slope_per_day: null,
        change_per_week: null,
        r_squared: null,
        fit_quality: null,
        evaluation: null,
        trend_line: [],
        disclaimer: '',
      },
    } as Analytics
    const { container } = renderWithProviders(<FeelingOverview analytics={analytics} entries={[entry(1, 2, 4)]} />)
    expect(screen.getByRole('status')).toHaveTextContent('Keep logging how you feel each day')
    expect(screen.getByText(/Your last discomfort level/)).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument()
    expect(screen.getByText('How have you been feeling?')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/Regression|R²|MAE|slope|model|trend line/i)
  })
})
