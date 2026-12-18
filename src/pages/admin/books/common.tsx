import { useMemo, useState } from 'react'
import { useGet } from '../../../lib/hooks'
import { drcr } from '../../../lib/format'
import { Input } from '../../../components/ui'

export interface AccountRow { id: number; code: string | null; kind: string; systemKey: string | null; name: string; partyId: number | null; balance: number }

const KIND_LABEL: Record<string, string> = {
  CASH: 'Cash', BANK: 'Bank', PARTY: 'Party', RENT_INCOME: 'Income', INTEREST_INCOME: 'Income', CHARGE_INCOME: 'Income',
  EXPENSE: 'Expense', CAPITAL: 'Capital', OTHER: 'Other',
}

/** Searchable account chooser (all ledgers, parties included unless `money` restricts to cash and bank). */
export function AccountPicker({ value, onChange, money, placeholder }: {
  value: number | ''; onChange: (id: number | '') => void; money?: boolean; placeholder?: string
}) {
  const q = useGet<AccountRow[]>('/api/accounts')
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const all = useMemo(() => (q.data ?? []).filter((a) => !money || a.kind === 'CASH' || a.kind === 'BANK'), [q.data, money])
  const chosen = all.find((a) => a.id === value)
  if (money) {
    return (
      <select className="h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm" value={value} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : '')}>
        <option value="">{placeholder ?? 'Cash / bank account…'}</option>
        {all.map((a) => <option key={a.id} value={a.id}>{a.name} ({drcr(Number(a.balance))})</option>)}
      </select>
    )
  }
  if (chosen) {
    return (
      <div className="flex h-10 items-center justify-between rounded-lg border border-brand-600 bg-brand-50 px-3 text-sm">
        <span className="truncate"><b>{chosen.name}</b> <span className="text-stone-500">{KIND_LABEL[chosen.kind] ?? chosen.kind} · {drcr(Number(chosen.balance))}</span></span>
        <button type="button" className="text-xs text-brand-800 underline" onClick={() => onChange('')}>Change</button>
      </div>
    )
  }
  const s = text.toLowerCase()
  const list = all.filter((a) => !s || a.name.toLowerCase().includes(s) || (a.code ?? '').toLowerCase().includes(s)).slice(0, 15)
  return (
    <div className="relative">
      <Input value={text} placeholder={placeholder ?? 'Search account or party…'} onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)} onChange={(e) => { setText(e.target.value); setOpen(true) }} />
      {open && list.length > 0 && (
        <div className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-stone-200 bg-white shadow-lg">
          {list.map((a) => (
            <button type="button" key={a.id} className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-brand-50"
              onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(a.id); setText(''); setOpen(false) }}>
              <span>{a.name} <span className="text-xs text-stone-500">{KIND_LABEL[a.kind] ?? a.kind}</span></span>
              <span className="num text-xs text-stone-500">{drcr(Number(a.balance))}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** From / to date pair used by every book. */
export function Period({ from, to, onFrom, onTo, single }: { from?: string; to: string; onFrom?: (v: string) => void; onTo: (v: string) => void; single?: string }) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      {onFrom && <label className="text-xs text-stone-500">From<Input type="date" className="w-40" value={from} onChange={(e) => onFrom(e.target.value)} /></label>}
      <label className="text-xs text-stone-500">{single ?? 'To'}<Input type="date" className="w-40" value={to} onChange={(e) => onTo(e.target.value)} /></label>
    </div>
  )
}
