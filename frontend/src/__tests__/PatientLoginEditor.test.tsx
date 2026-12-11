import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PatientLoginEditor } from '../components/dashboard/PatientLoginEditor'
import { ApiError, api } from '../services/api'
import { renderWithProviders } from '../test/renderWithProviders'
import type { PatientSummary } from '../types/api'

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/api')>()
  return { ...actual, api: { createPatientLogin: vi.fn(), resetPatientPassword: vi.fn() } }
})
const createPatientLogin = vi.mocked(api.createPatientLogin)
const resetPatientPassword = vi.mocked(api.resetPatientPassword)

const priya: PatientSummary = {
  patient_id: 'P001',
  full_name: 'Priya Nair',
  has_account: false,
  entries: 22,
  last_entry_at: null,
}

describe('PatientLoginEditor (admin)', () => {
  beforeEach(() => {
    createPatientLogin.mockReset()
    resetPatientPassword.mockReset()
  })

  it('creates a login for named records', async () => {
    createPatientLogin.mockResolvedValue({ ...priya, has_account: true })
    const user = userEvent.setup()
    renderWithProviders(<PatientLoginEditor patient={priya} />, { patientId: 'P001' })
    await user.click(screen.getByRole('button', { name: 'Create login' }))
    await user.type(screen.getByLabelText('Username'), 'priya')
    await user.type(screen.getByLabelText('Password'), 'weak')
    await user.click(screen.getByRole('button', { name: 'Create login' }))
    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument()
    expect(createPatientLogin).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText('Password'))
    await user.type(screen.getByLabelText('Password'), 'sunrise2026')
    await user.click(screen.getByRole('button', { name: 'Create login' }))
    expect(createPatientLogin).toHaveBeenCalledWith('P001', 'priya', 'sunrise2026')
    expect(await screen.findByText(/can now log in as priya/)).toBeInTheDocument()
  })

  it('shows a taken username next to the field', async () => {
    createPatientLogin.mockRejectedValue(
      new ApiError('other', 'That username is already taken. Please choose another.', 409),
    )
    const user = userEvent.setup()
    renderWithProviders(<PatientLoginEditor patient={priya} />, { patientId: 'P001' })
    await user.click(screen.getByRole('button', { name: 'Create login' }))
    await user.type(screen.getByLabelText('Username'), 'meena')
    await user.type(screen.getByLabelText('Password'), 'sunrise2026')
    await user.click(screen.getByRole('button', { name: 'Create login' }))
    expect(await screen.findByText('That username is already taken. Please choose another.')).toBeInTheDocument()
  })

  it('resets the password of a patient who has a login', async () => {
    resetPatientPassword.mockResolvedValue(null)
    const user = userEvent.setup()
    renderWithProviders(<PatientLoginEditor patient={{ ...priya, has_account: true }} />, { patientId: 'P001' })
    await user.click(screen.getByRole('button', { name: 'Reset password' }))
    expect(screen.queryByLabelText('Username')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('New password'), 'newpass456')
    await user.click(screen.getByRole('button', { name: 'Save password' }))
    expect(resetPatientPassword).toHaveBeenCalledWith('P001', 'newpass456')
  })

  it('stays hidden for records without a name', () => {
    renderWithProviders(<PatientLoginEditor patient={{ ...priya, full_name: null }} />, { patientId: 'P001' })
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
