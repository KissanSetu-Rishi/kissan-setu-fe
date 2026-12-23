import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { KeyRound } from 'lucide-react'
import { api, qs } from '../../lib/api'
import { useAction, useCatalog, useGet } from '../../lib/hooks'
import { toPaise } from '../../lib/format'
import { PARTY_ROLES, ROLE_LIST, type PartyRole } from '../../lib/party-roles'
import { PartyPicker } from '../../components/pickers'
import type { Page, Party, PartyRow, StoreSettings } from '../../lib/types'
import { drcr, n, truthy } from '../../lib/format'
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Modal, PageHeader, Pager, Select, Table, Tabs } from '../../components/ui'

export default function Parties() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const [role, setRole] = useState<PartyRole | ''>('FARMER')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<Partial<Party> | null>(null)
  const list = useGet<Page<PartyRow>>(`/api/parties${qs({ role, q, page, size: 50 })}`)
  return (
    <>
      <PageHeader title={t('nav.parties')} subtitle="Farmers, merchants, suppliers, staff and others. Each has its own ledger account."
        actions={<Button onClick={() => setEditing({ role: role || 'FARMER' })}>+ {t('common.add')}</Button>} />
      <Tabs value={role} onChange={(r) => { setRole(r); setPage(0) }} items={[
        ...ROLE_LIST.map((r) => ({ value: r, label: PARTY_ROLES[r] })), { value: '' as const, label: t('common.all') }]} />
      <Card pad={false}>
        <div className="border-b border-stone-100 p-3"><Input className="max-w-sm" placeholder={`${t('common.search')}: name, code, village, phone`} value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} /></div>
        {list.isLoading ? <Loading /> : list.error ? <div className="p-4"><ErrorBox error={list.error} /></div> : <>
          <Table rows={list.data!.content} rowKey={(p) => p.id} onRowClick={(p) => nav(`/parties/${p.id}`)} columns={[
            { key: 'code', header: 'Code', cell: (p) => <span className="num text-stone-500">{p.code}</span> },
            { key: 'name', header: 'Name', cell: (p) => <div><div className="font-medium">{p.name}</div><div className="text-xs text-stone-500">{p.nameHi ?? p.fatherName ?? p.firmName ?? ''}</div></div> },
            { key: 'vill', header: t('common.village'), cell: (p) => p.village ?? '—' },
            { key: 'phone', header: t('common.phone'), cell: (p) => <span className="num">{p.phone ?? '—'}</span> },
            { key: 'bags', header: 'Bags owned', align: 'right', cell: (p) => n(Number(p.bagsOwned)) },
            { key: 'bal', header: t('common.balance'), align: 'right', cell: (p) => <span className={Number(p.balance) > 0 ? 'text-red-700' : Number(p.balance) < 0 ? 'text-brand-800' : ''}>{drcr(Number(p.balance))}</span> },
            { key: 'login', header: '', cell: (p) => <div className="flex gap-1">{truthy(p.hasLogin) && <Badge tone="POSTED"><KeyRound className="size-3" /> app</Badge>}
              {(p as PartyRow & { status?: string }).status && (p as PartyRow & { status?: string }).status !== 'ACTIVE' && <Badge tone="CANCELLED">{(p as PartyRow & { status?: string }).status}</Badge>}</div> },
          ]} />
          <Pager page={page} size={50} total={list.data!.total} onPage={setPage} />
        </>}
      </Card>
      {editing && <PartyForm initial={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

export function PartyForm({ initial, onClose, onSaved }: { initial: Partial<Party>; onClose: () => void; onSaved?: (p: Party) => void }) {
  const { t } = useTranslation()
  const [p, setP] = useState<Partial<Party>>(initial)
  const cat = useCatalog()
  const settings = useGet<StoreSettings>('/api/store/settings')
  const supplier = p.role === 'SUPPLIER'
  // Peshgi, land and guarantor belong to people who store aalu, not to the store's own suppliers and staff.
  const storeSide = supplier || p.role === 'EMPLOYEE'
  const [guarantor, setGuarantor] = useState<PartyRow | null>(null)
  const set = (k: keyof Party, v: string) => setP((x) => ({ ...x, [k]: v }))
  const save = useAction((body: Partial<Party>) => initial.id ? api.put<Party>(`/api/parties/${initial.id}`, body) : api.post<Party>('/api/parties', body),
    (r) => `${r.name} saved (${r.code})`)
  return (
    <Modal open onClose={onClose} wide title={initial.id ? `${t('common.edit')} ${initial.name}` : `${t('common.add')} party`}
      footer={<Button onClick={() => save.mutate(p, { onSuccess: (r) => { onSaved?.(r); onClose() } })} loading={save.isPending} disabled={!p.name || !p.role}>{t('common.save')}</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Role"><Select value={p.role} disabled={!!initial.id} onChange={(e) => set('role', e.target.value)}>{ROLE_LIST.map((r) => <option key={r} value={r}>{PARTY_ROLES[r]}</option>)}</Select></Field>
        <Field label="Code" hint="Leave blank to auto-number"><Input value={p.code ?? ''} disabled={!!initial.id} onChange={(e) => set('code', e.target.value)} /></Field>
        <Field label="Name *"><Input value={p.name ?? ''} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="Name (Hindi)"><Input value={p.nameHi ?? ''} onChange={(e) => set('nameHi', e.target.value)} /></Field>
        <Field label="Father / husband"><Input value={p.fatherName ?? ''} onChange={(e) => set('fatherName', e.target.value)} /></Field>
        <Field label={t('common.phone')}><Input inputMode="numeric" value={p.phone ?? ''} onChange={(e) => set('phone', e.target.value)} /></Field>
        <Field label={t('common.village')}><Input value={p.village ?? ''} onChange={(e) => set('village', e.target.value)} /></Field>
        <Field label="Post"><Input value={p.post ?? ''} onChange={(e) => set('post', e.target.value)} /></Field>
        <Field label="District"><Input value={p.district ?? ''} onChange={(e) => set('district', e.target.value)} /></Field>
        <Field label="PAN"><Input value={p.pan ?? ''} onChange={(e) => set('pan', e.target.value)} /></Field>
        {(p.role === 'MERCHANT' || supplier) && <>
          <Field label="Firm / contact person"><Input value={p.firmName ?? ''} onChange={(e) => set('firmName', e.target.value)} /></Field>
          <Field label="GSTIN" hint={supplier ? 'Needed to claim GST credit on their bills' : undefined}><Input value={p.gstin ?? ''} onChange={(e) => set('gstin', supplier ? e.target.value.toUpperCase() : e.target.value)} /></Field>
        </>}
        <Field label="Village (master)"><Select value={p.villageId ?? ''} onChange={(e) => setP((x) => ({ ...x, villageId: e.target.value ? Number(e.target.value) : null }))}>
          <option value="">— type the village above —</option>{cat.data?.villages.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </Select></Field>
        <Field label="State" hint={supplier ? `Same as the store${settings.data?.storeState ? ` (${settings.data.storeState})` : ''}, or empty: CGST + SGST. Any other: IGST` : undefined}><Input value={p.state ?? ''} onChange={(e) => set('state', e.target.value)} placeholder="Uttar Pradesh" /></Field>
        {!storeSide && <Field label="Nature"><Select value={p.nature ?? ''} onChange={(e) => set('nature', e.target.value)}>
          <option value="">Auto</option>{['KISAN', 'VYAPARI', 'AARTI', 'MANDI', 'OTHERS'].map((x) => <option key={x}>{x}</option>)}</Select></Field>}
        <Field label="Relation"><Select value={p.relation ?? ''} onChange={(e) => set('relation', e.target.value)}><option value="">—</option><option>S/O</option><option>D/O</option><option>W/O</option></Select></Field>
        <Field label="Group"><Select value={p.groupId ?? ''} onChange={(e) => setP((x) => ({ ...x, groupId: e.target.value ? Number(e.target.value) : null }))}>
          <option value="">—</option>{cat.data?.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>
        {!storeSide && <Field label="Marfat / guarantor" className="sm:col-span-2"><PartyPicker value={guarantor} onChange={(g) => { setGuarantor(g); setP((x) => ({ ...x, guarantorId: g?.id ?? null })) }} /></Field>}
        <Field label="Aadhaar (last 4)"><Input maxLength={4} value={p.aadhaarLast4 ?? ''} onChange={(e) => set('aadhaarLast4', e.target.value)} /></Field>
        {!storeSide && <>
        <Field label="Farming land"><Input value={p.farmingLand ?? ''} onChange={(e) => set('farmingLand', e.target.value)} placeholder="e.g. 6 bigha" /></Field>
        <Field label="Grade"><Input value={p.grade ?? ''} onChange={(e) => set('grade', e.target.value)} /></Field>
        <Field label="Interest % / month" hint="Blank = group or store rate"><Input type="number" step="0.05" value={p.interestBpMonthly != null ? p.interestBpMonthly / 100 : ''}
          onChange={(e) => setP((x) => ({ ...x, interestBpMonthly: e.target.value === '' ? null : Math.round(Number(e.target.value) * 100) }))} /></Field>
        <Field label="Interest from"><Input type="date" value={p.interestFrom ?? ''} onChange={(e) => set('interestFrom', e.target.value)} /></Field>
        <Field label={p.role === 'MERCHANT' ? 'Dr limit (₹)' : 'Peshgi limit ₹ / bag'}>
          <Input type="number" value={p.role === 'MERCHANT' ? (p.creditLimit ? p.creditLimit / 100 : '') : (p.loanPerBagLimit ? p.loanPerBagLimit / 100 : '')}
            onChange={(e) => setP((x) => p.role === 'MERCHANT' ? ({ ...x, creditLimit: toPaise(e.target.value || '0') }) : ({ ...x, loanPerBagLimit: toPaise(e.target.value || '0') }))} /></Field>
        </>}
        <Field label="Opening balance (₹)" hint="Positive = owes the store"><Input type="number" value={p.openingBalance ? p.openingBalance / 100 : ''}
          onChange={(e) => setP((x) => ({ ...x, openingBalance: toPaise(e.target.value || '0') }))} /></Field>
        <Field label="Status"><Select value={p.status ?? 'ACTIVE'} onChange={(e) => set('status', e.target.value)}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option><option value="DEAD">Dead</option></Select></Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" checked={p.smsEnabled ?? true} onChange={(e) => setP((x) => ({ ...x, smsEnabled: e.target.checked }))} /> Send SMS</label>
        <Field label={t('common.note')} className="sm:col-span-2"><Input value={p.note ?? ''} onChange={(e) => set('note', e.target.value)} /></Field>
      </div>
    </Modal>
  )
}
