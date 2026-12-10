import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SymptomForm } from '../components/symptoms/SymptomForm'
import { ApiError, api } from '../services/api'
import { renderWithProviders } from '../test/renderWithProviders'

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/api')>()
  return { ...actual, api: { createSymptom: vi.fn(), getSymptoms: vi.fn(), getAnalytics: vi.fn() } }
})
const createSymptom = vi.mocked(api.createSymptom)

const saved = {
  id: 1,
  patient_id: 'P001',
  symptom_description: 'Headache',
  severity: 7,
  timestamp: '2026-12-10T10:30:00.000Z',
}

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Symptom description'), 'Headache')
  await user.click(screen.getByRole('radio', { name: '7 – High' }))
}

describe('SymptomForm', () => {
  beforeEach(() => {
    createSymptom.mockReset() // block body: a function returned from beforeEach would run as cleanup
  })

  it('renders every field of the form', () => {
    renderWithProviders(<SymptomForm />)
    expect(screen.getByLabelText('Patient ID')).toHaveValue('P001')
    expect(screen.getByLabelText('Symptom description')).toBeInTheDocument()
    expect(screen.getAllByRole('radio')).toHaveLength(10)
    expect(screen.getByText('Recorded at')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /save entry/i })).toBeEnabled()
  })

  it('shows validation errors and sends nothing when fields are empty', async () => {
    const user = userEvent.setup()
    renderWithProviders(<SymptomForm />)
    await user.type(screen.getByLabelText('Symptom description'), '    ')
    await user.click(screen.getByRole('button', { name: /save entry/i }))

    expect(await screen.findByText('Describe your symptom.')).toBeInTheDocument()
    expect(screen.getByText('Choose a severity from 1 to 10.')).toBeInTheDocument()
    expect(createSymptom).not.toHaveBeenCalled()
  })

  it('rejects an invalid patient ID before calling the API', async () => {
    const user = userEvent.setup()
    renderWithProviders(<SymptomForm />)
    await user.clear(screen.getByLabelText('Patient ID'))
    await user.type(screen.getByLabelText('Patient ID'), 'P 01!')
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /save entry/i }))

    expect(await screen.findByText(/Use 1–50 letters/)).toBeInTheDocument()
    expect(createSymptom).not.toHaveBeenCalled()
  })

  it('submits a valid entry, confirms it and resets the form', async () => {
    createSymptom.mockResolvedValue(saved)
    const user = userEvent.setup()
    renderWithProviders(<SymptomForm />)
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /save entry/i }))

    await waitFor(() =>
      expect(createSymptom).toHaveBeenCalledWith({ patient_id: 'P001', symptom_description: 'Headache', severity: 7 }),
    )
    expect(await screen.findByText('Symptom recorded')).toBeInTheDocument()
    expect(screen.getByLabelText('Symptom description')).toHaveValue('')
    expect(screen.getByRole('radio', { name: '7 – High' })).not.toBeChecked()
  })

  it('shows an error message and keeps the input when the network fails', async () => {
    createSymptom.mockImplementation(async () => {
      throw new ApiError(
        'network',
        'Cannot reach the HealthTrack server. Check your internet connection and try again.',
      )
    })
    const user = userEvent.setup()
    renderWithProviders(<SymptomForm />)
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /save entry/i }))

    expect(await screen.findByText('Your entry was not saved')).toBeInTheDocument()
    expect(screen.getAllByText(/Cannot reach the HealthTrack server/).length).toBeGreaterThan(0)
    expect(screen.getByLabelText('Symptom description')).toHaveValue('Headache')
  })

  it('shows field errors returned by the server', async () => {
    createSymptom.mockImplementation(async () => {
      throw new ApiError('validation', 'Severity must be a whole number from 1 to 10.', 422, {
        severity: 'Severity must be a whole number from 1 to 10.',
      })
    })
    const user = userEvent.setup()
    renderWithProviders(<SymptomForm />)
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /save entry/i }))

    expect(await screen.findAllByText('Severity must be a whole number from 1 to 10.')).not.toHaveLength(0)
  })

  it('sends only one request when the button is clicked twice', async () => {
    let resolve: (value: typeof saved) => void = () => {}
    createSymptom.mockImplementation(() => new Promise((r) => (resolve = r)))
    const user = userEvent.setup()
    renderWithProviders(<SymptomForm />)
    await fillValidForm(user)
    const button = screen.getByRole('button', { name: /save entry/i })
    await user.click(button)
    await user.click(button)

    expect(screen.getByRole('button', { name: /saving/i })).toBeDisabled()
    resolve(saved)
    await screen.findByText('Symptom recorded')
    expect(createSymptom).toHaveBeenCalledTimes(1)
  })
})
