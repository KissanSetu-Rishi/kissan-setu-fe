import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { download } from '../lib/api'
import { date, kg, n, rupees } from '../lib/format'
import { Button, Empty, Input } from './ui'
import { useToast } from './toast'

/** Columns whose values are paise. Mirrors the backend CSV export list. */
const MONEY = new Set(['rent', 'rate', 'goods', 'commission', 'total', 'received', 'balance', 'gross', 'discount', 'cgst', 'sgst', 'igst',
  'amount', 'principal', 'interestCharged', 'advanceRequired', 'deposited', 'charge', 'quotedRate', 'openLoans', 'interestToDate', 'totalDue',
  'interestPosted', 'interestUnposted', 'interestTotal', 'invoiceValue', 'taxable', 'totalValue', 'value', 'opening', 'debit', 'credit', 'closing',
  'cash', 'bank', 'farmersOwe', 'owedToFarmers', 'tradersOwe', 'loansOut', 'owe', 'owed', 'chittiValue', 'rentBilled', 'paid', 'cashClosing',
  'inflow', 'outflow', 'outstanding'])
const SKIP = new Set(['id', 'partyId'])

type Row = Record<string, unknown>

/** Loans: what was given at first, and what of it is still owed. */
const LABELS: Record<string, string> = { principal: 'Principal given', outstanding: 'Still owed' }

/** "chittiNo" → "Chitti no". */
function label(key: string) {
  if (LABELS[key]) return LABELS[key]
  const s = key.replace(/([A-Z])/g, ' $1').replace(/G$/, '').trim()
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
}

function cell(key: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return '—'
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (MONEY.has(key) && typeof v === 'number') return rupees(v)
  if (MONEY.has(key) && typeof v === 'string' && !isNaN(Number(v))) return rupees(Number(v))
  if ((key === 'weightG' || key.endsWith('WeightG')) && !isNaN(Number(v))) return kg(Number(v))
  if (key === 'rateBp' || key === 'rateBpMonthly') return `${Number(v) / 100}%`
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return date(v)
  // Document numbers are names, not amounts: rent bills run 1, 2, ... and store invoices S1, S2, ...
  if (/No$/.test(key)) return String(v)
  if (typeof v === 'number' || (typeof v === 'string' && /^-?\d+$/.test(v))) return n(Number(v))
  return String(v)
}

const numeric = (k: string, rows: Row[]) => rows.some((r) => typeof r[k] === 'number') && !k.endsWith('No') && k !== 'lotNo'

/**
 * Any report rows as a table: columns come from the first row, money / weight / dates are
 * formatted by column name, numeric columns get totals, and a CSV button downloads the same
 * report from the server.
 */
export function DataGrid({ rows, csvPath, filename, totals = true, hide = [] }: {
  rows: Row[]; csvPath?: string; filename?: string; totals?: boolean; hide?: string[]
}) {
  const toast = useToast()
  const [q, setQ] = useState('')
  const cols = useMemo(() => (rows[0] ? Object.keys(rows[0]).filter((k) => !SKIP.has(k) && !hide.includes(k)) : []), [rows, hide])
  const shown = useMemo(() => {
    if (!q) return rows
    const s = q.toLowerCase()
    return rows.filter((r) => cols.some((c) => String(r[c] ?? '').toLowerCase().includes(s)))
  }, [rows, q, cols])
  const sumCols = cols.filter((c) => numeric(c, rows) && (MONEY.has(c) || /bags|qty|weight|lots|count|invoices|parties|passes|days$/i.test(c)) && !/rate|days$/i.test(c))
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 p-3 print:hidden">
        <Input className="w-60" placeholder="Search in results…" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="text-sm text-stone-500">{n(shown.length)} rows</span>
        {csvPath && <Button size="sm" variant="secondary" className="ml-auto" onClick={() =>
          download(csvPath, filename ?? 'report.csv').catch((e: Error) => toast('err', e.message))}><Download className="mr-1 h-4 w-4" />Excel (CSV)</Button>}
      </div>
      {!shown.length ? <Empty /> : (
        <div className="max-h-[70vh] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10">
              <tr className="border-b border-stone-200 bg-stone-50 text-left text-xs font-medium uppercase tracking-wide text-stone-500">
                {cols.map((c) => <th key={c} className={`whitespace-nowrap px-3 py-2 ${numeric(c, rows) ? 'text-right' : ''}`}>{label(c)}</th>)}
              </tr>
            </thead>
            <tbody>
              {shown.map((r, i) => (
                <tr key={i} className="border-b border-stone-100 last:border-0">
                  {cols.map((c) => <td key={c} className={`whitespace-nowrap px-3 py-1.5 ${numeric(c, rows) ? 'num text-right' : ''}`}>{cell(c, r[c])}</td>)}
                </tr>
              ))}
            </tbody>
            {totals && sumCols.length > 0 && (
              <tfoot className="sticky bottom-0 border-t-2 border-stone-200 bg-stone-50 font-medium">
                <tr>
                  {cols.map((c, i) => <td key={c} className={`whitespace-nowrap px-3 py-2 ${numeric(c, rows) ? 'num text-right' : ''}`}>
                    {sumCols.includes(c) ? cell(c, shown.reduce((s, r) => s + Number(r[c] ?? 0), 0)) : i === 0 ? 'Total' : ''}</td>)}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  )
}
