/**
 * SkyCast Theme Manager (Light & Dark Mode)
 * -----------------------------------------
 * Manages accessible light/dark theme switching using:
 * - Separate LocalStorage key (`skycast_theme_preference`)
 * - System preference detection via `prefers-color-scheme`
 * - Graceful fallback if browser LocalStorage is disabled or corrupted
 */

const THEME_STORAGE_KEY = 'skycast_theme_preference';

/**
 * Safely reads the stored theme preference from LocalStorage.
 * @returns {'light' | 'dark' | null}
 */
function readStoredTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
    return null;
  } catch (error) {
    console.warn('Theme preference could not be read from LocalStorage:', error);
    return null;
  }
}

/**
 * Safely persists the user's selected theme to LocalStorage.
 * @param {'light' | 'dark'} theme
 */
function saveThemePreference(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (error) {
    console.warn('Theme preference could not be saved to LocalStorage:', error);
  }
}

/**
 * Detects the operating system's preferred color scheme.
 * @returns {'light' | 'dark'}
 */
function getSystemTheme() {
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

/**
 * Applies the active theme to the root <html> element and synchronizes
 * the accessible theme toggle button attributes and label.
 *
 * @param {'light' | 'dark'} theme
 * @param {HTMLButtonElement | null} toggleButton
 */
export function applyTheme(theme, toggleButton = null) {
  const resolvedTheme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', resolvedTheme);

  if (toggleButton) {
    const isDark = resolvedTheme === 'dark';
    toggleButton.setAttribute('aria-pressed', String(isDark));
    toggleButton.setAttribute(
      'aria-label',
      isDark ? 'Switch to light mode' : 'Switch to dark mode'
    );

    const labelSpan = toggleButton.querySelector('[data-theme-label]');
    if (labelSpan) {
      labelSpan.textContent = isDark ? 'Light mode' : 'Dark mode';
    }

    const sunIcon = toggleButton.querySelector('[data-icon-sun]');
    const moonIcon = toggleButton.querySelector('[data-icon-moon]');
    if (sunIcon && moonIcon) {
      sunIcon.hidden = !isDark;
      moonIcon.hidden = isDark;
    }
  }

  return resolvedTheme;
}

/**
 * Initializes theme state from LocalStorage or OS preference, wires the toggle
 * button, and listens for OS theme changes when no manual override is saved.
 *
 * @param {HTMLButtonElement | null} toggleButton
 * @param {(theme: 'light' | 'dark') => void} [onThemeChange]
 * @returns {'light' | 'dark'}
 */
export function initializeTheme(toggleButton, onThemeChange) {
  const storedTheme = readStoredTheme();
  let currentTheme = storedTheme || getSystemTheme();

  applyTheme(currentTheme, toggleButton);

  if (toggleButton) {
    toggleButton.addEventListener('click', () => {
      currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
      saveThemePreference(currentTheme);
      applyTheme(currentTheme, toggleButton);
      if (typeof onThemeChange === 'function') {
        onThemeChange(currentTheme);
      }
    });
  }

  if (typeof window.matchMedia === 'function') {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = (event) => {
      // Only auto-switch if the user hasn't explicitly saved a preference.
      if (!readStoredTheme()) {
        currentTheme = event.matches ? 'dark' : 'light';
        applyTheme(currentTheme, toggleButton);
        if (typeof onThemeChange === 'function') {
          onThemeChange(currentTheme);
        }
      }
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleSystemChange);
    }
  }

  return currentTheme;
}
