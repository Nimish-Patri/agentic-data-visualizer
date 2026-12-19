import CopyButton from '../ui/CopyButton';

export default function SqlDrawer({ sql = '', open = false, overlay = false }) {
  if (overlay) {
    return (
      <div
        aria-hidden={!open}
        className={`absolute inset-x-0 bottom-0 z-10 flex max-h-full flex-col rounded-lg border border-line bg-surface/95 shadow-(--shadow-tooltip) backdrop-blur-sm transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-2 opacity-0'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line bg-canvas/70 px-3.5 py-2 rounded-t-lg">
          <span className="type-section text-ink-muted">SQL Query</span>
          <CopyButton text={sql} />
        </div>
        <pre className="min-h-0 flex-1 overflow-auto p-3.5 font-mono text-xs leading-relaxed text-ink/90">
          {sql}
        </pre>
      </div>
    );
  }

  return (
    <div className="sql-drawer" data-open={open ? 'true' : 'false'} aria-hidden={!open}>
      <div className="sql-drawer-inner">
        <div className="mt-4 rounded-lg border border-line bg-canvas">
          <div className="flex items-center justify-between border-b border-line px-4 py-2">
            <span className="type-section text-ink-muted">SQL Query</span>
            <CopyButton text={sql} />
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-ink/90">
            {sql}
          </pre>
        </div>
      </div>
    </div>
  );
}
