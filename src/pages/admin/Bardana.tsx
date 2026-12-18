import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../../lib/api'
import { useAction, useCatalog, useGet } from '../../lib/hooks'
import type { PartyRow } from '../../lib/types'
import { date, n, rupees, today, toPaise } from '../../lib/format'
import { Badge, Button, Card, Field, Input, Loading, Modal, PageHeader, Select, StatusBadge, Table, Tabs } from '../../components/ui'
import { PartyPicker } from '../../components/pickers'

interface VoucherRow { id: number; voucherNo: number; voucherDate: string; partyId: number; partyName: string; village: string | null; bagType: string; direction: 'ISSUE' | 'RETURN'; qty: number; rate: number; amount: number; interestBpMonthly: number; remark: string | null; interestStatus: string | null }
interface IndentRow { id: number; indentNo: number; indentDate: string; partyId: number; partyName: string; village: string | null; bagType: string; bardanaTypeId: number; qty: number; marfat: string | null; supplier: string | null; status: string; remark: string | null }
interface StockRow { id: number; name: string; rate: number; opening: number; issued: number; returned: number; inStock: number }

/** Bardana: gunny bags given to farmers on credit (with interest), their demands, and the godown stock. */
export default function Bardana() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'vouchers' | 'demands' | 'stock'>('vouchers')
  const [issue, setIssue] = useState<{ indent?: IndentRow; direction: 'ISSUE' | 'RETURN' } | null>(null)
  const [demand, setDemand] = useState(false)
  const vouchers = useGet<VoucherRow[]>(tab === 'vouchers' ? '/api/bardana/vouchers' : null)
  const demands = useGet<IndentRow[]>(tab === 'demands' ? '/api/bardana/indents' : null)
  const stock = useGet<StockRow[]>(tab === 'stock' ? '/api/bardana/stock' : null)
  const cancel = useAction((id: number) => api.post(`/api/bardana/indents/${id}/cancel`), 'Demand cancelled')
  return (
    <>
      <PageHeader title={t('nav.bardana')} subtitle="Bags issued are debited to the farmer and earn monthly interest like peshgi (without holding the lot)."
        actions={<><Button variant="secondary" onClick={() => setDemand(true)}>+ Demand slip</Button><Button variant="secondary" onClick={() => setIssue({ direction: 'RETURN' })}>Return</Button><Button onClick={() => setIssue({ direction: 'ISSUE' })}>+ Issue bags</Button></>} />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'vouchers', label: 'Vouchers' }, { value: 'demands', label: 'Demand slips' }, { value: 'stock', label: 'Bag stock' }]} />
      <Card pad={false}>
        {tab === 'vouchers' && (vouchers.isLoading ? <Loading /> : <Table rows={vouchers.data ?? []} rowKey={(r) => r.id} columns={[
          { key: 'n', header: '#', cell: (r) => r.voucherNo },
          { key: 'd', header: t('common.date'), cell: (r) => date(r.voucherDate) },
          { key: 'p', header: t('common.party'), cell: (r) => <span>{r.partyName}<div className="text-xs text-stone-500">{r.village}</div></span> },
          { key: 'dir', header: '', cell: (r) => <Badge tone={r.direction === 'ISSUE' ? 'OPEN' : 'POSTED'}>{r.direction === 'ISSUE' ? 'Issued' : 'Returned'}</Badge> },
          { key: 't', header: 'Bag type', cell: (r) => r.bagType },
          { key: 'q', header: 'Qty', align: 'right', cell: (r) => n(r.qty) },
          { key: 'r', header: t('common.rate'), align: 'right', cell: (r) => rupees(r.rate, true) },
          { key: 'a', header: t('common.amount'), align: 'right', cell: (r) => rupees(r.amount) },
          { key: 'i', header: 'Interest', cell: (r) => r.interestBpMonthly ? <span className="text-xs">{(r.interestBpMonthly / 100).toFixed(2)}%/m {r.interestStatus && <StatusBadge status={r.interestStatus} />}</span> : '—' },
        ]} />)}
        {tab === 'demands' && (demands.isLoading ? <Loading /> : <Table rows={demands.data ?? []} rowKey={(r) => r.id} columns={[
          { key: 'n', header: '#', cell: (r) => r.indentNo },
          { key: 'd', header: t('common.date'), cell: (r) => date(r.indentDate) },
          { key: 'p', header: t('common.party'), cell: (r) => <span>{r.partyName}<div className="text-xs text-stone-500">{r.village}{r.marfat && ` · via ${r.marfat}`}</div></span> },
          { key: 't', header: 'Bag type', cell: (r) => r.bagType },
          { key: 'q', header: 'Qty', align: 'right', cell: (r) => n(r.qty) },
          { key: 'sup', header: 'Supplier', cell: (r) => r.supplier ?? '—' },
          { key: 's', header: t('common.status'), cell: (r) => <StatusBadge status={r.status} /> },
          { key: 'x', header: '', cell: (r) => r.status === 'PENDING' ? <div className="flex gap-1"><Button size="sm" onClick={() => setIssue({ indent: r, direction: 'ISSUE' })}>Issue</Button><Button size="sm" variant="ghost" onClick={() => cancel.mutate(r.id)}>{t('common.cancel')}</Button></div> : null },
        ]} />)}
        {tab === 'stock' && (stock.isLoading ? <Loading /> : <Table rows={stock.data ?? []} rowKey={(r) => r.id} columns={[
          { key: 'n', header: 'Bag type', cell: (r) => r.name },
          { key: 'r', header: t('common.rate'), align: 'right', cell: (r) => rupees(r.rate, true) },
          { key: 'o', header: 'Opening', align: 'right', cell: (r) => n(r.opening) },
          { key: 'i', header: 'Issued', align: 'right', cell: (r) => n(Number(r.issued)) },
          { key: 'rt', header: 'Returned', align: 'right', cell: (r) => n(Number(r.returned)) },
          { key: 's', header: 'In stock', align: 'right', cell: (r) => <b>{n(Number(r.inStock))}</b> },
        ]} />)}
      </Card>
      {issue && <VoucherForm indent={issue.indent} direction={issue.direction} onClose={() => setIssue(null)} />}
      {demand && <DemandForm onClose={() => setDemand(false)} />}
    </>
  )
}

function VoucherForm({ indent, direction, onClose }: { indent?: IndentRow; direction: 'ISSUE' | 'RETURN'; onClose: () => void }) {
  const { t } = useTranslation()
  const cat = useCatalog()
  const [party, setParty] = useState<PartyRow | null>(null)
  const [f, setF] = useState({ typeId: indent ? String(indent.bardanaTypeId) : '', qty: indent ? String(indent.qty) : '', rate: '', interest: '', date: today(), remark: '' })
  const type = cat.data?.bardanaTypes.find((b) => b.id === Number(f.typeId))
  const rate = f.rate ? toPaise(f.rate) : type?.rate ?? 0
  const save = useAction(() => api.post('/api/bardana/vouchers', { partyId: indent?.partyId ?? party!.id, bardanaTypeId: Number(f.typeId), direction, qty: Number(f.qty),
    rate: f.rate ? toPaise(f.rate) : null, interestBpMonthly: f.interest === '' ? null : Math.round(Number(f.interest) * 100), date: f.date, remark: f.remark || null,
    indentId: indent?.id ?? null }), direction === 'ISSUE' ? 'Bardana issued' : 'Bardana returned')
  return (
    <Modal open onClose={onClose} title={direction === 'ISSUE' ? `Issue bardana${indent ? ` (demand #${indent.indentNo})` : ''}` : 'Bardana returned'}
      footer={<Button disabled={(!indent && !party) || !f.typeId || !f.qty} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>{t('common.save')}</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        {indent ? <div className="text-sm sm:col-span-2">{indent.partyName} · {indent.village}</div>
          : <Field label={t('common.party')} className="sm:col-span-2"><PartyPicker value={party} onChange={setParty} autoFocus /></Field>}
        <Field label="Bag type"><Select value={f.typeId} onChange={(e) => setF({ ...f, typeId: e.target.value })}><option value="">—</option>{cat.data?.bardanaTypes.map((b) => <option key={b.id} value={b.id}>{b.name} · {rupees(b.rate, true)}</option>)}</Select></Field>
        <Field label="Quantity"><Input type="number" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
        <Field label="Rate override (₹)"><Input type="number" step="0.01" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} /></Field>
        {direction === 'ISSUE' && <Field label="Interest %/month" hint="Blank = party / group / store rate"><Input type="number" step="0.05" value={f.interest} onChange={(e) => setF({ ...f, interest: e.target.value })} /></Field>}
        <Field label={t('common.date')}><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label={t('common.note')}><Input value={f.remark} onChange={(e) => setF({ ...f, remark: e.target.value })} /></Field>
        <div className="rounded-lg bg-stone-50 p-2 text-sm sm:col-span-2">{t('common.amount')}: <b>{rupees(rate * Number(f.qty || 0))}</b></div>
      </div>
    </Modal>
  )
}

function DemandForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const cat = useCatalog()
  const [party, setParty] = useState<PartyRow | null>(null)
  const [marfat, setMarfat] = useState<PartyRow | null>(null)
  const [f, setF] = useState({ typeId: '', qty: '', supplier: '', date: today(), remark: '' })
  const save = useAction(() => api.post('/api/bardana/indents', { partyId: party!.id, bardanaTypeId: Number(f.typeId), qty: Number(f.qty), marfatId: marfat?.id ?? null,
    supplier: f.supplier || null, remark: f.remark || null, date: f.date }), 'Demand slip saved')
  return (
    <Modal open onClose={onClose} title="Bardana demand slip" footer={<Button disabled={!party || !f.typeId || !f.qty} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>{t('common.save')}</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('common.party')} className="sm:col-span-2"><PartyPicker role="FARMER" value={party} onChange={setParty} autoFocus /></Field>
        <Field label="Marfat (through)" className="sm:col-span-2"><PartyPicker value={marfat} onChange={setMarfat} /></Field>
        <Field label="Bag type"><Select value={f.typeId} onChange={(e) => setF({ ...f, typeId: e.target.value })}><option value="">—</option>{cat.data?.bardanaTypes.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        <Field label="Quantity"><Input type="number" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
        <Field label="Supplier"><Input value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} /></Field>
        <Field label={t('common.date')}><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}
