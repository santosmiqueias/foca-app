import { useColorScheme } from 'react-native';

const palette = {
  light: {
    background: '#F6F7FB',
    surface: '#FFFFFF',
    surfaceAlt: '#EEF0F6',
    border: '#E3E6EF',
    text: '#0F172A',
    textSecondary: '#5B6477',
    textMuted: '#8B93A7',
    primary: '#4F46E5',
    primaryPressed: '#4338CA',
    primarySoft: '#ECEBFF',
    onPrimary: '#FFFFFF',
    success: '#059669',
    successSoft: '#E5F7EF',
    warning: '#D97706',
    warningSoft: '#FFF3DE',
    danger: '#DC2626',
    dangerSoft: '#FDECEC',
    info: '#2563EB',
    infoSoft: '#E7EFFF',
    focus: '#7C3AED',
    focusSoft: '#F1E9FF',
  },
  dark: {
    background: '#0B1020',
    surface: '#131A2E',
    surfaceAlt: '#1A2340',
    border: '#243052',
    text: '#EEF1F8',
    textSecondary: '#A8B2CA',
    textMuted: '#7381A0',
    primary: '#7C74FF',
    primaryPressed: '#9089FF',
    primarySoft: '#23265A',
    onPrimary: '#FFFFFF',
    success: '#34D399',
    successSoft: '#10302A',
    warning: '#FBBF24',
    warningSoft: '#33280F',
    danger: '#F87171',
    dangerSoft: '#3A1820',
    info: '#60A5FA',
    infoSoft: '#15284D',
    focus: '#A78BFA',
    focusSoft: '#2A1F4D',
  },
} as const;

export type ThemeColors = { [K in keyof typeof palette.light]: string };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

export const type = {
  hero: { fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  title: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  heading: { fontSize: 18, fontWeight: '700', letterSpacing: -0.2 },
  body: { fontSize: 16, fontWeight: '400' },
  bodyStrong: { fontSize: 16, fontWeight: '600' },
  small: { fontSize: 14, fontWeight: '400' },
  caption: { fontSize: 12, fontWeight: '600', letterSpacing: 0.3 },
} as const;

export function useAppTheme() {
  const scheme = useColorScheme();
  const dark = scheme === 'dark';
  return { colors: (dark ? palette.dark : palette.light) as ThemeColors, dark };
}
