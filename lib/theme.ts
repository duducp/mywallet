export type Theme = 'light' | 'dark' | 'system';

export const THEME_KEY = 'mywallet:tema';

export function readTheme(): Theme {
  if (typeof window === 'undefined') return 'system';
  try {
    const savedValue = localStorage.getItem(THEME_KEY);
    return savedValue === 'light' || savedValue === 'dark' || savedValue === 'system' ? savedValue : 'system';
  } catch {
    return 'system';
  }
}

function resolveTheme(theme: Theme): 'light' | 'dark' {
  if (theme === 'system' && typeof window !== 'undefined') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return theme === 'dark' ? 'dark' : 'light';
}

export function applyTheme(theme: Theme): void {
  if (typeof document === 'undefined') return;
  const resolved = resolveTheme(theme);
  const dark = resolved === 'dark';
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage bloqueado: ainda aplica nesta sessão.
  }
  applyTheme(theme);
}
