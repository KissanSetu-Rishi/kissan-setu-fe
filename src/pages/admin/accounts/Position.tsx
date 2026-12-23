import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, TriangleAlert } from 'lucide-react'
import { qs } from '../../../lib/api'
import { useGet } from '../../../lib/hooks'
import { rupees, today } from '../../../lib/format'
import { SA, type LedgerCheck, type PartyAgeing, type Position as Pos } from '../../../lib/store-accounts'
import { Badge, Card, ErrorBox, Loading, PageHeader, Stat, Table, Tabs } from '../../../components/ui'
import { Period } from '../books/common'

type Tab = 'position' | 'creditors' | 'debtors' | 'check'
const PARTY_LABEL: Record<string, string> = { farmers: 'Kisan', traders: 'Vyapari', suppliers: 'Suppliers', staff: 'Staff', others: 'Other parties' }

/** Where the store itself stands: what it owns and owes, what falls due, and whether the ledger agrees with the records. */
export default function Position() {
  const { t } = useTranslation()
  const [sp, setSp] = useSearchParams()
  const tab = (sp.get('tab') as Tab) || 'position'
  const [asOf, setAsOf] = useState(today())
  return (
    <>
      <PageHeader title={t('nav.position')} subtitle="The store's own money, dues and property. Aalu kept for farmers is theirs, so it is not counted here."
        actions={tab !== 'check' && <Period to={asOf} onTo={(d) => setAsOf(d || today())} single="As of" />} />
      <Tabs value={tab} onChange={(v) => setSp(v === 'position' ? {} : { tab: v })} items={[
        { value: 'position', label: 'Owns and owes' }, { value: 'creditors', label: 'Bills to pay, by age' },
        { value: 'debtors', label: 'Invoices to receive, by age' }, { value: 'check', label: 'Ledger check' }]} />
      {tab === 'position' && <Summary asOf={asOf} onTab={(v) => setSp({ tab: v })} />}
      {(tab === 'creditors' || tab === 'debtors') && <Ageing key={tab} kind={tab} asOf={asOf} />}
      {tab === 'check' && <Check />}
    </>
  )
}

function Summary({ asOf, onTab }: { asOf: string; onTab: (t: Tab) => void }) {
  const q = useGet<Pos>(`${SA}/position${qs({ asOf })}`)
  const check = useGet<LedgerCheck>(`${SA}/ledger-check`)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const p = q.data!
  const parties = (m: Record<string, number>): Line[] => Object.keys(PARTY_LABEL).filter((k) => m[k]).map((k) => [PARTY_LABEL[k], m[k]])
  return (
    <>
      {check.data && !check.data.allOk && (
        <button onClick={() => onTab('check')} className="focus-ring mb-4 flex w-full items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-left text-sm text-amber-900">
          <TriangleAlert className="size-4 shrink-0" /> The ledger does not match the records behind it in {check.data.checks.filter((c) => !c.ok).length} place(s). See the ledger check.</button>)}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Store owns" value={rupees(p.totalOwned)} />
        <Stat label="Store owes" value={rupees(p.totalOwed)} />
        <Stat label="Net worth" value={rupees(p.netWorth)} tone={p.netWorth < 0 ? 'bad' : 'good'} hint="Owns less owes" />
        <Stat label="Cash + bank" value={rupees(p.cash + p.bank)} tone={p.cash + p.bank < 0 ? 'bad' : 'default'} />
        <button className="focus-ring rounded-xl text-left" onClick={() => onTab('creditors')}><Stat label="Bills overdue" value={rupees(p.billsOverdue)} tone={p.billsOverdue ? 'bad' : 'default'} hint="Supplier bills past their due date" /></button>
        <button className="focus-ring rounded-xl text-left" onClick={() => onTab('debtors')}><Stat label="Invoices overdue" value={rupees(p.invoicesOverdue)} tone={p.invoicesOverdue ? 'warn' : 'default'} hint="Store invoices past their due date" /></button>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Side title="What the store owns" total={p.totalOwned} rows={[
          ['Cash', p.cash], ['Bank', p.bank], ...parties(p.owedToStore).map(([l, v]): Line => [`Owed by ${l}`, v]),
          [<Link key="a" className="text-brand-800" to="/accounts/assets">Fixed assets, after depreciation</Link>, p.fixedAssets], ['Other assets', p.otherAssets]]} />
        <Side title="What the store owes" total={p.totalOwed} rows={[
          ...parties(p.owedByStore).map(([l, v]): Line => [`Owed to ${l}`, v]),
          [<Link key="l" className="text-brand-800" to="/accounts/loans">Loans taken</Link>, p.loansTaken], ['Interest due on loans', p.loanInterestDue],
          [<Link key="g" className="text-brand-800" to="/accounts/taxes">{p.gstPayable < 0 ? 'GST credit left over' : 'GST to pay'}</Link>, p.gstPayable],
          [<Link key="t" className="text-brand-800" to="/accounts/taxes">TDS to pay</Link>, p.tdsPayable], ['Other liabilities', p.otherLiabilities]]} />
      </div>
      <Card title="Whose money it is" className="mt-4 lg:w-1/2">
        <Rows rows={[["Owner's capital, less drawings", p.capital], [p.surplus < 0 ? 'Deficit so far' : 'Surplus so far', p.surplus]]} />
        <div className="mt-2 flex justify-between border-t border-stone-200 pt-2 text-sm font-semibold"><span>Net worth {!p.balanced && <Badge tone="CANCELLED">does not match</Badge>}</span><span className="num">{rupees(p.netWorth)}</span></div>
      </Card>
    </>
  )
}

type Line = [ReactNode, number]

function Rows({ rows }: { rows: Line[] }) {
  return <dl className="space-y-1.5 text-sm">{rows.map(([label, v], i) => (
    <div key={i} className="flex justify-between gap-3"><dt className="text-stone-600">{label}</dt><dd className={`num ${v < 0 ? 'text-red-700' : ''}`}>{rupees(v)}</dd></div>))}</dl>
}

function Side({ title, rows, total }: { title: string; rows: Line[]; total: number }) {
  return (
    <Card title={title}>
      <Rows rows={rows.filter(([, v], i) => v !== 0 || i < 2)} />
      <div className="mt-2 flex justify-between border-t border-stone-200 pt-2 text-sm font-semibold"><span>Total</span><span className="num">{rupees(total)}</span></div>
    </Card>
  )
}

/** The bucket titles come with the answer, because each store sets its own ageing days. */
function Ageing({ kind, asOf }: { kind: 'creditors' | 'debtors'; asOf: string }) {
  const { t } = useTranslation()
  const q = useGet<PartyAgeing>(`${SA}/ageing/${kind}${qs({ asOf })}`)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const d = q.data!
  const base = kind === 'creditors' ? '/accounts/bills' : '/accounts/invoices'
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={kind === 'creditors' ? 'To pay' : 'To receive'} value={rupees(d.total)} />
        <Stat label="Overdue" value={rupees(d.overdue)} tone={d.overdue ? 'bad' : 'good'} />
      </div>
      <Card pad={false} title="By days past the due date">
        <Table rows={d.rows} rowKey={(r) => r.partyId} columns={[
          { key: 'p', header: t('common.party'), cell: (r) => <span><Link className="text-brand-800" to={`${base}${qs({ state: 'UNPAID', partyId: r.partyId })}`}>{r.partyName}</Link>{r.phone && <div className="num text-xs text-stone-500">{r.phone}</div>}</span> },
          ...d.buckets.map((b, i) => ({ key: `b${i}`, header: b, align: 'right' as const, cell: (r: PartyAgeing['rows'][number]) => r.buckets[i] ? <span className={i ? 'text-red-700' : ''}>{rupees(r.buckets[i])}</span> : '—' })),
          { key: 't', header: t('common.total'), align: 'right', cell: (r) => <b>{rupees(r.total)}</b> },
        ]} footer={<tr><td className="px-3 py-2">{t('common.total')}</td>{d.totals.map((v, i) => <td key={i} className="num px-3 text-right">{v ? rupees(v) : '—'}</td>)}<td className="num px-3 text-right">{rupees(d.total)}</td></tr>} />
      </Card>
    </>
  )
}

function Check() {
  const q = useGet<LedgerCheck>(`${SA}/ledger-check`)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const d = q.data!
  return (
    <>
      <p className={`mb-3 flex items-center gap-2 text-sm ${d.allOk ? 'text-brand-800' : 'text-amber-800'}`}>
        {d.allOk ? <><CheckCircle2 className="size-4" /> The ledger agrees with every bill, slip, loan and asset behind it.</>
          : <><TriangleAlert className="size-4" /> Some figures do not agree. The difference is what neither the records nor vouchers entered by hand explain.</>}</p>
      <Card pad={false} title="As of now">
        <Table rows={d.checks} rowKey={(c) => c.key} columns={[
          { key: 'l', header: 'Check', cell: (c) => <span>{c.label}{c.note && <div className="text-xs text-stone-500">{c.note}</div>}</span> },
          { key: 'g', header: 'Ledger', align: 'right', cell: (c) => rupees(c.ledger, true) },
          { key: 'r', header: 'Records', align: 'right', cell: (c) => rupees(c.records, true) },
          { key: 'h', header: 'By hand', align: 'right', cell: (c) => c.byHand ? rupees(c.byHand, true) : '—' },
          { key: 'd', header: 'Difference', align: 'right', cell: (c) => c.difference ? <b className="text-red-700">{rupees(c.difference, true)}</b> : '—' },
          { key: 'ok', header: '', cell: (c) => <Badge tone={c.ok ? 'PAID' : 'OVERDUE'}>{c.ok ? 'agrees' : 'look into it'}</Badge> },
        ]} />
      </Card>
    </>
  )
}
