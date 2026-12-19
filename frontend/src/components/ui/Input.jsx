export default function Input({
  icon: Icon,
  suffix = null,
  error = '',
  className = '',
  inputClassName = '',
  ...props
}) {
  return (
    <div className={className}>
      <div className="relative flex items-center">
        {Icon && (
          <Icon className="pointer-events-none absolute left-3 h-4 w-4 text-ink-muted" />
        )}
        <input
          className={`h-11 w-full rounded-lg border bg-surface-raised text-sm text-ink placeholder:text-ink-muted/75 transition-colors duration-150 focus:outline-none focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/25 disabled:cursor-not-allowed disabled:opacity-50 ${
            error ? 'border-danger/60' : 'border-line hover:border-line-strong'
          } ${Icon ? 'pl-9 pr-3.5' : 'px-3.5'} ${inputClassName}`}
          {...props}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3 select-none text-sm text-ink">
            {suffix}
          </span>
        )}
      </div>
      {error && <p className="mt-1.5 text-xs text-danger">{error}</p>}
    </div>
  );
}
