import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../lib/useTheme';

export default function ThemeToggle({ className = '' }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`fb-interactive inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface-raised px-3 text-sm font-medium text-ink hover:border-line-strong hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas ${className}`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-warn" />
      ) : (
        <Moon className="h-4 w-4 text-accent-2" />
      )}
      <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
    </button>
  );
}
