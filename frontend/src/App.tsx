import { Compass } from 'lucide-react'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { EmptyState } from './components/ui/States'
import { PatientProvider } from './context/PatientContext'
import { ToastProvider } from './context/ToastContext'
import { AnalyticsPage } from './pages/AnalyticsPage'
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

export default function App() {
  return (
    <BrowserRouter>
      <PatientProvider>
        <ToastProvider>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<DashboardPage />} />
              <Route path="log" element={<LogSymptomPage />} />
              <Route path="history" element={<HistoryPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </ToastProvider>
      </PatientProvider>
    </BrowserRouter>
  )
}
