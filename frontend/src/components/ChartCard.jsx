import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

export default function ChartCard({ chartType = 'line', data = [], xKey, yKey, height = 280 }) {
  if (!data || data.length === 0 || !xKey || !yKey) {
    return (
      <div
        className="flex items-center justify-center rounded-md border border-dashed border-zinc-800 bg-zinc-950/60 text-sm text-zinc-500"
        style={{ height }}
      >
        No data to display.
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        {chartType === 'bar' ? (
          <BarChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
            <XAxis dataKey={xKey} stroke="#71717a" fontSize={11} tickLine={false} />
            <YAxis stroke="#71717a" fontSize={11} tickLine={false} width={64} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#18181b',
                border: '1px solid #3f3f46',
                borderRadius: '6px',
                fontSize: '12px',
                color: '#f4f4f5',
              }}
            />
            <Bar dataKey={yKey} fill="#e4e4e7" radius={[3, 3, 0, 0]} />
          </BarChart>
        ) : (
          <LineChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
            <XAxis dataKey={xKey} stroke="#71717a" fontSize={11} tickLine={false} />
            <YAxis stroke="#71717a" fontSize={11} tickLine={false} width={64} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#18181b',
                border: '1px solid #3f3f46',
                borderRadius: '6px',
                fontSize: '12px',
                color: '#f4f4f5',
              }}
            />
            <Line
              type="monotone"
              dataKey={yKey}
              stroke="#e4e4e7"
              strokeWidth={2}
              dot={data.length <= 40 ? { r: 2.5, fill: '#e4e4e7' } : false}
              activeDot={{ r: 4 }}
            />
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
