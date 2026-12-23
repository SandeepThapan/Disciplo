export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemePalette {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accentForeground: string;
  accentSubtle: string;
  success: string;
  successSubtle: string;
  warning: string;
  warningSubtle: string;
  danger: string;
  dangerSubtle: string;
}

export const lightPalette: ThemePalette = {
  background: '#F8F3EC',
  surface: '#FFFDF9',
  surfaceElevated: '#FFFDF9',
  surfaceMuted: '#F0E7DB',
  border: '#E5D9C9',
  borderStrong: '#C2AC91',
  textPrimary: '#2B1D14',
  textSecondary: '#5C4838',
  textMuted: '#735D4B',
  accent: '#7B4A2B',
  accentHover: '#633A20',
  accentForeground: '#FFFFFF',
  accentSubtle: '#F3E3D3',
  success: '#3F6B35',
  successSubtle: '#E6EFDD',
  warning: '#8F4C0A',
  warningSubtle: '#FBEBD0',
  danger: '#B3372B',
  dangerSubtle: '#FBE7E2',
};

export const darkPalette: ThemePalette = {
  background: '#17110D',
  surface: '#211914',
  surfaceElevated: '#2A201A',
  surfaceMuted: '#35291F',
  border: '#3D3026',
  borderStrong: '#75604F',
  textPrimary: '#F7F0E8',
  textSecondary: '#CDBDAD',
  textMuted: '#B39F8D',
  accent: '#DDA777',
  accentHover: '#E9BE95',
  accentForeground: '#2B1708',
  accentSubtle: '#452E1D',
  success: '#9CCB86',
  successSubtle: '#263A1E',
  warning: '#F0B75E',
  warningSubtle: '#44300F',
  danger: '#F49A8C',
  dangerSubtle: '#4A231D',
};

export const palettes: Record<ResolvedTheme, ThemePalette> = {
  light: lightPalette,
  dark: darkPalette,
};

export function getThemePalette(theme: ResolvedTheme): ThemePalette {
  return palettes[theme];
}
