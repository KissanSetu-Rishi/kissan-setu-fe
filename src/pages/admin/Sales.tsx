import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { api, qs } from '../../lib/api'
import { useAction, useGet } from '../../lib/hooks'
import type { LotDetail, LotRow, Page, PartyRow, SaleRow } from '../../lib/types'
import { addDays, date, kg, n, rupees, toPaise, today } from '../../lib/format'
import { Button, Card, ErrorBox, Field, Input, Loading, Modal, PageHeader, Pager, Select, StatusBadge, Table, Textarea } from '../../components/ui'
import { GradingSelect, LotPicker, PartyPicker } from '../../components/pickers'

/**
 * Sauda: the deal. Ownership moves to the trader now (the lot splits if partial); money is booked
 * per chitti when the bags are lifted and weighed.
 */
export default function Sales() {
  const { t } = useTranslation()
  const [sp, setSp] = useSearchParams()
  const [status, setStatus] = useState('OPEN')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [cancel, setCancel] = useState<SaleRow | null>(null)
  const [transfer, setTransfer] = useState<SaleRow | null>(null)
  const list = useGet<Page<SaleRow>>(`/api/sales${qs({ status, q, page, size: 50 })}`)
  return (
    <>
      <PageHeader title={t('nav.sales')} subtitle="Bags pass to the trader at once; each chitti after lifting books Dr trader / Cr farmer on the weighed amount."
        actions={<Button onClick={() => setSp({ new: '1' })}>+ New sauda</Button>} />
      <Card pad={false}>
        <div className="flex flex-wrap gap-2 border-b border-stone-100 p-3">
          <Input className="w-64" placeholder={`${t('common.search')}: farmer, trader, lot, sauda no.`} value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
          <Select className="w-44" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0) }}>
            <option value="OPEN">{t('status.OPEN')} (pending sauda)</option><option value="CLOSED">{t('status.CLOSED')}</option>
            <option value="CANCELLED">{t('status.CANCELLED')}</option><option value="">{t('common.all')}</option>
          </Select>
        </div>
        {list.isLoading ? <Loading /> : list.error ? <div className="p-4"><ErrorBox error={list.error} /></div> : <>
          <SalesTable rows={list.data!.content} onCancel={setCancel} onTransfer={setTransfer} />
          <Pager page={page} size={50} total={list.data!.total} onPage={setPage} />
        </>}
      </Card>
      {sp.get('new') === '1' && <NewSale lotId={sp.get('lot')} sampleId={sp.get('sample')} onClose={() => setSp({})} />}
      {cancel && <CancelSale sale={cancel} onClose={() => setCancel(null)} />}
      {transfer && <TransferSale sale={transfer} onClose={() => setTransfer(null)} />}
    </>
  )
}

export function SalesTable({ rows, onCancel, onTransfer, buyerView }: { rows: SaleRow[]; onCancel?: (s: SaleRow) => void; onTransfer?: (s: SaleRow) => void; buyerView?: boolean }) {
  const { t, i18n } = useTranslation()
  return (
    <Table rows={rows} rowKey={(s) => s.id} columns={[
      { key: 'n', header: '#', cell: (s) => <a className="text-brand-800 underline" href={`/print/sale/${s.id}`} target="_blank" rel="noreferrer">{s.saudaNo}</a> },
      { key: 'd', header: t('common.date'), cell: (s) => <span className="whitespace-nowrap">{date(s.saleDate, i18n.language)}</span> },
      { key: 'l', header: t('common.lot'), cell: (s) => <span>{s.boughtLotNo ?? s.lotNo}<div className="text-xs text-stone-500">{s.variety}{s.grading && ` · ${s.grading}`}</div></span> },
      ...(buyerView ? [] : [{ key: 'se', header: 'Seller', cell: (s: SaleRow) => <span>{s.sellerName}<div className="text-xs text-stone-500">{s.sellerVillage}</div></span> }]),
      { key: 'bu', header: 'Buyer', cell: (s) => <span>{s.buyerName}{s.transferredFrom && <div className="text-xs text-amber-700">transferred</div>}</span> },
      { key: 'b', header: t('common.bagsCap'), align: 'right', cell: (s) => <span>{n(s.bags)}<div className="text-xs text-stone-500">{n(s.dispatchedBags)} lifted · {n(s.chittiBags)} billed</div></span> },
      { key: 'r', header: t('common.rate'), align: 'right', cell: (s) => `${rupees(s.rate, s.rateUnit === 'KG')}/${s.rateUnit === 'KG' ? 'kg' : 'bag'}` },
      { key: 'a', header: 'Billed', align: 'right', cell: (s) => <span>{rupees(Number(s.chittiTotal))}<div className="text-xs text-stone-500">est. {rupees(s.amount)}</div></span> },
      { key: 'due', header: t('common.due'), align: 'right', cell: (s) => Number(s.amountDue) > 0 ? <span className="font-medium">{rupees(Number(s.amountDue))}</span> : '—' },
      { key: 's', header: t('common.status'), cell: (s) => <StatusBadge status={s.status} /> },
      ...(onCancel ? [{ key: 'x', header: '', cell: (s: SaleRow) => s.status === 'OPEN' ? <div className="flex gap-1">
        {Number(s.balanceBags) > 0 && onTransfer && <Button size="sm" variant="ghost" onClick={() => onTransfer(s)}>Transfer</Button>}
        {s.dispatchedBags === 0 && s.chittiBags === 0 && <Button size="sm" variant="ghost" onClick={() => onCancel(s)}>{t('common.cancel')}</Button>}
      </div> : null }] : []),
    ]} />
  )
}

function NewSale({ lotId, sampleId, onClose }: { lotId: string | null; sampleId: string | null; onClose: () => void }) {
  const { t } = useTranslation()
  const preset = useGet<LotDetail>(lotId ? `/api/lots/${lotId}` : null)
  const [lot, setLot] = useState<LotRow | null>(null)
  const [buyer, setBuyer] = useState<PartyRow | null>(null)
  const [f, setF] = useState({ bags: '', rate: '', unit: 'PACKET', dueDays: '20', farmerDueDays: '7', gradingId: '' as number | '', date: today(), remark: '', override: false })
  const chosen = lot ?? preset.data ?? null
  const save = useAction(() => api.post<SaleRow>('/api/sales', {
    lotId: chosen!.id, buyerId: buyer!.id, bags: Number(f.bags), rate: toPaise(f.rate), rateUnit: f.unit, dueDays: Number(f.dueDays),
    farmerDueDays: Number(f.farmerDueDays), gradingId: f.gradingId || null, date: f.date, remark: f.remark || null,
    sampleSlipId: sampleId ? Number(sampleId) : null, overrideDrLimit: f.override,
  }), (s) => `Sauda #${s.saudaNo} confirmed: ${s.bags} bags to ${s.buyerName}`)
  const estKg = chosen && f.bags ? (chosen.weightBalanceG / Math.max(chosen.balance, 1)) * Number(f.bags) : 0
  const value = f.unit === 'KG' ? Math.round((estKg * toPaise(f.rate)) / 1000) : toPaise(f.rate) * Number(f.bags || 0)
  const overLimit = save.error?.message?.includes('Dr limit')
  return (
    <Modal open onClose={onClose} wide title="New sauda" footer={<Button disabled={!chosen || !buyer || !f.bags || !f.rate} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Confirm sauda</Button>}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={`${t('common.lot')} (farmer-owned, in store)`} className="sm:col-span-3"><LotPicker value={chosen} onChange={setLot} /></Field>
        {chosen && <div className="text-sm text-stone-600 sm:col-span-3">{chosen.farmerName} · {chosen.variety} · <b>{n(chosen.balance)}</b> bags · {kg(chosen.weightBalanceG)}{chosen.askRate ? ` · asking ${rupees(chosen.askRate)}/bag` : ''}{sampleId && ' · from sample slip'}</div>}
        <Field label="Buyer (trader)" className="sm:col-span-3"><PartyPicker role="MERCHANT" value={buyer} onChange={setBuyer} /></Field>
        <Field label={t('common.bagsCap')} hint={chosen && Number(f.bags) < Number(chosen.balance) && f.bags ? 'Partial: a child lot is split off for the buyer' : undefined}>
          <Input type="number" min={1} max={chosen?.balance} value={f.bags} onChange={(e) => setF({ ...f, bags: e.target.value })} />
        </Field>
        <Field label="Rate per"><Select value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })}><option value="PACKET">Bag (packet)</option><option value="KG">Kg (on chitti weight)</option></Select></Field>
        <Field label={`Rate (₹ / ${f.unit === 'KG' ? 'kg' : 'bag'})`}><Input type="number" step="0.01" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} /></Field>
        <Field label="Grading"><GradingSelect value={f.gradingId} onChange={(v) => setF({ ...f, gradingId: v })} /></Field>
        <Field label={t('common.date')}><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Trader credit days" hint={`Due ${date(addDays(f.date, Number(f.dueDays || 0)))}`}><Input type="number" value={f.dueDays} onChange={(e) => setF({ ...f, dueDays: e.target.value })} /></Field>
        <Field label="Farmer due days"><Input type="number" value={f.farmerDueDays} onChange={(e) => setF({ ...f, farmerDueDays: e.target.value })} /></Field>
        <Field label={t('common.note')} className="sm:col-span-2"><Textarea value={f.remark} onChange={(e) => setF({ ...f, remark: e.target.value })} /></Field>
        <div className="rounded-lg bg-brand-50 p-3 text-sm sm:col-span-3">Estimated value <b className="num text-lg">{rupees(value)}</b>{f.unit === 'KG' && ` on ~${Math.round(estKg / 1000)} kg`} — booked per chitti after weighing.</div>
        {overLimit && <label className="flex items-center gap-2 text-sm text-red-800 sm:col-span-3"><input type="checkbox" checked={f.override} onChange={(e) => setF({ ...f, override: e.target.checked })} /> Allow beyond the trader's Dr limit</label>}
      </div>
    </Modal>
  )
}

function TransferSale({ sale, onClose }: { sale: SaleRow; onClose: () => void }) {
  const [buyer, setBuyer] = useState<PartyRow | null>(null)
  const [f, setF] = useState({ bags: String(sale.balanceBags), rate: String(sale.rate / 100), date: today() })
  const go = useAction(() => api.post(`/api/sales/${sale.id}/transfer`, { buyerId: buyer!.id, bags: Number(f.bags), rate: toPaise(f.rate), date: f.date }), 'Sauda transferred')
  return (
    <Modal open onClose={onClose} title={`Transfer sauda #${sale.saudaNo}`} footer={<Button disabled={!buyer || !f.bags} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Transfer</Button>}>
      <p className="mb-3 text-sm">{sale.buyerName} has {sale.balanceBags} bags not yet lifted. They pass to the new trader as a new sauda.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="New trader" className="sm:col-span-3"><PartyPicker role="MERCHANT" value={buyer} onChange={setBuyer} /></Field>
        <Field label="Bags"><Input type="number" max={sale.balanceBags} value={f.bags} onChange={(e) => setF({ ...f, bags: e.target.value })} /></Field>
        <Field label={`Rate (₹/${sale.rateUnit === 'KG' ? 'kg' : 'bag'})`}><Input type="number" step="0.01" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} /></Field>
        <Field label="Date"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

function CancelSale({ sale, onClose }: { sale: SaleRow; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const go = useAction(() => api.post(`/api/sales/${sale.id}/cancel`, { reason }), `Sauda #${sale.saudaNo} cancelled`)
  return (
    <Modal open onClose={onClose} title={`Cancel sauda #${sale.saudaNo}?`} footer={<Button variant="danger" loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Cancel sauda</Button>}>
      <p className="mb-3 text-sm">The {sale.bags} bags return to {sale.sellerName}. Only possible before any bags are lifted or billed.</p>
      <Field label="Reason"><Input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
    </Modal>
  )
}
