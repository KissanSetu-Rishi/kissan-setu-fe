import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { CheckCircle2 } from 'lucide-react'
import { api, qs } from '../../lib/api'
import { useAction, useGet } from '../../lib/hooks'
import type { RequestRow } from '../../lib/types'
import { dateTime, n, payloadOf, rupees, toPaise, today, truthy } from '../../lib/format'
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Modal, PageHeader, Select, StatusBadge, Table, Tabs, Textarea } from '../../components/ui'
import { GradingSelect, LocationSelect, VarietySelect } from '../../components/pickers'

export default function Requests() {
  const { t } = useTranslation()
  const [sp, setSp] = useSearchParams()
  const [status, setStatus] = useState<'PENDING' | 'POSTED' | 'REJECTED' | ''>('PENDING')
  const [type, setType] = useState('')
  const q = useGet<RequestRow[]>(`/api/requests${qs({ status, type })}`)
  const openId = sp.get('open')
  const all = useGet<RequestRow[]>(openId ? '/api/requests' : null)
  const open = openId ? (q.data?.find((x) => x.id === Number(openId)) ?? all.data?.find((x) => x.id === Number(openId)) ?? null) : null

  return (
    <>
      <PageHeader title={t('nav.requests')} subtitle="Farmers and merchants ask; nothing is posted until you approve." />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Tabs value={status} onChange={setStatus} items={[
          { value: 'PENDING', label: t('status.PENDING') }, { value: 'POSTED', label: t('status.POSTED') },
          { value: 'REJECTED', label: t('status.REJECTED') }, { value: '', label: t('common.all') }]} />
        <Select value={type} onChange={(e) => setType(e.target.value)} className="mb-4 w-48">
          <option value="">{t('common.all')}</option>
          {['DEPOSIT', 'WITHDRAW', 'LOAN', 'BUY', 'DISPATCH', 'TRANSPORT', 'OTHER'].map((x) => <option key={x} value={x}>{t(`reqType.${x}`)}</option>)}
        </Select>
      </div>
      <Card pad={false}>
        {q.isLoading ? <Loading /> : q.error ? <div className="p-4"><ErrorBox error={q.error} /></div> : (
          <Table rows={q.data!} rowKey={(r) => r.id} onRowClick={(r) => setSp({ open: String(r.id) })} columns={[
            { key: 'no', header: '#', cell: (r) => <span className="num text-stone-500">{r.requestNo}</span> },
            { key: 'type', header: t('common.type'), cell: (r) => <span className="font-medium">{t(`reqType.${r.type}`)}</span> },
            { key: 'from', header: t('common.party'), cell: (r) => <div><div>{r.fromPartyName}</div><div className="text-xs text-stone-500">{r.fromPartyRole === 'FARMER' ? 'Kisan' : 'Vyapari'} · {r.fromVillage}</div></div> },
            { key: 'what', header: 'Details', cell: (r) => <RequestSummary r={r} /> },
            { key: 'when', header: t('common.date'), cell: (r) => <span className="text-xs text-stone-500">{dateTime(r.createdAt)}</span> },
            { key: 'status', header: t('common.status'), cell: (r) => <div className="flex flex-col items-start gap-1"><StatusBadge status={r.status} />{r.type === 'BUY' && r.sellerAcceptedAt && <Badge tone="POSTED">Farmer accepted</Badge>}</div> },
          ]} />
        )}
      </Card>
      {open && <RequestModal key={open.id} r={open} onClose={() => setSp({})} />}
    </>
  )
}

export function RequestSummary({ r }: { r: RequestRow }) {
  const { t } = useTranslation()
  const p = payloadOf(r.payload)
  const parts: string[] = []
  if (r.lotNo) parts.push(`${t('common.lot')} ${r.lotNo}${r.variety ? ` (${r.variety})` : ''}`)
  if (p.bags) parts.push(`${n(Number(p.bags))} ${t('common.bags')}`)
  if (p.rate) parts.push(`@ ${rupees(Number(p.rate))}/${t('common.perBag').split(' ').pop()}`)
  if (p.amount) parts.push(rupees(Number(p.amount)))
  if (p.vehicle) parts.push(String(p.vehicle))
  if (p.date || p.expectedDate) parts.push(String(p.date ?? p.expectedDate))
  return (
    <div className="text-sm">
      <div>{parts.join(' · ') || '—'}</div>
      {r.note && <div className="text-xs italic text-stone-500">“{r.note}”</div>}
    </div>
  )
}

function RequestModal({ r, onClose }: { r: RequestRow; onClose: () => void }) {
  const { t } = useTranslation()
  const p = payloadOf(r.payload)
  const pending = r.status === 'PENDING'
  const [o, setO] = useState<Record<string, string | number | boolean>>(() => ({
    bags: Number(p.bags ?? '') || '',
    rateRs: p.rate ? Number(p.rate) / 100 : '',
    amountRs: p.amount ? Number(p.amount) / 100 : '',
    dueDays: Number(p.dueDays ?? 20),
    vehicle: String(p.vehicle ?? ''), transport: String(p.transport ?? ''), biltiNo: '', driverPhone: '',
    weightKg: '', date: today(), locationId: '', varietyId: Number(p.varietyId ?? '') || '', gradingId: '', marka: String(p.marka ?? ''),
    mode: 'CASH', overrideLien: false,
  }))
  const [note, setNote] = useState('')
  const set = (k: string, v: string | number | boolean) => setO((x) => ({ ...x, [k]: v }))

  const overrides = (): Record<string, unknown> => {
    const base: Record<string, unknown> = { date: o.date }
    if (o.bags !== '') base.bags = Number(o.bags)
    switch (r.type) {
      case 'DEPOSIT': return { ...base, locationId: o.locationId || undefined, varietyId: o.varietyId || undefined, gradingId: o.gradingId || undefined, marka: o.marka, weightKg: o.weightKg ? Number(o.weightKg) : undefined }
      case 'WITHDRAW': case 'DISPATCH': return { ...base, vehicle: o.vehicle, transport: o.transport, biltiNo: o.biltiNo, driverPhone: o.driverPhone, overrideLien: o.overrideLien, weightG: o.weightKg ? Number(o.weightKg) * 1000 : undefined }
      case 'LOAN': return { ...base, amount: toPaise(String(o.amountRs)), mode: o.mode }
      case 'BUY': return { ...base, rate: toPaise(String(o.rateRs)), dueDays: Number(o.dueDays) }
      default: return {}
    }
  }
  const approve = useAction(() => api.post<RequestRow>(`/api/requests/${r.id}/approve`, { overrides: overrides(), note }), 'Approved and posted')
  const reject = useAction(() => api.post(`/api/requests/${r.id}/reject`, { note }), 'Request rejected')

  return (
    <Modal open onClose={onClose} wide title={<span>{t(`reqType.${r.type}`)} · #{r.requestNo}</span>}
      footer={pending ? <>
        <Button variant="secondary" onClick={() => reject.mutate(undefined, { onSuccess: onClose })} loading={reject.isPending}>{t('common.reject')}</Button>
        <Button onClick={() => approve.mutate(undefined, { onSuccess: onClose })} loading={approve.isPending}><CheckCircle2 className="size-4" />{t('common.approve')}</Button>
      </> : <Button variant="secondary" onClick={onClose}>{t('common.close')}</Button>}>
      <div className="mb-4 grid grid-cols-2 gap-3 rounded-lg bg-stone-50 p-3 text-sm sm:grid-cols-3">
        <div><div className="text-xs text-stone-500">{t('common.party')}</div><div className="font-medium">{r.fromPartyName}</div><div className="text-xs text-stone-500">{r.fromVillage} · {r.fromPhone}</div></div>
        {r.lotNo && <div><div className="text-xs text-stone-500">{t('common.lot')}</div><Link to={`/lots/${r.lotId}`} className="font-medium text-brand-800 underline">{r.lotNo}</Link><div className="text-xs text-stone-500">{r.variety} · {n(Number(r.lotBalance))} in store · {r.lotOwnerName}</div></div>}
        <div><div className="text-xs text-stone-500">{t('common.date')}</div><div>{dateTime(r.createdAt)}</div>{r.type === 'BUY' && <div className="text-xs">{r.sellerAcceptedAt ? '✔ farmer accepted' : 'farmer has not accepted yet'}</div>}</div>
        {r.note && <div className="col-span-full text-stone-700">“{r.note}”</div>}
      </div>
      {!pending ? (
        <div className="space-y-1 text-sm">
          <div><StatusBadge status={r.status} /> {r.handledByName && <span className="text-stone-500">by {r.handledByName} · {dateTime(r.handledAt)}</span>}</div>
          {r.adminNote && <div>Note: {r.adminNote}</div>}
          {r.resultDocType && <div>Posted as {r.resultDocType.replace('_', ' ')} #{r.resultDocId} {r.resultDocType === 'lot' && <Link className="text-brand-800 underline" to={`/lots/${r.resultDocId}`}>open</Link>}</div>}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          {['DEPOSIT', 'WITHDRAW', 'DISPATCH', 'BUY'].includes(r.type) && <Field label={t('common.bagsCap')}><Input type="number" min={1} value={String(o.bags)} onChange={(e) => set('bags', e.target.value)} /></Field>}
          {r.type !== 'TRANSPORT' && r.type !== 'OTHER' && <Field label={t('common.date')}><Input type="date" value={String(o.date)} onChange={(e) => set('date', e.target.value)} /></Field>}
          {r.type === 'DEPOSIT' && <>
            <Field label={t('common.location')}><LocationSelect required value={o.locationId as number | ''} onChange={(v) => set('locationId', v)} /></Field>
            <Field label={t('common.variety')}><VarietySelect value={o.varietyId as number | ''} onChange={(v) => set('varietyId', v)} /></Field>
            <Field label="Grading"><GradingSelect value={o.gradingId as number | ''} onChange={(v) => set('gradingId', v)} /></Field>
            <Field label={t('common.marka')}><Input value={String(o.marka)} onChange={(e) => set('marka', e.target.value)} /></Field>
            <Field label="Weight (kg)"><Input type="number" value={String(o.weightKg)} onChange={(e) => set('weightKg', e.target.value)} /></Field>
          </>}
          {(r.type === 'WITHDRAW' || r.type === 'DISPATCH') && <>
            <Field label="Vehicle"><Input value={String(o.vehicle)} onChange={(e) => set('vehicle', e.target.value)} placeholder="UP75 AB 1234" /></Field>
            <Field label="Transport"><Input value={String(o.transport)} onChange={(e) => set('transport', e.target.value)} /></Field>
            <Field label="Bilti no."><Input value={String(o.biltiNo)} onChange={(e) => set('biltiNo', e.target.value)} /></Field>
            <Field label="Driver phone"><Input value={String(o.driverPhone)} onChange={(e) => set('driverPhone', e.target.value)} /></Field>
            <Field label="Weight (kg, optional)"><Input type="number" value={String(o.weightKg)} onChange={(e) => set('weightKg', e.target.value)} /></Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" checked={Boolean(o.overrideLien)} onChange={(e) => set('overrideLien', e.target.checked)} /> Override peshgi lien</label>
          </>}
          {r.type === 'LOAN' && <>
            <Field label="Amount (₹)"><Input type="number" value={String(o.amountRs)} onChange={(e) => set('amountRs', e.target.value)} /></Field>
            <Field label={t('common.mode')}><Select value={String(o.mode)} onChange={(e) => set('mode', e.target.value)}><option>CASH</option><option>BANK</option><option>UPI</option></Select></Field>
          </>}
          {r.type === 'BUY' && <>
            <Field label="Rate (₹ / bag)"><Input type="number" value={String(o.rateRs)} onChange={(e) => set('rateRs', e.target.value)} /></Field>
            <Field label="Due days"><Input type="number" value={String(o.dueDays)} onChange={(e) => set('dueDays', e.target.value)} /></Field>
            <div className="self-end pb-2 text-sm">Value: <b className="num">{rupees(toPaise(String(o.rateRs)) * Number(o.bags || 0))}</b></div>
          </>}
          <Field label={t('common.note')} className="sm:col-span-3"><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Shown to the requester" /></Field>
          {(r.type === 'WITHDRAW' || r.type === 'DISPATCH') && truthy(r.lotBalance) && Number(o.bags) > Number(r.lotBalance) &&
            <div className="sm:col-span-3"><ErrorBox error={`Only ${r.lotBalance} bags in the lot`} /></div>}
        </div>
      )}
    </Modal>
  )
}
