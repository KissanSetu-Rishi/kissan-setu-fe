import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, qs } from '../../lib/api'
import { useAction, useGet } from '../../lib/hooks'
import type { LoanRow, Party } from '../../lib/types'
import { rupees, today } from '../../lib/format'
import { Button, Card, ErrorBox, Field, Input, Loading, Modal, PageHeader, Stat, Tabs } from '../../components/ui'
import { PartyPicker } from '../../components/pickers'
import { LoanModal, LoansTable, RepayLoan } from './PartyDetail'
import type { PartyRow } from '../../lib/types'

export default function Loans() {
  const { t } = useTranslation()
  const [status, setStatus] = useState<'OPEN' | 'CLOSED' | ''>('OPEN')
  const [kind, setKind] = useState<'' | 'CASH' | 'PLEDGE' | 'BARDANA'>('')
  const list = useGet<LoanRow[]>(`/api/loans${qs({ status, kind })}`)
  const [closing, setClosing] = useState<LoanRow | null>(null)
  const [repaying, setRepaying] = useState<LoanRow | null>(null)
  const [farmer, setFarmer] = useState<PartyRow | null>(null)
  const [issuing, setIssuing] = useState(false)
  const party = useGet<Party>(farmer ? `/api/parties/${farmer.id}` : null)
  const open = list.data?.filter((l) => l.status === 'OPEN') ?? []
  return (
    <>
      <PageHeader title={t('nav.loans')} subtitle="Advances against stored lots. Simple interest per month; the lot cannot leave while the loan is open."
        actions={<Button onClick={() => setIssuing(true)}>+ Give peshgi</Button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Open loans" value={open.length} />
        <Stat label="Principal owed" value={rupees(open.reduce((s, l) => s + l.outstanding, 0))} hint={`of ${rupees(open.reduce((s, l) => s + l.principal, 0))} given`} />
        <Stat label="Interest accrued (unposted)" value={rupees(open.reduce((s, l) => s + l.accruedInterest, 0))} tone="warn" />
        <Stat label="Interest posted" value={rupees((list.data ?? []).reduce((s, l) => s + l.interestCharged, 0))} />
      </div>
      <div className="flex flex-wrap gap-3">
        <Tabs value={status} onChange={setStatus} items={[{ value: 'OPEN', label: t('status.OPEN') }, { value: 'CLOSED', label: t('status.CLOSED') }, { value: '', label: t('common.all') }]} />
        <Tabs value={kind} onChange={setKind} items={[{ value: '', label: 'All kinds' }, { value: 'CASH', label: 'Peshgi' }, { value: 'PLEDGE', label: 'Pledge' }, { value: 'BARDANA', label: 'Bardana' }]} />
      </div>
      <Card pad={false}>{list.isLoading ? <Loading /> : list.error ? <div className="p-4"><ErrorBox error={list.error} /></div> : <LoansTable rows={list.data!} onClose={setClosing} onRepay={setRepaying} />}</Card>
      {repaying && <RepayLoan loan={repaying} onClose={() => setRepaying(null)} />}
      {closing && <CloseLoan loan={closing} onClose={() => setClosing(null)} />}
      {issuing && !party.data && (
        <Modal open onClose={() => setIssuing(false)} title="Give peshgi: choose farmer">
          <PartyPicker role="FARMER" value={farmer} onChange={setFarmer} autoFocus />
        </Modal>
      )}
      {issuing && party.data && <LoanModal party={party.data} onClose={() => { setIssuing(false); setFarmer(null) }} />}
    </>
  )
}

function CloseLoan({ loan, onClose }: { loan: LoanRow; onClose: () => void }) {
  const [asOf, setAsOf] = useState(today())
  const [force, setForce] = useState(false)
  const go = useAction(() => api.post(`/api/loans/${loan.id}/close`, { asOf, force }), `Peshgi #${loan.loanNo} closed`)
  return (
    <Modal open onClose={onClose} title={`Close peshgi #${loan.loanNo} · ${loan.partyName}`}
      footer={<Button variant={force ? 'danger' : 'primary'} loading={go.isPending} onClick={() => go.mutate(undefined, { onSuccess: onClose })}>Post interest & close</Button>}>
      <div className="space-y-3 text-sm">
        <p>Interest up to the date is posted to the farmer. The loan closes only if the farmer's account is covered (sale proceeds or payments); otherwise record a payment first. To take back part of the principal, use Repay instead.</p>
        <p>Principal owed {rupees(loan.outstanding)}{loan.principalRepaid > 0 && ` (of ${rupees(loan.principal)} given)`} · accrued today {rupees(loan.accruedInterest)}</p>
        <Field label="Close as of"><Input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} /></Field>
        <label className="flex items-center gap-2 text-red-800"><input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} /> Force close even if not covered (lien released, balance stays)</label>
      </div>
    </Modal>
  )
}
