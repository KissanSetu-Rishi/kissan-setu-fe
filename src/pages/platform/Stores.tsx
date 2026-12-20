import { useState } from 'react'
import { api, switchStore } from '../../lib/api'
import { useAction, useGet } from '../../lib/hooks'
import { dateTime } from '../../lib/format'
import { useAuth } from '../../lib/auth-context'
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Loading, Modal, PageHeader, Table } from '../../components/ui'

interface PStore {
  id: number; name: string; shortName: string | null; address: string | null; city: string | null; state: string | null; phone: string | null
  email: string | null; gstin: string | null; pan: string | null; licenseNo: string | null; active: boolean; superAdmins: string[]; storeAdmins: string[]
}
interface SuperRow { id: number; name: string; phone: string; active: boolean; stores: { id: number; name: string }[] }
interface AdminRow { id: number; name: string; phone: string; owner: boolean; active: boolean; lastLoginAt: string | null }

/** Cold storages: L1 creates and edits them; L1 and super admins enrol each store's admin. */
export default function PlatformStores() {
  const { user } = useAuth()
  const l1 = user?.role === 'PLATFORM_ADMIN'
  const q = useGet<PStore[]>('/api/platform/stores')
  const [editing, setEditing] = useState<PStore | 'new' | null>(null)
  const [admins, setAdmins] = useState<PStore | null>(null)
  return (
    <>
      <PageHeader title="Cold storages" subtitle={l1 ? 'Every cold storage on the platform.' : 'The cold storages you look after.'}
        actions={l1 && <Button onClick={() => setEditing('new')}>+ New cold storage</Button>} />
      <Card pad={false}>
        {q.isLoading ? <Loading /> : q.error ? <div className="p-4"><ErrorBox error={q.error} /></div> : !q.data!.length ? <Empty>No cold storage yet.</Empty> : (
          <Table rows={q.data!} rowKey={(s) => s.id} columns={[
            { key: 'n', header: 'Cold storage', cell: (s) => <span><b>{s.name}</b>{!s.active && <Badge tone="CANCELLED" className="ml-1">off</Badge>}
              <div className="text-xs text-stone-500">{[s.city, s.state].filter(Boolean).join(', ')}{s.gstin ? ` · GSTIN ${s.gstin}` : ''}</div></span> },
            { key: 's', header: 'Super admins', cell: (s) => <span className="text-sm">{s.superAdmins.join(', ') || '—'}</span> },
            { key: 'a', header: 'Store admin', cell: (s) => <span className="text-sm">{s.storeAdmins.join(', ') || <span className="text-amber-700">Not enrolled yet</span>}</span> },
            { key: 'x', header: '', cell: (s) => <div className="flex flex-wrap gap-1">
              <Button size="sm" variant="secondary" onClick={() => setAdmins(s)}>Admins</Button>
              {l1 && <Button size="sm" variant="ghost" onClick={() => setEditing(s)}>Edit</Button>}
              {s.active && <Button size="sm" variant="ghost" onClick={() => switchStore(s.id)}>Open</Button>}
            </div> },
          ]} />
        )}
      </Card>
      {editing && <StoreModal store={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {admins && <AdminsModal store={admins} onClose={() => setAdmins(null)} />}
    </>
  )
}

const FIELDS: [keyof PStore, string][] = [['name', 'Name'], ['shortName', 'Short name'], ['address', 'Address'], ['city', 'City'], ['state', 'State'],
  ['phone', 'Phone'], ['email', 'Email'], ['gstin', 'GSTIN'], ['pan', 'PAN'], ['licenseNo', 'Licence no.']]

function StoreModal({ store, onClose }: { store: PStore | null; onClose: () => void }) {
  const supers = useGet<SuperRow[]>(store ? null : '/api/platform/super-admins')
  const [f, setF] = useState<Record<string, string>>(() => Object.fromEntries(FIELDS.map(([k]) => [k, (store?.[k] as string | null) ?? ''])))
  const [active, setActive] = useState(store?.active ?? true)
  const [seasonYear, setSeasonYear] = useState(String(new Date().getFullYear()))
  const [grant, setGrant] = useState<Set<number>>(new Set())
  const save = useAction(() => store
    ? api.put(`/api/platform/stores/${store.id}`, { ...f, active })
    : api.post('/api/platform/stores', { ...f, seasonYear: Number(seasonYear), superAdminIds: [...grant] }),
  store ? 'Cold storage saved' : 'Cold storage created')
  return (
    <Modal open onClose={onClose} wide title={store ? `Edit ${store.name}` : 'New cold storage'}
      footer={<Button disabled={!f.name.trim()} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Save</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map(([k, label]) => <Field key={k} label={label}><Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>)}
        {!store && <Field label="Season year" hint="The store starts with this season, default settings and the standard chart of accounts.">
          <Input inputMode="numeric" value={seasonYear} onChange={(e) => setSeasonYear(e.target.value.replace(/\D/g, ''))} /></Field>}
      </div>
      {store && <label className="mt-4 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={active} onChange={(e) => setActive(e.target.checked)} />
        <span><b>Active</b><div className="text-stone-500">Switched off, nobody but the platform admin can open it; its data stays.</div></span></label>}
      {!store && (supers.data ?? []).length > 0 && (
        <fieldset className="mt-4 space-y-1 text-sm">
          <legend className="mb-1 font-medium">Give it to super admins</legend>
          {supers.data!.map((s) => <label key={s.id} className="flex items-center gap-2"><input type="checkbox" checked={grant.has(s.id)}
            onChange={() => setGrant((g) => { const n = new Set(g); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n })} />{s.name} <span className="text-stone-500">{s.phone}</span></label>)}
        </fieldset>
      )}
    </Modal>
  )
}

function AdminsModal({ store, onClose }: { store: PStore; onClose: () => void }) {
  const q = useGet<AdminRow[]>(`/api/platform/stores/${store.id}/admins`)
  const [f, setF] = useState({ name: '', phone: '', password: '' })
  const [reset, setReset] = useState<AdminRow | null>(null)
  const [pw, setPw] = useState('')
  const add = useAction(() => api.post(`/api/platform/stores/${store.id}/admins`, f), 'Store admin enrolled')
  const toggle = useAction((a: AdminRow) => api.put(`/api/platform/admins/${a.id}`, { active: !a.active }), 'Login updated')
  const setPassword = useAction(() => api.put(`/api/platform/admins/${reset!.id}`, { password: pw }), 'Password reset')
  return (
    <Modal open onClose={onClose} wide title={`Logins · ${store.name}`}>
      <p className="mb-3 text-sm text-stone-600">The store admin runs this one cold storage and adds their own staff from Settings → Logins inside it.</p>
      {q.isLoading ? <Loading /> : (
        <Table dense rows={q.data ?? []} rowKey={(a) => a.id} columns={[
          { key: 'n', header: 'Name', cell: (a) => <span>{a.name} <Badge className="ml-1">{a.owner ? 'ADMIN' : 'STAFF'}</Badge></span> },
          { key: 'p', header: 'Phone', cell: (a) => a.phone },
          { key: 'l', header: 'Last login', cell: (a) => dateTime(a.lastLoginAt) },
          { key: 'x', header: '', cell: (a) => <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => { setReset(a); setPw('') }}>Reset password</Button>
            <Button size="sm" variant="ghost" onClick={() => toggle.mutate(a)}>{a.active ? 'Disable' : 'Enable'}</Button></div> },
        ]} />
      )}
      {reset && (
        <div className="mt-3 flex flex-wrap items-end gap-2 rounded-lg border border-stone-200 p-3">
          <Field label={`New password for ${reset.name} (8+ characters)`}><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <Button disabled={pw.length < 8} loading={setPassword.isPending} onClick={() => setPassword.mutate(undefined, { onSuccess: () => setReset(null) })}>Set password</Button>
        </div>
      )}
      <div className="mt-4 rounded-lg border border-stone-200 p-3">
        <div className="mb-2 font-medium">Enrol a store admin</div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Phone"><Input inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Password (8+ characters)"><Input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        </div>
        <Button className="mt-3" disabled={!f.name || !f.phone || f.password.length < 8} loading={add.isPending}
          onClick={() => add.mutate(undefined, { onSuccess: () => setF({ name: '', phone: '', password: '' }) })}>Enrol</Button>
      </div>
    </Modal>
  )
}
