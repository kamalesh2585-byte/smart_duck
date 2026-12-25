import type { ReactNode } from 'react'
import { Badge, DataTable, EmptyState } from '../ui'
import { formatDate, formatShortTime, formatWait, operationLabel } from '../../lib/format'
import type { Booking } from '../../types'

export function BookingTable({
  bookings,
  showDriver = false,
  actions,
  onRowClick,
}: {
  bookings: Booking[]
  showDriver?: boolean
  actions?: (booking: Booking) => ReactNode
  onRowClick?: (booking: Booking) => void
}) {
  const headers = [
    'Reference',
    ...(showDriver ? ['Driver'] : []),
    'Truck',
    'Slot (warehouse time)',
    'Operation',
    'Status',
    'Dock',
    'Queue',
    ...(actions ? ['Actions'] : []),
  ]

  if (bookings.length === 0) {
    return (
      <EmptyState
        title="No bookings found"
        description="Bookings matching the current filters will appear here."
      />
    )
  }

  return (
    <DataTable headers={headers}>
      {bookings.map((booking) => (
        <tr
          key={booking.id}
          className={onRowClick ? 'cursor-pointer' : undefined}
          onClick={onRowClick ? () => onRowClick(booking) : undefined}
        >
          <td className="mono font-medium text-ink">{booking.reference}</td>
          {showDriver && <td>{booking.driver_name}</td>}
          <td>
            <span className="mono font-medium text-ink">{booking.truck_registration}</span>
            <span className="block text-xs text-muted">{booking.truck_type}</span>
          </td>
          <td>
            <span className="mono text-ink">{formatDate(booking.slot_date)}</span>
            <span className="block text-xs text-muted">
              {formatShortTime(booking.slot_start_time)} – {formatShortTime(booking.slot_end_time)}
            </span>
          </td>
          <td>{operationLabel(booking.operation_type)}</td>
          <td>
            <Badge value={booking.status} dot />
          </td>
          <td className="mono">{booking.dock_number ?? '—'}</td>
          <td>
            {booking.queue_position ? (
              <span className="mono text-ink">
                #{booking.queue_position} · {formatWait(booking.estimated_wait_minutes)}
              </span>
            ) : (
              <span className="text-muted">—</span>
            )}
          </td>
          {actions && <td onClick={(event) => event.stopPropagation()}>{actions(booking)}</td>}
        </tr>
      ))}
    </DataTable>
  )
}
