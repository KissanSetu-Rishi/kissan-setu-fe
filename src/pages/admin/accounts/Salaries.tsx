import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { api, qs } from '../../../lib/api'
import { useAction, useGet } from '../../../lib/hooks'
import { date, drcr, rupees, today, toPaise, truthy } from '../../../lib/format'
import { useMe } from '../../../lib/permissions'
import { SA, type SalaryRow } from '../../../lib/store-accounts'
import type { Page, Party, PartyRow } from '../../../lib/types'
import { Button, Card, ErrorBox, Field, Input, Loading, Modal, PageHeader, StatusBadge, Table } from '../../../components/ui'
import { PartyPicker } from '../../../components/pickers'
import { PaymentModal } from '../PartyDetail'
import { UndoModal } from './common'

/** Salary slips. A slip records what is owed; paying it is an ordinary payment, so advances are already counted. */
export default function Salaries() {
  const { t } = useTranslation()
  const { can } = useMe()
  const [month, setMonth] = useState(today().slice(0, 7))
  const q = useGet<SalaryRow[]>(`${SA}/salaries${qs({ month: month ? `${month}-01` : '' })}`)
  const staff = useGet<Page<PartyRow>>(`/api/parties${qs({ role: 'EMPLOYEE', size: 200 })}`)
  const balance = new Map(staff.data?.content.map((p) => [p.id, Number(p.balance)]) ?? [])
  const [adding, setAdding] = useState(false)
  const [undoing, setUndoing] = useState<SalaryRow | null>(null)
  const [paying, setPaying] = useState<number | null>(null)
  const payee = useGet<Party>(paying ? `/api/parties/${paying}` : null)
  const rows = q.data ?? []
  const sum = (k: 'gross' | 'tds' | 'net') => rows.reduce((s, r) => s + (truthy(r.cancelled) ? 0 : r[k]), 0)
  return (
    <>
      <PageHeader title={t('nav.salaries')} subtitle="One slip per person per month. The slip records what is owed; pay it, or advances against it, as a payment."
        actions={<><label className="flex items-center gap-2 text-sm text-stone-600">Month<Input type="month" className="w-44" value={month} onChange={(e) => setMonth(e.target.value)} /></label>
          <Button onClick={() => setAdding(true)}>+ Salary</Button></>} />
      <Card pad={false}>
        {q.isLoading ? <Loading /> : q.error ? <div className="p-4"><ErrorBox error={q.error} /></div> : <Table rows={rows} rowKey={(r) => r.id} columns={[
          { key: 'n', header: 'Slip', cell: (r) => r.slipNo },
          { key: 'p', header: 'Employee', cell: (r) => <Link className="text-brand-800" to={`/parties/${r.partyId}`}>{r.partyName}</Link> },
          { key: 'm', header: 'Month', cell: (r) => new Date(`${r.month}T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) },
          { key: 'd', header: t('common.date'), cell: (r) => date(r.date) },
          { key: 'g', header: 'Salary', align: 'right', cell: (r) => rupees(r.gross) },
          { key: 't', header: 'TDS', align: 'right', cell: (r) => r.tds ? rupees(r.tds) : '—' },
          { key: 'net', header: 'Net', align: 'right', cell: (r) => <b className={truthy(r.cancelled) ? 'line-through' : ''}>{rupees(r.net)}</b> },
          { key: 'b', header: 'Khata now', align: 'right', cell: (r) => balance.has(r.partyId) ? drcr(balance.get(r.partyId)!) : '—' },
          { key: 'x', header: '', align: 'right', cell: (r) => truthy(r.cancelled) ? <StatusBadge status="CANCELLED" /> : <div className="flex justify-end gap-1">
            {can('CASH') && (balance.get(r.partyId) ?? 0) < 0 && <Button size="sm" variant="secondary" onClick={() => setPaying(r.partyId)}>Pay</Button>}
            <Button size="sm" variant="ghost" onClick={() => setUndoing(r)}>Cancel</Button></div> },
        ]} footer={<tr><td className="px-3 py-2" colSpan={4}>{t('common.total')}</td><td className="num px-3 text-right">{rupees(sum('gross'))}</td><td className="num px-3 text-right">{rupees(sum('tds'))}</td><td className="num px-3 text-right">{rupees(sum('net'))}</td><td colSpan={2} /></tr>} />}
      </Card>
      <p className="mt-2 text-xs text-stone-500">Khata now is the person's whole balance: Cr is what the store still owes them, for every month together.</p>
      {adding && <SalaryForm month={month || today().slice(0, 7)} onClose={() => setAdding(false)} />}
      {undoing && <UndoModal title={`Cancel ${undoing.partyName}'s slip #${undoing.slipNo}?`} path={`${SA}/salaries/${undoing.id}/cancel`} done="Salary slip cancelled" action="Cancel slip" minDate={undoing.date} onClose={() => setUndoing(null)}>
        <p>Money already paid stays in their khata as an advance.</p></UndoModal>}
      {paying && payee.data && <PaymentModal party={payee.data} direction="OUT" onClose={() => setPaying(null)} />}
    </>
  )
}

function SalaryForm({ month: initial, onClose }: { month: string; onClose: () => void }) {
  const [who, setWho] = useState<PartyRow | null>(null)
  const [f, setF] = useState({ month: initial, gross: '', tds: '', date: '', remark: '' })
  const gross = toPaise(f.gross), tds = toPaise(f.tds)
  const bad = tds < 0 || tds > gross
  const save = useAction(() => api.post(`${SA}/salaries`, { partyId: who!.id, month: `${f.month}-01`, gross, tds, date: f.date || null, remark: f.remark || null }), `Salary of ${who?.name} entered`)
  return (
    <Modal open onClose={onClose} title="Salary slip" footer={<Button disabled={!who || !f.month || gross <= 0 || bad} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Enter salary</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Employee *" className="sm:col-span-2" hint="Add staff under Parties with the role Employee"><PartyPicker role="EMPLOYEE" value={who} onChange={setWho} autoFocus /></Field>
        <Field label="Month *"><Input type="month" value={f.month} onChange={(e) => setF({ ...f, month: e.target.value })} /></Field>
        <Field label="Slip date" hint="Empty = the month's last day, or today if it is still running"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Salary (₹) *"><Input inputMode="decimal" value={f.gross} onChange={(e) => setF({ ...f, gross: e.target.value })} /></Field>
        <Field label="TDS held back (₹)" hint="An amount, not a rate" error={f.tds && bad ? 'Cannot be more than the salary' : undefined}><Input inputMode="decimal" value={f.tds} onChange={(e) => setF({ ...f, tds: e.target.value })} /></Field>
        <Field label="Remark" className="sm:col-span-2"><Input value={f.remark} onChange={(e) => setF({ ...f, remark: e.target.value })} /></Field>
      </div>
      {gross > 0 && !bad && <p className="mt-3 text-sm">The store will owe {who?.name ?? 'them'} <b>{rupees(gross - tds)}</b>.</p>}
    </Modal>
  )
}
