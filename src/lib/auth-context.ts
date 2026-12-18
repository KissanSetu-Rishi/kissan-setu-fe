import { createContext, useContext } from 'react'
import type { SessionUser } from './api'

export interface AuthState {
  user: SessionUser | null
  loginWithPassword: (phone: string, password: string) => Promise<SessionUser>
  requestOtp: (phone: string) => Promise<{ sent: boolean; devCode?: string }>
  loginWithOtp: (phone: string, code: string) => Promise<SessionUser>
  logout: () => void
}

export const AuthCtx = createContext<AuthState | null>(null)

export function useAuth() {
  const c = useContext(AuthCtx)
  if (!c) throw new Error('useAuth outside AuthProvider')
  return c
}
