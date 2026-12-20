import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, isPlatformRole } from '../../lib/api'
import { useAction } from '../../lib/hooks'
import { useAuth } from '../../lib/auth-context'
import { Button, Card, Field, Input, PageHeader } from '../../components/ui'

/** Change your own password; platform and super admins also keep their own name and phone. */
export default function Account() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [pw, setPw] = useState({ current: '', next: '', again: '' })
  const [profile, setProfile] = useState({ name: user?.name ?? '', phone: user?.phone ?? '' })
  const change = useAction(() => api.put('/api/me/password', { current: pw.current, next: pw.next }), t('account.changed'))
  const saveProfile = useAction(() => api.put('/api/me/profile', profile), t('account.saved'))
  return (
    <>
      <PageHeader title={t('account.title')} subtitle={`${user?.name} · ${user?.phone}`} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t('account.password')}>
          <div className="grid gap-3">
            <Field label={t('account.current')}><Input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
            <Field label={t('account.new')}><Input type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
            <Field label={t('account.again')} error={pw.again && pw.again !== pw.next ? t('account.mismatch') : undefined}>
              <Input type="password" autoComplete="new-password" value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} /></Field>
            <div><Button disabled={pw.next.length < 8 || pw.next !== pw.again} loading={change.isPending}
              onClick={() => change.mutate(undefined, { onSuccess: () => setPw({ current: '', next: '', again: '' }) })}>{t('account.change')}</Button></div>
          </div>
        </Card>
        {isPlatformRole(user?.role) && (
          <Card title="Name and phone">
            <div className="grid gap-3">
              <Field label="Name"><Input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></Field>
              <Field label="Phone (your login)" hint="Takes effect at your next sign-in."><Input inputMode="tel" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></Field>
              <div><Button loading={saveProfile.isPending} onClick={() => saveProfile.mutate(undefined)}>Save</Button></div>
            </div>
          </Card>
        )}
      </div>
    </>
  )
}
