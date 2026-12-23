import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Lock, Printer } from 'lucide-react'
import { api, isStaffRole } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import { useAction, useGet } from '../../lib/hooks'
import type { LotDetail } from '../../lib/types'
import { date, kg, location, n, pct, rupees, toPaise, truthy } from '../../lib/format'
import { Badge, Button, Card, ErrorBox, Field, Input, KV, Loading, Modal, PageHeader, StatusBadge, Table } from '../../components/ui'
import { LocationSelect } from '../../components/pickers'

export default function LotDetailPage() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const q = useGet<LotDetail>(`/api/lots/${id}`)
  const [listing, setListing] = useState(false)
  const [moving, setMoving] = useState(false)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />
  const l = q.data!
  const isAdmin = isStaffRole(user?.role)
  const lang = i18n.language

  return (
    <>
      <PageHeader title={<span className="flex items-center gap-2">{t('common.lot')} {l.lotNo} <StatusBadge status={l.status} />{truthy(l.lien) && <Badge tone="OPEN"><Lock className="size-3" /> lien</Badge>}</span>}
        subtitle={`${l.variety ? (lang === 'hi' && l.varietyHi ? l.varietyHi : l.variety) : l.commodity} · ${location(l)} · ${date(l.inwardDate, lang)}`}
        actions={<>
          {user?.role !== 'MERCHANT' && <a href={`/print/parcha/${l.parentLotId ?? l.id}`} target="_blank" rel="noreferrer"><Button variant="secondary"><Printer className="size-4" /> Parcha</Button></a>}
          {isAdmin && Number(l.balance) > 0 && <Link to={`/unloading?new=1&lot=${l.id}`}><Button variant="secondary">Unloading slip</Button></Link>}
          {isAdmin && l.status === 'STORED' && <Button variant="secondary" onClick={() => setListing(true)}>{truthy(l.sellable) ? 'Edit listing' : 'List for sale'}</Button>}
          {isAdmin && Number(l.balance) > 0 && <Button variant="secondary" onClick={() => setMoving(true)}>Move</Button>}
          {isAdmin && Number(l.balance) > 0 && <Link to={`/gate-passes?new=1&lot=${l.id}`}><Button>Gate pass</Button></Link>}
          {isAdmin && l.status === 'STORED' && Number(l.balance) > 0 && <Link to={`/sales?new=1&lot=${l.id}`}><Button variant="success">Sauda</Button></Link>}
        </>} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Lot" className="lg:col-span-2">
          <KV items={[
            [t('common.balance'), <span key="bal" className="num text-lg">{n(l.balance)} {t('common.bags')}</span>],
            [t('lot.deposited'), `${n(l.bagsIn)} ${t('common.bags')} · ${kg(l.weightInG)}`],
            [t('common.weight'), kg(l.weightBalanceG)],
            [t('common.farmer'), l.farmerName ? <span key="farmer">{isAdmin ? <Link className="text-brand-800 underline" to={`/parties/${l.originalOwnerId}`}>{l.farmerName}</Link> : l.farmerName}</span> : l.farmerVillage ?? '—'],
            [t('lot.owner'), l.ownerName ?? '—'],
            [t('common.marka'), l.marka ?? '—'],
            [t('lot.grading'), l.grading ?? '—'],
            [t('lot.catalogue'), truthy(l.sellable) ? `${t('lot.listed')}${l.askRate ? ` @ ${rupees(l.askRate)} ${t('common.perBag')}` : ''}` : t('common.no')],
            [t('lot.rent'), `${n(Number(l.rentBilledBags))} / ${n(l.bagsIn)} ${t('common.bags')} · ${t('lot.rentBilled').toLowerCase()}`],
            ['PKT · rate', `PKT${l.packing} · ${l.rateArea === 'FIELD' ? 'Field' : 'Mandi'}${l.rentRate ? ` · ${rupees(l.rentRate)}` : ''}`],
            ['Condition', l.goodsCondition ?? '—'],
            ['Vehicle', [l.vehicle, l.transporter].filter(Boolean).join(' · ') || '—'],
            ...(l.form38 || l.ewayBill ? [['Form 38 / e-way', `${l.form38 ?? '—'} / ${l.ewayBill ?? '—'}`] as [string, string]] : []),
            ...(l.parentLotId ? [[t('lot.splitFrom'), <Link key="parent" className="text-brand-800 underline" to={`/lots/${l.parentLotId}`}>{t('lot.parentLot')}</Link>] as [string, React.ReactNode]] : []),
          ]} />
        </Card>
        {l.loans && (
          <Card title={t('nav.loans')}>
            {l.loans.length === 0 ? <div className="text-sm text-stone-500">{t('lot.noLoan')}</div> : (
              <ul className="space-y-2 text-sm">
                {l.loans.map((ln) => (
                  <li key={ln.id} className="flex justify-between"><span>#{ln.loanNo} · {date(ln.startDate, lang)} · {pct(ln.rateBpMonthly)}</span><span className="num">{t('lot.loanOwed', { amount: rupees(ln.outstanding) })} <StatusBadge status={ln.status} /></span></li>
                ))}
              </ul>
            )}
            {l.rentBills && l.rentBills.length > 0 && <div className="mt-3 space-y-1 border-t border-stone-100 pt-3 text-sm">
              {l.rentBills.map((b) => <div key={b.id} className="flex justify-between gap-2"><span>{b.kind === 'REFUND' ? 'Wapsi' : t('lot.rentBill')} #{b.billNo} · {date(b.billDate, lang)}{b.kind === 'BILL' && ` · ${n(b.bags)} × ${rupees(b.rate)}`}{b.rentFactor !== 'FULL' && ` (${b.rentFactor.toLowerCase()})`}</span><b className="num">{b.kind === 'REFUND' ? '−' : ''}{rupees(b.amount)}</b></div>)}
              {(l.unbilledBags ?? 0) > 0 && <div className="text-xs text-stone-500">{n(l.unbilledBags ?? 0)} {t('common.bags')} · {t('lot.rentNotBilled').toLowerCase()}</div>}
            </div>}
          </Card>
        )}
      </div>

      <Card title={t('lot.movements')} className="mt-4" pad={false}>
        <Table dense rows={l.movements} rowKey={(m) => m.id} columns={[
          { key: 'd', header: t('common.date'), cell: (m) => date(m.date, lang) },
          { key: 't', header: t('common.type'), cell: (m) => <Badge>{m.type.replace('_', ' ')}</Badge> },
          { key: 'b', header: t('common.bagsCap'), align: 'right', cell: (m) => <span className={m.bags < 0 ? 'text-red-700' : m.bags > 0 ? 'text-brand-800' : ''}>{m.bags > 0 ? '+' : ''}{n(m.bags)}</span> },
          { key: 'w', header: t('common.weight'), align: 'right', cell: (m) => kg(Math.abs(m.weightG)) },
          { key: 'p', header: t('lot.parties'), cell: (m) => <span className="text-xs">{[m.fromParty, m.toParty].filter(Boolean).join(' → ')}</span> },
          { key: 'n', header: t('common.note'), cell: (m) => <span className="text-xs text-stone-600">{m.note}</span> },
        ]} />
      </Card>

      {((l.takpattis?.length ?? 0) > 0 || (l.katai?.length ?? 0) > 0) && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {l.takpattis && l.takpattis.length > 0 && <Card title={t('nav.takpatti')} pad={false}>
            <Table dense rows={l.takpattis} rowKey={(x) => x.id} columns={[
              { key: 'n', header: '#', cell: (x) => <a className="text-brand-800 underline" href={`/print/takpatti/${l.id}?tag=${x.id}`} target="_blank" rel="noreferrer">{x.takpattiNo}</a> },
              { key: 'd', header: t('common.date'), cell: (x) => date(x.takpattiDate, lang) },
              { key: 'p', header: t('common.location'), cell: (x) => x.position ?? '—' },
              { key: 'b', header: t('common.bagsCap'), align: 'right', cell: (x) => n(x.bags) },
            ]} />
          </Card>}
          {l.katai && l.katai.length > 0 && <Card title={t('nav.katai')} pad={false}>
            <Table dense rows={l.katai} rowKey={(x) => x.id} columns={[
              { key: 'n', header: '#', cell: (x) => x.kataiNo },
              { key: 'd', header: t('common.date'), cell: (x) => date(x.kataiDate, lang) },
              { key: 'b', header: t('common.bagsCap'), cell: (x) => `${x.bagsBefore} → ${x.bagsAfter}` },
              { key: 'g', header: 'Grades', cell: (x) => <span className="text-xs">{x.breakup}</span> },
            ]} />
          </Card>}
        </div>
      )}
      {l.sales && l.sales.length > 0 && (
        <Card title={t('nav.sales')} className="mt-4" pad={false}>
          <Table dense rows={l.sales} rowKey={(s) => s.id} columns={[
            { key: 'n', header: '#', cell: (s) => s.saudaNo },
            { key: 'd', header: t('common.date'), cell: (s) => date(s.saleDate, lang) },
            { key: 'b', header: t('lot.buyer'), cell: (s) => s.buyerName },
            { key: 'q', header: t('common.bagsCap'), align: 'right', cell: (s) => n(s.bags) },
            { key: 'r', header: t('common.rate'), align: 'right', cell: (s) => rupees(s.rate) },
            { key: 'a', header: t('common.amount'), align: 'right', cell: (s) => rupees(s.amount) },
            { key: 's', header: t('common.status'), cell: (s) => <StatusBadge status={s.status} /> },
          ]} />
        </Card>
      )}
      {l.gatePasses && l.gatePasses.length > 0 && (
        <Card title={t('nav.gatePasses')} className="mt-4" pad={false}>
          <Table dense rows={l.gatePasses} rowKey={(g) => g.id} columns={[
            { key: 'n', header: '#', cell: (g) => <a className="text-brand-800 underline" href={`/print/gate-pass/${g.id}`} target="_blank" rel="noreferrer">{g.gpNo}</a> },
            { key: 'd', header: t('common.date'), cell: (g) => date(g.gpDate, lang) },
            { key: 'l', header: t('lot.liftedBy'), cell: (g) => g.lifterName },
            { key: 'b', header: t('common.bagsCap'), align: 'right', cell: (g) => n(g.bags) },
            { key: 'v', header: t('lot.vehicle'), cell: (g) => g.vehicle ?? '—' },
          ]} />
        </Card>
      )}
      {listing && <ListingModal lot={l} onClose={() => setListing(false)} />}
      {moving && <MoveModal lot={l} onClose={() => setMoving(false)} />}
    </>
  )
}

function ListingModal({ lot, onClose }: { lot: LotDetail; onClose: () => void }) {
  const [rate, setRate] = useState(lot.askRate ? String(lot.askRate / 100) : '')
  const save = useAction((sellable: boolean) => api.patch(`/api/lots/${lot.id}/catalogue`, { sellable, askRate: rate ? toPaise(rate) : null }), 'Catalogue updated')
  return (
    <Modal open onClose={onClose} title={`Merchant catalogue · lot ${lot.lotNo}`} footer={<>
      {truthy(lot.sellable) && <Button variant="secondary" onClick={() => save.mutate(false, { onSuccess: onClose })}>Remove from catalogue</Button>}
      <Button onClick={() => save.mutate(true, { onSuccess: onClose })} loading={save.isPending}>List for sale</Button>
    </>}>
      <p className="mb-3 text-sm text-stone-600">Merchants see listed lots (variety, grading, bags, room, village) without the farmer's name, and can send a buy offer.</p>
      <Field label="Asking rate (₹ per bag, optional)"><Input type="number" value={rate} onChange={(e) => setRate(e.target.value)} /></Field>
    </Modal>
  )
}

function MoveModal({ lot, onClose }: { lot: LotDetail; onClose: () => void }) {
  const [loc, setLoc] = useState<number | ''>(lot.locationId ?? '')
  const save = useAction(() => api.patch(`/api/lots/${lot.id}/location`, { locationId: loc }), 'Lot moved')
  return (
    <Modal open onClose={onClose} title={`Move lot ${lot.lotNo}`} footer={<Button disabled={!loc} onClick={() => save.mutate(undefined, { onSuccess: onClose })} loading={save.isPending}>Move</Button>}>
      <Field label="New location"><LocationSelect value={loc} onChange={setLoc} /></Field>
    </Modal>
  )
}
