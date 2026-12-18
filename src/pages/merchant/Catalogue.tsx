import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { qs } from '../../lib/api'
import { useCatalog, useGet } from '../../lib/hooks'
import type { LotRow, Page } from '../../lib/types'
import { date, kg, location, n, rupees } from '../../lib/format'
import { Button, Empty, ErrorBox, Loading, PageHeader, Select } from '../../components/ui'
import { NewRequest } from '../shared/MyRequests'

/** Lots the store has listed for sale. Farmers' names are hidden; offers go to the admin. */
export default function Catalogue() {
  const { t } = useTranslation()
  const cat = useCatalog()
  const [variety, setVariety] = useState('')
  const q = useGet<Page<LotRow>>(`/api/lots${qs({ catalogue: true, q: variety, size: 200 })}`)
  const [offer, setOffer] = useState<LotRow | null>(null)
  return (
    <>
      <PageHeader title={t('merchant.catalogue')} actions={
        <Select className="w-48" value={variety} onChange={(e) => setVariety(e.target.value)}>
          <option value="">{t('common.variety')}: {t('common.all')}</option>
          {cat.data?.varieties.map((v) => <option key={v.id} value={v.name}>{v.name}</option>)}
        </Select>} />
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : !q.data!.content.length ? <Empty /> : (
        <div className="grid gap-3 sm:grid-cols-2">
          {q.data!.content.map((l) => (
            <div key={l.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
              <div className="flex justify-between">
                <div><div className="font-semibold">{l.variety ?? l.commodity}{l.grading && <span className="font-normal text-stone-500"> · {l.grading}</span>}</div>
                  <div className="text-xs text-stone-500">{t('common.lot')} {l.lotNo} · {l.farmerVillage} · {date(l.inwardDate)}</div></div>
                {l.askRate && <div className="text-right"><div className="num font-semibold text-brand-800">{rupees(l.askRate)}</div><div className="text-xs text-stone-500">{t('common.perBag')}</div></div>}
              </div>
              <div className="mt-3 flex items-end justify-between">
                <div><span className="num text-2xl font-bold">{n(l.balance)}</span> <span className="text-sm text-stone-500">{t('common.bags')}</span>
                  <div className="text-xs text-stone-500">{kg(l.weightBalanceG)} · {location(l)}</div></div>
                <Button onClick={() => setOffer(l)}>{t('merchant.makeOffer')}</Button>
              </div>
            </div>
          ))}
        </div>
      )}
      {offer && <NewRequest type="BUY" lot={offer} lotId={String(offer.id)} onClose={() => setOffer(null)} />}
    </>
  )
}
