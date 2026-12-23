import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { api } from '../../../lib/api'
import { useAction, useGet } from '../../../lib/hooks'
import { date, drcr, rupees, today, toPaise } from '../../../lib/format'
import { moneyBody, newMoney } from '../../../lib/money'
import { bp, percent, SA, type StoreLoan } from '../../../lib/store-accounts'
import type { Statement } from '../../../lib/types'
import { Button, Card, ErrorBox, Field, Input, KV, Loading, Modal, PageHeader, Select, Stat, StatusBadge, Table } from '../../../components/ui'
import { MoneyFields } from '../../../components/MoneyFields'
import { HeadSelect, UndoModal } from './common'

const KIND: Record<StoreLoan['kind'], string> = { TERM: 'Term loan', CASH_CREDIT: 'Cash credit', UNSECURED: 'Unsecured' }

/** Loans the store takes from banks and others. Peshgi given to farmers is a different thing and lives under Peshgi. */
export default function StoreLoans() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const q = useGet<StoreLoan[]>(`${SA}/loans`)
  const [adding, setAdding] = useState(false)
  const open = (q.data ?? []).filter((l) => l.status === 'OPEN')
  const sum = (k: 'principal' | 'interestDue' | 'interestNotBooked' | 'owed') => rupees(open.reduce((s, l) => s + l[k], 0))
  return (
    <>
      <PageHeader title={t('nav.storeLoans')} subtitle="Money the store owes banks and other lenders. Peshgi given to farmers is under Peshgi."
        actions={<Button onClick={() => setAdding(true)}>+ Loan</Button>} />
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : <>
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Owed in all" value={sum('owed')} />
          <Stat label="Principal" value={sum('principal')} />
          <Stat label="Interest due" value={sum('interestDue')} hint="Booked, not yet paid" tone="warn" />
          <Stat label="Interest not booked" value={sum('interestNotBooked')} hint="Up to today" />
        </div>
        <Card pad={false}>
          <Table rows={q.data!} rowKey={(l) => l.id} onRowClick={(l) => nav(`/accounts/loans/${l.id}`)} columns={[
            { key: 'n', header: '#', cell: (l) => l.loanNo },
            { key: 'l', header: 'Lender', cell: (l) => <span><Link to={`/accounts/loans/${l.id}`} className="font-medium text-brand-800" onClick={(e) => e.stopPropagation()}>{l.lender}</Link><div className="text-xs text-stone-500">{KIND[l.kind]}{l.reference && ` · ${l.reference}`}</div></span> },
            { key: 'r', header: 'Rate / year', align: 'right', cell: (l) => percent(l.rateBpYearly) },
            { key: 'p', header: 'Principal', align: 'right', cell: (l) => rupees(l.principal) },
            { key: 'i', header: 'Interest due', align: 'right', cell: (l) => rupees(l.interestDue) },
            { key: 'u', header: 'Not booked', align: 'right', cell: (l) => rupees(l.interestNotBooked) },
            { key: 'o', header: 'Owed', align: 'right', cell: (l) => <b>{rupees(l.owed)}</b> },
            { key: 's', header: t('common.status'), cell: (l) => <StatusBadge status={l.status} /> },
          ]} />
        </Card>
      </>}
      {adding && <NewLoan onClose={() => setAdding(false)} onSaved={(id) => nav(`/accounts/loans/${id}`)} />}
    </>
  )
}

type Start = 'NEW' | 'OPENING' | 'BOOKED'

function NewLoan({ onClose, onSaved }: { onClose: () => void; onSaved: (id: number) => void }) {
  const [start, setStart] = useState<Start>('NEW')
  const [f, setF] = useState({ lender: '', kind: 'TERM', reference: '', startDate: today(), sanctioned: '', rate: '', amount: '', interestFrom: '', accountId: '' as number | '', remark: '' })
  const [money, setMoney] = useState(() => newMoney('BANK'))
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p })
  const paise = toPaise(f.amount)
  const limit = toPaise(f.sanctioned)
  const over = start === 'NEW' && limit > 0 && paise > limit
  const badRate = bp(f.rate) < 0 || bp(f.rate) > 10_000
  const save = useAction(() => api.post<{ id: number; loanNo: number }>(`${SA}/loans`, {
    lender: f.lender.trim(), kind: f.kind, reference: f.reference || null, startDate: f.startDate || null, sanctioned: f.sanctioned ? limit : null, rateBpYearly: bp(f.rate), remark: f.remark || null,
    ...(start === 'NEW' ? { drawn: paise > 0 ? paise : null, mode: money.mode, moneyAccountId: money.moneyAccountId || null }
      : { interestFrom: f.interestFrom || null, ...(start === 'OPENING' ? { openingBalance: paise } : { accountId: f.accountId }) }),
  }), (r) => `Loan #${r.loanNo} added`)
  const ready = f.lender.trim() && !over && !badRate && paise >= 0 && (start !== 'OPENING' || paise > 0) && (start !== 'BOOKED' || f.accountId)
  return (
    <Modal open wide onClose={onClose} title="Loan the store takes"
      footer={<Button disabled={!ready} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: (r) => { onClose(); onSaved(r.id) } })}>Add loan</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="This loan is" className="sm:col-span-2"><Select value={start} onChange={(e) => setStart(e.target.value as Start)}>
          <option value="NEW">New: the money comes in now, or will be drawn later</option>
          <option value="OPENING">Older: taken before these books began</option>
          <option value="BOOKED">Already in the ledger: only list it here</option>
        </Select></Field>
        <Field label="Lender *"><Input value={f.lender} onChange={(e) => set({ lender: e.target.value })} placeholder="State Bank of India" autoFocus /></Field>
        <Field label="Kind"><Select value={f.kind} onChange={(e) => set({ kind: e.target.value })}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Loan / account no."><Input value={f.reference} onChange={(e) => set({ reference: e.target.value })} /></Field>
        <Field label="Interest % per year" error={badRate ? 'Between 0 and 100' : undefined}><Input inputMode="decimal" value={f.rate} onChange={(e) => set({ rate: e.target.value })} /></Field>
        <Field label="Sanctioned limit (₹)" hint="Empty = no limit is checked"><Input inputMode="decimal" value={f.sanctioned} onChange={(e) => set({ sanctioned: e.target.value })} /></Field>
        <Field label={start === 'OPENING' ? 'In the books from' : 'Start date'} hint={start === 'OPENING' ? 'The opening balance is posted on this day' : undefined}><Input type="date" value={f.startDate} onChange={(e) => set({ startDate: e.target.value })} /></Field>
        {start === 'NEW' && <>
          <Field label="Received now (₹)" hint="Empty = nothing drawn yet" error={over ? 'More than the sanctioned limit' : undefined}><Input inputMode="decimal" value={f.amount} onChange={(e) => set({ amount: e.target.value })} /></Field>
          {paise > 0 && <MoneyFields noDate into value={money} onChange={setMoney} />}
        </>}
        {start === 'OPENING' && <Field label="Principal owed then (₹) *"><Input inputMode="decimal" value={f.amount} onChange={(e) => set({ amount: e.target.value })} /></Field>}
        {start === 'BOOKED' && <Field label="Its ledger *" hint="Its balance is taken as the principal"><HeadSelect noNew use="LOAN" value={f.accountId} onChange={(accountId) => set({ accountId })} /></Field>}
        {start !== 'NEW' && <Field label="Interest is paid up to" hint="Interest counts from here. Empty = the start date"><Input type="date" value={f.interestFrom} onChange={(e) => set({ interestFrom: e.target.value })} /></Field>}
        <Field label="Remark" className="sm:col-span-2"><Input value={f.remark} onChange={(e) => set({ remark: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

/** One loan: what is owed, and drawing, interest, repayment, undo and closing. */
export function StoreLoanPage() {
  const { id } = useParams()
  const { t } = useTranslation()
  const q = useGet<StoreLoan[]>(`${SA}/loans`)
  const l = q.data?.find((x) => x.id === Number(id))
  const st = useGet<Statement>(l ? `/api/accounts/${l.accountId}/statement` : null)
  const [modal, setModal] = useState<'draw' | 'repay' | 'interest' | 'undo' | 'close' | null>(null)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  if (!l) return <ErrorBox error="This loan was not found." />
  const close = () => setModal(null)
  const open = l.status === 'OPEN'
  return (
    <>
      <PageHeader title={<span className="flex items-center gap-2">{l.lender} · loan #{l.loanNo} <StatusBadge status={l.status} /></span>}
        subtitle={<><Link className="text-brand-800" to="/accounts/loans">{t('nav.storeLoans')}</Link> · {KIND[l.kind]}{l.reference && ` · ${l.reference}`}</>}
        actions={open && <>
          <Button variant="secondary" onClick={() => setModal('undo')}>Undo last entry</Button>
          <Button variant="secondary" disabled={l.owed !== 0} title={l.owed !== 0 ? 'Only when nothing is owed' : undefined} onClick={() => setModal('close')}>Close loan</Button>
          <Button variant="secondary" onClick={() => setModal('interest')}>Book interest</Button>
          <Button variant="secondary" onClick={() => setModal('draw')}>Draw money</Button>
          <Button disabled={l.owed <= 0} onClick={() => setModal('repay')}>Repay</Button></>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Owed" value={rupees(l.owed)} />
        <Stat label="Principal" value={rupees(l.principal)} hint={l.sanctioned ? `of ${rupees(l.sanctioned)} sanctioned` : undefined} />
        <Stat label="Interest due" value={rupees(l.interestDue)} hint="Booked, not yet paid" />
        <Stat label="Interest not booked" value={rupees(l.interestNotBooked)} hint={open ? `Since ${date(l.interestThrough)}` : undefined} />
      </div>
      <Card title="Details"><KV items={[['Rate per year', percent(l.rateBpYearly)], ['Started', date(l.startDate)], ['Interest booked up to', date(l.interestThrough)],
        ...(l.closedOn ? [['Closed on', date(l.closedOn)] as [string, string]] : []), ...(l.remark ? [['Remark', l.remark] as [string, string]] : [])]} /></Card>
      <Card title="Principal ledger" pad={false} className="mt-4">
        {st.isLoading ? <Loading /> : st.error ? <div className="p-4"><ErrorBox error={st.error} /></div> : <Table dense rows={st.data?.lines ?? []} rowKey={(x) => `${x.entryId}-${x.balance}`} columns={[
          { key: 'd', header: t('common.date'), cell: (x) => date(x.date) },
          { key: 'v', header: 'Voucher', cell: (x) => <span className="text-xs text-stone-500">{x.voucherType} {x.voucherNo}</span> },
          { key: 'n', header: t('common.narration'), cell: (x) => x.narration },
          { key: 'r', header: 'Repaid', align: 'right', cell: (x) => x.debit ? rupees(x.debit) : '' },
          { key: 'w', header: 'Drawn', align: 'right', cell: (x) => x.credit ? rupees(x.credit) : '' },
          { key: 'b', header: t('common.balance'), align: 'right', cell: (x) => drcr(x.balance) },
        ]} />}
      </Card>
      {(modal === 'draw' || modal === 'repay') && <LoanMoney loan={l} repay={modal === 'repay'} onClose={close} />}
      {modal === 'interest' && <BookInterest loan={l} onClose={close} />}
      {modal === 'close' && <CloseLoan loan={l} onClose={close} />}
      {modal === 'undo' && <UndoModal noDate title="Undo the last entry on this loan?" path={`${SA}/loans/${l.id}/undo`} done="Last entry undone" action="Undo" onClose={close}>
        <p>Takes back the latest drawing, interest or repayment, on its own date. A repayment can post interest and payment as two entries, so undoing it fully can take two rounds.</p></UndoModal>}
    </>
  )
}

function LoanMoney({ loan, repay, onClose }: { loan: StoreLoan; repay: boolean; onClose: () => void }) {
  const [amount, setAmount] = useState('')
  const [interest, setInterest] = useState('')
  const [money, setMoney] = useState(() => newMoney('BANK'))
  const paise = toPaise(amount)
  const early = money.date < loan.interestThrough
  const left = loan.sanctioned > 0 ? Math.max(0, loan.sanctioned - loan.principal) : null
  const over = !repay && left !== null && paise > left
  const go = useAction(() => api.post(`${SA}/loans/${loan.id}/${repay ? 'repay' : 'draw'}`, { amount: paise, ...moneyBody(money), ...(repay ? { interest: interest.trim() ? toPaise(interest) : null } : {}) }),
    `${rupees(paise)} ${repay ? 'repaid to' : 'drawn from'} ${loan.lender}`)
  return (
    <Modal open onClose={onClose} title={`${repay ? 'Repay' : 'Draw from'} ${loan.lender}`}
      footer={<Button disabled={paise <= 0 || over || early || toPaise(interest) < 0} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>{repay ? 'Repay' : 'Draw'} {paise > 0 ? rupees(paise) : ''}</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Amount (₹)" error={over ? `Only ${rupees(left)} more is allowed` : undefined}
          hint={repay ? `${rupees(loan.owed, true)} is owed today, with interest` : left !== null ? `${rupees(left)} of the limit is free` : undefined}><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></Field>
        <MoneyFields value={money} onChange={setMoney} minDate={loan.interestThrough} into={!repay} />
        {repay && <Field label="Interest since the last booking (₹)" className="sm:col-span-2" hint="The lender's own figure, if you have it. Empty = worked out from the rate"><Input inputMode="decimal" value={interest} onChange={(e) => setInterest(e.target.value)} /></Field>}
      </div>
      {repay && <p className="mt-3 text-xs text-stone-500">Interest up to this day is paid first, and the rest comes off the principal.</p>}
      {early && <p className="mt-3 text-sm text-red-700">Interest is booked up to {date(loan.interestThrough)}; use that day or later.</p>}
    </Modal>
  )
}

function BookInterest({ loan, onClose }: { loan: StoreLoan; onClose: () => void }) {
  const [upTo, setUpTo] = useState(today())
  const [amount, setAmount] = useState('')
  const go = useAction(() => api.post<{ interest: number }>(`${SA}/loans/${loan.id}/interest`, { upTo, amount: amount.trim() ? toPaise(amount) : null }),
    (r) => (r.interest ? `Interest of ${rupees(r.interest, true)} booked` : 'No interest for this period'))
  return (
    <Modal open onClose={onClose} title={`Interest · ${loan.lender}`}
      footer={<Button disabled={!upTo || upTo < loan.interestThrough || toPaise(amount) < 0} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Book interest</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Up to" hint={`Booked up to ${date(loan.interestThrough)}`}><Input type="date" min={loan.interestThrough} value={upTo} onChange={(e) => setUpTo(e.target.value)} /></Field>
        <Field label="Interest (₹)" hint={`Empty = worked out from the rate${upTo === today() ? `, ${rupees(loan.interestNotBooked, true)}` : ''}`}><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></Field>
      </div>
      <p className="mt-3 text-xs text-stone-500">Simple interest on each day's balance over 365 days. If the bank's statement says otherwise, enter the bank's figure.</p>
    </Modal>
  )
}

function CloseLoan({ loan, onClose }: { loan: StoreLoan; onClose: () => void }) {
  const [on, setOn] = useState(today())
  const go = useAction(() => api.post(`${SA}/loans/${loan.id}/close`, { date: on }), `Loan #${loan.loanNo} closed`)
  return (
    <Modal open onClose={onClose} title={`Close loan #${loan.loanNo}?`} footer={<Button disabled={!on} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Close loan</Button>}>
      <Field label="Closed on" hint="A closed loan takes no more entries."><Input type="date" min={loan.interestThrough} value={on} onChange={(e) => setOn(e.target.value)} /></Field>
    </Modal>
  )
}
