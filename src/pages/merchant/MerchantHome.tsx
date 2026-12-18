import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Lock, Store, Truck } from 'lucide-react'
import { useGet } from '../../lib/hooks'
import type { Ageing } from '../../lib/types'
import { date, location, n, rupees, truthy } from '../../lib/format'
import { Badge, Button, Card, ErrorBox, Loading, Stat } from '../../components/ui'
import { NewRequest } from '../shared/MyRequests'

interface MerchantDash {
  party: { id: number; name: string; firmName: string | null }
  balance: number
  saudas: { open: number; boughtBags: number; liftedBags: number }
  chittis: { due: number; overdue: number; nextDueDate: string | null; openChittis: number }
  readyToLift: { id: number; lotNo: string; variety: string | null; room: string | null; floor: number | null; rack: string | null; bags: number; onHold: number }[]
  catalogueCount: number
  pendingRequests: number
  ageing: Ageing
}

export default function MerchantHome() {
  const { t, i18n } = useTranslation()
  const q = useGet<MerchantDash>('/api/dashboard')
  const [lift, setLift] = useState<number | null>(null)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />
  const d = q.data!
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">{d.party.name}</h1>
      <div className="grid grid-cols-2 gap-3">
        <Stat label={t('merchant.payable')} value={rupees(Math.max(0, d.balance))} tone={d.balance > 0 ? 'warn' : 'good'} hint={d.chittis.nextDueDate ? `${t('merchant.nextDue')}: ${date(d.chittis.nextDueDate, i18n.language)}` : undefined} />
        <Stat label={t('merchant.overdue')} value={rupees(Number(d.chittis.overdue))} tone={Number(d.chittis.overdue) > 0 ? 'bad' : 'default'} hint={`${n(Number(d.chittis.openChittis))} open chittis`} />
        <Stat label={t('merchant.openSaudas')} value={n(Number(d.saudas.open))} hint={`${n(Number(d.saudas.liftedBags))} / ${n(Number(d.saudas.boughtBags))} bags lifted`} />
        <Link to="/catalogue"><Stat label={t('merchant.catalogue')} value={n(Number(d.catalogueCount))} icon={<Store className="size-4" />} hint="→" /></Link>
      </div>
      <Card title={t('merchant.readyToLift')} pad={false}>
        {!d.readyToLift.length ? <div className="p-4 text-sm text-stone-500">{t('common.empty')}</div> : (
          <ul className="divide-y divide-stone-100">
            {d.readyToLift.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <Link to={`/lots/${l.id}`} className="font-medium text-brand-800">{t('common.lot')} {l.lotNo}</Link> <span className="text-sm text-stone-600">· {l.variety}</span>
                  <div className="text-xs text-stone-500">{location(l)} · <b>{n(Number(l.bags))}</b> {t('common.bags')}</div>
                </div>
                {truthy(l.onHold) ? <Badge tone="OPEN"><Lock className="size-3" /> {t('merchant.onHold')}</Badge>
                  : <Button size="sm" onClick={() => setLift(l.id)}><Truck className="size-4" /> {t('merchant.liftRequest')}</Button>}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title={t('merchant.ageing')}>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {d.ageing.buckets.map((b, i) => (
            <div key={b} className="rounded-lg bg-stone-50 p-2 text-center">
              <div className="text-xs text-stone-500">{b}d</div>
              <div className={`num text-sm font-semibold ${i >= 3 && d.ageing.totals[i] > 0 ? 'text-red-700' : ''}`}>{rupees(d.ageing.totals[i])}</div>
            </div>
          ))}
        </div>
        <Link to="/dues" className="mt-3 block text-sm font-medium text-brand-800">{t('nav.dues')} →</Link>
      </Card>
      {lift !== null && (() => {
        const l = d.readyToLift.find((x) => x.id === lift)!
        return <NewRequest type="DISPATCH" lotId={String(l.id)} lot={{ id: l.id, lotNo: l.lotNo, balance: Number(l.bags) }} onClose={() => setLift(null)} />
      })()}
    </div>
  )
}
