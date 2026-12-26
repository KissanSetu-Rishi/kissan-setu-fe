import { useGet } from './hooks'
import { useAuth } from './auth-context'
import { isStaffRole } from './api'

/** Staff permissions (backend: security/Permission.java). Owners have all of them. */
export type Permission = 'STOCK' | 'SALES' | 'CASH' | 'ACCOUNTS' | 'REPORTS' | 'MASTERS' | 'VERIFY' | 'ADMIN'

export interface Me { id: number; name: string; role: string; owner?: boolean; permissions?: Permission[]; backDays?: number | null }

/** Which permission each admin screen needs to be useful (undefined = every staff login). */
export const SCREEN_PERMISSION: Record<string, Permission | Permission[] | undefined> = {
  '/requests': 'STOCK', '/indents': 'STOCK', '/inward': 'STOCK', '/unloading': 'STOCK', '/gate-passes': 'STOCK',
  '/chittis': 'SALES', '/chitti-receipts': 'SALES',
  '/takpatti': 'STOCK', '/katai': 'STOCK', '/shifting': 'STOCK', '/transfers': 'STOCK', '/samples': 'STOCK',
  '/sales': 'SALES', '/loans': 'CASH', '/bardana': 'STOCK', '/bookings': 'STOCK', '/payments': 'CASH', '/rent': 'CASH', '/takada': 'SALES',
  '/vouchers': 'ACCOUNTS', '/neft': 'CASH', '/ledger': 'ACCOUNTS', '/books': 'ACCOUNTS', '/reports': 'REPORTS',
  '/auto-vouchers': 'ACCOUNTS', '/verify': 'VERIFY', '/bank-reco': 'ACCOUNTS', '/period': 'ACCOUNTS',
  '/accounts': 'ACCOUNTS', '/accounts/bills': 'ACCOUNTS', '/accounts/invoices': 'ACCOUNTS', '/accounts/taxes': 'ACCOUNTS', '/accounts/loans': 'ACCOUNTS',
  '/accounts/assets': 'ACCOUNTS', '/accounts/salaries': 'ACCOUNTS', '/accounts/owner': 'ACCOUNTS',
  '/chart': 'ACCOUNTS', '/masters': 'MASTERS', '/settings': ['MASTERS', 'ADMIN'],
}

/** The signed-in staff member's live permissions (re-read from the server, so changes apply without signing out). */
export function useMe() {
  const { user } = useAuth()
  const q = useGet<Me>(isStaffRole(user?.role) ? '/api/me' : null, { refetchInterval: 300_000 })
  const perms = new Set<Permission>(q.data?.permissions ?? [])
  // Until the answer arrives, show everything; the server refuses what the login may not do anyway.
  const can = (p: Permission | Permission[] | undefined) => !p || !q.data || (Array.isArray(p) ? p.some((x) => perms.has(x)) : perms.has(p))
  return { me: q.data, can, canScreen: (path: string) => can(SCREEN_PERMISSION[path]) }
}
