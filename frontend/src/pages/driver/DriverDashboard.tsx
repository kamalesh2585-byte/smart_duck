import { Link } from 'react-router-dom'
import { ArrowRight, CalendarPlus, Clock, ListOrdered, QrCode, Truck } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useLiveData } from '../../hooks/useLiveData'
import { api } from '../../lib/api'
import { formatDate, formatShortTime, formatWait } from '../../lib/format'
import { Badge, Button, Card, EmptyState, Spinner, StatCard } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { BookingTable } from '../../components/domain/BookingTable'

export function DriverDashboard() {
  const { user } = useAuth()
  const { data: bookings, loading } = useLiveData(() => api.bookings.list({ page_size: 100 }), [])
  const { data: position } = useLiveData(() => api.queue.me(), [])

  const myBookings = bookings?.items ?? []
  const active = myBookings.filter((b) => !['cancelled', 'completed', 'no_show'].includes(b.status))
  const upcoming = active
    .filter((b) => !b.checked_in_at)
    .sort(
      (a, b) =>
        a.slot_date.localeCompare(b.slot_date) ||
        a.slot_start_time.localeCompare(b.slot_start_time),
    )
  const next = upcoming[0]

  return (
    <>
      <PageHeader
        title={`Good day, ${user?.full_name.split(' ')[0] ?? 'Driver'}`}
        description="Manage your appointments, check-in pass and live queue position."
        actions={
          <>
            <Link to="/driver/book">
              <Button variant="primary">
                <CalendarPlus className="h-4 w-4" /> Book a slot
              </Button>
            </Link>
            <Link to="/driver/qr">
              <Button variant="secondary">
                <QrCode className="h-4 w-4" /> Check-in pass
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active bookings"
          value={active.length}
          icon={<Truck className="h-4 w-4" />}
          tone="accent"
        />
        <StatCard
          title="Queue position"
          value={position ? `#${position.position}` : '—'}
          caption={position?.booking_reference}
          icon={<ListOrdered className="h-4 w-4" />}
        />
        <StatCard
          title="Estimated wait"
          value={position ? formatWait(position.estimated_wait_minutes) : '—'}
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          title="Assigned dock"
          value={position?.assigned_dock ?? next?.dock_number ?? '—'}
          icon={<Truck className="h-4 w-4" />}
          tone="success"
        />
      </div>

      {position && (
        <Card
          className="mt-6"
          title="Live queue status"
          subtitle="Updates automatically over WebSocket"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="mono flex h-14 w-14 items-center justify-center rounded-md border border-accent/20 bg-accent-soft text-2xl font-semibold text-accent">
                #{position.position}
              </div>
              <div>
                <p className="text-sm font-semibold text-ink">{position.booking_reference}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {position.trucks_ahead} truck{position.trucks_ahead === 1 ? '' : 's'} ahead ·{' '}
                  {formatWait(position.estimated_wait_minutes)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge value={position.status} dot />
              {position.assigned_dock && (
                <Badge value="dock_assigned" text={`Dock ${position.assigned_dock}`} />
              )}
              <Link to="/driver/queue" className="text-xs font-medium text-accent hover:underline">
                View full queue →
              </Link>
            </div>
          </div>
        </Card>
      )}

      {next && (
        <Card
          className="mt-6"
          title="Next appointment"
          subtitle="Present your QR pass at the gate on arrival"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 text-sm">
              <p className="mono font-semibold text-ink">{next.reference}</p>
              <p className="text-charcoal">
                {formatDate(next.slot_date)} · {formatShortTime(next.slot_start_time)} –{' '}
                {formatShortTime(next.slot_end_time)} ({next.warehouse_name})
              </p>
              <p className="text-xs text-muted">
                {next.truck_registration} · {next.operation_type} · {next.goods_description}
              </p>
            </div>
            <Link to="/driver/qr">
              <Button variant="primary" size="sm">
                <QrCode className="h-3.5 w-3.5" /> Show QR pass{' '}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </Card>
      )}

      <Card
        className="mt-6"
        title="Recent bookings"
        action={
          <Link to="/driver/bookings" className="text-xs font-medium text-accent hover:underline">
            View all
          </Link>
        }
      >
        {loading ? (
          <Spinner />
        ) : (
          <BookingTable
            bookings={myBookings.slice(0, 6)}
            actions={(booking) =>
              booking.has_qr ? (
                <Link to="/driver/qr" className="text-xs font-medium text-accent hover:underline">
                  QR pass
                </Link>
              ) : (
                <span className="text-xs text-muted">—</span>
              )
            }
          />
        )}
        {!loading && myBookings.length === 0 && (
          <EmptyState
            title="No bookings yet"
            description="Reserve your first slot to get started."
          />
        )}
      </Card>
    </>
  )
}
