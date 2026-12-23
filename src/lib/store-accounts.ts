import { useGet } from './hooks'

/** The store's own accounts (backend: storeaccounts). Money is paise and rates are basis points. */
export const SA = '/api/store-accounts'

export type BillKind = 'BILL' | 'INVOICE'
export type BillState = 'OPEN' | 'PART_PAID' | 'OVERDUE' | 'PAID' | 'CANCELLED'

export interface BillRow {
  id: number; kind: BillKind; docNo: number; partyId: number; partyName: string; partyRole: string; partyRef?: string | null
  billDate: string; dueDate: string; taxable: number; cgst: number; sgst: number; igst: number; gstCredit: boolean | number
  tdsSection?: string | null; tds: number; total: number; net: number; status: 'POSTED' | 'CANCELLED'; remark?: string | null
  ledgerEntryId: number; paid: number; outstanding: number; state: BillState
}
export interface BillLine { id: number; accountId: number; account: string; description?: string | null; hsn?: string | null; amount: number; gstBp: number; gst: number }
export interface BillPayment { paymentId: number; receiptNo: number; date: string; amount: number; mode: string; reference?: string | null; reversed: boolean | number }
export interface BillDetail extends BillRow { lines: BillLine[]; payments: BillPayment[] }
export interface Advance { paymentId: number; receiptNo: number; date: string; direction: 'IN' | 'OUT'; mode: string; amount: number; narration?: string | null; partyId: number; partyName: string; free: number }

export interface Position {
  asOf: string; cash: number; bank: number; owedToStore: Record<string, number>; fixedAssets: number; otherAssets: number; totalOwned: number
  owedByStore: Record<string, number>; loansTaken: number; loanInterestDue: number; gstPayable: number; tdsPayable: number; otherLiabilities: number
  totalOwed: number; netWorth: number; capital: number; surplus: number; balanced: boolean; billsOverdue: number; invoicesOverdue: number
}
export interface PartyAgeing {
  asOf: string; buckets: string[]; rows: { partyId: number; partyName: string; phone?: string | null; buckets: number[]; total: number }[]
  totals: number[]; total: number; overdue: number
}
export interface LedgerCheck { allOk: boolean; checks: { key: string; label: string; ledger: number; records: number; byHand: number; difference: number; note?: string | null; ok: boolean }[] }

export interface TaxPayment { id: number; docNo: number; tax: 'GST' | 'TDS'; periodTo: string; paidOn: string; creditUsed: number; amount: number; challanNo?: string | null; status: 'POSTED' | 'CANCELLED' }
export interface Taxes {
  gst: { periodTo: string; payable: Record<string, number>; credit: Record<string, number>; creditUsed: number; toPay: number }
  tdsPayable: number; payments: TaxPayment[]
}

export interface StoreLoan {
  id: number; loanNo: number; lender: string; kind: 'TERM' | 'CASH_CREDIT' | 'UNSECURED'; reference?: string | null; accountId: number; startDate: string
  sanctioned: number; rateBpYearly: number; interestThrough: string; interestDue: number; status: 'OPEN' | 'CLOSED'; closedOn?: string | null
  remark?: string | null; principal: number; interestNotBooked: number; owed: number
}

export interface AssetRow {
  id: number; assetNo: number; name: string; accountId: number; account: string; source: 'PAID' | 'BILL' | 'OPENING' | 'BOOKED'; billId?: number | null
  inUseFrom: string; cost: number; method: 'WDV' | 'SLM'; rateBpYearly: number; salvage: number; depreciatedTo?: string | null
  status: 'IN_USE' | 'SOLD' | 'CANCELLED'; soldOn?: string | null; saleAmount?: number | null; remark?: string | null; writtenOff: number; bookValue: number
}

export interface SalaryRow { id: number; slipNo: number; partyId: number; partyName: string; month: string; date: string; gross: number; tds: number; net: number; remark?: string | null; cancelled: boolean | number }

// ------------------------------------------------------------------ chart of accounts
export interface ChartAccount { id: number; name: string; kind: string; systemKey?: string | null; active: boolean | number; balance: number }
export interface ChartGroup { id: number; name: string; nature: string; systemKey?: string | null; parentId?: number | null; accounts: ChartAccount[] }

export const useChart = (enabled = true) => useGet<ChartGroup[]>(enabled ? '/api/chart' : null)

/** A group and everything filed below it. */
export function groupTree(groups: ChartGroup[], ...keys: string[]): ChartGroup[] {
  const inside = new Set(groups.filter((g) => g.systemKey && keys.includes(g.systemKey)).map((g) => g.id))
  for (let grew = true; grew;) {
    grew = false
    for (const g of groups) if (g.parentId && inside.has(g.parentId) && !inside.has(g.id)) { inside.add(g.id); grew = true }
  }
  return groups.filter((g) => inside.has(g.id))
}

/** What a ledger is wanted for. Each use allows other groups and accounts; the server applies the same rules. */
export type HeadUse = 'BILL' | 'INVOICE' | 'ASSET' | 'LOAN'

export function headGroups(groups: ChartGroup[], use: HeadUse): ChartGroup[] {
  if (use === 'INVOICE') return groups.filter((g) => g.nature === 'INCOME')
  if (use === 'BILL') return groups.filter((g) => g.nature === 'EXPENSE' || (g.nature === 'ASSET' && !['CASH', 'BANK'].includes(g.systemKey ?? '')))
  return use === 'ASSET' ? groupTree(groups, 'FIXED_ASSETS') : groupTree(groups, 'SECURED_LOANS', 'UNSECURED_LOANS')
}

export function headAllowed(a: ChartAccount, nature: string, use: HeadUse) {
  if (!a.active) return false
  // Tax credit, accumulated depreciation and the like are posted by the documents themselves, never picked by hand.
  if (nature === 'ASSET' || nature === 'LIABILITY') return a.kind === 'OTHER' && !a.systemKey
  return use === 'BILL' || use === 'INVOICE'
}

// ------------------------------------------------------------------ small sums, the same way the server does them
export const bp = (percent: string) => Math.round((parseFloat(percent) || 0) * 100)
export const percent = (basisPoints: number) => `${(basisPoints / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}%`
/** Tax on an amount. Shown as a preview only; the posted figure is always the server's. */
export const taxOn = (paise: number, basisPoints: number) => Math.round((paise * basisPoints) / 10_000)

/** The last day of a month, `YYYY-MM` in and `YYYY-MM-DD` out. */
export function monthEnd(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`
}

/** The latest 31 March on or before a day. */
export function lastYearEnd(day: string): string {
  const y = Number(day.slice(0, 4))
  return day >= `${y}-03-31` ? `${y}-03-31` : `${y - 1}-03-31`
}

/** "FY 2025-26" for the year ending on this 31 March. */
export const fyLabel = (yearEnd: string) => `FY ${Number(yearEnd.slice(0, 4)) - 1}-${yearEnd.slice(2, 4)}`
