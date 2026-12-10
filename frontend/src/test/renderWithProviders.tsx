import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { PatientProvider } from '../context/PatientContext'
import { ToastProvider } from '../context/ToastContext'

export function renderWithProviders(ui: ReactElement, { patientId = 'P001' } = {}) {
  return render(
    <MemoryRouter>
      <PatientProvider initialPatientId={patientId}>
        <ToastProvider>{ui}</ToastProvider>
      </PatientProvider>
    </MemoryRouter>,
  )
}
