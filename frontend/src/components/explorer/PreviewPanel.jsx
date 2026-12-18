import { AlertTriangle, Code, LineChart } from 'lucide-react';
import Pane from '../ui/Pane';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import ErrorBanner from '../ui/ErrorBanner';
import ChartPlot from '../charts/ChartPlot';
import { formatRowCount } from '../../lib/format';

export default function PreviewPanel({
  chartType,
  xKey,
  yKey,
  rows,
  explanation,
  truncated = false,
  saveError = '',
  onOpenSql,
}) {
  const hasData = rows.length > 0 && xKey && yKey;

  return (
    <Pane className="flex min-w-0 flex-1 flex-col p-5 sm:p-6">
      <ErrorBanner message={saveError} className="mb-4" />

      {truncated && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-warn/35 bg-warn/10 px-3.5 py-2.5 text-sm text-warn">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          Result exceeded 200 rows and was truncated. Add aggregation or a LIMIT clause to refine.
        </div>
      )}

      {hasData ? (
        <>
          <div className="min-w-0 flex-1">
            <ChartPlot
              chartType={chartType}
              data={rows}
              xKey={xKey}
              yKey={yKey}
              height={420}
            />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge tone="accent">{formatRowCount(rows.length)}</Badge>
              <span className="font-mono text-xs text-ink-muted">
                X: <span className="text-ink">{xKey}</span>
              </span>
              <span className="text-line-strong">|</span>
              <span className="font-mono text-xs text-ink-muted">
                Y: <span className="text-ink">{yKey}</span>
              </span>
            </div>

            {onOpenSql && (
              <Button variant="ghost" size="sm" onClick={onOpenSql}>
                <Code className="h-3.5 w-3.5" />
                Edit SQL
              </Button>
            )}
          </div>

          {explanation && (
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">{explanation}</p>
          )}
        </>
      ) : (
        <EmptyState
          icon={LineChart}
          title="No preview yet"
          description="Ask a question in the chat on the right, or switch to the SQL tab to write and run a query."
          className="min-h-[420px] flex-1"
          action={
            onOpenSql && (
              <Button variant="secondary" size="md" onClick={onOpenSql}>
                <Code className="h-4 w-4" />
                Open SQL editor
              </Button>
            )
          }
        />
      )}
    </Pane>
  );
}
