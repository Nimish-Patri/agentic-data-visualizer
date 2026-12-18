import { useState } from 'react';
import Pane from '../ui/Pane';
import ChartToolbar from './ChartToolbar';
import ChartPlot from './ChartPlot';
import SqlDrawer from './SqlDrawer';
import { formatRowCount } from '../../lib/format';
import Badge from '../ui/Badge';

export default function ChartCard({
  chart,
  refreshing = false,
  deleting = false,
  onRefresh,
  onDelete,
  style,
}) {
  const [sqlOpen, setSqlOpen] = useState(false);
  const [viewType, setViewType] = useState(null);
  const activeType = viewType || chart.chart_type || 'line';

  return (
    <Pane
      className={`flex flex-col p-6 animate-fade-up ${deleting ? 'pointer-events-none opacity-50' : ''}`}
      style={style}
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="type-title truncate text-ink">{chart.title}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <Badge tone="neutral">{formatRowCount(chart.data?.length || 0)}</Badge>
            {chart.x_key && chart.y_key && (
              <span className="font-mono text-xs text-ink-muted">
                {chart.x_key} / {chart.y_key}
              </span>
            )}
          </div>
        </div>

        <ChartToolbar
          chartType={activeType}
          onChangeType={setViewType}
          onRefresh={onRefresh ? () => onRefresh(chart.id) : undefined}
          refreshing={refreshing}
          sqlOpen={sqlOpen}
          onToggleSql={() => setSqlOpen((prev) => !prev)}
          onDelete={onDelete ? () => onDelete(chart.id) : undefined}
          deleting={deleting}
        />
      </div>

      <div className={refreshing ? 'opacity-60 transition-opacity duration-200' : 'transition-opacity duration-200'}>
        <ChartPlot
          chartType={activeType}
          data={chart.data}
          xKey={chart.x_key}
          yKey={chart.y_key}
          height={320}
        />
      </div>

      {chart.explanation && (
        <p className="mt-4 text-sm leading-relaxed text-ink-muted">{chart.explanation}</p>
      )}

      <SqlDrawer sql={chart.sql_query} open={sqlOpen} />
    </Pane>
  );
}
