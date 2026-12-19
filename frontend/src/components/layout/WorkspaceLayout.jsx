import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { createDashboard, listDashboards } from '../../api';
import { dashboardPath } from '../../lib/routes';
import AppShell from './AppShell';
import MenuBar from './MenuBar';
import Sidebar from './Sidebar';
import DashboardModal from '../dashboards/DashboardModal';

const SIDEBAR_KEY = 'framespace-sidebar-collapsed';

function readCollapsedState() {
  try {
    return sessionStorage.getItem(SIDEBAR_KEY) === 'true';
  } catch {
    return false;
  }
}

export default function WorkspaceLayout({
  user,
  onSignOut,
  breadcrumbs = [],
  menuActions,
  dashboards: externalDashboards,
  chartCounts,
  onDashboardCreated,
  fullHeight = false,
  children,
}) {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(readCollapsedState);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [fetchedDashboards, setFetchedDashboards] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const rawDashboards = externalDashboards ?? fetchedDashboards;
  const dashboards = chartCounts
    ? rawDashboards.map((board) => {
        const count = chartCounts[board.id];
        return count !== undefined && board.chart_count !== count
          ? { ...board, chart_count: count }
          : board;
      })
    : rawDashboards;

  useEffect(() => {
    if (externalDashboards) return undefined;
    let active = true;
    listDashboards()
      .then((data) => {
        if (active) setFetchedDashboards(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [externalDashboards]);

  function handleToggleSidebar() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem(SIDEBAR_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  async function handleCreateSubmit(title, description) {
    setCreating(true);
    try {
      const created = await createDashboard(title, description);
      setCreateOpen(false);
      if (onDashboardCreated) {
        onDashboardCreated(created);
      } else {
        setFetchedDashboards((prev) => [created, ...prev]);
        navigate(dashboardPath(created.id));
      }
    } finally {
      setCreating(false);
    }
  }

  return (
    <AppShell className={`flex flex-col ${fullHeight ? 'lg:h-screen lg:overflow-hidden' : ''}`}>
      <MenuBar
        user={user}
        onSignOut={onSignOut}
        breadcrumbs={breadcrumbs}
        actions={menuActions}
        onOpenMobileSidebar={() => setMobileOpen(true)}
      />

      <div className={`flex flex-1 ${fullHeight ? 'lg:min-h-0' : ''}`}>
        <Sidebar
          user={user}
          onSignOut={onSignOut}
          dashboards={dashboards}
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onToggleCollapse={handleToggleSidebar}
          onCreateDashboard={() => setCreateOpen(true)}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <div className={`min-w-0 flex-1 ${fullHeight ? 'lg:flex lg:min-h-0 lg:flex-col' : ''}`}>
          {children}
        </div>
      </div>

      <DashboardModal
        open={createOpen}
        mode="create"
        submitting={creating}
        onSubmit={handleCreateSubmit}
        onClose={() => setCreateOpen(false)}
      />
    </AppShell>
  );
}
