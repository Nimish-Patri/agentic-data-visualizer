const TONES = {
  neutral: 'border-line bg-surface-raised text-ink-muted',
  accent: 'border-accent/30 bg-accent/12 text-accent',
  warn: 'border-warn/30 bg-warn/12 text-warn',
  danger: 'border-danger/30 bg-danger/12 text-danger',
};

export default function Badge({ children, tone = 'neutral', mono = true, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5 ${
        mono ? 'font-mono tabular-nums' : ''
      } ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
