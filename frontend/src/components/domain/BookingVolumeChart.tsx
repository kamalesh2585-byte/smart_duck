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
import type { AnalyticsReport } from '../../types'

export default function BookingVolumeChart({ data }: { data: AnalyticsReport['daily_trends'] }) {
  return (
    <div className="h-[272px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barGap={4}>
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
          <Tooltip
            cursor={{ fill: '#F5F5F0' }}
            contentStyle={{
              border: '1px solid #E6E8DF',
              borderRadius: 8,
              fontSize: 12,
              boxShadow: '0 8px 24px rgba(17, 24, 39, 0.08)',
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
          <Bar
            isAnimationActive={false}
            dataKey="bookings"
            name="Bookings"
            fill="#C64B16"
            radius={[3, 3, 0, 0]}
            maxBarSize={28}
          />
          <Bar
            isAnimationActive={false}
            dataKey="completed"
            name="Completed"
            fill="#0F7A52"
            radius={[3, 3, 0, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
