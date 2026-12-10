import type { NumberedEntry } from '../components/symptoms/HistoryTable'
import type { SymptomEntry } from '../types/api'
import { localDayKey } from './format'
import { bandFor, type SeverityBand } from './severity'

export interface HistoryFilters {
  search: string
  band: SeverityBand | 'all'
  from: string
  to: string
}
export const NO_FILTERS: HistoryFilters = { search: '', band: 'all', from: '', to: '' }

/** Keeps the API's ascending order; serial numbers refer to the full history. */
export function applyFilters(entries: SymptomEntry[], f: HistoryFilters): NumberedEntry[] {
  const needle = f.search.trim().toLowerCase()
  return entries
    .map((entry, i) => ({ serial: i + 1, entry }))
    .filter(({ entry }) => {
      if (needle && !entry.symptom_description.toLowerCase().includes(needle)) return false
      if (f.band !== 'all' && bandFor(entry.severity).band !== f.band) return false
      const day = localDayKey(entry.timestamp)
      if (f.from && day < f.from) return false
      if (f.to && day > f.to) return false
      return true
    })
}
