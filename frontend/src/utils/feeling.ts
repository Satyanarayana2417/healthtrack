/** Plain-language summaries for patients, built from their own entries (local calendar days). */
import type { SymptomEntry, TrendInsight } from '../types/api'
import { localDayKey } from './format'

export interface DayScore {
  day: string
  score: number
}

export type FeelingTone = 'better' | 'worse' | 'same' | 'start'

/** Average severity per local day, oldest first. */
export function dailyScores(entries: SymptomEntry[]): DayScore[] {
  const sums = new Map<string, { total: number; count: number }>()
  for (const entry of entries) {
    const key = localDayKey(entry.timestamp)
    const current = sums.get(key) ?? { total: 0, count: 0 }
    sums.set(key, { total: current.total + entry.severity, count: current.count + 1 })
  }
  return [...sums.entries()]
    .map(([day, { total, count }]) => ({ day, score: total / count }))
    .sort((a, b) => a.day.localeCompare(b.day))
}

/** Today's discomfort (average of today's entries), or the most recent day's when nothing was logged today. */
export function latestDiscomfort(entries: SymptomEntry[], now = new Date()) {
  const days = dailyScores(entries)
  const last = days[days.length - 1]
  if (!last) return null
  return { score: Math.round(last.score), day: last.day, isToday: last.day === localDayKey(now.toISOString()) }
}

const WEEK_DAYS = 7
const MEANINGFUL_CHANGE = 0.5

/** One friendly sentence: compares the latest day with earlier this week, else uses the longer trend. */
export function feelingMessage(
  entries: SymptomEntry[],
  direction: TrendInsight['direction'],
  now = new Date(),
): { tone: FeelingTone; text: string } {
  const days = dailyScores(entries)
  if (days.length === 0) return { tone: 'start', text: 'Log how you feel today to get started.' }

  const weekStart = new Date(now)
  weekStart.setDate(weekStart.getDate() - (WEEK_DAYS - 1))
  const thisWeek = days.filter((d) => d.day >= localDayKey(weekStart.toISOString()))
  if (thisWeek.length >= 2) {
    const latest = thisWeek[thisWeek.length - 1]!
    const earlier = thisWeek.slice(0, -1)
    const change = latest.score - earlier.reduce((sum, d) => sum + d.score, 0) / earlier.length
    if (change <= -MEANINGFUL_CHANGE) return { tone: 'better', text: "You're feeling better than earlier this week!" }
    if (change >= MEANINGFUL_CHANGE)
      return {
        tone: 'worse',
        text: "You're feeling a bit worse than earlier this week. Take it easy, and talk to a doctor if you're worried.",
      }
    return { tone: 'same', text: "You're feeling about the same as earlier this week." }
  }

  if (direction === 'decreasing') return { tone: 'better', text: "You've been feeling better over the last few weeks!" }
  if (direction === 'increasing')
    return {
      tone: 'worse',
      text: "Your discomfort has been rising lately. Take care, and talk to a doctor if you're worried.",
    }
  if (direction === 'stable') return { tone: 'same', text: "You've been feeling about the same lately." }
  return { tone: 'start', text: 'Keep logging how you feel each day to see how you are doing.' }
}
