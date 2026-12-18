import { useTranslation } from 'react-i18next'
import { useGet } from '../../lib/hooks'
import type { ChittiRow, GatePassRow, Page, SaleRow } from '../../lib/types'
import { Card, ErrorBox, Loading, PageHeader } from '../../components/ui'
import { SalesTable } from '../admin/Sales'
import { GatePassTable } from '../admin/GatePasses'
import { ChittiTable } from '../admin/Chittis'

export default function Purchases() {
  const { t } = useTranslation()
  const sales = useGet<Page<SaleRow>>('/api/sales?size=200')
  const gps = useGet<Page<GatePassRow>>('/api/gate-passes?size=200')
  const chittis = useGet<ChittiRow[]>('/api/chittis')
  return (
    <>
      <PageHeader title={t('nav.purchases')} />
      <Card title={t('nav.sales')} pad={false}>
        {sales.isLoading ? <Loading /> : sales.error ? <div className="p-4"><ErrorBox error={sales.error} /></div> : <SalesTable rows={sales.data!.content} buyerView />}
      </Card>
      <Card title={t('nav.chittis')} pad={false} className="mt-4">
        {chittis.isLoading ? <Loading /> : <ChittiTable rows={chittis.data ?? []} mine="buyer" />}
      </Card>
      <Card title={t('nav.gatePasses')} pad={false} className="mt-4">
        {gps.isLoading ? <Loading /> : <GatePassTable rows={gps.data?.content ?? []} />}
      </Card>
    </>
  )
}
