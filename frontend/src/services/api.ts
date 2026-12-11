import axios, { AxiosError } from 'axios'
import type {
  Analytics,
  ApiEnvelope,
  ApiErrorBody,
  AuthSession,
  AuthUser,
  LoginInput,
  NewSymptomEntry,
  PatientSummary,
  RegisterInput,
  SymptomEntry,
} from '../types/api'

export const API_BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8000').replace(/\/+$/, '')

const client = axios.create({
  baseURL: API_BASE_URL,
  // Generous: the free demo host can take up to a minute to wake up.
  timeout: 70_000,
  headers: { 'Content-Type': 'application/json' },
})

let authToken: string | null = null
let onSessionExpired: (() => void) | null = null

/** The login token sent with every request (kept in memory here; AuthContext owns storage). */
export function setAuthToken(token: string | null) {
  authToken = token
}

/** Called when the server rejects the token, so the app can return to the login page. */
export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpired = handler
}

client.interceptors.request.use((config) => {
  if (authToken) config.headers.set('Authorization', `Bearer ${authToken}`)
  return config
})

export type ApiErrorKind =
  'network' | 'timeout' | 'validation' | 'unauthorized' | 'forbidden' | 'server' | 'unavailable' | 'other'

/** One error type for the whole UI, whatever went wrong underneath. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status?: number
  readonly fieldErrors: Record<string, string>

  constructor(kind: ApiErrorKind, message: string, status?: number, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (!axios.isAxiosError(error)) {
    return new ApiError('other', 'Something unexpected happened. Please try again.')
  }
  const axiosError = error as AxiosError<ApiErrorBody>
  if (axiosError.code === 'ECONNABORTED' || axiosError.code === 'ETIMEDOUT') {
    return new ApiError('timeout', 'The server took too long to respond. Please try again.')
  }
  if (!axiosError.response) {
    return new ApiError('network', 'Cannot reach the HealthTrack server. Check your internet connection and try again.')
  }
  const { status, data } = axiosError.response
  const serverMessage = typeof data?.message === 'string' ? data.message : undefined
  const fieldErrors: Record<string, string> = {}
  for (const item of data?.errors ?? []) {
    if (item.field && !fieldErrors[item.field]) fieldErrors[item.field] = item.message
  }
  if (status === 422 || status === 400) {
    return new ApiError('validation', serverMessage ?? 'Please check the highlighted fields.', status, fieldErrors)
  }
  if (status === 401) {
    return new ApiError('unauthorized', serverMessage ?? 'Please log in to continue.', status)
  }
  if (status === 403) {
    return new ApiError('forbidden', serverMessage ?? 'You do not have access to these records.', status)
  }
  if (status === 503) {
    return new ApiError('unavailable', serverMessage ?? 'The service is temporarily unavailable.', status)
  }
  if (status >= 500) {
    return new ApiError('server', serverMessage ?? 'The server had a problem. Please try again.', status)
  }
  return new ApiError('other', serverMessage ?? `Request failed (${status}).`, status)
}

async function request<T>(promise: Promise<{ data: ApiEnvelope<T> }>): Promise<T> {
  try {
    const response = await promise
    return response.data.data
  } catch (error) {
    const apiError = toApiError(error)
    // A rejected token (expired or revoked) ends the session; a failed login attempt has no token yet.
    if (apiError.kind === 'unauthorized' && authToken) onSessionExpired?.()
    throw apiError
  }
}

export const api = {
  login: (input: LoginInput) => request<AuthSession>(client.post('/api/auth/login', input)),
  register: (input: RegisterInput) => request<AuthSession>(client.post('/api/auth/register', input)),
  me: () => request<AuthUser>(client.get('/api/auth/me')),
  getPatients: () => request<PatientSummary[]>(client.get('/api/patients')),
  renamePatient: (patientId: string, fullName: string) =>
    request<PatientSummary>(client.put(`/api/patients/${encodeURIComponent(patientId)}/name`, { full_name: fullName })),
  createPatientLogin: (patientId: string, username: string, password: string) =>
    request<PatientSummary>(
      client.post(`/api/patients/${encodeURIComponent(patientId)}/account`, { username, password }),
    ),
  resetPatientPassword: (patientId: string, password: string) =>
    request<null>(client.put(`/api/patients/${encodeURIComponent(patientId)}/password`, { password })),
  createSymptom: (entry: NewSymptomEntry) => request<SymptomEntry>(client.post('/api/symptoms', entry)),
  getSymptoms: (patientId: string) =>
    request<SymptomEntry[]>(client.get(`/api/symptoms/${encodeURIComponent(patientId)}`)),
  getAnalytics: (patientId: string) =>
    request<Analytics>(client.get(`/api/analytics/${encodeURIComponent(patientId)}`)),
}
