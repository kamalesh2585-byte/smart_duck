import { useState } from 'react'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { Badge, Button, Card, DataTable, Input, Select, Spinner, Tabs } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { BookingTable } from '../../components/domain/BookingTable'
import { OperationActions } from '../../components/domain/OperationActions'
import { useLiveData } from '../../hooks/useLiveData'
import { useToast } from '../../context/ToastContext'
import { api, ApiError } from '../../lib/api'
import { BOOKING_STATUSES } from '../../lib/constants'
import { formatDateTime } from '../../lib/format'
import type { Booking, BookingStatus } from '../../types'

export function AdminBookingsPage() {
  const { toast } = useToast()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search)
  const [status, setStatus] = useState('')
  const [tab, setTab] = useState<'active' | 'all'>('active')
  const { data, loading, refresh } = useLiveData(
    () =>
      api.bookings.list({
        search: debouncedSearch || undefined,
        status: status || undefined,
        page_size: 100,
      }),
    [debouncedSearch, status],
  )
  const items = (data?.items ?? []).filter((booking) =>
    tab === 'active' ? !['completed', 'cancelled', 'no_show'].includes(booking.status) : true,
  )

  const updateStatus = async (booking: Booking, next: BookingStatus) => {
    try {
      await api.bookings.updateStatus(
        booking.id,
        next,
        next === 'no_show' ? 'Marked no-show by administrator' : 'Cancelled by administrator',
      )
      toast(`${booking.reference} updated to ${next.replace(/_/g, ' ')}`, 'success')
      await refresh()
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Unable to update status', 'error')
    }
  }

  return (
    <>
      <PageHeader title="Bookings" description="All carrier reservations across the warehouse." />
      <Card>
        <div className="space-y-4">
          <Tabs<'active' | 'all'>
            active={tab}
            onChange={setTab}
            items={[
              {
                value: 'active',
                label: 'Active',
                count: (data?.items ?? []).filter(
                  (b) => !['completed', 'cancelled', 'no_show'].includes(b.status),
                ).length,
              },
              { value: 'all', label: 'All', count: data?.total ?? 0 },
            ]}
          />
          <div className="flex flex-wrap gap-3">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reference, truck or driver..."
              className="max-w-xs"
              aria-label="Search bookings"
            />
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-48"
              aria-label="Filter by status"
            >
              <option value="">All statuses</option>
              {BOOKING_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {item.replace(/_/g, ' ')}
                </option>
              ))}
            </Select>
          </div>
          {loading ? (
            <Spinner />
          ) : (
            <BookingTable
              bookings={items}
              showDriver
              actions={(booking) => (
                <div className="flex items-center gap-1.5">
                  <OperationActions booking={booking} compact onUpdated={() => void refresh()} />
                  {['confirmed', 'checked_in', 'waiting'].includes(booking.status) && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-danger hover:bg-danger-soft hover:text-danger"
                      onClick={() => void updateStatus(booking, 'no_show')}
                    >
                      No-show
                    </Button>
                  )}
                  {!['completed', 'cancelled', 'no_show', 'in_progress', 'dock_assigned'].includes(
                    booking.status,
                  ) && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-danger hover:bg-danger-soft hover:text-danger"
                      onClick={() => void updateStatus(booking, 'cancelled')}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              )}
            />
          )}
        </div>
      </Card>

      <Card className="mt-6" title="Recent activity" subtitle="Latest reservation timestamps">
        {data && (
          <DataTable
            headers={['Reference', 'Driver', 'Status', 'Created']}
            empty={items.length === 0}
          >
            {items.slice(0, 5).map((booking) => (
              <tr key={booking.id}>
                <td className="mono text-[12.5px] font-medium text-ink">{booking.reference}</td>
                <td>{booking.driver_name}</td>
                <td>
                  <Badge value={booking.status} dot />
                </td>
                <td className="tabular text-xs text-muted">{formatDateTime(booking.created_at)}</td>
              </tr>
            ))}
          </DataTable>
        )}
      </Card>
    </>
  )
}
