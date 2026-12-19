export const GRID_COLS = 12;
export const GRID_ROW_HEIGHT = 40;
export const GRID_MARGIN = [20, 20];
export const GRID_DEFAULT_W = 6;
export const GRID_DEFAULT_H = 8;
export const GRID_MAX_H = 24;
export const MOBILE_BREAKPOINT = 768;

export const CHART_MIN_SIZES = {
  line: { minW: 4, minH: 5 },
  area: { minW: 4, minH: 5 },
  bar: { minW: 4, minH: 5 },
  horizontal_bar: { minW: 4, minH: 6 },
  scatter: { minW: 4, minH: 5 },
  pie: { minW: 3, minH: 5 },
};

const DEFAULT_MIN_SIZE = { minW: 4, minH: 5 };

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, Math.round(value)));
}

export function getChartMinSize(chartType) {
  return CHART_MIN_SIZES[chartType] || DEFAULT_MIN_SIZE;
}

export function chartsToLayout(charts = []) {
  return charts.map((chart, idx) => {
    const { minW, minH } = getChartMinSize(chart.chart_type);
    const raw = chart.layout;
    const rawW = Number.isFinite(raw?.w) ? raw.w : GRID_DEFAULT_W;
    const rawH = Number.isFinite(raw?.h) ? raw.h : GRID_DEFAULT_H;
    const w = clamp(rawW, minW, GRID_COLS);
    const h = clamp(rawH, minH, GRID_MAX_H);
    const rawX = Number.isFinite(raw?.x) ? raw.x : (idx % 2) * GRID_DEFAULT_W;
    const rawY = Number.isFinite(raw?.y) ? raw.y : Math.floor(idx / 2) * GRID_DEFAULT_H;
    const x = clamp(rawX, 0, GRID_COLS - w);
    const y = Math.max(0, Math.round(rawY));

    return {
      i: String(chart.id),
      x,
      y,
      w,
      h,
      minW,
      minH,
      maxW: GRID_COLS,
      maxH: GRID_MAX_H,
    };
  });
}

export function layoutToPayload(layout = []) {
  return layout.map((item) => ({
    chart_id: Number(item.i),
    x: Math.max(0, Math.round(item.x)),
    y: Math.max(0, Math.round(item.y)),
    w: Math.round(item.w),
    h: Math.round(item.h),
  }));
}

export function hasLayoutChanged(charts = [], nextLayout = []) {
  const byId = new Map(nextLayout.map((item) => [Number(item.i), item]));
  for (const chart of charts) {
    const next = byId.get(chart.id);
    if (!next) continue;
    const prev = chart.layout;
    if (
      !prev ||
      prev.x !== Math.round(next.x) ||
      prev.y !== Math.round(next.y) ||
      prev.w !== Math.round(next.w) ||
      prev.h !== Math.round(next.h)
    ) {
      return true;
    }
  }
  return false;
}

export function applyLayoutToCharts(charts = [], layoutItems = []) {
  const byId = new Map();
  for (const item of layoutItems) {
    const id = Number(item.chart_id ?? item.i);
    if (Number.isFinite(id)) {
      byId.set(id, {
        x: Math.max(0, Math.round(item.x)),
        y: Math.max(0, Math.round(item.y)),
        w: Math.round(item.w),
        h: Math.round(item.h),
      });
    }
  }

  return charts
    .map((chart, index) => {
      const next = byId.get(chart.id);
      return {
        chart: next ? { ...chart, layout: next } : chart,
        index,
      };
    })
    .sort((a, b) => {
      const la = a.chart.layout;
      const lb = b.chart.layout;
      if (la && lb) {
        if (la.y !== lb.y) return la.y - lb.y;
        if (la.x !== lb.x) return la.x - lb.x;
      }
      return a.index - b.index;
    })
    .map((entry) => entry.chart);
}
