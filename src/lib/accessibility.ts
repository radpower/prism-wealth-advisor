const LARGE_TEXT_KEY = 'radar_large_text_mode';

export function getLargeTextEnabled(): boolean {
  try {
    return localStorage.getItem(LARGE_TEXT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setLargeTextEnabled(enabled: boolean): void {
  try {
    if (enabled) {
      localStorage.setItem(LARGE_TEXT_KEY, '1');
    } else {
      localStorage.removeItem(LARGE_TEXT_KEY);
    }
  } catch {
    // Ignora
  }
  applyLargeTextClass(enabled);
}

export function applyLargeTextClass(enabled: boolean): void {
  const root = document.documentElement;
  if (enabled) {
    root.classList.add('large-text');
  } else {
    root.classList.remove('large-text');
  }
}
