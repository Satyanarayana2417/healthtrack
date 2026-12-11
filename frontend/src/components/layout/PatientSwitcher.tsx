import { Check, ChevronDown, Search, UserRound } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { api } from '../../services/api'
import type { PatientSummary } from '../../types/api'
import { usePatient } from '../../context/PatientContext'
import { patientIdSchema } from '../../utils/validation'

type LoadState = 'idle' | 'loading' | 'ready' | 'error'
type Option = { id: string; name: string | null; entries: number | null; account: boolean }

const entriesLabel = (n: number) => `${n} ${n === 1 ? 'entry' : 'entries'}`

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '')).toUpperCase()
}

/** Administrators pick any patient here: every patient ID with its name and entry count, searchable. */
export function PatientSwitcher() {
  const { patientId, setPatientId, dataVersion } = usePatient()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [patients, setPatients] = useState<PatientSummary[]>([])
  const [load, setLoad] = useState<LoadState>('idle')
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const baseId = useId()
  const listId = `${baseId}-list`

  const fetchPatients = useCallback(() => {
    let live = true
    setLoad((s) => (s === 'ready' ? s : 'loading'))
    api
      .getPatients()
      .then((list) => {
        if (!live) return
        setPatients(list)
        setLoad('ready')
      })
      .catch(() => {
        if (live) setLoad((s) => (s === 'ready' ? s : 'error'))
      })
    return () => {
      live = false
    }
  }, [])

  // Load once for the trigger's name, and again on every open so new sign-ups appear.
  useEffect(() => fetchPatients(), [fetchPatients, dataVersion])
  useEffect(() => {
    if (!open) return
    const cancel = fetchPatients()
    searchRef.current?.focus()
    return cancel
  }, [open, fetchPatients])

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const options = useMemo<Option[]>(() => {
    const q = query.trim().toLowerCase()
    const matches: Option[] = patients
      .filter((p) => !q || p.patient_id.toLowerCase().includes(q) || (p.full_name ?? '').toLowerCase().includes(q))
      .map((p) => ({ id: p.patient_id, name: p.full_name, entries: p.entries, account: p.has_account }))
    // Offer to open a typed ID that is not listed, unless the text was a name search.
    const typed = patientIdSchema.safeParse(query)
    const nameHit = patients.some((p) => (p.full_name ?? '').toLowerCase().includes(q))
    if (q && typed.success && !nameHit && !patients.some((p) => p.patient_id === typed.data))
      matches.push({ id: typed.data, name: null, entries: null, account: false })
    return matches
  }, [patients, query])

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView?.({ block: 'nearest' })
  }, [active])

  const current = patients.find((p) => p.patient_id === patientId)

  const close = (refocus = true) => {
    setOpen(false)
    setQuery('')
    if (refocus) triggerRef.current?.focus()
  }

  const choose = (id: string) => {
    setPatientId(id)
    close()
  }

  const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((i) => Math.min(i + 1, options.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const option = options[Math.min(active, options.length - 1)]
      if (option) choose(option.id)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'Tab') {
      close(false)
    }
  }

  const accountCount = patients.filter((p) => p.has_account).length

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Patient ${patientId}${current?.full_name ? `, ${current.full_name}` : ''}. Choose patient`}
        className={`flex h-10 items-center gap-2 rounded-xl border bg-surface pr-2.5 pl-3 text-sm transition-colors ${
          open ? 'border-brand-500 ring-4 ring-brand-500/10' : 'border-line hover:border-line-strong'
        }`}
      >
        <UserRound className="size-4 shrink-0 text-muted" aria-hidden />
        <span className="hidden text-xs font-medium text-muted sm:inline">Patient</span>
        <span className="num font-semibold text-ink">{patientId}</span>
        {current?.full_name && (
          <span className="hidden max-w-[10rem] truncate text-ink-soft md:inline">· {current.full_name}</span>
        )}
        <ChevronDown
          className={`size-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>

      {open && (
        <div className="fixed inset-x-4 top-[4.5rem] z-40 overflow-hidden rounded-2xl border border-line bg-surface shadow-xl shadow-ink/10 sm:absolute sm:inset-x-auto sm:top-12 sm:right-0 sm:w-[22rem]">
          <div className="border-b border-line p-2">
            <label htmlFor={`${baseId}-search`} className="sr-only">
              Search patients
            </label>
            <div className="flex h-10 items-center gap-2 rounded-xl bg-canvas px-3">
              <Search className="size-4 shrink-0 text-muted" aria-hidden />
              <input
                ref={searchRef}
                id={`${baseId}-search`}
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={options[active] ? `${baseId}-opt-${active}` : undefined}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setActive(0)
                }}
                onKeyDown={onSearchKey}
                placeholder="Search by ID or name"
                autoComplete="off"
                spellCheck={false}
                maxLength={50}
                className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted sm:text-sm"
              />
            </div>
          </div>

          <p className="flex items-center justify-between px-4 pt-3 pb-1 text-xs font-medium text-muted">
            <span>All patients</span>
            {load === 'ready' && (
              <span className="num">
                {patients.length} total · {accountCount} with login
              </span>
            )}
          </p>

          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label="Patients"
            className="max-h-[min(20rem,60vh)] overflow-y-auto px-2 pb-2"
          >
            {options.map((option, index) => {
              const selected = option.id === patientId
              const typed = option.entries === null
              return (
                <li
                  key={`${option.id}-${typed ? 'typed' : 'listed'}`}
                  id={`${baseId}-opt-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={selected}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(option.id)}
                  onMouseMove={() => setActive(index)}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 ${index === active ? 'bg-canvas' : ''}`}
                >
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                      option.name ? 'bg-brand-50 text-brand-700' : 'bg-canvas text-muted ring-1 ring-line'
                    }`}
                    aria-hidden
                  >
                    {typed ? (
                      <Search className="size-4" />
                    ) : option.name ? (
                      initials(option.name)
                    ) : (
                      <UserRound className="size-4" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="num block text-sm font-semibold text-ink">
                      {typed ? `Open ${option.id}` : option.id}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {typed
                        ? 'Not in the list yet'
                        : `${option.name ?? 'No name yet'}${option.account ? '' : ' · no login'}`}
                    </span>
                  </span>
                  {!typed && (
                    <span className="num shrink-0 text-xs text-muted">{entriesLabel(option.entries ?? 0)}</span>
                  )}
                  <Check className={`size-4 shrink-0 text-brand-600 ${selected ? '' : 'invisible'}`} aria-hidden />
                </li>
              )
            })}
            {options.length === 0 && (
              <li className="px-3 py-6 text-center text-sm text-muted" role="presentation">
                {load === 'loading'
                  ? 'Loading patients…'
                  : load === 'error'
                    ? 'Could not load the patient list. Type a patient ID to open it.'
                    : query.trim()
                      ? `No patient matches “${query.trim()}”.`
                      : 'No patients yet.'}
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
