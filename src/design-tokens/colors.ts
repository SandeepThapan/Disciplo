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
  background: '#FAFAFA',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#F4F4F5',
  border: '#E4E4E7',
  borderStrong: '#D4D4D8',
  textPrimary: '#09090B',
  textSecondary: '#52525B',
  textMuted: '#71717A',
  accent: '#4F46E5',
  accentHover: '#4338CA',
  accentForeground: '#FFFFFF',
  accentSubtle: '#EEF2FF',
  success: '#10B981',
  successSubtle: '#ECFDF5',
  warning: '#F59E0B',
  warningSubtle: '#FFFBEB',
  danger: '#EF4444',
  dangerSubtle: '#FEF2F2',
};

export const darkPalette: ThemePalette = {
  background: '#09090B',
  surface: '#111113',
  surfaceElevated: '#18181B',
  surfaceMuted: '#1F1F23',
  border: '#27272A',
  borderStrong: '#3F3F46',
  textPrimary: '#FAFAFA',
  textSecondary: '#A1A1AA',
  textMuted: '#71717A',
  accent: '#6366F1',
  accentHover: '#818CF8',
  accentForeground: '#FFFFFF',
  accentSubtle: '#1E1B4B',
  success: '#10B981',
  successSubtle: '#064E3B',
  warning: '#F59E0B',
  warningSubtle: '#451A03',
  danger: '#EF4444',
  dangerSubtle: '#450A0A',
};

export const palettes: Record<ResolvedTheme, ThemePalette> = {
  light: lightPalette,
  dark: darkPalette,
};

export function getThemePalette(theme: ResolvedTheme): ThemePalette {
  return palettes[theme];
}
