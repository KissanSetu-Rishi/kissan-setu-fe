import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { qs } from '../../lib/api'
import { useGet } from '../../lib/hooks'
import type { Statement } from '../../lib/types'
import { date, drcr, rupees, truthy } from '../../lib/format'
import { Badge, ErrorBox, Field, Input, Loading, Table } from '../../components/ui'

/** Party ledger with running balance. Dr = owes the store, Cr = store owes them. */
export function StatementView({ partyId, compact }: { partyId: number; compact?: boolean }) {
  const { t, i18n } = useTranslation()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const q = useGet<Statement>(`/api/parties/${partyId}/statement${qs({ from, to })}`)
  if (q.isLoading) return <Loading />
  if (q.error) return <div className="p-4"><ErrorBox error={q.error} /></div>
  const s = q.data!
  return (
    <div>
      {!compact && (
        <div className="flex flex-wrap items-end gap-3 border-b border-stone-100 p-3">
          <Field label={t('common.from')}><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label={t('common.to')}><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
          <div className="ml-auto grid grid-cols-3 gap-6 text-right text-sm">
            <div><div className="text-xs text-stone-500">Opening</div><div className="num font-medium">{drcr(s.opening)}</div></div>
            <div><div className="text-xs text-stone-500">Dr / Cr</div><div className="num">{rupees(s.totalDebit)} / {rupees(s.totalCredit)}</div></div>
            <div><div className="text-xs text-stone-500">Closing</div><div className="num font-semibold">{drcr(s.closing)}</div></div>
          </div>
        </div>
      )}
      <Table dense rows={s.lines} rowKey={(l) => `${l.entryId}-${l.debit}-${l.credit}-${l.balance}`} columns={[
        { key: 'd', header: t('common.date'), cell: (l) => <span className="whitespace-nowrap">{date(l.date, i18n.language)}</span> },
        { key: 'v', header: 'Voucher', cell: (l) => <span className="whitespace-nowrap text-xs text-stone-500">{l.voucherType} {l.voucherNo}</span> },
        { key: 'n', header: t('common.narration'), cell: (l) => <span className="text-sm">{l.narration}{truthy(l.reversed) && <Badge className="ml-1" tone="CANCELLED">reversed</Badge>}</span> },
        { key: 'dr', header: 'Dr', align: 'right', cell: (l) => l.debit ? rupees(l.debit) : '' },
        { key: 'cr', header: 'Cr', align: 'right', cell: (l) => l.credit ? rupees(l.credit) : '' },
        { key: 'b', header: t('common.balance'), align: 'right', cell: (l) => <span className="whitespace-nowrap">{drcr(l.balance)}</span> },
      ]} />
    </div>
  )
}
