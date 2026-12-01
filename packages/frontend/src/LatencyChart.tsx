import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Metric } from './api';

type LatencyChartProps = {
  isDark: boolean;
  metrics: Metric[];
};

function LatencyChart({ isDark, metrics }: LatencyChartProps) {
  const bucketMs = 3 * 60 * 60 * 1000;
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  const buckets = new Map<number, number[]>();

  for (const metric of metrics) {
    const checkedAt = new Date(metric.checkedAt).getTime();
    if (
      !metric.available ||
      metric.responseTimeMs === null ||
      checkedAt < cutoff
    ) {
      continue;
    }

    const bucket = Math.floor(checkedAt / bucketMs) * bucketMs;
    const values = buckets.get(bucket) ?? [];
    values.push(metric.responseTimeMs);
    buckets.set(bucket, values);
  }

  const data = [...buckets.entries()]
    .sort(([left], [right]) => left - right)
    .map(([bucket, values]) => ({
      time: new Intl.DateTimeFormat('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(bucket)),
      latency: Math.round(
        values.reduce((total, value) => total + value, 0) / values.length,
      ),
    }));

  if (data.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center text-center">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Ainda não há histórico de latência
        </p>
        <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
          Os dados do gráfico aparecem após as primeiras verificações dos
          serviços.
        </p>
      </div>
    );
  }

  return (
    <ResponsiveContainer height="100%" width="100%">
      <LineChart
        accessibilityLayer
        data={data}
        margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
      >
        <CartesianGrid
          stroke={isDark ? '#1e293b' : '#e2e8f0'}
          strokeDasharray="4 5"
          vertical={false}
        />
        <XAxis
          axisLine={false}
          dataKey="time"
          tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }}
          tickLine={false}
          tickMargin={12}
        />
        <YAxis
          axisLine={false}
          tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }}
          tickLine={false}
          tickMargin={8}
          tickFormatter={(value: number) => `${value} ms`}
          domain={[0, 'auto']}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: isDark ? '#0f172a' : '#ffffff',
            border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`,
            borderRadius: '12px',
            color: isDark ? '#e2e8f0' : '#0f172a',
            fontSize: '12px',
          }}
          formatter={(value) => [`${value} ms`, 'Latência média']}
          labelStyle={{
            color: isDark ? '#94a3b8' : '#64748b',
            marginBottom: '4px',
          }}
        />
        <Line
          activeDot={{ r: 5, strokeWidth: 0 }}
          connectNulls
          dataKey="latency"
          dot={false}
          name="Latência média"
          stroke="#0ea5e9"
          strokeWidth={2.5}
          type="monotone"
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export default LatencyChart;
