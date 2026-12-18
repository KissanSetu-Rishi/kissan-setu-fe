import { useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Printer } from 'lucide-react'
import { api, qs } from '../../lib/api'
import { useAction, useCatalog, useGet } from '../../lib/hooks'
import type { LotDetail, LotRow, Page, Party, PartyRow } from '../../lib/types'
import { date, kg, location, n, rupees, today, toPaise } from '../../lib/format'
import { Button, Card, Field, Input, PageHeader, Select, Table } from '../../components/ui'
import { GradingSelect, LocationSelect, PartyPicker, VarietySelect } from '../../components/pickers'

interface Indent { id: number; indentNo: number; partyId: number; partyName: string; expectedBags: number; packing: number; varietyId: number | null; marka: string | null; vehicle: string | null; status: string }

/**
 * Amad entry (ColdXP Transaction > Amad, F2). Keyboard-first: Tab through, Enter saves, the form
 * resets for the next trolley. Opening it from a kachhi amad slip or booking pre-fills the farmer.
 */
export default function Inward() {
  const { t } = useTranslation()
  const [sp] = useSearchParams()
  const indentId = sp.get('indent')
  const bookingId = sp.get('booking')
  const indents = useGet<Indent[]>(indentId ? '/api/amad-indents?status=PENDING' : null)
  const indent = indents.data?.find((i) => i.id === Number(indentId))
  const presetParty = useGet<Party>(indent ? `/api/parties/${indent.partyId}` : sp.get('party') ? `/api/parties/${sp.get('party')}` : null)
  return (
    <>
      <PageHeader title={t('nav.inward')} subtitle="Creates the lot, its stock movement, the takpatti and the per-bag amad charges; prints the parcha." />
      {(indentId && !indents.data) || ((indent || sp.get('party')) && !presetParty.data) ? null : (
        <AmadForm key={`${indentId}-${bookingId}`} indent={indent} bookingId={bookingId ? Number(bookingId) : null} preset={presetParty.data ?? null} />
      )}
    </>
  )
}

function asRow(p: Party): PartyRow {
  return { id: p.id, role: p.role, code: p.code, name: p.name, nameHi: p.nameHi, fatherName: p.fatherName, village: p.village, district: p.district,
    phone: p.phone, firmName: p.firmName, active: p.active, balance: 0, bagsOwned: 0, hasLogin: false }
}

function AmadForm({ indent, bookingId, preset }: { indent?: Indent; bookingId: number | null; preset: Party | null }) {
  const { t } = useTranslation()
  const cat = useCatalog()
  const commodity = cat.data?.commodities[0]
  const unloadingDefault = cat.data?.chargeTypes.find((c) => c.code === 'UNLOADING')?.defaultRate ?? 0
  const insuranceDefault = cat.data?.chargeTypes.find((c) => c.code === 'INSURANCE')?.defaultRate ?? 0
  const [farmer, setFarmer] = useState<PartyRow | null>(preset ? asRow(preset) : null)
  const blank = useMemo(() => ({
    date: today(), varietyId: (indent?.varietyId ?? '') as number | '', gradingId: '' as number | '', locationId: '' as number | '',
    marka: indent?.marka ?? '', bags: indent ? String(indent.expectedBags) : '', weightKg: '', packing: String(indent?.packing ?? 1), rateArea: 'MANDI',
    rentBasis: '', rentRate: '', graceDays: '', loading: '', unloading: '', insurance: '', condition: 'Achha', vehicle: indent?.vehicle ?? '',
    transporter: '', loadedBy: '', form38: '', ewayBill: '', remark: '', remarkHi: '',
  }), [indent])
  const [f, setF] = useState(blank)
  const [more, setMore] = useState(false)
  const [last, setLast] = useState<LotDetail | null>(null)
  const recent = useGet<Page<LotRow>>(`/api/lots${qs({ size: 15, status: 'STORED' })}`)
  const save = useAction((body: unknown) => api.post<LotDetail>('/api/amad', body), (l) => `Amad #${l.lotNo} saved: ${l.bagsIn} bags`)
  const set = (k: keyof typeof f, v: string | number) => setF((x) => ({ ...x, [k]: v }))
  const rateOf = (v: string) => (v === '' ? null : toPaise(v))
  const packet = commodity ? [commodity.pkt1Label, commodity.pkt2Label, commodity.pkt3Label] : ['PKT1', 'PKT2', 'PKT3']
  const rentPerBag = commodity ? (f.rateArea === 'FIELD' ? [commodity.fieldRate1, commodity.fieldRate2, commodity.fieldRate3] : [commodity.mandiRate1, commodity.mandiRate2, commodity.mandiRate3])[Number(f.packing) - 1] : 0
  const perBagCharges = (f.loading === '' ? 0 : toPaise(f.loading)) + (f.unloading === '' ? unloadingDefault : toPaise(f.unloading)) + (f.insurance === '' ? insuranceDefault : toPaise(f.insurance))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!farmer) return
    save.mutate({
      farmerId: farmer.id, date: f.date, varietyId: f.varietyId || null, gradingId: f.gradingId || null, locationId: f.locationId || null,
      marka: f.marka || null, bags: Number(f.bags), weightG: f.weightKg ? Math.round(Number(f.weightKg) * 1000) : null, remark: f.remark || null,
      packing: Number(f.packing), rateArea: f.rateArea, rentBasis: f.rentBasis || null, rentRate: rateOf(f.rentRate), graceDays: f.graceDays === '' ? null : Number(f.graceDays),
      loadingRate: rateOf(f.loading), unloadingRate: rateOf(f.unloading), insuranceRate: rateOf(f.insurance), loadedBy: f.loadedBy || null,
      goodsCondition: f.condition || null, vehicle: f.vehicle || null, transporter: f.transporter || null, form38: f.form38 || null,
      ewayBill: f.ewayBill || null, remarkHi: f.remarkHi || null, indentId: indent?.id ?? null, bookingId,
    }, {
      onSuccess: (lot) => {
        setLast(lot)
        if (!indent && !bookingId) {
          setFarmer(null)
          setF(blank)
        }
      },
    })
  }

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Card title={indent ? `Amad from kachhi amad #${indent.indentNo}` : bookingId ? 'Amad against booking' : 'New amad'} className="lg:col-span-3">
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
          <Field label={`${t('common.farmer')} *`} className="sm:col-span-3"><PartyPicker role="FARMER" value={farmer} onChange={setFarmer} autoFocus placeholder="Name, code, village or phone" /></Field>
          <Field label={t('common.date')}><Input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} /></Field>
          <Field label={`${t('common.bagsCap')} *`}><Input type="number" min={1} required value={f.bags} onChange={(e) => set('bags', e.target.value)} /></Field>
          <Field label="Packing"><Select value={f.packing} onChange={(e) => set('packing', e.target.value)}>{packet.map((p, i) => <option key={i} value={i + 1}>PKT{i + 1} · {p}</option>)}</Select></Field>
          <Field label={t('common.variety')}><VarietySelect value={f.varietyId} onChange={(v) => set('varietyId', v)} /></Field>
          <Field label="Grading"><GradingSelect value={f.gradingId} onChange={(v) => set('gradingId', v)} /></Field>
          <Field label={t('common.marka')}><Input value={f.marka} onChange={(e) => set('marka', e.target.value)} placeholder="e.g. RKY-4" /></Field>
          <Field label={`${t('common.location')} *`} className="sm:col-span-2"><LocationSelect required value={f.locationId} onChange={(v) => set('locationId', v)} /></Field>
          <Field label="Weight (kg)" hint={f.bags && f.weightKg ? `≈ ${(Number(f.weightKg) / Number(f.bags)).toFixed(1)} kg / bag` : `Blank = ${n((commodity?.avgWeightG ?? 50000) / 1000)} kg / bag`}>
            <Input type="number" min={0} step="0.1" value={f.weightKg} onChange={(e) => set('weightKg', e.target.value)} />
          </Field>
          <Field label="Rate column"><Select value={f.rateArea} onChange={(e) => set('rateArea', e.target.value)}><option value="MANDI">Mandi rate</option><option value="FIELD">Field rate</option></Select></Field>
          <Field label="Vehicle"><Input value={f.vehicle} onChange={(e) => set('vehicle', e.target.value.toUpperCase())} /></Field>
          <Field label="Condition (halat)"><Input value={f.condition} onChange={(e) => set('condition', e.target.value)} /></Field>
          <div className="sm:col-span-3">
            <button type="button" onClick={() => setMore(!more)} className="text-sm font-medium text-brand-800">{more ? '− Fewer fields' : '+ Rent terms, charges, transport papers'}</button>
          </div>
          {more && <>
            <Field label="Rent basis override"><Select value={f.rentBasis} onChange={(e) => set('rentBasis', e.target.value)}><option value="">Commodity / party</option><option value="QTY">Per packet</option><option value="WEIGHT">Per quintal</option><option value="FLAT">Flat per lot</option><option value="CBM">Per CBM</option></Select></Field>
            <Field label="Rent rate override (₹)"><Input type="number" value={f.rentRate} onChange={(e) => set('rentRate', e.target.value)} /></Field>
            <Field label="Grace days"><Input type="number" value={f.graceDays} onChange={(e) => set('graceDays', e.target.value)} placeholder={String(commodity?.graceDays ?? 0)} /></Field>
            <Field label="Loading ₹/bag"><Input type="number" value={f.loading} onChange={(e) => set('loading', e.target.value)} placeholder="0" /></Field>
            <Field label="Unloading ₹/bag"><Input type="number" value={f.unloading} onChange={(e) => set('unloading', e.target.value)} placeholder={String(unloadingDefault / 100)} /></Field>
            <Field label="Insurance ₹/bag"><Input type="number" value={f.insurance} onChange={(e) => set('insurance', e.target.value)} placeholder={String(insuranceDefault / 100)} /></Field>
            <Field label="Transporter"><Input value={f.transporter} onChange={(e) => set('transporter', e.target.value)} /></Field>
            <Field label="Loaded by"><Input value={f.loadedBy} onChange={(e) => set('loadedBy', e.target.value)} /></Field>
            <Field label="Form 38"><Input value={f.form38} onChange={(e) => set('form38', e.target.value)} /></Field>
            <Field label="E-way bill"><Input value={f.ewayBill} onChange={(e) => set('ewayBill', e.target.value)} /></Field>
            <Field label={t('common.note')}><Input value={f.remark} onChange={(e) => set('remark', e.target.value)} /></Field>
            <Field label="टिप्पणी (Hindi)"><Input value={f.remarkHi} onChange={(e) => set('remarkHi', e.target.value)} /></Field>
          </>}
          <div className="rounded-lg bg-stone-50 p-3 text-sm sm:col-span-3">
            Rent {f.rentRate ? rupees(toPaise(f.rentRate)) : rupees(rentPerBag)} per bag for the season{f.rentRate ? ' (override)' : ''} · amad charges {rupees(perBagCharges)} per bag
            {f.bags && <> = <b>{rupees(perBagCharges * Number(f.bags))}</b> now</>}
          </div>
          <div className="flex items-center gap-3 sm:col-span-3">
            <Button type="submit" size="lg" disabled={!farmer} loading={save.isPending}>Save amad</Button>
            {!farmer && <span className="text-xs text-stone-500">Pick the farmer first</span>}
          </div>
        </form>
      </Card>
      <div className="space-y-4 lg:col-span-2">
        {last && (
          <Card title={`Saved: lot ${last.lotNo}`}>
            <div className="space-y-1 text-sm">
              <div>{last.farmerName} · {last.farmerVillage}</div>
              <div>{n(last.bagsIn)} bags · {kg(last.weightInG)} · {location(last)}</div>
              <div className="flex flex-wrap gap-2 pt-2">
                <a href={`/print/parcha/${last.id}`} target="_blank" rel="noreferrer"><Button variant="secondary" size="sm"><Printer className="size-4" /> Parcha</Button></a>
                <a href={`/print/takpatti/${last.id}`} target="_blank" rel="noreferrer"><Button variant="secondary" size="sm"><Printer className="size-4" /> Takpatti</Button></a>
                <Link to={`/lots/${last.id}`}><Button variant="ghost" size="sm">{t('common.view')}</Button></Link>
              </div>
            </div>
          </Card>
        )}
        <Card title="Latest lots in store" pad={false}>
          <Table dense rows={recent.data?.content ?? []} rowKey={(r) => r.id} columns={[
            { key: 'no', header: t('common.lot'), cell: (r) => <Link className="font-medium text-brand-800" to={`/lots/${r.id}`}>{r.lotNo}</Link> },
            { key: 'f', header: t('common.farmer'), cell: (r) => <span className="text-xs">{r.farmerName}</span> },
            { key: 'b', header: t('common.bagsCap'), align: 'right', cell: (r) => n(r.balance) },
            { key: 'd', header: t('common.date'), cell: (r) => <span className="text-xs text-stone-500">{date(r.inwardDate)}</span> },
          ]} />
        </Card>
      </div>
    </div>
  )
}
