import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AreaChart,
  BarChart2,
  BarChart3,
  Check,
  ChevronDown,
  PieChart,
  ScatterChart,
} from 'lucide-react';

const CHART_TYPES = [
  { value: 'line', label: 'Line', icon: Activity },
  { value: 'area', label: 'Area', icon: AreaChart },
  { value: 'bar', label: 'Bar', icon: BarChart3 },
  { value: 'horizontal_bar', label: 'Horizontal Bar', icon: BarChart2 },
  { value: 'scatter', label: 'Scatter', icon: ScatterChart },
  { value: 'pie', label: 'Pie / Donut', icon: PieChart },
];

export default function ChartTypeSelect({ value = 'line', onChange, compact = false }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function handlePointerDown(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const active = CHART_TYPES.find((t) => t.value === value) || CHART_TYPES[0];
  const ActiveIcon = active.icon;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select chart type"
        className={`fb-interactive inline-flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-line bg-surface-raised text-ink hover:border-line-strong hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 ${
          compact ? 'h-9 px-2.5 text-xs font-medium' : 'h-11 px-3.5 text-sm font-medium'
        }`}
      >
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
          <ActiveIcon className="h-4 w-4 text-accent" />
          {!compact && <span>{active.label}</span>}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-ink-muted transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Chart types"
          className="absolute right-0 top-full z-40 mt-2 w-48 overflow-hidden rounded-xl border border-line-strong bg-surface p-1.5 shadow-(--shadow-tooltip) animate-fade-in"
        >
          {CHART_TYPES.map((type) => {
            const Icon = type.icon;
            const selected = type.value === value;
            return (
              <button
                key={type.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(type.value);
                  setOpen(false);
                }}
                className={`flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 text-sm font-medium transition-colors duration-150 ${
                  selected
                    ? 'bg-accent/12 text-accent'
                    : 'text-ink hover:bg-surface-raised'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${selected ? 'text-accent' : 'text-ink-muted'}`} />
                  {type.label}
                </span>
                {selected && <Check className="h-3.5 w-3.5 text-accent" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
