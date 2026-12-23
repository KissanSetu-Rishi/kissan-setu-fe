import clsx from 'clsx'
import { Fragment, useCallback, useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react'
import { ToastCtx } from './toast'

// ------------------------------------------------------------------ buttons
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'
const variants: Record<Variant, string> = {
  primary: 'bg-brand-800 text-white hover:bg-brand-900 disabled:bg-stone-300',
  secondary: 'bg-white text-stone-800 border border-stone-300 hover:bg-stone-50 disabled:text-stone-400',
  ghost: 'text-stone-700 hover:bg-stone-100',
  danger: 'bg-red-700 text-white hover:bg-red-800 disabled:bg-stone-300',
  success: 'bg-brand-600 text-white hover:bg-brand-700 disabled:bg-stone-300',
}

export function Button({ variant = 'primary', size = 'md', loading, className, children, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={clsx('focus-ring inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed',
        size === 'sm' && 'h-8 px-3 text-sm', size === 'md' && 'h-10 px-4 text-sm', size === 'lg' && 'h-12 px-5 text-base',
        variants[variant], className)}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  )
}

// ------------------------------------------------------------------ layout bits
export function Card({ title, actions, children, className, pad = true }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={clsx('rounded-xl border border-stone-200 bg-white shadow-sm', className)}>
      {(title || actions) && (
        <header className="flex items-center justify-between gap-3 border-b border-stone-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-stone-900">{title}</h2>
          <div className="flex items-center gap-2">{actions}</div>
        </header>
      )}
      <div className={pad ? 'p-4' : undefined}>{children}</div>
    </section>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold text-stone-900">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-stone-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Stat({ label, value, hint, tone = 'default', icon }: { label: ReactNode; value: ReactNode; hint?: ReactNode; tone?: 'default' | 'good' | 'warn' | 'bad'; icon?: ReactNode }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-stone-500">
        <span>{label}</span>
        {icon}
      </div>
      <div className={clsx('num mt-1.5 text-2xl font-semibold',
        tone === 'good' && 'text-brand-800', tone === 'warn' && 'text-amber-700', tone === 'bad' && 'text-red-700', tone === 'default' && 'text-stone-900')}>{value}</div>
      {hint && <div className="mt-1 text-xs text-stone-500">{hint}</div>}
    </div>
  )
}

const tones: Record<string, string> = {
  STORED: 'bg-brand-50 text-brand-800 ring-brand-200', SOLD: 'bg-amber-50 text-amber-800 ring-amber-200', OUT: 'bg-stone-100 text-stone-600 ring-stone-200',
  PENDING: 'bg-amber-50 text-amber-800 ring-amber-200', POSTED: 'bg-brand-50 text-brand-800 ring-brand-200', REJECTED: 'bg-red-50 text-red-700 ring-red-200',
  CANCELLED: 'bg-stone-100 text-stone-600 ring-stone-200', CONFIRMED: 'bg-sky-50 text-sky-800 ring-sky-200', DISPATCHED: 'bg-amber-50 text-amber-800 ring-amber-200',
  PAID: 'bg-brand-50 text-brand-800 ring-brand-200', OPEN: 'bg-amber-50 text-amber-800 ring-amber-200', CLOSED: 'bg-stone-100 text-stone-600 ring-stone-200',
  PART_PAID: 'bg-sky-50 text-sky-800 ring-sky-200', OVERDUE: 'bg-red-50 text-red-700 ring-red-200', IN_USE: 'bg-brand-50 text-brand-800 ring-brand-200',
  IN: 'bg-brand-50 text-brand-800 ring-brand-200', OUT_PAY: 'bg-red-50 text-red-700 ring-red-200',
}

export function Badge({ children, tone, className }: { children: ReactNode; tone?: string; className?: string }) {
  return (
    <span className={clsx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
      tones[tone ?? ''] ?? 'bg-stone-100 text-stone-700 ring-stone-200', className)}>{children}</span>
  )
}

export function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation()
  return <Badge tone={status}>{t(`status.${status}`, status)}</Badge>
}

export function Loading({ label }: { label?: string }) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm text-stone-500">
      <Loader2 className="size-4 animate-spin" /> {label ?? t('common.loading')}
    </div>
  )
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation()
  const msg = error instanceof Error ? error.message : String(error)
  return (
    <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <div className="flex-1">{msg}</div>
      {onRetry && <Button size="sm" variant="secondary" onClick={onRetry}>{t('common.retry')}</Button>}
    </div>
  )
}

export function Empty({ children, icon }: { children?: ReactNode; icon?: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-sm text-stone-500">
      {icon}
      {children ?? t('common.empty')}
    </div>
  )
}

// ------------------------------------------------------------------ table
export interface Column<T> {
  key: string
  header: ReactNode
  cell: (row: T) => ReactNode
  align?: 'left' | 'right' | 'center'
  className?: string
}

export function Table<T>({ rows, columns, onRowClick, rowKey, footer, dense }: {
  rows: T[]; columns: Column<T>[]; onRowClick?: (r: T) => void; rowKey: (r: T) => string | number; footer?: ReactNode; dense?: boolean
}) {
  if (!rows.length) return <Empty />
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-stone-200 bg-stone-50 text-left text-xs font-medium uppercase tracking-wide text-stone-500">
            {columns.map((c) => (
              <th key={c.key} className={clsx('whitespace-nowrap px-3 py-2', c.align === 'right' && 'text-right', c.align === 'center' && 'text-center')}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined}
              className={clsx('border-b border-stone-100 last:border-0', onRowClick && 'cursor-pointer hover:bg-brand-50/50')}>
              {columns.map((c) => (
                <td key={c.key} className={clsx(dense ? 'px-3 py-1.5' : 'px-3 py-2.5', c.align === 'right' && 'num text-right', c.align === 'center' && 'text-center', c.className)}>{c.cell(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && <tfoot className="border-t-2 border-stone-200 bg-stone-50 font-medium">{footer}</tfoot>}
      </table>
    </div>
  )
}

export function Pager({ page, size, total, onPage }: { page: number; size: number; total: number; onPage: (p: number) => void }) {
  const { t } = useTranslation()
  const pages = Math.max(1, Math.ceil(total / size))
  if (total <= size) return <div className="px-3 py-2 text-xs text-stone-500">{total} {t('common.total').toLowerCase()}</div>
  return (
    <div className="flex items-center justify-between px-3 py-2 text-xs text-stone-500">
      <span>{page * size + 1}–{Math.min(total, (page + 1) * size)} {t('common.of')} {total}</span>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => onPage(page - 1)}>{t('common.prev')}</Button>
        <Button size="sm" variant="secondary" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>{t('common.next')}</Button>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ form fields
export function Field({ label, hint, error, children, className }: { label: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={clsx('block', className)}>
      <span className="mb-1 block text-xs font-medium text-stone-600">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-stone-500">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-red-700">{error}</span>}
    </label>
  )
}

const inputCls = 'focus-ring h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm placeholder:text-stone-400 disabled:bg-stone-100'

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={clsx(inputCls, props.className)} />
}

export function Select({ children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={clsx(inputCls, 'pr-8', props.className)}>{children}</select>
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={clsx(inputCls, 'h-auto min-h-20 py-2', props.className)} />
}

// ------------------------------------------------------------------ modal
export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}
        className={clsx('flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
        <header className="flex items-center justify-between border-b border-stone-100 px-5 py-3">
          <h3 className="font-semibold text-stone-900">{title}</h3>
          <button onClick={onClose} className="focus-ring rounded p-1 text-stone-500 hover:bg-stone-100" aria-label="Close"><X className="size-5" /></button>
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-stone-100 px-5 py-3">{footer}</footer>}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ toasts
interface Toast { id: number; kind: 'ok' | 'err'; text: string }

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const push = useCallback((kind: 'ok' | 'err', text: string) => {
    const id = Date.now() + Math.random()
    setItems((x) => [...x, { id, kind, text }])
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), kind === 'err' ? 6000 : 3500)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="no-print pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6">
        {items.map((t) => (
          <div key={t.id} className={clsx('pointer-events-auto flex max-w-md items-start gap-2 rounded-lg px-4 py-2.5 text-sm text-white shadow-lg',
            t.kind === 'ok' ? 'bg-brand-800' : 'bg-red-700')}>
            {t.kind === 'ok' ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode }[] }) {
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto rounded-lg bg-stone-100 p-1">
      {items.map((i) => (
        <button key={i.value} onClick={() => onChange(i.value)}
          className={clsx('focus-ring whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium',
            value === i.value ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900')}>{i.label}</button>
      ))}
    </div>
  )
}

export function KV({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
      {items.map(([k, v], i) => (
        <div key={i}>
          <dt className="text-xs text-stone-500">{k}</dt>
          <dd className="font-medium text-stone-900"><Fragment key={i}>{v}</Fragment></dd>
        </div>
      ))}
    </dl>
  )
}
