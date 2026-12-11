import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from './AuthContext'

const STORAGE_KEY = 'healthtrack.patientId'
export const DEFAULT_PATIENT_ID = 'P001'

interface PatientContextValue {
  patientId: string
  setPatientId: (id: string) => void
  /** Administrators can switch patients; a patient is always on their own ID. */
  canSwitchPatient: boolean
  /** Increases after every change to the data; pages reload when it changes. */
  dataVersion: number
  refresh: () => void
}

const PatientContext = createContext<PatientContextValue | null>(null)

function readStoredId(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_PATIENT_ID
  } catch {
    return DEFAULT_PATIENT_ID
  }
}

export function PatientProvider({ children, initialPatientId }: { children: ReactNode; initialPatientId?: string }) {
  const { user } = useAuth()
  const ownId = user?.role === 'patient' ? user.patient_id : null
  const [chosenId, setId] = useState(() => initialPatientId ?? readStoredId())
  const [dataVersion, setDataVersion] = useState(0)
  const patientId = ownId ?? chosenId
  const canSwitchPatient = ownId === null

  const setPatientId = useCallback(
    (id: string) => {
      if (!canSwitchPatient) return
      setId(id)
      try {
        localStorage.setItem(STORAGE_KEY, id)
      } catch {
        /* storage may be unavailable (private mode); the choice still applies for this visit */
      }
    },
    [canSwitchPatient],
  )
  const refresh = useCallback(() => setDataVersion((v) => v + 1), [])

  const value = useMemo(
    () => ({ patientId, setPatientId, canSwitchPatient, dataVersion, refresh }),
    [patientId, setPatientId, canSwitchPatient, dataVersion, refresh],
  )
  return <PatientContext.Provider value={value}>{children}</PatientContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePatient(): PatientContextValue {
  const value = useContext(PatientContext)
  if (!value) throw new Error('usePatient must be used inside <PatientProvider>')
  return value
}
