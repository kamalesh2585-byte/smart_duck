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
import { Download } from 'lucide-react'
import { useLiveData } from '../../hooks/useLiveData'
import { api, downloadCsv } from '../../lib/api'
import { Button, Card, Field, Input, Spinner, StatCard } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { DataTable } from '../../components/ui'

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
          <Button variant="primary" onClick={() => downloadCsv(startDate, endDate)}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        }
      />
      <Card>
        <div className="flex flex-wrap items-end gap-4">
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
              <StatCard title="Arrivals" value={report.total_arrivals} />
              <StatCard title="Completed" value={report.completed_operations} tone="success" />
              <StatCard
                title="Cancelled / No-show"
                value={`${report.cancelled_bookings} / ${report.no_show_bookings}`}
                tone="warning"
              />
              <StatCard
                title="Avg. wait"
                value={`${report.average_wait_minutes} min`}
                tone="accent"
              />
              <StatCard title="Avg. loading" value={`${report.average_loading_minutes} min`} />
              <StatCard title="Avg. unloading" value={`${report.average_unloading_minutes} min`} />
            </div>
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <Card title="Daily bookings" subtitle="Bookings vs completed operations">
                <div className="h-72">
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
                        contentStyle={{
                          border: '1px solid #E2E6EB',
                          borderRadius: 6,
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar
                        dataKey="bookings"
                        name="Bookings"
                        fill="#356391"
                        radius={[2, 2, 0, 0]}
                      />
                      <Bar
                        dataKey="completed"
                        name="Completed"
                        fill="#2C7555"
                        radius={[2, 2, 0, 0]}
                      />
                      <Bar dataKey="no_show" name="No-show" fill="#AC4139" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
              <Card title="Dock utilisation" subtitle="Busy minutes per dock">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={report.dock_utilization}
                      margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid stroke="#E2E6EB" vertical={false} />
                      <XAxis dataKey="dock_number" tick={{ fontSize: 11, fill: '#667385' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#667385' }} />
                      <Tooltip
                        contentStyle={{
                          border: '1px solid #E2E6EB',
                          borderRadius: 6,
                          fontSize: 12,
                        }}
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
              </Card>
            </div>
            <Card className="mt-6" title="Dock breakdown">
              <DataTable
                headers={['Dock', 'Completed operations', 'Busy minutes', 'Utilisation']}
                empty={report.dock_utilization.length === 0}
              >
                {report.dock_utilization.map((dock) => (
                  <tr key={dock.dock_number}>
                    <td className="mono font-medium text-ink">{dock.dock_number}</td>
                    <td className="mono">{dock.completed_operations}</td>
                    <td className="mono">{dock.busy_minutes}</td>
                    <td className="mono">{dock.utilization_percent}%</td>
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
