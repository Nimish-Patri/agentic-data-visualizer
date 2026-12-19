export const ROUTES = {
  root: '/',
  login: '/login',
  dashboards: '/dashboards',
  dashboard: '/dashboards/:dashboardId',
  dashboardAdd: '/dashboards/:dashboardId/add',
  dashboardChartEdit: '/dashboards/:dashboardId/charts/:chartId/edit',
};

export function dashboardPath(dashboardId) {
  return `/dashboards/${encodeURIComponent(String(dashboardId))}`;
}

export function dashboardAddPath(dashboardId) {
  return `/dashboards/${encodeURIComponent(String(dashboardId))}/add`;
}

export function dashboardChartEditPath(dashboardId, chartId) {
  return `/dashboards/${encodeURIComponent(String(dashboardId))}/charts/${encodeURIComponent(String(chartId))}/edit`;
}

export function dashboardUrl(dashboardId) {
  return `${window.location.origin}${dashboardPath(dashboardId)}`;
}

export function sanitizeNextPath(raw) {
  if (!raw || typeof raw !== 'string') return null;
  if (raw.length > 512) return null;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return null;
  if ([...raw].some((ch) => {
    const code = ch.charCodeAt(0);
    return code < 32 || code === 127;
  })) {
    return null;
  }
  const pathOnly = raw.split('?', 1)[0].split('#', 1)[0];
  if (pathOnly === '/login' || pathOnly === '/api' || pathOnly.startsWith('/api/')) {
    return null;
  }
  return raw;
}

export function loginPath(next) {
  const safeNext = sanitizeNextPath(next);
  if (!safeNext || safeNext === ROUTES.root || safeNext === ROUTES.dashboards) {
    return ROUTES.login;
  }
  return `${ROUTES.login}?next=${encodeURIComponent(safeNext)}`;
}

export function googleLoginUrl(next) {
  const safeNext = sanitizeNextPath(next);
  if (!safeNext || safeNext === ROUTES.root || safeNext === ROUTES.dashboards) {
    return '/api/auth/google/login';
  }
  return `/api/auth/google/login?next=${encodeURIComponent(safeNext)}`;
}
