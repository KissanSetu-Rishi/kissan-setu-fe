import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { api, qs } from '../../lib/api'
import { useAction, useGet } from '../../lib/hooks'
import type { Page, Party, PartyRow, PaymentRow } from '../../lib/types'
import { date, rupees, truthy } from '../../lib/format'
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Modal, PageHeader, Pager, Table, Tabs } from '../../components/ui'
import { PartyPicker } from '../../components/pickers'
import { PaymentModal } from './PartyDetail'

export default function Payments() {
  const { t } = useTranslation()
  const [direction, setDirection] = useState<'IN' | 'OUT' | ''>('')
  const [page, setPage] = useState(0)
  const [picking, setPicking] = useState(false)
  const [who, setWho] = useState<PartyRow | null>(null)
  const [reversing, setReversing] = useState<PaymentRow | null>(null)
  const party = useGet<Party>(who ? `/api/parties/${who.id}` : null)
  const list = useGet<Page<PaymentRow>>(`/api/payments${qs({ direction, page, size: 50 })}`)
  return (
    <>
      <PageHeader title={t('nav.payments')} subtitle="Receipts from parties and payouts to them. Cash posts to Cash A/c; UPI, bank and cheque to Bank A/c."
        actions={<Button onClick={() => setPicking(true)}>+ Record payment</Button>} />
      <Tabs value={direction} onChange={(d) => { setDirection(d); setPage(0) }} items={[{ value: '', label: t('common.all') }, { value: 'IN', label: 'Received' }, { value: 'OUT', label: 'Paid out' }]} />
      <Card pad={false}>
        {list.isLoading ? <Loading /> : list.error ? <div className="p-4"><ErrorBox error={list.error} /></div> : <>
          <Table rows={list.data!.content} rowKey={(p) => p.id} columns={[
            { key: 'n', header: 'Receipt', cell: (p) => p.receiptNo },
            { key: 'd', header: t('common.date'), cell: (p) => date(p.payDate) },
            { key: 'p', header: t('common.party'), cell: (p) => <span>{p.partyName}<div className="text-xs text-stone-500">{p.partyRole}</div></span> },
            { key: 'dir', header: '', cell: (p) => <Badge tone={p.direction === 'IN' ? 'IN' : 'OUT_PAY'}>{p.direction === 'IN' ? 'Received' : 'Paid'}</Badge> },
            { key: 'm', header: t('common.mode'), cell: (p) => <span>{p.mode}<div className="text-xs text-stone-500">{p.reference}</div></span> },
            { key: 'a', header: t('common.amount'), align: 'right', cell: (p) => <span className={truthy(p.reversed) ? 'line-through' : ''}>{rupees(p.amount)}</span> },
            { key: 'nar', header: t('common.narration'), cell: (p) => <span className="text-xs text-stone-600">{p.narration}</span> },
            { key: 'x', header: '', cell: (p) => truthy(p.reversed) ? <Badge tone="CANCELLED">reversed</Badge> : <Button size="sm" variant="ghost" onClick={() => setReversing(p)}>Reverse</Button> },
          ]} />
          <Pager page={page} size={50} total={list.data!.total} onPage={setPage} />
        </>}
      </Card>
      {picking && !party.data && (
        <Modal open onClose={() => setPicking(false)} title="Record payment: choose party"><PartyPicker value={who} onChange={setWho} autoFocus /></Modal>
      )}
      {picking && party.data && <PaymentModal party={party.data} onClose={() => { setPicking(false); setWho(null) }} />}
      {reversing && <ReverseModal entryId={reversing.ledgerEntryId} label={`receipt ${reversing.receiptNo} (${rupees(reversing.amount)})`} onClose={() => setReversing(null)} />}
    </>
  )
}

export function ReverseModal({ entryId, label, onClose, children }: { entryId: number; label: string; onClose: () => void; children?: ReactNode }) {
  const [reason, setReason] = useState('')
  const go = useAction(() => api.post(`/api/ledger/entries/${entryId}/reverse`, { reason }), 'Reversal posted')
  return (
    <Modal open onClose={onClose} title={`Reverse ${label}?`} footer={<Button variant="danger" disabled={!reason} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Post reversal</Button>}>
      <p className="mb-3 text-sm">Nothing is deleted: a mirror-image voucher is posted and both stay in the books.</p>
      {children}
      <Field label="Reason *"><Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></Field>
    </Modal>
  )
}
