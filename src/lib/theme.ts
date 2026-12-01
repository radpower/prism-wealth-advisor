export type ThemePreference = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = 'radar_theme_preference';

export function getStoredTheme(): ThemePreference {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // Ignora
  }
  return 'system';
}

export function setStoredTheme(pref: ThemePreference): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // Ignora
  }
}

export function applyThemePreference(pref: ThemePreference): 'light' | 'dark' {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  const resolved: 'light' | 'dark' =
    pref === 'system' ? (prefersDark ? 'dark' : 'light') : pref;

  const root = document.documentElement;
  if (resolved === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  // Atualiza a cor da barra de estado no iOS/Android PWA
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', resolved === 'dark' ? '#0B0B0D' : '#F5F5F7');
  }

  return resolved;
}

export function nextThemePreference(current: ThemePreference): ThemePreference {
  if (current === 'system') return 'light';
  if (current === 'light') return 'dark';
  return 'system';
}
