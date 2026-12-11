/** Shapes returned by the HealthTrack API (see the backend's Pydantic schemas). */

export interface ApiEnvelope<T> {
  success: boolean
  message: string
  data: T
}

export interface ApiErrorBody {
  success: false
  message: string
  errors: { field: string | null; message: string }[]
}

export interface SymptomEntry {
  id: number
  patient_id: string
  symptom_description: string
  severity: number
  /** ISO 8601 in UTC, e.g. "2026-12-10T10:30:00.000Z" */
  timestamp: string
}

export interface NewSymptomEntry {
  patient_id: string
  symptom_description: string
  severity: number
}

export interface DailyPoint {
  date: string
  average_severity: number | null
  entry_count: number
}

export interface SymptomCount {
  symptom: string
  count: number
}

export interface TrendInsight {
  status: 'ok' | 'insufficient_data' | 'no_data'
  summary: string
  direction: 'increasing' | 'decreasing' | 'stable' | null
  observed_days: number
  min_days_required: number
  slope_per_day: number | null
  change_per_week: number | null
  r_squared: number | null
  fit_quality: 'strong' | 'moderate' | 'weak' | null
  evaluation: {
    method: string
    train_days: number
    test_days: number
    mae: number
    baseline_mae: number
    beats_baseline: boolean
  } | null
  trend_line: { date: string; estimated_severity: number }[]
  disclaimer: string
}

export interface Analytics {
  patient_id: string
  window_start: string
  window_end: string
  window_days: number
  summary: {
    total_entries_all_time: number
    entries_last_30_days: number
    days_with_entries_last_30_days: number
    average_severity_last_30_days: number | null
    most_frequent_symptom: SymptomCount | null
  }
  daily: DailyPoint[]
  symptom_distribution: SymptomCount[]
  severity_distribution: { severity: number; count: number }[]
  trend: TrendInsight
}

export type Role = 'admin' | 'patient'

export interface AuthUser {
  id: number
  username: string
  full_name: string
  role: Role
  /** The patient's own ID; null for administrators. */
  patient_id: string | null
}

export interface AuthSession {
  access_token: string
  token_type: 'bearer'
  /** ISO 8601 in UTC */
  expires_at: string
  user: AuthUser
}

export interface LoginInput {
  username: string
  password: string
}

export interface RegisterInput extends LoginInput {
  full_name: string
}

export interface PatientSummary {
  patient_id: string
  /** Account holder's name; null for records without an account */
  full_name: string | null
  /** False for records that have no login account (sample data) */
  has_account: boolean
  entries: number
  last_entry_at: string | null
}
