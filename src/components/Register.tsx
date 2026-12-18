import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { qs } from '../lib/api'
import { useGet } from '../lib/hooks'
import { Button, Card, ErrorBox, Input, Loading, PageHeader, Table, Tabs, type Column } from './ui'

/**
 * A ColdXP-style register: a document list with status tabs, a search box, a "New" button and
 * a create form in a modal. Every register screen in the app is built on this.
 */
export function Register<T extends { id: number }>({ title, subtitle, url, columns, statuses, newLabel, form, onRowClick, search, extraParams, actions, startOpen }: {
  title: ReactNode
  subtitle?: ReactNode
  url: string
  columns: Column<T>[]
  statuses?: { value: string; label: string }[]
  newLabel?: string
  form?: (close: () => void) => ReactNode
  onRowClick?: (r: T) => void
  search?: (r: T) => string
  extraParams?: Record<string, string | number | boolean | undefined>
  actions?: ReactNode
  startOpen?: boolean
}) {
  const { t } = useTranslation()
  const [status, setStatus] = useState(statuses?.[0]?.value ?? '')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(Boolean(startOpen))
  const list = useGet<T[]>(`${url}${qs({ status: statuses ? status : undefined, ...extraParams })}`)
  const rows = (list.data ?? []).filter((r) => !q || !search || search(r).toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <PageHeader title={title} subtitle={subtitle} actions={<>{actions}{form && <Button onClick={() => setOpen(true)}>+ {newLabel ?? t('common.add')}</Button>}</>} />
      <div className="mb-1 flex flex-wrap items-center gap-3">
        {statuses && <Tabs value={status} onChange={setStatus} items={statuses} />}
        {search && <Input className="mb-4 w-64" placeholder={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} />}
      </div>
      <Card pad={false}>
        {list.isLoading ? <Loading /> : list.error ? <div className="p-4"><ErrorBox error={list.error} /></div> : (
          <>
            <Table rows={rows} rowKey={(r) => r.id} columns={columns} onRowClick={onRowClick} />
            <div className="px-3 py-2 text-xs text-stone-500">{rows.length} {t('common.total').toLowerCase()}</div>
          </>
        )}
      </Card>
      {open && form?.(() => setOpen(false))}
    </>
  )
}
