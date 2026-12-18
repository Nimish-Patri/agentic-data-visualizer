export default function IconButton({
  children,
  label,
  active = false,
  tone = 'default',
  size = 'md',
  disabled = false,
  type = 'button',
  className = '',
  ...props
}) {
  const sizeClass = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const toneClass =
    tone === 'danger'
      ? 'text-ink-muted hover:bg-danger/12 hover:text-danger hover:border-danger/30'
      : active
        ? 'bg-accent/15 text-accent border-accent/35'
        : 'text-ink-muted hover:bg-surface-raised hover:text-ink hover:border-line-strong';

  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      disabled={disabled}
      className={`fb-interactive inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas disabled:cursor-not-allowed disabled:opacity-40 ${sizeClass} ${toneClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
