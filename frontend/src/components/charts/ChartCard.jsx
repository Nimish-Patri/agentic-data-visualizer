import { useState } from 'react';
import { GripVertical, Pencil } from 'lucide-react';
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
  dragging = false,
  dragOver = false,
  onEdit,
  onRefresh,
  onDelete,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  style,
}) {
  const [sqlOpen, setSqlOpen] = useState(false);
  const [viewType, setViewType] = useState(null);
  const activeType = viewType || chart.chart_type || 'line';

  function handleCardClick() {
    if (editMode && onEdit) {
      onEdit(chart);
    }
  }

  function handleKeyDown(e) {
    if (editMode && onEdit && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onEdit(chart);
    }
  }

  const editClasses = editMode
    ? `group cursor-grab border-dashed border-accent/60 transition-[border-color,box-shadow,transform,opacity] duration-150 hover:border-accent hover:ring-2 hover:ring-accent/25 active:cursor-grabbing ${
        dragging ? 'scale-[0.98] opacity-50' : ''
      } ${dragOver ? 'ring-2 ring-accent border-accent bg-accent/5' : ''}`
    : '';

  return (
    <Pane
      draggable={editMode}
      onDragStart={editMode ? onDragStart : undefined}
      onDragOver={editMode ? onDragOver : undefined}
      onDragLeave={editMode ? onDragLeave : undefined}
      onDrop={editMode ? onDrop : undefined}
      onDragEnd={editMode ? onDragEnd : undefined}
      onClick={handleCardClick}
      onKeyDown={handleKeyDown}
      role={editMode ? 'button' : undefined}
      tabIndex={editMode ? 0 : undefined}
      aria-label={editMode ? `Edit ${chart.title}` : undefined}
      className={`relative flex flex-col p-6 animate-fade-up ${
        deleting ? 'pointer-events-none opacity-50' : ''
      } ${editClasses}`}
      style={style}
    >
      <div className="mb-5 flex items-start justify-between gap-4">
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
        </div>

        {editMode ? (
          <div className="flex shrink-0 items-center gap-2">
            <span
              title="Edit visual"
              aria-hidden="true"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-accent/40 bg-accent/10 text-accent transition-colors group-hover:border-accent/60 group-hover:bg-accent/15"
            >
              <Pencil className="h-3.5 w-3.5" />
            </span>
            {onDelete && (
              <ConfirmButton
                label="Delete chart"
                confirmLabel="Confirm delete chart"
                onConfirm={() => onDelete(chart.id)}
                disabled={deleting}
                alwaysDanger
              />
            )}
          </div>
        ) : (
          <ChartToolbar
            chartType={activeType}
            onChangeType={setViewType}
            onRefresh={onRefresh ? () => onRefresh(chart.id) : undefined}
            refreshing={refreshing}
            sqlOpen={sqlOpen}
            onToggleSql={() => setSqlOpen((prev) => !prev)}
            deleting={deleting}
          />
        )}
      </div>

      <div
        className={`${refreshing ? 'opacity-60' : ''} ${
          editMode ? 'pointer-events-none select-none' : ''
        } transition-opacity duration-200`}
      >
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

      {!editMode && <SqlDrawer sql={chart.sql_query} open={sqlOpen} />}
    </Pane>
  );
}
