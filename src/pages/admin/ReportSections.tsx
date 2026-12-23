import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { download, qs } from '../../lib/api'
import { useCatalog, useGet, useStore } from '../../lib/hooks'
import type { PartyRow } from '../../lib/types'
import { rupees, today } from '../../lib/format'
import { Button, Card, ErrorBox, Input, Loading, Select, Stat, Tabs } from '../../components/ui'
import { DataGrid } from '../../components/DataGrid'
import { PartyPicker } from '../../components/pickers'
import { useToast } from '../../components/toast'

type Rows = Record<string, unknown>[]
interface Catalogue { registers: { key: string; title: string }[]; comparisons: { key: string; title: string }[] }

/** Date range, party and village filters shared by the register-style reports. */
function useFilters(withDates = true) {
  const store = useStore()
  const [from, setFrom] = useState<string | null>(null)
  const [to, setTo] = useState<string | null>(null)
  const [party, setParty] = useState<PartyRow | null>(null)
  const [village, setVillage] = useState('')
  const cat = useCatalog()
  const params = { from: withDates ? from ?? store.data?.season?.startDate : undefined, to: withDates ? to ?? today() : undefined, partyId: party?.id, village }
  const bar = (
    <div className="flex flex-wrap items-end gap-2 border-b border-stone-100 p-3 print:hidden">
      {withDates && <>
        <label className="text-xs text-stone-500">From<Input type="date" className="w-40" value={params.from ?? ''} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="text-xs text-stone-500">To<Input type="date" className="w-40" value={params.to ?? ''} onChange={(e) => setTo(e.target.value)} /></label>
      </>}
      <div className="w-72 text-xs text-stone-500">Party<PartyPicker value={party} onChange={setParty} placeholder="Any party" /></div>
      <label className="text-xs text-stone-500">Village<Select className="w-44" value={village} onChange={(e) => setVillage(e.target.value)}>
        <option value="">Any village</option>{(cat.data?.villages ?? []).map((v) => <option key={v.id} value={v.name}>{v.name}</option>)}
      </Select></label>
    </div>
  )
  return { params, bar }
}

function Report({ path, name, withDates = true, extra }: { path: string; name: string; withDates?: boolean; extra?: Record<string, string> }) {
  const { params, bar } = useFilters(withDates)
  const p = { ...params, ...extra }
  const q = useGet<Rows>(`${path}${qs(p)}`)
  return (
    <Card pad={false}>
      {bar}
      {q.isLoading ? <Loading /> : q.error ? <div className="p-4"><ErrorBox error={q.error} /></div>
        : <DataGrid rows={q.data!} csvPath={`${path}${qs({ ...p, format: 'csv' })}`} filename={`${name}-${today()}.csv`} />}
    </Card>
  )
}

export function Registers() {
  const cat = useGet<Catalogue>('/api/registers')
  const [sp, setSp] = useSearchParams()
  const reg = sp.get('reg') || 'amad'
  if (!cat.data) return <Loading />
  return (
    <div className="grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <nav className="flex flex-col gap-0.5 text-sm">
        {cat.data.registers.map((r) => <button key={r.key} onClick={() => setSp({ tab: 'registers', reg: r.key })}
          className={`rounded-md px-3 py-1.5 text-left ${reg === r.key ? 'bg-brand-800 text-white' : 'hover:bg-stone-100'}`}>{r.title}</button>)}
      </nav>
      <Report key={reg} path={`/api/registers/${reg}`} name={reg} />
    </div>
  )
}

export function Comparisons() {
  const cat = useGet<Catalogue>('/api/registers')
  const [sp, setSp] = useSearchParams()
  const c = sp.get('cmp') || 'amad-nikasi'
  if (!cat.data) return <Loading />
  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <nav className="flex flex-col gap-0.5 text-sm">
        {cat.data.comparisons.map((r) => <button key={r.key} onClick={() => setSp({ tab: 'compare', cmp: r.key })}
          className={`rounded-md px-3 py-1.5 text-left ${c === r.key ? 'bg-brand-800 text-white' : 'hover:bg-stone-100'}`}>{r.title}</button>)}
      </nav>
      <Report key={c} path={`/api/registers/compare/${c}`} name={c} withDates={false} />
    </div>
  )
}

export function StockSummaries() {
  const [view, setView] = useState('commodity')
  const [year, setYear] = useState(() => Number(today().slice(0, 4)))
  const summary = ['commodity', 'variety', 'grading', 'room', 'party', 'village'].includes(view)
  return (
    <>
      <Tabs value={view} onChange={setView} items={[
        { value: 'commodity', label: 'By item' }, { value: 'variety', label: 'By variety' }, { value: 'grading', label: 'By grading' },
        { value: 'room', label: 'By chamber' }, { value: 'village', label: 'By village' }, { value: 'party', label: 'By party' },
        { value: 'partyStock', label: 'Party stock (lot-wise)' }, { value: 'roomNikasi', label: 'Chamber-wise nikasi' },
        { value: 'monthly', label: 'Monthly stock for bank' }, { value: 'villages', label: 'Village index' }]} />
      {summary && <Simple key={view} path={`/api/registers/stock/summary`} params={{ by: view }} name={`stock-by-${view}`} />}
      {view === 'partyStock' && <Report path="/api/registers/stock/party" name="party-stock" withDates={false} />}
      {view === 'roomNikasi' && <Report path="/api/registers/stock/room-nikasi" name="room-nikasi" />}
      {view === 'monthly' && <>
        <div className="mb-3 flex items-center gap-2 text-sm">Year <Input type="number" className="w-28" value={year} onChange={(e) => setYear(Number(e.target.value))} /></div>
        <Simple path="/api/registers/stock/monthly" params={{ year: String(year) }} name="monthly-stock" />
      </>}
      {view === 'villages' && <Simple path="/api/registers/stock/villages" params={{}} name="village-index" />}
    </>
  )
}

function Simple({ path, params, name }: { path: string; params: Record<string, string>; name: string }) {
  const q = useGet<Rows>(`${path}${qs(params)}`)
  return (
    <Card pad={false}>
      {q.isLoading ? <Loading /> : q.error ? <div className="p-4"><ErrorBox error={q.error} /></div>
        : <DataGrid rows={q.data!} csvPath={`${path}${qs({ ...params, format: 'csv' })}`} filename={`${name}-${today()}.csv`} />}
    </Card>
  )
}

export function Dues() {
  const [sp, setSp] = useSearchParams()
  const view = sp.get('dues') || 'farmers'
  return (
    <>
      <Tabs value={view} onChange={(v) => setSp({ tab: 'dues', dues: v })} items={[
        { value: 'farmers', label: 'Due list: kisan' }, { value: 'traders', label: 'Due list: aarti (vyapari)' }, { value: 'interest', label: 'Interest chart' }]} />
      <p className="mb-3 text-sm text-stone-600">{view === 'farmers' ? 'Farmers who owe the store, counting interest not yet posted, with the bags they still hold as cover. "To" is the as-of date.'
        : view === 'traders' ? 'Every unpaid chitti, trader by trader, with days past its due date.' : 'Each open loan with interest posted so far and interest still to post up to the "To" date.'}</p>
      <Report key={view} path={`/api/registers/dues/${view}`} name={`dues-${view}`} />
    </>
  )
}

export function PartyBalances() {
  const [role, setRole] = useState('FARMER')
  const [sign, setSign] = useState('')
  const { params, bar } = useFilters(true)
  const p = { to: params.to, village: params.village, role, sign }
  const q = useGet<Rows>(`/api/registers/party-balances${qs(p)}`)
  const rows = q.data ?? []
  const owe = rows.filter((r) => Number(r.balance) > 0).reduce((s, r) => s + Number(r.balance), 0)
  const owed = -rows.filter((r) => Number(r.balance) < 0).reduce((s, r) => s + Number(r.balance), 0)
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Parties with a balance" value={rows.length} />
        <Stat label="Owe the store (Dr)" value={rupees(owe)} tone="warn" />
        <Stat label="Store owes (Cr)" value={rupees(owed)} />
        <div className="flex items-center"><a href={`/print/ledgers${qs({ role, village: params.village })}`} target="_blank" rel="noreferrer"><Button variant="secondary">Print every ledger</Button></a></div>
      </div>
      <Card pad={false}>
        {bar}
        <div className="flex gap-2 border-b border-stone-100 p-3">
          <Select className="w-44" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="FARMER">Farmers</option><option value="MERCHANT">Merchants</option><option value="SUPPLIER">Suppliers</option><option value="EMPLOYEE">Employees</option>
            <option value="TRANSPORTER">Transporters</option><option value="LABOUR">Labour</option><option value="OTHER">Others</option><option value="">All</option>
          </Select>
          <Select className="w-44" value={sign} onChange={(e) => setSign(e.target.value)}>
            <option value="">Dr and Cr</option><option value="DR">Only Dr (owe us)</option><option value="CR">Only Cr (we owe)</option>
          </Select>
          <span className="self-center text-xs text-stone-500">Balance as of the "To" date; the "From" date is not used here.</span>
        </div>
        {q.isLoading ? <Loading /> : <DataGrid rows={rows} csvPath={`/api/registers/party-balances${qs({ ...p, format: 'csv' })}`} filename={`party-balances-${p.to}.csv`} />}
      </Card>
    </>
  )
}

interface Gstr1 { b2b: Rows; b2cs: Rows; hsn: Rows; creditNotes: Rows; totals: Record<string, number>; nilRatedExempt: { invoices: number; value: number } }

export function Gstr1() {
  const toast = useToast()
  const now = today()
  // GSTR-1 is filed for the month just ended.
  const [month, setMonth] = useState(() => {
    const y = Number(now.slice(0, 4)), m = Number(now.slice(5, 7))
    return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
  })
  const from = `${month}-01`
  const end = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)
  const to = `${month}-${String(end.getDate()).padStart(2, '0')}`
  const [section, setSection] = useState<'b2b' | 'b2cs' | 'hsn' | 'creditNotes'>('b2cs')
  const q = useGet<Gstr1>(`/api/registers/gstr1${qs({ from, to })}`)
  const d = q.data
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        Return period <div className="w-48"><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></div>
        <span className="text-stone-500">Outward supplies are rent bills (GST rate and HSN/SAC come from each item in Masters) and the store's own invoices, numbered S1, S2 and so on.</span>
      </div>
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : d && <>
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat label="Taxable invoices" value={Number(d.totals.invoices)} />
          <Stat label="Taxable value" value={rupees(Number(d.totals.taxable))} />
          <Stat label="CGST + SGST" value={rupees(Number(d.totals.cgst) + Number(d.totals.sgst))} />
          <Stat label="IGST" value={rupees(Number(d.totals.igst))} />
          <Stat label="Nil-rated / exempt" value={rupees(Number(d.nilRatedExempt.value))} hint={`${d.nilRatedExempt.invoices} bills`} />
        </div>
        <Tabs value={section} onChange={setSection} items={[{ value: 'b2b', label: `B2B (${d.b2b.length})` }, { value: 'b2cs', label: `B2CS (${d.b2cs.length})` },
          { value: 'hsn', label: `HSN summary (${d.hsn.length})` }, { value: 'creditNotes', label: `Kiraya wapsi (${d.creditNotes.length})` }]} />
        <Card pad={false} actions={<Button size="sm" variant="secondary" onClick={() => download(`/api/registers/gstr1${qs({ from, to, format: 'csv', section })}`, `gstr1-${section}-${month}.csv`).catch((e: Error) => toast('err', e.message))}>Excel (CSV)</Button>}
          title={section === 'b2b' ? 'B2B invoices (receivers with GSTIN)' : section === 'b2cs' ? 'B2C small, by place of supply and rate' : section === 'hsn' ? 'HSN / SAC-wise summary' : 'Credit notes (rent refunds)'}>
          <DataGrid rows={d[section]} />
        </Card>
      </>}
    </>
  )
}
