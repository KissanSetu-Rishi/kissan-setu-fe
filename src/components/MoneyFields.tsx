import { useTranslation } from 'react-i18next'
import { useGet } from '../lib/hooks'
import type { AccountRow } from '../lib/types'
import { PAY_MODES, type MoneyInput } from '../lib/money'
import { Field, Input, Select } from './ui'

/** Date, mode and the cash or bank account money moves through. Drops into a form grid as three fields. */
export function MoneyFields({ value, onChange, dateLabel, minDate, into, noDate }: {
  value: MoneyInput; onChange: (m: MoneyInput) => void; dateLabel?: string; minDate?: string | null; into?: boolean; noDate?: boolean
}) {
  const { t } = useTranslation()
  const q = useGet<AccountRow[]>('/api/accounts')
  const kind = value.mode === 'CASH' ? 'CASH' : 'BANK'
  const accounts = (q.data ?? []).filter((a) => a.kind === kind)
  return (
    <>
      {!noDate && <Field label={dateLabel ?? t('common.date')}><Input type="date" min={minDate ?? undefined} value={value.date} onChange={(e) => onChange({ ...value, date: e.target.value })} /></Field>}
      <Field label={t('common.mode')}><Select value={value.mode} onChange={(e) => {
        // A cash account cannot carry a bank payment, so a change of kind goes back to the default account.
        const same = (e.target.value === 'CASH') === (value.mode === 'CASH')
        onChange({ ...value, mode: e.target.value, moneyAccountId: same ? value.moneyAccountId : '' })
      }}>{PAY_MODES.map((m) => <option key={m}>{m}</option>)}</Select></Field>
      <Field label={into ? 'Into account' : 'From account'}><Select value={value.moneyAccountId} onChange={(e) => onChange({ ...value, moneyAccountId: e.target.value ? Number(e.target.value) : '' })}>
        <option value="">Default {kind === 'CASH' ? 'cash' : 'bank'} account</option>
        {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </Select></Field>
    </>
  )
}
