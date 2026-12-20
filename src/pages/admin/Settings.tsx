import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../../lib/api'
import { useAction, useGet, useStore } from '../../lib/hooks'
import type { StoreInfo, StoreSettings } from '../../lib/types'
import { dateTime } from '../../lib/format'
import { Badge, Button, Card, Field, Input, KV, Loading, Modal, PageHeader, Table, Tabs } from '../../components/ui'
import { useMe, type Permission } from '../../lib/permissions'

interface UserRow {
  id: number; name: string; phone: string; role: string; partyId: number | null; active: boolean; lastLoginAt: string | null
  owner?: boolean; permissions?: Permission[]; backDays?: number | null
}
interface AuditRow { id: number; action: string; entity: string | null; entityId: number | null; detail: string | null; at: string; userName: string | null }

export default function Settings() {
  const { t } = useTranslation()
  const { can } = useMe()
  const tabs = [
    ...(can('MASTERS') ? [{ value: 'store' as const, label: 'Store & rules' }] : []),
    ...(can('ADMIN') ? [{ value: 'users' as const, label: 'Logins' }, { value: 'audit' as const, label: 'Audit log' }] : []),
  ]
  const [chosen, setTab] = useState<'store' | 'users' | 'audit'>('store')
  const tab = tabs.some((x) => x.value === chosen) ? chosen : tabs[0]?.value
  return (
    <>
      <PageHeader title={t('nav.settings')} />
      <Tabs value={tab ?? 'store'} onChange={setTab} items={tabs} />
      {tab === 'store' && <StoreTab />}
      {tab === 'users' && <UsersTab />}
      {tab === 'audit' && <AuditTab />}
    </>
  )
}

function StoreTab() {
  const store = useStore()
  const q = useGet<StoreSettings>('/api/store/settings')
  if (!q.data || !store.data) return <Loading />
  return <StoreForm initial={q.data} store={store.data} />
}

function StoreForm({ initial, store }: { initial: StoreSettings; store: StoreInfo }) {
  const [s, setS] = useState<StoreSettings>(initial)
  const save = useAction(() => api.put('/api/store/settings', s), 'Settings saved')
  const flag = (k: keyof StoreSettings, label: string, hint: string) => (
    <label className="flex items-start gap-3 rounded-lg border border-stone-200 p-3 text-sm">
      <input type="checkbox" className="mt-1" checked={Boolean(s[k])} onChange={(e) => setS({ ...s, [k]: e.target.checked })} />
      <span><span className="font-medium">{label}</span><span className="block text-xs text-stone-500">{hint}</span></span>
    </label>
  )
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        <Card title="Cold store">
          <KV items={[['Name', store.name], ['City', store.city], ['Phone', store.phone], ['Licence', store.licenseNo || '—'], ['GSTIN', store.gstin || '—'], ['Season', store.season.label]]} />
        </Card>
        <SmsStatus />
      </div>
      <Card title="Business rules" actions={<Button size="sm" loading={save.isPending} onClick={() => save.mutate(undefined)}>Save</Button>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Peshgi interest (% per month)" hint="Legacy ColdXP: 1.5"><Input type="number" step="0.05" value={s.interestBpMonthly / 100} onChange={(e) => setS({ ...s, interestBpMonthly: Math.round(Number(e.target.value) * 100) })} /></Field>
          <Field label="Days in year" hint="360 = every month counts 30 days"><Input type="number" value={s.daysInYear} onChange={(e) => setS({ ...s, daysInYear: Number(e.target.value) })} /></Field>
          <Field label="Default sauda credit days"><Input type="number" value={s.saudaDueDays} onChange={(e) => setS({ ...s, saudaDueDays: Number(e.target.value) })} /></Field>
          <Field label="Ageing buckets (days)"><Input value={s.ageingBuckets.join(', ')} onChange={(e) => setS({ ...s, ageingBuckets: e.target.value.split(',').map((x) => Number(x.trim())).filter((x) => x > 0) })} /></Field>
          <Field label="Farmer due days after a sale"><Input type="number" value={s.farmerDueDays} onChange={(e) => setS({ ...s, farmerDueDays: Number(e.target.value) })} /></Field>
          <Field label="Peshgi limit ₹ per bag" hint="0 = no limit; a party can have its own"><Input type="number" value={s.loanPerBagLimit / 100} onChange={(e) => setS({ ...s, loanPerBagLimit: Math.round(Number(e.target.value) * 100) })} /></Field>
          <Field label="Aarti commission % on chitti"><Input type="number" step="0.05" value={s.commissionBp / 100} onChange={(e) => setS({ ...s, commissionBp: Math.round(Number(e.target.value) * 100) })} /></Field>
          <Field label="Store state (GST)" hint="Same state: CGST + SGST; other: IGST"><Input value={s.storeState} onChange={(e) => setS({ ...s, storeState: e.target.value })} /></Field>
        </div>
        <div className="mt-3 grid gap-2">
          {flag('lienBlocksGatePass', 'Peshgi lien blocks gate pass', 'Bags of a lot with an open loan cannot leave without an override')}
          {flag('amadChargesOnInward', 'Post amad charges', "The lot's unloading, insurance and loading per bag are debited to the farmer at amad")}
          {flag('takpattiOnAmad', 'Issue takpatti at amad', 'A storage tag is created for every new lot')}
          {flag('traderDrLimitBlocks', "Enforce traders' Dr limit", 'A sauda that takes a trader over their limit needs an override')}
          {flag('loadingOnGatePass', 'Post loading on gate pass', 'LOADING charge × bags is debited to whoever lifts the bags')}
          {flag('smsEnabled', 'Notify parties', 'Every posting creates an in-app alert for the farmer or merchant')}
        </div>
      </Card>
    </div>
  )
}

interface SmsSummary { queued: number; sent: number; failed: number; lastSentAt: string | null }

function SmsStatus() {
  const q = useGet<SmsSummary>('/api/notifications/sms-status', { refetchInterval: 30_000 })
  if (!q.data) return null
  return (
    <Card title="SMS delivery">
      <KV items={[['Queued', q.data.queued], ['Sent', q.data.sent], ['Failed', <span key="f" className={Number(q.data.failed) ? 'text-red-700' : ''}>{q.data.failed}</span>], ['Last sent', dateTime(q.data.lastSentAt)]]} />
    </Card>
  )
}

function UsersTab() {
  const q = useGet<UserRow[]>('/api/users')
  const [adding, setAdding] = useState(false)
  const toggle = useAction((u: UserRow) => api.patch(`/api/users/${u.id}/active`, { active: !u.active }), 'Login updated')
  const [editing, setEditing] = useState<UserRow | null>(null)
  return (
    <Card pad={false} title="Logins" actions={<Button size="sm" onClick={() => setAdding(true)}>+ Staff login</Button>}>
      {q.isLoading ? <Loading /> : <Table dense rows={q.data!} rowKey={(u) => u.id} columns={[
        { key: 'n', header: 'Name', cell: (u) => u.name }, { key: 'p', header: 'Phone', cell: (u) => u.phone },
        { key: 'r', header: 'Role', cell: (u) => <Badge>{u.role === 'ADMIN' ? (u.owner ? 'OWNER' : 'STAFF') : u.role}</Badge> },
        { key: 'x', header: 'Access', cell: (u) => u.role !== 'ADMIN' ? '—' : u.owner ? <span className="text-xs">Everything</span> : (
          <span className="text-xs">{(u.permissions ?? []).join(', ') || 'Nothing'}
            <div className="text-stone-500">{u.backDays == null ? 'Any voucher date' : u.backDays === 0 ? 'Vouchers dated today only' : `Vouchers up to ${u.backDays} day(s) back`}</div></span>) },
        { key: 'l', header: 'Last login', cell: (u) => dateTime(u.lastLoginAt) },
        { key: 'a', header: '', cell: (u) => <div className="flex gap-1">
          {u.role === 'ADMIN' && <Button size="sm" variant="secondary" onClick={() => setEditing(u)}>Access</Button>}
          <Button size="sm" variant="ghost" onClick={() => toggle.mutate(u)}>{u.active ? 'Disable' : 'Enable'}</Button></div> },
      ]} />}
      {editing && <AccessModal user={editing} onClose={() => setEditing(null)} />}
      {adding && <AddStaff onClose={() => setAdding(false)} />}
    </Card>
  )
}

function AccessModal({ user, onClose }: { user: UserRow; onClose: () => void }) {
  const all = useGet<{ name: Permission; label: string }[]>('/api/users/permissions')
  const [owner, setOwner] = useState(!!user.owner)
  const [perms, setPerms] = useState<Set<Permission>>(new Set(user.permissions ?? []))
  const [backDays, setBackDays] = useState(user.backDays == null ? '' : String(user.backDays))
  const save = useAction(() => api.put(`/api/users/${user.id}/access`, {
    owner, permissions: [...perms], backDays: backDays.trim() === '' ? null : Number(backDays),
  }), 'Access updated')
  const flip = (p: Permission) => setPerms((s) => { const n = new Set(s); if (n.has(p)) n.delete(p); else n.add(p); return n })
  return (
    <Modal open onClose={onClose} title={`Access · ${user.name}`}
      footer={<Button loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Save</Button>}>
      <div className="space-y-4 text-sm">
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1" checked={owner} onChange={(e) => setOwner(e.target.checked)} />
          <span><b>Owner</b><div className="text-stone-500">Every permission and no back-dating limit. Only an owner can make or remove owners.</div></span>
        </label>
        {!owner && (<>
          <fieldset className="space-y-2">
            <legend className="mb-1 font-medium">What this login may do</legend>
            {all.isLoading ? <Loading /> : (all.data ?? []).map((p) => (
              <label key={p.name} className="flex items-start gap-2">
                <input type="checkbox" className="mt-1" checked={perms.has(p.name)} onChange={() => flip(p.name)} />
                <span><b>{p.name}</b> <span className="text-stone-500">{p.label}</span></span>
              </label>
            ))}
          </fieldset>
          <Field label="How many days back may vouchers be dated?" hint="0 = today only. Leave empty for no limit. Applies to every posting that touches the books.">
            <Input inputMode="numeric" className="w-32" value={backDays} onChange={(e) => setBackDays(e.target.value.replace(/\D/g, ''))} />
          </Field>
        </>)}
      </div>
    </Modal>
  )
}

function AddStaff({ onClose }: { onClose: () => void }) {
  const [f, setF] = useState({ name: '', phone: '', password: '' })
  const save = useAction(() => api.post('/api/users', f), 'Staff login created')
  return (
    <Modal open onClose={onClose} title="New staff login" footer={<Button disabled={f.password.length < 8} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Create</Button>}>
      <div className="grid gap-3">
        <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Phone"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Password (8+ characters)"><Input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

function AuditTab() {
  const q = useGet<AuditRow[]>('/api/audit?limit=300')
  return (
    <Card pad={false}>
      {q.isLoading ? <Loading /> : <Table dense rows={q.data!} rowKey={(a) => a.id} columns={[
        { key: 't', header: 'When', cell: (a) => <span className="whitespace-nowrap">{dateTime(a.at)}</span> },
        { key: 'u', header: 'Who', cell: (a) => a.userName ?? 'system' },
        { key: 'a', header: 'Action', cell: (a) => <Badge>{a.action}</Badge> },
        { key: 'e', header: 'Record', cell: (a) => a.entity ? `${a.entity} #${a.entityId}` : '—' },
        { key: 'd', header: 'Detail', cell: (a) => <span className="text-xs text-stone-600">{a.detail}</span> },
      ]} />}
    </Card>
  )
}
