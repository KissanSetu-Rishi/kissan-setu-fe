import { useEffect, useState, type ReactNode } from 'react'
import { api, loadSession, onSessionChange, saveSession, type Session } from './api'
import { AuthCtx, type AuthState } from './auth-context'
import { setLang } from './i18n'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => loadSession())
  useEffect(() => {
    const off = onSessionChange(setSession)
    return () => {
      off()
    }
  }, [])

  const accept = (s: Session) => {
    saveSession({ access: s.access, refresh: s.refresh, user: s.user })
    // Farmers start in Hindi, merchants in English (table-heavy screens); after that the toggle wins.
    if (!localStorage.getItem('ks.lang')) setLang(s.user.role === 'KISAN' ? 'hi' : s.user.role === 'MERCHANT' ? 'en' : s.user.lang)
    return s.user
  }

  const value: AuthState = {
    user: session?.user ?? null,
    loginWithPassword: async (phone, password) => accept(await api.post<Session>('/api/auth/login', { phone, password })),
    requestOtp: (phone) => api.post('/api/auth/otp/request', { phone }),
    loginWithOtp: async (phone, code) => accept(await api.post<Session>('/api/auth/otp/verify', { phone, code })),
    logout: () => saveSession(null),
  }
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}
