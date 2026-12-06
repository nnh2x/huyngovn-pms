export type ThemeId = 'harbor' | 'forest' | 'ink';

export type Palette = {
  id: ThemeId;
  label: string;
  colorPrimary: string;
  colorPrimaryHover: string;
  sidebarBg: string;
  sidebarNavActive: string;
  sidebarAccent: string;
};

export const THEME_STORAGE_KEY = 'procura-theme';

export const PALETTES: Record<ThemeId, Palette> = {
  harbor: {
    id: 'harbor',
    label: 'Harbor',
    colorPrimary: '#0E4D6C',
    colorPrimaryHover: '#0A3D56',
    sidebarBg: '#0E1726',
    sidebarNavActive: '#17304A',
    sidebarAccent: '#7EB6D6',
  },
  forest: {
    id: 'forest',
    label: 'Forest',
    colorPrimary: '#1F4B3A',
    colorPrimaryHover: '#17382C',
    sidebarBg: '#12211C',
    sidebarNavActive: '#1E3A30',
    sidebarAccent: '#8FCBB4',
  },
  ink: {
    id: 'ink',
    label: 'Ink',
    colorPrimary: '#1E3A5F',
    colorPrimaryHover: '#162C49',
    sidebarBg: '#121826',
    sidebarNavActive: '#243044',
    sidebarAccent: '#9BB4D6',
  },
};

export function isThemeId(value: string | null): value is ThemeId {
  return value === 'harbor' || value === 'forest' || value === 'ink';
}
