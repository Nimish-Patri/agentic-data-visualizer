import { Link, matchPath, useLocation } from 'react-router';
import {
  Eye,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import { dashboardPath, ROUTES } from '../../lib/routes';
import { useTheme } from '../../lib/useTheme';
import Avatar from '../ui/Avatar';

const ROW_BASE =
  'fb-interactive flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg border px-[13px] text-sm font-medium whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70';

function SectionHeader({ label, collapsed }) {
  return (
    <div className="relative flex h-6 items-center overflow-hidden px-[13px]">
      <span
        className={`h-px w-full bg-line transition-opacity ${
          collapsed ? 'opacity-100 delay-150 duration-250 ease-out' : 'opacity-0 duration-100'
        }`}
        aria-hidden="true"
      />
      <span
        className={`type-section absolute left-[13px] whitespace-nowrap text-ink-muted/80 transition-opacity ${
          collapsed
            ? 'pointer-events-none opacity-0 duration-100'
            : 'opacity-100 delay-150 duration-300 ease-out'
        }`}
      >
        {label}
      </span>
    </div>
  );
}

function SidebarLink({ to, icon: Icon, label, active, collapsed, badge, onNavigate }) {
  return (
    <Link
      to={to}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      className={`${ROW_BASE} ${
        active
          ? 'border-accent/35 bg-accent/12 text-accent'
          : 'border-transparent text-ink-muted hover:border-line hover:bg-surface-raised hover:text-ink'
      }`}
    >
      <Icon className="h-5 w-5 shrink-0" />
      {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
      {!collapsed && badge !== undefined && (
        <span className="shrink-0 rounded-full border border-line bg-canvas px-2 py-0.5 font-mono text-[11px] tabular-nums text-ink-muted">
          {badge}
        </span>
      )}
    </Link>
  );
}

function SidebarContent({
  user,
  onSignOut,
  dashboards = [],
  collapsed = false,
  onToggleCollapse,
  onCreateDashboard,
  onCloseMobile,
  isMobile = false,
}) {
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const isHome = Boolean(matchPath({ path: ROUTES.dashboards, end: true }, pathname));
  const addMatch = matchPath({ path: ROUTES.dashboardAdd, end: true }, pathname);
  const boardMatch = addMatch || matchPath({ path: ROUTES.dashboard, end: true }, pathname);
  const activeBoardId = boardMatch?.params?.dashboardId || null;
  const isAddRoute = Boolean(addMatch);
  const displayName = user?.name || user?.email || 'Account';

  return (
    <div className="flex h-full flex-col bg-surface">
      {isMobile && (
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-4">
          <span className="type-section text-ink-muted">Navigation</span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="fb-interactive inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line text-ink-muted hover:border-line-strong hover:bg-surface-raised hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="p-3 pb-1">
        <button
          type="button"
          onClick={() => {
            onCloseMobile?.();
            onCreateDashboard?.();
          }}
          title={collapsed ? 'Create' : undefined}
          className="fb-interactive flex h-11 w-full cursor-pointer items-center gap-3 overflow-hidden rounded-lg bg-accent px-[14px] text-sm font-semibold text-accent-ink whitespace-nowrap hover:bg-accent-hover hover:shadow-[0_8px_20px_-8px_rgba(16,185,129,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          <Plus className="h-5 w-5 shrink-0" />
          {!collapsed && <span>Create</span>}
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        <div className="space-y-1">
          <SectionHeader label="Workspace" collapsed={collapsed} />
          <SidebarLink
            to={ROUTES.dashboards}
            icon={LayoutGrid}
            label="All Dashboards"
            active={isHome}
            collapsed={collapsed}
            badge={dashboards.length}
            onNavigate={onCloseMobile}
          />
        </div>

        <div className="space-y-1">
          <SectionHeader label="Recent" collapsed={collapsed} />
          {dashboards.length === 0 ? (
            <p
              className={`h-8 overflow-hidden whitespace-nowrap px-[13px] py-2 text-xs text-ink-muted/75 transition-opacity ${
                collapsed
                  ? 'pointer-events-none opacity-0 duration-100'
                  : 'opacity-100 delay-150 duration-300 ease-out'
              }`}
              aria-hidden={collapsed}
            >
              No dashboards yet.
            </p>
          ) : (
            dashboards.map((board) => (
              <SidebarLink
                key={board.id}
                to={dashboardPath(board.id)}
                icon={board.is_owner === false ? Eye : LayoutDashboard}
                label={board.title}
                active={String(board.id) === String(activeBoardId) && !isAddRoute}
                collapsed={collapsed}
                badge={board.chart_count}
                onNavigate={onCloseMobile}
              />
            ))
          )}
        </div>
      </div>

      {!isMobile && (
        <div className="shrink-0 px-3 pb-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`${ROW_BASE} cursor-pointer border-line/70 text-ink-muted hover:border-line-strong hover:bg-surface-raised hover:text-ink`}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-5 w-5 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="h-5 w-5 shrink-0" />
                <span className="truncate">Collapse</span>
              </>
            )}
          </button>
        </div>
      )}

      {user && (
        <div className="shrink-0 space-y-1 border-t border-line p-3">
          <div
            title={collapsed ? displayName : undefined}
            className="flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg px-2 whitespace-nowrap"
          >
            <Avatar user={user} size="sm" />
            {!collapsed && (
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
                {displayName}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={collapsed ? (isDark ? 'Light mode' : 'Dark mode') : undefined}
            className={`${ROW_BASE} cursor-pointer border-transparent text-ink-muted hover:border-line hover:bg-surface-raised hover:text-ink`}
          >
            {isDark ? (
              <Sun className="h-5 w-5 shrink-0" />
            ) : (
              <Moon className="h-5 w-5 shrink-0" />
            )}
            {!collapsed && <span>{isDark ? 'Light mode' : 'Dark mode'}</span>}
          </button>

          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              title={collapsed ? 'Sign out' : undefined}
              className={`${ROW_BASE} cursor-pointer border-transparent text-ink-muted hover:border-danger/30 hover:bg-danger/12 hover:text-danger`}
            >
              <LogOut className="h-5 w-5 shrink-0" />
              {!collapsed && <span>Sign out</span>}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function Sidebar({
  user,
  onSignOut,
  dashboards = [],
  collapsed = false,
  mobileOpen = false,
  onToggleCollapse,
  onCreateDashboard,
  onCloseMobile,
}) {
  return (
    <>
      <aside
        className={`hidden shrink-0 border-r border-line transition-[width] duration-200 ease-out lg:block ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-16 h-[calc(100vh-4rem)]">
          <SidebarContent
            user={user}
            onSignOut={onSignOut}
            dashboards={dashboards}
            collapsed={collapsed}
            onToggleCollapse={onToggleCollapse}
            onCreateDashboard={onCreateDashboard}
          />
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs animate-fade-in"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[82vw] border-r border-line shadow-2xl">
            <SidebarContent
              user={user}
              onSignOut={onSignOut}
              dashboards={dashboards}
              collapsed={false}
              onCreateDashboard={onCreateDashboard}
              onCloseMobile={onCloseMobile}
              isMobile
            />
          </aside>
        </div>
      )}
    </>
  );
}
