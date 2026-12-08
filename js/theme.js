import { APP_CONFIG, STORAGE_KEYS } from './config.js';

/**
 * Loads the persisted theme from localStorage, falling back to APP_CONFIG.DEFAULT_THEME.
 * @returns {'dark'|'light'} Active theme name.
 */
export function loadTheme() {
  const stored = localStorage.getItem(STORAGE_KEYS.THEME);
  if (stored === 'dark' || stored === 'light') return stored;
  return APP_CONFIG.DEFAULT_THEME;
}

/**
 * Persists the selected theme to localStorage independently from resettable settings.
 * @param {'dark'|'light'} theme - Theme to store.
 */
export function saveTheme(theme) {
  localStorage.setItem(STORAGE_KEYS.THEME, theme);
}

/**
 * Syncs the footer theme toggle button's aria-pressed state with the active theme.
 * @param {'dark'|'light'} theme - Active theme name.
 */
function updateThemeSwitchUI(theme) {
  const themeBtn = document.getElementById('theme-toggle-btn');
  if (!themeBtn) return;
  themeBtn.setAttribute('aria-pressed', String(theme === 'dark'));
}

/**
 * Applies a theme to the document, optionally animating a circular reveal via
 * the View Transition API anchored at the footer theme switch.
 * @param {'dark'|'light'} theme - Theme to apply.
 * @param {boolean} [useTransition=false] - Whether to animate the theme change.
 */
export function applyTheme(theme, useTransition = false) {
  const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
  if (currentTheme === theme) return;

  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!useTransition || prefersReducedMotion || !document.startViewTransition) {
    document.documentElement.setAttribute('data-theme', theme);
    updateThemeSwitchUI(theme);
    return;
  }

  const themeBtn = document.getElementById('theme-toggle-btn');
  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;

  if (themeBtn) {
    const rect = themeBtn.getBoundingClientRect();
    x = rect.left + rect.width / 2;
    y = rect.top + rect.height / 2;
  }

  document.documentElement.style.setProperty('--theme-toggle-x', `${x}px`);
  document.documentElement.style.setProperty('--theme-toggle-y', `${y}px`);

  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const transition = document.startViewTransition(() => {
    document.documentElement.setAttribute('data-theme', theme);
    updateThemeSwitchUI(theme);
  });

  transition.ready.then(() => {
    document.documentElement.animate(
      {
        clipPath: [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${endRadius}px at ${x}px ${y}px)`,
        ],
      },
      {
        duration: 450,
        easing: 'ease-in-out',
        pseudoElement: '::view-transition-new(root)',
        fill: 'forwards',
      }
    );
  });
}

/**
 * Wires the footer theme toggle button and syncs its initial pressed state.
 */
export function initThemeSwitch() {
  const themeBtn = document.getElementById('theme-toggle-btn');
  if (!themeBtn) return;

  updateThemeSwitchUI(document.documentElement.getAttribute('data-theme') || 'dark');

  themeBtn.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

    saveTheme(newTheme);
    applyTheme(newTheme, true);
  });
}
