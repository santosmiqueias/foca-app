import { createContext, useContext } from 'react';
import { Platform, useColorScheme, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Paleta "Estojo": as cores do material de quem estuda.
 * - Tinta: o azul da caneta esferográfica é a cor de ação (botões, aba ativa, progresso).
 * - Marca-texto: cada tipo de tarefa tem a cor de um marca-texto (prova rosa, trabalho laranja,
 *   tarefa amarelo), sempre junto de ícone e rótulo, nunca só pela cor.
 * - Verde-menta: tudo que é Modo Foco. Semânticas (atraso, vence hoje) continuam com o sentido de sempre.
 * Contraste conferido (WCAG AA): todo texto sobre o seu fundo passa de 4,5:1.
 */
const palette = {
  light: {
    background: '#F5F6FA',
    surface: '#FFFFFF',
    surfaceAlt: '#EEF0F6',
    border: '#E1E4EE',
    borderStrong: '#CDD2E0',
    text: '#171A2C',
    textSecondary: '#4A4F63',
    textMuted: '#676C80',

    // Tinta de caneta azul
    primary: '#2B44D4',
    primaryPressed: '#2237AD',
    primarySoft: '#E5E9FF',
    onPrimary: '#FFFFFF',

    // Modo Foco: verde-menta
    focus: '#08805A',
    focusSoft: '#D5F5E7',
    onFocus: '#FFFFFF',
    onFocusSoft: '#0A5A40',

    // Próximos dias: violeta (contador "7 dias")
    upcoming: '#6B3FD9',

    success: '#15803D',
    successSoft: '#E8F5EC',
    warning: '#B45309',
    warningSoft: '#FEF3E2',
    danger: '#D92D2D',
    dangerSoft: '#FDECEC',
    info: '#2B44D4',
    infoSoft: '#E5E9FF',

    // Tipos de tarefa como marca-texto (o tipo também vem no ícone e no rótulo).
    kindProvaBg: '#FFD3E4',
    kindProvaFg: '#9E1350',
    kindProvaBorder: '#FFD3E4',
    kindTrabalhoBg: '#FFE2C4',
    kindTrabalhoFg: '#8F3A05',
    kindTrabalhoBorder: '#FFE2C4',
    kindTarefaBg: '#FFF0A6',
    kindTarefaFg: '#6E4B00',
    kindTarefaBorder: '#FFF0A6',
    // Faixa lateral de marca-texto nos cards (decorativa: o tipo também está no ícone e no rótulo).
    kindProvaStripe: '#FF5C9A',
    kindTrabalhoStripe: '#FF9A3D',
    kindTarefaStripe: '#FFD23F',

    overlay: '#171A2C',
    onOverlay: '#F5F6FA',
    skeleton: '#E6E9F1',
  },
  dark: {
    background: '#0D0F1A',
    surface: '#161928',
    surfaceAlt: '#1D2133',
    border: '#2A2F45',
    borderStrong: '#3B4160',
    text: '#EEF0F8',
    textSecondary: '#A9AEC4',
    textMuted: '#8E93A8',

    primary: '#9BAEFF',
    primaryPressed: '#C3CEFF',
    primarySoft: '#1E2550',
    onPrimary: '#0D0F1A',

    focus: '#3DD6A0',
    focusSoft: '#0D3327',
    onFocus: '#0D0F1A',
    onFocusSoft: '#5FE3B5',

    upcoming: '#B9A1FF',

    success: '#4ADE80',
    successSoft: '#12291A',
    warning: '#FBBF24',
    warningSoft: '#33280F',
    danger: '#F87171',
    dangerSoft: '#3A1820',
    info: '#9BAEFF',
    infoSoft: '#1E2550',

    kindProvaBg: '#46152C',
    kindProvaFg: '#FF9CC4',
    kindProvaBorder: '#46152C',
    kindTrabalhoBg: '#432308',
    kindTrabalhoFg: '#FFB37A',
    kindTrabalhoBorder: '#432308',
    kindTarefaBg: '#3A3106',
    kindTarefaFg: '#FFE066',
    kindTarefaBorder: '#3A3106',
    kindProvaStripe: '#FF7AB0',
    kindTrabalhoStripe: '#FFA862',
    kindTarefaStripe: '#FFD84D',

    overlay: '#EEF0F8',
    onOverlay: '#171A2C',
    skeleton: '#1F2336',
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
    sm: { boxShadow: '0 1px 2px rgba(23,26,44,0.05)' } as ViewStyle,
    md: { boxShadow: '0 8px 24px rgba(23,26,44,0.12)' } as ViewStyle,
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
