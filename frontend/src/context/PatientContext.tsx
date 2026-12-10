import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

const STORAGE_KEY = 'healthtrack.patientId'
export const DEFAULT_PATIENT_ID = 'P001'

interface PatientContextValue {
  patientId: string
  setPatientId: (id: string) => void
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
  const [patientId, setId] = useState(() => initialPatientId ?? readStoredId())
  const [dataVersion, setDataVersion] = useState(0)

  const setPatientId = useCallback((id: string) => {
    setId(id)
    try {
      localStorage.setItem(STORAGE_KEY, id)
    } catch {
      /* storage may be unavailable (private mode); the choice still applies for this visit */
    }
  }, [])
  const refresh = useCallback(() => setDataVersion((v) => v + 1), [])

  const value = useMemo(
    () => ({ patientId, setPatientId, dataVersion, refresh }),
    [patientId, setPatientId, dataVersion, refresh],
  )
  return <PatientContext.Provider value={value}>{children}</PatientContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePatient(): PatientContextValue {
  const value = useContext(PatientContext)
  if (!value) throw new Error('usePatient must be used inside <PatientProvider>')
  return value
}
