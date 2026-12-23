import { useTranslation } from 'react-i18next'
import { Printer } from 'lucide-react'
import { useAuth } from '../../lib/auth-context'
import { useGet } from '../../lib/hooks'
import type { ChittiRow, Hisaab, LoanRow } from '../../lib/types'
import { date, rupees } from '../../lib/format'
import { Button, Card, Loading, PageHeader, StatusBadge } from '../../components/ui'
import { HisaabCard } from '../shared/HisaabCard'
import { StatementView } from '../shared/StatementView'

export default function KisanMoney() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const pid = user!.partyId!
  const h = useGet<Hisaab>(`/api/settlements/${pid}`)
  const loans = useGet<LoanRow[]>('/api/loans')
  const chittis = useGet<ChittiRow[]>('/api/chittis')
  const bags = useGet<{ id: number; voucherNo: number; voucherDate: string; bagType: string; direction: string; qty: number; amount: number }[]>('/api/bardana/vouchers')
  return (
    <>
      <PageHeader title={t('nav.money')} actions={<a href={`/print/statement/${pid}`} target="_blank" rel="noreferrer"><Button variant="secondary" size="sm"><Printer className="size-4" /> {t('nav.statement')}</Button></a>} />
      <div className="space-y-4">
        {h.isLoading ? <Loading /> : h.data && <HisaabCard h={h.data} detailed />}
        {loans.data && loans.data.length > 0 && (
          <Card title={t('nav.loans')}>
            <ul className="space-y-2 text-sm">
              {loans.data.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2">
                  <span>{date(l.startDate, i18n.language)} · {t('common.lot')} {l.lotNo ?? '—'}</span>
                  <span className="num">{rupees(l.status === 'OPEN' ? l.outstanding : l.principal)}{l.status === 'OPEN' && <span className="text-xs text-amber-800"> + {rupees(l.accruedInterest)}</span>} <StatusBadge status={l.status} /></span>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {chittis.data && chittis.data.length > 0 && (
          <Card title={t('nav.mySales')}>
            <ul className="space-y-2 text-sm">
              {chittis.data.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2">
                  <span>{date(c.chittiDate, i18n.language)} · {t('common.lot')} {c.lotNo} · {c.bags} {t('common.bags')}<div className="text-xs text-stone-500">{c.buyerName} · {(c.finalWeightG / 1000).toFixed(0)} kg</div></span>
                  <span className="num font-medium text-brand-800">+{rupees(c.goodsAmount)}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {bags.data && bags.data.length > 0 && (
          <Card title={t('nav.myBardana')}>
            <ul className="space-y-2 text-sm">
              {bags.data.map((b) => (
                <li key={b.id} className="flex justify-between gap-2"><span>{date(b.voucherDate, i18n.language)} · {b.qty} {b.bagType}</span><span className="num">{b.direction === 'ISSUE' ? '' : '−'}{rupees(b.amount)}</span></li>
              ))}
            </ul>
          </Card>
        )}
        <Card title={t('nav.statement')} pad={false}><StatementView partyId={pid} compact /></Card>
      </div>
    </>
  )
}
