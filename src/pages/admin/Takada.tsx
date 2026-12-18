import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { api } from '../../lib/api'
import { useAction } from '../../lib/hooks'
import type { PartyRow } from '../../lib/types'
import { date, drcr, rupees, today, toPaise } from '../../lib/format'
import { Button, Field, Input, Modal, StatusBadge, Textarea } from '../../components/ui'
import { PartyPicker } from '../../components/pickers'
import { Register } from '../../components/Register'

interface TakadaRow { id: number; partyId: number; partyName: string; partyRole: string; village: string | null; phone: string | null; takadaDate: string; amountDue: number; nextDate: string | null; remark: string | null; status: string; balance: number }

/** Takada: who to chase for money, and when. Due follow-ups also show on the home screen. */
export default function Takada() {
  const { t } = useTranslation()
  const [edit, setEdit] = useState<TakadaRow | null>(null)
  const done = useAction((id: number) => api.patch(`/api/takada/${id}`, { status: 'DONE' }), 'Marked done')
  return (
    <>
      <Register<TakadaRow> title={t('nav.takada')} subtitle="Recovery follow-ups. Each shows what the party owes today, not just what was written down."
        url="/api/takada" newLabel="Follow-up"
        statuses={[{ value: 'PENDING', label: t('status.PENDING') }, { value: 'DONE', label: t('status.DONE') }, { value: '', label: t('common.all') }]}
        search={(r) => `${r.partyName} ${r.village} ${r.phone}`}
        columns={[
          { key: 'p', header: t('common.party'), cell: (r) => <span><Link className="text-brand-800" to={`/parties/${r.partyId}`}>{r.partyName}</Link><div className="text-xs text-stone-500">{r.partyRole === 'FARMER' ? 'Kisan' : 'Vyapari'} · {r.village}</div></span> },
          { key: 'ph', header: t('common.phone'), cell: (r) => <span className="num select-all">{r.phone ?? '—'}</span> },
          { key: 'd', header: 'Noted', cell: (r) => date(r.takadaDate) },
          { key: 'a', header: 'Noted due', align: 'right', cell: (r) => rupees(r.amountDue) },
          { key: 'b', header: 'Owes today', align: 'right', cell: (r) => <b className={Number(r.balance) > 0 ? 'text-red-700' : 'text-brand-800'}>{drcr(Number(r.balance))}</b> },
          { key: 'n', header: 'Next call', cell: (r) => <span className={r.nextDate && r.nextDate <= today() && r.status === 'PENDING' ? 'font-medium text-amber-700' : ''}>{date(r.nextDate)}</span> },
          { key: 'r', header: t('common.note'), cell: (r) => <span className="text-xs text-stone-600">{r.remark}</span> },
          { key: 's', header: t('common.status'), cell: (r) => <StatusBadge status={r.status} /> },
          { key: 'x', header: '', cell: (r) => r.status === 'PENDING' ? <div className="flex gap-1"><Button size="sm" variant="secondary" onClick={() => setEdit(r)}>Update</Button><Button size="sm" variant="ghost" onClick={() => done.mutate(r.id)}>Done</Button></div> : null },
        ]}
        form={(close) => <TakadaForm onClose={close} />} />
      {edit && <TakadaForm row={edit} onClose={() => setEdit(null)} />}
    </>
  )
}

function TakadaForm({ row, onClose }: { row?: TakadaRow; onClose: () => void }) {
  const { t } = useTranslation()
  const [party, setParty] = useState<PartyRow | null>(null)
  const [f, setF] = useState({ amount: row ? String(row.amountDue / 100) : '', next: row?.nextDate ?? '', remark: row?.remark ?? '' })
  const save = useAction(() => row
    ? api.patch(`/api/takada/${row.id}`, { amountDue: toPaise(f.amount || '0'), nextDate: f.next || null, remark: f.remark })
    : api.post('/api/takada', { partyId: party!.id, amountDue: toPaise(f.amount || '0'), nextDate: f.next || null, remark: f.remark }), 'Saved')
  return (
    <Modal open onClose={onClose} title={row ? `Takada · ${row.partyName}` : 'New takada'} footer={<Button disabled={!row && !party} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>{t('common.save')}</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        {!row && <Field label={t('common.party')} className="sm:col-span-2"><PartyPicker value={party} onChange={(p) => { setParty(p); if (p && Number(p.balance) > 0) setF((x) => ({ ...x, amount: String(Number(p.balance) / 100) })) }} autoFocus /></Field>}
        <Field label="Amount due (₹)"><Input type="number" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        <Field label="Next follow-up"><Input type="date" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></Field>
        <Field label={t('common.note')} className="sm:col-span-2"><Textarea value={f.remark} onChange={(e) => setF({ ...f, remark: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}
