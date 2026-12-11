import { Pencil } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { usePatient } from '../../context/PatientContext'
import { useToast } from '../../context/ToastContext'
import { ApiError, api } from '../../services/api'
import type { PatientSummary } from '../../types/api'
import { fullNameSchema } from '../../utils/validation'
import { PatientLoginEditor } from './PatientLoginEditor'

/** Admin-only line under the page title: "Patient P001 · Priya Nair" with an inline rename form. */
export function PatientNameEditor() {
  const { patientId, dataVersion, refresh } = usePatient()
  const toast = useToast()
  const [patient, setPatient] = useState<PatientSummary | null>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const editRef = useRef<HTMLButtonElement>(null)
  const inputId = useId()

  useEffect(() => {
    let live = true
    api
      .getPatients()
      .then((list) => live && setPatient(list.find((p) => p.patient_id === patientId) ?? null))
      .catch(() => live && setPatient(null))
    return () => {
      live = false
    }
  }, [patientId, dataVersion])

  useEffect(() => {
    setEditing(false)
    setError(null)
  }, [patientId])

  useEffect(() => {
    if (editing) inputRef.current?.select()
  }, [editing])

  // After switching patients the old record stays in state until the new fetch returns: never show it under the new ID.
  const name = patient?.patient_id === patientId ? (patient.full_name ?? null) : null

  const start = () => {
    setDraft(name ?? '')
    setError(null)
    setEditing(true)
  }

  const cancel = () => {
    setEditing(false)
    setError(null)
    window.setTimeout(() => editRef.current?.focus())
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const parsed = fullNameSchema.safeParse(draft)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a name.')
      return
    }
    setSaving(true)
    try {
      const updated = await api.renamePatient(patientId, parsed.data)
      setPatient(updated)
      setEditing(false)
      toast({ tone: 'success', title: 'Name saved', detail: `${patientId} is now ${updated.full_name}.` })
      refresh()
      window.setTimeout(() => editRef.current?.focus())
    } catch (err) {
      setError(err instanceof ApiError ? (err.fieldErrors.full_name ?? err.message) : 'Name not saved.')
    } finally {
      setSaving(false)
    }
  }

  if (editing) {
    return (
      <form onSubmit={save} noValidate className="mb-2 flex flex-wrap items-start gap-2">
        <label htmlFor={inputId} className="sr-only">
          Name for patient {patientId}
        </label>
        <div className="min-w-0 flex-1 sm:max-w-xs">
          <input
            ref={inputRef}
            id={inputId}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value)
              setError(null)
            }}
            onKeyDown={(e) => e.key === 'Escape' && cancel()}
            maxLength={100}
            autoComplete="off"
            placeholder={`Name for ${patientId}`}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${inputId}-error` : undefined}
            className={`field h-10 ${error ? 'field-error' : ''}`}
          />
          {error && (
            <p id={`${inputId}-error`} className="mt-1 text-xs text-rose-700">
              {error}
            </p>
          )}
        </div>
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" className="btn-ghost" onClick={cancel} disabled={saving}>
          Cancel
        </button>
      </form>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-brand-600">
      <span>
        Patient {patientId}
        {name && <span className="text-ink-soft"> · {name}</span>}
      </span>
      <button
        ref={editRef}
        type="button"
        onClick={start}
        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-muted transition-colors hover:bg-canvas hover:text-ink"
      >
        <Pencil className="size-3" aria-hidden /> {name ? 'Edit name' : 'Add name'}
      </button>
      {patient && <PatientLoginEditor patient={patient} />}
    </div>
  )
}
