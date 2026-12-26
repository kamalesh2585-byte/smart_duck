import { Link } from 'react-router-dom'
import { ArrowRight, CalendarPlus, Clock, ListOrdered, QrCode, Truck } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useLiveData } from '../../hooks/useLiveData'
import { api } from '../../lib/api'
import { formatDate, formatShortTime, formatWait, operationLabel } from '../../lib/format'
import { Badge, Button, Card, EmptyState, Progress, Spinner, StatCard } from '../../components/ui'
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
            <Link to="/driver/qr">
              <Button variant="secondary">
                <QrCode className="h-4 w-4" /> Check-in pass
              </Button>
            </Link>
            <Link to="/driver/book">
              <Button variant="primary">
                <CalendarPlus className="h-4 w-4" /> Book a slot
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
          tone={position && position.estimated_wait_minutes > 30 ? 'warning' : 'neutral'}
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
          subtitle="Updates automatically as docks open"
        >
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 flex-col items-center justify-center rounded-xl bg-accent-soft ring-1 ring-inset ring-blue-200/80">
                <span className="text-[10.5px] font-medium text-accent/80">Pos.</span>
                <span className="tabular text-2xl font-semibold leading-none text-accent">
                  #{position.position}
                </span>
              </div>
              <div>
                <p className="mono text-sm font-semibold text-ink">{position.booking_reference}</p>
                <p className="mt-1 text-xs text-muted">
                  {position.trucks_ahead} truck{position.trucks_ahead === 1 ? '' : 's'} ahead ·{' '}
                  {formatWait(position.estimated_wait_minutes)}
                </p>
                <Progress
                  value={Math.max(8, 100 - position.trucks_ahead * 18)}
                  tone="accent"
                  className="mt-2.5 w-48"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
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
        <Card className="mt-6 overflow-hidden" padded={false}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-subtle px-5 py-3.5">
            <div>
              <p className="text-[13.5px] font-semibold text-ink">Next appointment</p>
              <p className="text-xs text-muted">Present your QR pass at the gate on arrival</p>
            </div>
            <Badge value={next.status} dot />
          </div>
          <div className="grid gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="space-y-1.5">
              <p className="mono text-[16px] font-semibold tracking-tight text-ink">
                {next.reference}
              </p>
              <p className="tabular text-[13.5px] text-charcoal">
                {formatDate(next.slot_date)} · {formatShortTime(next.slot_start_time)} –{' '}
                {formatShortTime(next.slot_end_time)}{' '}
                <span className="text-muted">({next.warehouse_name})</span>
              </p>
              <p className="text-xs text-muted">
                <span className="mono text-charcoal">{next.truck_registration}</span> ·{' '}
                {operationLabel(next.operation_type)} · {next.goods_description}
              </p>
            </div>
            <div className="border-t border-dashed border-line-strong pt-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
              <Link to="/driver/qr">
                <Button variant="primary" className="w-full sm:w-auto">
                  <QrCode className="h-4 w-4" /> Show QR pass <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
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
