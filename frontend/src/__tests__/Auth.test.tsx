import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SymptomForm } from '../components/symptoms/SymptomForm'
import { AuthPage } from '../pages/AuthPage'
import { ApiError, api } from '../services/api'
import { renderWithProviders, sessionFor } from '../test/renderWithProviders'
import type { AuthUser } from '../types/api'
import { firstName } from '../utils/format'

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/api')>()
  return {
    ...actual,
    api: { login: vi.fn(), register: vi.fn(), createSymptom: vi.fn(), getSymptoms: vi.fn(), getAnalytics: vi.fn() },
  }
})
const login = vi.mocked(api.login)
const registerAccount = vi.mocked(api.register)

const PATIENT: AuthUser = { id: 7, username: 'asha', full_name: 'Asha Rao', role: 'patient', patient_id: 'P1007' }

function renderAuth(mode: 'login' | 'register') {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="/" element={<p>Dashboard home</p>} />
    </Routes>,
    { user: null, route: `/${mode}` },
  )
}

describe('Login and sign-up', () => {
  beforeEach(() => {
    login.mockReset() // block bodies: a function returned from beforeEach would run as cleanup
    registerAccount.mockReset()
  })

  it('asks for both fields before calling the server', async () => {
    const user = userEvent.setup()
    renderAuth('login')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Enter your username.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(login).not.toHaveBeenCalled()
  })

  it('logs in and opens the dashboard', async () => {
    login.mockResolvedValue(sessionFor(PATIENT))
    const user = userEvent.setup()
    renderAuth('login')
    await user.type(screen.getByLabelText('Username'), 'asha')
    await user.type(screen.getByLabelText('Password'), 'sunrise2026')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Dashboard home')).toBeInTheDocument()
    expect(login).toHaveBeenCalledWith({ username: 'asha', password: 'sunrise2026' })
  })

  it('shows the server message for a wrong password and keeps the user on the page', async () => {
    login.mockRejectedValue(new ApiError('unauthorized', 'Incorrect username or password.', 401))
    const user = userEvent.setup()
    renderAuth('login')
    await user.type(screen.getByLabelText('Username'), 'asha')
    await user.type(screen.getByLabelText('Password'), 'wrong-pass1')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Incorrect username or password.')).toBeInTheDocument()
    expect(screen.queryByText('Dashboard home')).not.toBeInTheDocument()
  })

  it('rejects a weak password at sign-up without calling the server', async () => {
    const user = userEvent.setup()
    renderAuth('register')
    await user.type(screen.getByLabelText('Full name'), 'Asha Rao')
    await user.type(screen.getByLabelText('Username'), 'asha')
    await user.type(screen.getByLabelText('Password'), 'lettersonly')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Include at least one digit.')).toBeInTheDocument()
    expect(registerAccount).not.toHaveBeenCalled()
  })

  it('rejects an email address typed as the full name', async () => {
    const user = userEvent.setup()
    renderAuth('register')
    await user.type(screen.getByLabelText('Full name'), 'John@gmail.com')
    await user.type(screen.getByLabelText('Username'), 'john')
    await user.type(screen.getByLabelText('Password'), 'sunrise2026')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await waitFor(() =>
      expect(screen.getByLabelText('Full name')).toHaveAccessibleDescription('Enter your name, not an email address.'),
    )
    expect(registerAccount).not.toHaveBeenCalled()
  })

  it('greets with a clean first name, even for an older account that stored an email', () => {
    expect(firstName('  Asha   Rao ')).toBe('Asha')
    expect(firstName('John@gmail.com')).toBe('John')
    expect(firstName('john.smith@mail.com')).toBe('John')
  })

  it('shows a taken username next to the username field', async () => {
    registerAccount.mockRejectedValue(
      new ApiError('other', 'That username is already taken. Please choose another.', 409),
    )
    const user = userEvent.setup()
    renderAuth('register')
    await user.type(screen.getByLabelText('Full name'), 'Asha Rao')
    await user.type(screen.getByLabelText('Username'), 'asha')
    await user.type(screen.getByLabelText('Password'), 'sunrise2026')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await waitFor(() =>
      expect(screen.getByLabelText('Username')).toHaveAccessibleDescription(
        'That username is already taken. Please choose another.',
      ),
    )
  })

  it('locks the patient ID to the logged-in patient', () => {
    renderWithProviders(<SymptomForm />, { user: PATIENT, patientId: 'P001' })
    const field = screen.getByLabelText('Patient ID')
    expect(field).toHaveValue('P1007')
    expect(field).toHaveAttribute('readonly')
  })
})
