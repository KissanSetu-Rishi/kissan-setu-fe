import { switchStore } from '../../lib/api'
import { useGet } from '../../lib/hooks'
import { date, n, rupees } from '../../lib/format'
import { Badge, Button, Card, Empty, ErrorBox, Loading, PageHeader, Stat, Table } from '../../components/ui'

interface StoreRow {
  id: number; name: string; city: string | null; active: boolean; booksLockedUntil: string | null
  bagsInStore: number; capacityBags: number; lotsInStore: number; farmers: number; traders: number; cash: number; bank: number
  receivable: number; payable: number; loansOut: number; income: number; expense: number; surplus: number; amadToday: number; nikasiToday: number; unverified: number
}
interface Overview {
  asOf: string; fyStart: string; stores: StoreRow[]; totals: Partial<Record<keyof StoreRow | 'stores', number>>
  stock: { item: string; bags: number; byStore: Record<string, number> }[]
  incomeExpense: { head: string; nature: string; amount: number }[]
  monthly: { month: string; inward: number; outward: number }[]
}

/** Every cold storage the login holds, side by side and added up. "Open" switches the whole app to that store. */
export default function PlatformOverview() {
  const q = useGet<Overview>('/api/platform/overview')
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const o = q.data!
  const t = o.totals
  const v = (k: keyof StoreRow) => Number(t[k] ?? 0)
  if (!o.stores.length) return <><PageHeader title="Consolidated overview" /><Empty>No cold storage yet. Add one under Cold storages.</Empty></>
  const fill = v('capacityBags') ? Math.round((v('bagsInStore') / v('capacityBags')) * 100) : null
  const peak = Math.max(1, ...o.monthly.flatMap((m) => [m.inward, m.outward]))
  const income = o.incomeExpense.filter((r) => r.nature === 'INCOME'), expense = o.incomeExpense.filter((r) => r.nature === 'EXPENSE')
  return (
    <>
      <PageHeader title="Consolidated overview" subtitle={`${o.stores.length} cold storages · financial year from ${date(o.fyStart)} · as of ${date(o.asOf)}`} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Bags in store" value={n(v('bagsInStore'))} hint={`${n(v('lotsInStore'))} lots${fill !== null ? ` · ${fill}% of ${n(v('capacityBags'))}` : ''}`} />
        <Stat label="Cash + bank" value={rupees(v('cash') + v('bank'))} hint={`Cash ${rupees(v('cash'))} · Bank ${rupees(v('bank'))}`} />
        <Stat label="Parties owe" value={rupees(v('receivable'))} hint={`Owed to parties ${rupees(v('payable'))}`} />
        <Stat label="Surplus this year" value={rupees(v('surplus'))} tone={v('surplus') >= 0 ? 'good' : 'bad'} hint={`Income ${rupees(v('income'))} · Expense ${rupees(v('expense'))}`} />
        <Stat label="Peshgi out" value={rupees(v('loansOut'))} />
        <Stat label="Today" value={`${n(v('amadToday'))} in / ${n(v('nikasiToday'))} out`} hint="bags" />
        <Stat label="Farmers / traders" value={`${n(v('farmers'))} / ${n(v('traders'))}`} />
        <Stat label="Vouchers to verify" value={n(v('unverified'))} tone={v('unverified') ? 'warn' : 'default'} />
      </div>

      <Card pad={false} className="mt-4" title="By cold storage">
        <Table dense rows={o.stores} rowKey={(r) => r.id} columns={[
          { key: 'n', header: 'Cold storage', cell: (r) => <span><b>{r.name}</b>{!r.active && <Badge tone="CANCELLED" className="ml-1">off</Badge>}<div className="text-xs text-stone-500">{r.city}</div></span> },
          { key: 'b', header: 'Bags in store', align: 'right', cell: (r) => <span>{n(r.bagsInStore)}<div className="text-xs text-stone-500">{r.capacityBags ? `${Math.round((r.bagsInStore / r.capacityBags) * 100)}% full` : ''}</div></span> },
          { key: 'm', header: 'Cash + bank', align: 'right', cell: (r) => rupees(r.cash + r.bank) },
          { key: 'r', header: 'Parties owe', align: 'right', cell: (r) => rupees(r.receivable) },
          { key: 'p', header: 'Owed to parties', align: 'right', cell: (r) => rupees(r.payable) },
          { key: 'l', header: 'Peshgi out', align: 'right', cell: (r) => rupees(r.loansOut) },
          { key: 's', header: 'Surplus (FY)', align: 'right', cell: (r) => <span className={r.surplus < 0 ? 'text-red-700' : ''}>{rupees(r.surplus)}</span> },
          { key: 't', header: 'Today in / out', align: 'right', cell: (r) => `${n(r.amadToday)} / ${n(r.nikasiToday)}` },
          { key: 'c', header: 'Controls', cell: (r) => <span className="text-xs">{r.unverified ? `${n(r.unverified)} to verify` : 'All verified'}<div className="text-stone-500">{r.booksLockedUntil ? `Locked to ${date(r.booksLockedUntil)}` : 'Not locked'}</div></span> },
          { key: 'o', header: '', cell: (r) => <Button size="sm" variant="secondary" onClick={() => switchStore(r.id)}>Open</Button> },
        ]} />
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card pad={false} title="Stock by item, all stores">
          {o.stock.length ? <Table dense rows={o.stock} rowKey={(r) => r.item} columns={[
            { key: 'i', header: 'Item', cell: (r) => r.item },
            ...o.stores.map((s) => ({ key: String(s.id), header: s.name, align: 'right' as const, cell: (r: Overview['stock'][number]) => r.byStore[String(s.id)] ? n(r.byStore[String(s.id)]) : '—' })),
            { key: 't', header: 'Total', align: 'right', cell: (r) => <b>{n(r.bags)}</b> },
          ]} /> : <Empty>No stock in store.</Empty>}
        </Card>
        <Card title="Bags in and out by month, all stores">
          <div className="space-y-1.5">
            {o.monthly.map((m) => (
              <div key={m.month} className="grid grid-cols-[4.5rem_1fr] items-center gap-2 text-xs">
                <span className="text-stone-500">{m.month}</span>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2"><div className="h-2 rounded bg-brand-600" style={{ width: `${(m.inward / peak) * 100}%` }} /><span className="num">{m.inward ? n(m.inward) : ''}</span></div>
                  <div className="flex items-center gap-2"><div className="h-2 rounded bg-amber-500" style={{ width: `${(m.outward / peak) * 100}%` }} /><span className="num">{m.outward ? n(m.outward) : ''}</span></div>
                </div>
              </div>
            ))}
            <div className="flex gap-4 pt-2 text-xs text-stone-500"><span><span className="mr-1 inline-block size-2 rounded bg-brand-600" />In (amad)</span><span><span className="mr-1 inline-block size-2 rounded bg-amber-500" />Out (nikasi)</span></div>
          </div>
        </Card>
        <Card pad={false} title="Income this financial year, all stores">
          {income.length ? <Table dense rows={income} rowKey={(r) => r.head} columns={[
            { key: 'h', header: 'Head', cell: (r) => r.head }, { key: 'a', header: 'Amount', align: 'right', cell: (r) => rupees(r.amount) },
          ]} /> : <Empty>Nothing booked yet.</Empty>}
        </Card>
        <Card pad={false} title="Expenditure this financial year, all stores">
          {expense.length ? <Table dense rows={expense} rowKey={(r) => r.head} columns={[
            { key: 'h', header: 'Head', cell: (r) => r.head }, { key: 'a', header: 'Amount', align: 'right', cell: (r) => rupees(r.amount) },
          ]} /> : <Empty>Nothing booked yet.</Empty>}
        </Card>
      </div>
    </>
  )
}
