import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Bell } from 'lucide-react'
import { api } from '../../lib/api'
import { useGet, useInvalidate } from '../../lib/hooks'
import type { NotificationRow } from '../../lib/types'
import { dateTime } from '../../lib/format'
import { Card, Empty, Loading, PageHeader } from '../../components/ui'

export default function Alerts() {
  const { t, i18n } = useTranslation()
  const q = useGet<NotificationRow[]>('/api/notifications')
  const invalidate = useInvalidate()
  useEffect(() => {
    if (q.data?.some((n) => !n.readAt)) {
      const h = setTimeout(() => api.post('/api/notifications/read').then(() => invalidate(['/api/notifications'])), 1500)
      return () => clearTimeout(h)
    }
  }, [q.data, invalidate])
  return (
    <>
      <PageHeader title={t('nav.notifications')} />
      <Card pad={false}>
        {q.isLoading ? <Loading /> : !q.data?.length ? <Empty icon={<Bell className="size-8 text-stone-300" />} /> : (
          <ul className="divide-y divide-stone-100">
            {q.data.map((n) => (
              <li key={n.id} className={`flex gap-3 px-4 py-3 ${n.readAt ? '' : 'bg-brand-50/60'}`}>
                <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.readAt ? 'bg-stone-300' : 'bg-brand-600'}`} />
                <div><div className="text-sm">{n.message}</div><div className="text-xs text-stone-500">{dateTime(n.createdAt, i18n.language)}</div></div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}
