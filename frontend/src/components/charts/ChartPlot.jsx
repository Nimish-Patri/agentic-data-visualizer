import { useId } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { getChartColors } from '../../lib/theme';
import { useTheme } from '../../lib/useTheme';
import { formatAxisTick } from '../../lib/format';
import ChartTooltip from './ChartTooltip';

const PIE_PALETTE_DARK = ['#10B981', '#38BDF8', '#34D399', '#0EA5E9', '#14B8A6', '#6EE7B7', '#7DD3FC', '#059669'];
const PIE_PALETTE_LIGHT = ['#059669', '#0284C7', '#10B981', '#0369A1', '#0D9488', '#34D399', '#38BDF8', '#047857'];

export default function ChartPlot({
  chartType = 'line',
  data = [],
  xKey,
  yKey,
  height = 320,
}) {
  const { theme } = useTheme();
  const colors = getChartColors(theme);
  const pieColors = theme === 'light' ? PIE_PALETTE_LIGHT : PIE_PALETTE_DARK;
  const uid = useId().replace(/:/g, '');
  const areaGradientId = `fb-area-${uid}`;
  const barGradientId = `fb-bar-${uid}`;
  const hBarGradientId = `fb-hbar-${uid}`;

  const hasValidKeys =
    Array.isArray(data) &&
    data.length > 0 &&
    Boolean(xKey) &&
    Boolean(yKey) &&
    Object.prototype.hasOwnProperty.call(data[0], xKey) &&
    Object.prototype.hasOwnProperty.call(data[0], yKey);

  const fillHeight = height === '100%';

  if (!hasValidKeys) {
    return (
      <div
        className={`flex w-full min-w-0 flex-col items-center justify-center rounded-lg border border-dashed border-line bg-canvas/60 px-6 text-center ${
          fillHeight ? 'h-full min-h-[140px]' : ''
        }`}
        style={fillHeight ? undefined : { height }}
      >
        <p className="text-sm font-medium text-ink-muted">No chart data to display</p>
        <p className="mt-1 text-xs text-ink-muted/80">
          Run a query that returns at least two columns and one row.
        </p>
      </div>
    );
  }

  const axisStyle = {
    fill: colors.axis,
    fontSize: 12,
    fontFamily: 'JetBrains Mono, ui-monospace, SFMono-Regular, monospace',
  };

  const renderChart = () => {
    if (chartType === 'bar') {
      return (
        <BarChart data={data} margin={{ top: 12, right: 16, left: 4, bottom: 8 }}>
          <defs>
            <linearGradient id={barGradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colors.accentLight} stopOpacity={1} />
              <stop offset="100%" stopColor={colors.accentDeep} stopOpacity={0.82} />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            strokeDasharray="3 3"
            stroke={colors.grid}
            strokeOpacity={0.75}
          />
          <XAxis
            dataKey={xKey}
            tick={axisStyle}
            axisLine={{ stroke: colors.grid }}
            tickLine={false}
            tickMargin={8}
            minTickGap={28}
          />
          <YAxis
            tick={axisStyle}
            axisLine={false}
            tickLine={false}
            width={72}
            domain={[0, 'auto']}
            tickFormatter={(value) => formatAxisTick(value, yKey)}
          />
          <Tooltip
            cursor={{ fill: colors.cursorBar }}
            content={<ChartTooltip yKey={yKey} />}
          />
          <Bar
            dataKey={yKey}
            fill={`url(#${barGradientId})`}
            radius={[5, 5, 0, 0]}
            maxBarSize={48}
          />
        </BarChart>
      );
    }

    if (chartType === 'horizontal_bar') {
      return (
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 12, right: 20, left: 8, bottom: 8 }}
        >
          <defs>
            <linearGradient id={hBarGradientId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={colors.accentDeep} stopOpacity={0.85} />
              <stop offset="100%" stopColor={colors.accentLight} stopOpacity={1} />
            </linearGradient>
          </defs>
          <CartesianGrid
            horizontal={false}
            strokeDasharray="3 3"
            stroke={colors.grid}
            strokeOpacity={0.75}
          />
          <XAxis
            type="number"
            tick={axisStyle}
            axisLine={{ stroke: colors.grid }}
            tickLine={false}
            tickMargin={8}
            domain={[0, 'auto']}
            tickFormatter={(value) => formatAxisTick(value, yKey)}
          />
          <YAxis
            type="category"
            dataKey={xKey}
            tick={axisStyle}
            axisLine={false}
            tickLine={false}
            width={84}
          />
          <Tooltip
            cursor={{ fill: colors.cursorBar }}
            content={<ChartTooltip yKey={yKey} />}
          />
          <Bar
            dataKey={yKey}
            fill={`url(#${hBarGradientId})`}
            radius={[0, 5, 5, 0]}
            maxBarSize={32}
          />
        </BarChart>
      );
    }

    if (chartType === 'area') {
      return (
        <AreaChart data={data} margin={{ top: 14, right: 16, left: 4, bottom: 8 }}>
          <defs>
            <linearGradient id={areaGradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colors.accent} stopOpacity={0.28} />
              <stop offset="100%" stopColor={colors.accent} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            strokeDasharray="3 3"
            stroke={colors.grid}
            strokeOpacity={0.75}
          />
          <XAxis
            dataKey={xKey}
            tick={axisStyle}
            axisLine={{ stroke: colors.grid }}
            tickLine={false}
            tickMargin={8}
            minTickGap={32}
          />
          <YAxis
            tick={axisStyle}
            axisLine={false}
            tickLine={false}
            width={72}
            domain={['auto', 'auto']}
            padding={{ top: 10, bottom: 6 }}
            tickFormatter={(value) => formatAxisTick(value, yKey)}
          />
          <Tooltip
            cursor={{
              stroke: colors.lineStrong,
              strokeWidth: 1,
              strokeDasharray: '3 3',
            }}
            content={<ChartTooltip yKey={yKey} />}
          />
          <Area
            type="monotone"
            dataKey={yKey}
            stroke={colors.accent}
            strokeWidth={2.25}
            fill={`url(#${areaGradientId})`}
            dot={
              data.length <= 28
                ? { r: 3, fill: colors.accent, strokeWidth: 0 }
                : false
            }
            activeDot={{
              r: 5,
              fill: colors.accent,
              stroke: colors.surface,
              strokeWidth: 2,
            }}
          />
        </AreaChart>
      );
    }

    if (chartType === 'scatter') {
      return (
        <ScatterChart margin={{ top: 14, right: 16, left: 4, bottom: 8 }}>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke={colors.grid}
            strokeOpacity={0.75}
          />
          <XAxis
            dataKey={xKey}
            name={xKey}
            tick={axisStyle}
            axisLine={{ stroke: colors.grid }}
            tickLine={false}
            tickMargin={8}
            minTickGap={32}
          />
          <YAxis
            dataKey={yKey}
            name={yKey}
            tick={axisStyle}
            axisLine={false}
            tickLine={false}
            width={72}
            domain={['auto', 'auto']}
            tickFormatter={(value) => formatAxisTick(value, yKey)}
          />
          <Tooltip
            cursor={{ strokeDasharray: '3 3', stroke: colors.lineStrong }}
            content={<ChartTooltip yKey={yKey} />}
          />
          <Scatter data={data} fill={colors.accent} fillOpacity={0.85} />
        </ScatterChart>
      );
    }

    if (chartType === 'pie') {
      const sliceData = data.slice(0, 12).map((row) => ({
        name: String(row[xKey] ?? ''),
        value: Number(row[yKey]) || 0,
      }));
      return (
        <PieChart>
          <Tooltip content={<ChartTooltip yKey={yKey} />} />
          <Pie
            data={sliceData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius="48%"
            outerRadius="78%"
            paddingAngle={2}
            stroke={colors.surface}
            strokeWidth={2}
          >
            {sliceData.map((entry, idx) => (
              <Cell key={`${entry.name}-${idx}`} fill={pieColors[idx % pieColors.length]} />
            ))}
          </Pie>
        </PieChart>
      );
    }

    return (
      <LineChart data={data} margin={{ top: 14, right: 16, left: 4, bottom: 8 }}>
        <CartesianGrid
          vertical={false}
          strokeDasharray="3 3"
          stroke={colors.grid}
          strokeOpacity={0.75}
        />
        <XAxis
          dataKey={xKey}
          tick={axisStyle}
          axisLine={{ stroke: colors.grid }}
          tickLine={false}
          tickMargin={8}
          minTickGap={32}
        />
        <YAxis
          tick={axisStyle}
          axisLine={false}
          tickLine={false}
          width={72}
          domain={['auto', 'auto']}
          padding={{ top: 10, bottom: 6 }}
          tickFormatter={(value) => formatAxisTick(value, yKey)}
        />
        <Tooltip
          cursor={{
            stroke: colors.lineStrong,
            strokeWidth: 1,
            strokeDasharray: '3 3',
          }}
          content={<ChartTooltip yKey={yKey} />}
        />
        <Line
          type="monotone"
          dataKey={yKey}
          stroke={colors.accent}
          strokeWidth={2.25}
          dot={
            data.length <= 28
              ? { r: 3, fill: colors.accent, strokeWidth: 0 }
              : false
          }
          activeDot={{
            r: 5,
            fill: colors.accent,
            stroke: colors.surface,
            strokeWidth: 2,
          }}
        />
      </LineChart>
    );
  };

  return (
    <div
      className={fillHeight ? 'h-full min-h-0 w-full min-w-0' : 'w-full min-w-0'}
      style={fillHeight ? undefined : { height }}
    >
      <ResponsiveContainer
        width="100%"
        height={fillHeight ? '100%' : height}
        minWidth={0}
        minHeight={fillHeight ? 120 : undefined}
      >
        {renderChart()}
      </ResponsiveContainer>
    </div>
  );
}
