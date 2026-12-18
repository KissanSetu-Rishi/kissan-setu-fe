import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Printer } from 'lucide-react'
import { api } from '../../lib/api'
import { useAction, useGet } from '../../lib/hooks'
import type { LotDetail, LotRow, PartyRow } from '../../lib/types'
import { date, n, today } from '../../lib/format'
import { Badge, Button, Field, Input, Modal, Select, StatusBadge } from '../../components/ui'
import { LotPicker, PartyPicker } from '../../components/pickers'
import { Register } from '../../components/Register'

export interface UnloadingRow { id: number; slipNo: number; slipDate: string; lotId: number; lotNo: string; marka: string | null; farmerName: string; deliveredTo: string | null; deliveredToId: number | null; bags: number; unloadType: string; vehicle: string | null; remark: string | null; status: string; gatePassId: number | null; gpNo: number | null; saudaNo: number | null; room: string | null; floor: number | null; rack: string | null; lotBalance: number }

/** Unloading slips: the instruction to the floor to pull bags (seedhi, katai or dump). Nikasi closes them. */
export default function UnloadingSlips() {
  const { t } = useTranslation()
  const cancel = useAction((id: number) => api.post(`/api/unloading-slips/${id}/cancel`), 'Slip cancelled')
  const [sp, setSp] = useSearchParams()
  return (
    <Register<UnloadingRow> title={t('nav.unloading')} subtitle="Pull instructions for the chamber crew. The nikasi made against a slip closes it."
      url="/api/unloading-slips" newLabel="Unloading slip"
      statuses={[{ value: 'PENDING', label: t('status.PENDING') }, { value: 'DONE', label: t('status.DONE') }, { value: 'CANCELLED', label: t('status.CANCELLED') }, { value: '', label: t('common.all') }]}
      search={(r) => `${r.lotNo} ${r.farmerName} ${r.deliveredTo} ${r.slipNo}`}
      columns={[
        { key: 'no', header: '#', cell: (r) => r.slipNo },
        { key: 'd', header: t('common.date'), cell: (r) => date(r.slipDate) },
        { key: 'l', header: t('common.lot'), cell: (r) => <span><Link className="text-brand-800" to={`/lots/${r.lotId}`}>{r.lotNo}</Link><div className="text-xs text-stone-500">{r.room} F{r.floor} {r.rack} · {r.marka}</div></span> },
        { key: 'f', header: t('common.farmer'), cell: (r) => r.farmerName },
        { key: 'to', header: 'Deliver to', cell: (r) => r.deliveredTo ?? '—' },
        { key: 'b', header: t('common.bagsCap'), align: 'right', cell: (r) => n(r.bags) },
        { key: 'ty', header: t('common.type'), cell: (r) => <Badge>{r.unloadType}</Badge> },
        { key: 's', header: t('common.status'), cell: (r) => <span className="flex items-center gap-1"><StatusBadge status={r.status} />{r.gpNo && <span className="text-xs">GP {r.gpNo}</span>}</span> },
        { key: 'x', header: '', cell: (r) => <div className="flex items-center gap-1">
          <a href={`/print/unloading/${r.id}`} target="_blank" rel="noreferrer" className="rounded p-1.5 text-stone-600 hover:bg-stone-100" aria-label="Print"><Printer className="size-4" /></a>
          {r.status === 'PENDING' && <>
            <Link to={`/gate-passes?new=1&lot=${r.lotId}&slip=${r.id}&bags=${r.bags}`}><Button size="sm">Nikasi</Button></Link>
            <Button size="sm" variant="ghost" onClick={() => cancel.mutate(r.id)}>{t('common.cancel')}</Button></>}
        </div> },
      ]}
      startOpen={sp.get('new') === '1'}
      form={(close) => <SlipForm lotId={sp.get('lot')} onClose={() => { close(); setSp({}) }} />} />
  )
}

function SlipForm({ lotId, onClose }: { lotId: string | null; onClose: () => void }) {
  const { t } = useTranslation()
  const preset = useGet<LotDetail>(lotId ? `/api/lots/${lotId}` : null)
  const [picked, setLot] = useState<LotRow | null>(null)
  const lot = picked ?? preset.data ?? null
  const [to, setTo] = useState<PartyRow | null>(null)
  const [f, setF] = useState({ date: today(), bags: '', type: 'SEEDHI', vehicle: '', remark: '' })
  const save = useAction(() => api.post('/api/unloading-slips', { lotId: lot!.id, bags: Number(f.bags), deliveredToId: to?.id ?? null, unloadType: f.type,
    vehicle: f.vehicle || null, remark: f.remark || null, date: f.date }), 'Unloading slip saved')
  return (
    <Modal open onClose={onClose} title="Unloading slip" footer={<Button disabled={!lot || !f.bags} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>{t('common.save')}</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('common.lot')} className="sm:col-span-2"><LotPicker value={lot} onChange={setLot} /></Field>
        <Field label="Deliver to (blank = lot owner)" className="sm:col-span-2"><PartyPicker value={to} onChange={setTo} /></Field>
        <Field label={t('common.bagsCap')}><Input type="number" min={1} max={lot?.balance} value={f.bags} onChange={(e) => setF({ ...f, bags: e.target.value })} /></Field>
        <Field label="Unloading type"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="SEEDHI">Seedhi (as is)</option><option value="KATAI">Katai (re-sorted)</option><option value="DUMP">Dump</option></Select></Field>
        <Field label={t('common.date')}><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Vehicle"><Input value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value.toUpperCase() })} /></Field>
        <Field label={t('common.note')} className="sm:col-span-2"><Input value={f.remark} onChange={(e) => setF({ ...f, remark: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}
