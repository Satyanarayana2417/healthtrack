import { CalendarDays, LogOut, RefreshCw, ShieldCheck, UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { usePatient } from '../../context/PatientContext'
import { Logo } from './Logo'
import { NAV_ITEMS } from './navItems'
import { PatientSwitcher } from './PatientSwitcher'

const today = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-surface lg:flex">
      <div className="flex h-16 items-center px-6">
        <Logo />
      </div>
      <nav aria-label="Main" className="mt-4 flex-1 space-y-1 px-3">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-soft hover:bg-canvas hover:text-ink'
              }`
            }
          >
            <Icon className="size-[18px]" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="m-3 rounded-xl bg-canvas p-4 text-xs leading-relaxed text-muted">
        <p className="mb-1 flex items-center gap-1.5 font-semibold text-ink-soft">
          <ShieldCheck className="size-4 text-accent-600" aria-hidden /> Private records
        </p>
        Only you and administrators can see your entries. Insights describe recorded numbers and are not medical advice.
      </div>
    </aside>
  )
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '')).toUpperCase() || '?'
}

function UserMenu() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !ref.current?.contains(event.target as Node))
        setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (!user) return null
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="grid size-10 place-items-center rounded-full bg-ink text-sm font-semibold text-white transition-opacity hover:opacity-90"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account: ${user.full_name}`}
        title={user.full_name}
      >
        {initials(user.full_name)}
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-12 right-0 z-40 w-64 rounded-2xl border border-line bg-surface p-2 shadow-xl shadow-ink/10"
        >
          <div className="px-3 py-2.5">
            <p className="truncate font-semibold text-ink">{user.full_name}</p>
            <p className="truncate text-sm text-muted">@{user.username}</p>
            <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
              <span
                className={`rounded-full px-2 py-0.5 font-semibold ${user.role === 'admin' ? 'bg-ink text-white' : 'bg-brand-50 text-brand-700'}`}
              >
                {user.role === 'admin' ? 'Administrator' : 'Patient'}
              </span>
              {user.patient_id && <span className="num text-muted">ID {user.patient_id}</span>}
            </p>
          </div>
          <div className="my-1 border-t border-line" />
          <button
            type="button"
            role="menuitem"
            onClick={logout}
            className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-ink-soft hover:bg-canvas hover:text-ink"
          >
            <LogOut className="size-4" aria-hidden /> Log out
          </button>
        </div>
      )}
    </div>
  )
}

function OwnPatientChip() {
  const { patientId } = usePatient()
  return (
    <span className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm">
      <UserRound className="size-4 text-muted" aria-hidden />
      <span className="hidden text-xs font-medium text-muted sm:inline">Patient</span>
      <span className="num font-semibold text-ink">{patientId}</span>
    </span>
  )
}

function Header() {
  const { refresh, canSwitchPatient } = usePatient()
  const [spinning, setSpinning] = useState(false)

  const onRefresh = () => {
    refresh()
    setSpinning(true)
    window.setTimeout(() => setSpinning(false), 700)
  }

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Logo className="lg:hidden" />
        <p className="hidden items-center gap-2 text-sm text-muted lg:flex">
          <CalendarDays className="size-4" aria-hidden />
          {today.format(new Date())}
        </p>
        <div className="ml-auto flex items-center gap-2">
          {canSwitchPatient ? <PatientSwitcher /> : <OwnPatientChip />}
          <button
            type="button"
            onClick={onRefresh}
            className="btn-secondary size-10 px-0"
            aria-label="Refresh data"
            title="Refresh data"
          >
            <RefreshCw className={`size-4 ${spinning ? 'animate-spin' : ''}`} aria-hidden />
          </button>
          <UserMenu />
        </div>
      </div>
    </header>
  )
}

function MobileNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <ul className="grid grid-cols-4">
        {NAV_ITEMS.map(({ to, short, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-brand-600' : 'text-muted hover:text-ink'
                }`
              }
            >
              <Icon className="size-5" aria-hidden />
              {short}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function AppShell() {
  return (
    <div className="min-h-dvh">
      <Sidebar />
      <div className="lg:pl-64">
        <Header />
        <main className="mx-auto max-w-[1240px] px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:pt-8 lg:pb-12">
          <Outlet />
        </main>
      </div>
      <MobileNav />
    </div>
  )
}
