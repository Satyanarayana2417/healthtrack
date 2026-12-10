import { BarChart3, History, LayoutDashboard, PlusCircle, type LucideIcon } from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  short: string
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', short: 'Home', icon: LayoutDashboard },
  { to: '/log', label: 'Log symptom', short: 'Log', icon: PlusCircle },
  { to: '/history', label: 'Symptom history', short: 'History', icon: History },
  { to: '/analytics', label: 'Analytics', short: 'Analytics', icon: BarChart3 },
]
