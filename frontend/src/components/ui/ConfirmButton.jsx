import { useEffect, useState } from 'react';
import { Check, Trash2, X } from 'lucide-react';
import IconButton from './IconButton';

export default function ConfirmButton({
  onConfirm,
  label = 'Delete',
  confirmLabel = 'Confirm delete',
  disabled = false,
  alwaysDanger = false,
}) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return undefined;
    const timer = window.setTimeout(() => setArmed(false), 3500);
    return () => window.clearTimeout(timer);
  }, [armed]);

  if (armed) {
    return (
      <div
        className="inline-flex items-center gap-0.5 rounded-md border border-danger/35 bg-danger/10 p-0.5 animate-fade-in"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setArmed(false);
            onConfirm();
          }}
          disabled={disabled}
          aria-label={confirmLabel}
          className="inline-flex h-6 cursor-pointer items-center gap-1 rounded px-1.5 text-[11px] font-medium text-danger transition-colors hover:bg-danger/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/60"
        >
          <Check className="h-3 w-3" />
          Confirm
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setArmed(false);
          }}
          aria-label="Cancel delete"
          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-ink-muted transition-colors hover:bg-surface-raised hover:text-ink"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    );
  }

  if (alwaysDanger) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setArmed(true);
        }}
        onKeyDown={(e) => e.stopPropagation()}
        disabled={disabled}
        aria-label={label}
        title={label}
        className="fb-interactive inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-danger/35 bg-danger/10 text-danger hover:border-danger/55 hover:bg-danger/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/60 disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    );
  }

  return (
    <IconButton
      label={label}
      tone="danger"
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        setArmed(true);
      }}
    >
      <Trash2 className="h-3.5 w-3.5" />
    </IconButton>
  );
}
