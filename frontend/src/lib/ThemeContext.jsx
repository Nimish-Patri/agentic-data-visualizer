import { useEffect, useRef, useState } from 'react';
import { ThemeContext } from './useTheme';

const STORAGE_KEY = 'frameboard-theme';

function readInitialTheme() {
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readInitialTheme);
  const timerRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      sessionStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  function runWithTransition(updater) {
    const root = document.documentElement;
    root.classList.add('theme-transitioning');
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setThemeState(updater);
    timerRef.current = window.setTimeout(() => {
      root.classList.remove('theme-transitioning');
    }, 460);
  }

  function setTheme(next) {
    runWithTransition(() => (next === 'light' ? 'light' : 'dark'));
  }

  function toggleTheme() {
    runWithTransition((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
