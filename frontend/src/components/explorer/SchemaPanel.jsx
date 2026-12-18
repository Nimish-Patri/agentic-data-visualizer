import { useState } from 'react';
import { ChevronDown, Database, Table2 } from 'lucide-react';
import Badge from '../ui/Badge';

export default function SchemaPanel({ schema }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border-b border-line bg-surface">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full cursor-pointer items-center justify-between px-4 py-2.5 text-left transition-colors hover:bg-surface-raised/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60"
      >
        <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
          <Database className="h-3.5 w-3.5 text-accent" />
          <span>{schema ? schema.table : 'Schema'}</span>
          {schema && (
            <Badge tone="neutral">{schema.columns.length} cols</Badge>
          )}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-ink-muted transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <div className="sql-drawer" data-open={open ? 'true' : 'false'} aria-hidden={!open}>
        <div className="sql-drawer-inner">
          {schema ? (
            <div className="border-t border-line bg-canvas/70 px-4 py-3">
              <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-ink-muted">
                {typeof schema.row_count === 'number' && (
                  <span>{schema.row_count.toLocaleString('en-US')} rows</span>
                )}
                {schema.min_date && schema.max_date && (
                  <>
                    <span className="text-line-strong">|</span>
                    <span>
                      {schema.min_date} to {schema.max_date}
                    </span>
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {schema.columns.map((col) => (
                  <div
                    key={col.name}
                    title={col.description || undefined}
                    className="flex items-center justify-between rounded border border-line/80 bg-surface px-2.5 py-1.5"
                  >
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink">
                      <Table2 className="h-3 w-3 text-ink-muted" />
                      {col.name}
                    </span>
                    <span className="font-mono text-[10px] uppercase text-ink-muted">
                      {col.type}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="border-t border-line px-4 py-3 text-xs text-ink-muted">
              Loading schema metadata...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
