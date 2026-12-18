import { useState } from 'react'
import clsx from 'clsx'
import { useTranslation } from 'react-i18next'
import { useGet } from '../../lib/hooks'
import { n } from '../../lib/format'
import { Card, ErrorBox, Loading, PageHeader, Tabs } from '../../components/ui'

interface Rack { id: number; floor: number; rowNo: number; rack: string; capacity: number; bags: number; lots: number; lotList: string | null; state: 'EMPTY' | 'SPACE' | 'FULL' | 'EXCESS' }
interface RoomMap { roomId: number; room: string; racks: Rack[] }

const tone: Record<Rack['state'], string> = {
  EMPTY: 'bg-stone-50 text-stone-400 ring-stone-200',
  SPACE: 'bg-brand-50 text-brand-900 ring-brand-200',
  FULL: 'bg-amber-50 text-amber-900 ring-amber-300',
  EXCESS: 'bg-red-50 text-red-800 ring-red-300',
}

/** Rack-level map of every chamber: floors top to bottom, rows across, colour by how full. */
export default function ChamberMap() {
  const { t } = useTranslation()
  const q = useGet<RoomMap[]>('/api/catalog/map')
  const [room, setRoom] = useState<number | null>(null)
  const [hover, setHover] = useState<Rack | null>(null)
  if (q.isLoading) return <Loading />
  if (q.error) return <ErrorBox error={q.error} />
  const rooms = q.data!
  const current = rooms.find((r) => r.roomId === room) ?? rooms[0]
  if (!current) return <ErrorBox error="No chambers set up yet (Masters › Chambers & racks)." />
  const floors = [...new Set(current.racks.map((r) => r.floor))].sort((a, b) => b - a)
  const total = current.racks.reduce((s, r) => s + Number(r.bags), 0)
  const cap = current.racks.reduce((s, r) => s + r.capacity, 0)
  return (
    <>
      <PageHeader title={t('nav.map')} subtitle={`${current.room}: ${n(total)} of ${n(cap)} bags (${Math.round((total / Math.max(cap, 1)) * 100)}%)`} />
      <Tabs value={String(current.roomId)} onChange={(v) => setRoom(Number(v))} items={rooms.map((r) => ({ value: String(r.roomId), label: r.room }))} />
      <div className="mb-3 flex flex-wrap gap-3 text-xs">
        {(['EMPTY', 'SPACE', 'FULL', 'EXCESS'] as const).map((s) => <span key={s} className={clsx('rounded px-2 py-1 ring-1 ring-inset', tone[s])}>{{ EMPTY: 'Empty', SPACE: 'Space left', FULL: '90%+ full', EXCESS: 'Over capacity' }[s]}</span>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-4">
        <div className="space-y-3 lg:col-span-3">
          {floors.map((f) => {
            const racks = current.racks.filter((r) => r.floor === f)
            const rows = [...new Set(racks.map((r) => r.rowNo))].sort()
            return (
              <Card key={f} title={`Floor ${f}`}>
                <div className="space-y-2">
                  {rows.map((row) => (
                    <div key={row} className="flex flex-wrap gap-2">
                      {racks.filter((r) => r.rowNo === row).map((r) => (
                        <button key={r.id} onMouseEnter={() => setHover(r)} onFocus={() => setHover(r)} onClick={() => setHover(r)}
                          className={clsx('focus-ring w-24 rounded-lg p-2 text-left text-xs ring-1 ring-inset', tone[r.state], hover?.id === r.id && 'ring-2 ring-brand-700')}>
                          <div className="font-semibold">{r.rack}</div>
                          <div className="num">{n(Number(r.bags))} / {n(r.capacity)}</div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded bg-white/70"><div className="h-full bg-current opacity-60" style={{ width: `${Math.min(100, (Number(r.bags) / Math.max(r.capacity, 1)) * 100)}%` }} /></div>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </Card>
            )
          })}
        </div>
        <Card title="Rack detail" className="h-fit lg:sticky lg:top-4">
          {hover ? (
            <div className="space-y-1 text-sm">
              <div className="font-semibold">{current.room} · F{hover.floor} · row {hover.rowNo} · {hover.rack}</div>
              <div>{n(Number(hover.bags))} of {n(hover.capacity)} bags · {n(Number(hover.lots))} lots</div>
              <div className="pt-2 text-xs text-stone-600">{hover.lotList ? hover.lotList.split(', ').map((x) => <div key={x}>Lot {x.replace(':', ' — ')} bags</div>) : 'Empty'}</div>
            </div>
          ) : <p className="text-sm text-stone-500">Point at a rack to see its lots.</p>}
        </Card>
      </div>
    </>
  )
}
