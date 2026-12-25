import { Badge, Button, Card, Select, Spinner } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { OperationActions } from '../../components/domain/OperationActions'
import { QueueSummary, QueueView } from '../../components/domain/QueueView'
import { useLiveData } from '../../hooks/useLiveData'
import { api, ApiError } from '../../lib/api'
import { useToast } from '../../context/ToastContext'
import { useState } from 'react'
import type { BookingStatus } from '../../types'

export function StaffQueuePage() {
  const { toast } = useToast()
  const { data: queue, loading, refresh } = useLiveData(() => api.queue.list(), [])
  const { data: bookings } = useLiveData(() => api.bookings.list({ page_size: 100 }), [])
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [busy, setBusy] = useState(false)

  const byId = new Map((bookings?.items ?? []).map((b) => [b.id, b]))
  const queueBookings = (queue ?? [])
    .map((entry) => byId.get(entry.booking_id))
    .filter((b) => b !== undefined)
  const visible = statusFilter
    ? queueBookings.filter((b) => b.status === statusFilter)
    : queueBookings

  const setAllNoShow = async (bookingIds: number[]) => {
    setBusy(true)
    let updated = 0
    for (const id of bookingIds) {
      try {
        await api.bookings.updateStatus(id, 'no_show' as BookingStatus, 'Not present at gate')
        updated += 1
      } catch (err) {
        toast(err instanceof ApiError ? err.message : 'Unable to mark no-show', 'error')
      }
    }
    if (updated) toast(`Marked ${updated} booking(s) as no-show`, 'success')
    await refresh()
    setBusy(false)
  }

  return (
    <>
      <PageHeader
        title="Live queue management"
        description="Adjust priority, process check-ins and advance active operations."
        actions={
          <Select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="w-48"
            aria-label="Filter queue by status"
          >
            <option value="">All queue statuses</option>
            <option value="checked_in">Checked in</option>
            <option value="waiting">Waiting</option>
            <option value="dock_assigned">Dock assigned</option>
            <option value="in_progress">In progress</option>
          </Select>
        }
      />
      <Card title="Queue order" subtitle="Priority is applied first, then join time">
        {loading ? (
          <Spinner />
        ) : (
          <div className="space-y-4">
            {queue && <QueueSummary entries={queue} />}
            <QueueView entries={queue ?? []} canManage onUpdated={() => void refresh()} />
          </div>
        )}
      </Card>

      <Card
        className="mt-6"
        title="Operations"
        subtitle="Advance checked-in trucks through loading or unloading"
      >
        {visible.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">No operations match this filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Position</th>
                  <th>Booking</th>
                  <th>Truck</th>
                  <th>Dock</th>
                  <th>Status</th>
                  <th>Action</th>
                  <th>No-show</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((booking) => {
                  const entry = queue?.find((item) => item.booking_id === booking.id)
                  return (
                    <tr key={booking.id}>
                      <td className="mono">#{entry?.position ?? '—'}</td>
                      <td className="mono font-medium text-ink">{booking.reference}</td>
                      <td className="mono">{booking.truck_registration}</td>
                      <td className="mono">{booking.dock_number ?? '—'}</td>
                      <td>
                        <Badge value={booking.status} dot />
                      </td>
                      <td>
                        <OperationActions
                          booking={booking}
                          compact
                          onUpdated={() => void refresh()}
                        />
                      </td>
                      <td>
                        {['confirmed', 'checked_in', 'waiting'].includes(booking.status) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            loading={busy}
                            onClick={() => void setAllNoShow([booking.id])}
                            className="text-danger"
                          >
                            Mark no-show
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}
