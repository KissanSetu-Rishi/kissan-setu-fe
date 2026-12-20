// Thin fetch client: attaches the access token, refreshes it once on 401, and surfaces
// the backend's ProblemDetail ({ code, detail }) as an ApiError.

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? ''
const STORAGE_KEY = 'ks.auth'

export type Role = 'ADMIN' | 'KISAN' | 'MERCHANT' | 'SUPER_ADMIN' | 'PLATFORM_ADMIN'

/** Staff of any level use the admin app; platform and super admins act inside a store as its owner. */
export const isStaffRole = (r: Role | string | undefined) => r === 'ADMIN' || r === 'SUPER_ADMIN' || r === 'PLATFORM_ADMIN'
export const isPlatformRole = (r: Role | string | undefined) => r === 'SUPER_ADMIN' || r === 'PLATFORM_ADMIN'

// The cold storage the app is looking at, sent on every call as X-Cold-Store. Unset = the server's default for the login.
const STORE_KEY = 'ks.store'
export function currentStoreId(): number | null {
  const v = localStorage.getItem(STORE_KEY)
  return v ? Number(v) : null
}
/** Switches cold storage. Reloads the app so no screen keeps another store's data. */
export function switchStore(id: number | null, to = '/') {
  if (id === null) localStorage.removeItem(STORE_KEY)
  else localStorage.setItem(STORE_KEY, String(id))
  window.location.assign(to)
}
function storeHeaders(h: Record<string, string>) {
  const id = currentStoreId()
  if (id) h['X-Cold-Store'] = String(id)
  return h
}

export interface SessionUser {
  id: number
  name: string
  phone: string
  role: Role
  coldStoreId: number
  partyId: number | null
  lang: 'hi' | 'en'
}

export interface Session {
  access: string
  refresh: string
  user: SessionUser
}

export class ApiError extends Error {
  status: number
  code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

type Listener = (s: Session | null) => void
const listeners = new Set<Listener>()

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export function saveSession(s: Session | null) {
  if (s) localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
  else {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(STORE_KEY)
  }
  listeners.forEach((l) => l(s))
}

export function onSessionChange(l: Listener) {
  listeners.add(l)
  return () => listeners.delete(l)
}

let refreshing: Promise<boolean> | null = null

async function refreshTokens(): Promise<boolean> {
  const s = loadSession()
  if (!s?.refresh) return false
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${BASE}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh: s.refresh }),
      })
      if (!res.ok) return false
      const data = (await res.json()) as Session
      saveSession({ access: data.access, refresh: data.refresh, user: data.user })
      return true
    } catch {
      return false
    } finally {
      setTimeout(() => (refreshing = null), 0)
    }
  })()
  return refreshing
}

async function request<T>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
  const s = loadSession()
  const headers: Record<string, string> = storeHeaders({ Accept: 'application/json' })
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (s?.access) headers.Authorization = `Bearer ${s.access}`
  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new ApiError(0, 'NETWORK', 'Network error: the server could not be reached')
  }
  if (res.status === 401 && retry && s?.refresh && !path.startsWith('/api/auth/')) {
    if (await refreshTokens()) return request<T>(method, path, body, false)
    saveSession(null)
  }
  if (!res.ok) {
    let code = 'HTTP_' + res.status
    let message = res.statusText || 'Request failed'
    try {
      const p = await res.json()
      code = p.code ?? p.title ?? code
      message = p.detail ?? p.message ?? message
    } catch {
      /* non-JSON error body */
    }
    // The chosen store is no longer open to this login (access removed, store switched off): fall back to the default.
    if (code === 'STORE_ACCESS' && currentStoreId() !== null) switchStore(null)
    throw new ApiError(res.status, code, message)
  }
  if (res.status === 204) return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body ?? {}),
  del: <T>(path: string) => request<T>('DELETE', path),
}

/** Builds a query string, skipping empty values. */
export function qs(params: Record<string, string | number | boolean | null | undefined>) {
  const p = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') p.set(k, String(v))
  })
  const s = p.toString()
  return s ? `?${s}` : ''
}

/** Downloads a file from the API with the session token (CSV exports, bank files). */
export async function download(path: string, filename: string) {
  const s = loadSession()
  const res = await fetch(`${BASE}${path}`, { headers: storeHeaders(s?.access ? { Authorization: `Bearer ${s.access}` } : {}) })
  if (res.status === 401 && (await refreshTokens())) return download(path, filename)
  if (!res.ok) throw new ApiError(res.status, 'HTTP_' + res.status, 'Download failed')
  const url = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
