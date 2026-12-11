import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { toApiError } from '../services/api'

function axiosError(status?: number, data?: unknown, code?: string) {
  const config = { headers: new AxiosHeaders() }
  const response = status ? { status, statusText: '', headers: {}, config, data } : undefined
  return new AxiosError('failed', code, config, null, response)
}

describe('toApiError', () => {
  it('turns a missing response into a friendly network error', () => {
    const error = toApiError(axiosError(undefined, undefined, 'ERR_NETWORK'))
    expect(error.kind).toBe('network')
    expect(error.message).toMatch(/Cannot reach the HealthTrack server/)
  })

  it('keeps per-field messages from a 422 response', () => {
    const error = toApiError(
      axiosError(422, {
        success: false,
        message: 'Please fix 2 problems in the request.',
        errors: [
          { field: 'symptom_description', message: 'Symptom description cannot be empty.' },
          { field: 'severity', message: 'Severity must be a whole number from 1 to 10.' },
        ],
      }),
    )
    expect(error.kind).toBe('validation')
    expect(error.fieldErrors).toEqual({
      symptom_description: 'Symptom description cannot be empty.',
      severity: 'Severity must be a whole number from 1 to 10.',
    })
  })

  it('maps 503 and 500 responses to server errors with the API message', () => {
    expect(toApiError(axiosError(503, { message: 'The database is not reachable right now.' })).kind).toBe(
      'unavailable',
    )
    const serverError = toApiError(axiosError(500, { message: 'Something went wrong on our side.' }))
    expect(serverError.kind).toBe('server')
    expect(serverError.message).toBe('Something went wrong on our side.')
  })

  it('separates "not logged in" from "not allowed"', () => {
    expect(toApiError(axiosError(401, { message: 'Please log in to continue.' })).kind).toBe('unauthorized')
    expect(toApiError(axiosError(403, { message: 'Only administrators can do this.' })).kind).toBe('forbidden')
  })

  it('reports timeouts separately', () => {
    expect(toApiError(axiosError(undefined, undefined, 'ECONNABORTED')).kind).toBe('timeout')
  })
})
