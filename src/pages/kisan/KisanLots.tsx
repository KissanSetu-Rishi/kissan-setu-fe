import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Lock } from 'lucide-react'
import { useGet } from '../../lib/hooks'
import type { LotRow, Page } from '../../lib/types'
import { date, location, n, truthy } from '../../lib/format'
import { Badge, Empty, ErrorBox, Loading, PageHeader, StatusBadge } from '../../components/ui'

/** Card list of the farmer's lots (and lots split off for buyers, so they can follow them). */
export default function KisanLots() {
  const { t, i18n } = useTranslation()
  const q = useGet<Page<LotRow>>('/api/lots?size=200')
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const lots = q.data!.content
  return (
    <>
      <PageHeader title={t('kisan.myLots')} />
      {!lots.length ? <Empty /> : (
        <div className="space-y-3">
          {lots.map((l) => (
            <Link key={l.id} to={`/lots/${l.id}`} className="block rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200 hover:ring-brand-600">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-semibold">{t('common.lot')} {l.lotNo} · {i18n.language === 'hi' && l.varietyHi ? l.varietyHi : l.variety ?? ''}</div>
                  <div className="text-xs text-stone-500">{date(l.inwardDate, i18n.language)} · {location(l)}</div>
                </div>
                <div className="flex flex-col items-end gap-1"><StatusBadge status={l.status} />{truthy(l.lien) && <Badge tone="OPEN"><Lock className="size-3" /> पेशगी</Badge>}</div>
              </div>
              <div className="mt-3 flex items-end justify-between">
                <div><div className="num text-3xl font-bold text-brand-800">{n(l.balance)}</div><div className="text-xs text-stone-500">{t('common.bags')} / {n(l.bagsIn)}</div></div>
                {l.ownerId !== l.originalOwnerId && <div className="text-right text-xs text-amber-800">{l.ownerName}</div>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  )
}
