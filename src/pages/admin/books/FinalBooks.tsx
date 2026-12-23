import { Fragment, useState } from 'react'
import { useSearchParams } from 'react-router'
import { qs } from '../../../lib/api'
import { useGet, useStore } from '../../../lib/hooks'
import { rupees, today } from '../../../lib/format'
import { Badge, Card, ErrorBox, Loading, PageHeader, Stat, Tabs } from '../../../components/ui'
import { DataGrid } from '../../../components/DataGrid'
import { Period } from './common'

type Tab = 'tb' | 'ie' | 'bs' | 'cf' | 'daily' | 'monthly'

/** ColdXP "Final Books": trial balance, income & expenditure, balance sheet, cash flow, daily and monthly summaries. */
export default function FinalBooks() {
  const [sp, setSp] = useSearchParams()
  const tab = (sp.get('tab') as Tab) || 'tb'
  const store = useStore()
  const seasonStart = store.data?.season?.startDate ?? `${today().slice(0, 4)}-01-01`
  const [from, setFrom] = useState<string | null>(null)
  const [to, setTo] = useState(today())
  const f = from ?? seasonStart
  return (
    <>
      <PageHeader title="Final books" subtitle="Everything here is computed from the ledger as of the dates you pick; nothing is stored separately."
        actions={<Period from={f} to={to} onFrom={tab === 'bs' || tab === 'monthly' ? undefined : setFrom} onTo={setTo} single={tab === 'bs' ? 'As of' : undefined} />} />
      <Tabs value={tab} onChange={(t) => setSp({ tab: t })} items={[
        { value: 'tb', label: 'Trial balance' }, { value: 'ie', label: 'Income & expenditure' }, { value: 'bs', label: 'Balance sheet' },
        { value: 'cf', label: 'Cash flow' }, { value: 'daily', label: 'Daily summary' }, { value: 'monthly', label: 'Monthly balances' }]} />
      {tab === 'tb' && <TrialBalance from={f} to={to} />}
      {tab === 'ie' && <IncomeExpenditure from={f} to={to} />}
      {tab === 'bs' && <BalanceSheet asOf={to} />}
      {tab === 'cf' && <CashFlow from={f} to={to} />}
      {tab === 'daily' && <Daily from={f} to={to} />}
      {tab === 'monthly' && <Monthly year={Number(to.slice(0, 4))} />}
    </>
  )
}

interface TbAccount { id: number; /** Empty when the account sits directly in the main group. */ subGroup?: string | null; name: string; code: string; opening: number; debit: number; credit: number; closing: number }
interface TbGroup { groupId: number; group: string; nature: string; accounts: TbAccount[]; opening: number; debit: number; credit: number; closing: number; count: number }
interface Tb { groups: TbGroup[]; totalDebit: number; totalCredit: number; closingDebit: number; closingCredit: number; balanced: boolean }

const dr = (v: number) => (v > 0 ? rupees(v) : '')
const cr = (v: number) => (v < 0 ? rupees(-v) : '')

function TrialBalance({ from, to }: { from: string; to: string }) {
  const [parties, setParties] = useState(false)
  const q = useGet<Tb>(`/api/books/trial-balance${qs({ from, to, parties })}`)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const t = q.data!
  return (
    <Card pad={false} title={<span>Trial balance {t.balanced ? <Badge tone="PAID">balanced</Badge> : <Badge tone="CANCELLED">does not balance</Badge>}</span>}
      actions={<label className="flex items-center gap-2 text-sm print:hidden"><input type="checkbox" checked={parties} onChange={(e) => setParties(e.target.checked)} />Show every party</label>}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b bg-stone-50 text-left text-xs uppercase text-stone-500">
            <th className="px-3 py-2">Account</th><th className="px-3 py-2 text-right">Opening Dr</th><th className="px-3 py-2 text-right">Opening Cr</th>
            <th className="px-3 py-2 text-right">Debit</th><th className="px-3 py-2 text-right">Credit</th><th className="px-3 py-2 text-right">Closing Dr</th><th className="px-3 py-2 text-right">Closing Cr</th>
          </tr></thead>
          <tbody>
            {t.groups.map((g) => (
              <Fragment key={g.groupId}>
                <tr className="border-b border-stone-200 bg-brand-50/40 font-semibold">
                  <td className="px-3 py-1.5">{g.group} <span className="text-xs font-normal text-stone-500">{g.count} a/c</span></td>
                  <td className="num px-3 text-right">{dr(g.opening)}</td><td className="num px-3 text-right">{cr(g.opening)}</td>
                  <td className="num px-3 text-right">{rupees(g.debit)}</td><td className="num px-3 text-right">{rupees(g.credit)}</td>
                  <td className="num px-3 text-right">{dr(g.closing)}</td><td className="num px-3 text-right">{cr(g.closing)}</td>
                </tr>
                {g.accounts.map((a) => (
                  <tr key={a.id} className="border-b border-stone-100">
                    <td className="px-3 py-1 pl-8">{a.name}{a.subGroup && <span className="ml-2 text-xs text-stone-500">{a.subGroup}</span>}</td>
                    <td className="num px-3 text-right">{dr(a.opening)}</td><td className="num px-3 text-right">{cr(a.opening)}</td>
                    <td className="num px-3 text-right">{a.debit ? rupees(a.debit) : ''}</td><td className="num px-3 text-right">{a.credit ? rupees(a.credit) : ''}</td>
                    <td className="num px-3 text-right">{dr(a.closing)}</td><td className="num px-3 text-right">{cr(a.closing)}</td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
          <tfoot><tr className="border-t-2 bg-stone-50 font-semibold">
            <td className="px-3 py-2">Total</td><td /><td />
            <td className="num px-3 text-right">{rupees(t.totalDebit)}</td><td className="num px-3 text-right">{rupees(t.totalCredit)}</td>
            <td className="num px-3 text-right">{rupees(t.closingDebit)}</td><td className="num px-3 text-right">{rupees(t.closingCredit)}</td>
          </tr></tfoot>
        </table>
      </div>
    </Card>
  )
}

interface IeRow { group: string; name: string; amount: number }
interface Ie { income: IeRow[]; expense: IeRow[]; totalIncome: number; totalExpense: number; surplus: number }

function TwoSides({ left, right, leftTitle, rightTitle, leftTotal, rightTotal }: {
  left: { head: string; amount: number; sub?: string }[]; right: { head: string; amount: number; sub?: string }[]
  leftTitle: string; rightTitle: string; leftTotal: number; rightTotal: number
}) {
  const side = (title: string, rows: typeof left, total: number) => (
    <Card title={title} pad={false}>
      <table className="w-full text-sm">
        <tbody>{rows.map((r, i) => (
          <tr key={i} className="border-b border-stone-100"><td className="px-3 py-1.5">{r.head}{r.sub && <div className="text-xs text-stone-500">{r.sub}</div>}</td>
            <td className="num px-3 text-right">{rupees(r.amount)}</td></tr>))}</tbody>
        <tfoot><tr className="border-t-2 bg-stone-50 font-semibold"><td className="px-3 py-2">Total</td><td className="num px-3 text-right">{rupees(total)}</td></tr></tfoot>
      </table>
    </Card>
  )
  return <div className="grid gap-4 lg:grid-cols-2">{side(leftTitle, left, leftTotal)}{side(rightTitle, right, rightTotal)}</div>
}

function IncomeExpenditure({ from, to }: { from: string; to: string }) {
  const q = useGet<Ie>(`/api/books/income-expenditure${qs({ from, to })}`)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const d = q.data!
  const exp = d.expense.map((r) => ({ head: r.name, sub: r.group, amount: r.amount }))
  const inc = d.income.map((r) => ({ head: r.name, sub: r.group, amount: r.amount }))
  if (d.surplus > 0) exp.push({ head: 'Surplus (excess of income)', sub: '', amount: d.surplus })
  else if (d.surplus < 0) inc.push({ head: 'Deficit (excess of expenditure)', sub: '', amount: -d.surplus })
  const total = Math.max(d.totalIncome, d.totalExpense)
  return (
    <>
      <div className="mb-4 grid grid-cols-3 gap-3">
        <Stat label="Income" value={rupees(d.totalIncome)} tone="good" />
        <Stat label="Expenditure" value={rupees(d.totalExpense)} />
        <Stat label={d.surplus >= 0 ? 'Surplus' : 'Deficit'} value={rupees(Math.abs(d.surplus))} tone={d.surplus >= 0 ? 'good' : 'bad'} />
      </div>
      <TwoSides leftTitle="Expenditure" rightTitle="Income" left={exp} right={inc} leftTotal={total} rightTotal={total} />
    </>
  )
}

interface Bs { assets: { head: string; amount: number }[]; liabilities: { head: string; amount: number }[]; totalAssets: number; totalLiabilities: number; balanced: boolean }

function BalanceSheet({ asOf }: { asOf: string }) {
  const q = useGet<Bs>(`/api/books/balance-sheet${qs({ asOf })}`)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const d = q.data!
  return (
    <>
      <p className="mb-3 text-sm text-stone-600">Party ledgers are shown as sundry debtors when they owe the store and sundry creditors when the store owes them.
        {d.balanced ? <Badge tone="PAID" className="ml-2">assets = liabilities</Badge> : <Badge tone="CANCELLED" className="ml-2">does not balance</Badge>}</p>
      <TwoSides leftTitle="Liabilities" rightTitle="Assets" left={d.liabilities} right={d.assets} leftTotal={d.totalLiabilities} rightTotal={d.totalAssets} />
    </>
  )
}

interface Cf { opening: number; rows: { head: string; nature: string; inflow: number; outflow: number }[]; totalIn: number; totalOut: number; closing: number }

function CashFlow({ from, to }: { from: string; to: string }) {
  const q = useGet<Cf>(`/api/books/cash-flow${qs({ from, to })}`)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const d = q.data!
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Cash + bank at start" value={rupees(d.opening)} />
        <Stat label="Money in" value={rupees(d.totalIn)} tone="good" />
        <Stat label="Money out" value={rupees(d.totalOut)} />
        <Stat label="Cash + bank at end" value={rupees(d.closing)} />
      </div>
      <Card pad={false} title="By the other side of each voucher"><DataGrid rows={d.rows as unknown as Record<string, unknown>[]} /></Card>
    </>
  )
}

function Daily({ from, to }: { from: string; to: string }) {
  const f = from < to && (new Date(to).getTime() - new Date(from).getTime()) / 86400000 > 400 ? to.slice(0, 4) + '-01-01' : from
  const q = useGet<Record<string, unknown>[]>(`/api/books/daily-summary${qs({ from: f, to })}`)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  return <Card pad={false}><DataGrid rows={q.data!.filter((r) => Object.entries(r).some(([k, v]) => k !== 'date' && k !== 'cashClosing' && Number(v) !== 0))}
    csvPath={`/api/registers/daily-summary${qs({ from: f, to, format: 'csv' })}`} filename={`daily-summary-${to}.csv`} /></Card>
}

function Monthly({ year }: { year: number }) {
  const q = useGet<Record<string, unknown>[]>(`/api/books/monthly${qs({ year })}`)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  return <Card pad={false} title={`Month-end positions, ${year}`}><DataGrid rows={q.data!} totals={false} /></Card>
}
