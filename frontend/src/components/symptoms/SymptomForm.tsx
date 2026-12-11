import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Clock3, Loader2, Send } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { usePatient } from '../../context/PatientContext'
import { useToast } from '../../context/ToastContext'
import { api, toApiError } from '../../services/api'
import { localTimeZone } from '../../utils/format'
import { bandFor } from '../../utils/severity'
import {
  DESCRIPTION_MAX,
  symptomFormSchema,
  type SymptomFormInput,
  type SymptomFormValues,
} from '../../utils/validation'
import { SeveritySelector } from './SeveritySelector'

const QUICK_PICKS = ['Headache', 'Fatigue', 'Nausea', 'Dizziness', 'Cough', 'Back pain']
const FORM_FIELDS = ['patient_id', 'symptom_description', 'severity'] as const

const nowFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

function useNow(intervalMs = 15_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

export function SymptomForm() {
  const { patientId, setPatientId, canSwitchPatient, refresh } = usePatient()
  const toast = useToast()
  const now = useNow()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const inFlight = useRef(false) // blocks a second submit even before React re-renders

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SymptomFormInput, unknown, SymptomFormValues>({
    resolver: zodResolver(symptomFormSchema),
    defaultValues: { patient_id: patientId, symptom_description: '', severity: undefined },
  })

  const description = watch('symptom_description') ?? ''

  // Follow the patient chosen in the header.
  useEffect(() => setValue('patient_id', patientId), [patientId, setValue])

  const onSubmit = async (values: SymptomFormValues) => {
    if (inFlight.current) return
    inFlight.current = true
    setSubmitError(null)
    try {
      const saved = await api.createSymptom(values)
      toast({
        tone: 'success',
        title: 'Symptom recorded',
        detail: `${saved.symptom_description} · severity ${saved.severity} (${bandFor(saved.severity).label})`,
      })
      reset({ patient_id: saved.patient_id, symptom_description: '', severity: undefined })
      if (saved.patient_id !== patientId) setPatientId(saved.patient_id)
      refresh()
    } catch (err) {
      const error = toApiError(err)
      for (const field of FORM_FIELDS) {
        const message = error.fieldErrors[field]
        if (message) setError(field, { type: 'server', message })
      }
      setSubmitError(error.message)
      toast({ tone: 'error', title: 'Entry not saved', detail: error.message })
    } finally {
      inFlight.current = false
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6" aria-busy={isSubmitting}>
      {submitError && (
        <div
          role="alert"
          className="flex gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-sm text-rose-900"
        >
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-rose-600" aria-hidden />
          <div>
            <p className="font-semibold">Your entry was not saved</p>
            <p className="mt-0.5 text-rose-800">{submitError}</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)]">
        <div>
          <label htmlFor="patient_id" className="label">
            Patient ID
          </label>
          <input
            id="patient_id"
            {...register('patient_id')}
            readOnly={!canSwitchPatient}
            autoComplete="off"
            spellCheck={false}
            className={`field num uppercase ${!canSwitchPatient ? 'cursor-default bg-canvas text-ink-soft' : ''} ${errors.patient_id ? 'field-error' : ''}`}
            aria-invalid={Boolean(errors.patient_id)}
            aria-describedby={
              errors.patient_id ? 'patient_id-error' : !canSwitchPatient ? 'patient_id-hint' : undefined
            }
          />
          {!canSwitchPatient && !errors.patient_id && (
            <p id="patient_id-hint" className="mt-1.5 text-xs text-muted">
              Linked to your account.
            </p>
          )}
          {errors.patient_id && (
            <p id="patient_id-error" role="alert" className="mt-1.5 text-sm text-rose-700">
              {errors.patient_id.message}
            </p>
          )}
        </div>
        <div>
          <p className="label">Recorded at</p>
          <p className="flex h-11 items-center gap-2 rounded-xl border border-dashed border-line-strong bg-canvas/60 px-3.5 text-sm text-ink-soft">
            <Clock3 className="size-4 shrink-0 text-muted" aria-hidden />
            <span className="num truncate">{nowFormat.format(now)}</span>
          </p>
          <p className="mt-1.5 text-xs text-muted">
            Shown in your time zone ({localTimeZone()}). The server stamps the exact time in UTC.
          </p>
        </div>
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="symptom_description" className="label">
            Symptom description
          </label>
          <span className={`num text-xs ${description.length > DESCRIPTION_MAX ? 'text-rose-700' : 'text-muted'}`}>
            {description.length}/{DESCRIPTION_MAX}
          </span>
        </div>
        <textarea
          id="symptom_description"
          rows={3}
          placeholder="What do you feel? For example: throbbing headache behind the eyes"
          {...register('symptom_description')}
          className={`field h-auto min-h-24 resize-y py-3 leading-relaxed ${errors.symptom_description ? 'field-error' : ''}`}
          aria-invalid={Boolean(errors.symptom_description)}
          aria-describedby={errors.symptom_description ? 'symptom_description-error' : undefined}
        />
        {errors.symptom_description && (
          <p id="symptom_description-error" role="alert" className="mt-1.5 text-sm text-rose-700">
            {errors.symptom_description.message}
          </p>
        )}
        <div className="mt-2.5 flex flex-wrap gap-2" aria-label="Common symptoms">
          {QUICK_PICKS.map((pick) => (
            <button
              key={pick}
              type="button"
              onClick={() => setValue('symptom_description', pick, { shouldValidate: true, shouldDirty: true })}
              className="h-8 rounded-full border border-line bg-surface px-3 text-xs font-medium text-ink-soft transition-colors hover:border-brand-500 hover:text-brand-700"
            >
              {pick}
            </button>
          ))}
        </div>
      </div>

      <Controller
        control={control}
        name="severity"
        render={({ field, fieldState }) => (
          <SeveritySelector
            name="severity"
            value={field.value}
            onChange={(n) => field.onChange(n)}
            error={fieldState.error?.message}
          />
        )}
      />

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted">Each entry is saved as a new record. Earlier entries are never changed.</p>
        <button type="submit" className="btn-primary h-11 px-6" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden /> Saving…
            </>
          ) : (
            <>
              <Send className="size-4" aria-hidden /> Save entry
            </>
          )}
        </button>
      </div>
    </form>
  )
}
