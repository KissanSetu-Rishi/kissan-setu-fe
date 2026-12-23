import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { api } from '../../../lib/api'
import { useAction, useGet } from '../../../lib/hooks'
import { date, rupees, today, toPaise } from '../../../lib/format'
import { moneyBody, newMoney } from '../../../lib/money'
import { bp, fyLabel, groupTree, headAllowed, lastYearEnd, percent, SA, useChart, type AssetRow, type BillDetail, type BillRow } from '../../../lib/store-accounts'
import { Button, Card, ErrorBox, Field, Input, Loading, Modal, PageHeader, Select, Stat, StatusBadge, Table, Tabs } from '../../../components/ui'
import { MoneyFields } from '../../../components/MoneyFields'
import { HeadSelect, UndoModal } from './common'

/** The fixed asset register: what the store owns to work with, and its yearly depreciation. */
export default function Assets() {
  const { t } = useTranslation()
  const [status, setStatus] = useState<AssetRow['status'] | ''>('IN_USE')
  const q = useGet<AssetRow[]>(`${SA}/assets`)
  const [adding, setAdding] = useState(false)
  const [depreciating, setDepreciating] = useState(false)
  const [act, setAct] = useState<{ asset: AssetRow; what: 'sell' | 'undo-sale' | 'cancel' } | null>(null)
  const all = q.data ?? []
  const inUse = all.filter((a) => a.status === 'IN_USE')
  const sum = (k: 'cost' | 'writtenOff' | 'bookValue') => rupees(inUse.reduce((s, a) => s + a[k], 0))
  const close = () => setAct(null)
  return (
    <>
      <PageHeader title={t('nav.assets')} subtitle="Plant, building, vehicles and the like. Depreciation is posted once a year, on 31 March, for the days each asset was in use."
        actions={<><Button variant="secondary" onClick={() => setDepreciating(true)}>Depreciation</Button><Button onClick={() => setAdding(true)}>+ Asset</Button></>} />
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : <>
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="In use" value={inUse.length} /><Stat label="Cost" value={sum('cost')} /><Stat label="Written off" value={sum('writtenOff')} /><Stat label="Book value" value={sum('bookValue')} />
        </div>
        <Tabs value={status} onChange={setStatus} items={[{ value: 'IN_USE', label: t('status.IN_USE') }, { value: 'SOLD', label: t('status.SOLD') }, { value: 'CANCELLED', label: t('status.CANCELLED') }, { value: '', label: t('common.all') }]} />
        <Card pad={false}>
          <Table rows={all.filter((a) => !status || a.status === status)} rowKey={(a) => a.id} columns={[
            { key: 'n', header: '#', cell: (a) => a.assetNo },
            { key: 'a', header: 'Asset', cell: (a) => <span className="font-medium">{a.name}<div className="text-xs font-normal text-stone-500">{a.account}{a.billId && <> · <Link className="text-brand-800" to={`/accounts/bills/${a.billId}`}>supplier bill</Link></>}</div></span> },
            { key: 'f', header: 'In use from', cell: (a) => date(a.inUseFrom) },
            { key: 'r', header: 'Rate', cell: (a) => <span>{percent(a.rateBpYearly)} {a.method}</span> },
            { key: 'c', header: 'Cost', align: 'right', cell: (a) => rupees(a.cost) },
            { key: 'w', header: 'Written off', align: 'right', cell: (a) => <span>{rupees(a.writtenOff)}{a.depreciatedTo && <div className="text-xs text-stone-500">to {date(a.depreciatedTo)}</div>}</span> },
            { key: 'b', header: 'Book value', align: 'right', cell: (a) => a.status === 'IN_USE' ? <b>{rupees(a.bookValue)}</b> : '—' },
            { key: 's', header: t('common.status'), cell: (a) => <span><StatusBadge status={a.status} />{a.status === 'SOLD' && <div className="text-xs text-stone-500">{a.saleAmount ? `for ${rupees(a.saleAmount)}` : 'scrapped'}, {date(a.soldOn)}</div>}</span> },
            { key: 'x', header: '', align: 'right', cell: (a) => <div className="flex justify-end gap-1">
              {a.status === 'IN_USE' && <><Button size="sm" variant="secondary" onClick={() => setAct({ asset: a, what: 'sell' })}>Sell / scrap</Button><Button size="sm" variant="ghost" onClick={() => setAct({ asset: a, what: 'cancel' })}>Cancel</Button></>}
              {a.status === 'SOLD' && <Button size="sm" variant="ghost" onClick={() => setAct({ asset: a, what: 'undo-sale' })}>Undo sale</Button>}</div> },
          ]} />
        </Card>
      </>}
      {adding && <AssetForm assets={all} onClose={() => setAdding(false)} />}
      {depreciating && <Depreciation assets={inUse} onClose={() => setDepreciating(false)} />}
      {act?.what === 'sell' && <SellAsset asset={act.asset} onClose={close} />}
      {act?.what === 'undo-sale' && <UndoModal noDate title={`Undo the sale of ${act.asset.name}?`} path={`${SA}/assets/${act.asset.id}/undo-sale`} done="Sale undone" action="Undo sale" onClose={close}>
        <p>The asset comes back into use, and the part-year depreciation booked with the sale is taken back.</p></UndoModal>}
      {act?.what === 'cancel' && <UndoModal noDate title={`Cancel ${act.asset.name}?`} path={`${SA}/assets/${act.asset.id}/cancel`} done="Asset cancelled" action="Cancel asset" onClose={close}>
        <p>For an asset entered by mistake. One that was already depreciated needs its depreciation undone first; one that is sold or broken goes through Sell / scrap.</p></UndoModal>}
    </>
  )
}

function AssetForm({ assets, onClose }: { assets: AssetRow[]; onClose: () => void }) {
  const [source, setSource] = useState<AssetRow['source']>('PAID')
  const [f, setF] = useState({ name: '', accountId: '' as number | '', billId: '' as number | '', inUseFrom: today(), cost: '', method: 'WDV', rate: '', salvage: '', opening: '', depreciatedTo: '', remark: '' })
  const [money, setMoney] = useState(() => newMoney('BANK'))
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))
  const cost = toPaise(f.cost), salvage = toPaise(f.salvage), opening = source === 'OPENING' ? toPaise(f.opening) : 0
  const older = source === 'OPENING' || source === 'BOOKED'
  const tooMuch = cost > 0 && opening + salvage > cost
  const badRate = bp(f.rate) < 0 || bp(f.rate) > 10_000
  const save = useAction(() => api.post(`${SA}/assets`, {
    name: f.name.trim(), accountId: f.accountId, source, inUseFrom: f.inUseFrom || null, cost, method: f.method, rateBpYearly: bp(f.rate), salvage, remark: f.remark || null,
    ...(source === 'BILL' ? { billId: f.billId } : {}), ...(source === 'OPENING' ? { openingDepreciation: opening } : {}), ...(older ? { depreciatedTo: f.depreciatedTo || null } : {}),
    ...(source === 'PAID' ? { mode: money.mode, moneyAccountId: money.moneyAccountId || null } : {}),
  }), `${f.name.trim()} added to the register`)
  const ready = f.name.trim() && f.accountId && cost > 0 && salvage >= 0 && opening >= 0 && !tooMuch && !badRate && (source !== 'BILL' || f.billId)
  return (
    <Modal open wide onClose={onClose} title="Add an asset" footer={<Button disabled={!ready} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Add asset</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Where it came from" className="sm:col-span-2"><Select value={source} onChange={(e) => { setSource(e.target.value as AssetRow['source']); set({ billId: '' }) }}>
          <option value="PAID">Bought and paid for now</option><option value="BILL">On a supplier bill already entered</option>
          <option value="OPENING">Owned before these books began</option><option value="BOOKED">Its value is already in the ledger: only list it</option></Select></Field>
        {source === 'BILL' && <FromBill assets={assets} billId={f.billId} onBill={(billId) => set({ billId, accountId: '', cost: '' })} onPick={set} />}
        <Field label="Asset name *"><Input value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ammonia compressor" /></Field>
        <Field label="Ledger under Fixed Assets *" hint={source === 'BILL' ? 'The same ledger as on the bill' : undefined}><HeadSelect use="ASSET" value={f.accountId} onChange={(accountId) => set({ accountId })} noNew={source === 'BILL' || source === 'BOOKED'} /></Field>
        <Field label="Cost (₹) *"><Input inputMode="decimal" value={f.cost} onChange={(e) => set({ cost: e.target.value })} /></Field>
        <Field label="In use from" hint={source === 'PAID' ? 'The payment is booked on this day' : undefined}><Input type="date" value={f.inUseFrom} onChange={(e) => set({ inUseFrom: e.target.value })} /></Field>
        <Field label="Depreciation method"><Select value={f.method} onChange={(e) => set({ method: e.target.value })}><option value="WDV">Reducing value (WDV)</option><option value="SLM">Equal yearly amounts (SLM)</option></Select></Field>
        <Field label="Rate % per year" hint="Empty = not depreciated, like land" error={badRate ? 'Between 0 and 100' : undefined}><Input inputMode="decimal" value={f.rate} onChange={(e) => set({ rate: e.target.value })} /></Field>
        <Field label="Scrap value (₹)" hint="Depreciation stops here" error={tooMuch ? 'More than the cost, with earlier depreciation' : undefined}><Input inputMode="decimal" value={f.salvage} onChange={(e) => set({ salvage: e.target.value })} /></Field>
        {source === 'OPENING' && <Field label="Already written off (₹)"><Input inputMode="decimal" value={f.opening} onChange={(e) => set({ opening: e.target.value })} /></Field>}
        {older && <Field label="Depreciated up to" hint="Empty = 31 March before this financial year"><Input type="date" value={f.depreciatedTo} onChange={(e) => set({ depreciatedTo: e.target.value })} /></Field>}
        {source === 'PAID' && <MoneyFields noDate value={money} onChange={setMoney} />}
        <Field label="Remark" className="sm:col-span-2"><Input value={f.remark} onChange={(e) => set({ remark: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

/** Picks a line of a supplier bill and fills the form with what of it is not yet in the register. */
function FromBill({ assets, billId, onBill, onPick }: {
  assets: AssetRow[]; billId: number | ''; onBill: (id: number | '') => void; onPick: (p: { name: string; accountId: number; cost: string; inUseFrom: string }) => void
}) {
  const bills = useGet<BillRow[]>(`${SA}/bills`)
  const bill = useGet<BillDetail>(billId ? `${SA}/bills/${billId}` : null)
  const chart = useChart()
  const heads = new Set(groupTree(chart.data ?? [], 'FIXED_ASSETS').flatMap((g) => g.accounts.filter((a) => headAllowed(a, g.nature, 'ASSET')).map((a) => a.id)))
  const lines = (bill.data?.lines ?? []).filter((l) => heads.has(l.accountId))
  const free = (accountId: number) => lines.filter((l) => l.accountId === accountId).reduce((s, l) => s + l.amount + (bill.data!.gstCredit ? 0 : l.gst), 0)
    - assets.filter((a) => a.billId === billId && a.accountId === accountId && a.status !== 'CANCELLED').reduce((s, a) => s + a.cost, 0)
  return (
    <div className="space-y-2 sm:col-span-2">
      <Field label="Supplier bill *"><Select value={billId} onChange={(e) => onBill(e.target.value ? Number(e.target.value) : '')}>
        <option value="">Choose bill…</option>
        {bills.data?.filter((b) => b.status === 'POSTED').map((b) => <option key={b.id} value={b.id}>#{b.docNo} · {b.partyName} · {date(b.billDate)} · {rupees(b.total)}</option>)}
      </Select></Field>
      {bill.data && chart.data && (lines.length === 0 ? <p className="text-sm text-amber-800">No line of this bill is booked to a ledger under Fixed Assets.</p> : (
        <div className="space-y-1">{lines.map((l) => {
          const cost = Math.min(l.amount + (bill.data!.gstCredit ? 0 : l.gst), free(l.accountId))
          return (
            <button key={l.id} type="button" disabled={cost <= 0} onClick={() => onPick({ name: l.description || l.account, accountId: l.accountId, cost: String(cost / 100), inUseFrom: bill.data!.billDate })}
              className="focus-ring flex w-full justify-between gap-3 rounded-lg border border-stone-200 px-3 py-2 text-left text-sm hover:bg-brand-50 disabled:text-stone-400">
              <span>{l.description || l.account}<span className="block text-xs text-stone-500">{l.account}</span></span>
              <span className="num">{cost > 0 ? `${rupees(cost)} to register` : 'already in the register'}</span></button>)
        })}</div>))}
    </div>
  )
}

function SellAsset({ asset, onClose }: { asset: AssetRow; onClose: () => void }) {
  const [amount, setAmount] = useState('')
  const [money, setMoney] = useState(() => newMoney('BANK'))
  const paise = toPaise(amount)
  const from = asset.depreciatedTo && asset.depreciatedTo > asset.inUseFrom ? asset.depreciatedTo : asset.inUseFrom
  const early = money.date < from
  const go = useAction(() => api.post(`${SA}/assets/${asset.id}/sell`, { amount: paise, ...moneyBody(money) }), paise ? `${asset.name} sold for ${rupees(paise)}` : `${asset.name} scrapped`)
  return (
    <Modal open onClose={onClose} title={`Sell or scrap ${asset.name}`}
      footer={<Button disabled={!amount.trim() || paise < 0 || early} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>{amount.trim() && paise === 0 ? 'Scrap it' : 'Sell'}</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Sold for (₹) *" hint="0 = scrapped for nothing"><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></Field>
        {paise > 0 ? <MoneyFields value={money} onChange={setMoney} minDate={from} into />
          : <Field label="Date"><Input type="date" min={from} value={money.date} onChange={(e) => setMoney({ ...money, date: e.target.value })} /></Field>}
      </div>
      <p className="mt-3 text-sm text-stone-600">Book value is {rupees(asset.bookValue)} today. Depreciation up to the sale is booked first, and the gain or loss is worked out from what is left. GST on the sale is not worked out here.</p>
      {early && <p className="mt-2 text-sm text-red-700">It is in use or already depreciated up to {date(from)}; use that day or later.</p>}
    </Modal>
  )
}

function Depreciation({ assets, onClose }: { assets: AssetRow[]; onClose: () => void }) {
  const latest = lastYearEnd(today())
  const years = [0, 1, 2, 3].map((k) => `${Number(latest.slice(0, 4)) - k}-03-31`)
  const [yearEnd, setYearEnd] = useState(latest)
  const [undo, setUndo] = useState(false)
  const pending = assets.filter((a) => a.inUseFrom <= yearEnd && (!a.depreciatedTo || a.depreciatedTo < yearEnd))
  const go = useAction(() => api.post<{ assets: number; total: number }>(`${SA}/depreciation`, { yearEnd }), (r) => `${rupees(r.total)} written off on ${r.assets} asset${r.assets === 1 ? '' : 's'}`)
  if (undo) return <UndoModal noDate title={`Undo depreciation of ${fyLabel(yearEnd)}?`} path={`${SA}/depreciation/undo`} body={{ yearEnd }} done={`Depreciation of ${fyLabel(yearEnd)} undone`} action="Undo depreciation" onClose={onClose}>
    <p>It can be posted again afterwards, for example after correcting a rate.</p></UndoModal>
  return (
    <Modal open onClose={onClose} title="Yearly depreciation" footer={<>
      <Button variant="ghost" onClick={() => setUndo(true)}>Undo {fyLabel(yearEnd)}</Button>
      <Button disabled={!pending.length} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Post for {pending.length} asset{pending.length === 1 ? '' : 's'}</Button></>}>
      <Field label="Year ending 31 March"><Select value={yearEnd} onChange={(e) => setYearEnd(e.target.value)}>{years.map((y) => <option key={y} value={y}>{fyLabel(y)}</option>)}</Select></Field>
      {pending.length ? <ul className="mt-3 max-h-56 divide-y divide-stone-100 overflow-y-auto text-sm">{pending.map((a) => (
        <li key={a.id} className="flex justify-between gap-3 py-1.5"><span>{a.name}</span><span className="num text-stone-500">{rupees(a.bookValue)} · {percent(a.rateBpYearly)} {a.method}</span></li>))}</ul>
        : <p className="mt-3 text-sm text-stone-600">Every asset in use is already depreciated for {fyLabel(yearEnd)}.</p>}
      <p className="mt-3 text-xs text-stone-500">Days in use are counted, by the rate entered for each asset. The income-tax half-year rule is not applied.</p>
    </Modal>
  )
}
