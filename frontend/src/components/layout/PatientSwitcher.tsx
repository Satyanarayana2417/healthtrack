import { Check, UserRound } from 'lucide-react'
import { useEffect, useId, useState, type FormEvent } from 'react'
import { usePatient } from '../../context/PatientContext'
import { patientIdSchema } from '../../utils/validation'

/** Lets the viewer switch between patients (demo: P001, P002). Applies on Enter or the check button. */
export function PatientSwitcher() {
  const { patientId, setPatientId } = usePatient()
  const [draft, setDraft] = useState(patientId)
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()

  useEffect(() => setDraft(patientId), [patientId])

  const apply = (event: FormEvent) => {
    event.preventDefault()
    const parsed = patientIdSchema.safeParse(draft)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid patient ID.')
      return
    }
    setError(null)
    setPatientId(parsed.data)
  }

  const changed = draft.trim().toUpperCase() !== patientId

  return (
    <form onSubmit={apply} className="relative" noValidate>
      <label htmlFor={inputId} className="sr-only">
        Patient ID
      </label>
      <div
        className={`flex h-10 items-center rounded-xl border bg-surface pl-3 transition-colors focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/10 ${error ? 'border-rose-400' : 'border-line hover:border-line-strong'}`}
      >
        <UserRound className="size-4 shrink-0 text-muted" aria-hidden />
        <span className="ml-2 hidden text-xs font-medium text-muted sm:inline">Patient</span>
        <input
          id={inputId}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            setError(null)
          }}
          maxLength={50}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className="num w-20 min-w-0 bg-transparent px-2 text-base font-semibold text-ink uppercase outline-none sm:w-24 sm:text-sm"
        />
        <button
          type="submit"
          disabled={!changed}
          className="mr-1 grid size-8 place-items-center rounded-lg text-brand-600 transition-colors hover:bg-brand-50 disabled:text-line-strong disabled:hover:bg-transparent"
          aria-label="Switch patient"
          title="Switch patient"
        >
          <Check className="size-4" aria-hidden />
        </button>
      </div>
      {error && (
        <p
          id={`${inputId}-error`}
          role="alert"
          className="absolute top-12 right-0 z-30 w-64 rounded-lg border border-rose-200 bg-white p-2.5 text-xs text-rose-700 shadow-lg"
        >
          {error}
        </p>
      )}
    </form>
  )
}
