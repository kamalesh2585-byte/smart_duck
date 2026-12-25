import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CalendarDays, ClipboardCheck, Clock, Layers, ScanLine, Users } from 'lucide-react'
import { useLiveData } from '../../hooks/useLiveData'
import { api } from '../../lib/api'
import { Button, Card, Spinner, StatCard } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { QueueSummary, QueueView } from '../../components/domain/QueueView'

export function AdminDashboard() {
  const { data: overview } = useLiveData(() => api.analytics.overview(), [])
  const { data: report } = useLiveData(() => api.analytics.report(), [])
  const { data: queue, loading } = useLiveData(() => api.queue.list(), [])
  const { data: users } = useLiveData(() => api.users.list({ page_size: 1 }), [])

  return (
    <>
      <PageHeader
        title="Operations overview"
        description="Today's warehouse throughput, dock utilisation and live queue."
        actions={
          <>
            <Link to="/admin/analytics">
              <Button variant="secondary">
                <CalendarDays className="h-4 w-4" /> Analytics
              </Button>
            </Link>
            <Link to="/admin/verify">
              <Button variant="primary">
                <ScanLine className="h-4 w-4" /> QR verification
              </Button>
            </Link>
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Bookings today"
          value={overview?.total_bookings_today ?? 0}
          caption={`${overview?.confirmed_bookings ?? 0} confirmed`}
          icon={<CalendarDays className="h-4 w-4" />}
          tone="accent"
        />
        <StatCard
          title="Waiting trucks"
          value={overview?.waiting_trucks ?? 0}
          caption={`${overview?.delayed_trucks ?? 0} delayed`}
          icon={<Clock className="h-4 w-4" />}
          tone="warning"
        />
        <StatCard
          title="Completed today"
          value={overview?.completed_operations ?? 0}
          caption={`${overview?.active_loading ?? 0} loading · ${overview?.active_unloading ?? 0} unloading`}
          icon={<ClipboardCheck className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          title="Docks"
          value={overview?.available_docks ?? 0}
          caption={`${overview?.occupied_docks ?? 0} occupied · ${overview?.maintenance_docks ?? 0} maintenance`}
          icon={<Layers className="h-4 w-4" />}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Booking volume" subtitle="Last 7 days by outcome">
          {report ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={report.daily_trends}
                  margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                >
                  <CartesianGrid stroke="#E2E6EB" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: '#667385' }}
                    tickFormatter={(v: string) => v.slice(5)}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#667385' }} />
                  <Tooltip
                    contentStyle={{ border: '1px solid #E2E6EB', borderRadius: 6, fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="bookings" name="Bookings" fill="#356391" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="completed" name="Completed" fill="#2C7555" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Spinner />
          )}
        </Card>
        <Card title="Dock utilisation" subtitle="Busy minutes in the reporting window">
          {report ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={report.dock_utilization}
                  margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                >
                  <CartesianGrid stroke="#E2E6EB" vertical={false} />
                  <XAxis dataKey="dock_number" tick={{ fontSize: 11, fill: '#667385' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#667385' }} />
                  <Tooltip
                    contentStyle={{ border: '1px solid #E2E6EB', borderRadius: 6, fontSize: 12 }}
                  />
                  <Bar
                    dataKey="busy_minutes"
                    name="Busy minutes"
                    fill="#2C3645"
                    radius={[2, 2, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Spinner />
          )}
        </Card>
      </div>

      <Card
        className="mt-6"
        title="Live queue"
        action={
          <Link to="/admin/queue" className="text-xs font-medium text-accent hover:underline">
            Manage queue
          </Link>
        }
      >
        {loading ? (
          <Spinner />
        ) : (
          <div className="space-y-4">
            {queue && <QueueSummary entries={queue} />}
            <QueueView entries={(queue ?? []).slice(0, 6)} />
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link to="/admin/bookings" className="card p-4 hover:border-accent">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Bookings</p>
          <p className="mt-1 text-sm font-medium text-ink">Review, cancel and mark no-show →</p>
        </Link>
        <Link to="/admin/users" className="card p-4 hover:border-accent">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            <Users className="h-3.5 w-3.5" /> Users
          </p>
          <p className="mt-1 text-sm font-medium text-ink">
            {users?.total ?? 0} accounts · manage roles →
          </p>
        </Link>
        <Link to="/admin/audit" className="card p-4 hover:border-accent">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Audit trail</p>
          <p className="mt-1 text-sm font-medium text-ink">Every check-in and override logged →</p>
        </Link>
      </div>
    </>
  )
}
