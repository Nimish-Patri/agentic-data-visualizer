import { formatTooltipValue } from '../../lib/format';

export default function ChartTooltip({ active, payload, label, yKey }) {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0];
  const rawValue = entry?.value;
  const metricKey = yKey || entry?.dataKey || '';

  return (
    <div className="min-w-[152px] rounded-lg border border-line-strong bg-surface-raised px-3.5 py-2.5 shadow-(--shadow-tooltip) animate-fade-in">
      <div className="font-mono text-xs tabular-nums text-ink-muted">{label}</div>
      <div className="mt-1.5 flex items-baseline justify-between gap-4">
        <span className="font-mono text-xs text-ink-muted">{metricKey}</span>
        <span className="font-mono text-sm font-semibold tabular-nums text-ink">
          {formatTooltipValue(rawValue, metricKey)}
        </span>
      </div>
    </div>
  );
}
