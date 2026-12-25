import { useEffect, useState } from 'react';
import { applyTheme, MyceliumTheme, readStoredTheme, THEME_STORAGE_KEY } from '../theme';

function SunIcon() {
  return (
    <svg className="theme-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="square"
        d="M12 2.75v1.8M12 19.45v1.8M2.75 12h1.8M19.45 12h1.8M5.22 5.22l1.27 1.27M17.51 17.51l1.27 1.27M5.22 18.78l1.27-1.27M17.51 6.49l1.27-1.27"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg className="theme-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        d="M15.35 3.9A8.5 8.5 0 1 0 20.1 14.2 6.7 6.7 0 0 1 15.35 3.9z"
      />
    </svg>
  );
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<MyceliumTheme>(readStoredTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      setTheme(event.newValue === 'command-dark' ? 'command-dark' : 'daylight');
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return (
    <>
      <p id="theme-status" className="sr-only" aria-live="polite">
        {theme === 'command-dark' ? 'Theme: Command Dark' : 'Theme: Daylight Technical'}
      </p>
      <div className="theme-switch" role="group" aria-label="Color theme">
        <button
          type="button"
          className={theme === 'daylight' ? 'theme-opt is-active' : 'theme-opt'}
          data-theme-set="daylight"
          aria-pressed={theme === 'daylight'}
          aria-label="Daylight Technical"
          title="Daylight Technical"
          onClick={() => setTheme('daylight')}
        >
          <SunIcon />
        </button>
        <button
          type="button"
          className={theme === 'command-dark' ? 'theme-opt is-active' : 'theme-opt'}
          data-theme-set="command-dark"
          aria-pressed={theme === 'command-dark'}
          aria-label="Command Dark"
          title="Command Dark"
          onClick={() => setTheme('command-dark')}
        >
          <MoonIcon />
        </button>
      </div>
    </>
  );
}
