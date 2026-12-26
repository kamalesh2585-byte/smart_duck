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
          <td className="mono whitespace-nowrap text-[12.5px] font-medium text-ink">
            {booking.reference}
          </td>
          {showDriver && <td className="whitespace-nowrap text-ink">{booking.driver_name}</td>}
          <td>
            <span className="mono text-[12.5px] font-medium text-ink">
              {booking.truck_registration}
            </span>
            <span className="block text-xs text-muted">{booking.truck_type}</span>
          </td>
          <td className="whitespace-nowrap">
            <span className="tabular font-medium text-ink">{formatDate(booking.slot_date)}</span>
            <span className="tabular block text-xs text-muted">
              {formatShortTime(booking.slot_start_time)} – {formatShortTime(booking.slot_end_time)}
            </span>
          </td>
          <td className="whitespace-nowrap">{operationLabel(booking.operation_type)}</td>
          <td>
            <Badge value={booking.status} dot />
          </td>
          <td className="mono text-[12.5px] text-ink">{booking.dock_number ?? '—'}</td>
          <td className="whitespace-nowrap">
            {booking.queue_position ? (
              <span className="tabular text-[12.5px] text-ink">
                <span className="font-medium">#{booking.queue_position}</span>
                <span className="text-muted"> · {formatWait(booking.estimated_wait_minutes)}</span>
              </span>
            ) : (
              <span className="text-muted">—</span>
            )}
          </td>
          {actions && (
            <td className="whitespace-nowrap" onClick={(event) => event.stopPropagation()}>
              {actions(booking)}
            </td>
          )}
        </tr>
      ))}
    </DataTable>
  )
}
