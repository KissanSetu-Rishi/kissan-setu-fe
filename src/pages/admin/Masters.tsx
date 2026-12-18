import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../../lib/api'
import { useAction, useCatalog, useGet } from '../../lib/hooks'
import type { Catalog, Commodity, Page, PartyRow } from '../../lib/types'
import { n, rupees, toPaise } from '../../lib/format'
import { Button, Card, ErrorBox, Field, Input, KV, Loading, Modal, PageHeader, Select, Table, Tabs } from '../../components/ui'
import { PartyPicker } from '../../components/pickers'

type Tab = 'commodity' | 'varieties' | 'gradings' | 'rooms' | 'charges' | 'villages' | 'groups' | 'bardana' | 'labour' | 'partyRates'
type Kind = Exclude<Tab, 'commodity'> | 'locations' | 'commodities'

/** ColdXP Master menu: item and rent rules, kism, grading, chambers and racks, charge heads, villages, groups, bags, labour, party rates. */
export default function Masters() {
  const { t } = useTranslation()
  const cat = useCatalog()
  const [tab, setTab] = useState<Tab>('commodity')
  const [edit, setEdit] = useState<{ kind: Kind; row: Record<string, unknown> } | null>(null)
  const parties = useGet<Page<PartyRow>>(tab === 'labour' || tab === 'partyRates' ? '/api/parties?size=500' : null)
  if (cat.isLoading) return <Loading />
  if (cat.error) return <ErrorBox error={cat.error} />
  const c = cat.data!
  const rooms = new Map(c.rooms.map((r) => [r.id, r.name]))
  const partyName = new Map(parties.data?.content.map((p) => [p.id, p.name]) ?? [])
  const add = (kind: Kind, row: Record<string, unknown> = {}) => setEdit({ kind, row })
  const addBtn = (kind: Kind, row: Record<string, unknown> = {}) => <Button size="sm" onClick={() => add(kind, row)}>+ {t('common.add')}</Button>
  return (
    <>
      <PageHeader title={t('nav.masters')} subtitle="Click any row to edit it." />
      <Tabs value={tab} onChange={setTab} items={[
        { value: 'commodity', label: 'Item & rent' }, { value: 'varieties', label: 'Kism' }, { value: 'gradings', label: 'Grading' },
        { value: 'rooms', label: 'Chambers & racks' }, { value: 'charges', label: 'Charge heads' }, { value: 'villages', label: 'Villages' },
        { value: 'groups', label: 'Groups' }, { value: 'bardana', label: 'Bardana types' }, { value: 'labour', label: 'Labour rates' },
        { value: 'partyRates', label: 'Party rent rates' }]} />
      {tab === 'commodity' && c.commodities.map((m) => <CommodityCard key={m.id} c={m} onEdit={() => add('commodities', { ...m })} />)}
      {tab === 'varieties' && <Card pad={false} title="Varieties (kism)" actions={addBtn('varieties', { commodityId: c.commodities[0]?.id, active: true })}>
        <Table dense rows={c.varieties} rowKey={(v) => v.id} onRowClick={(v) => add('varieties', { ...v })} columns={[
          { key: 'n', header: 'Name', cell: (v) => v.name }, { key: 'h', header: 'Hindi', cell: (v) => v.nameHi ?? '—' }, { key: 'a', header: 'Active', cell: (v) => (v.active ? 'Yes' : 'No') }]} />
      </Card>}
      {tab === 'gradings' && <Card pad={false} title="Gradings" actions={addBtn('gradings')}>
        <Table dense rows={c.gradings} rowKey={(g) => g.id} onRowClick={(g) => add('gradings', { ...g, rateRs: g.rate / 100 })} columns={[
          { key: 'n', header: 'Name', cell: (g) => g.name }, { key: 'h', header: 'Hindi', cell: (g) => g.nameHi ?? '—' }, { key: 'r', header: 'Rate', align: 'right', cell: (g) => rupees(g.rate) }]} />
      </Card>}
      {tab === 'rooms' && <div className="grid gap-4 lg:grid-cols-2">
        <Card pad={false} title="Chambers" actions={addBtn('rooms', { floors: 4 })}>
          <Table dense rows={c.rooms} rowKey={(r) => r.id} onRowClick={(r) => add('rooms', { ...r })} columns={[
            { key: 'n', header: 'Name', cell: (r) => r.name }, { key: 'f', header: 'Floors', align: 'right', cell: (r) => r.floors }, { key: 'c', header: 'Capacity (bags)', align: 'right', cell: (r) => n(r.capacityBags) }]} />
        </Card>
        <Card pad={false} title="Racks" actions={addBtn('locations', { roomId: c.rooms[0]?.id, floor: 1, rowNo: 1 })}>
          <Table dense rows={c.locations} rowKey={(l) => l.id} onRowClick={(l) => add('locations', { ...l })} columns={[
            { key: 'r', header: 'Chamber', cell: (l) => rooms.get(l.roomId) }, { key: 'f', header: 'Floor', cell: (l) => l.floor }, { key: 'row', header: 'Row', cell: (l) => l.rowNo },
            { key: 'k', header: 'Rack', cell: (l) => l.rack }, { key: 'c', header: 'Capacity', align: 'right', cell: (l) => n(l.capacityBags) }]} />
        </Card>
      </div>}
      {tab === 'charges' && <Card pad={false} title="Charge heads (billed to customers)" actions={addBtn('charges', { basis: 'PER_BAG' })}>
        <p className="px-4 pt-3 text-xs text-stone-500">UNLOADING and INSURANCE are charged per bag at amad, LOADING per bag at nikasi, KATAI per bag sorted, RELOADING per bag shifted or re-stacked, SAMPLE per sample slip.</p>
        <Table dense rows={c.chargeTypes} rowKey={(x) => x.id} onRowClick={(x) => add('charges', { ...x, rateRs: x.defaultRate / 100 })} columns={[
          { key: 'c', header: 'Code', cell: (x) => x.code }, { key: 'n', header: 'Name', cell: (x) => x.name }, { key: 'h', header: 'Hindi', cell: (x) => x.nameHi ?? '—' },
          { key: 'b', header: 'Basis', cell: (x) => x.basis }, { key: 'r', header: 'Rate', align: 'right', cell: (x) => rupees(x.defaultRate) }]} />
      </Card>}
      {tab === 'villages' && <Card pad={false} title="Villages" actions={addBtn('villages', { district: 'Etawah' })}>
        <Table dense rows={c.villages} rowKey={(v) => v.id} onRowClick={(v) => add('villages', { ...v, rateRs: v.deliveryRate / 100 })} columns={[
          { key: 'n', header: 'Village', cell: (v) => v.name }, { key: 'h', header: 'Hindi', cell: (v) => v.nameHi ?? '—' }, { key: 'p', header: 'Post', cell: (v) => v.post ?? '—' },
          { key: 'd', header: 'District', cell: (v) => v.district ?? '—' }, { key: 'r', header: 'Delivery ₹/packet', align: 'right', cell: (v) => rupees(v.deliveryRate) }]} />
      </Card>}
      {tab === 'groups' && <Card pad={false} title="Farmer groups" actions={addBtn('groups')}>
        <Table dense rows={c.groups} rowKey={(g) => g.id} onRowClick={(g) => add('groups', { ...g, pct: g.interestBpMonthly ? g.interestBpMonthly / 100 : '' })} columns={[
          { key: 'n', header: 'Group', cell: (g) => g.name }, { key: 'i', header: 'Interest % / month', align: 'right', cell: (g) => g.interestBpMonthly ? (g.interestBpMonthly / 100).toFixed(2) : 'store rate' }]} />
      </Card>}
      {tab === 'bardana' && <Card pad={false} title="Bardana types" actions={addBtn('bardana')}>
        <Table dense rows={c.bardanaTypes} rowKey={(b) => b.id} onRowClick={(b) => add('bardana', { ...b, rateRs: b.rate / 100 })} columns={[
          { key: 'n', header: 'Bag type', cell: (b) => b.name }, { key: 'r', header: 'Rate / piece', align: 'right', cell: (b) => rupees(b.rate, true) }, { key: 'o', header: 'Opening stock', align: 'right', cell: (b) => n(b.openingStock) }]} />
      </Card>}
      {tab === 'labour' && <Card pad={false} title="Labour rates (payable to contractors)" actions={addBtn('labour', { job: 'LOADING' })}>
        <p className="px-4 pt-3 text-xs text-stone-500">When a contractor is set, each job posts Dr Labour expense, Cr contractor, per bag.</p>
        <Table dense rows={c.labourRates} rowKey={(l) => l.id} onRowClick={(l) => add('labour', { ...l, rateRs: l.rate / 100 })} columns={[
          { key: 'j', header: 'Job', cell: (l) => l.job }, { key: 'r', header: 'Rate / bag', align: 'right', cell: (l) => rupees(l.rate, true) }, { key: 'c', header: 'Contractor', cell: (l) => partyName.get(l.contractorId ?? 0) ?? '—' }]} />
      </Card>}
      {tab === 'partyRates' && <Card pad={false} title="Party-wise rent rates" actions={addBtn('partyRates', { commodityId: c.commodities[0]?.id })}>
        <Table dense rows={c.partyRentRates} rowKey={(r) => r.id} onRowClick={(r) => add('partyRates', { ...r, r1: r.rate1 / 100, r2: r.rate2 / 100, r3: r.rate3 / 100, rq: r.rateQtl / 100 })} columns={[
          { key: 'p', header: 'Party', cell: (r) => partyName.get(r.partyId) ?? `#${r.partyId}` }, { key: 'c', header: 'Item', cell: (r) => c.commodities.find((x) => x.id === r.commodityId)?.name },
          { key: '1', header: 'PKT1', align: 'right', cell: (r) => rupees(r.rate1) }, { key: '2', header: 'PKT2', align: 'right', cell: (r) => rupees(r.rate2) },
          { key: '3', header: 'PKT3', align: 'right', cell: (r) => rupees(r.rate3) }, { key: 'q', header: 'Per qtl', align: 'right', cell: (r) => rupees(r.rateQtl) }]} />
      </Card>}
      {edit && <MasterForm kind={edit.kind} row={edit.row} catalog={c} onClose={() => setEdit(null)} />}
    </>
  )
}

function CommodityCard({ c, onEdit }: { c: Commodity; onEdit: () => void }) {
  const basis = { QTY: 'Per packet for the season', WEIGHT: 'Per quintal for the season', FLAT: 'Flat per lot', CBM: 'Per cubic metre' }[c.rentBasis]
  return (
    <Card title={`${c.name}${c.nameHi ? ` · ${c.nameHi}` : ''}`} actions={<Button size="sm" variant="secondary" onClick={onEdit}>Edit rent rules</Button>} className="mb-4">
      <KV items={[
        ['Rent basis', basis], ['Packings', `${c.pkt1Label} / ${c.pkt2Label} / ${c.pkt3Label}`],
        ['Mandi rate', `${rupees(c.mandiRate1)} / ${rupees(c.mandiRate2)} / ${rupees(c.mandiRate3)}`], ['Field rate', `${rupees(c.fieldRate1)} / ${rupees(c.fieldRate2)} / ${rupees(c.fieldRate3)}`],
        ['Per quintal', rupees(c.rateQtl)], ['Flat per lot', rupees(c.rateFlat)], ['Per CBM', rupees(c.rateCbm)], ['Average weight', `${c.avgWeightG / 1000} kg / packet`],
        ['Grace days', c.graceDays], ['Zero-rent days', c.zeroRentDays], ['Half-rent days', c.halfRentDays], ['HSN / GST', `${c.hsn ?? '—'} · ${(c.gstRateBp / 100).toFixed(1)}%`],
      ]} />
    </Card>
  )
}

const endpoints: Record<Kind, string> = { commodities: 'commodities', varieties: 'varieties', gradings: 'gradings', rooms: 'rooms', locations: 'locations', charges: 'charge-types',
  villages: 'villages', groups: 'groups', bardana: 'bardana-types', labour: 'labour-rates', partyRates: 'party-rent-rates' }
const money = ['mandiRate1', 'mandiRate2', 'mandiRate3', 'fieldRate1', 'fieldRate2', 'fieldRate3', 'rateQtl', 'rateFlat', 'rateCbm']

function MasterForm({ kind, row, catalog, onClose }: { kind: Kind; row: Record<string, unknown>; catalog: Catalog; onClose: () => void }) {
  const [r, setR] = useState<Record<string, unknown>>(() => {
    const x = { ...row }
    if (kind === 'commodities') money.forEach((k) => { x[k] = Number(row[k] ?? 0) / 100 })
    if (kind === 'commodities') { x.avgKg = Number(row.avgWeightG ?? 50000) / 1000; x.gstPct = Number(row.gstRateBp ?? 0) / 100 }
    return x
  })
  const [contractor, setContractor] = useState<PartyRow | null>(null)
  const [party, setParty] = useState<PartyRow | null>(null)
  const set = (k: string, v: unknown) => setR((x) => ({ ...x, [k]: v }))
  const body = () => {
    const { createdAt: _c, updatedAt: _u, coldStoreId: _s, rateRs, pct, r1, r2, r3, rq, avgKg, gstPct, ...rest } = r
    void _c; void _u; void _s
    if (kind === 'gradings' || kind === 'bardana' || kind === 'labour') rest.rate = toPaise(String(rateRs || 0))
    if (kind === 'charges') rest.defaultRate = toPaise(String(rateRs || 0))
    if (kind === 'villages') rest.deliveryRate = toPaise(String(rateRs || 0))
    if (kind === 'groups') rest.interestBpMonthly = pct === '' || pct == null ? null : Math.round(Number(pct) * 100)
    if (kind === 'labour' && contractor) rest.contractorId = contractor.id
    if (kind === 'partyRates') Object.assign(rest, { rate1: toPaise(String(r1 || 0)), rate2: toPaise(String(r2 || 0)), rate3: toPaise(String(r3 || 0)), rateQtl: toPaise(String(rq || 0)), partyId: party?.id ?? rest.partyId })
    if (kind === 'commodities') {
      money.forEach((k) => { rest[k] = toPaise(String(rest[k] || 0)) })
      rest.avgWeightG = Math.round(Number(avgKg || 50) * 1000)
      rest.gstRateBp = Math.round(Number(gstPct || 0) * 100)
    }
    return rest
  }
  const save = useAction(() => api.post(`/api/catalog/${endpoints[kind]}`, body()), 'Saved')
  const text = (k: string, label: ReactNode) => <Field label={label}><Input value={String(r[k] ?? '')} onChange={(e) => set(k, e.target.value)} /></Field>
  const num = (k: string, label: ReactNode, step = '1') => <Field label={label}><Input type="number" step={step} value={String(r[k] ?? '')} onChange={(e) => set(k, e.target.value === '' ? '' : Number(e.target.value))} /></Field>
  return (
    <Modal open wide={kind === 'commodities'} onClose={onClose} title={`${row.id ? 'Edit' : 'Add'}`} footer={<Button loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Save</Button>}>
      <div className={`grid gap-3 ${kind === 'commodities' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {kind === 'commodities' && <>
          {text('name', 'Name')}{text('nameHi', 'Hindi name')}
          <Field label="Rent basis"><Select value={String(r.rentBasis)} onChange={(e) => set('rentBasis', e.target.value)}><option value="QTY">Per packet</option><option value="WEIGHT">Per quintal</option><option value="FLAT">Flat per lot</option><option value="CBM">Per CBM</option></Select></Field>
          {text('pkt1Label', 'PKT1 label')}{text('pkt2Label', 'PKT2 label')}{text('pkt3Label', 'PKT3 label')}
          {num('mandiRate1', 'Mandi PKT1 ₹', '0.01')}{num('mandiRate2', 'Mandi PKT2 ₹', '0.01')}{num('mandiRate3', 'Mandi PKT3 ₹', '0.01')}
          {num('fieldRate1', 'Field PKT1 ₹', '0.01')}{num('fieldRate2', 'Field PKT2 ₹', '0.01')}{num('fieldRate3', 'Field PKT3 ₹', '0.01')}
          {num('rateQtl', 'Per quintal ₹', '0.01')}{num('rateFlat', 'Flat per lot ₹', '0.01')}{num('rateCbm', 'Per CBM ₹', '0.01')}
          {num('avgKg', 'Average kg / packet', '0.1')}{num('graceDays', 'Grace days')}{num('zeroRentDays', 'Zero-rent days')}
          {num('halfRentDays', 'Half-rent days')}{text('hsn', 'HSN code')}{num('gstPct', 'GST %', '0.1')}
        </>}
        {kind === 'varieties' && <>{text('name', 'Name')}{text('nameHi', 'Hindi name')}
          <Field label="Active"><Select value={r.active ? '1' : '0'} onChange={(e) => set('active', e.target.value === '1')}><option value="1">Yes</option><option value="0">No</option></Select></Field></>}
        {kind === 'gradings' && <>{text('name', 'Name')}{text('nameHi', 'Hindi name')}{num('rateRs', 'Rate (₹)', '0.01')}</>}
        {kind === 'rooms' && <>{text('name', 'Name')}{num('floors', 'Floors')}{num('capacityBags', 'Capacity (bags)')}</>}
        {kind === 'locations' && <>
          <Field label="Chamber"><Select value={String(r.roomId ?? '')} onChange={(e) => set('roomId', Number(e.target.value))}>{catalog.rooms.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
          {num('floor', 'Floor')}{num('rowNo', 'Row')}{text('rack', 'Rack')}{num('capacityBags', 'Capacity (bags)')}</>}
        {kind === 'charges' && <>{text('code', 'Code (e.g. KATAI)')}{text('name', 'Name')}{text('nameHi', 'Hindi name')}
          <Field label="Basis"><Select value={String(r.basis)} onChange={(e) => set('basis', e.target.value)}><option value="PER_BAG">Per bag</option><option value="FLAT">Flat</option></Select></Field>{num('rateRs', 'Rate (₹)', '0.01')}</>}
        {kind === 'villages' && <>{text('name', 'Village')}{text('nameHi', 'Hindi name')}{text('post', 'Post')}{text('district', 'District')}{num('rateRs', 'Delivery ₹ / packet', '0.01')}</>}
        {kind === 'groups' && <>{text('name', 'Group name')}{num('pct', 'Interest % / month (blank = store rate)', '0.05')}</>}
        {kind === 'bardana' && <>{text('name', 'Bag type')}{num('rateRs', 'Rate / piece (₹)', '0.01')}{num('openingStock', 'Opening stock')}</>}
        {kind === 'labour' && <>
          <Field label="Job"><Select value={String(r.job)} onChange={(e) => set('job', e.target.value)}>{['LOADING', 'UNLOADING', 'KATAI', 'RELOADING'].map((j) => <option key={j}>{j}</option>)}</Select></Field>
          {num('rateRs', 'Rate / bag (₹)', '0.01')}
          <Field label="Contractor" className="sm:col-span-2"><PartyPicker role="LABOUR" value={contractor} onChange={setContractor} placeholder={r.contractorId ? 'Keep current contractor' : 'Search labour parties'} /></Field></>}
        {kind === 'partyRates' && <>
          <Field label="Party" className="sm:col-span-2"><PartyPicker role="FARMER" value={party} onChange={setParty} placeholder={r.partyId ? 'Keep current party' : 'Search farmers'} /></Field>
          {num('r1', 'PKT1 ₹', '0.01')}{num('r2', 'PKT2 ₹', '0.01')}{num('r3', 'PKT3 ₹', '0.01')}{num('rq', 'Per quintal ₹', '0.01')}</>}
      </div>
    </Modal>
  )
}
