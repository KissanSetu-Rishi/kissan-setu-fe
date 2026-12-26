import { useState, type ReactNode } from 'react'
import { api } from '../../../lib/api'
import { today } from '../../../lib/format'
import { useAction } from '../../../lib/hooks'
import { headAllowed, headGroups, useChart, type HeadUse } from '../../../lib/store-accounts'
import { Button, Field, Input, Modal, Select } from '../../../components/ui'

const NEW_IN: Record<HeadUse, string> = { BILL: 'INDIRECT_EXPENSES', INVOICE: 'OTHER_INCOME', ASSET: 'FIXED_ASSETS', LOAN: 'SECURED_LOANS' }

/** Ledger chooser grouped like the chart of accounts, limited to what the document may use, with a way to open a missing ledger. */
export function HeadSelect({ use, value, onChange, empty, noNew }: {
  use: HeadUse; value: number | ''; onChange: (id: number | '') => void; empty?: string; noNew?: boolean
}) {
  const chart = useChart()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [groupId, setGroupId] = useState<number | ''>('')
  const groups = headGroups(chart.data ?? [], use)
  const into = groupId || groups.find((g) => g.systemKey === NEW_IN[use])?.id || groups[0]?.id
  const create = useAction(() => api.post<{ id: number }>('/api/accounts', { name: name.trim(), groupId: into, active: true }), 'Ledger opened')
  if (adding) {
    return (
      <div className="space-y-2 rounded-lg border border-stone-200 bg-stone-50 p-2">
        <Input value={name} autoFocus placeholder={use === 'ASSET' ? 'e.g. Plant & Machinery A/c' : 'Name of the new ledger'} onChange={(e) => setName(e.target.value)} />
        <Select aria-label="Group" value={into ?? ''} onChange={(e) => setGroupId(Number(e.target.value))}>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select>
        <div className="flex justify-end gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>Back</Button>
          <Button type="button" size="sm" disabled={!name.trim() || !into} loading={create.isPending}
            onClick={() => create.mutate(undefined, { onSuccess: (a) => { onChange(a.id); setAdding(false); setName('') } })}>Open ledger</Button>
        </div>
      </div>
    )
  }
  return (
    <Select value={value} onChange={(e) => e.target.value === 'new' ? setAdding(true) : onChange(e.target.value ? Number(e.target.value) : '')}>
      <option value="">{empty ?? 'Choose ledger…'}</option>
      {groups.map((g) => {
        const accounts = g.accounts.filter((a) => headAllowed(a, g.nature, use))
        return accounts.length > 0 && <optgroup key={g.id} label={g.name}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</optgroup>
      })}
      {!noNew && <option value="new">+ New ledger…</option>}
    </Select>
  )
}

/** Undo for one document: nothing is deleted, a reversal is posted with a reason. */
export function UndoModal({ title, path, body, done, action = 'Cancel it', minDate, noDate, onClose, children }: {
  title: string; path: string; body?: Record<string, unknown>; done: string; action?: string; minDate?: string; noDate?: boolean; onClose: () => void; children?: ReactNode
}) {
  const [reason, setReason] = useState('')
  const [date, setDate] = useState(today())
  const go = useAction(() => api.post(path, { ...body, reason: reason.trim(), ...(noDate ? {} : { date }) }), done)
  return (
    <Modal open onClose={onClose} title={title}
      footer={<Button variant="danger" disabled={!reason.trim() || (!noDate && !date)} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>{action}</Button>}>
      <div className="space-y-3 text-sm">
        {children}
        <p className="text-stone-500">Nothing is deleted: a mirror-image voucher is posted and both stay in the books.</p>
        {!noDate && <Field label="Reversal dated"><Input type="date" min={minDate} value={date} onChange={(e) => setDate(e.target.value)} /></Field>}
        <Field label="Reason *"><Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></Field>
      </div>
    </Modal>
  )
}
