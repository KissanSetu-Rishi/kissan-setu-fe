import { useState } from 'react'
import { api, qs } from '../../../lib/api'
import { useAction, useGet } from '../../../lib/hooks'
import { date, rupees, toPaise, today } from '../../../lib/format'
import { Button, Card, Empty, ErrorBox, Field, Input, Loading, Modal, PageHeader, Stat, Table } from '../../../components/ui'
import type { AccountRow } from './common'
import { Period } from './common'

interface Line { id: number; date: string; voucherNo: number; type: string; narration: string | null; debit: number; credit: number; clearedOn: string | null; against: string | null }
interface Reco {
  account: { id: number; name: string; bankName: string | null; accountNo: string | null }; asOf: string
  bookBalance: number; depositsNotCredited: number; paymentsNotDebited: number; bankBalance: number; uncleared: Line[]; recentlyCleared: Line[]
}

/**
 * Bank reconciliation: tick off each entry on the day the bank statement shows it. What is left
 * explains the gap between the books and the statement.
 */
export default function BankReco() {
  const banks = useGet<AccountRow[]>('/api/accounts')
  const bankList = (banks.data ?? []).filter((a) => a.kind === 'BANK')
  const [chosen, setChosen] = useState<number | ''>('')
  const accountId = chosen || bankList[0]?.id || ''
  const [asOf, setAsOf] = useState(today())
  const [statement, setStatement] = useState('')
  const [clearOn, setClearOn] = useState(today())
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const q = useGet<Reco>(accountId ? `/api/bank-reco${qs({ accountId, asOf })}` : null)
  const clear = useAction((b: { lineIds: number[]; clearedOn: string | null }) => api.post<{ changed: number }>('/api/bank-reco/clear', b),
    (r) => `${r.changed} entr${r.changed === 1 ? 'y' : 'ies'} updated`)
  const clearUpTo = useAction((b: { accountId: number; upTo: string }) => api.post<{ changed: number }>('/api/bank-reco/clear-upto', b),
    (r) => `${r.changed} older entr${r.changed === 1 ? 'y' : 'ies'} marked cleared`)
  const [startOpen, setStartOpen] = useState(false)
  const [startUpTo, setStartUpTo] = useState(today())
  if (banks.isLoading) return <Loading />
  if (!bankList.length) return <><PageHeader title="Bank reconciliation" /><Empty>No bank account yet. Add one under Chart of accounts.</Empty></>
  const r = q.data
  const toggle = (id: number) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const diff = r && statement !== '' ? toPaise(statement) - r.bankBalance : null
  const cols = (selectable: boolean) => [
    ...(selectable ? [{ key: 'c', header: '', cell: (l: Line) => <input type="checkbox" aria-label={`Select V${l.voucherNo}`} checked={picked.has(l.id)} onChange={() => toggle(l.id)} /> }] : []),
    { key: 'd', header: 'Date', cell: (l: Line) => date(l.date) },
    { key: 'v', header: 'Voucher', cell: (l: Line) => `V${l.voucherNo} · ${l.type}` },
    { key: 'a', header: 'Against', cell: (l: Line) => <span className="text-xs">{l.against}<div className="text-stone-500">{l.narration}</div></span> },
    { key: 'dr', header: 'Deposit', align: 'right' as const, cell: (l: Line) => l.debit ? rupees(l.debit) : '' },
    { key: 'cr', header: 'Withdrawal', align: 'right' as const, cell: (l: Line) => l.credit ? rupees(l.credit) : '' },
    ...(selectable ? [] : [
      { key: 'co', header: 'Cleared', cell: (l: Line) => date(l.clearedOn) },
      { key: 'u', header: '', cell: (l: Line) => <Button size="sm" variant="ghost" onClick={() => clear.mutate({ lineIds: [l.id], clearedOn: null })}>Undo</Button> },
    ]),
  ]
  return (
    <>
      <PageHeader title="Bank reconciliation" subtitle="Tick each entry on the day it appears in the bank statement."
        actions={<Button variant="secondary" onClick={() => setStartOpen(true)}>Starting point…</Button>} />
      {startOpen && accountId !== '' && (
        <Modal open onClose={() => setStartOpen(false)} title="Reconciliation starting point"
          footer={<Button loading={clearUpTo.isPending} onClick={() => clearUpTo.mutate({ accountId: Number(accountId), upTo: startUpTo },
            { onSuccess: () => setStartOpen(false) })}>Mark as cleared</Button>}>
          <p className="mb-3 text-sm">Every entry on this account dated on or before the day you choose, and not yet ticked, is taken as cleared on its own date.
            Use it once for history you have already agreed with the bank, then tick new entries as they appear.</p>
          <Field label="Up to and including"><Input type="date" max={today()} value={startUpTo} onChange={(e) => setStartUpTo(e.target.value)} /></Field>
        </Modal>
      )}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="text-xs text-stone-500">Bank account
          <select className="block h-10 w-64 rounded-lg border border-stone-300 bg-white px-3 text-sm" value={accountId}
            onChange={(e) => { setChosen(Number(e.target.value)); setPicked(new Set()) }}>
            {bankList.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select></label>
        <Period to={asOf} onTo={setAsOf} single="As of" />
        <label className="text-xs text-stone-500">Statement balance (₹)<Input className="w-40" inputMode="decimal" value={statement} onChange={(e) => setStatement(e.target.value)} /></label>
      </div>
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : r && (<>
        <div className="grid gap-3 sm:grid-cols-4">
          <Stat label="Balance in books" value={rupees(r.bookBalance)} />
          <Stat label="Deposits not yet in bank" value={rupees(r.depositsNotCredited)} hint="less" />
          <Stat label="Payments not yet out of bank" value={rupees(r.paymentsNotDebited)} hint="add" />
          <Stat label="Bank should show" value={rupees(r.bankBalance)}
            tone={diff === null ? 'default' : diff === 0 ? 'good' : 'bad'}
            hint={diff === null ? 'Enter the statement balance to compare' : diff === 0 ? 'Matches the statement' : `Statement differs by ${rupees(diff)}`} />
        </div>
        <Card pad={false} className="mt-4" title={`Not yet in the bank as of ${date(r.asOf)} (${r.uncleared.length})`}
          actions={picked.size > 0 && <div className="flex items-end gap-2">
            <Field label="Cleared on"><Input type="date" className="w-40" value={clearOn} onChange={(e) => setClearOn(e.target.value)} /></Field>
            <Button variant="success" loading={clear.isPending} onClick={() => clear.mutate({ lineIds: [...picked], clearedOn: clearOn }, { onSuccess: () => setPicked(new Set()) })}>
              Mark {picked.size} cleared</Button></div>}>
          {r.uncleared.length ? <Table dense rows={r.uncleared} rowKey={(l) => l.id} columns={cols(true)} /> : <Empty>Everything up to this date is in the bank.</Empty>}
        </Card>
        <Card pad={false} className="mt-4" title="Cleared in the last 31 days">
          {r.recentlyCleared.length ? <Table dense rows={r.recentlyCleared} rowKey={(l) => l.id} columns={cols(false)} /> : <Empty>Nothing cleared in this window.</Empty>}
        </Card>
      </>)}
    </>
  )
}
