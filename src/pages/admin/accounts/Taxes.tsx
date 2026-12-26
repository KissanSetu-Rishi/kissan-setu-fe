import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, qs } from '../../../lib/api'
import { useAction, useGet } from '../../../lib/hooks'
import { addDays, date, rupees, today, toPaise } from '../../../lib/format'
import { newMoney } from '../../../lib/money'
import { SA, type TaxPayment, type Taxes as TaxData } from '../../../lib/store-accounts'
import { Button, Card, ErrorBox, Field, Input, Loading, Modal, PageHeader, StatusBadge, Table } from '../../../components/ui'
import { MoneyFields } from '../../../components/MoneyFields'
import { Period } from '../books/common'
import { UndoModal } from './common'

/** GST and TDS owed for a period, paying them, and what was paid before. */
export default function Taxes() {
  const { t } = useTranslation()
  // Tax is paid for the month just ended.
  const [periodTo, setPeriodTo] = useState(() => addDays(`${today().slice(0, 7)}-01`, -1))
  const q = useGet<TaxData>(`${SA}/taxes${qs({ periodTo })}`)
  const [paying, setPaying] = useState<'GST' | 'TDS' | null>(null)
  const [undoing, setUndoing] = useState<TaxPayment | null>(null)
  const d = q.data
  return (
    <>
      <PageHeader title={t('nav.taxes')} subtitle="GST collected on rent and invoices less the credit on supplier bills, and TDS held back. Late fees and reverse charge are not worked out here."
        actions={<Period to={periodTo} onTo={(v) => v && setPeriodTo(v)} single="Period ending" />} />
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : d && <>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card title={`GST up to ${date(d.gst.periodTo)}`} actions={<Button size="sm" disabled={d.gst.creditUsed + d.gst.toPay <= 0} onClick={() => setPaying('GST')}>{d.gst.toPay > 0 || d.gst.creditUsed <= 0 ? 'Pay GST' : 'Set off credit'}</Button>}>
            <GstSplit gst={d.gst} />
          </Card>
          <Card title={`TDS up to ${date(d.gst.periodTo)}`} actions={<Button size="sm" disabled={d.tdsPayable <= 0} onClick={() => setPaying('TDS')}>Pay TDS</Button>}>
            <div className="flex justify-between text-sm font-semibold"><span>Held back and not yet paid</span><span className="num">{rupees(d.tdsPayable, true)}</span></div>
            <p className="mt-2 text-xs text-stone-500">From supplier bills and salaries.</p>
          </Card>
        </div>
        <Card title="Paid so far" pad={false} className="mt-4">
          <Table rows={d.payments} rowKey={(p) => p.id} columns={[
            { key: 'n', header: '#', cell: (p) => p.docNo },
            { key: 't', header: 'Tax', cell: (p) => p.tax },
            { key: 'p', header: 'Period up to', cell: (p) => date(p.periodTo) },
            { key: 'd', header: 'Paid on', cell: (p) => date(p.paidOn) },
            { key: 'c', header: 'Challan', cell: (p) => p.challanNo || '—' },
            { key: 'cr', header: 'Credit used', align: 'right', cell: (p) => p.creditUsed ? rupees(p.creditUsed, true) : '—' },
            { key: 'a', header: 'Money paid', align: 'right', cell: (p) => <b className={p.status === 'CANCELLED' ? 'line-through' : ''}>{rupees(p.amount, true)}</b> },
            { key: 'x', header: '', align: 'right', cell: (p) => p.status === 'CANCELLED' ? <StatusBadge status="CANCELLED" /> : <Button size="sm" variant="ghost" onClick={() => setUndoing(p)}>Cancel</Button> },
          ]} />
        </Card>
        {paying && <PayTax tax={paying} data={d} periodTo={periodTo} onClose={() => setPaying(null)} />}
        {undoing && <UndoModal title={`Cancel ${undoing.tax} payment #${undoing.docNo}?`} path={`${SA}/taxes/${undoing.id}/cancel`} done={`${undoing.tax} payment cancelled`} action="Cancel payment" minDate={undoing.paidOn} onClose={() => setUndoing(null)} />}
      </>}
    </>
  )
}

function GstSplit({ gst }: { gst: TaxData['gst'] }) {
  const get = (m: Record<string, number>, tax: string) => Object.entries(m).find(([k]) => k.startsWith(tax))?.[1] ?? 0
  return (
    <table className="num w-full text-sm">
      <thead><tr className="text-right text-xs uppercase text-stone-500"><th /><th className="pb-1">Collected</th><th className="pb-1">Credit in hand</th></tr></thead>
      <tbody>{['CGST', 'SGST', 'IGST'].map((x) => (
        <tr key={x} className="text-right"><td className="py-1 text-left text-stone-600">{x}</td><td>{rupees(get(gst.payable, x), true)}</td><td>{rupees(get(gst.credit, x), true)}</td></tr>))}</tbody>
      <tfoot>
        <tr className="border-t border-stone-200 text-right"><td className="py-1.5 text-left" colSpan={2}>Credit that will be set off</td><td>{rupees(gst.creditUsed, true)}</td></tr>
        <tr className="text-right font-semibold"><td className="text-left" colSpan={2}>Left to pay in money</td><td>{rupees(gst.toPay, true)}</td></tr>
      </tfoot>
    </table>
  )
}

function PayTax({ tax, data, periodTo, onClose }: { tax: 'GST' | 'TDS'; data: TaxData; periodTo: string; onClose: () => void }) {
  const gst = tax === 'GST'
  const [amount, setAmount] = useState('')
  const [challanNo, setChallanNo] = useState('')
  const [money, setMoney] = useState(() => newMoney('BANK'))
  const paise = toPaise(amount)
  const over = !gst && paise > data.tdsPayable
  const due = gst ? data.gst.toPay : amount.trim() ? paise : data.tdsPayable
  const early = money.date < periodTo
  const go = useAction(() => api.post(`${SA}/taxes/${tax.toLowerCase()}`, {
    periodTo, paidOn: money.date, mode: money.mode, moneyAccountId: money.moneyAccountId || null, challanNo: challanNo || null,
    ...(gst ? {} : { amount: amount.trim() ? paise : null }),
  }), `${tax} up to ${date(periodTo)} settled`)
  return (
    <Modal open onClose={onClose} title={`${tax} up to ${date(periodTo)}`}
      footer={<Button disabled={over || early || !money.date || (!gst && !!amount.trim() && paise <= 0)} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>{gst && due === 0 ? 'Set off credit' : `Pay ${over ? '' : rupees(due, true)}`}</Button>}>
      {gst && <div className="mb-4 rounded-lg bg-stone-50 p-3"><GstSplit gst={data.gst} /></div>}
      <div className="grid gap-3 sm:grid-cols-2">
        {!gst && <Field label="Amount (₹)" hint={`Empty = all, ${rupees(data.tdsPayable, true)}`} error={over ? `Only ${rupees(data.tdsPayable, true)} is owed` : undefined}><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></Field>}
        {gst && due === 0
          ? <Field label="Dated"><Input type="date" min={periodTo} value={money.date} onChange={(e) => setMoney({ ...money, date: e.target.value })} /></Field>
          : <MoneyFields value={money} onChange={setMoney} dateLabel="Paid on" minDate={periodTo} />}
        <Field label="Challan no."><Input value={challanNo} onChange={(e) => setChallanNo(e.target.value)} /></Field>
      </div>
      {gst && <p className="mt-3 text-xs text-stone-500">{due === 0 ? 'The credit covers all of it, so no money moves.' : 'GST is always paid in full, after the credit.'}</p>}
      {early && <p className="mt-3 text-sm text-red-700">The period must end on or before the payment date.</p>}
    </Modal>
  )
}
