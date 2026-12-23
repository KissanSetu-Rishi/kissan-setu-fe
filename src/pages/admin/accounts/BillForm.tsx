import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Trash2 } from 'lucide-react'
import { api } from '../../../lib/api'
import { useAction, useGet } from '../../../lib/hooks'
import { rupees, toPaise, today } from '../../../lib/format'
import { useMe } from '../../../lib/permissions'
import { BILL_ROLES } from '../../../lib/party-roles'
import { bp, SA, taxOn, type BillKind } from '../../../lib/store-accounts'
import type { Party, PartyRow, StoreSettings } from '../../../lib/types'
import { Button, Field, Input, Modal } from '../../../components/ui'
import { PartyPicker } from '../../../components/pickers'
import { PartyForm } from '../Parties'
import { HeadSelect } from './common'

interface Line { key: number; accountId: number | ''; description: string; hsn: string; amount: string; gst: string }
let nextKey = 1
const blank = (): Line => ({ key: nextKey++, accountId: '', description: '', hsn: '', amount: '', gst: '' })

/** New supplier bill or store invoice. Tax and totals here are a preview; the server works out what is posted. */
export function BillForm({ kind, party: initial, onClose, onSaved }: { kind: BillKind; party?: Party; onClose: () => void; onSaved: (id: number) => void }) {
  const bill = kind === 'BILL'
  const { t } = useTranslation()
  const { can } = useMe()
  const [who, setWho] = useState<Pick<PartyRow, 'id' | 'name' | 'code' | 'village'> | null>(initial ?? null)
  const [adding, setAdding] = useState(false)
  const [f, setF] = useState({ partyRef: '', date: today(), dueDate: '', gstCredit: true, tdsSection: '', tds: '', remark: '' })
  const [lines, setLines] = useState<Line[]>(() => [blank()])
  const party = useGet<Party>(who ? `/api/parties/${who.id}` : null)
  const settings = useGet<StoreSettings>('/api/store/settings')
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p })
  const setLine = (key: number, p: Partial<Line>) => setLines((x) => x.map((l) => (l.key === key ? { ...l, ...p } : l)))

  const gstin = !!party.data?.gstin?.trim()
  const credit = bill && gstin && f.gstCredit
  const taxable = lines.reduce((s, l) => s + toPaise(l.amount), 0)
  const gst = lines.reduce((s, l) => s + taxOn(toPaise(l.amount), bp(l.gst)), 0)
  const tds = taxOn(taxable, bp(f.tds))
  const state = party.data?.state?.trim()
  const igst = !!state && !!settings.data && state.toLowerCase() !== settings.data.storeState?.toLowerCase()
  const badDue = !!f.dueDate && f.dueDate < f.date
  const badRate = [f.tds, ...lines.map((l) => l.gst)].some((r) => bp(r) < 0 || bp(r) > 10_000)
  const ready = who && f.date && !badDue && !badRate && lines.every((l) => l.accountId && toPaise(l.amount) > 0)

  const save = useAction(() => api.post<{ id: number; docNo: number }>(`${SA}/${bill ? 'bills' : 'invoices'}`, {
    partyId: who!.id, partyRef: f.partyRef || null, date: f.date, dueDate: f.dueDate || null, ...(bill ? { gstCredit: credit } : {}),
    tdsSection: f.tdsSection || null, tdsBp: bp(f.tds), remark: f.remark || null,
    lines: lines.map((l) => ({ accountId: l.accountId, description: l.description || null, hsn: l.hsn || null, amount: toPaise(l.amount), gstBp: bp(l.gst) })),
  }), (r) => (bill ? `Bill #${r.docNo} entered` : `Invoice S${r.docNo} raised`))

  return (
    <>
      {/* Hidden, not unmounted, while a party is added, so nothing typed here is lost. */}
      <Modal open={!adding} wide onClose={onClose} title={bill ? 'New supplier bill' : 'New store invoice'}
        footer={<><Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button disabled={!ready} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: (r) => { onClose(); onSaved(r.id) } })}>{bill ? 'Enter bill' : 'Raise invoice'}</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={bill ? 'Supplier *' : 'Customer *'} className="sm:col-span-2"
            hint={<>Farmers and traders are not listed: their khata is settled through hisaab and chittis.
              {can('MASTERS') && !who && <button type="button" className="ml-1 text-brand-800 underline" onClick={() => setAdding(true)}>Add a new party</button>}</>}>
            <PartyPicker roles={BILL_ROLES} value={who} onChange={setWho} /></Field>
          <Field label={bill ? "Supplier's bill no." : 'Their order / reference no.'}><Input value={f.partyRef} onChange={(e) => set({ partyRef: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={bill ? 'Bill date' : 'Invoice date'}><Input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} /></Field>
            <Field label="Due on" hint="Empty = same day" error={badDue ? 'Before the bill date' : undefined}><Input type="date" min={f.date} value={f.dueDate} onChange={(e) => set({ dueDate: e.target.value })} /></Field>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {lines.map((l, i) => (
            <div key={l.key} className="grid grid-cols-6 gap-2 rounded-lg border border-stone-200 p-3 sm:grid-cols-12">
              <Field label={bill ? 'Expense or asset *' : 'Income head *'} className="col-span-6"><HeadSelect use={kind} value={l.accountId} onChange={(accountId) => setLine(l.key, { accountId })} /></Field>
              <Field label="Description" className="col-span-6"><Input value={l.description} onChange={(e) => setLine(l.key, { description: e.target.value })} /></Field>
              <Field label="HSN / SAC" className="col-span-3"><Input value={l.hsn} onChange={(e) => setLine(l.key, { hsn: e.target.value })} /></Field>
              <Field label="Amount before GST (₹) *" className="col-span-3"><Input inputMode="decimal" value={l.amount} onChange={(e) => setLine(l.key, { amount: e.target.value })} /></Field>
              <Field label="GST %" className="col-span-2"><Input inputMode="decimal" list="gst-rates" placeholder="0" value={l.gst} onChange={(e) => setLine(l.key, { gst: e.target.value })} /></Field>
              <div className="num col-span-3 self-end pb-2.5 text-right text-sm text-stone-600 sm:col-span-3">{rupees(toPaise(l.amount) + taxOn(toPaise(l.amount), bp(l.gst)), true)}</div>
              <Button type="button" variant="ghost" className="col-span-1 self-end px-0" aria-label={`Remove line ${i + 1}`} disabled={lines.length === 1} onClick={() => setLines((x) => x.filter((o) => o.key !== l.key))}><Trash2 className="size-4" /></Button>
            </div>
          ))}
          <datalist id="gst-rates">{[5, 12, 18, 28].map((r) => <option key={r} value={r} />)}</datalist>
          <Button type="button" size="sm" variant="secondary" onClick={() => setLines((x) => [...x, blank()])}><Plus className="size-4" /> Line</Button>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-3">
            {bill && <label className={`flex items-start gap-2 text-sm ${gstin ? '' : 'text-stone-400'}`}>
              <input type="checkbox" className="mt-0.5" checked={credit} disabled={!gstin} onChange={(e) => set({ gstCredit: e.target.checked })} />
              <span>Claim the GST as input credit<span className="block text-xs text-stone-500">{gstin ? 'Otherwise the GST is part of the cost.' : who && party.data ? 'Needs the supplier\'s GSTIN; add it on their party page.' : 'Needs the supplier\'s GSTIN.'}</span></span></label>}
            <div className="grid grid-cols-2 gap-3">
              <Field label={bill ? 'TDS to hold back %' : 'TDS they hold back %'} hint="On the value before GST"><Input inputMode="decimal" placeholder="0" value={f.tds} onChange={(e) => set({ tds: e.target.value })} /></Field>
              <Field label="TDS section"><Input placeholder="194C" value={f.tdsSection} onChange={(e) => set({ tdsSection: e.target.value })} /></Field>
            </div>
            <Field label="Remark"><Input value={f.remark} onChange={(e) => set({ remark: e.target.value })} /></Field>
          </div>
          <dl className="num h-fit space-y-1.5 rounded-lg bg-stone-50 p-3 text-sm">
            <Row label="Value before GST" value={taxable} />
            {igst ? <Row label={`IGST (${state})`} value={gst} /> : <><Row label="CGST" value={Math.floor(gst / 2)} /><Row label="SGST" value={gst - Math.floor(gst / 2)} /></>}
            <Row label="Total" value={taxable + gst} />
            {tds > 0 && <Row label="Less TDS" value={-tds} />}
            <div className="border-t border-stone-200 pt-1.5 font-semibold"><Row label={bill ? 'To pay the supplier' : 'To receive'} value={taxable + gst - tds} /></div>
          </dl>
        </div>
      </Modal>
      {adding && <PartyForm initial={{ role: bill ? 'SUPPLIER' : 'OTHER' }} onClose={() => setAdding(false)} onSaved={(p) => { if ((BILL_ROLES as string[]).includes(p.role)) setWho(p) }} />}
    </>
  )
}

function Row({ label, value }: { label: string; value: number }) {
  return <div className="flex justify-between gap-3"><dt className="text-stone-600">{label}</dt><dd>{rupees(value, true)}</dd></div>
}
