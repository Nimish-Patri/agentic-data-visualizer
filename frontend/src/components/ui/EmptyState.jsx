export default function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface/70 px-8 py-16 text-center animate-fade-up ${className}`}
    >
      {Icon && (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-line bg-surface-raised text-ink-muted">
          <Icon className="h-7 w-7" />
        </div>
      )}
      <p className="type-title text-ink">{title}</p>
      {description && (
        <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-muted">{description}</p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
