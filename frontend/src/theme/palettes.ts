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

export const PALETTES: Record<ThemeId, Palette> = {
  light: {
    id: 'light',
    label: 'Light',
    colorPrimary: '#2563EB',
    colorPrimaryHover: '#1D4ED8',
    sidebarBg: '#101827',
    sidebarNavActive: '#1E293B',
    sidebarAccent: '#93C5FD',
    colorText: '#0F172A',
    colorTextSecondary: '#64748B',
    colorBgLayout: '#F5F7FA',
    colorBgContainer: '#FFFFFF',
    colorBorder: '#E2E8F0',
  },
  dark: {
    id: 'dark',
    label: 'Dark',
    colorPrimary: '#2563EB',
    colorPrimaryHover: '#3B82F6',
    sidebarBg: '#101827',
    sidebarNavActive: '#1E293B',
    sidebarAccent: '#93C5FD',
    colorText: '#E2E8F0',
    colorTextSecondary: '#94A3B8',
    colorBgLayout: '#0B1220',
    colorBgContainer: '#111827',
    colorBorder: '#1E293B',
  },
};

export function normalizeTheme(value: string | null): ThemeId {
  if (value === 'dark' || value === 'ink') return 'dark';
  return 'light';
}

export function isThemeId(value: string | null): value is ThemeId {
  return value === 'light' || value === 'dark';
}
