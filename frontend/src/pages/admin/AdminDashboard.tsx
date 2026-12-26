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
import {
  ArrowUpRight,
  CalendarDays,
  ClipboardCheck,
  Clock,
  Layers,
  ScanLine,
  ScrollText,
  Users,
} from 'lucide-react'
import { useLiveData } from '../../hooks/useLiveData'
import { api } from '../../lib/api'
import { Button, Card, Progress, Spinner, StatCard } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { QueueSummary, QueueView } from '../../components/domain/QueueView'
import type { DockStatus } from '../../types'

const STATUS_BAR: Record<DockStatus, string> = {
  available: 'bg-success',
  occupied: 'bg-accent',
  reserved: 'bg-amber-500',
  maintenance: 'bg-amber-300',
  disabled: 'bg-gray-300',
}

function QuickLink({
  to,
  icon,
  title,
  detail,
}: {
  to: string
  icon: React.ReactNode
  title: string
  detail: string
}) {
  return (
    <Link
      to={to}
      className="card group flex items-center gap-3.5 p-4 transition-all duration-150 hover:border-gray-300 hover:shadow-card-hover"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-subtle text-charcoal ring-1 ring-inset ring-line transition-colors group-hover:bg-accent-soft group-hover:text-accent group-hover:ring-blue-200/80">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-semibold text-ink">{title}</p>
        <p className="mt-0.5 truncate text-xs text-muted">{detail}</p>
      </div>
      <ArrowUpRight className="h-4 w-4 shrink-0 text-gray-300 transition-colors group-hover:text-accent" />
    </Link>
  )
}

export function AdminDashboard() {
  const { data: overview } = useLiveData(() => api.analytics.overview(), [])
  const { data: report } = useLiveData(() => api.analytics.report(), [])
  const { data: queue, loading } = useLiveData(() => api.queue.list(), [])
  const { data: users } = useLiveData(() => api.users.list({ page_size: 1 }), [])
  const { data: docks } = useLiveData(() => api.docks.list(), [])

  const allDocks = docks ?? []
  const dockCounts = allDocks.reduce<Record<string, number>>((acc, dock) => {
    acc[dock.status] = (acc[dock.status] ?? 0) + 1
    return acc
  }, {})
  const dockTotal = Math.max(allDocks.length, 1)
  const dockRows: { status: DockStatus; label: string; count: number }[] = [
    { status: 'occupied', label: 'Occupied', count: dockCounts.occupied ?? 0 },
    { status: 'available', label: 'Available', count: dockCounts.available ?? 0 },
    { status: 'reserved', label: 'Reserved', count: dockCounts.reserved ?? 0 },
    { status: 'maintenance', label: 'Maintenance', count: dockCounts.maintenance ?? 0 },
    { status: 'disabled', label: 'Disabled', count: dockCounts.disabled ?? 0 },
  ]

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
          caption={`${overview?.confirmed_bookings ?? 0} confirmed appointments`}
          icon={<CalendarDays className="h-4 w-4" />}
          tone="accent"
        />
        <StatCard
          title="Waiting trucks"
          value={overview?.waiting_trucks ?? 0}
          caption={`${overview?.delayed_trucks ?? 0} delayed beyond window`}
          icon={<Clock className="h-4 w-4" />}
          tone={overview?.waiting_trucks ? 'warning' : 'neutral'}
        />
        <StatCard
          title="Completed today"
          value={overview?.completed_operations ?? 0}
          caption={`${overview?.active_loading ?? 0} loading · ${overview?.active_unloading ?? 0} unloading`}
          icon={<ClipboardCheck className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          title="Docks available"
          value={overview?.available_docks ?? 0}
          caption={`${overview?.occupied_docks ?? 0} occupied · ${overview?.maintenance_docks ?? 0} maintenance`}
          icon={<Layers className="h-4 w-4" />}
          progress={((overview?.available_docks ?? 0) / Math.max(dockTotal, 1)) * 100}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Booking volume" subtitle="Last 7 days by outcome">
          {report ? (
            <div className="h-[272px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={report.daily_trends}
                  margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                  barGap={4}
                >
                  <CartesianGrid stroke="#F1F3F5" vertical={false} />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: '#6B7280' }}
                    tickFormatter={(v: string) => v.slice(5)}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: '#6B7280' }}
                  />
                  <Tooltip
                    cursor={{ fill: '#F6F7F9' }}
                    contentStyle={{
                      border: '1px solid #E5E7EB',
                      borderRadius: 8,
                      fontSize: 12,
                      boxShadow: '0 8px 24px rgba(17, 24, 39, 0.08)',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                  <Bar
                    dataKey="bookings"
                    name="Bookings"
                    fill="#1A56DB"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="completed"
                    name="Completed"
                    fill="#0F7A52"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Spinner />
          )}
        </Card>

        <Card title="Dock occupancy" subtitle={`${allDocks.length} bays configured`}>
          <div className="mb-5 grid grid-cols-5 gap-2">
            {allDocks.map((dock) => (
              <div
                key={dock.id}
                title={`Dock ${dock.dock_number} · ${dock.status}`}
                className="flex flex-col items-center gap-1.5 rounded-md border border-line bg-subtle p-2"
              >
                <span className={`h-6 w-full rounded-[3px] ${STATUS_BAR[dock.status]}`} />
                <span className="mono text-[10px] font-medium text-charcoal">
                  {dock.dock_number}
                </span>
              </div>
            ))}
          </div>
          <div className="space-y-3 border-t border-line pt-4">
            {dockRows
              .filter(
                (row) => row.count > 0 || row.status === 'available' || row.status === 'occupied',
              )
              .map((row) => (
                <div key={row.status}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-charcoal">
                      <span className={`h-2 w-2 rounded-full ${STATUS_BAR[row.status]}`} />
                      {row.label}
                    </span>
                    <span className="tabular font-semibold text-ink">{row.count}</span>
                  </div>
                  <Progress
                    value={(row.count / dockTotal) * 100}
                    tone={
                      row.status === 'occupied'
                        ? 'accent'
                        : row.status === 'available'
                          ? 'success'
                          : 'warning'
                    }
                  />
                </div>
              ))}
          </div>
          <Link
            to="/admin/docks"
            className="mt-5 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
          >
            Manage docks <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </Card>
      </div>

      <Card
        className="mt-6"
        title="Live queue"
        subtitle="Checked-in trucks ordered by priority and arrival"
        action={
          <Link
            to="/admin/queue"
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
            <QueueView entries={(queue ?? []).slice(0, 6)} />
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <QuickLink
          to="/admin/bookings"
          icon={<CalendarDays className="h-4 w-4" />}
          title="Bookings"
          detail="Review, cancel and mark no-show"
        />
        <QuickLink
          to="/admin/users"
          icon={<Users className="h-4 w-4" />}
          title="Users"
          detail={`${users?.total ?? 0} accounts · manage roles`}
        />
        <QuickLink
          to="/admin/audit"
          icon={<ScrollText className="h-4 w-4" />}
          title="Audit trail"
          detail="Every check-in and override logged"
        />
      </div>
    </>
  )
}
