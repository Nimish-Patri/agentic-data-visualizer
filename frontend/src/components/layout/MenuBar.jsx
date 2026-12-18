import { Link } from 'react-router';
import { ChevronRight, Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { ROUTES } from '../../lib/routes';
import BrandMark from './BrandMark';
import ThemeToggle from './ThemeToggle';
import UserMenu from './UserMenu';

export default function MenuBar({
  breadcrumbs = [],
  actions,
  user,
  onSignOut,
  sidebarCollapsed = false,
  onToggleSidebar,
  onOpenMobileSidebar,
}) {
  return (
    <header className="sticky top-0 z-30 h-16 shrink-0 border-b border-line bg-surface/90 backdrop-blur-md">
      <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6 lg:pl-4">
        <div className="flex min-w-0 items-center gap-4">
          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={onOpenMobileSidebar}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface-raised text-ink transition-colors hover:border-line-strong lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface-raised text-ink-muted transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 lg:inline-flex"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-5 w-5" />
              ) : (
                <PanelLeftClose className="h-5 w-5" />
              )}
            </button>

            <Link
              to={ROUTES.dashboards}
              className="inline-flex shrink-0 items-center rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
            >
              <BrandMark />
            </Link>
          </div>

          {breadcrumbs.length > 0 && (
            <nav
              aria-label="Breadcrumb"
              className="hidden min-w-0 items-center gap-2 border-l border-line pl-4 sm:flex"
            >
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <div key={`${crumb.label}-${idx}`} className="flex min-w-0 items-center gap-2">
                    {idx > 0 && <ChevronRight className="h-4 w-4 shrink-0 text-line-strong" />}
                    {crumb.to && !isLast ? (
                      <Link
                        to={crumb.to}
                        className="truncate text-sm font-medium text-ink-muted transition-colors hover:text-ink"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span className="truncate text-sm font-semibold text-ink">
                        {crumb.label}
                      </span>
                    )}
                  </div>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {actions}
          <ThemeToggle />
          <UserMenu user={user} onSignOut={onSignOut} />
        </div>
      </div>
    </header>
  );
}
