import { Compass } from 'lucide-react'
import type { ReactNode } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { EmptyState } from './components/ui/States'
import { AuthProvider, useAuth } from './context/AuthContext'
import { PatientProvider } from './context/PatientContext'
import { ToastProvider } from './context/ToastContext'
import { AnalyticsPage } from './pages/AnalyticsPage'
import { AuthPage } from './pages/AuthPage'
import { DashboardPage } from './pages/DashboardPage'
import { HistoryPage } from './pages/HistoryPage'
import { LogSymptomPage } from './pages/LogSymptomPage'

function NotFound() {
  return (
    <div className="panel">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The page you are looking for does not exist."
        action={
          <Link to="/" className="btn-primary">
            Go to dashboard
          </Link>
        }
      />
    </div>
  )
}

/** Sends visitors who are not logged in to the login page, and back here afterwards. */
function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

/** Logged-in users skip the login and sign-up pages. */
function PublicOnly({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const location = useLocation()
  if (user) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/'} replace />
  return children
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PatientProvider>
          <ToastProvider>
            <Routes>
              <Route
                path="login"
                element={
                  <PublicOnly>
                    <AuthPage mode="login" />
                  </PublicOnly>
                }
              />
              <Route
                path="register"
                element={
                  <PublicOnly>
                    <AuthPage mode="register" />
                  </PublicOnly>
                }
              />
              <Route
                element={
                  <RequireAuth>
                    <AppShell />
                  </RequireAuth>
                }
              >
                <Route index element={<DashboardPage />} />
                <Route path="log" element={<LogSymptomPage />} />
                <Route path="history" element={<HistoryPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </ToastProvider>
        </PatientProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
