import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { qs } from '../../../lib/api'
import { useGet } from '../../../lib/hooks'
import { date, rupees } from '../../../lib/format'
import { useMe } from '../../../lib/permissions'
import { BILL_ROLES } from '../../../lib/party-roles'
import { SA, type BillKind, type BillRow, type PartyAgeing } from '../../../lib/store-accounts'
import type { Party, PartyRow } from '../../../lib/types'
import { Button, Card, ErrorBox, Loading, Modal, PageHeader, Stat, StatusBadge, Table, Tabs } from '../../../components/ui'
import { PartyPicker } from '../../../components/pickers'
import { PaymentModal } from '../PartyDetail'
import { BillForm } from './BillForm'

type Filter = 'UNPAID' | 'OVERDUE' | 'PAID' | 'CANCELLED' | ''

/** Supplier bills (what the store owes) and store invoices (what it is owed): same document, opposite direction. */
export default function Bills({ kind }: { kind: BillKind }) {
  const bill = kind === 'BILL'
  const { t } = useTranslation()
  const nav = useNavigate()
  const { can } = useMe()
  const [sp, setSp] = useSearchParams()
  const state = (sp.get('state') ?? 'UNPAID') as Filter
  const partyId = sp.get('partyId')
  const base = bill ? '/accounts/bills' : '/accounts/invoices'
  const list = useGet<BillRow[]>(`${SA}/${bill ? 'bills' : 'invoices'}${qs({ state, partyId })}`)
  const age = useGet<PartyAgeing>(`${SA}/ageing/${bill ? 'creditors' : 'debtors'}`)
  const party = useGet<Party>(partyId ? `/api/parties/${partyId}` : null)
  const [adding, setAdding] = useState(false)
  const [advance, setAdvance] = useState(false)
  const filter = (next: { state?: string; partyId?: string }) => setSp({ state, ...(partyId ? { partyId } : {}), ...next })
  const rows = list.data ?? []
  const sum = (k: 'net' | 'paid' | 'outstanding') => rowsTotal(rows, k)
  return (
    <>
      <PageHeader title={t(bill ? 'nav.storeBills' : 'nav.storeInvoices')}
        subtitle={bill ? "What the store buys on credit. The cost is booked on the bill's date and the supplier is owed until it is paid."
          : "What the store sells apart from rent and mandi trade, such as scrap or space. Farmers' and traders' dues stay in their khata."}
        actions={<>
          {can('CASH') && <Button variant="secondary" onClick={() => setAdvance(true)}>{bill ? 'Advance paid' : 'Advance received'}</Button>}
          <Button onClick={() => setAdding(true)}>+ {bill ? 'Supplier bill' : 'Invoice'}</Button></>} />
      {age.data && (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label={bill ? 'To pay' : 'To receive'} value={rupees(age.data.total)} />
          <Stat label="Overdue" value={rupees(age.data.overdue)} tone={age.data.overdue ? 'bad' : 'good'} />
        </div>
      )}
      <Tabs value={state} onChange={(s) => filter({ state: s })} items={[
        { value: 'UNPAID', label: 'Unpaid' }, { value: 'OVERDUE', label: t('status.OVERDUE') }, { value: 'PAID', label: t('status.PAID') },
        { value: 'CANCELLED', label: t('status.CANCELLED') }, { value: '', label: t('common.all') }]} />
      <Card pad={false}>
        <div className="border-b border-stone-100 p-3"><div className="max-w-sm">
          <PartyPicker roles={BILL_ROLES} value={partyId ? party.data ?? null : null} placeholder={bill ? 'Any supplier' : 'Any customer'}
            onChange={(p) => { if (p) filter({ partyId: String(p.id) }); else setSp({ state }) }} /></div></div>
        {list.isLoading ? <Loading /> : list.error ? <div className="p-4"><ErrorBox error={list.error} /></div> : (
          <Table rows={rows} rowKey={(b) => b.id} onRowClick={(b) => nav(`${base}/${b.id}`)} columns={[
            { key: 'n', header: 'No.', cell: (b) => <Link to={`${base}/${b.id}`} className="font-medium text-brand-800" onClick={(e) => e.stopPropagation()}>{docNo(b)}</Link> },
            { key: 'p', header: bill ? 'Supplier' : 'Customer', cell: (b) => <span>{b.partyName}{b.partyRef && <div className="text-xs text-stone-500">{b.partyRef}</div>}</span> },
            { key: 'd', header: t('common.date'), cell: (b) => date(b.billDate) },
            { key: 'du', header: 'Due on', cell: (b) => <span className={b.state === 'OVERDUE' ? 'text-red-700' : ''}>{date(b.dueDate)}</span> },
            { key: 'net', header: bill ? 'To pay (net)' : 'To receive (net)', align: 'right', cell: (b) => rupees(b.net) },
            { key: 'pd', header: bill ? 'Paid' : 'Received', align: 'right', cell: (b) => rupees(b.paid) },
            { key: 'o', header: 'Outstanding', align: 'right', cell: (b) => <b>{b.state === 'CANCELLED' ? '—' : rupees(b.outstanding)}</b> },
            { key: 's', header: t('common.status'), cell: (b) => <StatusBadge status={b.state} /> },
          ]} footer={state !== 'CANCELLED' && <tr><td className="px-3 py-2" colSpan={4}>{t('common.total')}</td>
            <td className="num px-3 text-right">{rupees(sum('net'))}</td><td className="num px-3 text-right">{rupees(sum('paid'))}</td><td className="num px-3 text-right">{rupees(sum('outstanding'))}</td><td /></tr>} />
        )}
      </Card>
      {adding && <BillForm kind={kind} party={party.data} onClose={() => setAdding(false)} onSaved={(id) => nav(`${base}/${id}`)} />}
      {advance && <AdvanceModal kind={kind} onClose={() => setAdvance(false)} />}
    </>
  )
}

const docNo = (b: BillRow) => (b.kind === 'INVOICE' ? `S${b.docNo}` : `#${b.docNo}`)
const rowsTotal = (rows: BillRow[], k: 'net' | 'paid' | 'outstanding') => rows.reduce((s, b) => s + (b.state === 'CANCELLED' ? 0 : b[k]), 0)

/** Money that moves before the bill comes. It is an ordinary payment; the bill's own page uses it up later. */
function AdvanceModal({ kind, onClose }: { kind: BillKind; onClose: () => void }) {
  const [who, setWho] = useState<PartyRow | null>(null)
  const party = useGet<Party>(who ? `/api/parties/${who.id}` : null)
  if (party.data) return <PaymentModal party={party.data} direction={kind === 'BILL' ? 'OUT' : 'IN'} onClose={onClose} />
  return (
    <Modal open onClose={onClose} title={kind === 'BILL' ? 'Advance paid: choose supplier' : 'Advance received: choose customer'}>
      {/* Money given to an employee counts against salary, not against a bill. */}
      <PartyPicker roles={BILL_ROLES.filter((r) => r !== 'EMPLOYEE')} value={who} onChange={setWho} autoFocus />
      <p className="mt-3 text-sm text-stone-500">When the bill arrives, open it and choose "Use advance".</p>
      <div className="h-40" />
    </Modal>
  )
}

