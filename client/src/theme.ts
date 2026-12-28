export type ThemeId = 'dark' | 'paper' | 'cream' | 'light-yellow' | 'mint' | 'rose';

export interface ThemeOption {
  id: ThemeId;
  label: string;
  emoji: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  { id: 'dark', label: 'Dark', emoji: '🌙' },
  { id: 'paper', label: 'Paper', emoji: '📄' },
  { id: 'cream', label: 'Cream', emoji: '🥛' },
  { id: 'light-yellow', label: 'Light Yellow', emoji: '🌾' },
  { id: 'mint', label: 'Mint', emoji: '🍃' },
  { id: 'rose', label: 'Rose', emoji: '🌸' },
];

const THEME_STORAGE_KEY = 'glucoguide_theme';

export function getSavedTheme(): ThemeId {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  if (THEME_OPTIONS.some((t) => t.id === saved)) {
    return saved as ThemeId;
  }
  return 'paper';
}

export function applyTheme(theme: ThemeId): void {
  localStorage.setItem(THEME_STORAGE_KEY, theme);
  document.documentElement.setAttribute('data-theme', theme);
}
