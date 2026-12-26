import { useTranslation } from 'react-i18next'
import type { Hisaab } from '../../lib/types'
import { drcr, n, rupees } from '../../lib/format'
import { Card } from '../../components/ui'

/** The farmer's settlement position: ledger balance + unbilled rent + accrued interest = net. */
export function HisaabCard({ h, detailed }: { h: Hisaab; detailed?: boolean }) {
  const { t } = useTranslation()
  const payable = h.net < 0
  return (
    <Card title={t('kisan.hisaab')}>
      <div className="space-y-2 text-sm">
        <Line label={t('kisan.ledger')} value={drcr(h.ledgerBalance)} />
        <Line label={t('kisan.rentAccruing')} value={`+ ${rupees(h.unbilledRent)}`} />
        <Line label={t('kisan.loanInterest')} value={`+ ${rupees(h.accruedInterest)}`} />
        {h.openLoanPrincipal > 0 && <div className="text-xs text-stone-500">{t('hisaab.openPrincipal', { amount: rupees(h.openLoanPrincipal) })}</div>}
        <div className={`mt-2 rounded-lg p-3 ${h.net === 0 ? 'bg-stone-100' : payable ? 'bg-brand-50 text-brand-900' : 'bg-amber-50 text-amber-900'}`}>
          <div className="text-xs font-medium">{h.net === 0 ? t('kisan.settled') : payable ? t('kisan.payable') : t('kisan.receivable')}</div>
          <div className="num text-2xl font-semibold">{rupees(Math.abs(h.net))}</div>
        </div>
      </div>
      {detailed && (
        <div className="mt-4 space-y-3 text-sm">
          {h.rentLines.length > 0 && (
            <div>
              <div className="mb-1 text-xs font-medium uppercase text-stone-500">{t('hisaab.rentToBill')}</div>
              {h.rentLines.map((r) => <Line key={r.lotId} label={`${t('common.lot')} ${r.lotNo}: ${n(r.bags)} × ${rupees(r.rate)}`} value={rupees(r.amount)} />)}
            </div>
          )}
          {h.loanLines.length > 0 && (
            <div>
              <div className="mb-1 text-xs font-medium uppercase text-stone-500">{t('hisaab.interest')}</div>
              {h.loanLines.map((l) => <Line key={l.loanId} label={`#${l.loanNo}: ${rupees(l.outstanding)} × ${(l.rateBpMonthly / 100).toFixed(2)}% × ${l.days}d / 30`} value={rupees(l.interest)} />)}
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-3"><span className="text-stone-600">{label}</span><span className="num font-medium">{value}</span></div>
}
