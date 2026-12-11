import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PatientNameEditor } from '../components/dashboard/PatientNameEditor'
import { usePatient } from '../context/PatientContext'
import { api } from '../services/api'
import { renderWithProviders } from '../test/renderWithProviders'
import type { PatientSummary } from '../types/api'

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/api')>()
  return { ...actual, api: { getPatients: vi.fn(), renamePatient: vi.fn() } }
})
const getPatients = vi.mocked(api.getPatients)
const renamePatient = vi.mocked(api.renamePatient)

const p001: PatientSummary = {
  patient_id: 'P001',
  full_name: null,
  has_account: false,
  entries: 22,
  last_entry_at: '2026-12-10T09:00:00.000Z',
}

describe('PatientNameEditor (admin)', () => {
  beforeEach(() => {
    getPatients.mockReset()
    renamePatient.mockReset()
    getPatients.mockResolvedValue([p001])
  })

  it('names records that have no account', async () => {
    const renamed = { ...p001, full_name: 'Priya Nair' }
    renamePatient.mockImplementation(async () => {
      getPatients.mockResolvedValue([renamed]) // the server now returns the new name
      return renamed
    })
    const user = userEvent.setup()
    renderWithProviders(<PatientNameEditor />, { patientId: 'P001' })

    await user.click(await screen.findByRole('button', { name: 'Add name' }))
    await user.type(screen.getByLabelText('Name for patient P001'), 'Priya Nair')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(renamePatient).toHaveBeenCalledWith('P001', 'Priya Nair')
    expect(await screen.findByText('· Priya Nair', { exact: false })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit name' })).toBeInTheDocument()
  })

  it('rejects an email address without calling the server', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PatientNameEditor />, { patientId: 'P001' })
    await user.click(await screen.findByRole('button', { name: 'Add name' }))
    await user.type(screen.getByLabelText('Name for patient P001'), 'john@gmail.com{Enter}')
    await waitFor(() =>
      expect(screen.getByLabelText('Name for patient P001')).toHaveAccessibleDescription(
        'Enter your name, not an email address.',
      ),
    )
    expect(renamePatient).not.toHaveBeenCalled()
  })
  it("never shows the previous patient's name under a newly picked ID", async () => {
    getPatients.mockResolvedValue([{ ...p001, full_name: 'Priya Nair' }])
    function Switcher() {
      const { setPatientId } = usePatient()
      return <button onClick={() => setPatientId('P003')}>switch</button>
    }
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <Switcher />
        <PatientNameEditor />
      </>,
      { patientId: 'P001' },
    )
    expect(await screen.findByText('· Priya Nair', { exact: false })).toBeInTheDocument()

    getPatients.mockReturnValue(new Promise(() => {})) // P003's list request is still loading
    await user.click(screen.getByRole('button', { name: 'switch' }))
    expect(await screen.findByText('Patient P003', { exact: false })).toBeInTheDocument()
    expect(screen.queryByText('Priya Nair', { exact: false })).not.toBeInTheDocument()
  })
})
