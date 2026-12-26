import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarPlus, QrCode } from 'lucide-react'
import { useLiveData } from '../../hooks/useLiveData'
import { useToast } from '../../context/ToastContext'
import { api, ApiError } from '../../lib/api'
import { BOOKING_STATUSES } from '../../lib/constants'
import { Button, Card, Input, Modal, Select, Spinner, Tabs } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { BookingTable } from '../../components/domain/BookingTable'
import type { Booking } from '../../types'

type FilterTab = 'active' | 'completed' | 'all'

export function DriverBookingsPage() {
  const { toast } = useToast()
  const [tab, setTab] = useState<FilterTab>('active')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const { data, loading, refresh } = useLiveData(
    () =>
      api.bookings.list({
        search: search || undefined,
        status: status || undefined,
        page_size: 100,
      }),
    [search, status],
  )
  const all = data?.items ?? []
  const visible = all.filter((booking) => {
    if (tab === 'active') return !['completed', 'cancelled', 'no_show'].includes(booking.status)
    if (tab === 'completed') return ['completed', 'cancelled', 'no_show'].includes(booking.status)
    return true
  })

  const submitCancel = async () => {
    if (!cancelTarget) return
    setBusy(true)
    try {
      await api.bookings.cancel(cancelTarget.id, reason || undefined)
      toast(`Booking ${cancelTarget.reference} cancelled`, 'success')
      setCancelTarget(null)
      setReason('')
      await refresh()
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Unable to cancel booking', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title="My bookings"
        description="All your slot reservations and their live status."
        actions={
          <Link to="/driver/book">
            <Button variant="primary">
              <CalendarPlus className="h-4 w-4" /> Book a slot
            </Button>
          </Link>
        }
      />
      <Card>
        <div className="space-y-4">
          <Tabs<FilterTab>
            active={tab}
            onChange={setTab}
            items={[
              {
                value: 'active',
                label: 'Active',
                count: all.filter((b) => !['completed', 'cancelled', 'no_show'].includes(b.status))
                  .length,
              },
              {
                value: 'completed',
                label: 'History',
                count: all.filter((b) => ['completed', 'cancelled', 'no_show'].includes(b.status))
                  .length,
              },
              { value: 'all', label: 'All', count: all.length },
            ]}
          />
          <div className="flex flex-wrap gap-3">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search reference or truck..."
              className="max-w-xs"
              aria-label="Search bookings"
            />
            <Select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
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
              bookings={visible}
              actions={(booking) => (
                <div className="flex items-center gap-3">
                  {booking.has_qr && (
                    <Link
                      to="/driver/qr"
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                    >
                      <QrCode className="h-3.5 w-3.5" /> QR
                    </Link>
                  )}
                  {!['completed', 'cancelled', 'no_show', 'in_progress', 'dock_assigned'].includes(
                    booking.status,
                  ) && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(booking)}
                      className="text-xs font-medium text-danger hover:underline"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              )}
            />
          )}
        </div>
      </Card>

      <Modal
        open={cancelTarget !== null}
        title={`Cancel booking ${cancelTarget?.reference ?? ''}`}
        onClose={() => setCancelTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelTarget(null)}>
              Keep booking
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void submitCancel()}>
              Confirm cancellation
            </Button>
          </>
        }
      >
        <p className="text-[13.5px] leading-relaxed text-charcoal">
          Cancelling releases the booked slot capacity and invalidates the QR check-in pass. This
          cannot be undone.
        </p>
        <div className="mt-4">
          <label className="label" htmlFor="cancel-reason">
            Reason (optional)
          </label>
          <Input
            id="cancel-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Delivery rescheduled"
          />
        </div>
      </Modal>
    </>
  )
}
