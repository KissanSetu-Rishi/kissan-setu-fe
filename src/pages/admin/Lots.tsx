import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Lock } from 'lucide-react'
import { qs } from '../../lib/api'
import { useCatalog, useGet } from '../../lib/hooks'
import type { LotRow, Page } from '../../lib/types'
import { date, location, n, rupees, truthy } from '../../lib/format'
import { Badge, Card, ErrorBox, Input, Loading, PageHeader, Pager, Select, StatusBadge, Table } from '../../components/ui'

export default function Lots() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const cat = useCatalog()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [roomId, setRoomId] = useState('')
  const [inStock, setInStock] = useState(true)
  const [sellable, setSellable] = useState(false)
  const [page, setPage] = useState(0)
  const list = useGet<Page<LotRow>>(`/api/lots${qs({ q, status, roomId, inStock: inStock || undefined, sellable: sellable || undefined, page, size: 50 })}`)
  const totalBags = list.data?.content.reduce((s, l) => s + Number(l.balance), 0) ?? 0

  return (
    <>
      <PageHeader title={t('nav.lots')} subtitle="Every amad and every split from a sauda. Balance is the sum of stock movements." />
      <Card pad={false}>
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 p-3">
          <Input className="w-64" placeholder={`${t('common.search')}: lot, marka, farmer, variety`} value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
          <Select className="w-40" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0) }}>
            <option value="">{t('common.all')}</option>
            {['STORED', 'SOLD', 'OUT'].map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </Select>
          <Select className="w-40" value={roomId} onChange={(e) => { setRoomId(e.target.value); setPage(0) }}>
            <option value="">{t('common.room')}: {t('common.all')}</option>
            {cat.data?.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
          <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={inStock} onChange={(e) => { setInStock(e.target.checked); setPage(0) }} /> In stock</label>
          <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={sellable} onChange={(e) => { setSellable(e.target.checked); setPage(0) }} /> In catalogue</label>
          <span className="ml-auto text-xs text-stone-500">{n(totalBags)} bags on this page</span>
        </div>
        {list.isLoading ? <Loading /> : list.error ? <div className="p-4"><ErrorBox error={list.error} /></div> : <>
          <Table rows={list.data!.content} rowKey={(r) => r.id} onRowClick={(r) => nav(`/lots/${r.id}`)} columns={[
            { key: 'no', header: t('common.lot'), cell: (r) => <div className="font-medium">{r.lotNo}{r.marka && <div className="text-xs font-normal text-stone-500">{r.marka}</div>}</div> },
            { key: 'date', header: t('common.date'), cell: (r) => <span className="text-xs">{date(r.inwardDate)}</span> },
            { key: 'farmer', header: t('common.farmer'), cell: (r) => <div>{r.farmerName}<div className="text-xs text-stone-500">{r.farmerVillage}</div></div> },
            { key: 'owner', header: 'Owner', cell: (r) => r.ownerId !== r.originalOwnerId ? <span className="text-amber-800">{r.ownerName}</span> : <span className="text-stone-400">same</span> },
            { key: 'var', header: t('common.variety'), cell: (r) => <span>{r.variety ?? '—'}{r.grading && <span className="text-xs text-stone-500"> · {r.grading}</span>}</span> },
            { key: 'loc', header: t('common.location'), cell: (r) => <span className="text-xs">{location(r)}</span> },
            { key: 'in', header: 'In', align: 'right', cell: (r) => n(r.bagsIn) },
            { key: 'bal', header: t('common.balance'), align: 'right', cell: (r) => <b>{n(r.balance)}</b> },
            { key: 'flags', header: '', cell: (r) => <div className="flex flex-wrap gap-1">
              {truthy(r.lien) && <Badge tone="OPEN"><Lock className="size-3" />lien</Badge>}
              {truthy(r.sellable) && <Badge tone="CONFIRMED">{r.askRate ? rupees(r.askRate) : 'listed'}</Badge>}
            </div> },
            { key: 'st', header: t('common.status'), cell: (r) => <StatusBadge status={r.status} /> },
          ]} />
          <Pager page={page} size={50} total={list.data!.total} onPage={setPage} />
        </>}
      </Card>
    </>
  )
}
