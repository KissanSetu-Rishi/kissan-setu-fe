import clsx from 'clsx'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { Suspense } from 'react'
import { Loading } from './ui'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeftRight, Banknote, BarChart3, Bell, BookOpen, Boxes, CalendarCheck, ClipboardList, Cog, FileText, FlaskConical, HandCoins, Home, Inbox,
  Lock, CheckCheck, Landmark, ListTree, LogOut, NotebookPen, Scale, Send, Zap, Map, MoveRight, PackagePlus, PhoneCall, Receipt, Scissors, ScrollText, ShoppingBag, Store, Tag, Truck, Users, Wallet, Warehouse, Building2, LayoutDashboard, Network, UserCog, CircleUser,
  Gauge, ReceiptText, FileOutput, Percent, PiggyBank, Factory, IdCard, CircleDollarSign,
} from 'lucide-react'
import type { ComponentType } from 'react'
import { useAuth } from '../lib/auth-context'
import { setLang } from '../lib/i18n'
import { useGet } from '../lib/hooks'
import { useMe } from '../lib/permissions'
import { isPlatformRole, isStaffRole } from '../lib/api'
import { StoreSwitcher, useMyStores } from './StoreSwitcher'
import type { NotificationRow, RequestRow } from '../lib/types'

interface NavItem { to: string; label: string; icon: ComponentType<{ className?: string }>; badge?: number; group?: string }

export function LangToggle({ className }: { className?: string }) {
  const { i18n } = useTranslation()
  const next = i18n.language === 'hi' ? 'en' : 'hi'
  return (
    <button onClick={() => setLang(next)} className={clsx('focus-ring rounded-md border border-current/20 px-2 py-1 text-xs font-medium', className)}
      aria-label="Change language">{next === 'hi' ? 'हिंदी' : 'English'}</button>
  )
}

export default function Shell() {
  const { user, logout } = useAuth()
  const { t } = useTranslation()
  const nav = useNavigate()
  const isAdmin = isStaffRole(user?.role)
  const platform = isPlatformRole(user?.role)
  const myStores = useMyStores()
  const hasStore = !platform || (myStores.data?.length ?? 0) > 0
  const { canScreen, can } = useMe()
  const pending = useGet<RequestRow[]>(isAdmin ? '/api/requests?status=PENDING' : null, { refetchInterval: 60_000 })
  // Only the count is wanted: a date range with no vouchers keeps the response small.
  const unverified = useGet<{ unverified: number }>(isAdmin && can('VERIFY') ? '/api/verify?status=VERIFIED&from=2999-01-01' : null, { refetchInterval: 120_000 })
  const alerts = useGet<NotificationRow[]>(!isAdmin ? '/api/notifications' : null, { refetchInterval: 120_000 })
  const unread = alerts.data?.filter((a) => !a.readAt).length ?? 0

  const admin: NavItem[] = [
    { to: '/', label: t('nav.home'), icon: Home, group: t('nav.daily') },
    { to: '/requests', label: t('nav.requests'), icon: Inbox, badge: pending.data?.length },
    { to: '/indents', label: t('nav.indents'), icon: ClipboardList },
    { to: '/inward', label: t('nav.inward'), icon: PackagePlus },
    { to: '/unloading', label: t('nav.unloading'), icon: FileText },
    { to: '/gate-passes', label: t('nav.gatePasses'), icon: Truck },
    { to: '/chittis', label: t('nav.chittis'), icon: ScrollText },
    { to: '/chitti-receipts', label: t('nav.receipts'), icon: Banknote },
    { to: '/lots', label: t('nav.lots'), icon: Boxes, group: t('nav.stock') },
    { to: '/map', label: t('nav.map'), icon: Map },
    { to: '/takpatti', label: t('nav.takpatti'), icon: Tag },
    { to: '/katai', label: t('nav.katai'), icon: Scissors },
    { to: '/shifting', label: t('nav.shifting'), icon: MoveRight },
    { to: '/transfers', label: t('nav.transfers'), icon: ArrowLeftRight },
    { to: '/samples', label: t('nav.samples'), icon: FlaskConical },
    { to: '/parties', label: t('nav.parties'), icon: Users, group: t('nav.moneyGroup') },
    { to: '/sales', label: t('nav.sales'), icon: HandCoins },
    { to: '/loans', label: t('nav.loans'), icon: Landmark },
    { to: '/bardana', label: t('nav.bardana'), icon: ShoppingBag },
    { to: '/bookings', label: t('nav.bookings'), icon: CalendarCheck },
    { to: '/payments', label: t('nav.payments'), icon: Wallet },
    { to: '/rent', label: t('nav.rent'), icon: Receipt },
    { to: '/takada', label: t('nav.takada'), icon: PhoneCall },
    { to: '/vouchers', label: t('nav.vouchers'), icon: NotebookPen, group: t('nav.booksGroup') },
    { to: '/neft', label: t('nav.neft'), icon: Send },
    { to: '/ledger', label: t('nav.ledger'), icon: BookOpen },
    { to: '/books', label: t('nav.books'), icon: Scale },
    { to: '/reports', label: t('nav.reports'), icon: BarChart3 },
    { to: '/auto-vouchers', label: t('nav.autoVouchers'), icon: Zap },
    { to: '/verify', label: t('nav.verify'), icon: CheckCheck, badge: unverified.data?.unverified },
    { to: '/bank-reco', label: t('nav.bankReco'), icon: Building2 },
    { to: '/period', label: t('nav.period'), icon: Lock },
    { to: '/accounts', label: t('nav.position'), icon: Gauge, group: t('nav.accountsGroup') },
    { to: '/accounts/bills', label: t('nav.storeBills'), icon: ReceiptText },
    { to: '/accounts/invoices', label: t('nav.storeInvoices'), icon: FileOutput },
    { to: '/accounts/taxes', label: t('nav.taxes'), icon: Percent },
    { to: '/accounts/loans', label: t('nav.storeLoans'), icon: PiggyBank },
    { to: '/accounts/assets', label: t('nav.assets'), icon: Factory },
    { to: '/accounts/salaries', label: t('nav.salaries'), icon: IdCard },
    { to: '/accounts/owner', label: t('nav.owner'), icon: CircleDollarSign },
    { to: '/chart', label: t('nav.chart'), icon: ListTree, group: t('nav.setup') },
    { to: '/masters', label: t('nav.masters'), icon: Warehouse },
    { to: '/settings', label: t('nav.settings'), icon: Cog },
  ]
  const kisan: NavItem[] = [
    { to: '/', label: t('nav.home'), icon: Home },
    { to: '/lots', label: t('nav.lots'), icon: Boxes },
    { to: '/money', label: t('nav.money'), icon: Wallet },
    { to: '/requests', label: t('nav.requests'), icon: ClipboardList },
    { to: '/alerts', label: t('nav.notifications'), icon: Bell, badge: unread },
  ]
  const merchant: NavItem[] = [
    { to: '/', label: t('nav.home'), icon: Home },
    { to: '/catalogue', label: t('nav.catalogue'), icon: Store },
    { to: '/purchases', label: t('nav.purchases'), icon: ShoppingBag },
    { to: '/dues', label: t('nav.dues'), icon: FileText },
    { to: '/requests', label: t('nav.requests'), icon: ClipboardList },
    { to: '/alerts', label: t('nav.notifications'), icon: Bell, badge: unread },
  ]
  const platformItems: NavItem[] = platform ? [
    { to: '/platform', label: t('nav.overview'), icon: LayoutDashboard, group: t('nav.platform') },
    { to: '/platform/stores', label: t('nav.stores'), icon: Network },
    ...(user?.role === 'PLATFORM_ADMIN' ? [{ to: '/platform/super-admins', label: t('nav.superAdmins'), icon: UserCog }] : []),
  ] : []
  // Each item keeps the heading of its section, so a section still gets its heading when its first screen is hidden.
  let section: string | undefined
  const allowed = [...platformItems, ...(hasStore ? admin : [])].map((i) => { section = i.group ?? section; return { ...i, group: section } }).filter((i) => canScreen(i.to))
    .map((i, k, arr) => ({ ...i, group: k === 0 || arr[k - 1].group !== i.group ? i.group : undefined }))
  const items = isAdmin ? allowed : user?.role === 'KISAN' ? kisan : merchant

  const signOut = () => {
    logout()
    nav('/login')
  }

  return (
    <div className="flex min-h-full">
      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-brand-900 text-brand-50 lg:flex">
        <div className="px-5 py-5">
          <div className="text-xs font-medium uppercase tracking-wider text-brand-200">KissanSetu</div>
          {hasStore ? <StoreSwitcher /> : <div className="mt-0.5 font-semibold">{t('nav.platform')}</div>}
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
          {items.map((i) => (<div key={i.to}>
            {i.group && <div className="mt-3 px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-brand-300">{i.group}</div>}
            <NavLink to={i.to} end={i.to === '/' || i.to === '/accounts'}
              className={({ isActive }) => clsx('focus-ring flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm',
                isActive ? 'bg-white/15 font-medium text-white' : 'text-brand-100 hover:bg-white/10')}>
              <i.icon className="size-4" />
              <span className="flex-1">{i.label}</span>
              {!!i.badge && <span className="rounded-full bg-amber-400 px-1.5 text-xs font-semibold text-stone-900">{i.badge}</span>}
            </NavLink>
          </div>))}
        </nav>
        <div className="border-t border-white/10 px-4 py-3 text-sm">
          <NavLink to="/account" className="focus-ring flex items-center gap-1.5 truncate rounded font-medium hover:underline"><CircleUser className="size-4" />{user?.name}</NavLink>
          <div className="mt-2 flex items-center justify-between">
            <LangToggle className="text-brand-100" />
            <button onClick={signOut} className="focus-ring flex items-center gap-1 rounded px-2 py-1 text-xs text-brand-100 hover:bg-white/10">
              <LogOut className="size-3.5" /> {t('nav.logout')}
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between bg-brand-900 px-4 py-3 text-white lg:hidden">
          <div className="min-w-0 flex-1 pr-2">
            {hasStore ? <StoreSwitcher compact /> : <div className="text-sm font-semibold">{t('nav.platform')}</div>}
            <NavLink to="/account" className="block truncate text-xs text-brand-200">{user?.name}</NavLink>
          </div>
          <div className="flex items-center gap-2">
            <LangToggle className="text-brand-100" />
            <button onClick={signOut} aria-label={t('nav.logout')} className="focus-ring rounded p-1.5 hover:bg-white/10"><LogOut className="size-4" /></button>
          </div>
        </header>

        <main className={clsx('mx-auto w-full flex-1 px-4 py-5 lg:px-8 lg:py-7', isAdmin ? 'max-w-7xl' : 'max-w-3xl', 'pb-24 lg:pb-8')}>
          <Suspense fallback={<Loading />}><Outlet /></Suspense>
        </main>

        {/* Mobile bottom nav (admin gets the first five plus the rest under the sidebar on desktop) */}
        <nav className="no-print fixed inset-x-0 bottom-0 z-30 flex border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
          {(isAdmin ? allowed.filter((i) => ['/', '/requests', '/inward', '/indents'].includes(i.to)) : items).map((i) => (
            <NavLink key={i.to} to={i.to} end={i.to === '/'}
              className={({ isActive }) => clsx('relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px]',
                isActive ? 'text-brand-800' : 'text-stone-500')}>
              <i.icon className="size-5" />
              <span className="truncate">{i.label}</span>
              {!!i.badge && <span className="absolute right-[22%] top-1 rounded-full bg-amber-500 px-1 text-[10px] font-semibold text-white">{i.badge}</span>}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink to="/more" className={({ isActive }) => clsx('flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px]', isActive ? 'text-brand-800' : 'text-stone-500')}>
              <Cog className="size-5" />
              <span>{t('nav.more')}</span>
            </NavLink>
          )}
        </nav>
      </div>
    </div>
  )
}

/** Mobile "More" menu for admins: every section not in the bottom bar. */
export function AdminMoreMenu() {
  const { t } = useTranslation()
  const { canScreen } = useMe()
  const { user } = useAuth()
  const links: [string, string][] = [
    ...(isPlatformRole(user?.role) ? [['/platform', t('nav.overview')], ['/platform/stores', t('nav.stores')]] as [string, string][] : []),
    ...(user?.role === 'PLATFORM_ADMIN' ? [['/platform/super-admins', t('nav.superAdmins')]] as [string, string][] : []),
    ['/account', t('nav.account')],
    ['/gate-passes', t('nav.gatePasses')], ['/chittis', t('nav.chittis')], ['/chitti-receipts', t('nav.receipts')], ['/unloading', t('nav.unloading')],
    ['/lots', t('nav.lots')], ['/map', t('nav.map')], ['/takpatti', t('nav.takpatti')], ['/katai', t('nav.katai')], ['/shifting', t('nav.shifting')],
    ['/transfers', t('nav.transfers')], ['/samples', t('nav.samples')], ['/parties', t('nav.parties')], ['/sales', t('nav.sales')],
    ['/loans', t('nav.loans')], ['/bardana', t('nav.bardana')], ['/bookings', t('nav.bookings')], ['/payments', t('nav.payments')],
    ['/rent', t('nav.rent')], ['/takada', t('nav.takada')], ['/vouchers', t('nav.vouchers')], ['/neft', t('nav.neft')], ['/ledger', t('nav.ledger')], ['/books', t('nav.books')], ['/reports', t('nav.reports')], ['/auto-vouchers', t('nav.autoVouchers')],
    ['/verify', t('nav.verify')], ['/bank-reco', t('nav.bankReco')], ['/period', t('nav.period')],
    ['/accounts', t('nav.position')], ['/accounts/bills', t('nav.storeBills')], ['/accounts/invoices', t('nav.storeInvoices')], ['/accounts/taxes', t('nav.taxes')], ['/accounts/loans', t('nav.storeLoans')],
    ['/accounts/assets', t('nav.assets')], ['/accounts/salaries', t('nav.salaries')], ['/accounts/owner', t('nav.owner')], ['/chart', t('nav.chart')],
    ['/masters', t('nav.masters')], ['/settings', t('nav.settings')],
  ]
  return (
    <div className="grid grid-cols-2 gap-3">
      {links.filter(([to]) => canScreen(to)).map(([to, label]) => (
        <NavLink key={to} to={to} className="rounded-xl border border-stone-200 bg-white p-4 text-sm font-medium shadow-sm hover:border-brand-600">{label}</NavLink>
      ))}
    </div>
  )
}
