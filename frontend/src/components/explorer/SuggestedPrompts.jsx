const PROMPTS = [
  'Monthly average closing price for AAPL',
  'Top 10 tickers by total volume in 2017',
  'Compare annual high vs low for MSFT',
  'Average daily trading volume by year for NVDA',
];

export default function SuggestedPrompts({ onSelect, disabled = false }) {
  return (
    <div className="px-4 pb-2 pt-3">
      <p className="mb-2 font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
        Starter queries
      </p>
      <div className="flex flex-wrap gap-1.5">
        {PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(prompt)}
            className="cursor-pointer rounded-md border border-line bg-surface-raised px-2.5 py-1.5 text-left text-xs text-ink-muted transition-colors duration-150 hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}
