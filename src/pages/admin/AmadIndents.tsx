import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { api } from '../../lib/api'
import { useAction } from '../../lib/hooks'
import type { PartyRow } from '../../lib/types'
import { date, n, today } from '../../lib/format'
import { Button, Field, Input, Modal, Select, StatusBadge } from '../../components/ui'
import { PartyPicker, VarietySelect } from '../../components/pickers'
import { Register } from '../../components/Register'

interface IndentRow { id: number; indentNo: number; indentDate: string; partyId: number; partyName: string; village: string | null; phone: string | null; expectedBags: number; packing: number; variety: string | null; marka: string | null; vehicle: string | null; remark: string | null; status: string; lotId: number | null; lotNo: string | null }

/** Kachhi amad: provisional arrival slips written before the trolley reaches the gate. */
export default function AmadIndents() {
  const { t } = useTranslation()
  const cancel = useAction((id: number) => api.post(`/api/amad-indents/${id}/cancel`), 'Slip cancelled')
  return (
    <Register<IndentRow> title={t('nav.indents')} subtitle="Provisional arrival slips. At the gate, open one and turn it into the amad with the counted bags."
      url="/api/amad-indents" newLabel="Kachhi amad"
      statuses={[{ value: 'PENDING', label: t('status.PENDING') }, { value: 'CONVERTED', label: t('status.CONVERTED') }, { value: 'CANCELLED', label: t('status.CANCELLED') }, { value: '', label: t('common.all') }]}
      search={(r) => `${r.partyName} ${r.village} ${r.marka} ${r.indentNo}`}
      columns={[
        { key: 'no', header: '#', cell: (r) => r.indentNo },
        { key: 'd', header: t('common.date'), cell: (r) => date(r.indentDate) },
        { key: 'p', header: t('common.farmer'), cell: (r) => <span>{r.partyName}<div className="text-xs text-stone-500">{r.village} · {r.phone}</div></span> },
        { key: 'b', header: 'Expected bags', align: 'right', cell: (r) => n(r.expectedBags) },
        { key: 'v', header: t('common.variety'), cell: (r) => <span>{r.variety ?? '—'}<div className="text-xs text-stone-500">PKT{r.packing} · {r.marka}</div></span> },
        { key: 'veh', header: 'Vehicle', cell: (r) => r.vehicle ?? '—' },
        { key: 's', header: t('common.status'), cell: (r) => <StatusBadge status={r.status} /> },
        { key: 'x', header: '', cell: (r) => r.status === 'PENDING' ? <div className="flex gap-1">
          <Link to={`/inward?indent=${r.id}`}><Button size="sm">Amad</Button></Link>
          <Button size="sm" variant="ghost" onClick={() => cancel.mutate(r.id)}>{t('common.cancel')}</Button>
        </div> : r.lotId ? <Link className="text-brand-800 underline" to={`/lots/${r.lotId}`}>lot {r.lotNo}</Link> : null },
      ]}
      form={(close) => <IndentForm onClose={close} />} />
  )
}

function IndentForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const [party, setParty] = useState<PartyRow | null>(null)
  const [f, setF] = useState({ date: today(), bags: '', packing: '1', varietyId: '' as number | '', marka: '', vehicle: '', remark: '' })
  const save = useAction(() => api.post('/api/amad-indents', { partyId: party!.id, date: f.date, expectedBags: Number(f.bags), packing: Number(f.packing),
    varietyId: f.varietyId || null, marka: f.marka || null, vehicle: f.vehicle || null, remark: f.remark || null }), 'Kachhi amad saved')
  return (
    <Modal open onClose={onClose} title="Kachhi amad slip" footer={<Button disabled={!party || !f.bags} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>{t('common.save')}</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('common.farmer')} className="sm:col-span-2"><PartyPicker role="FARMER" value={party} onChange={setParty} autoFocus /></Field>
        <Field label={t('common.date')}><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Expected bags"><Input type="number" min={1} value={f.bags} onChange={(e) => setF({ ...f, bags: e.target.value })} /></Field>
        <Field label="Packing"><Select value={f.packing} onChange={(e) => setF({ ...f, packing: e.target.value })}><option value="1">PKT1</option><option value="2">PKT2</option><option value="3">PKT3</option></Select></Field>
        <Field label={t('common.variety')}><VarietySelect value={f.varietyId} onChange={(v) => setF({ ...f, varietyId: v })} /></Field>
        <Field label={t('common.marka')}><Input value={f.marka} onChange={(e) => setF({ ...f, marka: e.target.value })} /></Field>
        <Field label="Vehicle"><Input value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value.toUpperCase() })} /></Field>
        <Field label={t('common.note')} className="sm:col-span-2"><Input value={f.remark} onChange={(e) => setF({ ...f, remark: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}
