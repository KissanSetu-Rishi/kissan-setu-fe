import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Plus, Trash2 } from 'lucide-react'
import { api } from '../../lib/api'
import { useAction, useCatalog } from '../../lib/hooks'
import type { LotRow, PartyRow } from '../../lib/types'
import { date, n, rupees, today, toPaise } from '../../lib/format'
import { Badge, Button, Field, Input, Modal, Select } from '../../components/ui'
import { LocationSelect, LotPicker, PartyPicker } from '../../components/pickers'
import { Register } from '../../components/Register'

interface KataiRow { id: number; kataiNo: number; kataiDate: string; lotId: number; lotNo: string; ownerName: string; bagsBefore: number; bagsAfter: number; khaliBags: number; charge: number; remark: string | null; lines: { grading: string; bags: number }[] }

/** Katai: re-sorting a lot into grades; the graded count becomes the lot's balance. */
export function Katai() {
  const { t } = useTranslation()
  return (
    <Register<KataiRow> title={t('nav.katai')} subtitle="Re-sort a lot into grades. Katai is charged per bag sorted; labour goes to the contractor."
      url="/api/katai" newLabel="Katai" search={(r) => `${r.lotNo} ${r.ownerName}`}
      columns={[
        { key: 'n', header: '#', cell: (r) => r.kataiNo },
        { key: 'd', header: t('common.date'), cell: (r) => date(r.kataiDate) },
        { key: 'l', header: t('common.lot'), cell: (r) => <Link className="text-brand-800" to={`/lots/${r.lotId}`}>{r.lotNo}</Link> },
        { key: 'o', header: 'Owner', cell: (r) => r.ownerName },
        { key: 'b', header: 'Bags', align: 'right', cell: (r) => <span>{n(r.bagsBefore)} → <b>{n(r.bagsAfter)}</b>{r.khaliBags > 0 && <div className="text-xs text-stone-500">{r.khaliBags} khali</div>}</span> },
        { key: 'g', header: 'Grades', cell: (r) => <div className="flex flex-wrap gap-1">{r.lines.map((l) => <Badge key={l.grading}>{l.grading} {l.bags}</Badge>)}</div> },
        { key: 'c', header: 'Charge', align: 'right', cell: (r) => rupees(r.charge) },
      ]}
      form={(close) => <KataiForm onClose={close} />} />
  )
}

function KataiForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const cat = useCatalog()
  const [lot, setLot] = useState<LotRow | null>(null)
  const [d, setD] = useState(today())
  const [lines, setLines] = useState([{ gradingId: '', bags: '' }, { gradingId: '', bags: '' }])
  const [khali, setKhali] = useState('')
  const [rate, setRate] = useState('')
  const total = lines.reduce((s, l) => s + Number(l.bags || 0), 0)
  const save = useAction(() => api.post('/api/katai', { lotId: lot!.id, date: d, khaliBags: khali ? Number(khali) : 0, chargeRate: rate ? toPaise(rate) : null,
    lines: lines.filter((l) => l.gradingId && l.bags).map((l) => ({ gradingId: Number(l.gradingId), bags: Number(l.bags) })) }), 'Katai saved')
  return (
    <Modal open onClose={onClose} wide title="Katai (re-sorting)" footer={<Button disabled={!lot || total <= 0} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>{t('common.save')}</Button>}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t('common.lot')} className="sm:col-span-3"><LotPicker value={lot} onChange={setLot} /></Field>
        <Field label={t('common.date')}><Input type="date" value={d} onChange={(e) => setD(e.target.value)} /></Field>
        <Field label="Khali (empty) bags"><Input type="number" value={khali} onChange={(e) => setKhali(e.target.value)} /></Field>
        <Field label="Katai ₹/bag" hint="Blank = charge head rate"><Input type="number" value={rate} onChange={(e) => setRate(e.target.value)} /></Field>
      </div>
      <div className="mt-4 space-y-2">
        <div className="text-xs font-medium text-stone-600">Grade breakup</div>
        {lines.map((l, i) => (
          <div key={i} className="grid grid-cols-12 gap-2">
            <Select className="col-span-6" value={l.gradingId} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, gradingId: e.target.value } : x)))}>
              <option value="">— grade —</option>{cat.data?.gradings.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </Select>
            <Input className="col-span-4" type="number" placeholder="bags" value={l.bags} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, bags: e.target.value } : x)))} />
            <Button className="col-span-2" variant="ghost" aria-label="Remove" onClick={() => setLines(lines.filter((_, j) => j !== i))} disabled={lines.length <= 1}><Trash2 className="size-4" /></Button>
          </div>
        ))}
        <Button size="sm" variant="secondary" onClick={() => setLines([...lines, { gradingId: '', bags: '' }])}><Plus className="size-4" /> Grade</Button>
        {lot && <p className="text-sm">{n(lot.balance)} bags in → <b>{n(total)}</b> graded{total !== lot.balance && ` (${total - lot.balance > 0 ? '+' : ''}${total - lot.balance} adjustment)`}</p>}
      </div>
    </Modal>
  )
}

interface ShiftRow { id: number; shiftNo: number; shiftDate: string; kind: string; lotId: number; lotNo: string; movedLotNo: string | null; ownerName: string; bags: number; charge: number; fromLocation: string | null; toLocation: string | null }

/** Shifting (to another rack or chamber) and reloading (re-stacking in place). */
export function Shifts() {
  const { t } = useTranslation()
  return (
    <Register<ShiftRow> title={t('nav.shifting')} subtitle="Moving part of a lot splits it into a new lot at the new rack, same owner. Both charge reloading per bag."
      url="/api/shifts" newLabel="Shift / reload" search={(r) => `${r.lotNo} ${r.ownerName}`}
      columns={[
        { key: 'n', header: '#', cell: (r) => r.shiftNo },
        { key: 'd', header: t('common.date'), cell: (r) => date(r.shiftDate) },
        { key: 'k', header: t('common.type'), cell: (r) => <Badge>{r.kind}</Badge> },
        { key: 'l', header: t('common.lot'), cell: (r) => <span><Link className="text-brand-800" to={`/lots/${r.lotId}`}>{r.lotNo}</Link>{r.movedLotNo && r.movedLotNo !== r.lotNo && <span className="text-xs text-stone-500"> → {r.movedLotNo}</span>}</span> },
        { key: 'o', header: 'Owner', cell: (r) => r.ownerName },
        { key: 'f', header: 'From → to', cell: (r) => <span className="text-xs">{r.fromLocation ?? '—'} → {r.toLocation ?? '—'}</span> },
        { key: 'b', header: t('common.bagsCap'), align: 'right', cell: (r) => n(r.bags) },
        { key: 'c', header: 'Charge', align: 'right', cell: (r) => rupees(r.charge) },
      ]}
      form={(close) => <ShiftForm onClose={close} />} />
  )
}

function ShiftForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const [lot, setLot] = useState<LotRow | null>(null)
  const [f, setF] = useState({ kind: 'SHIFT', bags: '', to: '' as number | '', date: today(), rate: '', remark: '' })
  const save = useAction(() => api.post('/api/shifts', { kind: f.kind, lotId: lot!.id, bags: Number(f.bags), toLocationId: f.to || null, date: f.date,
    chargeRate: f.rate ? toPaise(f.rate) : null, remark: f.remark || null }), 'Saved')
  return (
    <Modal open onClose={onClose} title="Shifting / reloading" footer={<Button disabled={!lot || !f.bags || (f.kind === 'SHIFT' && !f.to)} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>{t('common.save')}</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('common.lot')} className="sm:col-span-2"><LotPicker value={lot} onChange={(l) => { setLot(l); if (l) setF((x) => ({ ...x, bags: String(l.balance) })) }} /></Field>
        <Field label={t('common.type')}><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="SHIFT">Shift to another rack</option><option value="RELOAD">Reload (re-stack in place)</option></Select></Field>
        <Field label={t('common.bagsCap')}><Input type="number" max={lot?.balance} value={f.bags} onChange={(e) => setF({ ...f, bags: e.target.value })} /></Field>
        {f.kind === 'SHIFT' && <Field label="To rack" className="sm:col-span-2"><LocationSelect value={f.to} onChange={(v) => setF({ ...f, to: v })} /></Field>}
        <Field label={t('common.date')}><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Reloading ₹/bag" hint="Blank = charge head rate"><Input type="number" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

interface TransferRow { id: number; transferNo: number; transferDate: string; lotId: number; lotNo: string; newLotId: number; newLotNo: string; fromParty: string; toParty: string; bags: number; rentFrom: string; remark: string | null }

/** Stock transfer between farmers; the receiver pays rent from the chosen date. */
export function StockTransfers() {
  const { t } = useTranslation()
  return (
    <Register<TransferRow> title={t('nav.transfers')} subtitle="Bags handed from one farmer to another inside the store. Not allowed while the lot is under peshgi."
      url="/api/stock-transfers" newLabel="Transfer" search={(r) => `${r.lotNo} ${r.fromParty} ${r.toParty}`}
      columns={[
        { key: 'n', header: '#', cell: (r) => r.transferNo },
        { key: 'd', header: t('common.date'), cell: (r) => date(r.transferDate) },
        { key: 'l', header: 'From lot', cell: (r) => <Link className="text-brand-800" to={`/lots/${r.lotId}`}>{r.lotNo}</Link> },
        { key: 'f', header: 'From', cell: (r) => r.fromParty },
        { key: 'to', header: 'To', cell: (r) => r.toParty },
        { key: 'nl', header: 'New lot', cell: (r) => <Link className="text-brand-800" to={`/lots/${r.newLotId}`}>{r.newLotNo}</Link> },
        { key: 'b', header: t('common.bagsCap'), align: 'right', cell: (r) => n(r.bags) },
        { key: 'r', header: 'Rent from', cell: (r) => date(r.rentFrom) },
      ]}
      form={(close) => <TransferForm onClose={close} />} />
  )
}

function TransferForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const [lot, setLot] = useState<LotRow | null>(null)
  const [to, setTo] = useState<PartyRow | null>(null)
  const [f, setF] = useState({ bags: '', date: today(), rentFrom: today(), remark: '' })
  const save = useAction(() => api.post('/api/stock-transfers', { lotId: lot!.id, toPartyId: to!.id, bags: Number(f.bags), date: f.date, rentFrom: f.rentFrom, remark: f.remark || null }), 'Stock transferred')
  return (
    <Modal open onClose={onClose} title="Stock transfer" footer={<Button disabled={!lot || !to || !f.bags} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>{t('common.save')}</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="From lot" className="sm:col-span-2"><LotPicker value={lot} onChange={setLot} /></Field>
        <Field label="To farmer" className="sm:col-span-2"><PartyPicker role="FARMER" value={to} onChange={setTo} /></Field>
        <Field label={t('common.bagsCap')}><Input type="number" max={lot?.balance} value={f.bags} onChange={(e) => setF({ ...f, bags: e.target.value })} /></Field>
        <Field label={t('common.date')}><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Rent from"><Input type="date" value={f.rentFrom} onChange={(e) => setF({ ...f, rentFrom: e.target.value })} /></Field>
        <Field label={t('common.note')}><Input value={f.remark} onChange={(e) => setF({ ...f, remark: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

interface SampleRow { id: number; slipNo: number; slipDate: string; lotId: number; lotNo: string; variety: string | null; farmerName: string; traderName: string; bags: number; quotedRate: number | null; charge: number; remark: string | null; saudaNo: number | null }

/** Sample slips: samples shown to traders before a sauda. */
export function SampleSlips() {
  const { t } = useTranslation()
  return (
    <Register<SampleRow> title={t('nav.samples')} subtitle="Samples shown to traders. A sauda can name the sample slip it came from."
      url="/api/sample-slips" newLabel="Sample slip" search={(r) => `${r.lotNo} ${r.farmerName} ${r.traderName}`}
      columns={[
        { key: 'n', header: '#', cell: (r) => r.slipNo },
        { key: 'd', header: t('common.date'), cell: (r) => date(r.slipDate) },
        { key: 'l', header: t('common.lot'), cell: (r) => <span><Link className="text-brand-800" to={`/lots/${r.lotId}`}>{r.lotNo}</Link><div className="text-xs text-stone-500">{r.variety} · {r.farmerName}</div></span> },
        { key: 't', header: 'Trader', cell: (r) => r.traderName },
        { key: 'b', header: t('common.bagsCap'), align: 'right', cell: (r) => n(r.bags) },
        { key: 'q', header: 'Quoted', align: 'right', cell: (r) => r.quotedRate ? rupees(r.quotedRate) : '—' },
        { key: 'c', header: 'Charge', align: 'right', cell: (r) => rupees(r.charge) },
        { key: 's', header: 'Sauda', cell: (r) => r.saudaNo ? `#${r.saudaNo}` : <Link to={`/sales?new=1&lot=${r.lotId}&sample=${r.id}`}><Button size="sm" variant="secondary">Sauda</Button></Link> },
      ]}
      form={(close) => <SampleForm onClose={close} />} />
  )
}

function SampleForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const [lot, setLot] = useState<LotRow | null>(null)
  const [trader, setTrader] = useState<PartyRow | null>(null)
  const [f, setF] = useState({ bags: '1', rate: '', charge: '', date: today(), remark: '' })
  const save = useAction(() => api.post('/api/sample-slips', { lotId: lot!.id, traderId: trader!.id, bags: Number(f.bags), quotedRate: f.rate ? toPaise(f.rate) : null,
    charge: f.charge === '' ? null : toPaise(f.charge), remark: f.remark || null, date: f.date }), 'Sample slip saved')
  return (
    <Modal open onClose={onClose} title="Sample slip" footer={<Button disabled={!lot || !trader} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>{t('common.save')}</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('common.lot')} className="sm:col-span-2"><LotPicker value={lot} onChange={setLot} /></Field>
        <Field label="Trader" className="sm:col-span-2"><PartyPicker role="MERCHANT" value={trader} onChange={setTrader} /></Field>
        <Field label={t('common.bagsCap')}><Input type="number" value={f.bags} onChange={(e) => setF({ ...f, bags: e.target.value })} /></Field>
        <Field label="Quoted rate (₹/bag)"><Input type="number" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} /></Field>
        <Field label="Sample charge (₹)" hint="Blank = charge head rate"><Input type="number" value={f.charge} onChange={(e) => setF({ ...f, charge: e.target.value })} /></Field>
        <Field label={t('common.date')}><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}
