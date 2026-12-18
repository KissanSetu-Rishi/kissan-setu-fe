import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Trash2 } from 'lucide-react'
import { api, qs } from '../../lib/api'
import { useAction, useGet } from '../../lib/hooks'
import type { AccountRow, DayBookEntry, Statement } from '../../lib/types'
import { addDays, date, drcr, rupees, toPaise, today, truthy } from '../../lib/format'
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, PageHeader, Select, Table, Tabs } from '../../components/ui'
import { ReverseModal } from './Payments'

type Tab = 'day' | 'cash' | 'accounts' | 'journal'

export default function Ledger() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<Tab>('day')
  return (
    <>
      <PageHeader title={t('nav.ledger')} subtitle="Double-entry books. Every voucher balances; corrections are reversals." />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'day', label: 'Day book' }, { value: 'cash', label: 'Cash / bank book' }, { value: 'accounts', label: 'Trial balance' }, { value: 'journal', label: 'Journal voucher' }]} />
      {tab === 'day' && <DayBook />}
      {tab === 'cash' && <CashBook />}
      {tab === 'accounts' && <Accounts />}
      {tab === 'journal' && <Journal />}
    </>
  )
}

function DayBook() {
  const [from, setFrom] = useState(addDays(today(), -7))
  const [to, setTo] = useState(today())
  const [type, setType] = useState('')
  const [rev, setRev] = useState<DayBookEntry | null>(null)
  const q = useGet<DayBookEntry[]>(`/api/ledger/day-book${qs({ from, to, type })}`)
  return (
    <Card pad={false}>
      <div className="flex flex-wrap items-end gap-3 border-b border-stone-100 p-3">
        <Field label="From"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <Field label="Type"><Select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All</option>{['RENT', 'LOAN', 'INTEREST', 'SALE', 'RECEIPT', 'PAYMENT', 'CHARGE', 'JOURNAL', 'REVERSAL', 'LEGACY'].map((x) => <option key={x}>{x}</option>)}
        </Select></Field>
      </div>
      {q.isLoading ? <Loading /> : q.error ? <div className="p-4"><ErrorBox error={q.error} /></div> : !q.data!.length ? <div className="p-6 text-center text-sm text-stone-500">No vouchers</div> : (
        <div className="divide-y divide-stone-100">
          {q.data!.map((e) => (
            <div key={e.id} className="px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm"><span className="font-medium">V{e.voucherNo}</span> <Badge>{e.voucherType}</Badge> <span className="text-stone-500">{date(e.date)}</span> · {e.narration}
                  {truthy(e.reversed) && <Badge className="ml-1" tone="CANCELLED">reversed</Badge>}</div>
                <div className="flex items-center gap-2 text-xs text-stone-500">{e.createdByName}
                  {!truthy(e.reversed) && e.voucherType !== 'REVERSAL' && ['payment', 'charge', 'journal'].includes(e.sourceDocType ?? '') &&
                    <Button size="sm" variant="ghost" onClick={() => setRev(e)}>Reverse</Button>}</div>
              </div>
              <table className="mt-1 w-full text-sm">
                <tbody>{e.lines.map((l, i) => (
                  <tr key={i} className="text-stone-700"><td className="py-0.5 pl-4">{l.credit ? <span className="pl-6">To {l.account}</span> : l.account}{l.lotNo && <span className="text-xs text-stone-400"> · lot {l.lotNo}</span>}</td>
                    <td className="num w-32 text-right">{l.debit ? rupees(l.debit, true) : ''}</td><td className="num w-32 text-right">{l.credit ? rupees(l.credit, true) : ''}</td></tr>
                ))}</tbody>
              </table>
            </div>
          ))}
        </div>
      )}
      {rev && <ReverseModal entryId={rev.id} label={`voucher V${rev.voucherNo}`} onClose={() => setRev(null)} />}
    </Card>
  )
}

function CashBook() {
  const [book, setBook] = useState<'CASH' | 'BANK'>('CASH')
  const [from, setFrom] = useState(addDays(today(), -30))
  const [to, setTo] = useState(today())
  const q = useGet<Statement>(`/api/ledger/cash-book${qs({ book, from, to })}`)
  return (
    <Card pad={false}>
      <div className="flex flex-wrap items-end gap-3 border-b border-stone-100 p-3">
        <Field label="Book"><Select value={book} onChange={(e) => setBook(e.target.value as 'CASH' | 'BANK')}><option value="CASH">Cash book</option><option value="BANK">Bank book</option></Select></Field>
        <Field label="From"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        {q.data && <div className="ml-auto flex gap-6 text-right text-sm">
          <div><div className="text-xs text-stone-500">Opening</div><div className="num">{rupees(q.data.opening)}</div></div>
          <div><div className="text-xs text-stone-500">In / out</div><div className="num">{rupees(q.data.totalDebit)} / {rupees(q.data.totalCredit)}</div></div>
          <div><div className="text-xs text-stone-500">Closing</div><div className="num font-semibold">{rupees(q.data.closing)}</div></div>
        </div>}
      </div>
      {q.isLoading ? <Loading /> : q.error ? <div className="p-4"><ErrorBox error={q.error} /></div> : (
        <Table dense rows={q.data!.lines} rowKey={(l) => `${l.entryId}-${l.balance}`} columns={[
          { key: 'd', header: 'Date', cell: (l) => date(l.date) },
          { key: 'v', header: 'Voucher', cell: (l) => <span className="text-xs text-stone-500">{l.voucherType} {l.voucherNo}</span> },
          { key: 'n', header: 'Narration', cell: (l) => l.narration },
          { key: 'in', header: 'In', align: 'right', cell: (l) => l.debit ? rupees(l.debit) : '' },
          { key: 'out', header: 'Out', align: 'right', cell: (l) => l.credit ? rupees(l.credit) : '' },
          { key: 'b', header: 'Balance', align: 'right', cell: (l) => rupees(l.balance) },
        ]} />
      )}
    </Card>
  )
}

function Accounts() {
  const [kind, setKind] = useState('')
  const q = useGet<AccountRow[]>(`/api/accounts${qs({ kind })}`)
  const rows = (q.data ?? []).filter((a) => kind || Number(a.debit) || Number(a.credit))
  const dr = rows.reduce((s, a) => s + Math.max(0, Number(a.balance)), 0)
  const cr = rows.reduce((s, a) => s + Math.max(0, -Number(a.balance)), 0)
  return (
    <Card pad={false}>
      <div className="flex items-center gap-3 border-b border-stone-100 p-3">
        <Select className="w-56" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">All accounts with activity</option>{['PARTY', 'CASH', 'BANK', 'RENT_INCOME', 'INTEREST_INCOME', 'CHARGE_INCOME', 'EXPENSE', 'CAPITAL', 'OTHER'].map((k) => <option key={k}>{k}</option>)}
        </Select>
        <div className={`ml-auto text-sm ${dr === cr ? 'text-brand-800' : 'text-red-700'}`}>Dr {rupees(dr)} · Cr {rupees(cr)} {dr === cr ? '· balanced ✓' : '· NOT balanced'}</div>
      </div>
      {q.isLoading ? <Loading /> : q.error ? <div className="p-4"><ErrorBox error={q.error} /></div> : (
        <Table dense rows={rows} rowKey={(a) => a.id} columns={[
          { key: 'c', header: 'Code', cell: (a) => <span className="text-xs text-stone-500">{a.code}</span> },
          { key: 'n', header: 'Account', cell: (a) => a.name },
          { key: 'k', header: 'Kind', cell: (a) => <Badge>{a.kind}</Badge> },
          { key: 'dr', header: 'Debits', align: 'right', cell: (a) => rupees(Number(a.debit)) },
          { key: 'cr', header: 'Credits', align: 'right', cell: (a) => rupees(Number(a.credit)) },
          { key: 'b', header: 'Balance', align: 'right', cell: (a) => <b>{drcr(Number(a.balance))}</b> },
        ]} />
      )}
    </Card>
  )
}

function Journal() {
  const accounts = useGet<AccountRow[]>('/api/accounts')
  const [d, setD] = useState(today())
  const [narration, setNarration] = useState('')
  const [lines, setLines] = useState([{ accountId: '', dr: '', cr: '' }, { accountId: '', dr: '', cr: '' }])
  const dr = lines.reduce((s, l) => s + toPaise(l.dr || '0'), 0)
  const cr = lines.reduce((s, l) => s + toPaise(l.cr || '0'), 0)
  const post = useAction(() => api.post<{ voucherNo: number }>('/api/ledger/journal', {
    date: d, narration, lines: lines.filter((l) => l.accountId).map((l) => ({ accountId: Number(l.accountId), debit: toPaise(l.dr || '0'), credit: toPaise(l.cr || '0'), lotId: null })),
  }), (r) => `Journal V${r.voucherNo} posted`)
  const setLine = (i: number, k: 'accountId' | 'dr' | 'cr', v: string) => setLines((x) => x.map((l, j) => (j === i ? { ...l, [k]: v } : l)))
  return (
    <Card title="Journal voucher (expenses, transfers, adjustments)">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Date"><Input type="date" value={d} onChange={(e) => setD(e.target.value)} /></Field>
        <Field label="Narration" className="sm:col-span-2"><Input value={narration} onChange={(e) => setNarration(e.target.value)} placeholder="e.g. Electricity bill November" /></Field>
      </div>
      <div className="mt-4 space-y-2">
        {lines.map((l, i) => (
          <div key={i} className="grid grid-cols-12 gap-2">
            <Select className="col-span-6" value={l.accountId} onChange={(e) => setLine(i, 'accountId', e.target.value)}>
              <option value="">— account —</option>
              {accounts.data?.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.kind})</option>)}
            </Select>
            <Input className="col-span-2" type="number" placeholder="Dr ₹" value={l.dr} onChange={(e) => setLine(i, 'dr', e.target.value)} />
            <Input className="col-span-2" type="number" placeholder="Cr ₹" value={l.cr} onChange={(e) => setLine(i, 'cr', e.target.value)} />
            <Button className="col-span-2" variant="ghost" onClick={() => setLines((x) => x.filter((_, j) => j !== i))} disabled={lines.length <= 2} aria-label="Remove line"><Trash2 className="size-4" /></Button>
          </div>
        ))}
        <Button variant="secondary" size="sm" onClick={() => setLines((x) => [...x, { accountId: '', dr: '', cr: '' }])}><Plus className="size-4" /> Line</Button>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <span className={`text-sm ${dr === cr && dr > 0 ? 'text-brand-800' : 'text-red-700'}`}>Dr {rupees(dr, true)} · Cr {rupees(cr, true)} {dr === cr && dr > 0 ? '✓ balanced' : '(must balance)'}</span>
        <Button disabled={dr !== cr || dr === 0 || !narration} loading={post.isPending} onClick={() => post.mutate(undefined, { onSuccess: () => { setLines([{ accountId: '', dr: '', cr: '' }, { accountId: '', dr: '', cr: '' }]); setNarration('') } })}>Post voucher</Button>
      </div>
    </Card>
  )
}
