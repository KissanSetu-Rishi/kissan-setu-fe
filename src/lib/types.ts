// Shapes returned by the API. Money is integer paise, weight integer grams, dates yyyy-MM-dd.

export interface Page<T> {
  content: T[]
  total: number
  page: number
  size: number
}

export type Flag = boolean | number

export interface LotRow {
  id: number
  lotNo: string
  parentLotId: number | null
  seasonId: number
  inwardDate: string
  status: 'STORED' | 'SOLD' | 'OUT'
  sellable: Flag
  askRate: number | null
  marka: string | null
  bagsIn: number
  weightInG: number
  remark: string | null
  ownerId: number | null
  ownerName: string | null
  ownerRole: string
  originalOwnerId: number | null
  farmerName: string | null
  farmerVillage: string | null
  commodity: string
  varietyId: number | null
  variety: string | null
  varietyHi: string | null
  grading: string | null
  locationId: number | null
  room: string | null
  floor: number | null
  rack: string | null
  balance: number
  weightBalanceG: number
  lien?: Flag
  rentBilledBags: number
  packing: number
  rateArea: 'MANDI' | 'FIELD'
  rentBasis: string | null
  rentRate: number | null
  goodsCondition: string | null
  vehicle: string | null
  transporter: string | null
  form38: string | null
  ewayBill: string | null
  loadedBy: string | null
  remarkHi: string | null
  loadingRate: number
  unloadingRate: number
  insuranceRate: number
  rowNo: number | null
}

export interface Movement {
  id: number
  type: string
  date: string
  bags: number
  weightG: number
  docType: string | null
  docId: number | null
  note: string | null
  fromParty: string | null
  toParty: string | null
}

export interface LotDetail extends LotRow {
  movements: Movement[]
  sales?: SaleRow[]
  gatePasses?: GatePassRow[]
  /** The lot's own loan list carries the amount given only, not what is still owed. */
  loans?: Pick<LoanRow, 'id' | 'loanNo' | 'startDate' | 'principal' | 'rateBpMonthly' | 'status'>[]
  rentBills?: RentBillRow[]
  unbilledBags?: number
  takpattis?: { id: number; takpattiNo: number; takpattiDate: string; position: string | null; bags: number; weightG: number }[]
  katai?: { id: number; kataiNo: number; kataiDate: string; bagsBefore: number; bagsAfter: number; charge: number; breakup: string | null }[]
}

export interface RentBillRow {
  id: number
  billNo: number
  billDate: string
  lotId?: number
  lotNo?: string
  partyId?: number
  partyName?: string
  village?: string | null
  kind: 'BILL' | 'REFUND'
  mode: 'UDHAR' | 'NAGAD' | 'RUN'
  basis: string
  bags: number
  weightG?: number
  days: number
  rate: number
  gross: number
  discount: number
  amount: number
  rentFactor: 'FULL' | 'HALF' | 'ZERO'
  gst?: number
  cgst?: number
  sgst?: number
  igst?: number
  remark?: string | null
  gpNo?: number | null
}

export interface SaleRow {
  id: number
  saudaNo: number
  saleDate: string
  lotId: number
  lotNo: string
  boughtLotId: number | null
  boughtLotNo: string | null
  sellerId: number
  sellerName: string
  sellerVillage: string | null
  buyerId: number
  buyerName: string
  buyerFirm: string | null
  bags: number
  weightG: number
  rate: number
  rateUnit: 'PACKET' | 'KG'
  amount: number
  amountReceived: number
  chittiTotal: number
  amountDue: number
  dueDays: number
  dueDate: string | null
  farmerDueDays: number
  dispatchedBags: number
  chittiBags: number
  balanceBags: number
  transferredFrom: number | null
  grading: string | null
  status: 'OPEN' | 'CLOSED' | 'CANCELLED'
  remark: string | null
  variety: string | null
  ageDays: number
  overdueDays: number
}

export interface GatePassRow {
  id: number
  gpNo: number
  gpDate: string
  lotId: number
  lotNo: string
  marka: string | null
  saleId: number | null
  saudaNo: number | null
  farmerId: number
  farmerName: string
  farmerVillage: string | null
  lifterId: number
  lifterName: string
  bags: number
  weightG: number
  transport: string | null
  vehicle: string | null
  biltiNo: string | null
  driverPhone: string | null
  lienOverridden: Flag
  variety: string | null
  room: string | null
  floor: number | null
  rack: string | null
  saleRate: number | null
  saleRateUnit: string | null
  billType: 'UDHAR' | 'NAGAD'
  deliveredTo: string | null
  unloadedBy: string | null
  remark: string | null
  rentBillNo: number | null
  rentAmount: number | null
  rentGross: number | null
  rentDiscount: number | null
  cgst: number | null
  sgst: number | null
  igst: number | null
  rentFactor: string | null
  rentRate: number | null
  rentBags: number | null
  rentDays: number | null
  unloadingSlipNo: number | null
  chittiId: number | null
  chittiNo: number | null
}

export interface ChittiRow {
  id: number
  chittiNo: number
  chittiDate: string
  saleId: number | null
  saudaNo: number | null
  gatePassId: number | null
  gpNo: number | null
  lotId: number
  lotNo: string
  marka: string | null
  variety: string | null
  sellerId: number
  sellerName: string
  sellerVillage: string | null
  buyerId: number
  buyerName: string
  biltiNo: string | null
  transport: string | null
  vehicle: string | null
  deliveredTo: string | null
  bags: number
  grossWeightG: number
  daghiG: number
  kantaG: number
  chhalaG: number
  finalWeightG: number
  rate: number
  rateUnit: 'PACKET' | 'KG'
  goodsAmount: number
  commission: number
  total: number
  dueDays: number
  dueDate: string
  amountReceived: number
  amountDue: number
  status: 'OPEN' | 'PAID' | 'CANCELLED'
  ageDays: number
  overdueDays: number
  receipts?: { receiptNo: number; payDate: string; mode: string; amount: number }[]
}

/** Backend: finance/VoucherType.java. */
export const VOUCHER_TYPES = ['RENT', 'LOAN', 'INTEREST', 'SALE', 'RECEIPT', 'PAYMENT', 'CHARGE', 'PURCHASE', 'INVOICE', 'JOURNAL', 'CONTRA', 'REVERSAL', 'CLOSING', 'LEGACY'] as const

export interface LoanRow {
  id: number
  loanNo: number
  partyId: number
  partyName: string
  village: string | null
  lotId: number | null
  lotNo: string | null
  startDate: string
  /** What was given at first; `outstanding` is what is still owed. */
  principal: number
  principalRepaid: number
  outstanding: number
  rateBpMonthly: number
  status: 'OPEN' | 'CLOSED'
  closedOn: string | null
  interestCharged: number
  interestThrough: string | null
  accruedInterest: number
  kind: 'CASH' | 'PLEDGE' | 'BARDANA'
  bankName: string | null
  bankReceiptNo: string | null
  pledgedBags: number | null
  pledgedWeightG: number | null
  bankRatePerKg: number | null
  remark: string | null
}

export interface PaymentRow {
  id: number
  receiptNo: number
  payDate: string
  partyId: number
  partyName: string
  partyRole: string
  direction: 'IN' | 'OUT'
  mode: string
  amount: number
  reference: string | null
  narration: string | null
  ledgerEntryId: number
  reversed: Flag
}

export interface PartyRow {
  id: number
  role: string
  code: string
  name: string
  nameHi: string | null
  fatherName: string | null
  village: string | null
  district: string | null
  phone: string | null
  firmName: string | null
  active: Flag
  balance: number
  bagsOwned: number
  hasLogin: Flag
}

export interface Party {
  id: number
  role: string
  nature: string | null
  relation: string | null
  state: string | null
  villageId: number | null
  groupId: number | null
  guarantorId: number | null
  aadhaarLast4: string | null
  farmingLand: string | null
  grade: string | null
  interestBpMonthly: number | null
  interestFrom: string | null
  loanPerBagLimit: number
  smsEnabled: boolean
  status: 'ACTIVE' | 'INACTIVE' | 'DEAD'
  openingBalance: number
  note: string | null
  code: string
  name: string
  nameHi: string | null
  fatherName: string | null
  village: string | null
  post: string | null
  district: string | null
  phone: string | null
  pan: string | null
  gstin: string | null
  firmName: string | null
  creditLimit: number
  active: boolean
}

export interface StatementLine {
  entryId: number
  voucherNo: number
  voucherType: string
  date: string
  narration: string
  sourceDocType: string | null
  sourceDocId: number | null
  debit: number
  credit: number
  lotNo: string | null
  reversesId: number | null
  reversed: Flag
  balance: number
}

export interface Statement {
  party?: { id: number; code: string; name: string; fatherName: string | null; village: string | null; district: string | null; phone: string | null; role: string; firmName: string | null }
  opening: number
  totalDebit: number
  totalCredit: number
  closing: number
  lines: StatementLine[]
}

export interface Hisaab {
  partyId: number
  partyName: string
  asOf: string
  ledgerBalance: number
  unbilledRent: number
  rentLines: { lotId: number; lotNo: string; bags: number; rate: number; basis: string; days: number; factor: string; amount: number }[]
  accruedInterest: number
  openLoanPrincipal: number
  loanLines: { loanId: number; loanNo: number; lotId: number | null; startDate: string; principal: number; outstanding: number; rateBpMonthly: number; interestFrom: string; days: number; interest: number; kind: string }[]
  net: number
  payableToParty: number
  receivableFromParty: number
  rentBillsPosted?: number
  loansClosed?: number
  loansStillOpen?: number
  payoutAmount?: number
}

export type RequestType = 'DEPOSIT' | 'WITHDRAW' | 'LOAN' | 'BUY' | 'DISPATCH' | 'TRANSPORT' | 'OTHER'

export interface RequestRow {
  id: number
  requestNo: number
  type: RequestType
  status: 'PENDING' | 'POSTED' | 'REJECTED' | 'CANCELLED'
  lotId: number | null
  lotNo: string | null
  payload: string | Record<string, unknown> | null
  note: string | null
  adminNote: string | null
  createdAt: string
  handledAt: string | null
  sellerAcceptedAt: string | null
  resultDocType: string | null
  resultDocId: number | null
  fromPartyId: number
  fromPartyName: string
  fromPartyRole: string
  fromVillage: string | null
  fromPhone: string | null
  variety: string | null
  lotBalance: number
  lotOwnerId: number | null
  lotOwnerName: string | null
  handledByName: string | null
}

export interface Commodity {
  id: number
  name: string
  nameHi: string | null
  rentBasis: 'QTY' | 'WEIGHT' | 'FLAT' | 'CBM'
  pkt1Label: string
  pkt2Label: string
  pkt3Label: string
  mandiRate1: number
  mandiRate2: number
  mandiRate3: number
  fieldRate1: number
  fieldRate2: number
  fieldRate3: number
  rateQtl: number
  rateFlat: number
  rateCbm: number
  avgWeightG: number
  graceDays: number
  zeroRentDays: number
  halfRentDays: number
  hsn: string | null
  gstRateBp: number
}

export interface Catalog {
  commodities: Commodity[]
  varieties: { id: number; commodityId: number; name: string; nameHi: string | null; active: boolean }[]
  gradings: { id: number; name: string; nameHi: string | null; rate: number }[]
  rooms: { id: number; name: string; floors: number; capacityBags: number }[]
  locations: { id: number; roomId: number; floor: number; rowNo: number; rack: string; capacityBags: number }[]
  chargeTypes: { id: number; code: string; name: string; nameHi: string | null; basis: string; defaultRate: number }[]
  villages: { id: number; name: string; nameHi: string | null; post: string | null; district: string | null; deliveryRate: number }[]
  groups: { id: number; name: string; interestBpMonthly: number | null }[]
  bardanaTypes: { id: number; name: string; rate: number; openingStock: number }[]
  labourRates: { id: number; job: string; rate: number; contractorId: number | null }[]
  partyRentRates: { id: number; partyId: number; commodityId: number; rate1: number; rate2: number; rate3: number; rateQtl: number }[]
}

export interface StoreInfo {
  id: number
  name: string
  shortName: string
  address: string
  city: string
  phone: string
  gstin: string
  licenseNo: string
  season: { id: number; year: number; label: string; startDate: string; endDate: string }
}

export interface StoreSettings {
  interestBpMonthly: number
  daysInYear: number
  saudaDueDays: number
  farmerDueDays: number
  ageingBuckets: number[]
  lienBlocksGatePass: boolean
  loadingOnGatePass: boolean
  amadChargesOnInward: boolean
  takpattiOnAmad: boolean
  smsEnabled: boolean
  language: string
  loanPerBagLimit: number
  commissionBp: number
  traderDrLimitBlocks: boolean
  storeState: string
}

export interface DayBookEntry {
  id: number
  voucherNo: number
  voucherType: string
  date: string
  narration: string
  sourceDocType: string | null
  sourceDocId: number | null
  reversesId: number | null
  reversed: Flag
  createdByName: string | null
  lines: { entryId: number; accountId: number; account: string; kind: string; debit: number; credit: number; lotNo: string | null }[]
}

export interface AccountRow {
  id: number
  code: string | null
  kind: string
  systemKey: string | null
  name: string
  partyId: number | null
  debit: number
  credit: number
  balance: number
}

export interface Ageing {
  asOf: string
  buckets: string[]
  totals: number[]
  byBuyer: { buyerId: number; buyerName: string; buckets: number[]; total: number }[]
  sales: { id: number; chittiNo: number; saudaNo: number | null; chittiDate: string; dueDate: string; buyerName: string; sellerName: string; bags: number; amount: number; amountReceived: number; due: number; lotNo: string; ageDays: number; bucket: string }[]
}

export interface NotificationRow {
  id: number
  channel: string
  message: string
  status: string
  readAt: string | null
  createdAt: string
}
