import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { api, qs } from '../../../lib/api'
import { useAction, useGet } from '../../../lib/hooks'
import { drcr, rupees, today, toPaise } from '../../../lib/format'
import { moneyBody, newMoney } from '../../../lib/money'
import { groupTree, SA, useChart, type Position } from '../../../lib/store-accounts'
import type { PartyRow } from '../../../lib/types'
import { Button, Card, Field, Input, Modal, PageHeader, Select, Stat } from '../../../components/ui'
import { MoneyFields } from '../../../components/MoneyFields'
import { PartyPicker } from '../../../components/pickers'

interface Voucher { id: number; voucherNo: number }

/** The owner's own money in and out, opening balances moved to capital, and dues given up as lost. */
export default function Owner() {
  const { t } = useTranslation()
  const pos = useGet<Position>(`${SA}/position${qs({ asOf: today() })}`)
  const chart = useChart()
  const opening = chart.data?.flatMap((g) => g.accounts).find((a) => a.systemKey === 'OPENING')
  const openingBalance = Number(opening?.balance ?? 0)
  const [modal, setModal] = useState<'capital' | 'drawings' | 'opening' | 'writeOff' | null>(null)
  const close = () => setModal(null)
  return (
    <>
      <PageHeader title={t('nav.owner')} subtitle={<>Each of these posts one voucher. To undo one, reverse it in the <Link to="/ledger" className="text-brand-800 underline">day book</Link>.</>} />
      {pos.data && <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Owner's capital" value={rupees(pos.data.capital)} hint="After drawings" />
        <Stat label={pos.data.surplus < 0 ? 'Deficit so far' : 'Surplus so far'} value={rupees(Math.abs(pos.data.surplus))} tone={pos.data.surplus < 0 ? 'bad' : 'good'} />
      </div>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Owner's money">
          <p className="mb-3 text-sm text-stone-600">Money the owner puts in is capital, not income. Money taken home is drawings, not an expense.</p>
          <div className="flex flex-wrap gap-2"><Button onClick={() => setModal('capital')}>Owner puts money in</Button><Button variant="secondary" onClick={() => setModal('drawings')}>Owner takes money out</Button></div>
        </Card>
        <Card title="Bad debts">
          <p className="mb-3 text-sm text-stone-600">Gives up what a party owes and books it as a loss. Their khata goes down by the same amount.</p>
          <Button variant="secondary" onClick={() => setModal('writeOff')}>Write off dues</Button>
        </Card>
        <Card title="Opening balances">
          <p className="mb-3 text-sm text-stone-600">Use once, after every opening balance is entered. What is left in Opening Balances is the owner's capital and moves there.{opening && <> It now holds <b>{drcr(openingBalance)}</b>.</>}</p>
          <Button variant="secondary" disabled={!opening || openingBalance === 0} onClick={() => setModal('opening')}>Move to capital</Button>
        </Card>
      </div>
      {(modal === 'capital' || modal === 'drawings') && <OwnerMoney kind={modal} onClose={close} />}
      {modal === 'opening' && <OpeningToCapital balance={openingBalance} onClose={close} />}
      {modal === 'writeOff' && <WriteOff onClose={close} />}
    </>
  )
}

function OwnerMoney({ kind, onClose }: { kind: 'capital' | 'drawings'; onClose: () => void }) {
  const into = kind === 'capital'
  const chart = useChart()
  const partners = groupTree(chart.data ?? [], 'CAPITAL').flatMap((g) => g.accounts).filter((a) => a.kind === 'CAPITAL' && !a.systemKey && a.active)
  const [amount, setAmount] = useState('')
  const [ownerAccountId, setOwner] = useState('')
  const [narration, setNarration] = useState('')
  const [money, setMoney] = useState(() => newMoney('BANK'))
  const paise = toPaise(amount)
  const go = useAction(() => api.post<Voucher>(`${SA}/${kind}`, { amount: paise, ...moneyBody(money), ownerAccountId: ownerAccountId ? Number(ownerAccountId) : null, narration: narration || null }),
    (r) => `${rupees(paise)} ${into ? 'put in' : 'taken out'} (V${r.voucherNo})`)
  return (
    <Modal open onClose={onClose} title={into ? 'Owner puts money in' : 'Owner takes money out'} footer={<Button disabled={paise <= 0 || !money.date} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Post</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Amount (₹) *"><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></Field>
        <MoneyFields value={money} onChange={setMoney} into={into} />
        {partners.length > 0 && <Field label="Partner's capital account" className="sm:col-span-2" hint="Leave as it is for a single owner"><Select value={ownerAccountId} onChange={(e) => setOwner(e.target.value)}>
          <option value="">The store's {into ? 'Capital' : 'Drawings'} account</option>{partners.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>}
        <Field label="Narration" className="sm:col-span-2"><Input value={narration} onChange={(e) => setNarration(e.target.value)} placeholder={into ? 'Capital introduced' : "Owner's drawings"} /></Field>
      </div>
    </Modal>
  )
}

function OpeningToCapital({ balance, onClose }: { balance: number; onClose: () => void }) {
  const [on, setOn] = useState(today())
  const go = useAction(() => api.post<Voucher>(`${SA}/opening-to-capital`, { date: on }), (r) => `Opening balances moved to capital (V${r.voucherNo})`)
  return (
    <Modal open onClose={onClose} title="Move opening balances to capital" footer={<Button disabled={!on} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Move {rupees(Math.abs(balance))}</Button>}>
      <p className="mb-3 text-sm">{balance < 0 ? 'What the store owned at the start was more than it owed, so capital goes up.' : 'What the store owed at the start was more than it owned, so capital goes down.'} Check first that every opening balance is entered.</p>
      <Field label="Date"><Input type="date" value={on} onChange={(e) => setOn(e.target.value)} /></Field>
    </Modal>
  )
}

function WriteOff({ onClose }: { onClose: () => void }) {
  const [who, setWho] = useState<PartyRow | null>(null)
  const [f, setF] = useState({ amount: '', date: today(), reason: '' })
  const owes = Math.max(0, Number(who?.balance ?? 0))
  const paise = f.amount.trim() ? toPaise(f.amount) : owes
  const over = !!who && paise > owes
  const go = useAction(() => api.post<Voucher>(`${SA}/write-offs`, { partyId: who!.id, amount: f.amount.trim() ? paise : null, date: f.date, reason: f.reason.trim() }), (r) => `${rupees(paise)} written off (V${r.voucherNo})`)
  return (
    <Modal open onClose={onClose} title="Write off dues" footer={<Button variant="danger" disabled={!who || paise <= 0 || over || !f.date || !f.reason.trim()} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Write off {who && !over && paise > 0 ? rupees(paise) : ''}</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Party *" className="sm:col-span-2" hint={who ? owes ? `Owes ${rupees(owes, true)}` : 'Owes the store nothing' : undefined}><PartyPicker value={who} onChange={setWho} autoFocus /></Field>
        <Field label="Amount (₹)" hint="Empty = all they owe" error={over && owes > 0 ? `They owe ${rupees(owes, true)}` : undefined}><Input inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        <Field label="Date"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Reason *" className="sm:col-span-2"><Input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="Shop closed, not traceable" /></Field>
      </div>
    </Modal>
  )
}
