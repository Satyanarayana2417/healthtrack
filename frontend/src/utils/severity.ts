/** Severity bands used everywhere in the UI. The numeric 1-10 value is always shown next to the label. */

export type SeverityBand = 'mild' | 'moderate' | 'high' | 'very-high'

export interface BandInfo {
  band: SeverityBand
  label: string
  range: string
  description: string
  /** Tailwind classes for badges: soft tint, readable text. */
  badge: string
  /** Solid colour for charts and the selected severity button. */
  color: string
}

export const BANDS: Record<SeverityBand, BandInfo> = {
  mild: {
    band: 'mild',
    label: 'Mild',
    range: '1–3',
    description: 'Noticeable, but daily activities are not affected.',
    badge: 'bg-teal-50 text-teal-800 ring-teal-600/20',
    color: '#0f9488',
  },
  moderate: {
    band: 'moderate',
    label: 'Moderate',
    range: '4–6',
    description: 'Distracting; some daily activities are harder.',
    badge: 'bg-amber-50 text-amber-800 ring-amber-600/25',
    color: '#d08a0b',
  },
  high: {
    band: 'high',
    label: 'High',
    range: '7–8',
    description: 'Hard to ignore; many activities are limited.',
    badge: 'bg-orange-50 text-orange-800 ring-orange-600/25',
    color: '#e0621a',
  },
  'very-high': {
    band: 'very-high',
    label: 'Very high',
    range: '9–10',
    description: 'Severe; you can barely carry on as usual.',
    badge: 'bg-rose-50 text-rose-800 ring-rose-600/25',
    color: '#d1344b',
  },
}

export function bandFor(severity: number): BandInfo {
  if (severity <= 3) return BANDS.mild
  if (severity <= 6) return BANDS.moderate
  if (severity <= 8) return BANDS.high
  return BANDS['very-high']
}

export const SEVERITY_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const
