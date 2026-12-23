import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { api, qs } from '../../../lib/api'
import { useAction, useGet } from '../../../lib/hooks'
import { date, rupees, toPaise, truthy } from '../../../lib/format'
import { moneyBody, newMoney } from '../../../lib/money'
import { percent, SA, type Advance, type BillDetail, type BillPayment } from '../../../lib/store-accounts'
import type { Page, PaymentRow } from '../../../lib/types'
import { Badge, Button, Card, ErrorBox, Field, Input, KV, Loading, Modal, PageHeader, StatusBadge, Table } from '../../../components/ui'
import { MoneyFields } from '../../../components/MoneyFields'
import { ReverseModal } from '../Payments'
import { UndoModal } from './common'

/** One supplier bill or store invoice with its lines and the payments applied to it. */
export default function BillPage() {
  const { id } = useParams()
  const { t } = useTranslation()
  const q = useGet<BillDetail>(`${SA}/bills/${id}`)
  const open = q.data && q.data.status === 'POSTED' && q.data.outstanding > 0
  const adv = useGet<Advance[]>(open ? `${SA}/advances${qs({ partyId: q.data!.partyId })}` : null)
  const [modal, setModal] = useState<'pay' | 'advance' | 'cancel' | null>(null)
  const [undoing, setUndoing] = useState<BillPayment | null>(null)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const b = q.data!
  const bill = b.kind === 'BILL'
  const name = bill ? `Bill #${b.docNo}` : `Invoice S${b.docNo}`
  const advances = (adv.data ?? []).filter((a) => a.direction === (bill ? 'OUT' : 'IN'))
  const free = advances.reduce((s, a) => s + a.free, 0)
  const close = () => setModal(null)
  return (
    <>
      <PageHeader title={<span className="flex items-center gap-2">{name} <StatusBadge status={b.state} /></span>}
        subtitle={<><Link className="text-brand-800" to={bill ? '/accounts/bills' : '/accounts/invoices'}>{t(bill ? 'nav.storeBills' : 'nav.storeInvoices')}</Link> · <Link className="text-brand-800" to={`/parties/${b.partyId}`}>{b.partyName}</Link></>}
        actions={b.status === 'POSTED' && <>
          <Button variant="secondary" onClick={() => setModal('cancel')}>Cancel {bill ? 'bill' : 'invoice'}</Button>
          {open && free > 0 && <Button variant="secondary" onClick={() => setModal('advance')}>Use advance ({rupees(free)})</Button>}
          {open && <Button onClick={() => setModal('pay')}>{bill ? 'Pay' : 'Receive money'}</Button>}
        </>} />
      <Card title="Details">
        <KV items={[
          [bill ? 'Bill date' : 'Invoice date', date(b.billDate)], ['Due on', date(b.dueDate)], [bill ? "Supplier's bill no." : 'Their reference', b.partyRef || '—'],
          ['Value before GST', rupees(b.taxable, true)],
          b.igst ? ['IGST', rupees(b.igst, true)] : ['CGST + SGST', `${rupees(b.cgst, true)} + ${rupees(b.sgst, true)}`],
          ['Total', rupees(b.total, true)],
          ...(bill ? [['GST', truthy(b.gstCredit) ? 'Claimed as input credit' : 'Part of the cost'] as [string, string]] : []),
          ['TDS held back', b.tds ? `${rupees(b.tds, true)}${b.tdsSection ? ` (${b.tdsSection})` : ''}` : '—'],
          [bill ? 'To pay (net)' : 'To receive (net)', <b key="n">{rupees(b.net, true)}</b>],
          [bill ? 'Paid' : 'Received', rupees(b.paid, true)], ['Outstanding', <b key="o">{b.status === 'CANCELLED' ? '—' : rupees(b.outstanding, true)}</b>],
          ...(b.remark ? [['Remark', b.remark] as [string, string]] : []),
        ]} />
      </Card>
      <Card title="Lines" pad={false} className="mt-4">
        <Table dense rows={b.lines} rowKey={(l) => l.id} columns={[
          { key: 'a', header: 'Ledger', cell: (l) => <span>{l.account}{l.description && <div className="text-xs text-stone-500">{l.description}</div>}</span> },
          { key: 'h', header: 'HSN / SAC', cell: (l) => l.hsn || '—' },
          { key: 'v', header: 'Before GST', align: 'right', cell: (l) => rupees(l.amount, true) },
          { key: 'r', header: 'GST %', align: 'right', cell: (l) => percent(l.gstBp) },
          { key: 'g', header: 'GST', align: 'right', cell: (l) => rupees(l.gst, true) },
          { key: 't', header: 'Total', align: 'right', cell: (l) => rupees(l.amount + l.gst, true) },
        ]} />
      </Card>
      <Card title={bill ? 'Payments' : 'Receipts'} pad={false} className="mt-4">
        <Table dense rows={b.payments} rowKey={(p) => `${p.paymentId}-${p.date}-${p.amount}`} columns={[
          { key: 'n', header: 'Receipt', cell: (p) => p.receiptNo },
          { key: 'd', header: t('common.date'), cell: (p) => date(p.date) },
          { key: 'm', header: t('common.mode'), cell: (p) => <span>{p.mode}{p.reference && <div className="text-xs text-stone-500">{p.reference}</div>}</span> },
          { key: 'a', header: 'Applied here', align: 'right', cell: (p) => <span className={truthy(p.reversed) ? 'line-through' : ''}>{rupees(p.amount, true)}</span> },
          { key: 'x', header: '', align: 'right', cell: (p) => truthy(p.reversed) ? <Badge tone="CANCELLED">undone</Badge> : <Button size="sm" variant="ghost" onClick={() => setUndoing(p)}>Undo</Button> },
        ]} />
      </Card>
      {modal === 'pay' && <PayModal b={b} onClose={close} />}
      {modal === 'advance' && <ApplyAdvance b={b} advances={advances} onClose={close} />}
      {modal === 'cancel' && <UndoModal title={`Cancel ${name}?`} path={`${SA}/bills/${b.id}/cancel`} done={`${name} cancelled`} action={`Cancel ${bill ? 'bill' : 'invoice'}`} minDate={b.billDate} onClose={close}>
        {b.paid > 0 && <p>{rupees(b.paid)} already {bill ? 'paid stays with the supplier' : 'received stays with the store'} as an advance, to use on another {bill ? 'bill' : 'invoice'}.</p>}
      </UndoModal>}
      {undoing && <UndoPayment partyId={b.partyId} payment={undoing} onClose={() => setUndoing(null)} />}
    </>
  )
}

function PayModal({ b, onClose }: { b: BillDetail; onClose: () => void }) {
  const { t } = useTranslation()
  const bill = b.kind === 'BILL'
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const [money, setMoney] = useState(() => newMoney('BANK'))
  const paise = toPaise(amount)
  const over = paise > b.outstanding
  const early = money.date < b.billDate
  const go = useAction(() => api.post(`${SA}/bills/${b.id}/pay`, { amount: amount.trim() ? paise : null, ...moneyBody(money), reference: reference || null }),
    `${rupees(amount.trim() ? paise : b.outstanding)} ${bill ? 'paid to' : 'received from'} ${b.partyName}`)
  return (
    <Modal open onClose={onClose} title={bill ? `Pay ${b.partyName}` : `Receive from ${b.partyName}`}
      footer={<Button disabled={over || early || (!!amount.trim() && paise <= 0)} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>
        {bill ? 'Pay' : 'Receive'} {!over && rupees(amount.trim() ? paise : b.outstanding)}</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Amount (₹)" hint={`Empty = all that is left, ${rupees(b.outstanding, true)}`} error={over ? `Only ${rupees(b.outstanding, true)} is open` : undefined}>
          <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></Field>
        <MoneyFields value={money} onChange={setMoney} minDate={b.billDate} into={!bill} />
        <Field label={t('common.reference')} hint="UTR / cheque no."><Input value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
      </div>
      {early && <p className="mt-3 text-sm text-red-700">Money that moved before the bill date is an advance: record it as a payment to the party, then use it here.</p>}
    </Modal>
  )
}

function ApplyAdvance({ b, advances, onClose }: { b: BillDetail; advances: Advance[]; onClose: () => void }) {
  const [id, setId] = useState(advances[0]?.paymentId)
  const [amount, setAmount] = useState('')
  const picked = advances.find((a) => a.paymentId === id)
  const most = Math.min(picked?.free ?? 0, b.outstanding)
  const paise = toPaise(amount)
  const over = paise > most
  const go = useAction(() => api.post(`${SA}/bills/${b.id}/advance`, { paymentId: id, amount: amount.trim() ? paise : null }), 'Advance used on this bill')
  return (
    <Modal open onClose={onClose} title="Use an advance"
      footer={<Button disabled={!picked || over || (!!amount.trim() && paise <= 0)} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Use {!over && rupees(amount.trim() ? paise : most)}</Button>}>
      <div className="space-y-2">
        {advances.map((a) => (
          <label key={a.paymentId} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${a.paymentId === id ? 'border-brand-600 bg-brand-50' : 'border-stone-200'}`}>
            <input type="radio" name="advance" checked={a.paymentId === id} onChange={() => setId(a.paymentId)} />
            <span className="flex-1">Receipt {a.receiptNo} · {date(a.date)} · {a.mode}<span className="block text-xs text-stone-500">{a.narration}</span></span>
            <span className="num text-right"><b>{rupees(a.free)}</b> free<span className="block text-xs text-stone-500">of {rupees(a.amount)}</span></span>
          </label>
        ))}
        <Field label="Amount (₹)" hint={`Empty = as much as fits, ${rupees(most, true)}`} error={over ? `At most ${rupees(most, true)}` : undefined}><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
      </div>
    </Modal>
  )
}

/**
 * Undoing a payment reverses its voucher, and the bill opens again by itself. The bill's own payment
 * list leaves out the voucher id, so it is looked up among the party's payments.
 */
function UndoPayment({ partyId, payment, onClose }: { partyId: number; payment: BillPayment; onClose: () => void }) {
  const q = useGet<Page<PaymentRow>>(`/api/payments${qs({ partyId, size: 500 })}`)
  const row = q.data?.content.find((p) => p.id === payment.paymentId)
  if (row) {
    const elsewhere = row.amount > payment.amount ? `, all of it, though only ${rupees(payment.amount)} was used here` : ''
    return <ReverseModal entryId={row.ledgerEntryId} label={`receipt ${row.receiptNo} (${rupees(row.amount)}${elsewhere})`} onClose={onClose} />
  }
  return (
    <Modal open onClose={onClose} title={`Undo receipt ${payment.receiptNo}`}>
      {q.isLoading ? <Loading /> : <ErrorBox error={q.error ?? `Receipt ${payment.receiptNo} is too old to undo from here. Reverse it on the Payments screen.`} />}
    </Modal>
  )
}
