import { Link } from 'react-router-dom'
import { ArrowUpRight, ClipboardCheck, Clock, Layers, ScanLine, Truck } from 'lucide-react'
import { useLiveData } from '../../hooks/useLiveData'
import { api } from '../../lib/api'
import { Button, Card, Spinner, StatCard } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { BookingTable } from '../../components/domain/BookingTable'
import { OperationActions } from '../../components/domain/OperationActions'
import { QueueSummary, QueueView } from '../../components/domain/QueueView'

export function StaffDashboard() {
  const { data: overview } = useLiveData(() => api.analytics.overview(), [])
  const { data: queue, loading, refresh: refreshQueue } = useLiveData(() => api.queue.list(), [])
  const { data: bookings, refresh: refreshBookings } = useLiveData(
    () => api.bookings.list({ page_size: 100 }),
    [],
  )
  const refreshAll = () => {
    void refreshQueue()
    void refreshBookings()
  }

  const attention = (bookings?.items ?? []).filter((b) =>
    ['confirmed', 'arrived', 'checked_in', 'waiting', 'dock_assigned', 'in_progress'].includes(
      b.status,
    ),
  )

  return (
    <>
      <PageHeader
        title="Operations console"
        description="Live dock assignments, check-ins and queue progression."
        actions={
          <>
            <Link to="/staff/docks">
              <Button variant="secondary">
                <Layers className="h-4 w-4" /> Dock board
              </Button>
            </Link>
            <Link to="/staff/verify">
              <Button variant="primary">
                <ScanLine className="h-4 w-4" /> QR check-in
              </Button>
            </Link>
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Waiting trucks"
          value={overview?.waiting_trucks ?? 0}
          icon={<Clock className="h-4 w-4" />}
          tone="warning"
        />
        <StatCard
          title="Loading / Unloading"
          value={`${overview?.active_loading ?? 0} / ${overview?.active_unloading ?? 0}`}
          icon={<Truck className="h-4 w-4" />}
          tone="accent"
        />
        <StatCard
          title="Available docks"
          value={overview?.available_docks ?? 0}
          caption={`${overview?.occupied_docks ?? 0} occupied · ${overview?.maintenance_docks ?? 0} maintenance`}
          icon={<Layers className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          title="Completed today"
          value={overview?.completed_operations ?? 0}
          icon={<ClipboardCheck className="h-4 w-4" />}
        />
      </div>

      <Card
        className="mt-6"
        title="Live queue"
        subtitle="Ordered by priority and arrival time"
        action={
          <Link
            to="/staff/queue"
            className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
          >
            Manage queue <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        }
      >
        {loading ? (
          <Spinner />
        ) : (
          <div className="space-y-4">
            {queue && <QueueSummary entries={queue} />}
            <QueueView entries={(queue ?? []).slice(0, 8)} />
          </div>
        )}
      </Card>

      <Card
        className="mt-6"
        title="Active bookings"
        subtitle="Check in, start and complete operations"
        action={
          <Link
            to="/staff/queue"
            className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
          >
            All active <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        }
      >
        <BookingTable
          bookings={attention.slice(0, 10)}
          showDriver
          actions={(booking) => (
            <OperationActions booking={booking} compact onUpdated={refreshAll} />
          )}
        />
      </Card>
    </>
  )
}
