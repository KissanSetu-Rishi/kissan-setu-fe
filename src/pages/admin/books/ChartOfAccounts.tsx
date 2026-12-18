import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../../lib/api'
import { useAction, useGet } from '../../../lib/hooks'
import { drcr, toPaise, truthy } from '../../../lib/format'
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Modal, PageHeader, Select } from '../../../components/ui'

interface ChartAccount { id: number; code: string | null; name: string; kind: string; systemKey: string | null; bankName: string | null; accountNo: string | null; ifsc: string | null; branch: string | null; active: boolean | number; balance: number }
interface ChartGroup { id: number; name: string; nature: string; systemKey: string | null; parentId: number | null; accounts: ChartAccount[]; partyCount: number; balance: number }

const NATURE: Record<string, string> = { ASSET: 'Assets', LIABILITY: 'Liabilities', PARTY: 'Party ledgers', INCOME: 'Income', EXPENSE: 'Expenses' }

/** ColdXP Account Group / Account Master. */
export default function ChartOfAccounts() {
  const q = useGet<ChartGroup[]>('/api/chart')
  const [editing, setEditing] = useState<{ account?: ChartAccount; groupId?: number } | null>(null)
  const [newGroup, setNewGroup] = useState(false)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const groups = q.data!
  return (
    <>
      <PageHeader title="Chart of accounts" subtitle="Groups decide where a ledger appears in the trial balance and balance sheet. Party ledgers are opened from Parties."
        actions={<><Button variant="secondary" onClick={() => setNewGroup(true)}>+ Group</Button><Button onClick={() => setEditing({})}>+ Ledger / bank account</Button></>} />
      <div className="grid gap-4 lg:grid-cols-2">
        {Object.keys(NATURE).map((nature) => (
          <Card key={nature} title={NATURE[nature]} pad={false}>
            {groups.filter((g) => g.nature === nature).map((g) => (
              <div key={g.id} className="border-b border-stone-100 last:border-0">
                <div className="flex items-center justify-between bg-stone-50 px-3 py-1.5 text-sm font-semibold">
                  <span>{g.name} {g.systemKey ? null : <Badge>custom</Badge>}</span>
                  <span className="num">{drcr(Number(g.balance))}</span>
                </div>
                {g.accounts.map((a) => (
                  <button key={a.id} onClick={() => setEditing({ account: a, groupId: g.id })}
                    className="flex w-full items-center justify-between px-3 py-1.5 pl-6 text-left text-sm hover:bg-brand-50/50">
                    <span>{a.name} {a.accountNo && <span className="text-xs text-stone-500">{a.bankName} · {a.accountNo}</span>}
                      {!truthy(a.active) && <Badge tone="CANCELLED" className="ml-1">inactive</Badge>}</span>
                    <span className="num">{drcr(Number(a.balance))}</span>
                  </button>
                ))}
                {g.partyCount > 0 && <Link to="/parties" className="block px-3 py-1.5 pl-6 text-sm text-brand-800">{g.partyCount} party ledgers →</Link>}
                {!g.accounts.length && !g.partyCount && <p className="px-3 py-1.5 pl-6 text-xs text-stone-400">No ledgers</p>}
              </div>
            ))}
          </Card>
        ))}
      </div>
      {editing && <AccountModal groups={groups} account={editing.account} groupId={editing.groupId} onClose={() => setEditing(null)} />}
      {newGroup && <GroupModal groups={groups} onClose={() => setNewGroup(false)} />}
    </>
  )
}

function AccountModal({ groups, account, groupId, onClose }: { groups: ChartGroup[]; account?: ChartAccount; groupId?: number; onClose: () => void }) {
  const [f, setF] = useState({
    name: account?.name ?? '', code: account?.code ?? '', groupId: groupId ?? ('' as number | ''), bankName: account?.bankName ?? '',
    accountNo: account?.accountNo ?? '', ifsc: account?.ifsc ?? '', branch: account?.branch ?? '', opening: '', openingDr: true,
    active: account ? truthy(account.active) : true,
  })
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p })
  const g = groups.find((x) => x.id === f.groupId)
  const isBank = g?.systemKey === 'BANK' || g?.name.toLowerCase().includes('bank')
  const body = {
    name: f.name, code: f.code || null, groupId: f.groupId, bankName: f.bankName || null, accountNo: f.accountNo || null, ifsc: f.ifsc || null,
    branch: f.branch || null, openingBalance: f.opening ? toPaise(f.opening) * (f.openingDr ? 1 : -1) : null, active: f.active,
  }
  const save = useAction(() => (account ? api.put(`/api/accounts/${account.id}`, body) : api.post('/api/accounts', body)), account ? 'Ledger updated' : 'Ledger created')
  return (
    <Modal open onClose={onClose} title={account ? `Edit ${account.name}` : 'New ledger'}
      footer={<Button disabled={!f.name || !f.groupId} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Save</Button>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name *" className="col-span-2"><Input value={f.name} onChange={(e) => set({ name: e.target.value })} autoFocus /></Field>
        <Field label="Group *"><Select value={f.groupId} onChange={(e) => set({ groupId: e.target.value ? Number(e.target.value) : '' })}>
          <option value="">Choose…</option>
          {groups.filter((x) => x.nature !== 'PARTY').map((x) => <option key={x.id} value={x.id}>{x.name} ({NATURE[x.nature]})</option>)}
        </Select></Field>
        {!account && <Field label="Code"><Input value={f.code} onChange={(e) => set({ code: e.target.value })} /></Field>}
        {account && <Field label="Status"><Select value={f.active ? '1' : '0'} onChange={(e) => set({ active: e.target.value === '1' })}><option value="1">Active</option><option value="0">Inactive</option></Select></Field>}
        {isBank && <>
          <Field label="Bank"><Input value={f.bankName} onChange={(e) => set({ bankName: e.target.value })} /></Field>
          <Field label="Account no."><Input value={f.accountNo} onChange={(e) => set({ accountNo: e.target.value })} /></Field>
          <Field label="IFSC"><Input value={f.ifsc} onChange={(e) => set({ ifsc: e.target.value.toUpperCase() })} /></Field>
          <Field label="Branch"><Input value={f.branch} onChange={(e) => set({ branch: e.target.value })} /></Field>
        </>}
        <Field label={account ? 'Add to opening balance (₹)' : 'Opening balance (₹)'}><Input inputMode="decimal" value={f.opening} onChange={(e) => set({ opening: e.target.value })} /></Field>
        <Field label="Side"><Select value={f.openingDr ? 'DR' : 'CR'} onChange={(e) => set({ openingDr: e.target.value === 'DR' })}><option value="DR">Dr (asset / expense)</option><option value="CR">Cr (liability / income)</option></Select></Field>
      </div>
      <p className="mt-3 text-xs text-stone-500">An opening balance posts a journal against the Opening Balances account on the season start date.</p>
    </Modal>
  )
}

function GroupModal({ groups, onClose }: { groups: ChartGroup[]; onClose: () => void }) {
  const [name, setName] = useState('')
  const [parentId, setParentId] = useState<number | ''>('')
  const [nature, setNature] = useState('EXPENSE')
  const save = useAction(() => api.post('/api/account-groups', { name, parentId: parentId || null, nature }), 'Group created')
  return (
    <Modal open onClose={onClose} title="New account group"
      footer={<Button disabled={!name} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Save</Button>}>
      <div className="grid gap-3">
        <Field label="Name *"><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
        <Field label="Sub-group of"><Select value={parentId} onChange={(e) => setParentId(e.target.value ? Number(e.target.value) : '')}>
          <option value="">— top level —</option>
          {groups.filter((g) => g.nature !== 'PARTY').map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </Select></Field>
        {!parentId && <Field label="Nature"><Select value={nature} onChange={(e) => setNature(e.target.value)}>
          <option value="ASSET">Asset</option><option value="LIABILITY">Liability</option><option value="INCOME">Income</option><option value="EXPENSE">Expense</option>
        </Select></Field>}
      </div>
    </Modal>
  )
}
