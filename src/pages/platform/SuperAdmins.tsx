import { useState } from 'react'
import { api } from '../../lib/api'
import { useAction, useGet } from '../../lib/hooks'
import { dateTime } from '../../lib/format'
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Loading, Modal, PageHeader, Table } from '../../components/ui'

interface SuperRow { id: number; name: string; phone: string; active: boolean; lastLoginAt: string | null; stores: { id: number; name: string }[] }
interface PStore { id: number; name: string; city: string | null; active: boolean }

/** L1 only: super admins and the cold storages each one looks after. */
export default function SuperAdmins() {
  const q = useGet<SuperRow[]>('/api/platform/super-admins')
  const [editing, setEditing] = useState<SuperRow | 'new' | null>(null)
  return (
    <>
      <PageHeader title="Super admins" subtitle="Each super admin runs the cold storages you give them and enrols their store admins."
        actions={<Button onClick={() => setEditing('new')}>+ New super admin</Button>} />
      <Card pad={false}>
        {q.isLoading ? <Loading /> : q.error ? <div className="p-4"><ErrorBox error={q.error} /></div> : !q.data!.length ? <Empty>No super admin yet.</Empty> : (
          <Table rows={q.data!} rowKey={(s) => s.id} columns={[
            { key: 'n', header: 'Name', cell: (s) => <span><b>{s.name}</b>{!s.active && <Badge tone="CANCELLED" className="ml-1">disabled</Badge>}<div className="text-xs text-stone-500">{s.phone}</div></span> },
            { key: 's', header: 'Cold storages', cell: (s) => <span className="text-sm">{s.stores.map((x) => x.name).join(', ') || '—'}</span> },
            { key: 'l', header: 'Last login', cell: (s) => dateTime(s.lastLoginAt) },
            { key: 'x', header: '', cell: (s) => <Button size="sm" variant="secondary" onClick={() => setEditing(s)}>Edit</Button> },
          ]} />
        )}
      </Card>
      {editing && <SuperModal row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function SuperModal({ row, onClose }: { row: SuperRow | null; onClose: () => void }) {
  const stores = useGet<PStore[]>('/api/platform/stores')
  const [f, setF] = useState({ name: row?.name ?? '', phone: row?.phone ?? '', password: '' })
  const [active, setActive] = useState(row?.active ?? true)
  const [picked, setPicked] = useState<Set<number>>(new Set(row?.stores.map((s) => s.id) ?? []))
  const body = { ...f, password: f.password || undefined, active, storeIds: [...picked] }
  const save = useAction(() => row ? api.put(`/api/platform/super-admins/${row.id}`, body) : api.post('/api/platform/super-admins', body),
    row ? 'Super admin saved' : 'Super admin created')
  const valid = f.name.trim() && f.phone.trim() && (row ? !f.password || f.password.length >= 8 : f.password.length >= 8)
  return (
    <Modal open onClose={onClose} wide title={row ? `Edit ${row.name}` : 'New super admin'}
      footer={<Button disabled={!valid} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Save</Button>}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Phone"><Input inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label={row ? 'New password (leave empty to keep)' : 'Password (8+ characters)'}><Input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      </div>
      {row && <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active</label>}
      <fieldset className="mt-4 text-sm">
        <legend className="mb-2 font-medium">Cold storages they look after</legend>
        {stores.isLoading ? <Loading /> : <div className="grid gap-1 sm:grid-cols-2">
          {(stores.data ?? []).map((s) => <label key={s.id} className="flex items-center gap-2"><input type="checkbox" checked={picked.has(s.id)}
            onChange={() => setPicked((p) => { const n = new Set(p); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n })} />
            {s.name}<span className="text-stone-500">{s.city}</span>{!s.active && <Badge tone="CANCELLED">off</Badge>}</label>)}
        </div>}
      </fieldset>
    </Modal>
  )
}
