export type ThemeId = 'light' | 'dark';

export type Palette = {
  id: ThemeId;
  label: string;
  colorPrimary: string;
  colorPrimaryHover: string;
  sidebarBg: string;
  sidebarNavActive: string;
  sidebarAccent: string;
  colorText: string;
  colorTextSecondary: string;
  colorBgLayout: string;
  colorBgContainer: string;
  colorBorder: string;
};

export const THEME_STORAGE_KEY = 'procura-theme';

/**
 * Professional enterprise palettes: deep navy + azure primary, warm-neutral
 * surfaces, navy-tinted ink. All text tokens meet WCAG AA (>= 4.5:1) on
 * their intended surfaces in both modes.
 */
export const PALETTES: Record<ThemeId, Palette> = {
  light: {
    id: 'light',
    label: 'Light',
    colorPrimary: '#1D4ED8',
    colorPrimaryHover: '#1E40AF',
    sidebarBg: '#0B1B33',
    sidebarNavActive: '#16294A',
    sidebarAccent: '#8FB6FF',
    colorText: '#12233B',
    colorTextSecondary: '#52637A',
    colorBgLayout: '#F4F5F7',
    colorBgContainer: '#FFFFFF',
    colorBorder: '#E2E7EF',
  },
  dark: {
    id: 'dark',
    label: 'Dark',
    colorPrimary: '#5B8DEF',
    colorPrimaryHover: '#7DA6F5',
    sidebarBg: '#081426',
    sidebarNavActive: '#12233F',
    sidebarAccent: '#8FB6FF',
    colorText: '#E8EEF7',
    colorTextSecondary: '#9DB0C9',
    colorBgLayout: '#0A1424',
    colorBgContainer: '#0F1D33',
    colorBorder: '#20334F',
  },
};

export function normalizeTheme(value: string | null): ThemeId {
  if (value === 'dark' || value === 'ink') return 'dark';
  return 'light';
}

export function isThemeId(value: string | null): value is ThemeId {
  return value === 'light' || value === 'dark';
}
