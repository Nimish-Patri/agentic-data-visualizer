import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-accent text-accent-ink hover:bg-accent-hover border border-transparent font-semibold hover:shadow-[0_8px_20px_-8px_rgba(16,185,129,0.55)]',
  secondary:
    'bg-surface-raised text-ink border border-line hover:border-line-strong hover:bg-surface font-medium',
  'secondary-active':
    'bg-surface-raised text-accent border border-accent hover:bg-surface font-medium',
  ghost:
    'bg-transparent text-ink-muted border border-transparent hover:bg-surface-raised hover:border-line hover:text-ink font-medium',
  danger:
    'bg-danger/15 text-danger border border-danger/35 hover:bg-danger/25 font-medium',
};

const SIZES = {
  sm: 'h-9 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-11 px-5 text-sm gap-2 rounded-lg',
};

export default function Button({
  children,
  variant = 'secondary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`fb-interactive inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas disabled:cursor-not-allowed disabled:opacity-45 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}
