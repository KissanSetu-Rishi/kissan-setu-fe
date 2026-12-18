import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../../lib/api'
import { useAction, useCatalog, useGet, useStore } from '../../lib/hooks'
import type { LotRow, RentBillRow } from '../../lib/types'
import { date, n, rupees, today, toPaise } from '../../lib/format'
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Modal, PageHeader, Select, Stat, Table, Tabs } from '../../components/ui'
import { LotPicker } from '../../components/pickers'

/**
 * Kiraya: rent is billed per bag as it leaves (nikasi), in bulk (Generate rent bill) or at hisaab.
 * Kiraya wapsi refunds rent to the farmer's account or in cash.
 */
export default function Rent() {
  const { t } = useTranslation()
  const store = useStore()
  const cat = useCatalog()
  const bills = useGet<RentBillRow[]>('/api/rent/bills')
  const [kind, setKind] = useState<'' | 'BILL' | 'REFUND'>('')
  const [running, setRunning] = useState(false)
  const [refund, setRefund] = useState(false)
  const c = cat.data?.commodities[0]
  const rows = (bills.data ?? []).filter((b) => !kind || b.kind === kind)
  const billed = (bills.data ?? []).filter((b) => b.kind === 'BILL').reduce((s, b) => s + b.amount, 0)
  const refunds = (bills.data ?? []).filter((b) => b.kind === 'REFUND').reduce((s, b) => s + b.amount, 0)
  return (
    <>
      <PageHeader title={t('nav.rent')} subtitle="Billed to the depositor for the bags leaving at each nikasi, at hisaab for bags still in store, or all at once."
        actions={<><Button variant="secondary" onClick={() => setRefund(true)}>Kiraya wapsi</Button><Button onClick={() => setRunning(true)}>Generate rent bills</Button></>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Rent basis" value={c ? { QTY: 'Per packet', WEIGHT: 'Per quintal', FLAT: 'Flat per lot', CBM: 'Per CBM' }[c.rentBasis] : '—'}
          hint={c ? `Mandi ${rupees(c.mandiRate1)} / ${rupees(c.mandiRate2)} / ${rupees(c.mandiRate3)} · Field ${rupees(c.fieldRate1)}` : undefined} />
        <Stat label="Zero / half rent" value={c ? `${c.zeroRentDays} / ${c.halfRentDays} days` : '—'} hint={c ? `grace ${c.graceDays} days · GST ${(c.gstRateBp / 100).toFixed(1)}%` : undefined} />
        <Stat label="Rent billed" value={rupees(billed)} tone="good" hint={`${n((bills.data ?? []).filter((b) => b.kind === 'BILL').length)} bills · refunds ${rupees(refunds)}`} />
        <Stat label="Season" value={store.data?.season.label ?? '—'} />
      </div>
      <Tabs value={kind} onChange={setKind} items={[{ value: '', label: t('common.all') }, { value: 'BILL', label: 'Bills & cash memos' }, { value: 'REFUND', label: 'Kiraya wapsi' }]} />
      <Card pad={false}>
        {bills.isLoading ? <Loading /> : bills.error ? <div className="p-4"><ErrorBox error={bills.error} /></div> : (
          <Table dense rows={rows} rowKey={(b) => b.id} columns={[
            { key: 'n', header: 'Bill', cell: (b) => b.billNo },
            { key: 'd', header: 'Date', cell: (b) => date(b.billDate) },
            { key: 'm', header: '', cell: (b) => <Badge tone={b.kind === 'REFUND' ? 'POSTED' : b.mode === 'NAGAD' ? 'CONFIRMED' : undefined}>{b.kind === 'REFUND' ? 'wapsi' : b.mode === 'NAGAD' ? 'cash memo' : b.mode === 'RUN' ? 'bulk / hisaab' : 'nikasi'}</Badge> },
            { key: 'l', header: 'Lot', cell: (b) => <span>{b.lotNo}{b.gpNo && <div className="text-xs text-stone-500">GP {b.gpNo}</div>}</span> },
            { key: 'p', header: 'Farmer', cell: (b) => <span>{b.partyName}<div className="text-xs text-stone-500">{b.village}</div></span> },
            { key: 'b', header: 'Bags', align: 'right', cell: (b) => b.kind === 'REFUND' ? '—' : <span>{n(b.bags)}<div className="text-xs text-stone-500">{b.days} days</div></span> },
            { key: 'r', header: 'Rate', align: 'right', cell: (b) => b.kind === 'REFUND' ? '—' : <span>{rupees(b.rate)}{b.rentFactor !== 'FULL' && <div className="text-xs text-amber-700">{b.rentFactor.toLowerCase()} rent</div>}</span> },
            { key: 'g', header: 'Gross', align: 'right', cell: (b) => rupees(b.gross) },
            { key: 'x', header: 'Disc. / GST', align: 'right', cell: (b) => <span className="text-xs">{b.discount ? `−${rupees(b.discount)}` : ''}{(b.cgst ?? 0) + (b.sgst ?? 0) + (b.igst ?? 0) ? ` +${rupees((b.cgst ?? 0) + (b.sgst ?? 0) + (b.igst ?? 0))}` : ''}</span> },
            { key: 'a', header: 'Amount', align: 'right', cell: (b) => <b className={b.kind === 'REFUND' ? 'text-brand-800' : ''}>{b.kind === 'REFUND' ? '−' : ''}{rupees(b.amount)}</b> },
          ]} />
        )}
      </Card>
      {running && <RunRent onClose={() => setRunning(false)} />}
      {refund && <Refund onClose={() => setRefund(false)} />}
    </>
  )
}

function RunRent({ onClose }: { onClose: () => void }) {
  const [d, setD] = useState(today())
  const go = useAction(() => api.post<{ bills: number; total: number }>('/api/rent/run', { date: d }), (r) => `${r.bills} rent bills posted: ${rupees(r.total)}`)
  return (
    <Modal open onClose={onClose} title="Generate rent bills" footer={<Button loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Post rent bills</Button>}>
      <p className="mb-3 text-sm">Bills every bag of this season's lots that has not been billed yet, as if it left on the bill date (Dr farmer, Cr Rent A/c). Later nikasi of those bags carry no rent.</p>
      <Field label="Bill date"><Input type="date" value={d} onChange={(e) => setD(e.target.value)} /></Field>
    </Modal>
  )
}

function Refund({ onClose }: { onClose: () => void }) {
  const [lot, setLot] = useState<LotRow | null>(null)
  const [f, setF] = useState({ amount: '', date: today(), mode: 'UDHAR', remark: '' })
  const go = useAction(() => api.post('/api/rent/refund', { lotId: lot!.id, amount: toPaise(f.amount), date: f.date, mode: f.mode, remark: f.remark || null }), 'Kiraya wapsi posted')
  return (
    <Modal open onClose={onClose} title="Kiraya wapsi (rent refund)" footer={<Button disabled={!lot || !f.amount} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Post refund</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Lot" className="sm:col-span-2"><LotPicker value={lot} onChange={setLot} /></Field>
        <Field label="Amount (₹)"><Input type="number" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        <Field label="Date"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Refund to"><Select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}><option value="UDHAR">Farmer's account</option><option value="NAGAD">Cash in hand</option></Select></Field>
        <Field label="Reason"><Input value={f.remark} onChange={(e) => setF({ ...f, remark: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}
