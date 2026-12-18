import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { FileText, Printer, ShieldAlert } from 'lucide-react'
import { api, qs } from '../../lib/api'
import { useAction, useGet } from '../../lib/hooks'
import type { GatePassRow, LotDetail, LotRow, Page } from '../../lib/types'
import { date, kg, location, n, rupees, today, toPaise, truthy } from '../../lib/format'
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Modal, PageHeader, Pager, Select, Table, Tabs } from '../../components/ui'
import { LotPicker } from '../../components/pickers'
import type { UnloadingRow } from './UnloadingSlips'
import { ChittiForm } from './Chittis'

/** Nikasi (ColdXP Nikasi Udhar / Nagad, F9): bags leave with the rent bill or a cash memo. */
export default function GatePasses() {
  const { t } = useTranslation()
  const [sp, setSp] = useSearchParams()
  const [page, setPage] = useState(0)
  const [tab, setTab] = useState<'all' | 'chitti'>('all')
  const [chittiFor, setChittiFor] = useState<GatePassRow | null>(null)
  const list = useGet<Page<GatePassRow>>(`/api/gate-passes${qs({ page, size: 50, needsChitti: tab === 'chitti' || undefined })}`)
  return (
    <>
      <PageHeader title={t('nav.gatePasses')} subtitle="Blocked while the lot has an open peshgi or pledge. Rent for the bags leaving is billed here, once."
        actions={<Button onClick={() => setSp({ new: '1' })}>+ Nikasi</Button>} />
      <Tabs value={tab} onChange={(v) => { setTab(v); setPage(0) }} items={[{ value: 'all', label: t('common.all') }, { value: 'chitti', label: 'Waiting for chitti' }]} />
      <Card pad={false}>
        {list.isLoading ? <Loading /> : list.error ? <div className="p-4"><ErrorBox error={list.error} /></div> : <>
          <GatePassTable rows={list.data!.content} onChitti={setChittiFor} />
          <Pager page={page} size={50} total={list.data!.total} onPage={setPage} />
        </>}
      </Card>
      {sp.get('new') === '1' && <NewGatePass lotId={sp.get('lot')} slipId={sp.get('slip')} bags={sp.get('bags')} onClose={() => setSp({})} />}
      {chittiFor && <ChittiForm gp={chittiFor} onClose={() => setChittiFor(null)} />}
    </>
  )
}

export function GatePassTable({ rows, onChitti }: { rows: GatePassRow[]; onChitti?: (g: GatePassRow) => void }) {
  const { t, i18n } = useTranslation()
  return (
    <Table rows={rows} rowKey={(g) => g.id} columns={[
      { key: 'n', header: '#', cell: (g) => <span className="font-medium">{g.gpNo}</span> },
      { key: 'd', header: t('common.date'), cell: (g) => <span className="whitespace-nowrap">{date(g.gpDate, i18n.language)}</span> },
      { key: 'l', header: t('common.lot'), cell: (g) => <span>{g.lotNo}<div className="text-xs text-stone-500">{g.variety} · {location(g)}</div></span> },
      { key: 'f', header: t('common.farmer'), cell: (g) => g.farmerName },
      { key: 'li', header: 'Lifted by', cell: (g) => g.lifterName },
      { key: 'b', header: t('common.bagsCap'), align: 'right', cell: (g) => <span>{n(g.bags)}<div className="text-xs text-stone-500">{kg(g.weightG)}</div></span> },
      { key: 'r', header: 'Rent', align: 'right', cell: (g) => g.rentBillNo ? <span>{rupees(g.rentAmount)}<div className="text-xs text-stone-500">{g.billType === 'NAGAD' ? 'cash memo' : 'bill'} #{g.rentBillNo}</div></span> : <span className="text-xs text-stone-400">billed earlier</span> },
      { key: 'v', header: 'Vehicle', cell: (g) => <span className="text-xs">{g.vehicle ?? '—'}<div className="text-stone-500">{g.transport}</div></span> },
      { key: 'x', header: '', cell: (g) => <div className="flex items-center gap-1">
        {truthy(g.lienOverridden) && <Badge tone="REJECTED"><ShieldAlert className="size-3" /> lien override</Badge>}
        {g.chittiNo ? <a href={`/print/chitti/${g.chittiId}`} target="_blank" rel="noreferrer"><Badge tone="POSTED">chitti {g.chittiNo}</Badge></a>
          : g.saleId && onChitti ? <Button size="sm" variant="secondary" onClick={() => onChitti(g)}><FileText className="size-3.5" /> Chitti</Button> : null}
        <a href={`/print/gate-pass/${g.id}`} target="_blank" rel="noreferrer" className="rounded p-1.5 text-stone-600 hover:bg-stone-100" aria-label="Print"><Printer className="size-4" /></a>
      </div> },
    ]} />
  )
}

function NewGatePass({ lotId, slipId, bags, onClose }: { lotId: string | null; slipId: string | null; bags: string | null; onClose: () => void }) {
  const { t } = useTranslation()
  const preset = useGet<LotDetail>(lotId ? `/api/lots/${lotId}` : null)
  const [lot, setLot] = useState<LotRow | null>(null)
  const chosen = lot ?? preset.data ?? null
  const slips = useGet<UnloadingRow[]>(chosen ? '/api/unloading-slips?status=PENDING' : null)
  const lotSlips = slips.data?.filter((s) => s.lotId === chosen?.id) ?? []
  const [f, setF] = useState({ bags: bags ?? '', weightKg: '', date: today(), vehicle: '', transport: '', biltiNo: '', driverPhone: '', billType: 'UDHAR',
    discount: '', slipId: slipId ?? '', deliveredTo: '', unloadedBy: '', remark: '', overrideLien: false })
  const save = useAction(() => api.post<GatePassRow>('/api/gate-passes', {
    lotId: chosen!.id, bags: Number(f.bags), weightG: f.weightKg ? Math.round(Number(f.weightKg) * 1000) : null, date: f.date,
    vehicle: f.vehicle || null, transport: f.transport || null, biltiNo: f.biltiNo || null, driverPhone: f.driverPhone || null, overrideLien: f.overrideLien,
    billType: f.billType, rentDiscount: f.discount ? toPaise(f.discount) : null, unloadingSlipId: f.slipId ? Number(f.slipId) : null,
    deliveredTo: f.deliveredTo || null, unloadedBy: f.unloadedBy || null, remark: f.remark || null,
  }), (g) => `Gate pass #${g.gpNo}: ${g.bags} bags${g.rentAmount ? `, rent ${rupees(g.rentAmount)}` : ''}`)
  return (
    <Modal open onClose={onClose} wide title="Nikasi (gate pass)" footer={<Button disabled={!chosen || !f.bags} loading={save.isPending}
      onClick={() => save.mutate(undefined, { onSuccess: (g) => { window.open(`/print/gate-pass/${g.id}`, '_blank'); onClose() } })}>Issue & print</Button>}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t('common.lot')} className="sm:col-span-3"><LotPicker value={chosen} onChange={setLot} /></Field>
        {chosen && <div className="text-sm sm:col-span-3">
          Owner <b>{chosen.ownerName}</b> · farmer {chosen.farmerName} · <b>{n(chosen.balance)}</b> bags · {location(chosen)}
          {truthy(chosen.lien) && <span className="ml-2"><Badge tone="OPEN">peshgi lien</Badge></span>}
          {chosen.parentLotId && <span className="ml-2 text-xs text-stone-500">(sold bags: rent is on the farmer's lot)</span>}
        </div>}
        <Field label={t('common.bagsCap')}><Input type="number" min={1} max={chosen?.balance} value={f.bags} onChange={(e) => setF({ ...f, bags: e.target.value })} /></Field>
        <Field label="Weight (kg)" hint="Blank = proportional"><Input type="number" value={f.weightKg} onChange={(e) => setF({ ...f, weightKg: e.target.value })} /></Field>
        <Field label={t('common.date')}><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Rent"><Select value={f.billType} onChange={(e) => setF({ ...f, billType: e.target.value })}><option value="UDHAR">Udhar: rent bill to farmer's account</option><option value="NAGAD">Nagad: cash memo, paid now</option></Select></Field>
        <Field label="Rent discount (₹)"><Input type="number" value={f.discount} onChange={(e) => setF({ ...f, discount: e.target.value })} /></Field>
        <Field label="Unloading slip"><Select value={f.slipId} onChange={(e) => setF({ ...f, slipId: e.target.value })}>
          <option value="">— none —</option>{lotSlips.map((s) => <option key={s.id} value={s.id}>#{s.slipNo} · {s.bags} bags · {s.unloadType}</option>)}
        </Select></Field>
        <Field label="Vehicle no."><Input value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value.toUpperCase() })} placeholder="UP75 AB 1234" /></Field>
        <Field label="Transport"><Input value={f.transport} onChange={(e) => setF({ ...f, transport: e.target.value })} /></Field>
        <Field label="Bilti no."><Input value={f.biltiNo} onChange={(e) => setF({ ...f, biltiNo: e.target.value })} /></Field>
        <Field label="Driver phone"><Input value={f.driverPhone} onChange={(e) => setF({ ...f, driverPhone: e.target.value })} /></Field>
        <Field label="Delivered to"><Input value={f.deliveredTo} onChange={(e) => setF({ ...f, deliveredTo: e.target.value })} /></Field>
        <Field label="Unloaded by"><Input value={f.unloadedBy} onChange={(e) => setF({ ...f, unloadedBy: e.target.value })} /></Field>
        <Field label={t('common.note')} className="sm:col-span-3"><Input value={f.remark} onChange={(e) => setF({ ...f, remark: e.target.value })} /></Field>
        {chosen && truthy(chosen.lien) && <label className="flex items-center gap-2 text-sm text-red-800 sm:col-span-3"><input type="checkbox" checked={f.overrideLien} onChange={(e) => setF({ ...f, overrideLien: e.target.checked })} /> Release despite the open peshgi (recorded in the audit log)</label>}
        {chosen && <p className="text-xs text-stone-500 sm:col-span-3">After the nikasi of a sauda lot, make the <Link className="underline" to="/chittis">chitti</Link> with the weighbridge figures.</p>}
      </div>
    </Modal>
  )
}
