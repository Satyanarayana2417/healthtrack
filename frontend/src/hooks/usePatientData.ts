import { usePatient } from '../context/PatientContext'
import { api } from '../services/api'
import { useApiResource } from './useApiResource'

/** The current patient's full history, oldest first. Reloads when the patient or the data changes. */
export function useSymptomHistory() {
  const { patientId, dataVersion } = usePatient()
  return useApiResource(() => api.getSymptoms(patientId), [patientId, dataVersion])
}

/** The current patient's 30-day analytics and ML trend. */
export function useAnalytics() {
  const { patientId, dataVersion } = usePatient()
  return useApiResource(() => api.getAnalytics(patientId), [patientId, dataVersion])
}
