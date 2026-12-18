export default function PageHeader({ title, description, actions, className = '' }) {
  return (
    <div
      className={`mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between ${className}`}
    >
      <div>
        <h1 className="type-display text-ink">{title}</h1>
        {description && (
          <p className="mt-2 max-w-2xl text-base text-ink-muted">{description}</p>
        )}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}
