import { useState } from 'react'
import { api, download, qs } from '../../../lib/api'
import { useAction, useGet } from '../../../lib/hooks'
import type { PartyRow } from '../../../lib/types'
import { date, drcr, rupees, toPaise, today } from '../../../lib/format'
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Modal, PageHeader, Select, Table, Tabs } from '../../../components/ui'
import { PartyPicker } from '../../../components/pickers'
import { useToast } from '../../../components/toast'
import { AccountPicker, type AccountRow } from './common'

interface NeftRow {
  id: number; transferNo: number; transferDate: string; partyId: number; partyName: string; village: string | null; beneficiary: string
  accountNo: string; ifsc: string; bankName: string | null; amount: number; fromAccount: string; mode: string; status: string; utr: string | null
  sentDate: string | null; remark: string | null
}
export interface PartyBank { id: number; accountName: string | null; accountNo: string; bankName: string | null; branch: string | null; ifsc: string; upiId: string | null; primary: boolean }

/** NEFT / RTGS payouts: prepare, download the bank's bulk file, then mark each one sent with its UTR. */
export default function Neft() {
  const toast = useToast()
  const [status, setStatus] = useState('PENDING')
  const [creating, setCreating] = useState(false)
  const [sending, setSending] = useState<NeftRow | null>(null)
  const [closing, setClosing] = useState<NeftRow | null>(null)
  const q = useGet<NeftRow[]>(`/api/neft${qs({ status })}`)
  const rows = q.data ?? []
  return (
    <>
      <PageHeader title="NEFT / RTGS" subtitle="A transfer touches the books only when you mark it sent with the bank's UTR."
        actions={<>
          <Button variant="secondary" onClick={() => download('/api/neft/bank-file', `neft-${today()}.csv`).catch((e: Error) => toast('err', e.message))}>Bank upload file</Button>
          <Button onClick={() => setCreating(true)}>+ New transfer</Button>
        </>} />
      <Tabs value={status} onChange={setStatus} items={[{ value: 'PENDING', label: 'Pending' }, { value: 'SENT', label: 'Sent' }, { value: 'FAILED', label: 'Failed' }, { value: 'CANCELLED', label: 'Cancelled' }, { value: '', label: 'All' }]} />
      <Card pad={false}>
        {q.isLoading ? <Loading /> : q.error ? <div className="p-4"><ErrorBox error={q.error} /></div> : (
          <Table rows={rows} rowKey={(r) => r.id} columns={[
            { key: 'n', header: '#', cell: (r) => r.transferNo },
            { key: 'd', header: 'Date', cell: (r) => date(r.transferDate) },
            { key: 'p', header: 'Party', cell: (r) => <span>{r.partyName}<div className="text-xs text-stone-500">{r.village}</div></span> },
            { key: 'b', header: 'Beneficiary account', cell: (r) => <span>{r.beneficiary}<div className="text-xs text-stone-500">{r.bankName} · {r.accountNo} · {r.ifsc}</div></span> },
            { key: 'm', header: 'Mode', cell: (r) => r.mode },
            { key: 'f', header: 'From', cell: (r) => r.fromAccount },
            { key: 'a', header: 'Amount', align: 'right', cell: (r) => <b>{rupees(r.amount)}</b> },
            { key: 's', header: 'Status', cell: (r) => <span><Badge tone={r.status === 'SENT' ? 'PAID' : r.status === 'PENDING' ? 'PENDING' : 'CANCELLED'}>{r.status}</Badge>
              {r.utr && <div className="text-xs text-stone-500">UTR {r.utr} · {date(r.sentDate)}</div>}{r.remark && <div className="text-xs text-stone-500">{r.remark}</div>}</span> },
            { key: 'x', header: '', cell: (r) => r.status === 'PENDING' && <div className="flex gap-1">
              <Button size="sm" variant="success" onClick={() => setSending(r)}>Sent</Button>
              <Button size="sm" variant="ghost" onClick={() => setClosing(r)}>Fail / cancel</Button></div> },
          ]} footer={rows.length ? <tr><td className="px-3 py-2" colSpan={6}>{rows.length} transfers</td><td className="num px-3 text-right">{rupees(rows.reduce((s, r) => s + r.amount, 0))}</td><td colSpan={2} /></tr> : undefined} />
        )}
      </Card>
      {creating && <NewTransfer onClose={() => setCreating(false)} />}
      {sending && <SentModal t={sending} onClose={() => setSending(null)} />}
      {closing && <CloseModal t={closing} onClose={() => setClosing(null)} />}
    </>
  )
}

function NewTransfer({ onClose }: { onClose: () => void }) {
  const [who, setWho] = useState<PartyRow | null>(null)
  const accounts = useGet<AccountRow[]>('/api/accounts')
  const banks = useGet<PartyBank[]>(who ? `/api/parties/${who.id}/banks` : null)
  const [bankId, setBankId] = useState<number | '' | 'new'>('')
  const [manual, setManual] = useState({ beneficiary: '', accountNo: '', ifsc: '', bankName: '' })
  const [amount, setAmount] = useState('')
  const [mode, setMode] = useState('NEFT')
  const [from, setFrom] = useState<number | ''>('')
  const [d, setD] = useState(today())
  const [remark, setRemark] = useState('')
  const chosenBank = bankId === '' ? banks.data?.find((b) => b.primary) : undefined
  const effectiveBank = bankId === 'new' ? null : bankId === '' ? chosenBank?.id ?? null : bankId
  const save = useAction(() => api.post('/api/neft', {
    partyId: who!.id, partyBankId: effectiveBank, ...(effectiveBank ? {} : manual), amount: toPaise(amount), fromAccountId: from || null, mode, date: d, remark,
  }), 'Transfer prepared')
  const acc = who ? accounts.data?.find((a) => a.partyId === who.id) : undefined
  const bal = acc ? Number(acc.balance) : undefined
  return (
    <Modal open wide onClose={onClose} title="New NEFT / RTGS transfer"
      footer={<Button disabled={!who || !from || toPaise(amount) <= 0 || (!effectiveBank && (!manual.accountNo || !manual.ifsc))} loading={save.isPending}
        onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Prepare transfer</Button>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Pay to *" className="col-span-2"><PartyPicker value={who} onChange={(p) => { setWho(p); setBankId('') }} autoFocus /></Field>
        {who && bal !== undefined && <p className="col-span-2 text-sm">Ledger balance: <b>{drcr(bal)}</b>{bal < 0 && <Button size="sm" variant="ghost" onClick={() => setAmount(String(-bal / 100))}>Pay full {rupees(-bal)}</Button>}</p>}
        {who && <Field label="Beneficiary bank account" className="col-span-2">
          <Select value={bankId === '' ? chosenBank?.id ?? 'new' : bankId} onChange={(e) => setBankId(e.target.value === 'new' ? 'new' : Number(e.target.value))}>
            {(banks.data ?? []).map((b) => <option key={b.id} value={b.id}>{b.bankName} · {b.accountNo} · {b.ifsc}{b.primary ? ' (primary)' : ''}</option>)}
            <option value="new">Another account (type it in)…</option>
          </Select></Field>}
        {who && !effectiveBank && <>
          <Field label="Beneficiary name"><Input value={manual.beneficiary} placeholder={who.name} onChange={(e) => setManual({ ...manual, beneficiary: e.target.value })} /></Field>
          <Field label="Bank"><Input value={manual.bankName} onChange={(e) => setManual({ ...manual, bankName: e.target.value })} /></Field>
          <Field label="Account no. *"><Input value={manual.accountNo} onChange={(e) => setManual({ ...manual, accountNo: e.target.value })} /></Field>
          <Field label="IFSC *"><Input value={manual.ifsc} onChange={(e) => setManual({ ...manual, ifsc: e.target.value.toUpperCase() })} /></Field>
        </>}
        <Field label="Amount (₹) *"><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Mode"><Select value={mode} onChange={(e) => setMode(e.target.value)}><option>NEFT</option><option>RTGS</option><option>IMPS</option></Select></Field>
        <Field label="Pay from (bank) *"><AccountPicker money value={from} onChange={setFrom} placeholder="Bank account…" /></Field>
        <Field label="Date"><Input type="date" value={d} onChange={(e) => setD(e.target.value)} /></Field>
        <Field label="Remark" className="col-span-2"><Input value={remark} onChange={(e) => setRemark(e.target.value)} /></Field>
      </div>
    </Modal>
  )
}

function SentModal({ t, onClose }: { t: NeftRow; onClose: () => void }) {
  const [utr, setUtr] = useState('')
  const [d, setD] = useState(today())
  const go = useAction(() => api.post(`/api/neft/${t.id}/sent`, { utr, date: d }), 'Payment posted')
  return (
    <Modal open onClose={onClose} title={`Mark #${t.transferNo} sent`}
      footer={<Button disabled={!utr} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Post payment</Button>}>
      <p className="mb-3 text-sm">{rupees(t.amount)} to {t.beneficiary} ({t.accountNo}). This posts Dr {t.partyName}, Cr {t.fromAccount}.</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="UTR *"><Input value={utr} onChange={(e) => setUtr(e.target.value)} autoFocus /></Field>
        <Field label="Date"><Input type="date" value={d} onChange={(e) => setD(e.target.value)} /></Field>
      </div>
    </Modal>
  )
}

function CloseModal({ t, onClose }: { t: NeftRow; onClose: () => void }) {
  const [status, setStatus] = useState('FAILED')
  const [remark, setRemark] = useState('')
  const go = useAction(() => api.post(`/api/neft/${t.id}/close`, { status, remark }), 'Transfer closed')
  return (
    <Modal open onClose={onClose} title={`Close transfer #${t.transferNo}`}
      footer={<Button variant="danger" loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Close</Button>}>
      <div className="grid gap-3">
        <Field label="Outcome"><Select value={status} onChange={(e) => setStatus(e.target.value)}><option value="FAILED">Bank rejected it</option><option value="CANCELLED">Cancelled before sending</option></Select></Field>
        <Field label="Remark"><Input value={remark} onChange={(e) => setRemark(e.target.value)} /></Field>
      </div>
    </Modal>
  )
}

/** Party bank accounts card (on the party page). */
export function PartyBanks({ partyId }: { partyId: number }) {
  const q = useGet<PartyBank[]>(`/api/parties/${partyId}/banks`)
  const [adding, setAdding] = useState(false)
  const [f, setF] = useState({ accountName: '', accountNo: '', bankName: '', branch: '', ifsc: '', upiId: '', primary: false })
  const add = useAction(() => api.post(`/api/parties/${partyId}/banks`, f), 'Bank account added')
  const remove = useAction((id: number) => api.del(`/api/parties/${partyId}/banks/${id}`), 'Bank account removed')
  return (
    <Card title="Bank accounts" actions={<Button size="sm" variant="secondary" onClick={() => setAdding(true)}>+ Add</Button>} pad={false}>
      {!q.data?.length ? <p className="p-3 text-sm text-stone-500">No bank account on file. Add one to pay by NEFT.</p> : (
        <div className="divide-y divide-stone-100">{q.data.map((b) => (
          <div key={b.id} className="flex items-center gap-2 px-3 py-2 text-sm">
            <span><b>{b.bankName ?? 'Bank'}</b> · {b.accountNo} · {b.ifsc}{b.upiId && ` · UPI ${b.upiId}`}<div className="text-xs text-stone-500">{b.accountName} {b.branch}</div></span>
            {b.primary && <Badge tone="PAID">primary</Badge>}
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => remove.mutate(b.id)}>Remove</Button>
          </div>))}</div>
      )}
      {adding && (
        <Modal open onClose={() => setAdding(false)} title="Add bank account"
          footer={<Button disabled={!f.accountNo || f.ifsc.length !== 11} loading={add.isPending} onClick={() => add.mutate(undefined, { onSuccess: () => setAdding(false) })}>Save</Button>}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Account holder"><Input value={f.accountName} onChange={(e) => setF({ ...f, accountName: e.target.value })} /></Field>
            <Field label="Account no. *"><Input value={f.accountNo} onChange={(e) => setF({ ...f, accountNo: e.target.value })} /></Field>
            <Field label="IFSC *" hint="11 characters, like SBIN0001234"><Input value={f.ifsc} onChange={(e) => setF({ ...f, ifsc: e.target.value.toUpperCase() })} /></Field>
            <Field label="Bank"><Input value={f.bankName} onChange={(e) => setF({ ...f, bankName: e.target.value })} /></Field>
            <Field label="Branch"><Input value={f.branch} onChange={(e) => setF({ ...f, branch: e.target.value })} /></Field>
            <Field label="UPI ID"><Input value={f.upiId} onChange={(e) => setF({ ...f, upiId: e.target.value })} /></Field>
            <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={f.primary} onChange={(e) => setF({ ...f, primary: e.target.checked })} />Make this the primary account</label>
          </div>
        </Modal>
      )}
    </Card>
  )
}
