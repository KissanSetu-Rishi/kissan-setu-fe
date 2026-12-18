import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { api, qs } from '../../../lib/api'
import { useAction, useGet } from '../../../lib/hooks'
import { addDays, date, rupees, toPaise, today, truthy } from '../../../lib/format'
import { Badge, Button, Card, Field, Input, Loading, PageHeader, Tabs } from '../../../components/ui'
import { ReverseModal } from '../Payments'
import { AccountPicker } from './common'

type VType = 'CONTRA' | 'PAYMENT' | 'RECEIPT' | 'JOURNAL'
interface Line { accountId: number | ''; debit: string; credit: string }
interface DayBookEntry {
  id: number; voucherNo: number; voucherType: string; date: string; narration: string; sourceDocType: string | null; reversed: boolean | number
  lines: { accountId: number; account: string; debit: number; credit: number }[]
}

const HELP: Record<VType, string> = {
  CONTRA: 'Money moving between your own cash and bank accounts: cash deposited, cash withdrawn, bank to bank.',
  PAYMENT: 'Money going out of a cash or bank account: expenses, bank loan repayments, any party payout not covered by Payments.',
  RECEIPT: 'Money coming into a cash or bank account from any ledger: loans drawn, other income, a party receipt.',
  JOURNAL: 'Adjustments with no cash: transfers between ledgers, provisions, corrections. Debits must equal credits.',
}

/** ColdXP voucher entry: contra, payment, receipt and journal. */
export default function Vouchers() {
  const [sp, setSp] = useSearchParams()
  const type = (sp.get('type') as VType) || 'CONTRA'
  return (
    <>
      <PageHeader title="Vouchers" subtitle="Every voucher posts a balanced double entry. A wrong voucher is reversed, never edited." />
      <Tabs value={type} onChange={(t) => setSp({ type: t })} items={[
        { value: 'CONTRA', label: 'Contra' }, { value: 'PAYMENT', label: 'Payment' }, { value: 'RECEIPT', label: 'Receipt' }, { value: 'JOURNAL', label: 'Journal' }]} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card title={`New ${type.toLowerCase()} voucher`}>
          <p className="mb-4 text-sm text-stone-600">{HELP[type]}</p>
          <VoucherForm key={type} type={type} />
        </Card>
        <Recent type={type} />
      </div>
    </>
  )
}

function VoucherForm({ type }: { type: VType }) {
  const [d, setD] = useState(today())
  const [narration, setNarration] = useState('')
  const [money, setMoney] = useState<number | ''>('')
  const [from, setFrom] = useState<number | ''>('')
  const [to, setTo] = useState<number | ''>('')
  const [amount, setAmount] = useState('')
  const blank: Line = { accountId: '', debit: '', credit: '' }
  const [lines, setLines] = useState<Line[]>(type === 'JOURNAL' ? [blank, blank] : [blank])
  const set = (i: number, patch: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const dr = lines.reduce((s, l) => s + toPaise(l.debit || 0), 0)
  const cr = lines.reduce((s, l) => s + toPaise(l.credit || 0), 0)
  const reset = () => { setNarration(''); setAmount(''); setLines(type === 'JOURNAL' ? [blank, blank] : [blank]) }
  const post = useAction(() => api.post<{ voucherNo: number }>('/api/vouchers', {
    type, date: d, narration, moneyAccountId: money || null, fromAccountId: from || null, toAccountId: to || null,
    amount: type === 'CONTRA' ? toPaise(amount) : null,
    lines: type === 'CONTRA' ? [] : lines.filter((l) => l.accountId).map((l) => ({
      accountId: l.accountId, debit: type === 'RECEIPT' ? 0 : toPaise(l.debit || 0), credit: type === 'PAYMENT' ? 0 : toPaise(l.credit || 0), lotId: null })),
  }), (r) => `Voucher ${r.voucherNo} posted`)
  const ok = type === 'CONTRA' ? !!from && !!to && from !== to && toPaise(amount) > 0
    : type === 'JOURNAL' ? dr > 0 && dr === cr && lines.every((l) => l.accountId || (!l.debit && !l.credit))
    : !!money && lines.some((l) => l.accountId) && (type === 'PAYMENT' ? dr : cr) > 0
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); post.mutate(undefined, { onSuccess: reset }) }}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date"><Input type="date" value={d} onChange={(e) => setD(e.target.value)} /></Field>
        {(type === 'PAYMENT' || type === 'RECEIPT') && <Field label={type === 'PAYMENT' ? 'Paid from' : 'Received into'}><AccountPicker money value={money} onChange={setMoney} /></Field>}
        {type === 'CONTRA' && <Field label="Amount (₹)"><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>}
      </div>
      {type === 'CONTRA' && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="From (Cr)"><AccountPicker money value={from} onChange={setFrom} /></Field>
          <Field label="To (Dr)"><AccountPicker money value={to} onChange={setTo} /></Field>
        </div>
      )}
      {type !== 'CONTRA' && (
        <div className="space-y-2">
          {lines.map((l, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_7rem_7rem_2rem] items-end gap-2">
              <Field label={i === 0 ? 'Account' : ''}><AccountPicker value={l.accountId} onChange={(v) => set(i, { accountId: v })} /></Field>
              <Field label={i === 0 ? 'Debit ₹' : ''}><Input inputMode="decimal" disabled={type === 'RECEIPT'} value={l.debit} onChange={(e) => set(i, { debit: e.target.value, credit: type === 'JOURNAL' && e.target.value ? '' : l.credit })} /></Field>
              <Field label={i === 0 ? 'Credit ₹' : ''}><Input inputMode="decimal" disabled={type === 'PAYMENT'} value={l.credit} onChange={(e) => set(i, { credit: e.target.value, debit: type === 'JOURNAL' && e.target.value ? '' : l.debit })} /></Field>
              <button type="button" className="mb-2 text-stone-400 hover:text-red-700" disabled={lines.length <= 1} onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</button>
            </div>
          ))}
          <div className="flex items-center justify-between text-sm">
            <Button type="button" size="sm" variant="ghost" onClick={() => setLines([...lines, blank])}>+ Line</Button>
            <span className="num">Dr {rupees(dr)} · Cr {rupees(cr)}
              {type === 'JOURNAL' && dr !== cr && <span className="ml-2 text-red-700">difference {rupees(Math.abs(dr - cr))}</span>}
              {type === 'PAYMENT' && <span className="ml-2 text-stone-500">Cr {rupees(dr)} to the money account</span>}
              {type === 'RECEIPT' && <span className="ml-2 text-stone-500">Dr {rupees(cr)} to the money account</span>}</span>
          </div>
        </div>
      )}
      <Field label="Narration"><Input value={narration} onChange={(e) => setNarration(e.target.value)} placeholder="What this voucher is for" /></Field>
      <Button type="submit" disabled={!ok} loading={post.isPending}>Post voucher</Button>
    </form>
  )
}

function Recent({ type }: { type: VType }) {
  const [reversing, setReversing] = useState<DayBookEntry | null>(null)
  const q = useGet<DayBookEntry[]>(`/api/ledger/day-book${qs({ from: addDays(today(), -120), to: today(), type })}`)
  const rows = (q.data ?? []).filter((e) => e.sourceDocType === 'voucher' || e.sourceDocType === 'journal').reverse()
  return (
    <Card title="Recent (last 120 days)" pad={false}>
      {q.isLoading ? <Loading /> : !rows.length ? <p className="p-4 text-sm text-stone-500">No {type.toLowerCase()} vouchers yet.</p> : (
        <div className="max-h-[70vh] divide-y divide-stone-100 overflow-auto">
          {rows.map((e) => (
            <div key={e.id} className="p-3 text-sm">
              <div className="flex items-center gap-2">
                <b>#{e.voucherNo}</b><span className="text-stone-500">{date(e.date)}</span>
                <span className="truncate text-stone-700">{e.narration}</span>
                {truthy(e.reversed) ? <Badge tone="CANCELLED" className="ml-auto">reversed</Badge>
                  : <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setReversing(e)}>Reverse</Button>}
              </div>
              <table className="mt-1 w-full text-xs text-stone-600"><tbody>
                {e.lines.map((l, i) => <tr key={i}><td>{l.account}</td><td className="num text-right">{l.debit ? `Dr ${rupees(l.debit)}` : ''}</td><td className="num text-right">{l.credit ? `Cr ${rupees(l.credit)}` : ''}</td></tr>)}
              </tbody></table>
            </div>
          ))}
        </div>
      )}
      {reversing && <ReverseModal entryId={reversing.id} label={`voucher ${reversing.voucherNo}`} onClose={() => setReversing(null)} />}
    </Card>
  )
}
