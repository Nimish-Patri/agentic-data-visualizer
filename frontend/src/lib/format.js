const RELATIVE_TIME_BUCKETS = [
  [60, 'just now'],
  [2 * 60, 'a minute ago'],
  [60 * 60, 'a few minutes ago'],
  [2 * 60 * 60, 'an hour ago'],
  [24 * 60 * 60, 'a few hours ago'],
  [2 * 24 * 60 * 60, 'yesterday'],
  [7 * 24 * 60 * 60, 'a few days ago'],
  [14 * 24 * 60 * 60, 'last week'],
  [30 * 24 * 60 * 60, 'a few weeks ago'],
  [60 * 24 * 60 * 60, 'last month'],
  [365 * 24 * 60 * 60, 'a few months ago'],
  [2 * 365 * 24 * 60 * 60, 'last year'],
];

export function formatShortDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelativeTime(value, now = Date.now()) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const seconds = Math.max(0, Math.floor((now - date.getTime()) / 1000));
  for (const [limit, label] of RELATIVE_TIME_BUCKETS) {
    if (seconds < limit) return label;
  }
  return 'over a year ago';
}

export function formatDashboardStatus(board, now = Date.now()) {
  const isEdited = Boolean(board?.updated_at);
  const timestamp = isEdited ? board.updated_at : board?.created_at;
  if (!timestamp) return '—';
  return `${isEdited ? 'Edited' : 'Created'} ${formatRelativeTime(timestamp, now)}`;
}

export function formatCompactNumber(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value ?? '');
  const abs = Math.abs(num);
  if (abs >= 1e9) return `${trimTrailingZero((num / 1e9).toFixed(2))}B`;
  if (abs >= 1e6) return `${trimTrailingZero((num / 1e6).toFixed(2))}M`;
  if (abs >= 1e3) return `${trimTrailingZero((num / 1e3).toFixed(1))}K`;
  if (Number.isInteger(num)) return num.toLocaleString('en-US');
  return num.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function formatAxisTick(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value ?? '');
  return formatCompactNumber(num);
}

export function formatTooltipValue(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value ?? '—');
  const abs = Math.abs(num);
  return abs >= 1e6
    ? formatCompactNumber(num)
    : num.toLocaleString('en-US', {
        minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
        maximumFractionDigits: 2,
      });
}

export function formatRowCount(count) {
  const n = Number(count);
  if (!Number.isFinite(n)) return '0 rows';
  return `${n.toLocaleString('en-US')} ${n === 1 ? 'row' : 'rows'}`;
}

export function pickChartKeys(columns, rows, prevX, prevY) {
  if (!columns || columns.length === 0) return { xKey: '', yKey: '' };
  const xKey = columns.includes(prevX) ? prevX : columns[0];
  let yKey = columns.includes(prevY) ? prevY : '';
  if (!yKey) {
    const firstNumeric = columns.find(
      (col) => col !== xKey && rows.length > 0 && typeof rows[0][col] === 'number'
    );
    yKey = firstNumeric || columns[columns.length - 1];
  }
  return { xKey, yKey };
}

export function getInitials(nameOrEmail = '') {
  const trimmed = nameOrEmail.trim();
  if (!trimmed) return 'FB';
  const base = trimmed.includes('@') ? trimmed.split('@')[0] : trimmed;
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

export function staggerDelay(index, stepMs = 40, maxMs = 280) {
  return { animationDelay: `${Math.min(index * stepMs, maxMs)}ms` };
}

function trimTrailingZero(str) {
  return str.replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
}
