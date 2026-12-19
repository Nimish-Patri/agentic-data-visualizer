import { useState } from 'react';
import { GripVertical } from 'lucide-react';
import Pane from '../ui/Pane';
import ChartToolbar from './ChartToolbar';
import ChartPlot from './ChartPlot';
import SqlDrawer from './SqlDrawer';
import { formatRowCount } from '../../lib/format';
import Badge from '../ui/Badge';
import ConfirmButton from '../ui/ConfirmButton';

export default function ChartCard({
  chart,
  refreshing = false,
  deleting = false,
  editMode = false,
  fillHeight = false,
  isInteracting = false,
  resizeBadge = null,
  onEdit,
  onChangeType,
  onRefresh,
  onDelete,
  style,
}) {
  const [sqlOpen, setSqlOpen] = useState(false);
  const [viewType, setViewType] = useState(null);
  const activeType = onChangeType
    ? chart.chart_type || 'line'
    : viewType || chart.chart_type || 'line';
  const showSql = !editMode && sqlOpen;

  function handleChangeType(nextType) {
    if (onChangeType) {
      onChangeType(nextType);
    } else {
      setViewType(nextType);
    }
  }

  function handleCardClick(e) {
    if (!editMode || !onEdit) return;
    if (e.target.closest('.rgl-no-drag, .react-resizable-handle, button, a')) return;
    onEdit(chart);
  }

  function handleKeyDown(e) {
    if (!editMode || !onEdit) return;
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onEdit(chart);
    }
  }

  const editClasses = editMode
    ? `group cursor-grab border-dashed border-accent/60 transition-[border-color,box-shadow] duration-150 hover:border-accent hover:ring-2 hover:ring-accent/25 active:cursor-grabbing ${
        isInteracting ? 'border-accent ring-2 ring-accent/35 shadow-(--shadow-tooltip)' : ''
      }`
    : '';

  return (
    <Pane
      onClick={handleCardClick}
      onKeyDown={handleKeyDown}
      role={editMode ? 'button' : undefined}
      tabIndex={editMode ? 0 : undefined}
      aria-label={editMode ? `Edit ${chart.title}` : undefined}
      className={`relative flex flex-col p-5 sm:p-6 ${
        fillHeight ? 'h-full overflow-hidden' : 'animate-fade-up'
      } ${deleting ? 'pointer-events-none opacity-50' : ''} ${editClasses}`}
      style={style}
    >
      <div className="mb-4 flex shrink-0 items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          {editMode && (
            <span
              className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-surface-raised text-ink-muted transition-colors group-hover:border-accent/40 group-hover:text-accent"
              aria-hidden="true"
            >
              <GripVertical className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="type-title truncate text-ink" title={chart.title}>
              {chart.title}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <Badge tone="neutral">{formatRowCount(chart.data?.length || 0)}</Badge>
              {chart.x_key && chart.y_key && (
                <span className="truncate font-mono text-xs text-ink-muted">
                  {chart.x_key} / {chart.y_key}
                </span>
              )}
            </div>
          </div>
        </div>

        {editMode ? (
          onDelete && (
            <div
              className="rgl-no-drag shrink-0"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            >
              <ConfirmButton
                label="Delete chart"
                confirmLabel="Confirm delete chart"
                onConfirm={() => onDelete(chart.id)}
                disabled={deleting}
                alwaysDanger
              />
            </div>
          )
        ) : (
          <ChartToolbar
            chartType={activeType}
            onChangeType={handleChangeType}
            onRefresh={onRefresh ? () => onRefresh(chart.id) : undefined}
            refreshing={refreshing}
            sqlOpen={showSql}
            onToggleSql={() => setSqlOpen((prev) => !prev)}
            deleting={deleting}
          />
        )}
      </div>

      <div
        className={`relative min-h-0 flex-1 w-full ${refreshing ? 'opacity-60' : ''} ${
          editMode ? 'pointer-events-none select-none' : ''
        } transition-opacity duration-200`}
      >
        <ChartPlot
          chartType={activeType}
          data={chart.data}
          xKey={chart.x_key}
          yKey={chart.y_key}
          height={fillHeight ? '100%' : 320}
        />

        {!editMode && fillHeight && (
          <SqlDrawer sql={chart.sql_query} open={showSql} overlay />
        )}
      </div>

      {chart.explanation && (
        <p
          className="mt-3 shrink-0 line-clamp-2 text-sm leading-relaxed text-ink-muted"
          title={chart.explanation}
        >
          {chart.explanation}
        </p>
      )}

      {!editMode && !fillHeight && <SqlDrawer sql={chart.sql_query} open={showSql} />}

      {resizeBadge && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute bottom-3 right-3 z-20 rounded-md border border-accent/45 bg-surface/95 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-accent shadow-(--shadow-tooltip) backdrop-blur-sm animate-fade-in"
        >
          {resizeBadge.w} × {resizeBadge.h}
        </div>
      )}
    </Pane>
  );
}
