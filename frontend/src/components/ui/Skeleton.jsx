import Pane from './Pane';

export function SkeletonBlock({ className = '' }) {
  return <div className={`skeleton-sweep rounded bg-surface-raised ${className}`} />;
}

export function DashboardTileSkeleton() {
  return (
    <Pane className="p-5">
      <SkeletonBlock className="h-4 w-2/3" />
      <div className="mt-3 flex items-center gap-2">
        <SkeletonBlock className="h-5 w-16 rounded-full" />
        <SkeletonBlock className="h-3.5 w-24" />
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-line pt-3">
        <SkeletonBlock className="h-3.5 w-12" />
        <div className="flex gap-1.5">
          <SkeletonBlock className="h-7 w-7" />
          <SkeletonBlock className="h-7 w-7" />
        </div>
      </div>
    </Pane>
  );
}

export function ChartCardSkeleton() {
  return (
    <Pane className="p-5">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="flex-1 space-y-2">
          <SkeletonBlock className="h-4 w-1/2" />
          <SkeletonBlock className="h-3 w-3/4" />
        </div>
        <div className="flex gap-1">
          <SkeletonBlock className="h-7 w-7" />
          <SkeletonBlock className="h-7 w-7" />
          <SkeletonBlock className="h-7 w-7" />
        </div>
      </div>
      <SkeletonBlock className="h-[260px] w-full rounded-md" />
    </Pane>
  );
}

export function ChatSkeleton() {
  return (
    <div className="flex justify-start animate-fade-in">
      <div className="w-4/5 space-y-2 rounded-lg border border-line bg-surface-raised px-3.5 py-3">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
          <span className="font-mono text-[11px] text-ink-muted">Drafting and executing SQL...</span>
        </div>
        <SkeletonBlock className="h-2.5 w-full bg-canvas/80" />
        <SkeletonBlock className="h-2.5 w-2/3 bg-canvas/80" />
      </div>
    </div>
  );
}
