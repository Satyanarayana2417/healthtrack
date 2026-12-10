import { CalendarDays, RefreshCw, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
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
          <ShieldCheck className="size-4 text-accent-600" aria-hidden /> Demo data only
        </p>
        Synthetic patients for demonstration. Insights describe your recorded numbers and are not medical advice.
      </div>
    </aside>
  )
}

function Header() {
  const { refresh } = usePatient()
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
          <PatientSwitcher />
          <button
            type="button"
            onClick={onRefresh}
            className="btn-secondary size-10 px-0"
            aria-label="Refresh data"
            title="Refresh data"
          >
            <RefreshCw className={`size-4 ${spinning ? 'animate-spin' : ''}`} aria-hidden />
          </button>
          <span
            className="hidden size-10 place-items-center rounded-full bg-ink text-sm font-semibold text-white sm:grid"
            aria-label="Signed-in demo user"
            title="Demo user"
          >
            DU
          </span>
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
