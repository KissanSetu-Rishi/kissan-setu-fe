import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowDownToLine, ArrowUpFromLine, HandCoins, Truck, Warehouse } from 'lucide-react'
import { useGet } from '../../lib/hooks'
import type { Hisaab } from '../../lib/types'
import { date, n, rupees } from '../../lib/format'
import { ErrorBox, Loading } from '../../components/ui'

interface KisanDash {
  party: { id: number; name: string; nameHi: string | null; village: string }
  byRoom: { room: string; bags: number }[]
  lots: { depositedBags: number; inStoreBags: number; activeLots: number }
  soldBags: number
  hisaab: Hisaab
  openOffers: number
  pendingRequests: number
  timeline: { date: string; kind: string; text: string; debit: number; credit: number }[]
}

export default function KisanHome() {
  const { t, i18n } = useTranslation()
  const q = useGet<KisanDash>('/api/dashboard')
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />
  const d = q.data!
  const hi = i18n.language === 'hi'
  const name = hi && d.party.nameHi ? d.party.nameHi : d.party.name
  const net = d.hisaab.net
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">{t('kisan.hello', { name })}</h1>

      <section className="rounded-2xl bg-brand-800 p-5 text-white shadow">
        <Warehouse className="size-7 text-brand-200" />
        {Number(d.lots.inStoreBags) > 0 ? (
          <div className="mt-2 space-y-1">
            {d.byRoom.map((r) => <div key={r.room} className="text-2xl font-semibold leading-snug">{t('kisan.bagsIn', { bags: n(Number(r.bags)), room: r.room ?? '—' })}</div>)}
          </div>
        ) : <div className="mt-2 text-xl font-semibold">{t('kisan.noBags')}</div>}
        <div className="mt-3 flex gap-4 text-sm text-brand-100">
          <span>{t('kisan.deposited', { bags: n(Number(d.lots.depositedBags)) })}</span><span>{t('kisan.sold', { bags: n(Number(d.soldBags)) })}</span>
        </div>
      </section>

      <Link to="/money" className={`block rounded-2xl p-5 shadow ${net < 0 ? 'bg-white ring-2 ring-brand-600' : net > 0 ? 'bg-amber-50 ring-1 ring-amber-300' : 'bg-white'}`}>
        <div className="text-sm text-stone-600">{net < 0 ? t('kisan.payable') : net > 0 ? t('kisan.receivable') : t('kisan.settled')}</div>
        <div className={`num text-3xl font-bold ${net < 0 ? 'text-brand-800' : net > 0 ? 'text-amber-800' : 'text-stone-800'}`}>{rupees(Math.abs(net))}</div>
        <div className="mt-1 text-xs text-stone-500">{t('kisan.hisaab')} →</div>
      </Link>

      {Number(d.openOffers) > 0 && (
        <Link to="/requests?tab=offers" className="flex items-center gap-3 rounded-2xl bg-amber-100 p-4 text-amber-900 shadow-sm">
          <HandCoins className="size-6" /><span className="font-medium">{t('kisan.offersWaiting', { count: Number(d.openOffers) })}</span>
        </Link>
      )}

      <section>
        <h2 className="mb-2 text-sm font-medium text-stone-600">{t('kisan.newRequest')}</h2>
        <div className="grid grid-cols-2 gap-3">
          <Tile to="/requests?new=DEPOSIT" icon={<ArrowDownToLine className="size-7" />} label={t('kisan.deposit')} />
          <Tile to="/requests?new=WITHDRAW" icon={<ArrowUpFromLine className="size-7" />} label={t('kisan.withdraw')} />
          <Tile to="/requests?new=LOAN" icon={<HandCoins className="size-7" />} label={t('kisan.loan')} />
          <Tile to="/requests?new=TRANSPORT" icon={<Truck className="size-7" />} label={t('kisan.transport')} />
        </div>
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-2 text-sm font-medium text-stone-600">{t('kisan.timeline')}</h2>
        <ul className="space-y-2.5">
          {d.timeline.map((e, i) => (
            <li key={i} className="flex justify-between gap-3 text-sm">
              <div className="min-w-0"><div className="truncate">{e.text}</div><div className="text-xs text-stone-500">{date(e.date, i18n.language)}</div></div>
              {(Number(e.debit) > 0 || Number(e.credit) > 0) && <div className={`num shrink-0 font-medium ${Number(e.credit) > 0 ? 'text-brand-800' : 'text-stone-800'}`}>{Number(e.credit) > 0 ? '+' : '−'}{rupees(Number(e.credit) || Number(e.debit))}</div>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function Tile({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link to={to} className="flex flex-col items-center gap-2 rounded-2xl bg-white p-5 text-center text-sm font-medium text-brand-900 shadow-sm ring-1 ring-stone-200 hover:ring-brand-600">
      <span className="text-brand-700">{icon}</span>{label}
    </Link>
  )
}
