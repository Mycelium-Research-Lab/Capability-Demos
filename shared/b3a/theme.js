/**
 * Mycelium B3-A theme toggle.
 * Persists Command Dark vs Daylight Technical in localStorage and
 * syncs across tabs. Same key is used by Demo 5 (React) and demos 1-4 / hub.
 */
(function () {
  const KEY = 'mycelium-b3a-theme';

  function normalize(value) {
    return value === 'command-dark' ? 'command-dark' : 'daylight';
  }

  function readTheme() {
    try {
      return normalize(localStorage.getItem(KEY));
    } catch {
      return 'daylight';
    }
  }

  function syncButtons(theme) {
    document.querySelectorAll('[data-theme-set]').forEach((btn) => {
      const on = btn.getAttribute('data-theme-set') === theme;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.classList.toggle('is-active', on);
    });
    const live = document.getElementById('theme-status');
    if (live) {
      live.textContent =
        theme === 'command-dark' ? 'Theme: Command Dark' : 'Theme: Daylight Technical';
    }
  }

  function applyTheme(theme) {
    const next = normalize(theme);
    document.documentElement.setAttribute('data-theme', next);
    document.documentElement.style.colorScheme = next === 'command-dark' ? 'dark' : 'light';
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Private mode can block storage; the in-session attribute still applies.
    }
    syncButtons(next);
  }

  function bind() {
    document.querySelectorAll('[data-theme-set]').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.getAttribute('data-theme-set')));
    });
    syncButtons(readTheme());
  }

  applyTheme(readTheme());

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }

  window.addEventListener('storage', (event) => {
    if (event.key === KEY) applyTheme(event.newValue);
  });
})();
