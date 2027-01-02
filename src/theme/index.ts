import { createContext, useContext } from 'react';
import { Platform, useColorScheme, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Identidade visual do StudyTask (projeto irmão do Foca), adaptada para o app:
 * - Índigo como cor de ação e violeta como acento (botões, aba ativa, progresso, selos).
 * - Cada tarefa tem uma faixa à esquerda pela situação do prazo: vermelho atrasada,
 *   laranja vence hoje ou em até 3 dias, azul no prazo, verde concluída.
 * - Indicadores com ícone num quadrado de fundo suave, na cor do que medem.
 * Contraste (WCAG AA): onde a cor do StudyTask ficava abaixo de 4,5:1 em texto, o texto usa um
 * tom mais escuro (laranja, verde, cinza) e a cor original fica só em faixas e ícones.
 */
const palette = {
  light: {
    background: '#F6F7FB',
    surface: '#FFFFFF',
    surfaceAlt: '#EEF1F8',
    border: '#E4E8F1',
    borderStrong: '#D3D9E6',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#5B6880',

    primary: '#4F46E5',
    primaryPressed: '#4338CA',
    primarySoft: '#EEF0FF',
    onPrimary: '#FFFFFF',
    primaryText: '#4338CA',
    accent: '#7C3AED',

    // Modo Foco: verde do StudyTask, um tom mais escuro para o texto branco passar no contraste.
    focus: '#047857',
    focusSoft: '#E7F8F1',
    onFocus: '#FFFFFF',
    onFocusSoft: '#065F46',

    // Próximos dias (contador "7 dias"): azul "no prazo".
    upcoming: '#2563EB',

    success: '#047857',
    successSoft: '#E7F8F1',
    warning: '#B45309',
    warningSoft: '#FFF4E2',
    danger: '#DC2626',
    dangerSoft: '#FDECEC',
    info: '#2563EB',
    infoSoft: '#E8F0FF',

    // Faixa lateral pela situação do prazo (decorativa: a situação também vem escrita).
    dueOverdue: '#DC2626',
    dueSoon: '#D97706',
    dueLater: '#2563EB',
    dueDone: '#059669',

    // Selos de tipo, em pílula suave como os do StudyTask (sempre com ícone + rótulo).
    kindProvaBg: '#EEF0FF',
    kindProvaFg: '#4338CA',
    kindProvaBorder: '#EEF0FF',
    kindTrabalhoBg: '#F3EEFF',
    kindTrabalhoFg: '#6D28D9',
    kindTrabalhoBorder: '#F3EEFF',
    kindTarefaBg: '#EEF1F8',
    kindTarefaFg: '#475569',
    kindTarefaBorder: '#EEF1F8',

    overlay: '#0F172A',
    onOverlay: '#F6F7FB',
    skeleton: '#E7EAF3',
  },
  dark: {
    background: '#0B1020',
    surface: '#121A30',
    surfaceAlt: '#17203A',
    border: '#222C47',
    borderStrong: '#2E3A5A',
    text: '#E8ECF6',
    textSecondary: '#A9B4CC',
    textMuted: '#8592B0',

    primary: '#7C74FF',
    primaryPressed: '#918AFF',
    primarySoft: '#1E2250',
    // Texto escuro sobre o índigo claro: branco daria só 3,6:1.
    onPrimary: '#0B1020',
    primaryText: '#A9A4FF',
    accent: '#A78BFA',

    focus: '#34D399',
    focusSoft: '#0F2E27',
    onFocus: '#0B1020',
    onFocusSoft: '#6EE7B7',

    upcoming: '#60A5FA',

    success: '#34D399',
    successSoft: '#0F2E27',
    warning: '#FBBF24',
    warningSoft: '#33270F',
    danger: '#F87171',
    dangerSoft: '#3A1720',
    info: '#60A5FA',
    infoSoft: '#14264A',

    dueOverdue: '#F87171',
    dueSoon: '#FBBF24',
    dueLater: '#60A5FA',
    dueDone: '#34D399',

    kindProvaBg: '#1E2250',
    kindProvaFg: '#A9A4FF',
    kindProvaBorder: '#1E2250',
    kindTrabalhoBg: '#261A4A',
    kindTrabalhoFg: '#C4B5FD',
    kindTrabalhoBorder: '#261A4A',
    kindTarefaBg: '#17203A',
    kindTarefaFg: '#A9B4CC',
    kindTarefaBorder: '#17203A',

    overlay: '#E8ECF6',
    onOverlay: '#0F172A',
    skeleton: '#1A2340',
  },
} as const;

export type ThemeColors = { [K in keyof typeof palette.light]: string };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

/** Famílias carregadas com expo-font em src/app/_layout.tsx: Inter no texto e Plus Jakarta Sans nos títulos (como no StudyTask). Use fontFamily, não fontWeight. */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
  displaySemibold: 'PlusJakartaSans_600SemiBold',
  displayBold: 'PlusJakartaSans_700Bold',
  displayExtrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export type FontWeightName = keyof typeof fonts;

export const type = {
  hero: { fontFamily: fonts.displayExtrabold, fontSize: 32, lineHeight: 38, letterSpacing: -0.6 },
  title: { fontFamily: fonts.displayExtrabold, fontSize: 24, lineHeight: 30, letterSpacing: -0.4 },
  heading: { fontFamily: fonts.displayBold, fontSize: 18, lineHeight: 24, letterSpacing: -0.3 },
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
    sm: { boxShadow: '0 1px 2px rgba(15,23,42,0.05)' } as ViewStyle,
    md: { boxShadow: '0 1px 2px rgba(15,23,42,0.04), 0 8px 24px -8px rgba(15,23,42,0.10)' } as ViewStyle,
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
