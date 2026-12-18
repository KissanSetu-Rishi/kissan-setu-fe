// Indian formatting: money is paise -> "₹1,23,456", weight is grams -> kg / quintal.

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const inr2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const num = new Intl.NumberFormat('en-IN')

export function rupees(paise: number | null | undefined, decimals = false): string {
  if (paise === null || paise === undefined) return '—'
  const r = paise / 100
  const s = decimals ? inr2.format(Math.abs(r)) : inr.format(Math.abs(Math.round(r)))
  return (r < 0 ? '−₹' : '₹') + s
}

/** Party balance with Dr/Cr suffix: positive (debit) = party owes the store. */
export function drcr(paise: number): string {
  if (!paise) return '₹0'
  return `${rupees(Math.abs(paise))} ${paise > 0 ? 'Dr' : 'Cr'}`
}

export function n(v: number | null | undefined): string {
  return v === null || v === undefined ? '—' : num.format(v)
}

export function kg(grams: number | null | undefined): string {
  if (!grams) return '—'
  return `${num.format(Math.round(grams / 1000))} kg`
}

export function qtl(grams: number | null | undefined): string {
  if (!grams) return '—'
  return `${(grams / 100_000).toLocaleString('en-IN', { maximumFractionDigits: 2 })} qtl`
}

export function toPaise(rupeesText: string | number): number {
  const v = typeof rupeesText === 'number' ? rupeesText : parseFloat(rupeesText.replace(/[,₹\s]/g, ''))
  return Number.isFinite(v) ? Math.round(v * 100) : 0
}

/** Timestamps from the API are UTC without a zone; dates are plain yyyy-MM-dd. */
function parse(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  return new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(value) ? value : value + 'Z')
}

export function date(value: string | null | undefined, lang: string = 'en'): string {
  if (!value) return '—'
  return parse(value).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function dateTime(value: string | null | undefined, lang: string = 'en'): string {
  if (!value) return '—'
  return parse(value).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}

export function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function addDays(iso: string, days: number): string {
  const d = parse(iso)
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function pct(bpMonthly: number): string {
  return `${(bpMonthly / 100).toFixed(2)}% / month`
}

export function truthy(v: boolean | number | null | undefined): boolean {
  return v === true || (typeof v === 'number' && v !== 0)
}

export function location(r: { room?: string | null; floor?: number | null; rack?: string | null }): string {
  if (!r.room) return '—'
  return [r.room, r.floor !== null && r.floor !== undefined ? `F${r.floor}` : null, r.rack].filter(Boolean).join(' · ')
}

export function payloadOf(p: unknown): Record<string, unknown> {
  if (!p) return {}
  if (typeof p === 'string') {
    try {
      return JSON.parse(p) as Record<string, unknown>
    } catch {
      return {}
    }
  }
  return p as Record<string, unknown>
}
