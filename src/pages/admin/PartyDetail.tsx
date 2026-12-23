import { PartyBanks } from './books/Neft'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { KeyRound, Printer } from 'lucide-react'
import { api, qs } from '../../lib/api'
import { useAction, useGet } from '../../lib/hooks'
import { moneyBody, newMoney } from '../../lib/money'
import { useMe } from '../../lib/permissions'
import { PARTY_ROLES, type PartyRole } from '../../lib/party-roles'
import type { Hisaab, LoanRow, LotRow, Page, Party, SaleRow } from '../../lib/types'
import { date, drcr, location, n, rupees, today, toPaise } from '../../lib/format'
import { Badge, Button, Card, ErrorBox, Field, Input, KV, Loading, Modal, PageHeader, Select, StatusBadge, Table, Tabs } from '../../components/ui'
import { MoneyFields } from '../../components/MoneyFields'
import { PartyForm } from './Parties'
import { StatementView } from '../shared/StatementView'
import { HisaabCard } from '../shared/HisaabCard'

export default function PartyDetail() {
  const { id } = useParams()
  const { t } = useTranslation()
  const party = useGet<Party>(`/api/parties/${id}`)
  const [tab, setTab] = useState<'statement' | 'lots' | 'sales' | 'loans'>('statement')
  const [modal, setModal] = useState<'edit' | 'pay' | 'loan' | 'settle' | 'login' | null>(null)
  const hisaab = useGet<Hisaab>(`/api/settlements/${id}`)
  const { can } = useMe()
  if (party.isLoading) return <Loading />
  if (party.error) return <ErrorBox error={party.error} />
  const p = party.data!
  const farmer = p.role === 'FARMER'
  const merchant = p.role === 'MERCHANT'
  const supplier = p.role === 'SUPPLIER'
  const storeSide = supplier || p.role === 'EMPLOYEE'

  return (
    <>
      <PageHeader title={<span>{p.name} <span className="text-base font-normal text-stone-500">· {p.code}</span></span>}
        subtitle={[PARTY_ROLES[p.role as PartyRole] ?? p.role, p.fatherName && `S/o ${p.fatherName}`, p.village, p.phone].filter(Boolean).join(' · ')}
        actions={<>
          <Button variant="secondary" onClick={() => setModal('edit')}>{t('common.edit')}</Button>
          {(farmer || merchant) && <Button variant="secondary" onClick={() => setModal('login')}><KeyRound className="size-4" /> App login</Button>}
          <Button variant="secondary" onClick={() => setModal('pay')}>Payment</Button>
          {farmer && <Button variant="secondary" onClick={() => setModal('loan')}>Peshgi</Button>}
          {!storeSide && <a href={`/print/${farmer ? 'kisan-parcha' : 'vyapari-parcha'}/${p.id}`} target="_blank" rel="noreferrer"><Button variant="secondary"><Printer className="size-4" /> {farmer ? 'Kisan parcha' : 'Vyapari parcha'}</Button></a>}
          {farmer && <Button onClick={() => setModal('settle')}>Hisaab / settle</Button>}
        </>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-1">{hisaab.data && (storeSide ? (
          <Card title="Khata">
            <div className="num text-2xl font-semibold">{rupees(Math.abs(hisaab.data.ledgerBalance))}</div>
            <div className="text-sm text-stone-500">{hisaab.data.ledgerBalance > 0 ? 'with them as an advance, or owed to the store' : hisaab.data.ledgerBalance < 0 ? 'the store owes them' : 'settled'}</div>
            {can('ACCOUNTS') && <Link className="mt-3 block text-sm text-brand-800 underline" to={supplier ? `/accounts/bills?state=&partyId=${p.id}` : '/accounts/salaries'}>{supplier ? 'Their bills' : 'Salary slips'}</Link>}
          </Card>) : <HisaabCard h={hisaab.data} />)}</div>
        <div className="space-y-4 lg:col-span-2">
          <Card title="Details">
            <KV items={[['Phone', p.phone ?? '—'], ['Village', p.village ?? '—'], ['Post', p.post ?? '—'], ['District', p.district ?? '—'], ['PAN', p.pan ?? '—'],
              ...(merchant || supplier ? [['Firm / contact', p.firmName ?? '—'], ['GSTIN', p.gstin ?? '—']] as [string, string][] : []),
              ...(supplier ? [['State', p.state ?? '—']] as [string, string][] : [])]} />
          </Card>
          <PartyBanks partyId={p.id} />
        </div>
      </div>
      <div className="mt-4">
        <Tabs value={tab} onChange={setTab} items={[{ value: 'statement', label: t('nav.statement') },
          ...(storeSide ? [] : [{ value: 'lots' as const, label: t('nav.lots') }, { value: 'sales' as const, label: t('nav.sales') }]), ...(farmer ? [{ value: 'loans' as const, label: t('nav.loans') }] : [])]} />
        {tab === 'statement' && <Card pad={false} actions={<a href={`/print/statement/${p.id}`} target="_blank" rel="noreferrer"><Button size="sm" variant="secondary"><Printer className="size-4" /> {t('common.print')}</Button></a>} title={t('nav.statement')}><StatementView partyId={p.id} /></Card>}
        {tab === 'lots' && <PartyLots partyId={p.id} />}
        {tab === 'sales' && <PartySales partyId={p.id} />}
        {tab === 'loans' && <PartyLoans partyId={p.id} />}
      </div>
      {modal === 'edit' && <PartyForm initial={p} onClose={() => setModal(null)} />}
      {modal === 'pay' && <PaymentModal party={p} hisaab={hisaab.data} onClose={() => setModal(null)} />}
      {modal === 'loan' && <LoanModal party={p} onClose={() => setModal(null)} />}
      {modal === 'settle' && hisaab.data && <SettleModal party={p} onClose={() => setModal(null)} />}
      {modal === 'login' && <LoginModal party={p} onClose={() => setModal(null)} />}
    </>
  )
}

function PartyLots({ partyId }: { partyId: number }) {
  const { t } = useTranslation()
  const q = useGet<Page<LotRow>>(`/api/lots${qs({ ownerId: partyId, size: 200 })}`)
  return (
    <Card pad={false}>
      {q.isLoading ? <Loading /> : <Table rows={q.data?.content ?? []} rowKey={(l) => l.id} columns={[
        { key: 'n', header: t('common.lot'), cell: (l) => <Link className="font-medium text-brand-800" to={`/lots/${l.id}`}>{l.lotNo}</Link> },
        { key: 'd', header: t('common.date'), cell: (l) => date(l.inwardDate) },
        { key: 'v', header: t('common.variety'), cell: (l) => l.variety ?? '—' },
        { key: 'l', header: t('common.location'), cell: (l) => location(l) },
        { key: 'o', header: 'Owner', cell: (l) => l.ownerName },
        { key: 'i', header: 'In', align: 'right', cell: (l) => n(l.bagsIn) },
        { key: 'b', header: t('common.balance'), align: 'right', cell: (l) => <b>{n(l.balance)}</b> },
        { key: 's', header: t('common.status'), cell: (l) => <StatusBadge status={l.status} /> },
      ]} />}
    </Card>
  )
}

function PartySales({ partyId }: { partyId: number }) {
  const { t } = useTranslation()
  const q = useGet<Page<SaleRow>>(`/api/sales${qs({ partyId, size: 200 })}`)
  return (
    <Card pad={false}>
      {q.isLoading ? <Loading /> : <Table rows={q.data?.content ?? []} rowKey={(s) => s.id} columns={[
        { key: 'n', header: '#', cell: (s) => s.saudaNo },
        { key: 'd', header: t('common.date'), cell: (s) => date(s.saleDate) },
        { key: 'l', header: t('common.lot'), cell: (s) => s.lotNo },
        { key: 'se', header: 'Seller', cell: (s) => s.sellerName },
        { key: 'bu', header: 'Buyer', cell: (s) => s.buyerName },
        { key: 'b', header: t('common.bagsCap'), align: 'right', cell: (s) => n(s.bags) },
        { key: 'a', header: t('common.amount'), align: 'right', cell: (s) => rupees(s.amount) },
        { key: 'du', header: t('common.due'), align: 'right', cell: (s) => rupees(s.amountDue) },
        { key: 's', header: t('common.status'), cell: (s) => <StatusBadge status={s.status} /> },
      ]} />}
    </Card>
  )
}

function PartyLoans({ partyId }: { partyId: number }) {
  const q = useGet<LoanRow[]>(`/api/loans${qs({ partyId })}`)
  const { can } = useMe()
  const [repaying, setRepaying] = useState<LoanRow | null>(null)
  return (
    <Card pad={false}>
      {q.isLoading ? <Loading /> : q.error ? <div className="p-4"><ErrorBox error={q.error} /></div> : <LoansTable rows={q.data!} onRepay={can('CASH') ? setRepaying : undefined} />}
      {repaying && <RepayLoan loan={repaying} onClose={() => setRepaying(null)} />}
    </Card>
  )
}

export function LoansTable({ rows, onClose, onRepay }: { rows: LoanRow[]; onClose?: (l: LoanRow) => void; onRepay?: (l: LoanRow) => void }) {
  const { t } = useTranslation()
  return (
    <Table rows={rows} rowKey={(l) => l.id} columns={[
      { key: 'n', header: '#', cell: (l) => l.loanNo },
      { key: 'k', header: t('common.type'), cell: (l) => <span><Badge tone={l.kind === 'PLEDGE' ? 'CONFIRMED' : l.kind === 'BARDANA' ? 'SOLD' : undefined}>{l.kind}</Badge>{l.bankName && <div className="text-xs text-stone-500">{l.bankName} · {l.bankReceiptNo}</div>}</span> },
      { key: 'p', header: t('common.farmer'), cell: (l) => <Link to={`/parties/${l.partyId}`} className="text-brand-800">{l.partyName}</Link> },
      { key: 'l', header: t('common.lot'), cell: (l) => l.lotId ? <Link to={`/lots/${l.lotId}`} className="text-brand-800">{l.lotNo}</Link> : '—' },
      { key: 'd', header: 'Given on', cell: (l) => date(l.startDate) },
      { key: 'o', header: 'Owed', align: 'right', cell: (l) => l.status === 'OPEN'
        ? <span><b>{rupees(l.outstanding)}</b>{l.principalRepaid > 0 && <div className="whitespace-nowrap text-xs text-stone-500">of {rupees(l.principal)}</div>}</span>
        : <span className="whitespace-nowrap text-stone-500">{rupees(l.principal)} given</span> },
      { key: 'r', header: 'Rate', align: 'right', cell: (l) => `${(l.rateBpMonthly / 100).toFixed(2)}%/m` },
      { key: 'i', header: 'Interest posted', align: 'right', cell: (l) => rupees(l.interestCharged) },
      { key: 'ac', header: 'Accrued now', align: 'right', cell: (l) => rupees(l.accruedInterest) },
      { key: 's', header: t('common.status'), cell: (l) => <StatusBadge status={l.status} /> },
      ...(onClose || onRepay ? [{ key: 'x', header: '', cell: (l: LoanRow) => l.status === 'OPEN' ? <div className="flex justify-end gap-2">
        {onRepay && l.outstanding > 0 && <Button size="sm" variant="secondary" onClick={() => onRepay(l)}>Repay</Button>}
        {onClose && l.kind !== 'BARDANA' && <Button size="sm" variant="secondary" onClick={() => onClose(l)}>Close</Button>}</div> : null }] : []),
    ]} />
  )
}

/** Principal paid back on one loan. An ordinary receipt does not reduce a loan, because it does not say which loan it is for. */
export function RepayLoan({ loan, onClose }: { loan: LoanRow; onClose: () => void }) {
  const { t } = useTranslation()
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const [money, setMoney] = useState(() => newMoney('CASH'))
  const paise = toPaise(amount)
  const over = paise > loan.outstanding
  const go = useAction(() => api.post(`/api/loans/${loan.id}/repay`, { amount: paise, ...moneyBody(money), reference: reference || null }),
    `${rupees(paise)} received on peshgi #${loan.loanNo}`)
  return (
    <Modal open onClose={onClose} title={`Repay peshgi #${loan.loanNo} · ${loan.partyName}`}
      footer={<Button disabled={paise <= 0 || over || !money.date} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Receive {paise > 0 && !over ? rupees(paise) : ''}</Button>}>
      <KV items={[['Given', rupees(loan.principal)], ['Paid back', rupees(loan.principalRepaid)], ['Still owed', <b key="o">{rupees(loan.outstanding)}</b>]]} />
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label="Amount (₹)" error={over ? `Only ${rupees(loan.outstanding, true)} is left on this loan` : undefined}
          hint={<button type="button" className="text-brand-800 underline" onClick={() => setAmount(String(loan.outstanding / 100))}>All that is left</button>}>
          <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></Field>
        <MoneyFields value={money} onChange={setMoney} minDate={loan.interestThrough ?? loan.startDate} into />
        <Field label={t('common.reference')} hint="UTR / cheque no." className="sm:col-span-2"><Input value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
      </div>
      <p className="mt-3 text-xs text-stone-500">Interest up to this day is posted to the farmer's khata first and stays there to be paid. The whole amount here comes off the loan, and interest runs only on what is left.</p>
    </Modal>
  )
}

export function PaymentModal({ party, hisaab, direction, onClose }: { party: Party; hisaab?: Hisaab; direction?: 'IN' | 'OUT'; onClose: () => void }) {
  const { t } = useTranslation()
  // The store pays its suppliers and staff, also when they already hold an advance.
  const storeSide = party.role === 'SUPPLIER' || party.role === 'EMPLOYEE'
  const owes = (hisaab?.ledgerBalance ?? 0) > 0
  const [f, setF] = useState<{ direction: string; amount: string; reference: string; narration: string }>({ direction: direction ?? (!storeSide && (owes || party.role === 'MERCHANT') ? 'IN' : 'OUT'), amount: '', reference: '', narration: '' })
  const [money, setMoney] = useState(() => newMoney('CASH'))
  const save = useAction(() => api.post('/api/payments', { partyId: party.id, direction: f.direction, amount: toPaise(f.amount), ...moneyBody(money), reference: f.reference || null, narration: f.narration || null }),
    `${f.direction === 'IN' ? 'Received' : 'Paid'} ${rupees(toPaise(f.amount))}`)
  return (
    <Modal open onClose={onClose} title={`Payment · ${party.name}`} footer={<Button disabled={!f.amount} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>{t('common.save')}</Button>}>
      {hisaab && <div className="mb-3 text-sm text-stone-600">Ledger balance: <b>{drcr(hisaab.ledgerBalance)}</b></div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Direction"><Select value={f.direction} onChange={(e) => setF({ ...f, direction: e.target.value })}><option value="IN">Received from party</option><option value="OUT">Paid to party</option></Select></Field>
        <Field label="Amount (₹)"><Input type="number" min={1} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} autoFocus /></Field>
        <MoneyFields value={money} onChange={setMoney} into={f.direction === 'IN'} />
        <Field label={t('common.reference')} hint="UTR / cheque no."><Input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Field>
        <Field label={t('common.narration')}><Input value={f.narration} onChange={(e) => setF({ ...f, narration: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

export function LoanModal({ party, onClose, lotId }: { party: Party; onClose: () => void; lotId?: number }) {
  const { t } = useTranslation()
  const lots = useGet<Page<LotRow>>(`/api/lots${qs({ ownerId: party.id, inStock: true, size: 100 })}`)
  const [f, setF] = useState({ lotId: lotId ? String(lotId) : '', amount: '', date: today(), rate: '', mode: 'CASH', kind: 'CASH', bank: '', receipt: '', bankRate: '', storeLoanId: '', remark: '' })
  const pledge = f.kind === 'PLEDGE'
  // The store's own bank loans are part of its accounts, so only a login with ACCOUNTS can pick one.
  const { me, can } = useMe()
  const storeLoans = useGet<{ id: number; loanNo: number; lender: string; status: string }[]>(pledge && me && can('ACCOUNTS') ? '/api/store-accounts/loans' : null)
  const own = lots.data?.content.filter((l) => l.ownerId === party.id) ?? []
  const sel = own.find((l) => l.id === Number(f.lotId))
  const save = useAction(() => api.post('/api/loans', { partyId: party.id, lotId: f.lotId ? Number(f.lotId) : null, amount: toPaise(f.amount), date: f.date,
    rateBpMonthly: f.rate ? Math.round(Number(f.rate) * 100) : null, mode: f.mode, kind: f.kind, bankName: f.bank || null, bankReceiptNo: f.receipt || null,
    pledgedBags: pledge && sel ? sel.balance : null, pledgedWeightG: pledge && sel ? sel.weightBalanceG : null,
    bankRatePerKg: f.bankRate ? toPaise(f.bankRate) : null, ...(pledge && f.storeLoanId ? { storeLoanId: Number(f.storeLoanId) } : {}), remark: f.remark || null }), pledge ? 'Loan on amad (pledge) given' : 'Peshgi given')
  return (
    <Modal open onClose={onClose} title={`Peshgi · ${party.name}`} footer={<Button disabled={!f.amount} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Give peshgi</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Against lot (lien)" className="sm:col-span-2"><Select value={f.lotId} onChange={(e) => setF({ ...f, lotId: e.target.value })}>
          <option value="">— no lot —</option>
          {own.map((l) => <option key={l.id} value={l.id}>{l.lotNo} · {l.variety} · {n(l.balance)} bags</option>)}
        </Select></Field>
        <Field label="Amount (₹)" hint={sel && f.amount ? `${rupees(Math.round(toPaise(f.amount) / Number(sel.balance)))} per bag` : undefined}><Input type="number" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        <Field label="Interest % per month" hint="Blank = party / group / store rate"><Input type="number" step="0.05" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} /></Field>
        <Field label={t('common.type')}><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="CASH">Peshgi (cash advance)</option><option value="PLEDGE">Loan on amad (pledge to bank)</option></Select></Field>
        {pledge && <>
          {!!storeLoans.data?.some((l) => l.status === 'OPEN') && <Field label="Paid out of the store's bank loan" className="sm:col-span-2"
            hint={f.storeLoanId ? 'The bank pays the farmer directly: the store\'s loan goes up and its own cash and bank are not touched.' : 'Leave empty if the money came from the store\'s own cash or bank.'}>
            <Select value={f.storeLoanId} onChange={(e) => setF({ ...f, storeLoanId: e.target.value })}>
              <option value="">— the store's own money —</option>
              {storeLoans.data.filter((l) => l.status === 'OPEN').map((l) => <option key={l.id} value={l.id}>#{l.loanNo} · {l.lender}</option>)}
            </Select></Field>}
          <Field label="Bank"><Input value={f.bank} onChange={(e) => setF({ ...f, bank: e.target.value })} placeholder="State Bank of India, Etawah" /></Field>
          <Field label="Bank receipt no."><Input value={f.receipt} onChange={(e) => setF({ ...f, receipt: e.target.value })} /></Field>
          <Field label="Bank rate ₹/kg"><Input type="number" step="0.01" value={f.bankRate} onChange={(e) => setF({ ...f, bankRate: e.target.value })} /></Field>
        </>}
        <Field label={t('common.date')}><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        {!(pledge && f.storeLoanId) && <Field label={t('common.mode')}><Select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>{['CASH', 'BANK', 'UPI'].map((m) => <option key={m}>{m}</option>)}</Select></Field>}
      </div>
    </Modal>
  )
}

function SettleModal({ party, onClose }: { party: Party; onClose: () => void }) {
  const [asOf, setAsOf] = useState(today())
  const [mode, setMode] = useState('BANK')
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const preview = useGet<Hisaab>(`/api/settlements/${party.id}?asOf=${asOf}`)
  const settle = useAction((payout: boolean) => api.post<Hisaab>(`/api/settlements/${party.id}`, {
    asOf, payoutMode: payout ? mode : null, payoutAmount: payout && amount ? toPaise(amount) : null, reference: reference || null,
  }), (r) => `Hisaab posted: ${r.rentBillsPosted} rent bill(s), ${r.loansClosed} loan(s) closed${r.payoutAmount ? `, paid ${rupees(r.payoutAmount)}` : ''}`)
  const h = preview.data
  return (
    <Modal open onClose={onClose} wide title={`Hisaab · ${party.name}`} footer={<>
      <Button variant="secondary" loading={settle.isPending} onClick={() => settle.mutate(false, { onSuccess: onClose })}>Post rent & interest only</Button>
      <Button disabled={!h || h.payableToParty <= 0} loading={settle.isPending} onClick={() => settle.mutate(true, { onSuccess: onClose })}>Settle & pay farmer</Button>
    </>}>
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Field label="As of"><Input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} /></Field>
        <Field label="Pay by"><Select value={mode} onChange={(e) => setMode(e.target.value)}>{['BANK', 'UPI', 'CASH', 'CHEQUE'].map((m) => <option key={m}>{m}</option>)}</Select></Field>
        <Field label="Pay amount (₹)" hint="Blank = full balance"><Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label={'Reference'}><Input value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
      </div>
      {preview.isLoading || !h ? <Loading /> : <HisaabCard h={h} detailed />}
      <p className="mt-3 text-xs text-stone-500">Settling bills season rent for every deposited lot not yet billed, posts peshgi interest to the date, closes loans the account now covers (releasing liens), then pays out the credit balance.</p>
    </Modal>
  )
}

function LoginModal({ party, onClose }: { party: Party; onClose: () => void }) {
  const [password, setPassword] = useState('')
  const save = useAction(() => api.post(`/api/parties/${party.id}/login`, { password: password || null }), `App login enabled for ${party.phone}`)
  return (
    <Modal open onClose={onClose} title="App login" footer={<Button disabled={!party.phone} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Enable login</Button>}>
      {!party.phone ? <ErrorBox error="Add a phone number to this party first." /> : (
        <div className="space-y-3 text-sm">
          <p>{party.name} will sign in with <b>{party.phone}</b> using an OTP. You can also set a password.</p>
          <Field label="Password (optional, 8+ characters)"><Input type="text" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        </div>
      )}
    </Modal>
  )
}
