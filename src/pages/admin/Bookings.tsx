import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { api } from '../../lib/api'
import { useAction } from '../../lib/hooks'
import type { PartyRow } from '../../lib/types'
import { date, n, rupees, today, toPaise } from '../../lib/format'
import { Button, Field, Input, Modal, Select, StatusBadge } from '../../components/ui'
import { PartyPicker } from '../../components/pickers'
import { Register } from '../../components/Register'

interface BookingRow { id: number; bookingNo: number; bookingDate: string; partyId: number; partyName: string; village: string | null; bagsBooked: number; expectedDate: string | null; advanceRequired: number; amountDeposited: number; status: string; remark: string | null; bagsArrived: number }

/** Advance booking of space before the season; the deposit is credited to the farmer's account. */
export default function Bookings() {
  const { t } = useTranslation()
  const cancel = useAction((id: number) => api.post(`/api/bookings/${id}/cancel`), 'Booking cancelled; the deposit stays on the account')
  return (
    <Register<BookingRow> title={t('nav.bookings')} subtitle="Space booked before harvest. Booking ↔ Amad shows who arrived and how much."
      url="/api/bookings" newLabel="Booking"
      statuses={[{ value: 'OPEN', label: t('status.OPEN') }, { value: 'ARRIVED', label: t('status.ARRIVED') }, { value: 'CANCELLED', label: t('status.CANCELLED') }, { value: '', label: t('common.all') }]}
      search={(r) => `${r.partyName} ${r.village} ${r.bookingNo}`}
      columns={[
        { key: 'no', header: '#', cell: (r) => r.bookingNo },
        { key: 'd', header: t('common.date'), cell: (r) => date(r.bookingDate) },
        { key: 'p', header: t('common.farmer'), cell: (r) => <span>{r.partyName}<div className="text-xs text-stone-500">{r.village}</div></span> },
        { key: 'b', header: 'Booked', align: 'right', cell: (r) => n(r.bagsBooked) },
        { key: 'a', header: 'Arrived', align: 'right', cell: (r) => <span className={Number(r.bagsArrived) < r.bagsBooked && r.status !== 'OPEN' ? 'text-amber-700' : ''}>{n(Number(r.bagsArrived))}</span> },
        { key: 'e', header: 'Expected', cell: (r) => date(r.expectedDate) },
        { key: 'req', header: 'Advance due', align: 'right', cell: (r) => rupees(r.advanceRequired) },
        { key: 'dep', header: 'Deposited', align: 'right', cell: (r) => rupees(r.amountDeposited) },
        { key: 's', header: t('common.status'), cell: (r) => <StatusBadge status={r.status} /> },
        { key: 'x', header: '', cell: (r) => r.status === 'OPEN' ? <div className="flex gap-1">
          <Link to={`/inward?booking=${r.id}&party=${r.partyId}`}><Button size="sm">Amad</Button></Link>
          <Button size="sm" variant="ghost" onClick={() => cancel.mutate(r.id)}>{t('common.cancel')}</Button></div> : null },
      ]}
      form={(close) => <BookingForm onClose={close} />} />
  )
}

function BookingForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const [party, setParty] = useState<PartyRow | null>(null)
  const [f, setF] = useState({ date: today(), bags: '', expected: '', required: '', deposited: '', mode: 'CASH', reference: '', remark: '' })
  const save = useAction(() => api.post('/api/bookings', { partyId: party!.id, date: f.date, bagsBooked: Number(f.bags), expectedDate: f.expected || null,
    advanceRequired: toPaise(f.required || '0'), amountDeposited: toPaise(f.deposited || '0'), mode: f.mode, reference: f.reference || null, remark: f.remark || null }), 'Booking saved')
  return (
    <Modal open onClose={onClose} title="Advance booking" footer={<Button disabled={!party || !f.bags} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>{t('common.save')}</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('common.farmer')} className="sm:col-span-2"><PartyPicker role="FARMER" value={party} onChange={setParty} autoFocus /></Field>
        <Field label={t('common.date')}><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Bags booked"><Input type="number" value={f.bags} onChange={(e) => setF({ ...f, bags: e.target.value })} /></Field>
        <Field label="Expected arrival"><Input type="date" value={f.expected} onChange={(e) => setF({ ...f, expected: e.target.value })} /></Field>
        <Field label="Advance required (₹)"><Input type="number" value={f.required} onChange={(e) => setF({ ...f, required: e.target.value })} /></Field>
        <Field label="Deposited now (₹)" hint="Credited to the farmer's account"><Input type="number" value={f.deposited} onChange={(e) => setF({ ...f, deposited: e.target.value })} /></Field>
        <Field label={t('common.mode')}><Select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>{['CASH', 'UPI', 'BANK', 'CHEQUE'].map((m) => <option key={m}>{m}</option>)}</Select></Field>
        <Field label={t('common.reference')}><Input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Field>
        <Field label={t('common.note')}><Input value={f.remark} onChange={(e) => setF({ ...f, remark: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}
