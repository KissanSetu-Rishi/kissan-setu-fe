import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { CheckCircle2 } from 'lucide-react'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import { useAction, useGet } from '../../lib/hooks'
import type { LotRow, Page, RequestRow, RequestType } from '../../lib/types'
import { dateTime, n, payloadOf, rupees, today, toPaise } from '../../lib/format'
import { Badge, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Select, StatusBadge, Tabs, Textarea } from '../../components/ui'
import { VarietySelect } from '../../components/pickers'
import { RequestSummary } from '../admin/Requests'

/** Requests for farmers and merchants: what they asked for, offers on their lots, and new asks. */
export default function MyRequests() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const [sp, setSp] = useSearchParams()
  const [tab, setTab] = useState<'mine' | 'offers'>(sp.get('tab') === 'offers' ? 'offers' : 'mine')
  const q = useGet<RequestRow[]>('/api/requests')
  const isKisan = user?.role === 'KISAN'
  const newType = sp.get('new') as RequestType | null
  const mine = q.data?.filter((r) => r.fromPartyId === user?.partyId) ?? []
  const offers = q.data?.filter((r) => r.type === 'BUY' && r.fromPartyId !== user?.partyId) ?? []
  const accept = useAction((id: number) => api.post(`/api/requests/${id}/accept`), t('kisan.accepted'))
  const cancel = useAction((id: number) => api.post(`/api/requests/${id}/cancel`), t('status.CANCELLED'))
  const types: RequestType[] = isKisan ? ['DEPOSIT', 'WITHDRAW', 'LOAN', 'TRANSPORT', 'OTHER'] : ['DISPATCH', 'TRANSPORT', 'OTHER']

  return (
    <>
      <PageHeader title={t('nav.requests')} actions={
        <Select className="w-48" value="" onChange={(e) => e.target.value && setSp({ new: e.target.value })}>
          <option value="">+ {t('kisan.newRequest')}</option>
          {types.map((x) => <option key={x} value={x}>{t(`reqType.${x}`)}</option>)}
        </Select>} />
      {isKisan && <Tabs value={tab} onChange={setTab} items={[{ value: 'mine', label: t('nav.requests') }, { value: 'offers', label: <span>{t('nav.offers')} {offers.filter((o) => o.status === 'PENDING').length > 0 && <Badge tone="PENDING">{offers.filter((o) => o.status === 'PENDING').length}</Badge>}</span> }]} />}
      {q.isLoading ? <Loading /> : (
        <div className="space-y-3">
          {(tab === 'mine' ? mine : offers).length === 0 && <Card><Empty /></Card>}
          {(tab === 'mine' ? mine : offers).map((r) => (
            <div key={r.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-medium">{tab === 'offers' ? t('kisan.offerFrom', { name: r.fromPartyName }) : t(`reqType.${r.type}`)}</div>
                  <div className="text-xs text-stone-500">#{r.requestNo} · {dateTime(r.createdAt, i18n.language)}</div>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <div className="mt-2"><RequestSummary r={r} /></div>
              {tab === 'offers' && r.type === 'BUY' && (() => {
                const p = payloadOf(r.payload)
                return <div className="mt-2 rounded-lg bg-brand-50 p-2 text-sm">{n(Number(p.bags))} × {rupees(Number(p.rate))} = <b className="num">{rupees(Number(p.bags) * Number(p.rate))}</b></div>
              })()}
              {r.adminNote && <div className="mt-2 text-sm text-stone-600">Store: {r.adminNote}</div>}
              <div className="mt-3 flex gap-2">
                {tab === 'offers' && r.status === 'PENDING' && (r.sellerAcceptedAt
                  ? <Badge tone="POSTED"><CheckCircle2 className="size-3" /> {t('kisan.accepted')}</Badge>
                  : <Button size="sm" variant="success" loading={accept.isPending} onClick={() => accept.mutate(r.id)}>{t('kisan.accept')}</Button>)}
                {tab === 'mine' && r.status === 'PENDING' && <Button size="sm" variant="secondary" loading={cancel.isPending} onClick={() => cancel.mutate(r.id)}>{t('common.cancel')}</Button>}
              </div>
            </div>
          ))}
        </div>
      )}
      {newType && <NewRequest type={newType} lotId={sp.get('lot')} onClose={() => setSp({})} />}
    </>
  )
}

/** The few lot fields a request form needs; a full LotRow also fits. */
export interface RequestLot { id: number; lotNo: string; balance: number; askRate?: number | null }

export function NewRequest({ type, lotId, onClose, lot: fixedLot }: { type: RequestType; lotId?: string | null; onClose: () => void; lot?: RequestLot }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const needsLot = ['WITHDRAW', 'LOAN', 'DISPATCH', 'BUY'].includes(type)
  const mine = useGet<Page<LotRow>>(needsLot && !fixedLot ? '/api/lots?inStock=true&size=200' : null)
  const myLots = mine.data?.content.filter((l) => l.ownerId === user?.partyId) ?? []
  const [f, setF] = useState({ lotId: lotId ?? (fixedLot ? String(fixedLot.id) : ''), bags: '', amount: '', rate: '', dueDays: '20', varietyId: '' as number | '', date: today(), vehicle: '', transport: '', note: '' })
  const selectedLotId = f.lotId || (myLots.length === 1 ? String(myLots[0].id) : '')
  const lot: RequestLot | undefined = fixedLot ?? myLots.find((l) => l.id === Number(selectedLotId))
  const payload = (): Record<string, unknown> => {
    switch (type) {
      case 'DEPOSIT': return { bags: Number(f.bags), varietyId: f.varietyId || undefined, expectedDate: f.date }
      case 'WITHDRAW': case 'DISPATCH': return { bags: Number(f.bags), vehicle: f.vehicle || undefined, transport: f.transport || undefined, date: f.date }
      case 'LOAN': return { amount: toPaise(f.amount) }
      case 'BUY': return { bags: Number(f.bags), rate: toPaise(f.rate), dueDays: Number(f.dueDays) }
      case 'TRANSPORT': return { date: f.date }
      default: return {}
    }
  }
  const send = useAction(() => api.post('/api/requests', { type, lotId: selectedLotId ? Number(selectedLotId) : null, payload: payload(), note: f.note || null }), t('common.submit') + ' ✓')
  const valid = (!needsLot || selectedLotId) && (!['DEPOSIT', 'WITHDRAW', 'DISPATCH', 'BUY'].includes(type) || Number(f.bags) > 0) && (type !== 'LOAN' || toPaise(f.amount) > 0) && (type !== 'BUY' || toPaise(f.rate) > 0)
  return (
    <Modal open onClose={onClose} title={t(`reqType.${type}`)} footer={<Button size="lg" disabled={!valid} loading={send.isPending} onClick={() => send.mutate(undefined, { onSuccess: onClose })}>{t('common.submit')}</Button>}>
      <div className="grid gap-3">
        {needsLot && !fixedLot && (
          <Field label={t('common.lot')}><Select value={selectedLotId} onChange={(e) => setF({ ...f, lotId: e.target.value })}>
            <option value="">—</option>
            {myLots.map((l) => <option key={l.id} value={l.id}>{l.lotNo} · {l.variety ?? ''} · {n(l.balance)} {t('common.bags')}</option>)}
          </Select></Field>
        )}
        {lot && <div className="text-sm text-stone-600">{t('common.lot')} {lot.lotNo}: <b>{n(lot.balance)}</b> {t('common.bags')}{lot.askRate ? ` · ${rupees(lot.askRate)} ${t('common.perBag')}` : ''}</div>}
        {['DEPOSIT', 'WITHDRAW', 'DISPATCH', 'BUY'].includes(type) && <Field label={t('common.bagsCap')}><Input type="number" inputMode="numeric" min={1} max={lot?.balance} className="h-12 text-lg" value={f.bags} onChange={(e) => setF({ ...f, bags: e.target.value })} /></Field>}
        {type === 'DEPOSIT' && <Field label={t('common.variety')}><VarietySelect value={f.varietyId} onChange={(v) => setF({ ...f, varietyId: v })} /></Field>}
        {type === 'LOAN' && <Field label={`${t('common.amount')} (₹)`}><Input type="number" inputMode="numeric" className="h-12 text-lg" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>}
        {type === 'BUY' && <>
          <Field label={`${t('common.rate')} (₹ / bag)`}><Input type="number" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} /></Field>
          <Field label="Credit days"><Input type="number" value={f.dueDays} onChange={(e) => setF({ ...f, dueDays: e.target.value })} /></Field>
          {f.bags && f.rate && <div className="rounded-lg bg-brand-50 p-2 text-sm">{t('common.total')}: <b className="num">{rupees(toPaise(f.rate) * Number(f.bags))}</b></div>}
        </>}
        {['DEPOSIT', 'WITHDRAW', 'DISPATCH', 'TRANSPORT'].includes(type) && <Field label={t('common.date')}><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>}
        {(type === 'WITHDRAW' || type === 'DISPATCH') && <>
          <Field label="Vehicle / गाड़ी"><Input value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value.toUpperCase() })} /></Field>
          <Field label="Transport"><Input value={f.transport} onChange={(e) => setF({ ...f, transport: e.target.value })} /></Field>
        </>}
        <Field label={t('common.note')}><Textarea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}
