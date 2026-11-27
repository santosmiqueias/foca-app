import { createContext, useContext } from 'react';
import { Platform, useColorScheme, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Paleta "Grafite": identidade quase monocromática. A cor aparece só onde tem significado:
 * verde-água para tudo que é Modo Foco e cores semânticas suaves para prazo/estado.
 */
const palette = {
  light: {
    background: '#F7F7F8',
    surface: '#FFFFFF',
    surfaceAlt: '#F1F1F3',
    border: '#E4E4E7',
    borderStrong: '#D4D4D8',
    text: '#18181B',
    textSecondary: '#52525B',
    textMuted: '#71717A',

    primary: '#18181B',
    primaryPressed: '#3F3F46',
    primarySoft: '#F1F1F3',
    onPrimary: '#FFFFFF',

    focus: '#0D9488',
    focusSoft: '#DDF5F1',
    onFocus: '#FFFFFF',
    onFocusSoft: '#115E59',

    success: '#15803D',
    successSoft: '#E8F5EC',
    warning: '#B45309',
    warningSoft: '#FEF3E2',
    danger: '#DC2626',
    dangerSoft: '#FDECEC',
    info: '#2563EB',
    infoSoft: '#E7EFFF',

    // Tipos de tarefa: tons neutros, diferenciados por ícone, rótulo e preenchimento (nunca só por cor).
    kindProvaBg: '#18181B',
    kindProvaFg: '#FFFFFF',
    kindProvaBorder: '#18181B',
    kindTrabalhoBg: 'transparent',
    kindTrabalhoFg: '#3F3F46',
    kindTrabalhoBorder: '#A1A1AA',
    kindTarefaBg: '#F1F1F3',
    kindTarefaFg: '#52525B',
    kindTarefaBorder: '#F1F1F3',

    overlay: '#18181B',
    onOverlay: '#FAFAFA',
    skeleton: '#E9E9EC',
  },
  dark: {
    background: '#0B0B0D',
    surface: '#151518',
    surfaceAlt: '#1C1C20',
    border: '#2A2A30',
    borderStrong: '#3F3F46',
    text: '#F4F4F5',
    textSecondary: '#A1A1AA',
    textMuted: '#8B8B94',

    primary: '#F4F4F5',
    primaryPressed: '#D4D4D8',
    primarySoft: '#27272A',
    onPrimary: '#18181B',

    focus: '#2DD4BF',
    focusSoft: '#0F2E2B',
    onFocus: '#0B0B0D',
    onFocusSoft: '#5EEAD4',

    success: '#4ADE80',
    successSoft: '#12291A',
    warning: '#FBBF24',
    warningSoft: '#33280F',
    danger: '#F87171',
    dangerSoft: '#3A1820',
    info: '#60A5FA',
    infoSoft: '#15284D',

    kindProvaBg: '#F4F4F5',
    kindProvaFg: '#18181B',
    kindProvaBorder: '#F4F4F5',
    kindTrabalhoBg: 'transparent',
    kindTrabalhoFg: '#D4D4D8',
    kindTrabalhoBorder: '#71717A',
    kindTarefaBg: '#27272A',
    kindTarefaFg: '#A1A1AA',
    kindTarefaBorder: '#27272A',

    overlay: '#F4F4F5',
    onOverlay: '#18181B',
    skeleton: '#202025',
  },
} as const;

export type ThemeColors = { [K in keyof typeof palette.light]: string };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

/** Famílias carregadas com expo-font em src/app/_layout.tsx (Inter). Use fontFamily, não fontWeight. */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
} as const;

export type FontWeightName = keyof typeof fonts;

export const type = {
  hero: { fontFamily: fonts.extrabold, fontSize: 32, lineHeight: 38, letterSpacing: -0.9 },
  title: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.5 },
  heading: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, letterSpacing: -0.1 },
  small: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  smallStrong: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
} as const satisfies Record<string, TextStyle>;

/** Números alinhados (contadores, minutos, datas). */
export const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

/** Durações e molas das microinterações. */
export const motion = {
  fast: 150,
  base: 220,
  slow: 320,
  spring: { damping: 18, stiffness: 260, mass: 0.8 },
} as const;

/** Sombras muito leves no claro; no escuro a separação vem das bordas. */
function makeShadows(dark: boolean) {
  const none: ViewStyle = {};
  if (dark) return { none, sm: none, md: { boxShadow: '0 8px 24px rgba(0,0,0,0.45)' } as ViewStyle };
  return {
    none,
    sm: { boxShadow: '0 1px 2px rgba(24,24,27,0.05)' } as ViewStyle,
    md: { boxShadow: '0 8px 24px rgba(24,24,27,0.12)' } as ViewStyle,
  };
}

const shadowsLight = makeShadows(false);
const shadowsDark = makeShadows(true);

/** Área mínima de toque recomendada (iOS/Android). */
export const touchTarget = 44;

export const isWeb = Platform.OS === 'web';

/** Preferência de tema escolhida no Perfil ('system' segue o aparelho). */
export const ThemeOverrideContext = createContext<'system' | 'light' | 'dark'>('system');

export function useAppTheme() {
  const scheme = useColorScheme();
  const override = useContext(ThemeOverrideContext);
  const dark = override === 'system' ? scheme === 'dark' : override === 'dark';
  return {
    colors: (dark ? palette.dark : palette.light) as ThemeColors,
    shadows: dark ? shadowsDark : shadowsLight,
    dark,
  };
}
