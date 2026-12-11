import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../context/AuthContext'
import { PatientProvider } from '../context/PatientContext'
import { ToastProvider } from '../context/ToastContext'
import type { AuthSession, AuthUser } from '../types/api'

export const ADMIN: AuthUser = { id: 1, username: 'admin', full_name: 'Administrator', role: 'admin', patient_id: null }

export function sessionFor(user: AuthUser): AuthSession {
  return {
    access_token: 'test-token',
    token_type: 'bearer',
    expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    user,
  }
}

export function renderWithProviders(
  ui: ReactElement,
  { patientId = 'P001', user = ADMIN as AuthUser | null, route = '/' } = {},
) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider initialSession={user ? sessionFor(user) : null}>
        <PatientProvider initialPatientId={patientId}>
          <ToastProvider>{ui}</ToastProvider>
        </PatientProvider>
      </AuthProvider>
    </MemoryRouter>,
  )
}
