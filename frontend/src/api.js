async function request(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  const text = await res.text();
  let body = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = { detail: text };
    }
  }

  if (!res.ok) {
    const message = body?.detail || `Request failed (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  return body;
}

export function getMe() {
  return request('/api/auth/me');
}

export function logout() {
  return request('/api/auth/logout', { method: 'POST' });
}

export function getSchema() {
  return request('/api/schema');
}

export function listDashboards() {
  return request('/api/dashboards');
}

export function createDashboard(title, description = '') {
  return request('/api/dashboards', {
    method: 'POST',
    body: JSON.stringify({ title, description }),
  });
}

export function getDashboard(dashboardId) {
  return request(`/api/dashboards/${dashboardId}`);
}

export function renameDashboard(dashboardId, title, description) {
  const payload = { title };
  if (description !== undefined) {
    payload.description = description;
  }
  return request(`/api/dashboards/${dashboardId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteDashboard(dashboardId) {
  return request(`/api/dashboards/${dashboardId}`, { method: 'DELETE' });
}

export function getDashboardShares(dashboardId) {
  return request(`/api/dashboards/${dashboardId}/shares`);
}

export function shareDashboard(dashboardId, email) {
  return request(`/api/dashboards/${dashboardId}/shares`, {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function unshareDashboard(dashboardId, userId) {
  return request(`/api/dashboards/${dashboardId}/shares/${userId}`, {
    method: 'DELETE',
  });
}

export function saveChart(dashboardId, chart) {
  return request(`/api/dashboards/${dashboardId}/charts`, {
    method: 'POST',
    body: JSON.stringify(chart),
  });
}

export function getChart(chartId) {
  return request(`/api/charts/${chartId}`);
}

export function updateChart(chartId, chart) {
  return request(`/api/charts/${chartId}`, {
    method: 'PUT',
    body: JSON.stringify(chart),
  });
}

export function reorderCharts(dashboardId, chartIds) {
  return request(`/api/dashboards/${dashboardId}/charts/order`, {
    method: 'PUT',
    body: JSON.stringify({ chart_ids: chartIds }),
  });
}

export function updateDashboardLayout(dashboardId, items) {
  return request(`/api/dashboards/${dashboardId}/layout`, {
    method: 'PUT',
    body: JSON.stringify({ items }),
  });
}

export function deleteChart(chartId) {
  return request(`/api/charts/${chartId}`, { method: 'DELETE' });
}

export function refreshChart(chartId) {
  return request(`/api/charts/${chartId}/refresh`, { method: 'POST' });
}

export function sendChat(messages) {
  return request('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ messages }),
  });
}

export function runQuery(sqlQuery) {
  return request('/api/query', {
    method: 'POST',
    body: JSON.stringify({ sql_query: sqlQuery }),
  });
}
