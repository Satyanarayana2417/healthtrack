import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PatientSwitcher } from '../components/layout/PatientSwitcher'
import { api } from '../services/api'
import { renderWithProviders } from '../test/renderWithProviders'
import type { PatientSummary } from '../types/api'

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/api')>()
  return { ...actual, api: { getPatients: vi.fn() } }
})
const getPatients = vi.mocked(api.getPatients)

const patients: PatientSummary[] = [
  { patient_id: 'P001', full_name: null, has_account: false, entries: 22, last_entry_at: '2026-12-10T09:00:00.000Z' },
  {
    patient_id: 'P1001',
    full_name: 'Asha Reddy',
    has_account: true,
    entries: 3,
    last_entry_at: '2026-12-11T09:00:00.000Z',
  },
  { patient_id: 'P1002', full_name: 'Ravi Kumar', has_account: false, entries: 0, last_entry_at: null },
]

const optionTexts = () => screen.getAllByRole('option').map((o) => o.textContent ?? '')

describe('PatientSwitcher', () => {
  beforeEach(() => {
    getPatients.mockReset()
    getPatients.mockResolvedValue(patients)
  })

  it('lists every patient with name and entry count, whatever is selected', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PatientSwitcher />, { patientId: 'P001' })
    await user.click(screen.getByRole('button', { name: /choose patient/i }))

    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3))
    const texts = optionTexts()
    expect(texts[0]).toContain('No name yet')
    expect(texts.join(' ')).not.toContain('login')
    expect(texts[0]).toContain('22 entries')
    expect(texts[1]).toContain('Asha Reddy')
    expect(texts[2]).toContain('Ravi Kumar')
    expect(texts[2]).toContain('0 entries')
    expect(screen.getByRole('option', { name: /P001/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('3 patients')).toBeInTheDocument()
  })

  it('filters by name and switches patient on click', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PatientSwitcher />, { patientId: 'P001' })
    await user.click(screen.getByRole('button', { name: /choose patient/i }))
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3))

    await user.type(screen.getByRole('combobox', { name: 'Search patients' }), 'ravi')
    expect(optionTexts()).toHaveLength(1)
    await user.click(screen.getByRole('option', { name: /Ravi Kumar/ }))

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Patient P1002, Ravi Kumar/ })).toBeInTheDocument()
  })

  it('opens a typed ID that is not listed, with the keyboard', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PatientSwitcher />, { patientId: 'P001' })
    await user.click(screen.getByRole('button', { name: /choose patient/i }))
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3))

    await user.type(screen.getByRole('combobox', { name: 'Search patients' }), 'p777{Enter}')
    const trigger = screen.getByRole('button', { name: /Patient P777/ })
    expect(trigger).toHaveFocus()
    expect(within(trigger).getByText('P777')).toBeInTheDocument()
  })
})
