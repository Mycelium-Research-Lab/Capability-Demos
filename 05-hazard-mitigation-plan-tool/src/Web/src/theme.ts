export const THEME_STORAGE_KEY = 'mycelium-b3a-theme';

export type MyceliumTheme = 'daylight' | 'command-dark';

export function readStoredTheme(): MyceliumTheme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'command-dark' ? 'command-dark' : 'daylight';
  } catch {
    return 'daylight';
  }
}

export function applyTheme(theme: MyceliumTheme): void {
  const next: MyceliumTheme = theme === 'command-dark' ? 'command-dark' : 'daylight';
  document.documentElement.setAttribute('data-theme', next);
  document.documentElement.style.colorScheme = next === 'command-dark' ? 'dark' : 'light';
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Private mode can block storage; the in-session attribute still applies.
  }
}
