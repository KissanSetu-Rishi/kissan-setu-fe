import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Smartphone } from 'lucide-react'
import { useAuth } from '../lib/auth-context'
import { Button, ErrorBox, Field, Input, Tabs } from '../components/ui'
import { LangToggle } from '../components/Shell'

// Demo accounts only exist in a seeded database: shown in dev, or when the build sets VITE_DEMO_LOGINS=true.
const SHOW_DEMO = import.meta.env.DEV || import.meta.env.VITE_DEMO_LOGINS === 'true'
const DEMO = [
  ['9000000001', 'Admin'],
  ['9000000002', 'Kisan · Ramesh'],
  ['9000000003', 'Vyapari · Suresh Traders'],
] as const

export default function Login() {
  const { t } = useTranslation()
  const { loginWithPassword, requestOtp, loginWithOtp } = useAuth()
  const nav = useNavigate()
  const [mode, setMode] = useState<'password' | 'otp'>('password')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [devCode, setDevCode] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (mode === 'password') return run(async () => { await loginWithPassword(phone, password); nav('/') })
    if (!otpSent) return run(async () => { const r = await requestOtp(phone); setOtpSent(true); setDevCode(r.devCode) })
    return run(async () => { await loginWithOtp(phone, otp); nav('/') })
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-gradient-to-b from-brand-900 to-brand-800 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <img src="/icon.svg" alt="" className="size-11 rounded-xl" />
            <div>
              <div className="text-lg font-semibold">{t('app')}</div>
              <div className="text-xs text-brand-200">Kisan · Vyapari · Store</div>
            </div>
          </div>
          <LangToggle className="text-brand-100" />
        </div>
        <form onSubmit={submit} className="space-y-4 rounded-2xl bg-white p-6 shadow-xl">
          <h1 className="text-lg font-semibold">{t('login.title')}</h1>
          <Tabs value={mode} onChange={(m) => { setMode(m); setError(null) }}
            items={[{ value: 'password', label: t('login.withPassword') }, { value: 'otp', label: t('login.withOtp') }]} />
          <Field label={t('login.phone')}>
            <Input inputMode="numeric" autoComplete="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98XXXXXXXX" autoFocus />
          </Field>
          {mode === 'password' && (
            <Field label={t('login.password')}>
              <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
          )}
          {mode === 'otp' && otpSent && (
            <Field label={t('login.otp')} hint={devCode ? `${t('login.devOtp')}: ${devCode}` : undefined}>
              <Input inputMode="numeric" autoComplete="one-time-code" required value={otp} onChange={(e) => setOtp(e.target.value)} maxLength={6} />
            </Field>
          )}
          {error !== null && <ErrorBox error={error} />}
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            {mode === 'password' ? t('login.submit') : otpSent ? t('login.verify') : <><Smartphone className="size-4" />{t('login.sendOtp')}</>}
          </Button>
        </form>
        {SHOW_DEMO && <div className="mt-5 rounded-xl bg-white/10 p-4 text-xs text-brand-100">
          <div className="mb-2 font-medium text-white">{t('login.demo')}</div>
          <div className="space-y-1">
            {DEMO.map(([p, label]) => (
              <button key={p} type="button" onClick={() => { setPhone(p); setPassword('demo12345'); setMode('password') }}
                className="focus-ring flex w-full justify-between rounded px-2 py-1 text-left hover:bg-white/10">
                <span>{label}</span><span className="num">{p}</span>
              </button>
            ))}
          </div>
        </div>}
      </div>
    </div>
  )
}
