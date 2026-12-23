import clsx from 'clsx'
import { useEffect, useState, type ReactNode } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { Printer } from 'lucide-react'
import { useGet, useStore } from '../../lib/hooks'
import type { ChittiRow, GatePassRow, LotDetail, SaleRow, Statement } from '../../lib/types'
import { date, drcr, kg, location, n, rupees, today } from '../../lib/format'
import { Button, ErrorBox, Loading } from '../../components/ui'

/** Print frame: store letterhead, A4 or 80 mm thermal width, Print button hidden on paper. */
function Paper({ title, children }: { title: string; children: ReactNode }) {
  const [sp, setSp] = useSearchParams()
  const thermal = sp.get('paper') === 'thermal'
  const store = useStore()
  useEffect(() => { document.title = title }, [title])
  return (
    <div className="min-h-full bg-stone-200 py-6 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex max-w-[190mm] items-center justify-between gap-2 px-2">
        <div className="flex gap-1 rounded-lg bg-white p-1 text-sm">
          <button className={clsx('rounded px-3 py-1', !thermal && 'bg-brand-800 text-white')} onClick={() => setSp({})}>A4</button>
          <button className={clsx('rounded px-3 py-1', thermal && 'bg-brand-800 text-white')} onClick={() => setSp({ paper: 'thermal' })}>Thermal 80 mm</button>
        </div>
        <Button onClick={() => window.print()}><Printer className="size-4" /> Print</Button>
      </div>
      <div className={clsx('print-page mx-auto bg-white p-6 text-stone-900 shadow', thermal ? 'paper-thermal p-2' : 'paper-a4')}>
        <header className={clsx('border-b-2 border-stone-800 pb-2 text-center', thermal ? 'mb-2' : 'mb-4')}>
          <div className={clsx('font-bold uppercase', thermal ? 'text-sm' : 'text-xl')}>{store.data?.name}</div>
          <div className="text-xs">{[store.data?.address, store.data?.city].filter(Boolean).join(', ')}{store.data?.phone ? ` · Ph ${store.data.phone}` : ''}</div>
          {store.data?.licenseNo && <div className="text-xs">Licence {store.data.licenseNo}{store.data.gstin ? ` · GSTIN ${store.data.gstin}` : ''}</div>}
          <div className={clsx('mt-1 font-semibold', thermal ? 'text-xs' : 'text-base')}>{title}</div>
        </header>
        {children}
      </div>
    </div>
  )
}

function Grid({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <table className="w-full text-sm">
      <tbody>{rows.map(([k, v]) => <tr key={k} className="border-b border-dotted border-stone-300"><td className="w-2/5 py-1 pr-2 text-stone-600">{k}</td><td className="py-1 font-medium">{v}</td></tr>)}</tbody>
    </table>
  )
}

function Sign() {
  return <div className="mt-10 flex justify-between text-xs"><span>Party signature</span><span>For the cold store (munshi)</span></div>
}

/** Parcha / amad slip given to the farmer at inward. */
export function PrintParcha() {
  const { id } = useParams()
  const q = useGet<LotDetail>(`/api/lots/${id}`)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const l = q.data!
  return (
    <Paper title={`Amad Parcha / आमद पर्ची · Lot ${l.lotNo}`}>
      <Grid rows={[
        ['Lot no. / लॉट', l.lotNo], ['Date / तारीख', date(l.inwardDate)], ['Farmer / किसान', `${l.farmerName ?? ''}`], ['Village / गाँव', l.farmerVillage ?? '—'],
        ['Variety / किस्म', `${l.variety ?? '—'}${l.varietyHi ? ` (${l.varietyHi})` : ''}`], ['Grading', l.grading ?? '—'], ['Marka / मार्का', l.marka ?? '—'],
        ['Bags / बोरे', <span key="bags" className="text-lg">{n(l.bagsIn)}</span>], ['Weight / वज़न', kg(l.weightInG)], ['Location / जगह', location(l)],
      ]} />
      <p className="mt-3 text-xs">Rent is charged per bag for the season as per the store tariff. Bags under peshgi (loan) are released only after it is cleared. Please keep this slip.</p>
      <Sign />
    </Paper>
  )
}

/** Gate pass (nikasi): shown at the gate and handed to the driver. */
export function PrintGatePass() {
  const { id } = useParams()
  const q = useGet<GatePassRow>(`/api/gate-passes/${id}`)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const g = q.data!
  return (
    <Paper title={`Gate Pass / गेट पास · No. ${g.gpNo}`}>
      <Grid rows={[
        ['Gate pass no.', g.gpNo], ['Date', date(g.gpDate)], ['Lot no.', `${g.lotNo}${g.marka ? ` · ${g.marka}` : ''}`], ['Variety', g.variety ?? '—'], ['From location', location(g)],
        ['Farmer / किसान', `${g.farmerName}${g.farmerVillage ? `, ${g.farmerVillage}` : ''}`], ['Lifted by / उठाने वाला', g.lifterName],
        ...(g.saudaNo ? [['Sauda no.', `${g.saudaNo}${g.saleRate ? ` @ ${rupees(g.saleRate)}/bag` : ''}`] as [string, ReactNode]] : []),
        ['Bags / बोरे', <span key="bags" className="text-lg">{n(g.bags)}</span>], ['Weight', kg(g.weightG)], ['Vehicle / गाड़ी', g.vehicle ?? '—'], ['Transport', g.transport ?? '—'],
        ['Bilti no.', g.biltiNo ?? '—'], ['Driver phone', g.driverPhone ?? '—'],
        ...(g.unloadingSlipNo ? [['Unloading slip', `#${g.unloadingSlipNo}`] as [string, ReactNode]] : []),
        ...(g.deliveredTo ? [['Delivered to', g.deliveredTo] as [string, ReactNode]] : []),
      ]} />
      {g.rentBillNo && (
        <div className="mt-4 border-t-2 border-stone-800 pt-2">
          <div className="mb-1 text-sm font-semibold">{g.billType === 'NAGAD' ? 'Cash memo / नकद रसीद' : 'Rent bill / किराया बिल'} #{g.rentBillNo}</div>
          <Grid rows={[
            ['Bags billed', `${n(g.rentBags ?? 0)} × ${rupees(g.rentRate)}${g.rentFactor && g.rentFactor !== 'FULL' ? ` (${g.rentFactor.toLowerCase()} rent, ${g.rentDays} days)` : ` (${g.rentDays} days)`}`],
            ['Rent', rupees(g.rentGross)],
            ...(g.rentDiscount ? [['Discount', `− ${rupees(g.rentDiscount)}`] as [string, ReactNode]] : []),
            ...((g.cgst ?? 0) + (g.sgst ?? 0) + (g.igst ?? 0) > 0 ? [['GST', `CGST ${rupees(g.cgst)} · SGST ${rupees(g.sgst)} · IGST ${rupees(g.igst)}`] as [string, ReactNode]] : []),
            ['Total', <b key="t">{rupees(g.rentAmount)}{g.billType === 'NAGAD' ? ' received in cash' : " to the farmer's account"}</b>],
          ]} />
        </div>
      )}
      <Sign />
    </Paper>
  )
}

/** Sauda note / takpatti for buyer and seller. */
export function PrintSale() {
  const { id } = useParams()
  const q = useGet<SaleRow>(`/api/sales/${id}`)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const s = q.data!
  return (
    <Paper title={`Sauda Note / सौदा पत्र · No. ${s.saudaNo}`}>
      <Grid rows={[
        ['Sauda no.', s.saudaNo], ['Date', date(s.saleDate)], ['Seller (farmer)', `${s.sellerName}${s.sellerVillage ? `, ${s.sellerVillage}` : ''}`], ['Buyer (merchant)', s.buyerName],
        ['Lot', `${s.lotNo}${s.boughtLotNo && s.boughtLotNo !== s.lotNo ? ` → ${s.boughtLotNo}` : ''}`], ['Variety', s.variety ?? '—'],
        ['Bags', n(s.bags)], ['Rate per bag', rupees(s.rate)], ['Amount', <span key="amount" className="text-lg">{rupees(s.amount)}</span>],
        ['Due date', `${date(s.dueDate)} (${s.dueDays} days)`], ['Received so far', rupees(s.amountReceived)], ['Balance due', rupees(s.amountDue)],
        ['Lifted', `${n(s.dispatchedBags)} of ${n(s.bags)} bags`], ['Status', s.status],
      ]} />
      <Sign />
    </Paper>
  )
}

/** Party statement (hisaab). */
export function PrintStatement() {
  const { id } = useParams()
  const q = useGet<Statement>(`/api/parties/${id}/statement`)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const s = q.data!
  return (
    <Paper title={`Statement of Account / खाता विवरण`}>
      <StatementBody s={s} />
    </Paper>
  )
}

function StatementBody({ s }: { s: Statement }) {
  const [printedOn] = useState(today)
  return (
    <>
      <div className="mb-3 text-sm"><b>{s.party?.name}</b> ({s.party?.code}){s.party?.fatherName ? ` S/o ${s.party.fatherName}` : ''}{s.party?.village ? `, ${s.party.village}` : ''}{s.party?.phone ? ` · ${s.party.phone}` : ''}
        <div className="text-xs text-stone-600">Printed {date(printedOn)} · Dr = owes the store, Cr = store owes the party</div></div>
      <table className="w-full text-xs">
        <thead><tr className="border-y border-stone-800 text-left"><th className="py-1">Date</th><th>Particulars</th><th className="text-right">Dr</th><th className="text-right">Cr</th><th className="text-right">Balance</th></tr></thead>
        <tbody>
          {s.lines.map((l, i) => (
            <tr key={i} className="border-b border-dotted border-stone-300 align-top">
              <td className="whitespace-nowrap py-1 pr-2">{date(l.date)}</td><td className="pr-2">{l.narration}</td>
              <td className="num text-right">{l.debit ? rupees(l.debit) : ''}</td><td className="num text-right">{l.credit ? rupees(l.credit) : ''}</td><td className="num whitespace-nowrap pl-2 text-right">{drcr(l.balance)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr className="border-t-2 border-stone-800 font-semibold"><td colSpan={2} className="py-1">Total / closing</td><td className="num whitespace-nowrap pl-2 text-right">{rupees(s.totalDebit)}</td><td className="num whitespace-nowrap pl-2 text-right">{rupees(s.totalCredit)}</td><td className="num whitespace-nowrap pl-2 text-right">{drcr(s.closing)}</td></tr></tfoot>
      </table>
      <Sign />
    </>
  )
}

/** Takpatti: the storage tag for a lot (latest tag, or the one asked for). */
export function PrintTakpatti() {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const q = useGet<LotDetail>(`/api/lots/${id}`)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const l = q.data!
  const tag = l.takpattis?.find((x) => x.id === Number(sp.get('tag'))) ?? l.takpattis?.[0]
  return (
    <Paper title={`Takpatti / तकपट्टी${tag ? ` · No. ${tag.takpattiNo}` : ''}`}>
      <Grid rows={[
        ['Takpatti no.', tag?.takpattiNo ?? '—'], ['Date', date(tag?.takpattiDate ?? l.inwardDate)], ['Lot (amad) no.', l.lotNo],
        ['Farmer / किसान', `${l.farmerName ?? ''}${l.farmerVillage ? `, ${l.farmerVillage}` : ''}`], ['Commodity', `${l.commodity} · ${l.variety ?? '—'}`],
        ['Marka', l.marka ?? '—'], ['Position / जगह', <span key="p" className="text-lg">{tag?.position ?? location(l)}</span>],
        ['Bags / बोरे', <span key="b" className="text-lg">{n(tag?.bags ?? l.balance)}</span>], ['Weight', kg(tag?.weightG ?? l.weightBalanceG)],
        ['Condition', l.goodsCondition ?? '—'],
      ]} />
    </Paper>
  )
}

/** Unloading slip for the chamber crew. */
export function PrintUnloading() {
  const { id } = useParams()
  const q = useGet<{ id: number; slipNo: number; slipDate: string; lotNo: string; marka: string | null; farmerName: string; deliveredTo: string | null; bags: number; unloadType: string; vehicle: string | null; remark: string | null; room: string | null; floor: number | null; rack: string | null; saudaNo: number | null }[]>('/api/unloading-slips')
  if (q.isLoading) return <Loading />
  const s = q.data?.find((x) => x.id === Number(id))
  if (!s) return <ErrorBox error="Unloading slip not found" />
  return (
    <Paper title={`Unloading Slip / अनलोडिंग स्लिप · No. ${s.slipNo}`}>
      <Grid rows={[
        ['Date', date(s.slipDate)], ['Lot', `${s.lotNo}${s.marka ? ` · ${s.marka}` : ''}`], ['From', <span key="f" className="text-lg">{location(s)}</span>],
        ['Farmer', s.farmerName], ['Deliver to', s.deliveredTo ?? '—'], ['Sauda', s.saudaNo ? `#${s.saudaNo}` : '—'],
        ['Bags to pull', <span key="b" className="text-lg">{n(s.bags)}</span>], ['Type', { SEEDHI: 'Seedhi (as is)', KATAI: 'Katai (re-sort)', DUMP: 'Dump' }[s.unloadType] ?? s.unloadType],
        ['Vehicle', s.vehicle ?? '—'], ['Note', s.remark ?? '—'],
      ]} />
      <Sign />
    </Paper>
  )
}

/** Chitti bilti: the trader's bill on weighed bags. */
export function PrintChitti() {
  const { id } = useParams()
  const q = useGet<ChittiRow>(`/api/chittis/${id}`)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const c = q.data!
  const perKg = c.rateUnit === 'KG'
  return (
    <Paper title={`Chitti Bilti / चिट्ठी बिल्टी · No. ${c.chittiNo}`}>
      <Grid rows={[
        ['Date', date(c.chittiDate)], ['Trader / व्यापारी', c.buyerName], ['Farmer / किसान', `${c.sellerName}${c.sellerVillage ? `, ${c.sellerVillage}` : ''}`],
        ['Sauda · gate pass', `#${c.saudaNo ?? '—'} · GP ${c.gpNo ?? '—'}`], ['Lot', `${c.lotNo}${c.marka ? ` · ${c.marka}` : ''} · ${c.variety ?? ''}`],
        ['Bilti · transport', `${c.biltiNo ?? '—'} · ${c.transport ?? '—'}`], ['Vehicle', c.vehicle ?? '—'], ['Delivered to', c.deliveredTo ?? '—'],
        ['Bags', n(c.bags)], ['Weighbridge', kg(c.grossWeightG)], ['− Daghi', kg(c.daghiG)], ['+ Kanta / − Chhala', `${kg(c.kantaG)} / ${kg(c.chhalaG)}`],
        ['Final weight', <b key="w">{kg(c.finalWeightG)} (avg {c.bags ? (c.finalWeightG / 1000 / c.bags).toFixed(1) : '—'} kg)</b>],
        ['Rate', `${rupees(c.rate, perKg)} per ${perKg ? 'kg' : 'bag'}`], ['Goods value', rupees(c.goodsAmount)],
        ...(c.commission ? [['Aarti commission', rupees(c.commission)] as [string, ReactNode]] : []),
        ['Total payable', <span key="t" className="text-lg">{rupees(c.total)}</span>], ['Due date', `${date(c.dueDate)} (${c.dueDays} days)`],
        ['Received', rupees(c.amountReceived)], ['Balance', rupees(c.amountDue)],
      ]} />
      <Sign />
    </Paper>
  )
}

interface Preview {
  partyName: string; asOf: string; ledgerBalance: number; unbilledRent: number; accruedInterest: number; openLoanPrincipal: number; net: number; payableToParty: number
  rentLines: { lotNo: string; bags: number; rate: number; days: number; factor: string; amount: number }[]
  loanLines: { loanNo: number; kind: string; startDate: string; principal: number; outstanding: number; rateBpMonthly: number; days: number; interest: number }[]
}
interface StockLine { lotNo: string; inwardDate: string; item: string; variety: string | null; marka: string | null; location: string | null; bags: number; soldBags: number }
interface ChittiLine { chittiNo: number; date: string; lotNo: string; farmer: string; bags: number; weightG: number; rate: number; total: number; received: number; balance: number; dueDate: string; status: string }

/** Kisan parcha (final): what is in store, rent and interest to date, and the net hisaab. */
export function PrintKisanParcha() {
  const { id } = useParams()
  const pv = useGet<Preview>(`/api/settlements/${id}`)
  const st = useGet<Statement>(`/api/parties/${id}/statement`)
  const stock = useGet<StockLine[]>(`/api/registers/stock/party?partyId=${id}`)
  if (pv.isLoading || st.isLoading || stock.isLoading) return <Loading />
  if (pv.error || st.error) return <ErrorBox error={pv.error ?? st.error} />
  const p = pv.data!
  const s = st.data!
  return (
    <Paper title="Kisan Parcha / किसान पर्चा">
      <div className="mb-3 text-sm"><b>{s.party?.name}</b> ({s.party?.code}){s.party?.fatherName ? ` S/o ${s.party.fatherName}` : ''}{s.party?.village ? `, ${s.party.village}` : ''}
        <div className="text-xs text-stone-600">Hisaab as of {date(p.asOf)}</div></div>
      {!!stock.data?.length && <>
        <div className="mb-1 text-xs font-semibold uppercase">Maal in store / भंडार में माल</div>
        <table className="mb-3 w-full text-xs"><thead><tr className="border-y border-stone-800 text-left"><th className="py-1">Lot</th><th>Amad</th><th>Item</th><th>Marka</th><th>Place</th><th className="text-right">Bags</th><th className="text-right">Sold</th></tr></thead>
          <tbody>{stock.data.map((l) => <tr key={l.lotNo} className="border-b border-dotted border-stone-300"><td className="py-1">{l.lotNo}</td><td>{date(l.inwardDate)}</td><td>{l.item}{l.variety ? ` / ${l.variety}` : ''}</td><td>{l.marka}</td><td>{l.location}</td><td className="num text-right">{n(Number(l.bags))}</td><td className="num text-right">{Number(l.soldBags) ? n(Number(l.soldBags)) : ''}</td></tr>)}</tbody></table>
      </>}
      {!!p.rentLines.length && <>
        <div className="mb-1 text-xs font-semibold uppercase">Kiraya to date / किराया</div>
        <table className="mb-3 w-full text-xs"><tbody>{p.rentLines.map((r) => <tr key={r.lotNo} className="border-b border-dotted border-stone-300"><td className="py-1">Lot {r.lotNo}</td><td>{n(r.bags)} bags × {rupees(r.rate)}</td><td>{r.days} days {r.factor !== 'FULL' ? `(${r.factor.toLowerCase()})` : ''}</td><td className="num text-right">{rupees(r.amount)}</td></tr>)}</tbody></table>
      </>}
      {!!p.loanLines.length && <>
        <div className="mb-1 text-xs font-semibold uppercase">Peshgi and interest / पेशगी और ब्याज</div>
        <table className="mb-3 w-full text-xs"><tbody>{p.loanLines.map((l) => <tr key={l.loanNo} className="border-b border-dotted border-stone-300"><td className="py-1">#{l.loanNo} {l.kind.toLowerCase()} from {date(l.startDate)}</td><td>{rupees(l.outstanding)} @ {l.rateBpMonthly / 100}%/month</td><td>{l.days} days</td><td className="num text-right">{rupees(l.interest)}</td></tr>)}</tbody></table>
      </>}
      <Grid rows={[
        ['Ledger balance (khata)', drcr(p.ledgerBalance)],
        ['+ Rent not yet billed', rupees(p.unbilledRent)],
        ['+ Interest not yet posted', rupees(p.accruedInterest)],
        ['Peshgi principal still open', rupees(p.openLoanPrincipal)],
        [p.net > 0 ? 'Net: kisan owes the store' : 'Net: store owes the kisan', <b key="n" className="text-base">{rupees(Math.abs(p.net))}</b>],
      ]} />
      <div className="mt-4"><StatementBody s={s} /></div>
    </Paper>
  )
}

/** Vyapari parcha: the trader's chittis with what is still due, then the ledger. */
export function PrintVyapariParcha() {
  const { id } = useParams()
  const st = useGet<Statement>(`/api/parties/${id}/statement`)
  const ch = useGet<ChittiLine[]>(`/api/registers/chitti?partyId=${id}`)
  if (st.isLoading || ch.isLoading) return <Loading />
  if (st.error || ch.error) return <ErrorBox error={st.error ?? ch.error} />
  const s = st.data!
  const open = (ch.data ?? []).filter((c) => c.status === 'OPEN')
  return (
    <Paper title="Vyapari Parcha / व्यापारी पर्चा">
      <div className="mb-3 text-sm"><b>{s.party?.name}</b>{s.party?.firmName ? ` (${s.party.firmName})` : ''}{s.party?.village ? `, ${s.party.village}` : ''}{s.party?.phone ? ` · ${s.party.phone}` : ''}</div>
      <div className="mb-1 text-xs font-semibold uppercase">Unpaid chittis / बकाया चिट्ठी</div>
      {!open.length ? <p className="mb-3 text-sm">No unpaid chitti.</p> : (
        <table className="mb-3 w-full text-xs"><thead><tr className="border-y border-stone-800 text-left"><th className="py-1">Chitti</th><th>Date</th><th>Lot</th><th>Kisan</th><th className="text-right">Bags</th><th className="text-right">Weight</th><th className="text-right">Amount</th><th className="text-right">Paid</th><th className="text-right">Due</th><th>Due date</th></tr></thead>
          <tbody>{open.map((c) => <tr key={c.chittiNo} className="border-b border-dotted border-stone-300"><td className="py-1">{c.chittiNo}</td><td>{date(c.date)}</td><td>{c.lotNo}</td><td>{c.farmer}</td><td className="num text-right">{n(c.bags)}</td><td className="num text-right">{kg(c.weightG)}</td><td className="num text-right">{rupees(c.total)}</td><td className="num text-right">{rupees(c.received)}</td><td className="num text-right font-semibold">{rupees(c.balance)}</td><td>{date(c.dueDate)}</td></tr>)}</tbody>
          <tfoot><tr className="border-t-2 border-stone-800 font-semibold"><td colSpan={8} className="py-1">Total due</td><td className="num text-right">{rupees(open.reduce((a, c) => a + Number(c.balance), 0))}</td><td /></tr></tfoot></table>
      )}
      <StatementBody s={s} />
    </Paper>
  )
}

/** All-party ledger print: one statement per party with a balance, each on its own page. */
export function PrintAllLedgers() {
  const [sp] = useSearchParams()
  const role = sp.get('role') ?? 'FARMER'
  const village = sp.get('village') ?? ''
  const list = useGet<{ id: number; name: string }[]>(`/api/books/party-balances?role=${role}${village ? `&village=${encodeURIComponent(village)}` : ''}`)
  if (list.isLoading) return <Loading />
  if (list.error) return <ErrorBox error={list.error} />
  const parties = list.data!.slice(0, 300)
  return (
    <Paper title={`Party ledgers: ${role === 'MERCHANT' ? 'vyapari' : 'kisan'}${village ? `, ${village}` : ''} (${parties.length})`}>
      {parties.map((p, i) => <div key={p.id} className={i ? 'mt-6 break-before-page' : ''}><OneLedger id={p.id} /></div>)}
    </Paper>
  )
}

function OneLedger({ id }: { id: number }) {
  const q = useGet<Statement>(`/api/parties/${id}/statement`)
  if (!q.data) return <p className="text-xs text-stone-500">Loading…</p>
  return <StatementBody s={q.data} />
}
