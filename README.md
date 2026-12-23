# KissanSetu ColdStore: Web app (PWA)

One installable web app with three shells. The role in the login token decides which one opens. Every call carries the chosen cold storage (`X-Cold-Store`); the drop-down at the top left (sidebar on desktop, header on phones) appears whenever a login can open more than one store.

- **Platform (L1) and super admins** use the admin shell with a Platform section on top: consolidated overview across their cold storages, cold storages (L1 creates and edits them; both enrol each store's admin), super admins (L1). "Open" on any store switches the whole app to it.

- **Admin (store and munshi).** A desktop sidebar grouped like ColdXP's menus:
  - **Daily:** home with the ColdXP tabs (pending sauda, overdue, top vyapari and kisan Dr/Cr, takada), requests, kachhi amad, amad, unloading slips, nikasi, chitti bilti, receipt against chitti
  - **Stock:** lots, chamber map, takpatti, katai, shifting and reloading, stock transfer, sample slips
  - **Money:** parties, sauda (with transfer), peshgi and pledge, bardana, advance booking, payments, rent and kiraya wapsi, takada, ledger
  - **Books:** vouchers (contra, payment, receipt, journal), NEFT / RTGS with the bank upload file, ledger, final books (trial balance, income & expenditure, balance sheet, cash flow, daily summary, monthly balances), reports, automatic vouchers (Dala, interest), verify vouchers, bank reconciliation, lock & year closing
  - **Store accounts** (needs ACCOUNTS): the store's own money, kept apart from farmers and traders: store position (owns and owes, ageing of bills and invoices, ledger check), supplier bills, store invoices, GST and TDS, loans taken, fixed assets and depreciation, salaries, owner's money and write-offs
  - **Reports:** 17 registers, 7 comparison reports, stock summaries (item, variety, grading, chamber, village, party, chamber-wise nikasi, monthly stock for the bank, village index), due lists (kisan, aarti, interest chart), party balances as of a date with a print-every-ledger button, GSTR-1 (B2B, B2CS, HSN, credit notes). Every list downloads as CSV for Excel.
  - **Setup:** chart of accounts (groups, ledgers, bank accounts, opening balances), masters (item and rent rules, kism, grading, chambers and racks, charge heads, villages, groups, bardana types, labour rates, party rent rates), settings (store rules, logins with per-user permissions and back-dating limit, audit log)
  - Staff see only the screens their permissions allow (`src/lib/permissions.ts`); the server enforces the same rules.
- **Kisan (farmer).** Hindi first, big icons, few numbers on each screen:
  - "Chamber 2 में आपके 285 बोरे हैं"
  - hisaab: what the store owes them, or what they owe the store
  - their lots
  - requests: deposit, withdraw, peshgi or transport
  - offers on their lots, which they can accept
  - statement and alerts
- **Merchant (vyapari).**
  - amount payable and overdue
  - lots ready to lift, with a one-tap dispatch request
  - the catalogue of lots on offer, where they can make a buy offer
  - purchases, dues ageing (30/45/60/75/90 days) and statement

**Stack:** React 19, TypeScript, Vite 8, Tailwind CSS 4, TanStack Query 5, React Router 8, i18next (Hindi and English), Recharts, lucide icons, and vite-plugin-pwa.

## Run it

The backend (`../kissansetu_BE`) must be running on :8080.

```bash
npm install
npm run dev        # http://localhost:5173  (/api is proxied to :8080)
npm run build      # type-check + production build in dist/
npm run lint
```

To log in, tap one of the demo accounts on the login screen. All of them use the password `demo12345`. The shortcuts appear in `npm run dev` only; set `VITE_DEMO_LOGINS=true` to show them in a production build against a demo-seeded backend.

| Phone | Shell |
|---|---|
| 9000000001 | Admin |
| 9000000002 | Kisan |
| 9000000003 | Merchant |

OTP login works too: in dev mode the code is shown under the field.

## Production

```bash
docker build -t kissansetu-frontend .
docker run -p 80:80 -e API_UPSTREAM=http://<backend-host>:8080 kissansetu-frontend
```

nginx serves the PWA, proxies `/api` to the backend, and falls back to `index.html` for client routes. It also never caches `sw.js`, so updates reach phones.

To serve the API from another origin instead, build with `VITE_API_URL=https://api.example.com` and add that origin to the backend's `CORS_ORIGINS`.

## Structure

```
src/
  lib/          api client (token refresh, ProblemDetail errors), auth context, i18n (hi/en), formatting (₹ en-IN, kg/qtl, dates), types, query hooks
  components/   UI kit (Button, Card, Table, Modal, Field, Toast…), app shell with role navigation, party/lot/location pickers
  pages/admin/  Dashboard, Requests, AmadIndents, Inward, Bookings, UnloadingSlips, GatePasses, Chittis (+ receipts), Lots, ChamberMap, Takpattis,
                StockOps (katai, shifting, transfer, samples), Parties, PartyDetail, Sales, Loans, Bardana, Payments, Rent, Takada, Ledger,
                Reports (+ ReportSections), Masters, Settings
  pages/admin/books/  FinalBooks, Vouchers, ChartOfAccounts, Neft (+ party bank accounts card), AutoVouchers
  pages/admin/accounts/  Position, Bills (supplier bills and store invoices) with BillForm and BillPage, Taxes, StoreLoans, Assets, Salaries, Owner;
                types, ledger rules and small sums are in lib/store-accounts.ts
  components/DataGrid.tsx  any report rows as a table: columns from the data, ₹ / kg / dates formatted by column name, totals, CSV download
  components/Register.tsx  the shared ColdXP-style register (status tabs, search, list, create form)
  pages/kisan/  KisanHome, KisanLots, KisanMoney
  pages/merchant/ MerchantHome, Catalogue, Purchases, Dues
  pages/shared/ LotDetailPage, StatementView, HisaabCard, MyRequests (+ NewRequest form), Alerts
  pages/print/  Parcha, Takpatti, Unloading slip, Gate pass with rent bill / cash memo, Chitti bilti, Sauda note, Statement, Kisan parcha (final hisaab), Vyapari parcha (unpaid chittis), all-party ledgers, each on A4 or 80 mm thermal
```

## Notes

- **Peshgi.** `principal` is what was given and `outstanding` is what is owed. Only Repay or closing the loan brings it down (a closed loan owes 0); an ordinary receipt does not say which loan it is for.
- **Undo.** Nothing is edited or deleted. Each store-accounts document has its own cancel or undo; only payments and vouchers are reversed from the ledger.
- **Units.** Money comes from the API in paise and is shown as ₹ in Indian grouping. Weight comes in grams and is shown in kg.
- **Bundle size.** Each role's screens load on demand, so a farmer's phone never downloads the admin screens or the chart library.
- **Language.** The toggle is in the header. Farmers start in Hindi and merchants and admins in English; after that the choice is remembered on the device.
- **Printing.** Print pages open in a new tab (`/print/...`) with an A4 or thermal switch and a Print button that doesn't appear on paper.
