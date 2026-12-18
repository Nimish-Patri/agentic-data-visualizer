import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { createDashboard, listDashboards } from '../../api';
import { setDashboardDescription } from '../../lib/dashboardMeta';
import AppShell from './AppShell';
import MenuBar from './MenuBar';
import Sidebar from './Sidebar';
import DashboardModal from '../dashboards/DashboardModal';

const SIDEBAR_KEY = 'frameboard-sidebar-collapsed';

function readCollapsedState() {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === 'true';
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

  const dashboards = externalDashboards ?? fetchedDashboards;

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
        localStorage.setItem(SIDEBAR_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  async function handleCreateSubmit(title, description) {
    setCreating(true);
    try {
      const created = await createDashboard(title);
      if (description) {
        setDashboardDescription(created.id, description);
      }
      setCreateOpen(false);
      if (onDashboardCreated) {
        onDashboardCreated(created, description);
      } else {
        setFetchedDashboards((prev) => [created, ...prev]);
        navigate(`/d/${created.id}`);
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
        sidebarCollapsed={collapsed}
        onToggleSidebar={handleToggleSidebar}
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
