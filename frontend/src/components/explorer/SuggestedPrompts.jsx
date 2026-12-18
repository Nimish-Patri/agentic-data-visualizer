const NUMERIC_TYPE_RE = /(INT|REAL|FLOAT|DOUBLE|NUMERIC|DECIMAL)/i;
const DATE_NAME_RE = /(date|time|year|month|day|timestamp|quarter|week)/i;

function buildStarterPrompts(schema) {
  const columns = schema?.columns;
  if (!Array.isArray(columns) || columns.length === 0) return [];

  const dateCol = columns.find((c) => DATE_NAME_RE.test(c.name));
  const numericCols = columns.filter(
    (c) => NUMERIC_TYPE_RE.test(c.type || '') && !DATE_NAME_RE.test(c.name)
  );
  const categoryCol = columns.find(
    (c) => !NUMERIC_TYPE_RE.test(c.type || '') && !DATE_NAME_RE.test(c.name)
  );

  const primaryNum = numericCols[0];
  const secondaryNum = numericCols[1];
  const sampleRow = Array.isArray(schema?.sample_rows) ? schema.sample_rows[0] : null;
  const sampleCategory =
    categoryCol && sampleRow && sampleRow[categoryCol.name] != null
      ? String(sampleRow[categoryCol.name])
      : null;

  const prompts = [];

  if (dateCol && primaryNum) {
    prompts.push(
      sampleCategory
        ? `Average ${primaryNum.name} over time for ${sampleCategory}`
        : `Average ${primaryNum.name} over time`
    );
  }

  if (categoryCol && primaryNum) {
    prompts.push(`Top 10 ${categoryCol.name} values by total ${primaryNum.name}`);
  }

  if (primaryNum && secondaryNum && categoryCol) {
    prompts.push(`Compare average ${primaryNum.name} vs ${secondaryNum.name} by ${categoryCol.name}`);
  } else if (primaryNum && secondaryNum && dateCol) {
    prompts.push(`Compare average ${primaryNum.name} vs ${secondaryNum.name} by ${dateCol.name}`);
  }

  if (categoryCol) {
    prompts.push(`Record count by ${categoryCol.name}`);
  } else if (dateCol) {
    prompts.push(`Record count by ${dateCol.name}`);
  }

  return prompts.slice(0, 4);
}

export default function SuggestedPrompts({ schema, onSelect, disabled = false }) {
  const prompts = buildStarterPrompts(schema);
  if (prompts.length === 0) return null;

  return (
    <div className="px-4 pb-2 pt-3">
      <p className="mb-2 font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
        Starter queries
      </p>
      <div className="flex flex-wrap gap-1.5">
        {prompts.map((prompt) => (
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
