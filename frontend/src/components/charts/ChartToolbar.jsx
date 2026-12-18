import { Code, RefreshCw } from 'lucide-react';
import IconButton from '../ui/IconButton';
import ConfirmButton from '../ui/ConfirmButton';
import ChartTypeSelect from './ChartTypeSelect';

export default function ChartToolbar({
  chartType,
  onChangeType,
  onRefresh,
  refreshing = false,
  sqlOpen = false,
  onToggleSql,
  onDelete,
  deleting = false,
}) {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {onChangeType && (
        <ChartTypeSelect value={chartType} onChange={onChangeType} compact />
      )}

      {onRefresh && (
        <IconButton label="Refresh query" onClick={onRefresh} disabled={refreshing || deleting}>
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-accent' : ''}`} />
        </IconButton>
      )}

      {onToggleSql && (
        <IconButton label="Toggle SQL" active={sqlOpen} onClick={onToggleSql}>
          <Code className="h-4 w-4" />
        </IconButton>
      )}

      {onDelete && (
        <ConfirmButton
          label="Delete chart"
          confirmLabel="Confirm delete chart"
          onConfirm={onDelete}
          disabled={deleting}
        />
      )}
    </div>
  );
}
