import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Eye, EyeOff, LineChart, Loader2, Lock, NotebookPen, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useForm, type FieldValues, type Path, type UseFormRegister } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Logo } from '../components/layout/Logo'
import { useAuth } from '../context/AuthContext'
import { toApiError } from '../services/api'
import { loginSchema, registerSchema, type LoginValues, type RegisterValues } from '../utils/validation'

type Mode = 'login' | 'register'

const HIGHLIGHTS = [
  { icon: NotebookPen, title: 'Log in seconds', text: 'Describe a symptom and rate it from 1 to 10.' },
  { icon: LineChart, title: 'See the trend', text: '30-day charts and a plain-language trend summary.' },
  { icon: Lock, title: 'Private to you', text: 'Your records are visible only to you and administrators.' },
]

function Field<T extends FieldValues>({
  name,
  label,
  register,
  error,
  type = 'text',
  autoComplete,
  hint,
}: {
  name: Path<T>
  label: string
  register: UseFormRegister<T>
  error?: string
  type?: string
  autoComplete?: string
  hint?: string
}) {
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined
  return (
    <div>
      <label htmlFor={name} className="label">
        {label}
      </label>
      <div className="relative">
        <input
          id={name}
          type={isPassword && !visible ? 'password' : isPassword ? 'text' : type}
          autoComplete={autoComplete}
          spellCheck={false}
          autoCapitalize="none"
          {...register(name)}
          className={`field ${isPassword ? 'pr-11' : ''} ${error ? 'field-error' : ''}`}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="absolute inset-y-0 right-1 my-auto grid size-9 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink"
            aria-label={visible ? 'Hide password' : 'Show password'}
            title={visible ? 'Hide password' : 'Show password'}
          >
            {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          </button>
        )}
      </div>
      {error ? (
        <p id={`${name}-error`} role="alert" className="mt-1.5 text-sm text-rose-700">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${name}-hint`} className="mt-1.5 text-xs text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  )
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div
      role="alert"
      className="flex gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-sm text-rose-900"
    >
      <AlertCircle className="mt-0.5 size-5 shrink-0 text-rose-600" aria-hidden />
      <p>{message}</p>
    </div>
  )
}

function useAfterLogin() {
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from
  return () => navigate(from && from !== '/login' && from !== '/register' ? from : '/', { replace: true })
}

function LoginForm() {
  const { login, expired } = useAuth()
  const done = useAfterLogin()
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { username: '', password: '' } })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      await login(values)
      done()
    } catch (error) {
      setFormError(toApiError(error).message)
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {expired && !formError && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
          Your session ended. Please log in again.
        </p>
      )}
      <FormError message={formError} />
      <Field
        name="username"
        label="Username"
        register={register}
        error={errors.username?.message}
        autoComplete="username"
      />
      <Field
        name="password"
        label="Password"
        type="password"
        register={register}
        error={errors.password?.message}
        autoComplete="current-password"
      />
      <button type="submit" className="btn-primary h-11 w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {isSubmitting ? 'Logging in…' : 'Log in'}
      </button>
    </form>
  )
}

function RegisterForm() {
  const { register: createAccount } = useAuth()
  const done = useAfterLogin()
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { full_name: '', username: '', password: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      await createAccount(values)
      done()
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.status === 409) {
        setError('username', { message: apiError.message })
        return
      }
      const fields = Object.entries(apiError.fieldErrors) as [keyof RegisterValues, string][]
      fields.forEach(([field, message]) => setError(field, { message }))
      if (!fields.length) setFormError(apiError.message)
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormError message={formError} />
      <Field
        name="full_name"
        label="Full name"
        register={register}
        error={errors.full_name?.message}
        autoComplete="name"
      />
      <Field
        name="username"
        label="Username"
        register={register}
        error={errors.username?.message}
        autoComplete="username"
        hint="3–30 letters or digits; you will use it to log in."
      />
      <Field
        name="password"
        label="Password"
        type="password"
        register={register}
        error={errors.password?.message}
        autoComplete="new-password"
        hint="At least 8 characters, with a letter and a digit."
      />
      <button type="submit" className="btn-primary h-11 w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {isSubmitting ? 'Creating account…' : 'Create account'}
      </button>
      <p className="text-xs leading-relaxed text-muted">
        You get your own patient ID. Your entries are visible only to you and HealthTrack administrators.
      </p>
    </form>
  )
}

export function AuthPage({ mode }: { mode: Mode }) {
  const isLogin = mode === 'login'
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink p-12 text-white lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 -right-40 size-[520px] rounded-full bg-brand-600/25 blur-3xl"
        />
        <Logo onDark />
        <div className="relative max-w-md">
          <h2 className="text-3xl leading-tight font-semibold tracking-tight text-balance">
            Your symptoms, recorded clearly. Your trend, explained simply.
          </h2>
          <ul className="mt-10 space-y-6">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10">
                  <Icon className="size-5 text-brand-100" aria-hidden />
                </span>
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="mt-0.5 block text-sm text-white/70">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative flex items-center gap-2 text-xs text-white/60">
          <ShieldCheck className="size-4" aria-hidden /> Trend insights describe recorded numbers. They are not medical
          advice.
        </p>
      </aside>

      <main className="flex items-center justify-center bg-canvas px-4 py-10 sm:px-6">
        <div className="w-full max-w-[400px]">
          <Logo className="mb-8 lg:hidden" />
          <div className="panel p-6 sm:p-8">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              {isLogin ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="mt-1.5 mb-6 text-[15px] text-muted">
              {isLogin ? 'Log in to see your symptoms and trends.' : 'Start tracking your symptoms in a minute.'}
            </p>
            {isLogin ? <LoginForm /> : <RegisterForm />}
          </div>
          <p className="mt-6 text-center text-sm text-muted">
            {isLogin ? 'New to HealthTrack? ' : 'Already have an account? '}
            <Link to={isLogin ? '/register' : '/login'} className="font-semibold text-brand-600 hover:text-brand-700">
              {isLogin ? 'Create an account' : 'Log in'}
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}
