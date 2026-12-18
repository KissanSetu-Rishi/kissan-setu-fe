import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Printer } from 'lucide-react'
import { date, kg, n } from '../../lib/format'
import { Register } from '../../components/Register'

interface TakpattiRow { id: number; takpattiNo: number; takpattiDate: string; lotId: number; lotNo: string; marka: string | null; partyName: string; village: string | null; variety: string | null; position: string | null; bags: number; weightG: number; goodsCondition: string | null }

/** Takpatti register: the storage tags issued at amad and after every shift. */
export default function Takpattis() {
  const { t } = useTranslation()
  return (
    <Register<TakpattiRow> title={t('nav.takpatti')} subtitle="Storage tags: where each lot sits and what it weighs. A new tag is issued at amad and after a shift."
      url="/api/takpattis" search={(r) => `${r.lotNo} ${r.partyName} ${r.marka} ${r.position}`}
      columns={[
        { key: 'n', header: '#', cell: (r) => r.takpattiNo },
        { key: 'd', header: t('common.date'), cell: (r) => date(r.takpattiDate) },
        { key: 'l', header: t('common.lot'), cell: (r) => <Link className="text-brand-800" to={`/lots/${r.lotId}`}>{r.lotNo}</Link> },
        { key: 'p', header: t('common.farmer'), cell: (r) => <span>{r.partyName}<div className="text-xs text-stone-500">{r.village}</div></span> },
        { key: 'v', header: t('common.variety'), cell: (r) => <span>{r.variety ?? '—'}<div className="text-xs text-stone-500">{r.marka}</div></span> },
        { key: 'pos', header: 'Position', cell: (r) => r.position ?? '—' },
        { key: 'b', header: t('common.bagsCap'), align: 'right', cell: (r) => <span>{n(r.bags)}<div className="text-xs text-stone-500">{kg(r.weightG)}</div></span> },
        { key: 'x', header: '', cell: (r) => <a href={`/print/takpatti/${r.lotId}?tag=${r.id}`} target="_blank" rel="noreferrer" className="rounded p-1.5 text-stone-600 hover:bg-stone-100" aria-label="Print"><Printer className="size-4" /></a> },
      ]} />
  )
}
