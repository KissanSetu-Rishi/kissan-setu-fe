import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Printer } from 'lucide-react'
import { api } from '../../lib/api'
import { useAction, useGet } from '../../lib/hooks'
import type { ChittiRow, GatePassRow, Page, PartyRow } from '../../lib/types'
import { date, kg, n, rupees, today, toPaise } from '../../lib/format'
import { Button, Card, ErrorBox, Field, Input, Loading, Modal, PageHeader, Select, StatusBadge, Table, Tabs } from '../../components/ui'
import { PartyPicker } from '../../components/pickers'

/** Chitti Bilti: the trader's bill on weighed bags, which books the sauda (Dr trader, Cr farmer). */
export default function Chittis() {
  const { t } = useTranslation()
  const [status, setStatus] = useState<'OPEN' | 'PAID' | 'CANCELLED' | ''>('OPEN')
  const list = useGet<ChittiRow[]>(`/api/chittis${status ? `?status=${status}` : ''}`)
  const pending = useGet<Page<GatePassRow>>('/api/gate-passes?needsChitti=true&size=200')
  const [making, setMaking] = useState<GatePassRow | null>(null)
  const [cancelling, setCancelling] = useState<ChittiRow | null>(null)
  return (
    <>
      <PageHeader title={t('nav.chittis')} subtitle="Weighbridge weight − daghi + kanta − chhala = final weight. Per-kg saudas bill the final weight; per-packet saudas bill the bags." />
      {!!pending.data?.content.length && (
        <Card title={`Nikasi waiting for chitti (${pending.data.total})`} pad={false} className="mb-4">
          <Table dense rows={pending.data.content} rowKey={(g) => g.id} columns={[
            { key: 'gp', header: 'GP', cell: (g) => g.gpNo },
            { key: 'd', header: t('common.date'), cell: (g) => date(g.gpDate) },
            { key: 's', header: 'Sauda', cell: (g) => g.saudaNo },
            { key: 'l', header: t('common.lot'), cell: (g) => g.lotNo },
            { key: 'b', header: 'Buyer', cell: (g) => g.lifterName },
            { key: 'q', header: t('common.bagsCap'), align: 'right', cell: (g) => `${n(g.bags)} · ${kg(g.weightG)}` },
            { key: 'x', header: '', cell: (g) => <Button size="sm" onClick={() => setMaking(g)}>Make chitti</Button> },
          ]} />
        </Card>
      )}
      <Tabs value={status} onChange={setStatus} items={[{ value: 'OPEN', label: t('status.OPEN') }, { value: 'PAID', label: t('status.PAID') }, { value: 'CANCELLED', label: t('status.CANCELLED') }, { value: '', label: t('common.all') }]} />
      <Card pad={false}>
        {list.isLoading ? <Loading /> : list.error ? <div className="p-4"><ErrorBox error={list.error} /></div> : <ChittiTable rows={list.data!} onCancel={setCancelling} />}
      </Card>
      {making && <ChittiForm gp={making} onClose={() => setMaking(null)} />}
      {cancelling && <CancelChitti c={cancelling} onClose={() => setCancelling(null)} />}
    </>
  )
}

export function ChittiTable({ rows, onCancel, mine }: { rows: ChittiRow[]; onCancel?: (c: ChittiRow) => void; mine?: 'buyer' | 'seller' }) {
  const { t, i18n } = useTranslation()
  return (
    <Table rows={rows} rowKey={(c) => c.id} columns={[
      { key: 'n', header: '#', cell: (c) => <a className="text-brand-800 underline" href={`/print/chitti/${c.id}`} target="_blank" rel="noreferrer">{c.chittiNo}</a> },
      { key: 'd', header: t('common.date'), cell: (c) => date(c.chittiDate, i18n.language) },
      { key: 'l', header: t('common.lot'), cell: (c) => <span>{c.lotNo}<div className="text-xs text-stone-500">{c.variety} · sauda {c.saudaNo}</div></span> },
      ...(mine === 'seller' ? [] : [{ key: 'se', header: t('common.farmer'), cell: (c: ChittiRow) => c.sellerName }]),
      ...(mine === 'buyer' ? [] : [{ key: 'bu', header: 'Buyer', cell: (c: ChittiRow) => c.buyerName }]),
      { key: 'b', header: t('common.bagsCap'), align: 'right', cell: (c) => <span>{n(c.bags)}<div className="text-xs text-stone-500">{kg(c.finalWeightG)}</div></span> },
      { key: 'r', header: t('common.rate'), align: 'right', cell: (c) => `${rupees(c.rate, c.rateUnit === 'KG')}/${c.rateUnit === 'KG' ? 'kg' : 'bag'}` },
      { key: 'a', header: t('common.amount'), align: 'right', cell: (c) => <span>{rupees(mine === 'seller' ? c.goodsAmount : c.total)}{c.commission > 0 && mine !== 'seller' && <div className="text-xs text-stone-500">incl. aarti {rupees(c.commission)}</div>}</span> },
      { key: 'due', header: t('common.due'), align: 'right', cell: (c) => c.status === 'CANCELLED' ? '—' : <span className={c.overdueDays > 0 && c.amountDue > 0 ? 'font-medium text-red-700' : ''}>{rupees(c.amountDue)}{c.amountDue > 0 && <div className="text-xs">{c.overdueDays > 0 ? `${c.overdueDays}d overdue` : `by ${date(c.dueDate)}`}</div>}</span> },
      { key: 's', header: t('common.status'), cell: (c) => <StatusBadge status={c.status} /> },
      { key: 'x', header: '', cell: (c) => <div className="flex items-center gap-1">
        <a href={`/print/chitti/${c.id}`} target="_blank" rel="noreferrer" className="rounded p-1.5 text-stone-600 hover:bg-stone-100" aria-label="Print"><Printer className="size-4" /></a>
        {onCancel && c.status === 'OPEN' && c.amountReceived === 0 && <Button size="sm" variant="ghost" onClick={() => onCancel(c)}>{t('common.cancel')}</Button>}
      </div> },
    ]} />
  )
}

export function ChittiForm({ gp, onClose }: { gp: GatePassRow; onClose: () => void }) {
  const { t } = useTranslation()
  const [f, setF] = useState({ date: gp.gpDate, gross: String(gp.weightG / 1000), daghi: '', kanta: '', chhala: '', rate: '', commission: '', biltiNo: gp.biltiNo ?? '',
    transport: gp.transport ?? '', vehicle: gp.vehicle ?? '', deliveredTo: gp.deliveredTo ?? '', dueDays: '' })
  const kgToG = (v: string) => (v ? Math.round(Number(v) * 1000) : 0)
  const finalG = kgToG(f.gross) - kgToG(f.daghi) + kgToG(f.kanta) - kgToG(f.chhala)
  const perKg = gp.saleRateUnit === 'KG'
  const rate = f.rate ? toPaise(f.rate) : gp.saleRate ?? 0
  const goods = perKg ? Math.round((finalG * rate) / 1000) : gp.bags * rate
  const save = useAction(() => api.post<ChittiRow>('/api/chittis', {
    gatePassId: gp.id, date: f.date, biltiNo: f.biltiNo || null, transport: f.transport || null, vehicle: f.vehicle || null, deliveredTo: f.deliveredTo || null,
    grossWeightG: kgToG(f.gross) || null, daghiG: kgToG(f.daghi), kantaG: kgToG(f.kanta), chhalaG: kgToG(f.chhala),
    rate: f.rate ? toPaise(f.rate) : null, commission: f.commission ? toPaise(f.commission) : null, dueDays: f.dueDays ? Number(f.dueDays) : null,
  }), (c) => `Chitti #${c.chittiNo}: ${rupees(c.total)}`)
  return (
    <Modal open onClose={onClose} wide title={`Chitti bilti for gate pass #${gp.gpNo}`} footer={<Button loading={save.isPending} disabled={finalG <= 0}
      onClick={() => save.mutate(undefined, { onSuccess: (c) => { window.open(`/print/chitti/${c.id}`, '_blank'); onClose() } })}>Save & print</Button>}>
      <div className="mb-3 rounded-lg bg-stone-50 p-3 text-sm">Sauda #{gp.saudaNo} · lot {gp.lotNo} · {gp.farmerName} → {gp.lifterName} · {n(gp.bags)} bags · rate {rupees(gp.saleRate, perKg)}/{perKg ? 'kg' : 'bag'}</div>
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label={t('common.date')}><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Weighbridge (kg)"><Input type="number" value={f.gross} onChange={(e) => setF({ ...f, gross: e.target.value })} /></Field>
        <Field label="− Daghi (kg)"><Input type="number" value={f.daghi} onChange={(e) => setF({ ...f, daghi: e.target.value })} /></Field>
        <Field label="+ Kanta (kg)"><Input type="number" value={f.kanta} onChange={(e) => setF({ ...f, kanta: e.target.value })} /></Field>
        <Field label="− Chhala (kg)"><Input type="number" value={f.chhala} onChange={(e) => setF({ ...f, chhala: e.target.value })} /></Field>
        <Field label={`Rate override (₹/${perKg ? 'kg' : 'bag'})`}><Input type="number" step="0.01" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} /></Field>
        <Field label="Aarti commission (₹)" hint="Blank = store %"><Input type="number" value={f.commission} onChange={(e) => setF({ ...f, commission: e.target.value })} /></Field>
        <Field label="Credit days" hint="Blank = sauda's"><Input type="number" value={f.dueDays} onChange={(e) => setF({ ...f, dueDays: e.target.value })} /></Field>
        <Field label="Bilti no."><Input value={f.biltiNo} onChange={(e) => setF({ ...f, biltiNo: e.target.value })} /></Field>
        <Field label="Transport"><Input value={f.transport} onChange={(e) => setF({ ...f, transport: e.target.value })} /></Field>
        <Field label="Vehicle"><Input value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value.toUpperCase() })} /></Field>
        <Field label="Delivered to"><Input value={f.deliveredTo} onChange={(e) => setF({ ...f, deliveredTo: e.target.value })} /></Field>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-brand-50 p-3 text-sm sm:grid-cols-3">
        <div>Final weight<div className="num text-lg font-semibold">{kg(finalG)}</div></div>
        <div>Goods (Cr farmer)<div className="num text-lg font-semibold">{rupees(goods)}</div></div>
        <div>Avg per bag<div className="num text-lg font-semibold">{gp.bags ? (finalG / 1000 / gp.bags).toFixed(1) : '—'} kg</div></div>
      </div>
    </Modal>
  )
}

function CancelChitti({ c, onClose }: { c: ChittiRow; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const go = useAction(() => api.post(`/api/chittis/${c.id}/cancel`, { reason }), `Chitti #${c.chittiNo} cancelled`)
  return (
    <Modal open onClose={onClose} title={`Cancel chitti #${c.chittiNo}?`} footer={<Button variant="danger" disabled={!reason} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Cancel chitti</Button>}>
      <p className="mb-3 text-sm">Its voucher is reversed; make a fresh chitti from the same gate pass with the right figures.</p>
      <Field label="Reason"><Input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
    </Modal>
  )
}

/** Receipt Against Chitti: one payment from a trader, applied to the chittis chosen. */
export function ChittiReceipts() {
  const { t } = useTranslation()
  const [buyer, setBuyer] = useState<PartyRow | null>(null)
  const open = useGet<ChittiRow[]>(buyer ? `/api/chittis?status=OPEN&buyerId=${buyer.id}` : null)
  const [alloc, setAlloc] = useState<Record<number, string>>({})
  const [f, setF] = useState({ amount: '', mode: 'BANK', date: today(), reference: '', narration: '' })
  const allocated = Object.values(alloc).reduce((s, v) => s + toPaise(v || '0'), 0)
  const amount = f.amount ? toPaise(f.amount) : allocated
  const save = useAction(() => api.post('/api/chitti-receipts', {
    buyerId: buyer!.id, mode: f.mode, date: f.date, reference: f.reference || null, narration: f.narration || null, amount,
    allocations: Object.entries(alloc).filter(([, v]) => v).map(([id, v]) => ({ chittiId: Number(id), amount: toPaise(v) })),
  }), `Received ${rupees(amount)}`)
  return (
    <>
      <PageHeader title={t('nav.receipts')} subtitle="Pick the trader, tick the chittis being paid. Anything over what you allocate goes to their oldest chittis." />
      <Card>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Trader" className="sm:col-span-3"><PartyPicker role="MERCHANT" value={buyer} onChange={(p) => { setBuyer(p); setAlloc({}) }} autoFocus /></Field>
        </div>
        {buyer && (open.isLoading ? <Loading /> : (
          <div className="mt-4">
            <Table dense rows={open.data ?? []} rowKey={(c) => c.id} columns={[
              { key: 'n', header: 'Chitti', cell: (c) => c.chittiNo },
              { key: 'd', header: t('common.date'), cell: (c) => date(c.chittiDate) },
              { key: 'l', header: t('common.lot'), cell: (c) => `${c.lotNo} · ${c.sellerName}` },
              { key: 't', header: t('common.total'), align: 'right', cell: (c) => rupees(c.total) },
              { key: 'due', header: t('common.due'), align: 'right', cell: (c) => <span className={c.overdueDays > 0 ? 'text-red-700' : ''}>{rupees(c.amountDue)}{c.overdueDays > 0 && <div className="text-xs">{c.overdueDays}d overdue</div>}</span> },
              { key: 'a', header: 'Pay now (₹)', cell: (c) => <div className="flex gap-1">
                <Input className="h-8 w-28" type="number" value={alloc[c.id] ?? ''} onChange={(e) => setAlloc({ ...alloc, [c.id]: e.target.value })} />
                <Button size="sm" variant="ghost" onClick={() => setAlloc({ ...alloc, [c.id]: String(c.amountDue / 100) })}>Full</Button></div> },
            ]} />
            <div className="mt-4 grid gap-3 sm:grid-cols-5">
              <Field label="Amount received (₹)" hint={`Allocated ${rupees(allocated)}`}><Input type="number" value={f.amount} placeholder={String(allocated / 100)} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
              <Field label={t('common.mode')}><Select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>{['BANK', 'UPI', 'CASH', 'CHEQUE'].map((m) => <option key={m}>{m}</option>)}</Select></Field>
              <Field label={t('common.date')}><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
              <Field label={t('common.reference')}><Input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Field>
              <div className="flex items-end"><Button className="w-full" disabled={amount <= 0} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: () => { setAlloc({}); setF({ ...f, amount: '', reference: '' }) } })}>Receive</Button></div>
            </div>
          </div>
        ))}
      </Card>
    </>
  )
}
