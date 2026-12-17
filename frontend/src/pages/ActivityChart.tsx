import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { DashboardData } from '../api'

export default function ActivityChart({ data }: { data: DashboardData['activity'] }) {
  return <>
    <div className="chart" role="img" aria-label="Daily counts of passed and failed simulation verifications">
      <ResponsiveContainer width="100%" height={175}>
        <BarChart data={data}>
          <XAxis dataKey="day" tickFormatter={(day: string) => day.slice(5)} tick={{ fill: '#a6afc4', fontSize: 12 }} />
          <YAxis allowDecimals={false} tick={{ fill: '#a6afc4', fontSize: 12 }} width={25} />
          <Tooltip cursor={{ fill: '#202b44' }} contentStyle={{ background: '#18223a', border: '1px solid #333e55', borderRadius: 8 }} />
          <Bar dataKey="passed" fill="#58cda4" maxBarSize={34} isAnimationActive={false} />
          <Bar dataKey="failed" fill="#f08a9b" maxBarSize={34} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
    <div className="legend"><span><i className="dot green" />Passed</span><span><i className="dot red" />Failed</span></div>
  </>
}
