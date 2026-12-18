import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownToLine, ArrowUpFromLine, Banknote, Boxes, Landmark, TriangleAlert } from 'lucide-react'
import { useGet } from '../../lib/hooks'
import { date, dateTime, drcr, n, payloadOf, rupees } from '../../lib/format'
import { Badge, Card, ErrorBox, Loading, PageHeader, Stat, Table, Tabs } from '../../components/ui'

interface AdminDash {
  asOf: string
  rooms: { id: number; name: string; capacity: number; bags: number; lots: number }[]
  inStore: { bags: number; weightG: number; lots: number; farmers: number }
  today: { inwardBags: number; inwardLots: number; outwardBags: number; gatePasses: number }
  cash: number
  bank: number
  todayCollections: number
  pendingRequests: { id: number; requestNo: number; type: string; createdAt: string; partyName: string; partyRole: string; lotNo: string | null; payload: string }[]
  pendingCount: number
  saudas: { open: number; due: number; overdueCount: number; overdueAmount: number }
  loans: { open: number; principal: number; accruedInterest: number }
  monthly: { month: string; inward: number; outward: number }[]
  receivables: { fromFarmers: number; fromMerchants: number; toFarmers: number; toOthers: number }
  recentActivity: { action: string; entity: string; detail: string | null; at: string; userName: string | null }[]
  tabs: {
    pendingSauda: { id: number; saudaNo: number; saleDate: string; sellerName: string; buyerName: string; bags: number; openBags: number; rate: number; rateUnit: string; lotNo: string | null }[]
    overdue: { id: number; chittiNo: number; chittiDate: string; dueDate: string; buyerName: string; due: number; daysOver: number }[]
    vyapari: TopRow[]
    kisanDr: TopRow[]
    kisanCr: TopRow[]
    takada: { id: number; partyName: string; phone: string | null; amountDue: number; nextDate: string | null; remark: string | null }[]
    counts: { kachhiAmad: number; unloadingSlips: number; bardanaDemands: number; chittiPending: number }
  }
}
interface TopRow { id: number; name: string; village: string | null; phone: string | null; balance: number }

export default function AdminDashboard() {
  const { t, i18n } = useTranslation()
  const q = useGet<AdminDash>('/api/dashboard', { refetchInterval: 60_000 })
  const [now] = useState(() => new Date())
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />
  const d = q.data!
  const totalCap = d.rooms.reduce((s, r) => s + r.capacity, 0)
  const months = d.monthly.map((m) => ({ ...m, label: new Date(m.month + '-01').toLocaleDateString('en-IN', { month: 'short' }) }))

  return (
    <>
      <PageHeader title={t('nav.home')} subtitle={now.toLocaleDateString(i18n.language === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        actions={<><Link to="/inward" className="rounded-lg bg-brand-800 px-4 py-2 text-sm font-medium text-white hover:bg-brand-900">+ {t('nav.inward')}</Link>
          <Link to="/gate-passes?new=1" className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium hover:bg-stone-50">+ {t('nav.gatePasses')}</Link></>} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Bags in store" value={n(Number(d.inStore.bags))} hint={`${n(Number(d.inStore.lots))} lots · ${n(Number(d.inStore.farmers))} farmers · ${Math.round((Number(d.inStore.bags) / Math.max(totalCap, 1)) * 100)}% full`} icon={<Boxes className="size-4" />} />
        <Stat label="Today in / out" value={<span>{n(Number(d.today.inwardBags))} <span className="text-stone-400">/</span> {n(Number(d.today.outwardBags))}</span>}
          hint={`${n(Number(d.today.inwardLots))} amad · ${n(Number(d.today.gatePasses))} gate passes`} icon={<span className="flex gap-1"><ArrowDownToLine className="size-4" /><ArrowUpFromLine className="size-4" /></span>} />
        <Stat label="Cash + bank" value={rupees(d.cash + d.bank)} hint={`Cash ${rupees(d.cash)} · Bank ${rupees(d.bank)} · today net ${rupees(d.todayCollections)}`} icon={<Banknote className="size-4" />} />
        <Stat label="Peshgi exposure" value={rupees(d.loans.principal + d.loans.accruedInterest)} tone="warn"
          hint={`${d.loans.open} open loans · interest ${rupees(d.loans.accruedInterest)}`} icon={<Landmark className="size-4" />} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Chamber occupancy" className="lg:col-span-1">
          <div className="space-y-4">
            {d.rooms.map((r) => {
              const p = Math.min(100, Math.round((Number(r.bags) / Math.max(r.capacity, 1)) * 100))
              return (
                <div key={r.id}>
                  <div className="mb-1 flex justify-between text-sm"><span className="font-medium">{r.name}</span><span className="num text-stone-600">{n(Number(r.bags))} / {n(r.capacity)} · {p}%</span></div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-brand-600" style={{ width: `${p}%` }} /></div>
                  <div className="mt-0.5 text-xs text-stone-500">{n(Number(r.lots))} lots</div>
                </div>
              )
            })}
          </div>
        </Card>
        <Card title="Bags in and out by month" className="lg:col-span-2">
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months} margin={{ left: -10, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={(v: number) => (v >= 1000 ? `${v / 1000}k` : String(v))} />
                <Tooltip formatter={(v) => n(Number(v))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="inward" name="Inward (amad)" fill="#15803d" radius={[4, 4, 0, 0]} />
                <Bar dataKey="outward" name="Outward (nikasi)" fill="#d9b779" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <HomeTabs d={d} />

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title={<span className="flex items-center gap-2">{t('nav.requests')} <Badge tone="PENDING">{d.pendingCount}</Badge></span>}
          actions={<Link to="/requests" className="text-xs font-medium text-brand-800 hover:underline">{t('common.view')} →</Link>} pad={false}>
          {d.pendingRequests.length === 0 ? <div className="p-4 text-sm text-stone-500">{t('common.empty')}</div> : (
            <ul className="divide-y divide-stone-100">
              {d.pendingRequests.map((r) => {
                const p = payloadOf(r.payload)
                return (
                  <li key={r.id}>
                    <Link to={`/requests?open=${r.id}`} className="flex items-center justify-between gap-2 px-4 py-2.5 hover:bg-stone-50">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{t(`reqType.${r.type}`)} · {r.partyName}</div>
                        <div className="text-xs text-stone-500">#{r.requestNo} · {r.lotNo ? `lot ${r.lotNo} · ` : ''}{p.bags ? `${p.bags} bags · ` : ''}{dateTime(r.createdAt)}</div>
                      </div>
                      <Badge>{r.partyRole === 'FARMER' ? 'Kisan' : 'Vyapari'}</Badge>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
        <Card title="Chitti dues" actions={<Link to="/reports?tab=ageing" className="text-xs font-medium text-brand-800 hover:underline">Ageing →</Link>}>
          <div className="space-y-3 text-sm">
            <Row label="Open saudas" value={n(Number(d.saudas.open))} />
            <Row label="Due on chittis" value={rupees(Number(d.saudas.due))} />
            <Row label={<span className="flex items-center gap-1 text-red-700"><TriangleAlert className="size-3.5" /> Overdue</span>} value={<span className="text-red-700">{rupees(Number(d.saudas.overdueAmount))} ({n(Number(d.saudas.overdueCount))})</span>} />
            <hr className="border-stone-100" />
            <Row label="Farmers owe store" value={rupees(Number(d.receivables.fromFarmers))} />
            <Row label="Store owes farmers" value={rupees(Number(d.receivables.toFarmers))} />
            <Row label="Merchants owe store" value={rupees(Number(d.receivables.fromMerchants))} />
          </div>
        </Card>
        <Card title="Recent activity" pad={false}>
          <ul className="divide-y divide-stone-100 text-sm">
            {d.recentActivity.map((a, i) => (
              <li key={i} className="px-4 py-2">
                <div className="flex justify-between gap-2"><span className="font-medium">{a.action.replaceAll('_', ' ').toLowerCase()}</span><span className="shrink-0 text-xs text-stone-500">{dateTime(a.at)}</span></div>
                <div className="truncate text-xs text-stone-500">{a.detail ?? a.entity} · {a.userName ?? 'system'}</div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  )
}

type HomeTab = 'pendingSauda' | 'overdue' | 'vyapari' | 'kisanDr' | 'kisanCr' | 'takada'

/** The ColdXP home-screen tabs plus counts of work waiting at the gate. */
function HomeTabs({ d }: { d: AdminDash }) {
  const [tab, setTab] = useState<HomeTab>('pendingSauda')
  const c = d.tabs.counts
  const chips: [string, number, string][] = [['Kachhi amad', Number(c.kachhiAmad), '/indents'], ['Unloading slips', Number(c.unloadingSlips), '/unloading'],
    ['Chitti pending', Number(c.chittiPending), '/chittis'], ['Bardana demands', Number(c.bardanaDemands), '/bardana']]
  const top = (rows: TopRow[]) => <Table dense rows={rows} rowKey={(r) => r.id} columns={[
    { key: 'n', header: 'Party', cell: (r) => <Link className="text-brand-800" to={`/parties/${r.id}`}>{r.name}</Link> },
    { key: 'v', header: 'Village', cell: (r) => r.village ?? '—' }, { key: 'p', header: 'Phone', cell: (r) => <span className="num select-all">{r.phone ?? '—'}</span> },
    { key: 'b', header: 'Balance', align: 'right', cell: (r) => <b>{drcr(Number(r.balance))}</b> }]} />
  return (
    <Card className="mt-4" pad={false} title={<div className="flex flex-wrap gap-2">{chips.map(([label, count, to]) => (
      <Link key={label} to={to} className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${count > 0 ? 'bg-amber-50 text-amber-900 ring-amber-200' : 'bg-stone-50 text-stone-500 ring-stone-200'}`}>{label} {count}</Link>))}</div>}>
      <div className="px-4 pt-3"><Tabs value={tab} onChange={setTab} items={[
        { value: 'pendingSauda', label: `Pending sauda (${d.tabs.pendingSauda.length})` }, { value: 'overdue', label: `Over due (${d.tabs.overdue.length})` },
        { value: 'vyapari', label: 'Vyapari' }, { value: 'kisanDr', label: 'Kisan (Dr)' }, { value: 'kisanCr', label: 'Kisan (Cr)' }, { value: 'takada', label: `Takada (${d.tabs.takada.length})` }]} /></div>
      {tab === 'pendingSauda' && <Table dense rows={d.tabs.pendingSauda} rowKey={(r) => r.id} columns={[
        { key: 'n', header: 'Sauda', cell: (r) => r.saudaNo }, { key: 'd', header: 'Date', cell: (r) => date(r.saleDate) }, { key: 'l', header: 'Lot', cell: (r) => r.lotNo },
        { key: 's', header: 'Farmer', cell: (r) => r.sellerName }, { key: 'b', header: 'Trader', cell: (r) => r.buyerName },
        { key: 'o', header: 'Bags open', align: 'right', cell: (r) => `${n(Number(r.openBags))} / ${n(r.bags)}` },
        { key: 'r', header: 'Rate', align: 'right', cell: (r) => `${rupees(r.rate, r.rateUnit === 'KG')}/${r.rateUnit === 'KG' ? 'kg' : 'bag'}` }]} />}
      {tab === 'overdue' && <Table dense rows={d.tabs.overdue} rowKey={(r) => r.id} columns={[
        { key: 'n', header: 'Chitti', cell: (r) => r.chittiNo }, { key: 'd', header: 'Date', cell: (r) => date(r.chittiDate) }, { key: 'b', header: 'Trader', cell: (r) => r.buyerName },
        { key: 'due', header: 'Due on', cell: (r) => date(r.dueDate) }, { key: 'o', header: 'Days over', align: 'right', cell: (r) => <span className="text-red-700">{r.daysOver}</span> },
        { key: 'a', header: 'Amount', align: 'right', cell: (r) => <b>{rupees(Number(r.due))}</b> }]} />}
      {tab === 'vyapari' && top(d.tabs.vyapari)}
      {tab === 'kisanDr' && top(d.tabs.kisanDr)}
      {tab === 'kisanCr' && top(d.tabs.kisanCr)}
      {tab === 'takada' && <Table dense rows={d.tabs.takada} rowKey={(r) => r.id} columns={[
        { key: 'p', header: 'Party', cell: (r) => r.partyName }, { key: 'ph', header: 'Phone', cell: (r) => <span className="num select-all">{r.phone ?? '—'}</span> },
        { key: 'a', header: 'Due', align: 'right', cell: (r) => rupees(r.amountDue) }, { key: 'n', header: 'Call on', cell: (r) => date(r.nextDate) },
        { key: 'r', header: 'Note', cell: (r) => <span className="text-xs">{r.remark}</span> }]} />}
    </Card>
  )
}

function Row({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return <div className="flex items-center justify-between"><span className="text-stone-600">{label}</span><span className="num font-medium">{value}</span></div>
}
