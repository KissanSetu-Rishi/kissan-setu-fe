import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../../lib/api'
import { useAction, useGet } from '../../../lib/hooks'
import { date, n, rupees, toPaise, today } from '../../../lib/format'
import { Button, Card, Field, Input, PageHeader, Stat } from '../../../components/ui'

interface Status { dalaVouchers: number; openLoans: number; oldestInterestDate: string | null; dalaRate: number | null }
interface Result { vouchers?: number; total?: number; reversed?: number; note?: string }

/** ColdXP Automatic Vouchers: Dala on every lot, and interest on every open loan. */
export default function AutoVouchers() {
  const s = useGet<Status>('/api/auto-vouchers/status')
  const [dalaDate, setDalaDate] = useState(today())
  const [rate, setRate] = useState('')
  const [intDate, setIntDate] = useState(today())
  const msg = (r: Result) => r.note ?? (r.reversed !== undefined ? `${r.reversed} Dala vouchers reversed` : `${r.vouchers} vouchers, ${rupees(r.total ?? 0)}`)
  const dala = useAction(() => api.post<Result>('/api/auto-vouchers/dala', { date: dalaDate, rate: rate ? toPaise(rate) : null }), msg)
  const undo = useAction(() => api.post<Result>('/api/auto-vouchers/dala/reverse', { date: dalaDate }), msg)
  const interest = useAction(() => api.post<Result>('/api/auto-vouchers/interest', { date: intDate }), msg)
  const st = s.data
  return (
    <>
      <PageHeader title="Automatic vouchers" subtitle="Bulk postings for the whole store. Each can be run again safely: nothing is charged twice." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Dala (per-bag handling charge)">
          <div className="mb-4 grid grid-cols-2 gap-3">
            <Stat label="Lots already charged" value={n(Number(st?.dalaVouchers ?? 0))} />
            <Stat label="Rate in masters" value={st?.dalaRate ? `${rupees(Number(st.dalaRate))} / bag` : 'not set'} tone={st?.dalaRate ? 'default' : 'warn'} />
          </div>
          <p className="mb-3 text-sm text-stone-600">Charges each depositor for the bags still in store on every lot not yet charged. Set the default rate in <Link className="text-brand-800 underline" to="/masters">Masters → Charge heads</Link> (code DALA) or type one here.</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Voucher date"><Input type="date" value={dalaDate} onChange={(e) => setDalaDate(e.target.value)} /></Field>
            <Field label="Rate per bag (₹)" hint="blank = master rate"><Input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} /></Field>
          </div>
          <div className="mt-4 flex gap-2">
            <Button loading={dala.isPending} onClick={() => dala.mutate(undefined)}>Generate Dala</Button>
            <Button variant="secondary" loading={undo.isPending} disabled={!Number(st?.dalaVouchers)} onClick={() => { if (confirm('Reverse every Dala voucher?')) undo.mutate(undefined) }}>Reverse all Dala</Button>
          </div>
        </Card>
        <Card title="Interest on peshgi, pledge and bardana loans">
          <div className="mb-4 grid grid-cols-2 gap-3">
            <Stat label="Open loans" value={n(Number(st?.openLoans ?? 0))} />
            <Stat label="Oldest unposted from" value={st?.oldestInterestDate ? date(st.oldestInterestDate) : '—'} />
          </div>
          <p className="mb-3 text-sm text-stone-600">Posts interest on every open loan from where it was last posted up to the date, at each loan's own rate. See the <Link className="text-brand-800 underline" to="/reports?tab=dues&dues=interest">interest chart</Link> first.</p>
          <Field label="Post interest up to"><Input type="date" value={intDate} onChange={(e) => setIntDate(e.target.value)} /></Field>
          <Button className="mt-4" loading={interest.isPending} onClick={() => interest.mutate(undefined)}>Post interest</Button>
        </Card>
      </div>
    </>
  )
}
