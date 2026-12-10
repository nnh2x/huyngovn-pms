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
 * Professional enterprise palettes: petrol-teal primary on deep saturated
 * navy, cool-tinted neutrals. All text tokens meet WCAG AA (>= 4.5:1) on
 * their intended surfaces in both modes.
 */
export const PALETTES: Record<ThemeId, Palette> = {
  light: {
    id: 'light',
    label: 'Light',
    colorPrimary: '#176B5B',
    colorPrimaryHover: '#125447',
    sidebarBg: '#172421',
    sidebarNavActive: '#293B35',
    sidebarAccent: '#8CC5A8',
    colorText: '#182522',
    colorTextSecondary: '#586862',
    colorBgLayout: '#F3F5F2',
    colorBgContainer: '#FFFFFF',
    colorBorder: '#DDE3DE',
  },
  dark: {
    id: 'dark',
    label: 'Dark',
    colorPrimary: '#69B99A',
    colorPrimaryHover: '#8CC5A8',
    sidebarBg: '#101A17',
    sidebarNavActive: '#263630',
    sidebarAccent: '#8CC5A8',
    colorText: '#E7EEE9',
    colorTextSecondary: '#A8B8AF',
    colorBgLayout: '#111916',
    colorBgContainer: '#19231F',
    colorBorder: '#2B3932',
  },
};

export function normalizeTheme(value: string | null): ThemeId {
  if (value === 'dark' || value === 'ink') return 'dark';
  return 'light';
}

export function isThemeId(value: string | null): value is ThemeId {
  return value === 'light' || value === 'dark';
}
