import { useTranslation } from 'react-i18next'
import { switchStore } from '../lib/api'
import { useGet, useStore } from '../lib/hooks'

export interface StoreOption { id: number; name: string; shortName: string | null; city: string | null; active: boolean; partyCode: string | null; partyName: string | null }

/** The login's cold storages, for the switcher and the platform screens. */
export function useMyStores() {
  return useGet<StoreOption[]>('/api/me/stores')
}

/**
 * Top-left of the app: the cold storage being viewed. With more than one (a farmer or trader with
 * produce in several stores, a super admin, the platform admin) it becomes a drop-down.
 */
export function StoreSwitcher({ compact }: { compact?: boolean }) {
  const { t } = useTranslation()
  const store = useStore()
  const mine = useMyStores()
  const list = mine.data ?? []
  const current = store.data?.id
  const label = (s: StoreOption) => `${s.shortName || s.name}${s.city ? ` · ${s.city}` : ''}${s.active ? '' : ' (off)'}`
  if (list.length <= 1) {
    return (
      <div className="min-w-0">
        <div className={compact ? 'truncate text-sm font-semibold' : 'mt-0.5 truncate font-semibold'}>{store.data?.shortName || store.data?.name || t('app')}</div>
        {!compact && <div className="text-xs text-brand-200">{store.data?.season.label}</div>}
      </div>
    )
  }
  return (
    <label className="block min-w-0">
      <span className="sr-only">{t('store.choose')}</span>
      <select value={current ?? ''} onChange={(e) => switchStore(Number(e.target.value))}
        style={{ colorScheme: 'dark', color: '#fff' }}
        className={`focus-ring w-full max-w-full truncate rounded-md border border-white/30 bg-brand-800 px-2 font-semibold text-white ${compact ? 'h-8 text-sm' : 'mt-1 h-9 text-sm'}`}>
        {current === undefined && <option value="">{t('store.choose')}</option>}
        {list.map((s) => <option key={s.id} value={s.id}>{label(s)}</option>)}
      </select>
      {!compact && <span className="mt-1 block text-xs text-brand-200">{store.data?.season.label} · {t('store.count', { n: list.length })}</span>}
    </label>
  )
}
