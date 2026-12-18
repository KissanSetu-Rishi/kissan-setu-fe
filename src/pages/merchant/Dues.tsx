import { useTranslation } from 'react-i18next'
import { Printer } from 'lucide-react'
import { useAuth } from '../../lib/auth-context'
import { useGet } from '../../lib/hooks'
import type { Ageing } from '../../lib/types'
import { Button, Card, ErrorBox, Loading, PageHeader } from '../../components/ui'
import { AgeingView } from '../admin/Reports'
import { StatementView } from '../shared/StatementView'

export default function Dues() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const q = useGet<Ageing>('/api/reports/ageing')
  return (
    <>
      <PageHeader title={t('nav.dues')} actions={<a href={`/print/statement/${user!.partyId}`} target="_blank" rel="noreferrer"><Button size="sm" variant="secondary"><Printer className="size-4" /> {t('nav.statement')}</Button></a>} />
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : <AgeingView a={q.data!} showBuyer={false} />}
      <Card title={t('nav.statement')} pad={false} className="mt-4"><StatementView partyId={user!.partyId!} /></Card>
    </>
  )
}
