import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HistoryPage } from '../pages/HistoryPage'
import { ApiError, api } from '../services/api'
import { renderWithProviders } from '../test/renderWithProviders'
import type { SymptomEntry } from '../types/api'

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/api')>()
  return { ...actual, api: { createSymptom: vi.fn(), getSymptoms: vi.fn(), getAnalytics: vi.fn() } }
})
const getSymptoms = vi.mocked(api.getSymptoms)

// As the API returns them: ascending by timestamp.
const history: SymptomEntry[] = [
  {
    id: 4,
    patient_id: 'P001',
    symptom_description: 'Migraine headache',
    severity: 8,
    timestamp: '2026-12-01T09:00:00.000Z',
  },
  { id: 2, patient_id: 'P001', symptom_description: 'Fatigue', severity: 5, timestamp: '2026-12-03T09:00:00.000Z' },
  {
    id: 9,
    patient_id: 'P001',
    symptom_description: 'Mild headache',
    severity: 2,
    timestamp: '2026-12-09T09:00:00.000Z',
  },
]

const rowTexts = () => screen.getAllByTestId('history-row').map((row) => row.textContent ?? '')

describe('HistoryPage', () => {
  beforeEach(() => {
    getSymptoms.mockReset()
  })

  it('renders entries in a table with the latest entry at the bottom', async () => {
    getSymptoms.mockResolvedValue(history)
    renderWithProviders(<HistoryPage />)

    const table = await screen.findByRole('table')
    for (const header of ['S.No.', 'Symptom', 'Severity', 'Date', 'Time']) {
      expect(within(table).getByRole('columnheader', { name: header })).toBeInTheDocument()
    }
    const rows = rowTexts()
    expect(rows).toHaveLength(3)
    expect(rows[0]).toMatch(/^1Migraine headache/)
    expect(rows[2]).toMatch(/^3Mild headache/)
    expect(screen.getByText(/Showing 3 of 3 entries/)).toBeInTheDocument()
    expect(getSymptoms).toHaveBeenCalledWith('P001')
  })

  it('shows the empty state when the patient has no entries', async () => {
    getSymptoms.mockResolvedValue([])
    renderWithProviders(<HistoryPage />)

    expect(await screen.findByText('No symptoms recorded yet')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /log your first symptom/i })).toHaveAttribute('href', '/log')
  })

  it('shows an error with a retry button when loading fails', async () => {
    getSymptoms.mockImplementationOnce(async () => {
      throw new ApiError('network', 'Cannot reach the HealthTrack server.')
    })
    getSymptoms.mockResolvedValueOnce(history)
    const user = userEvent.setup()
    renderWithProviders(<HistoryPage />)

    expect(await screen.findByText('Connection problem')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /try again/i }))
    expect(await screen.findByRole('table')).toBeInTheDocument()
  })

  it('filters by text and severity without changing order or serial numbers', async () => {
    getSymptoms.mockResolvedValue(history)
    const user = userEvent.setup()
    renderWithProviders(<HistoryPage />)
    await screen.findByRole('table')

    await user.type(screen.getByPlaceholderText('Search symptoms'), 'headache')
    expect(rowTexts()).toHaveLength(2)
    expect(rowTexts()[1]).toMatch(/^3Mild headache/)

    await user.selectOptions(screen.getByRole('combobox'), 'mild')
    expect(rowTexts()).toEqual([expect.stringMatching(/^3Mild headache/)])

    await user.selectOptions(screen.getByRole('combobox'), 'moderate')
    expect(screen.getByText('No entries match these filters')).toBeInTheDocument()
  })
})
