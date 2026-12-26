import { Badge, Card, Spinner, StatCard } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { QueueSummary, QueueView } from '../../components/domain/QueueView'
import { useLiveData } from '../../hooks/useLiveData'
import { api } from '../../lib/api'
import { formatWait } from '../../lib/format'

export function DriverQueuePage() {
  const { data: position, loading: positionLoading } = useLiveData(() => api.queue.me(), [])
  const { data: queue, loading } = useLiveData(() => api.queue.list(), [])

  return (
    <>
      <PageHeader
        title="Live queue"
        description="Position and wait estimates update in real time as docks become free."
      />
      {positionLoading ? (
        <Spinner />
      ) : position ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Your position"
            value={`#${position.position}`}
            caption={position.booking_reference}
            tone="accent"
          />
          <StatCard title="Trucks ahead" value={position.trucks_ahead} />
          <StatCard title="Estimated wait" value={formatWait(position.estimated_wait_minutes)} />
          <StatCard
            title="Assigned dock"
            value={position.assigned_dock ?? 'Pending'}
            tone={position.assigned_dock ? 'success' : 'warning'}
          />
        </div>
      ) : (
        <Card>
          <p className="text-[13.5px] text-muted">
            You are not currently in an active queue. Check in with your QR pass at the gate to
            join.
          </p>
        </Card>
      )}
      <Card
        className="mt-6"
        title="Warehouse queue"
        subtitle="Ordered by priority, then arrival time"
      >
        {loading ? (
          <Spinner />
        ) : (
          <div className="space-y-4">
            {queue && <QueueSummary entries={queue} />}
            <QueueView entries={queue ?? []} />
          </div>
        )}
      </Card>
      {position && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>Current status:</span>
          <Badge value={position.status} dot />
          <span>· Last updated {new Date(position.last_updated).toLocaleTimeString()}</span>
        </div>
      )}
    </>
  )
}
