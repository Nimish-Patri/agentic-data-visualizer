import CopyButton from '../ui/CopyButton';

export default function SqlDrawer({ sql = '', open = false }) {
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
