import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueries } from '@tanstack/react-query'
import { api, qs } from '../lib/api'
import { PARTY_ROLES, type PartyRole } from '../lib/party-roles'
import { useCatalog, useGet } from '../lib/hooks'
import type { LotRow, Page, PartyRow } from '../lib/types'
import { drcr, location, n } from '../lib/format'
import { Input, Select } from './ui'

function useDebounced<T>(v: T, ms = 250) {
  const [d, setD] = useState(v)
  useEffect(() => {
    const h = setTimeout(() => setD(v), ms)
    return () => clearTimeout(h)
  }, [v, ms])
  return d
}

/** Type-ahead over parties of a role (or of several). Shows balance so the clerk sees who owes what. */
export function PartyPicker({ role, roles, value, onChange, onNew, placeholder, autoFocus }: {
  role?: PartyRole; /** Several roles at once; the API filters by one, so each is asked for on its own. */ roles?: PartyRole[]; value: Pick<PartyRow, 'id' | 'name' | 'code' | 'village'> | null; onChange: (p: PartyRow | null) => void; /** Offers "Add a new party" under the results. */ onNew?: () => void; placeholder?: string; autoFocus?: boolean
}) {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const dq = useDebounced(q)
  const lists = useQueries({ queries: (roles ?? [role]).map((r) => {
    const path = `/api/parties${qs({ role: r, q: dq, size: 12 })}`
    return { queryKey: [path], queryFn: () => api.get<Page<PartyRow>>(path), enabled: open }
  }) })
  const found = lists.flatMap((l) => l.data?.content ?? [])
  const loaded = lists.every((l) => l.data)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])
  if (value) {
    return (
      <div className="flex h-10 items-center justify-between rounded-lg border border-brand-600 bg-brand-50 px-3 text-sm">
        <span className="truncate"><b>{value.name}</b> <span className="text-stone-500">{[value.code, value.village].filter(Boolean).join(' · ')}</span></span>
        <button type="button" className="text-xs text-brand-800 underline" onClick={() => onChange(null)}>{t('common.edit')}</button>
      </div>
    )
  }
  return (
    <div className="relative" ref={box}>
      <Input value={q} autoFocus={autoFocus} placeholder={placeholder ?? t('common.search')} onFocus={() => setOpen(true)}
        onChange={(e) => { setQ(e.target.value); setOpen(true) }}
        onKeyDown={(e) => { if (e.key === 'Enter' && found[0]) { e.preventDefault(); onChange(found[0]); setOpen(false) } }} />
      {open && (
        <div className="absolute z-40 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-stone-200 bg-white shadow-lg">
          {found.map((p) => (
            <button type="button" key={p.id} onClick={() => { onChange(p); setOpen(false) }}
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-brand-50">
              <span className="min-w-0">
                <span className="block truncate font-medium">{p.name}</span>
                <span className="block truncate text-xs text-stone-500">{roles && `${PARTY_ROLES[p.role as PartyRole] ?? p.role} · `}{p.code} · {p.village ?? '—'} · {p.phone ?? ''}</span>
              </span>
              <span className="num shrink-0 text-xs text-stone-600">{drcr(Number(p.balance))}</span>
            </button>
          ))}
          {loaded && !found.length && <div className="px-3 py-3 text-sm text-stone-500">{t('common.empty')}</div>}
          {onNew && <button type="button" onClick={() => { setOpen(false); onNew() }}
            className="sticky bottom-0 w-full border-t border-stone-200 bg-white px-3 py-2 text-left text-sm font-medium text-brand-800 hover:bg-brand-50">+ Add a new party</button>}
        </div>
      )}
    </div>
  )
}

/** Lots with bags in store, optionally of one owner. */
export function LotPicker({ ownerId, value, onChange, catalogue }: { ownerId?: number; value: LotRow | null; onChange: (l: LotRow | null) => void; catalogue?: boolean }) {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const dq = useDebounced(q)
  const list = useGet<Page<LotRow>>(`/api/lots${qs({ q: dq, ownerId, inStock: true, catalogue, size: 30 })}`)
  const options = list.data?.content.filter((l) => !ownerId || l.ownerId === ownerId) ?? []
  return (
    <div className="space-y-2">
      {!value && <Input value={q} placeholder={`${t('common.search')}: ${t('common.lot')} / ${t('common.marka')} / ${t('common.farmer')}`} onChange={(e) => setQ(e.target.value)} />}
      <Select value={value?.id ?? ''} onChange={(e) => onChange(options.find((o) => o.id === Number(e.target.value)) ?? null)}>
        <option value="">— {t('common.lot')} —</option>
        {value && !options.some((o) => o.id === value.id) && <option value={value.id}>{value.lotNo}</option>}
        {options.map((l) => (
          <option key={l.id} value={l.id}>
            {l.lotNo} · {l.variety ?? '—'} · {n(l.balance)} {t('common.bags')} · {location(l)}{l.ownerName ? ` · ${l.ownerName}` : ''}
          </option>
        ))}
      </Select>
    </div>
  )
}

export function LocationSelect({ value, onChange, required }: { value: number | ''; onChange: (v: number | '') => void; required?: boolean }) {
  const cat = useCatalog()
  const occ = useGet<{ id: number; bags: number; capacity: number }[]>('/api/catalog/locations/occupancy')
  const free = new Map(occ.data?.map((o) => [o.id, o.capacity - Number(o.bags)]) ?? [])
  const rooms = new Map(cat.data?.rooms.map((r) => [r.id, r.name]) ?? [])
  return (
    <Select required={required} value={value} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : '')}>
      <option value="">—</option>
      {cat.data?.locations.map((l) => (
        <option key={l.id} value={l.id}>
          {rooms.get(l.roomId)} · F{l.floor} · {l.rack}{free.has(l.id) ? ` (${n(free.get(l.id))} free)` : ''}
        </option>
      ))}
    </Select>
  )
}

export function VarietySelect({ value, onChange }: { value: number | ''; onChange: (v: number | '') => void }) {
  const cat = useCatalog()
  const { i18n } = useTranslation()
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : '')}>
      <option value="">—</option>
      {cat.data?.varieties.filter((v) => v.active).map((v) => (
        <option key={v.id} value={v.id}>{i18n.language === 'hi' && v.nameHi ? `${v.nameHi} (${v.name})` : v.name}</option>
      ))}
    </Select>
  )
}

export function GradingSelect({ value, onChange }: { value: number | ''; onChange: (v: number | '') => void }) {
  const cat = useCatalog()
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : '')}>
      <option value="">—</option>
      {cat.data?.gradings.map((g) => <option key={g.id} value={g.id}>{g.name}{g.nameHi ? ` · ${g.nameHi}` : ''}</option>)}
    </Select>
  )
}
