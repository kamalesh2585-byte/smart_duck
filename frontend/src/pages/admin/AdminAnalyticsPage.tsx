import { useState } from 'react'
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
import { Download, SlidersHorizontal } from 'lucide-react'
import { useLiveData } from '../../hooks/useLiveData'
import { api, downloadPdf } from '../../lib/api'
import {
  Button,
  Card,
  DataTable,
  Field,
  Input,
  Progress,
  Spinner,
  StatCard,
} from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'

const TOOLTIP_STYLE = {
  border: '1px solid #E6E8DF',
  borderRadius: 8,
  fontSize: 12,
  boxShadow: '0 8px 24px rgba(17, 24, 39, 0.08)',
}

function daysAgo(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date.toISOString().slice(0, 10)
}

export function AdminAnalyticsPage() {
  const [startDate, setStartDate] = useState(daysAgo(13))
  const [endDate, setEndDate] = useState(daysAgo(0))
  const {
    data: report,
    loading,
    error,
  } = useLiveData(() => api.analytics.report(startDate, endDate), [startDate, endDate])

  return (
    <>
      <PageHeader
        title="Analytics & reporting"
        description="Operational throughput, service times and dock utilisation."
        actions={
          <Button variant="primary" onClick={() => downloadPdf(startDate, endDate)}>
            <Download className="h-4 w-4" /> Export PDF
          </Button>
        }
      />
      <Card padded={false}>
        <div className="flex flex-wrap items-end gap-4 px-5 py-4">
          <span className="mb-2.5 flex items-center gap-1.5 text-xs font-medium text-muted">
            <SlidersHorizontal className="h-3.5 w-3.5" /> Reporting window
          </span>
          <Field labelText="From">
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-44"
            />
          </Field>
          <Field labelText="To">
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-44"
            />
          </Field>
        </div>
      </Card>
      {loading ? (
        <Spinner />
      ) : error ? (
        <p className="mt-6 text-sm text-danger">{error}</p>
      ) : (
        report && (
          <>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard title="Arrivals" value={report.total_arrivals} tone="accent" />
              <StatCard title="Completed" value={report.completed_operations} tone="success" />
              <StatCard
                title="Cancelled / No-show"
                value={`${report.cancelled_bookings} / ${report.no_show_bookings}`}
                tone="warning"
              />
              <StatCard
                title="Avg. wait"
                value={`${report.average_wait_minutes} min`}
                caption="From check-in to dock start"
              />
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <StatCard title="Avg. loading" value={`${report.average_loading_minutes} min`} />
              <StatCard title="Avg. unloading" value={`${report.average_unloading_minutes} min`} />
              <StatCard
                title="Completion rate"
                value={`${report.total_arrivals ? Math.round((report.completed_operations / report.total_arrivals) * 100) : 0}%`}
                tone="success"
                progress={
                  report.total_arrivals
                    ? (report.completed_operations / report.total_arrivals) * 100
                    : 0
                }
              />
            </div>
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <Card title="Daily bookings" subtitle="Bookings vs completed operations">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={report.daily_trends}
                      margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                      barGap={3}
                    >
                      <CartesianGrid stroke="#EFF1E9" vertical={false} />
                      <XAxis
                        dataKey="date"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#737B6B' }}
                        tickFormatter={(v: string) => v.slice(5)}
                      />
                      <YAxis
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#737B6B' }}
                      />
                      <Tooltip cursor={{ fill: '#F5F5F0' }} contentStyle={TOOLTIP_STYLE} />
                      <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                      <Bar
                        isAnimationActive={false}
                        dataKey="bookings"
                        name="Bookings"
                        fill="#C64B16"
                        radius={[3, 3, 0, 0]}
                        maxBarSize={24}
                      />
                      <Bar
                        isAnimationActive={false}
                        dataKey="completed"
                        name="Completed"
                        fill="#0F7A52"
                        radius={[3, 3, 0, 0]}
                        maxBarSize={24}
                      />
                      <Bar
                        isAnimationActive={false}
                        dataKey="no_show"
                        name="No-show"
                        fill="#B91C1C"
                        radius={[3, 3, 0, 0]}
                        maxBarSize={24}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
              <Card title="Dock utilisation" subtitle="Busy minutes per dock">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={report.dock_utilization}
                      margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid stroke="#EFF1E9" vertical={false} />
                      <XAxis
                        dataKey="dock_number"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#737B6B' }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#737B6B' }}
                      />
                      <Tooltip cursor={{ fill: '#F5F5F0' }} contentStyle={TOOLTIP_STYLE} />
                      <Bar
                        isAnimationActive={false}
                        dataKey="busy_minutes"
                        name="Busy minutes"
                        fill="#374151"
                        radius={[3, 3, 0, 0]}
                        maxBarSize={36}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
            <Card className="mt-6" title="Dock breakdown" subtitle="Per-bay workload summary">
              <DataTable
                headers={['Dock', 'Completed operations', 'Busy minutes', 'Utilisation']}
                empty={report.dock_utilization.length === 0}
              >
                {report.dock_utilization.map((dock) => (
                  <tr key={dock.dock_number}>
                    <td className="mono font-medium text-ink">{dock.dock_number}</td>
                    <td className="tabular">{dock.completed_operations}</td>
                    <td className="tabular">{dock.busy_minutes}</td>
                    <td>
                      <div className="flex items-center gap-3">
                        <Progress value={dock.utilization_percent} className="w-28" />
                        <span className="tabular w-10 text-right font-medium text-ink">
                          {dock.utilization_percent}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </DataTable>
            </Card>
          </>
        )
      )}
    </>
  )
}
