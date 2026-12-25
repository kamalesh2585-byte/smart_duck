import { useState } from 'react'
import { Badge, DataTable, EmptyState, Select } from '../ui'
import { formatWait, operationLabel } from '../../lib/format'
import { api } from '../../lib/api'
import { useToast } from '../../context/ToastContext'
import type { QueueEntry } from '../../types'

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
        'Position',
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
          <td className="mono text-base font-semibold text-ink">#{entry.position}</td>
          <td className="mono font-medium text-ink">{entry.booking_reference}</td>
          <td>{entry.driver_name}</td>
          <td>
            <span className="mono font-medium text-ink">{entry.truck_registration}</span>
            <span className="block text-xs text-muted">{entry.truck_type}</span>
          </td>
          <td>{operationLabel(entry.operation_type)}</td>
          <td>
            <Badge value={entry.status} dot />
          </td>
          <td className="mono">{entry.waited_minutes} min</td>
          <td className="mono">{formatWait(entry.estimated_wait_minutes)}</td>
          <td className="mono">{entry.dock_number ?? 'Pending'}</td>
          {canManage && (
            <td>
              <Select
                aria-label={`Priority for ${entry.booking_reference}`}
                value={entry.priority}
                disabled={busyId === entry.booking_id}
                onChange={(event) =>
                  void changePriority(entry.booking_id, Number(event.target.value))
                }
                className="w-28 py-1 text-xs"
              >
                <option value={0}>0 · Standard</option>
                <option value={1}>1 · Elevated</option>
                <option value={2}>2 · High</option>
                <option value={3}>3 · Urgent</option>
              </Select>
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
  return (
    <div className="flex flex-wrap gap-4 text-xs text-muted">
      <span>
        <strong className="mono text-ink">{entries.length}</strong> in queue
      </span>
      <span>
        <strong className="mono text-ink">{waiting}</strong> waiting for dock
      </span>
      <span>
        <strong className="mono text-ink">{inProgress}</strong> in operation
      </span>
      <span>
        <strong className="mono text-ink">{noDock}</strong> no compatible dock
      </span>
      {entries[0] && (
        <span>
          Next eligible start:{' '}
          <strong className="mono text-ink">{formatWait(entries[0].estimated_wait_minutes)}</strong>
        </span>
      )}
    </div>
  )
}
