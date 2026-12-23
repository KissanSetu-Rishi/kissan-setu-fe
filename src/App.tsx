import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { useAuth } from './lib/auth-context'
import Login from './pages/Login'
import Shell from './components/Shell'
import { Loading } from './components/ui'
import { isPlatformRole, isStaffRole } from './lib/api'
import { useMyStores } from './components/StoreSwitcher'

// Each role's screens (and the chart library) load on demand, so a farmer's phone downloads only the kisan app.
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'))
const Requests = lazy(() => import('./pages/admin/Requests'))
const Inward = lazy(() => import('./pages/admin/Inward'))
const Lots = lazy(() => import('./pages/admin/Lots'))
const Parties = lazy(() => import('./pages/admin/Parties'))
const PartyDetail = lazy(() => import('./pages/admin/PartyDetail'))
const Sales = lazy(() => import('./pages/admin/Sales'))
const GatePasses = lazy(() => import('./pages/admin/GatePasses'))
const Loans = lazy(() => import('./pages/admin/Loans'))
const Payments = lazy(() => import('./pages/admin/Payments'))
const Ledger = lazy(() => import('./pages/admin/Ledger'))
const Rent = lazy(() => import('./pages/admin/Rent'))
const Reports = lazy(() => import('./pages/admin/Reports'))
const Masters = lazy(() => import('./pages/admin/Masters'))
const Settings = lazy(() => import('./pages/admin/Settings'))
const LotDetailPage = lazy(() => import('./pages/shared/LotDetailPage'))
const Alerts = lazy(() => import('./pages/shared/Alerts'))
const MyRequests = lazy(() => import('./pages/shared/MyRequests'))
const KisanHome = lazy(() => import('./pages/kisan/KisanHome'))
const KisanLots = lazy(() => import('./pages/kisan/KisanLots'))
const KisanMoney = lazy(() => import('./pages/kisan/KisanMoney'))
const MerchantHome = lazy(() => import('./pages/merchant/MerchantHome'))
const Catalogue = lazy(() => import('./pages/merchant/Catalogue'))
const Purchases = lazy(() => import('./pages/merchant/Purchases'))
const Dues = lazy(() => import('./pages/merchant/Dues'))
const AdminMoreMenu = lazy(() => import('./components/Shell').then((m) => ({ default: m.AdminMoreMenu })))
const AmadIndents = lazy(() => import('./pages/admin/AmadIndents'))
const Bookings = lazy(() => import('./pages/admin/Bookings'))
const UnloadingSlips = lazy(() => import('./pages/admin/UnloadingSlips'))
const Chittis = lazy(() => import('./pages/admin/Chittis'))
const ChittiReceipts = lazy(() => import('./pages/admin/Chittis').then((m) => ({ default: m.ChittiReceipts })))
const ChamberMap = lazy(() => import('./pages/admin/ChamberMap'))
const Takpattis = lazy(() => import('./pages/admin/Takpattis'))
const Katai = lazy(() => import('./pages/admin/StockOps').then((m) => ({ default: m.Katai })))
const Shifts = lazy(() => import('./pages/admin/StockOps').then((m) => ({ default: m.Shifts })))
const StockTransfers = lazy(() => import('./pages/admin/StockOps').then((m) => ({ default: m.StockTransfers })))
const SampleSlips = lazy(() => import('./pages/admin/StockOps').then((m) => ({ default: m.SampleSlips })))
const Bardana = lazy(() => import('./pages/admin/Bardana'))
const Takada = lazy(() => import('./pages/admin/Takada'))
const PrintTakpatti = lazy(() => import('./pages/print/Print').then((m) => ({ default: m.PrintTakpatti })))
const PrintUnloading = lazy(() => import('./pages/print/Print').then((m) => ({ default: m.PrintUnloading })))
const PrintChitti = lazy(() => import('./pages/print/Print').then((m) => ({ default: m.PrintChitti })))
const PrintParcha = lazy(() => import('./pages/print/Print').then((m) => ({ default: m.PrintParcha })))
const PrintGatePass = lazy(() => import('./pages/print/Print').then((m) => ({ default: m.PrintGatePass })))
const PrintSale = lazy(() => import('./pages/print/Print').then((m) => ({ default: m.PrintSale })))
const PrintStatement = lazy(() => import('./pages/print/Print').then((m) => ({ default: m.PrintStatement })))
const PrintKisanParcha = lazy(() => import('./pages/print/Print').then((m) => ({ default: m.PrintKisanParcha })))
const PrintVyapariParcha = lazy(() => import('./pages/print/Print').then((m) => ({ default: m.PrintVyapariParcha })))
const PrintAllLedgers = lazy(() => import('./pages/print/Print').then((m) => ({ default: m.PrintAllLedgers })))
const FinalBooks = lazy(() => import('./pages/admin/books/FinalBooks'))
const Vouchers = lazy(() => import('./pages/admin/books/Vouchers'))
const ChartOfAccounts = lazy(() => import('./pages/admin/books/ChartOfAccounts'))
const Neft = lazy(() => import('./pages/admin/books/Neft'))
const AutoVouchers = lazy(() => import('./pages/admin/books/AutoVouchers'))
const Verify = lazy(() => import('./pages/admin/books/Verify'))
const BankReco = lazy(() => import('./pages/admin/books/BankReco'))
const PeriodPage = lazy(() => import('./pages/admin/books/Period'))
const Position = lazy(() => import('./pages/admin/accounts/Position'))
const Bills = lazy(() => import('./pages/admin/accounts/Bills'))
const BillPage = lazy(() => import('./pages/admin/accounts/BillPage'))
const Taxes = lazy(() => import('./pages/admin/accounts/Taxes'))
const StoreLoans = lazy(() => import('./pages/admin/accounts/StoreLoans'))
const StoreLoanPage = lazy(() => import('./pages/admin/accounts/StoreLoans').then((m) => ({ default: m.StoreLoanPage })))
const Assets = lazy(() => import('./pages/admin/accounts/Assets'))
const Salaries = lazy(() => import('./pages/admin/accounts/Salaries'))
const Owner = lazy(() => import('./pages/admin/accounts/Owner'))
const PlatformOverview = lazy(() => import('./pages/platform/Overview'))
const PlatformStores = lazy(() => import('./pages/platform/Stores'))
const SuperAdmins = lazy(() => import('./pages/platform/SuperAdmins'))
const Account = lazy(() => import('./pages/shared/Account'))

/** Platform and super admins land on the consolidated view until they hold a cold storage. */
function StoreHome() {
  const { user } = useAuth()
  const mine = useMyStores()
  if (isPlatformRole(user?.role)) {
    if (mine.isLoading) return <Loading />
    if (!mine.data?.length) return <Navigate to="/platform" replace />
  }
  return <AdminDashboard />
}

/** One app, three shells: the role in the token decides which screens exist. */
export default function App() {
  const { user } = useAuth()
  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }
  return (
    <Suspense fallback={<Loading />}>
    <Routes>
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route path="/print/parcha/:id" element={<PrintParcha />} />
      <Route path="/print/gate-pass/:id" element={<PrintGatePass />} />
      <Route path="/print/sale/:id" element={<PrintSale />} />
      <Route path="/print/statement/:id" element={<PrintStatement />} />
      <Route path="/print/takpatti/:id" element={<PrintTakpatti />} />
      <Route path="/print/unloading/:id" element={<PrintUnloading />} />
      <Route path="/print/chitti/:id" element={<PrintChitti />} />
      <Route path="/print/kisan-parcha/:id" element={<PrintKisanParcha />} />
      <Route path="/print/vyapari-parcha/:id" element={<PrintVyapariParcha />} />
      <Route path="/print/ledgers" element={<PrintAllLedgers />} />
      <Route element={<Shell />}>
        <Route path="account" element={<Account />} />
        {isPlatformRole(user.role) && <>
          <Route path="platform" element={<PlatformOverview />} />
          <Route path="platform/stores" element={<PlatformStores />} />
          {user.role === 'PLATFORM_ADMIN' && <Route path="platform/super-admins" element={<SuperAdmins />} />}
        </>}
        {isStaffRole(user.role) && <>
          <Route index element={<StoreHome />} />
          <Route path="requests" element={<Requests />} />
          <Route path="inward" element={<Inward />} />
          <Route path="lots" element={<Lots />} />
          <Route path="lots/:id" element={<LotDetailPage />} />
          <Route path="parties" element={<Parties />} />
          <Route path="parties/:id" element={<PartyDetail />} />
          <Route path="sales" element={<Sales />} />
          <Route path="gate-passes" element={<GatePasses />} />
          <Route path="loans" element={<Loans />} />
          <Route path="payments" element={<Payments />} />
          <Route path="ledger" element={<Ledger />} />
          <Route path="rent" element={<Rent />} />
          <Route path="reports" element={<Reports />} />
          <Route path="masters" element={<Masters />} />
          <Route path="settings" element={<Settings />} />
          <Route path="more" element={<AdminMoreMenu />} />
          <Route path="indents" element={<AmadIndents />} />
          <Route path="bookings" element={<Bookings />} />
          <Route path="unloading" element={<UnloadingSlips />} />
          <Route path="chittis" element={<Chittis />} />
          <Route path="chitti-receipts" element={<ChittiReceipts />} />
          <Route path="map" element={<ChamberMap />} />
          <Route path="takpatti" element={<Takpattis />} />
          <Route path="katai" element={<Katai />} />
          <Route path="shifting" element={<Shifts />} />
          <Route path="transfers" element={<StockTransfers />} />
          <Route path="samples" element={<SampleSlips />} />
          <Route path="bardana" element={<Bardana />} />
          <Route path="takada" element={<Takada />} />
          <Route path="books" element={<FinalBooks />} />
          <Route path="vouchers" element={<Vouchers />} />
          <Route path="chart" element={<ChartOfAccounts />} />
          <Route path="neft" element={<Neft />} />
          <Route path="auto-vouchers" element={<AutoVouchers />} />
          <Route path="verify" element={<Verify />} />
          <Route path="bank-reco" element={<BankReco />} />
          <Route path="period" element={<PeriodPage />} />
          <Route path="accounts" element={<Position />} />
          <Route path="accounts/bills" element={<Bills key="bills" kind="BILL" />} />
          <Route path="accounts/bills/:id" element={<BillPage />} />
          <Route path="accounts/invoices" element={<Bills key="invoices" kind="INVOICE" />} />
          <Route path="accounts/invoices/:id" element={<BillPage />} />
          <Route path="accounts/taxes" element={<Taxes />} />
          <Route path="accounts/loans" element={<StoreLoans />} />
          <Route path="accounts/loans/:id" element={<StoreLoanPage />} />
          <Route path="accounts/assets" element={<Assets />} />
          <Route path="accounts/salaries" element={<Salaries />} />
          <Route path="accounts/owner" element={<Owner />} />
        </>}
        {user.role === 'KISAN' && <>
          <Route index element={<KisanHome />} />
          <Route path="lots" element={<KisanLots />} />
          <Route path="lots/:id" element={<LotDetailPage />} />
          <Route path="money" element={<KisanMoney />} />
          <Route path="requests" element={<MyRequests />} />
          <Route path="alerts" element={<Alerts />} />
        </>}
        {user.role === 'MERCHANT' && <>
          <Route index element={<MerchantHome />} />
          <Route path="catalogue" element={<Catalogue />} />
          <Route path="purchases" element={<Purchases />} />
          <Route path="lots/:id" element={<LotDetailPage />} />
          <Route path="dues" element={<Dues />} />
          <Route path="requests" element={<MyRequests />} />
          <Route path="alerts" element={<Alerts />} />
        </>}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
    </Suspense>
  )
}
