import { AlertCircle, Play, Terminal } from 'lucide-react';
import Pane from '../ui/Pane';
import Button from '../ui/Button';
import CopyButton from '../ui/CopyButton';
import Badge from '../ui/Badge';

export default function SqlEditorPane({
  sql,
  onChange,
  onRun,
  running = false,
  error = '',
  tableName = '',
}) {
  const placeholder = tableName
    ? `SELECT * FROM ${tableName} LIMIT 50`
    : 'SELECT * FROM your_table LIMIT 50';
  const lines = Math.max(sql ? sql.split('\n').length : 0, 5);
  const lineNumbers = Array.from({ length: lines }, (_, i) => i + 1);

  return (
    <Pane className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <div className="flex items-center gap-2.5">
          <Terminal className="h-4 w-4 text-ink-muted" />
          <span className="font-mono text-sm font-medium text-ink">SQL Editor</span>
          <Badge tone="neutral">read-only</Badge>
        </div>

        <div className="flex items-center gap-2">
          <CopyButton text={sql} label="Copy" />
          <Button
            variant="secondary"
            size="md"
            onClick={onRun}
            loading={running}
            disabled={!sql.trim()}
          >
            {!running && <Play className="h-3.5 w-3.5 text-accent" />}
            {running ? 'Running' : 'Run SQL'}
          </Button>
        </div>
      </div>

      <div className="flex bg-canvas">
        <div
          aria-hidden="true"
          className="select-none border-r border-line/80 bg-surface/40 px-3.5 py-3.5 text-right font-mono text-xs leading-6 tabular-nums text-ink-muted/55"
        >
          {lineNumbers.map((num) => (
            <div key={num}>{num}</div>
          ))}
        </div>

        <textarea
          value={sql}
          onChange={(e) => onChange(e.target.value)}
          rows={Math.min(lines, 12)}
          spellCheck={false}
          placeholder={placeholder}
          className="w-full resize-y bg-transparent p-3.5 font-mono text-[13px] leading-6 text-ink placeholder:text-ink-muted/45 focus:outline-none"
        />
      </div>

      {error && (
        <div className="flex items-start gap-2.5 border-t border-danger/30 bg-danger/10 px-5 py-3 text-sm text-danger">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="font-mono text-xs leading-relaxed">{error}</span>
        </div>
      )}
    </Pane>
  );
}
