import { useState } from 'react'
import { Link } from 'react-router'
import { AlertTriangle } from 'lucide-react'
import { api } from '../../../lib/api'
import { useAction, useGet } from '../../../lib/hooks'
import { useMe } from '../../../lib/permissions'
import { date, rupees, today } from '../../../lib/format'
import { Badge, Button, Card, ErrorBox, Field, Input, KV, Loading, Modal, PageHeader, Table } from '../../../components/ui'

interface Year { label: string; start: string; end: string; surplus: number; closed: boolean; closingVoucherNo: number | null; canClose: boolean; assetsNotDepreciated?: number }
interface PeriodStatus { lockedUntil: string | null; lastClosedYearEnd: string | null; years: Year[] }

/**
 * The period lock and year closing. Closing a financial year moves its surplus into Retained
 * Surplus and locks the books up to 31 March; reopening undoes both.
 */
export default function Period() {
  const q = useGet<PeriodStatus>('/api/books/period')
  const { can } = useMe()
  const admin = can('ADMIN')
  const [locking, setLocking] = useState(false)
  const [closing, setClosing] = useState<Year | null>(null)
  const [reopening, setReopening] = useState<Year | null>(null)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const s = q.data!
  return (
    <>
      <PageHeader title="Lock & year closing" subtitle="Nobody can post, reverse or back-date a voucher on or before the lock date."
        actions={admin && <Button variant="secondary" onClick={() => setLocking(true)}>Change lock date</Button>} />
      <Card title="Books lock">
        <KV items={[
          ['Locked up to', s.lockedUntil ? <b key="l">{date(s.lockedUntil)}</b> : <span key="l" className="text-stone-500">Not locked</span>],
          ['Last closed year ends', s.lastClosedYearEnd ? date(s.lastClosedYearEnd) : '—'],
        ]} />
        {!admin && <p className="mt-3 text-sm text-stone-500">Changing the lock or closing a year needs the ADMIN permission.</p>}
      </Card>
      <Card pad={false} title="Financial years (1 April – 31 March)" className="mt-4">
        <Table rows={s.years} rowKey={(y) => y.end} columns={[
          { key: 'y', header: 'Year', cell: (y) => <b>{y.label}</b> },
          { key: 'p', header: 'Period', cell: (y) => `${date(y.start)} – ${date(y.end)}` },
          { key: 's', header: 'Surplus / deficit', align: 'right', cell: (y) => <span className={y.surplus < 0 ? 'text-red-700' : ''}>{rupees(y.surplus)}</span> },
          { key: 'dep', header: 'Depreciation', cell: (y) => y.assetsNotDepreciated
            ? <Link to="/accounts/assets" className="text-amber-700 underline">{y.assetsNotDepreciated} asset{y.assetsNotDepreciated === 1 ? '' : 's'} not done</Link> : '—' },
          { key: 'st', header: 'Status', cell: (y) => y.closed ? <Badge tone="PAID">Closed · V{y.closingVoucherNo}</Badge>
            : y.canClose ? <Badge tone="PENDING">Open</Badge> : <Badge>Current</Badge> },
          { key: 'a', header: '', cell: (y) => admin && (y.closed
            ? y.end === s.lastClosedYearEnd && <Button size="sm" variant="ghost" onClick={() => setReopening(y)}>Reopen</Button>
            : y.canClose && <Button size="sm" onClick={() => setClosing(y)}>Close year</Button>) },
        ]} />
      </Card>
      {locking && <LockModal current={s.lockedUntil} min={s.lastClosedYearEnd} onClose={() => setLocking(false)} />}
      {closing && <YearModal year={closing} reopen={false} onClose={() => setClosing(null)} />}
      {reopening && <YearModal year={reopening} reopen onClose={() => setReopening(null)} />}
    </>
  )
}

function LockModal({ current, min, onClose }: { current: string | null; min: string | null; onClose: () => void }) {
  const [until, setUntil] = useState(current ?? '')
  const save = useAction(() => api.put('/api/books/lock', { lockedUntil: until || null }), 'Lock updated')
  return (
    <Modal open onClose={onClose} title="Books lock" footer={<Button loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Save</Button>}>
      <Field label="Lock the books up to and including" hint={min ? `Not earlier than ${date(min)}, the end of the last closed year. Leave empty only if no year is closed.` : 'Leave empty to remove the lock.'}>
        <Input type="date" value={until} min={min ?? undefined} max={today()} onChange={(e) => setUntil(e.target.value)} />
      </Field>
    </Modal>
  )
}

function YearModal({ year, reopen, onClose }: { year: Year; reopen: boolean; onClose: () => void }) {
  const act = useAction(() => api.post(reopen ? '/api/books/year-reopen' : '/api/books/year-close', { yearEnd: year.end }),
    reopen ? `${year.label} reopened` : `${year.label} closed`)
  return (
    <Modal open onClose={onClose} title={`${reopen ? 'Reopen' : 'Close'} ${year.label}`}
      footer={<Button variant={reopen ? 'danger' : 'primary'} loading={act.isPending} onClick={() => act.mutate(undefined, { onSuccess: onClose })}>
        {reopen ? 'Reopen year' : year.assetsNotDepreciated ? 'Close anyway' : 'Close year'}</Button>}>
      {reopen ? (
        <p className="text-sm">A mirror voucher dated {date(year.end)} undoes the closing, and the lock moves back to the previous closed year.
          Close the year again after making corrections.</p>
      ) : (
        <div className="space-y-2 text-sm">
          {!!year.assetsNotDepreciated && (
            <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900"><AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span><b>{year.assetsNotDepreciated} asset{year.assetsNotDepreciated === 1 ? ' has' : 's have'} no depreciation for {year.label}.</b> Once the year is closed it cannot be posted without reopening.
                {' '}<Link to="/accounts/assets" className="underline">Post depreciation first</Link></span></div>)}
          <p>One closing voucher dated {date(year.end)} moves every income and expense balance into <b>Retained Surplus A/c</b>
            {' '}({year.surplus >= 0 ? 'surplus' : 'deficit'} {rupees(Math.abs(year.surplus))}, plus anything left over from earlier years not closed).</p>
          <p>The books are then locked up to {date(year.end)}. The year's own reports keep showing its income and expenditure.</p>
        </div>
      )}
    </Modal>
  )
}
