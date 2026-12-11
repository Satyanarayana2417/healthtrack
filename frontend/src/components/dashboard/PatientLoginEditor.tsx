import { Eye, EyeOff, KeyRound } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { usePatient } from '../../context/PatientContext'
import { useToast } from '../../context/ToastContext'
import { ApiError, api } from '../../services/api'
import type { PatientSummary } from '../../types/api'
import { newPasswordSchema, usernameSchema } from '../../utils/validation'

type Errors = { username?: string; password?: string; form?: string }

/**
 * Admin-only: give a named patient without an account a login ("Create login"),
 * or set a new password for a patient who has one ("Reset password").
 */
export function PatientLoginEditor({ patient }: { patient: PatientSummary }) {
  const { refresh } = usePatient()
  const toast = useToast()
  const creating = !patient.has_account
  const [open, setOpen] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const firstRef = useRef<HTMLInputElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const id = useId()

  useEffect(() => {
    setOpen(false)
  }, [patient.patient_id])

  useEffect(() => {
    if (open) firstRef.current?.focus()
  }, [open])

  if (creating && !patient.full_name) return null // a login uses the patient's name, so name them first

  const close = () => {
    setOpen(false)
    setUsername('')
    setPassword('')
    setErrors({})
    window.setTimeout(() => toggleRef.current?.focus())
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const next: Errors = {}
    if (creating) {
      const u = usernameSchema.safeParse(username)
      if (!u.success) next.username = u.error.issues[0]?.message
    }
    const p = newPasswordSchema.safeParse(password)
    if (!p.success) next.password = p.error.issues[0]?.message
    setErrors(next)
    if (next.username || next.password) return

    setSaving(true)
    try {
      if (creating) {
        await api.createPatientLogin(patient.patient_id, username.trim(), password)
        toast({
          tone: 'success',
          title: 'Login created',
          detail: `${patient.full_name} (${patient.patient_id}) can now log in as ${username.trim().toLowerCase()}.`,
        })
        refresh()
      } else {
        await api.resetPatientPassword(patient.patient_id, password)
        toast({ tone: 'success', title: 'Password changed', detail: `New password saved for ${patient.patient_id}.` })
      }
      close()
    } catch (err) {
      if (err instanceof ApiError) {
        const message = err.message
        setErrors({
          username: err.fieldErrors.username ?? (/username/i.test(message) ? message : undefined),
          password: err.fieldErrors.password,
          form: err.fieldErrors.username || err.fieldErrors.password || /username/i.test(message) ? undefined : message,
        })
      } else {
        setErrors({ form: 'Not saved. Please try again.' })
      }
    } finally {
      setSaving(false)
    }
  }

  if (!open) {
    return (
      <button
        ref={toggleRef}
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-muted transition-colors hover:bg-canvas hover:text-ink"
      >
        <KeyRound className="size-3" aria-hidden /> {creating ? 'Create login' : 'Reset password'}
      </button>
    )
  }

  const field = (name: 'username' | 'password') => `field h-10 ${errors[name] ? 'field-error' : ''}`

  return (
    <form
      onSubmit={save}
      noValidate
      aria-label={creating ? `Create login for ${patient.patient_id}` : `Reset password for ${patient.patient_id}`}
      className="mt-2 mb-2 w-full basis-full rounded-2xl border border-line bg-surface p-4 shadow-sm sm:max-w-xl"
    >
      <p className="text-sm font-semibold text-ink">
        {creating
          ? `Create a login for ${patient.full_name}`
          : `New password for ${patient.full_name ?? patient.patient_id}`}
      </p>
      <p className="mt-0.5 text-xs font-normal text-muted">
        {creating
          ? `They will see only ${patient.patient_id}'s records. Share the username and password with them privately.`
          : 'The old password stops working at once.'}
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {creating && (
          <div>
            <label htmlFor={`${id}-u`} className="label">
              Username
            </label>
            <input
              ref={firstRef}
              id={`${id}-u`}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              maxLength={30}
              aria-invalid={Boolean(errors.username)}
              aria-describedby={errors.username ? `${id}-ue` : undefined}
              className={field('username')}
            />
            {errors.username && (
              <p id={`${id}-ue`} className="mt-1 text-xs font-normal text-rose-700">
                {errors.username}
              </p>
            )}
          </div>
        )}
        <div className={creating ? '' : 'sm:col-span-2 sm:max-w-xs'}>
          <label htmlFor={`${id}-p`} className="label">
            {creating ? 'Password' : 'New password'}
          </label>
          <div className="relative">
            <input
              ref={creating ? undefined : firstRef}
              id={`${id}-p`}
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              maxLength={128}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? `${id}-pe` : `${id}-ph`}
              className={`${field('password')} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted hover:text-ink"
              aria-label={show ? 'Hide password' : 'Show password'}
            >
              {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
          {errors.password ? (
            <p id={`${id}-pe`} className="mt-1 text-xs font-normal text-rose-700">
              {errors.password}
            </p>
          ) : (
            <p id={`${id}-ph`} className="mt-1 text-xs font-normal text-muted">
              8+ characters, with a letter and a digit.
            </p>
          )}
        </div>
      </div>
      {errors.form && (
        <p role="alert" className="mt-3 text-sm font-normal text-rose-700">
          {errors.form}
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? 'Saving…' : creating ? 'Create login' : 'Save password'}
        </button>
        <button type="button" className="btn-ghost" onClick={close} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  )
}
