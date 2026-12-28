import { useState } from 'react'
import { Badge, DataTable, EmptyState, Select, StatusDot } from '../ui'
import { formatWait, operationLabel } from '../../lib/format'
import { api } from '../../lib/api'
import { useToast } from '../../context/ToastContext'
import type { QueueEntry } from '../../types'

const PRIORITY_LABELS: Record<number, string> = {
  0: 'Standard',
  1: 'Elevated',
  2: 'High',
  3: 'Urgent',
}

export function QueueView({
  entries,
  canManage = false,
  onUpdated,
}: {
  entries: QueueEntry[]
  canManage?: boolean
  onUpdated?: () => void
}) {
  const { toast } = useToast()
  const [busyId, setBusyId] = useState<number | null>(null)

  const changePriority = async (bookingId: number, priority: number) => {
    setBusyId(bookingId)
    try {
      await api.queue.updatePriority(bookingId, priority)
      toast('Queue priority updated', 'success')
      onUpdated?.()
    } catch {
      toast('Could not update priority', 'error')
    } finally {
      setBusyId(null)
    }
  }

  if (entries.length === 0) {
    return (
      <EmptyState
        title="Queue is clear"
        description="Checked-in trucks appear here in live order."
      />
    )
  }

  return (
    <DataTable
      headers={[
        'Pos.',
        'Booking',
        'Driver',
        'Truck',
        'Operation',
        'Status',
        'Waited',
        'Est. wait',
        'Dock',
        ...(canManage ? ['Priority'] : []),
      ]}
    >
      {entries.map((entry) => (
        <tr key={entry.id}>
          <td>
            <span className="tabular inline-flex h-7 min-w-7 items-center justify-center rounded-md bg-gray-100 px-1.5 text-xs font-semibold text-ink">
              {entry.position}
            </span>
          </td>
          <td className="mono whitespace-nowrap text-[12.5px] font-medium text-ink">
            {entry.booking_reference}
          </td>
          <td className="whitespace-nowrap text-ink">{entry.driver_name}</td>
          <td>
            <span className="mono text-[12.5px] font-medium text-ink">
              {entry.truck_registration}
            </span>
            <span className="block text-xs text-muted">{entry.truck_type}</span>
          </td>
          <td className="whitespace-nowrap">{operationLabel(entry.operation_type)}</td>
          <td>
            <Badge value={entry.status} dot />
          </td>
          <td className="tabular whitespace-nowrap text-charcoal">{entry.waited_minutes} min</td>
          <td className="tabular whitespace-nowrap font-medium text-ink">
            {formatWait(entry.estimated_wait_minutes)}
          </td>
          <td>
            {entry.dock_number ? (
              <span className="mono inline-flex items-center gap-1.5 rounded-md bg-accent-soft px-2 py-0.5 text-[11.5px] font-medium text-accent ring-1 ring-inset ring-orange-200/80">
                <StatusDot tone="accent" /> {entry.dock_number}
              </span>
            ) : (
              <span className="text-xs text-muted">Pending</span>
            )}
          </td>
          {canManage && (
            <td>
              <div className="flex items-center gap-2">
                {entry.priority > 0 && (
                  <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[10.5px] font-medium text-warning ring-1 ring-inset ring-amber-200/90">
                    {PRIORITY_LABELS[entry.priority] ?? 'High'}
                  </span>
                )}
                <Select
                  aria-label={`Priority for ${entry.booking_reference}`}
                  value={entry.priority}
                  disabled={busyId === entry.booking_id}
                  onChange={(event) =>
                    void changePriority(entry.booking_id, Number(event.target.value))
                  }
                  className="w-[120px] py-1.5 text-xs"
                >
                  <option value={0}>0 · Standard</option>
                  <option value={1}>1 · Elevated</option>
                  <option value={2}>2 · High</option>
                  <option value={3}>3 · Urgent</option>
                </Select>
              </div>
            </td>
          )}
        </tr>
      ))}
    </DataTable>
  )
}

export function QueueSummary({ entries }: { entries: QueueEntry[] }) {
  const waiting = entries.filter((e) => e.status === 'waiting' || e.status === 'checked_in').length
  const inProgress = entries.filter(
    (e) => e.status === 'loading' || e.status === 'unloading',
  ).length
  const noDock = entries.filter(
    (e) => !e.dock_number && e.status !== 'loading' && e.status !== 'unloading',
  ).length

  const stats: { label: string; value: string | number; valueClass?: string }[] = [
    { label: 'In queue', value: entries.length },
    {
      label: 'Waiting for dock',
      value: waiting,
      valueClass: waiting ? 'text-warning' : 'text-ink',
    },
    {
      label: 'In operation',
      value: inProgress,
      valueClass: inProgress ? 'text-accent' : 'text-ink',
    },
    { label: 'No compatible dock', value: noDock },
    ...(entries[0]
      ? [{ label: 'Next eligible start', value: formatWait(entries[0].estimated_wait_minutes) }]
      : []),
  ]

  return (
    <div className="grid divide-y divide-line overflow-hidden rounded-lg border border-line bg-subtle sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:flex">
      {stats.map((item) => (
        <div
          key={item.label}
          className="flex flex-1 items-center justify-between gap-3 px-4 py-2.5"
        >
          <span className="text-xs text-muted">{item.label}</span>
          <span className={`tabular text-[13.5px] font-semibold ${item.valueClass ?? 'text-ink'}`}>
            {item.value}
          </span>
        </div>
      ))}
    </div>
  )
}
