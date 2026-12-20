import { useState } from 'react'
import { api, qs } from '../../../lib/api'
import { useAction, useGet } from '../../../lib/hooks'
import { date, dateTime, rupees } from '../../../lib/format'
import { Badge, Button, Card, ErrorBox, Loading, Modal, PageHeader, Select, Table, Tabs } from '../../../components/ui'
import { Period } from './common'

interface VRow {
  id: number; voucherNo: number; date: string; type: string; narration: string | null; createdBy: string | null; createdAt: string
  verifiedBy: string | null; verifiedAt: string | null; amount: number; accounts: string | null; reversed: boolean | number
}
interface VDetail { id: number; voucherNo: number; date: string; type: string; narration: string | null; createdBy: string | null; verifiedBy: string | null; verifiedAt: string | null
  lines: { account: string; code: string | null; debit: number; credit: number; lotNo: string | null }[] }

const TYPES = ['RENT', 'LOAN', 'INTEREST', 'SALE', 'RECEIPT', 'PAYMENT', 'CHARGE', 'JOURNAL', 'CONTRA', 'REVERSAL', 'CLOSING', 'LEGACY']

/** Maker-checker: a second login looks over each voucher and marks it verified. */
export default function Verify() {
  const [status, setStatus] = useState('UNVERIFIED')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [type, setType] = useState('')
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const [open, setOpen] = useState<number | null>(null)
  const q = useGet<{ rows: VRow[]; unverified: number }>(`/api/verify${qs({ status, from, to, type })}`)
  const mark = useAction((b: { ids: number[]; verified: boolean }) => api.post<{ changed: number }>('/api/verify', b),
    (r) => `${r.changed} voucher${r.changed === 1 ? '' : 's'} updated`)
  const rows = q.data?.rows ?? []
  const toggle = (id: number) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const allPicked = rows.length > 0 && rows.every((r) => picked.has(r.id))
  const run = (verified: boolean) => mark.mutate({ ids: [...picked], verified }, { onSuccess: () => setPicked(new Set()) })
  return (
    <>
      <PageHeader title="Verify vouchers" subtitle={`${q.data?.unverified ?? '…'} vouchers waiting. You cannot verify vouchers you posted yourself unless you are an owner.`}
        actions={picked.size > 0 && (status === 'VERIFIED'
          ? <Button variant="secondary" loading={mark.isPending} onClick={() => run(false)}>Remove mark ({picked.size})</Button>
          : <Button variant="success" loading={mark.isPending} onClick={() => run(true)}>Verify {picked.size}</Button>)} />
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <Tabs value={status} onChange={(v) => { setStatus(v); setPicked(new Set()) }} items={[{ value: 'UNVERIFIED', label: 'Waiting' }, { value: 'VERIFIED', label: 'Verified' }, { value: 'ALL', label: 'All' }]} />
        <Period from={from} to={to} onFrom={setFrom} onTo={setTo} />
        <label className="text-xs text-stone-500">Type<Select className="w-36" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>{TYPES.map((t) => <option key={t}>{t}</option>)}</Select></label>
      </div>
      <Card pad={false}>
        {q.isLoading ? <Loading /> : q.error ? <div className="p-4"><ErrorBox error={q.error} /></div> : (
          <Table dense rows={rows} rowKey={(r) => r.id} columns={[
            { key: 'c', header: status === 'ALL' ? '' : <input type="checkbox" aria-label="Select all" checked={allPicked}
                onChange={() => setPicked(allPicked ? new Set() : new Set(rows.map((r) => r.id)))} />,
              cell: (r) => status !== 'ALL' && <input type="checkbox" aria-label={`Select V${r.voucherNo}`} checked={picked.has(r.id)} onChange={() => toggle(r.id)} /> },
            { key: 'n', header: 'Voucher', cell: (r) => <button className="text-brand-800 underline" onClick={() => setOpen(r.id)}>V{r.voucherNo}</button> },
            { key: 'd', header: 'Date', cell: (r) => date(r.date) },
            { key: 't', header: 'Type', cell: (r) => <span><Badge>{r.type}</Badge>{!!r.reversed && <Badge tone="CANCELLED" className="ml-1">reversed</Badge>}</span> },
            { key: 'a', header: 'Accounts', cell: (r) => <span className="text-xs">{r.accounts}<div className="text-stone-500">{r.narration}</div></span> },
            { key: 'm', header: 'Amount', align: 'right', cell: (r) => rupees(r.amount) },
            { key: 'b', header: 'Posted by', cell: (r) => <span className="text-xs">{r.createdBy ?? 'system'}<div className="text-stone-500">{dateTime(r.createdAt)}</div></span> },
            { key: 'v', header: 'Verified', cell: (r) => r.verifiedAt ? <span className="text-xs">{r.verifiedBy ?? 'before verification existed'}<div className="text-stone-500">{dateTime(r.verifiedAt)}</div></span> : '—' },
          ]} footer={rows.length >= 500 ? <tr><td colSpan={8} className="px-3 py-2 text-xs text-stone-500">Showing the latest 500; narrow the dates to see more.</td></tr> : undefined} />
        )}
      </Card>
      {open !== null && <VoucherModal id={open} onClose={() => setOpen(null)} />}
    </>
  )
}

function VoucherModal({ id, onClose }: { id: number; onClose: () => void }) {
  const q = useGet<VDetail>(`/api/verify/${id}`)
  const v = q.data
  return (
    <Modal open onClose={onClose} wide title={v ? `Voucher V${v.voucherNo} · ${v.type} · ${date(v.date)}` : 'Voucher'}>
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : (<>
        <p className="mb-3 text-sm text-stone-600">{v!.narration} · posted by {v!.createdBy ?? 'system'}{v!.verifiedAt && ` · verified by ${v!.verifiedBy ?? '—'}`}</p>
        <Table dense rows={v!.lines} rowKey={(l) => `${l.account}-${l.debit}-${l.credit}-${l.lotNo}`} columns={[
          { key: 'a', header: 'Account', cell: (l) => <span>{l.account}{l.lotNo && <span className="text-xs text-stone-500"> · lot {l.lotNo}</span>}</span> },
          { key: 'd', header: 'Debit', align: 'right', cell: (l) => l.debit ? rupees(l.debit) : '' },
          { key: 'c', header: 'Credit', align: 'right', cell: (l) => l.credit ? rupees(l.credit) : '' },
        ]} />
      </>)}
    </Modal>
  )
}
