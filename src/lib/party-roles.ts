/** Party roles (backend: party/PartyRole.java) in the order lists show them, with the words the store uses. */
export const PARTY_ROLES = {
  FARMER: 'Kisan', MERCHANT: 'Vyapari', SUPPLIER: 'Supplier', EMPLOYEE: 'Employee', TRANSPORTER: 'Transport', LABOUR: 'Labour', OTHER: 'Other',
} as const

export type PartyRole = keyof typeof PARTY_ROLES

export const ROLE_LIST = Object.keys(PARTY_ROLES) as PartyRole[]

/** Whom the store can bill or be billed by. Farmers and traders are refused: their khata is settled through hisaab and chittis. */
export const BILL_ROLES: PartyRole[] = ['SUPPLIER', 'TRANSPORTER', 'LABOUR', 'EMPLOYEE', 'OTHER']
