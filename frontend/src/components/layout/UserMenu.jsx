import { useEffect, useRef, useState } from 'react';
import { LogOut } from 'lucide-react';
import Avatar from '../ui/Avatar';

export default function UserMenu({ user, onSignOut }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function handlePointerDown(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!user) return null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Account menu"
        aria-expanded={open}
        aria-haspopup="menu"
        className="fb-interactive inline-flex cursor-pointer items-center rounded-full p-0.5 hover:ring-2 hover:ring-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <Avatar user={user} size="md" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-48 overflow-hidden rounded-xl border border-line-strong bg-surface p-1.5 shadow-(--shadow-tooltip) animate-fade-in"
        >
          {(user.name || user.email) && (
            <div className="mb-1 border-b border-line px-3 py-2">
              {user.name && (
                <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
              )}
              {user.email && (
                <p className="truncate text-xs text-ink-muted">{user.email}</p>
              )}
            </div>
          )}

          {onSignOut && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
              className="group flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-ink transition-colors duration-150 hover:bg-danger/12 hover:text-danger"
            >
              <LogOut className="h-4 w-4 text-ink-muted transition-colors duration-150 group-hover:text-danger" />
              Sign out
            </button>
          )}
        </div>
      )}
    </div>
  );
}
