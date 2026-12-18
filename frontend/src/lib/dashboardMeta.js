const META_KEY = 'frameboard-dashboard-meta';

function readAllMeta() {
  try {
    const raw = localStorage.getItem(META_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeAllMeta(meta) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage errors
  }
}

export function getDashboardDescription(id) {
  const all = readAllMeta();
  return all[String(id)]?.description || '';
}

export function setDashboardDescription(id, description) {
  const all = readAllMeta();
  all[String(id)] = {
    ...(all[String(id)] || {}),
    description: (description || '').trim(),
  };
  writeAllMeta(all);
}

export function deleteDashboardDescription(id) {
  const all = readAllMeta();
  delete all[String(id)];
  writeAllMeta(all);
}
