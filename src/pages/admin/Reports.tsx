import { Link, useSearchParams } from 'react-router'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useGet } from '../../lib/hooks'
import type { Ageing } from '../../lib/types'
import { date, kg, n, rupees } from '../../lib/format'
import { Comparisons, Dues, Gstr1, PartyBalances, Registers, StockSummaries } from './ReportSections'
import { Card, ErrorBox, Loading, PageHeader, Stat, Table, Tabs } from '../../components/ui'

type Tab = 'registers' | 'compare' | 'stock' | 'summaries' | 'dues' | 'ageing' | 'loans' | 'balances' | 'gstr1' | 'season'

export default function Reports() {
  const [sp, setSp] = useSearchParams()
  const tab = (sp.get('tab') as Tab) || 'registers'
  return (
    <>
      <PageHeader title="Reports" subtitle="Live from the books; print any page with Ctrl+P." />
      <Tabs value={tab} onChange={(t) => setSp({ tab: t })} items={[
        { value: 'registers', label: 'Registers' }, { value: 'compare', label: 'Comparisons' }, { value: 'stock', label: 'Stock position' },
        { value: 'summaries', label: 'Stock summaries' }, { value: 'dues', label: 'Due lists' }, { value: 'ageing', label: 'Chitti ageing' },
        { value: 'loans', label: 'Peshgi exposure' }, { value: 'balances', label: 'Party balances' }, { value: 'gstr1', label: 'GSTR-1' },
        { value: 'season', label: 'Season summary' }]} />
      {tab === 'registers' && <Registers />}
      {tab === 'compare' && <Comparisons />}
      {tab === 'summaries' && <StockSummaries />}
      {tab === 'dues' && <Dues />}
      {tab === 'gstr1' && <Gstr1 />}
      {tab === 'stock' && <Stock />}
      {tab === 'ageing' && <AgeingReport />}
      {tab === 'loans' && <LoanExposure />}
      {tab === 'season' && <Season />}
      {tab === 'balances' && <PartyBalances />}
    </>
  )
}

interface StockReport {
  rooms: { id: number; name: string; capacity: number; bags: number; lots: number }[]
  byVariety: { variety: string; lots: number; bags: number; weightG: number }[]
  byLocation: { room: string; floor: number; rack: string; capacity: number; bags: number }[]
  byOwnerType: { ownerRole: string; bags: number }[]
}

function Stock() {
  const q = useGet<StockReport>('/api/reports/stock')
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const s = q.data!
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="By chamber" pad={false}>
        <Table rows={s.rooms} rowKey={(r) => r.id} columns={[
          { key: 'n', header: 'Chamber', cell: (r) => r.name },
          { key: 'l', header: 'Lots', align: 'right', cell: (r) => n(Number(r.lots)) },
          { key: 'b', header: 'Bags', align: 'right', cell: (r) => n(Number(r.bags)) },
          { key: 'c', header: 'Capacity', align: 'right', cell: (r) => n(r.capacity) },
          { key: 'p', header: 'Full', align: 'right', cell: (r) => `${Math.round((Number(r.bags) / Math.max(1, r.capacity)) * 100)}%` },
        ]} />
        <div className="border-t border-stone-100 p-3 text-sm text-stone-600">
          {s.byOwnerType.map((o) => <span key={o.ownerRole} className="mr-4">{o.ownerRole === 'FARMER' ? 'Farmer-owned' : 'Sold, awaiting lift'}: <b>{n(Number(o.bags))}</b> bags</span>)}
        </div>
      </Card>
      <Card title="By variety">
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={s.byVariety.slice(0, 12).map((v) => ({ ...v, bags: Number(v.bags) }))} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 12 }} />
              <YAxis type="category" dataKey="variety" tick={{ fontSize: 12 }} width={90} />
              <Tooltip formatter={(v) => n(Number(v))} />
              <Bar dataKey="bags" fill="#15803d" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card title="By location (floor · rack)" pad={false} className="lg:col-span-2">
        <Table dense rows={s.byLocation} rowKey={(r) => `${r.room}-${r.floor}-${r.rack}`} columns={[
          { key: 'r', header: 'Chamber', cell: (r) => r.room },
          { key: 'f', header: 'Floor', cell: (r) => r.floor },
          { key: 'k', header: 'Rack', cell: (r) => r.rack },
          { key: 'b', header: 'Bags', align: 'right', cell: (r) => n(Number(r.bags)) },
          { key: 'c', header: 'Capacity', align: 'right', cell: (r) => n(r.capacity) },
          { key: 'u', header: 'Use', cell: (r) => <div className="h-2 w-32 overflow-hidden rounded bg-stone-100"><div className="h-full bg-brand-600" style={{ width: `${Math.min(100, (Number(r.bags) / Math.max(1, r.capacity)) * 100)}%` }} /></div> },
        ]} />
      </Card>
      <Card title="Variety detail" pad={false} className="lg:col-span-2">
        <Table dense rows={s.byVariety} rowKey={(v) => v.variety} columns={[
          { key: 'v', header: 'Variety', cell: (v) => v.variety },
          { key: 'l', header: 'Lots', align: 'right', cell: (v) => n(Number(v.lots)) },
          { key: 'b', header: 'Bags', align: 'right', cell: (v) => n(Number(v.bags)) },
          { key: 'w', header: 'Weight', align: 'right', cell: (v) => kg(Number(v.weightG)) },
        ]} />
      </Card>
    </div>
  )
}

export function AgeingView({ a, showBuyer = true }: { a: Ageing; showBuyer?: boolean }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {a.buckets.map((b, i) => <Stat key={b} label={`${b} days`} value={rupees(a.totals[i])} tone={i >= 3 && a.totals[i] > 0 ? 'bad' : 'default'} />)}
      </div>
      {showBuyer && (
        <Card title="By merchant" pad={false}>
          <Table dense rows={a.byBuyer} rowKey={(b) => b.buyerId} columns={[
            { key: 'n', header: 'Merchant', cell: (b) => <Link className="text-brand-800" to={`/parties/${b.buyerId}`}>{b.buyerName}</Link> },
            ...a.buckets.map((label, i) => ({ key: label, header: label, align: 'right' as const, cell: (b: Ageing['byBuyer'][number]) => b.buckets[i] ? rupees(b.buckets[i]) : '' })),
            { key: 't', header: 'Total', align: 'right', cell: (b) => <b>{rupees(b.total)}</b> },
          ]} />
        </Card>
      )}
      <Card title="Open chittis" pad={false}>
        <Table dense rows={a.sales} rowKey={(s) => s.id} columns={[
          { key: 'n', header: 'Chitti', cell: (s) => <a className="text-brand-800 underline" href={`/print/chitti/${s.id}`} target="_blank" rel="noreferrer">{s.chittiNo}</a> },
          { key: 'sa', header: 'Sauda', cell: (s) => s.saudaNo ?? '—' },
          { key: 'd', header: 'Date', cell: (s) => date(s.chittiDate) },
          { key: 'due', header: 'Due date', cell: (s) => date(s.dueDate) },
          ...(showBuyer ? [{ key: 'b', header: 'Merchant', cell: (s: Ageing['sales'][number]) => s.buyerName }] : []),
          { key: 'l', header: 'Lot', cell: (s) => s.lotNo },
          { key: 'a', header: 'Amount', align: 'right', cell: (s) => rupees(s.amount) },
          { key: 'r', header: 'Received', align: 'right', cell: (s) => rupees(s.amountReceived) },
          { key: 'o', header: 'Due', align: 'right', cell: (s) => <b>{rupees(s.due)}</b> },
          { key: 'age', header: 'Age', align: 'right', cell: (s) => `${s.ageDays}d` },
        ]} />
      </Card>
    </div>
  )
}

function AgeingReport() {
  const q = useGet<Ageing>('/api/reports/ageing')
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  return <AgeingView a={q.data!} />
}

interface ExposureRow { id: number; loanNo: number; partyId: number; partyName: string; village: string | null; lotNo: string | null; lotBags: number; startDate: string; principal: number; outstanding: number; rateBpMonthly: number; accruedInterest: number; exposure: number; perBag: number | null }

function LoanExposure() {
  const q = useGet<ExposureRow[]>('/api/reports/loans')
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const rows = q.data!
  return (
    <>
      <div className="mb-4 grid grid-cols-3 gap-3">
        <Stat label="Open loans" value={rows.length} />
        <Stat label="Principal owed" value={rupees(rows.reduce((s, r) => s + r.outstanding, 0))} />
        <Stat label="Exposure incl. interest" value={rupees(rows.reduce((s, r) => s + r.exposure, 0))} tone="warn" />
      </div>
      <Card pad={false}>
        <Table dense rows={rows} rowKey={(r) => r.id} columns={[
          { key: 'n', header: '#', cell: (r) => r.loanNo },
          { key: 'p', header: 'Farmer', cell: (r) => <Link className="text-brand-800" to={`/parties/${r.partyId}`}>{r.partyName}</Link> },
          { key: 'l', header: 'Lot', cell: (r) => r.lotNo ?? '—' },
          { key: 'b', header: 'Bags held', align: 'right', cell: (r) => n(Number(r.lotBags)) },
          { key: 'd', header: 'Since', cell: (r) => date(r.startDate) },
          { key: 'pr', header: 'Given', align: 'right', cell: (r) => rupees(r.principal) },
          { key: 'o', header: 'Owed', align: 'right', cell: (r) => rupees(r.outstanding) },
          { key: 'pb', header: 'Per bag', align: 'right', cell: (r) => r.perBag ? rupees(r.perBag) : '—' },
          { key: 'i', header: 'Interest', align: 'right', cell: (r) => rupees(r.accruedInterest) },
          { key: 'e', header: 'Exposure', align: 'right', cell: (r) => <b>{rupees(r.exposure)}</b> },
        ]} />
      </Card>
    </>
  )
}

interface SeasonReport {
  lots: number; inwardBags: number; inwardWeightG: number; farmers: number; outwardBags: number; saudas: number; soldBags: number; salesValue: number; salesReceived: number
  chittis: number; chittiWeightG: number; commission: number; rentGst: number; bardanaIssued: number; bardanaValue: number
  rentBills: number; rentBilled: number; loansIssued: number; loanPrincipal: number; interestCharged: number; received: number; paid: number
  income: { name: string; kind: string; amount: number }[]
  trialBalance: { debit: number; credit: number }
}

function Season() {
  const q = useGet<SeasonReport>('/api/reports/season')
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const s = q.data!
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Lots deposited" value={n(Number(s.lots))} hint={`${n(Number(s.farmers))} farmers`} />
        <Stat label="Bags in / out" value={`${n(Number(s.inwardBags))} / ${n(Number(s.outwardBags))}`} hint={kg(Number(s.inwardWeightG))} />
        <Stat label="Saudas" value={n(Number(s.saudas))} hint={`${n(Number(s.soldBags))} bags · ${rupees(Number(s.salesValue))}`} />
        <Stat label="Chitti billed / collected" value={rupees(Number(s.salesReceived))} hint={`of ${rupees(Number(s.salesValue))} · ${n(Number(s.chittis))} chittis · ${kg(Number(s.chittiWeightG))}`} />
        <Stat label="Aarti commission" value={rupees(Number(s.commission))} tone="good" />
        <Stat label="Bardana issued" value={n(Number(s.bardanaIssued))} hint={rupees(Number(s.bardanaValue))} />
        <Stat label="Rent billed" value={rupees(Number(s.rentBilled))} hint={`${n(Number(s.rentBills))} bills`} tone="good" />
        <Stat label="Peshgi given" value={rupees(Number(s.loanPrincipal))} hint={`${n(Number(s.loansIssued))} loans`} />
        <Stat label="Interest charged" value={rupees(Number(s.interestCharged))} tone="good" />
        <Stat label="Payments in / out" value={`${rupees(Number(s.received))} / ${rupees(Number(s.paid))}`} />
      </div>
      <Card title="Income accounts" pad={false}>
        <Table dense rows={s.income} rowKey={(i) => i.name} columns={[
          { key: 'n', header: 'Account', cell: (i) => i.name },
          { key: 'k', header: 'Kind', cell: (i) => i.kind },
          { key: 'a', header: 'Amount', align: 'right', cell: (i) => rupees(Number(i.amount)) },
        ]} />
        <div className="border-t border-stone-100 p-3 text-sm">Trial balance: Dr {rupees(Number(s.trialBalance.debit))} = Cr {rupees(Number(s.trialBalance.credit))} {Number(s.trialBalance.debit) === Number(s.trialBalance.credit) ? '✓' : '✗'}</div>
      </Card>
    </div>
  )
}
