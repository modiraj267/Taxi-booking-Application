export interface ThemeColors {
  background: string;
  backgroundMuted: string;
  surface: string;
  surfaceSunken: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;
  accent: string;
  accentDark: string;
  accentSoft: string;
  accentBanner: string;
  accentDotInactive: string;
  accentBorder: string;
  success: string;
  successBg: string;
  error: string;
  errorBg: string;
  overlay: string;
}

export const lightColors: ThemeColors = {
  background: '#FFFFFF',
  backgroundMuted: '#F6F6F6',
  surface: '#FFFFFF',
  surfaceSunken: '#F6F6F6',
  border: 'rgba(36, 36, 36, 0.08)',
  borderStrong: '#DADADA',
  textPrimary: '#242424',
  textSecondary: '#797979',
  textMuted: '#8F959E',
  textInverse: '#FFFFFF',
  accent: '#FEA524',
  accentDark: '#EB8D00',
  accentSoft: '#FEF6EA',
  accentBanner: '#FFE5BD',
  accentDotInactive: '#FBD9A5',
  accentBorder: 'rgba(235, 141, 0, 0.35)',
  success: '#209901',
  successBg: '#CBFFDD',
  error: '#CE4243',
  errorBg: '#FEF2F2',
  overlay: 'rgba(0, 0, 0, 0.45)',
};

// Exact Figma Dark Mode tokens (node 318:8434)
export const darkColors: ThemeColors = {
  background: '#181818',
  backgroundMuted: '#1F1F22',
  surface: '#242424',
  surfaceSunken: '#35383F',
  border: 'rgba(255, 255, 255, 0.09)',
  borderStrong: 'rgba(255, 255, 255, 0.16)',
  textPrimary: '#FFFFFF',
  textSecondary: '#D0D0D0',
  textMuted: '#8F959E',
  textInverse: '#FFFFFF',
  accent: '#FEA524',
  accentDark: '#D47F00',
  accentSoft: 'rgba(254, 165, 36, 0.14)',
  accentBanner: '#FFE5BD',
  accentDotInactive: 'rgba(254, 165, 36, 0.35)',
  accentBorder: 'rgba(254, 165, 36, 0.35)',
  success: '#4ADE80',
  successBg: 'rgba(32, 153, 1, 0.22)',
  error: '#EF5350',
  errorBg: 'rgba(206, 66, 67, 0.18)',
  overlay: 'rgba(0, 0, 0, 0.65)',
};

// Default export kept for existing light-mode auth screens & shared components
export const colors = lightColors;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radii = { sm: 8, control: 10, card: 16, sheet: 24, pill: 999 } as const;
export const shadows = {
  card: {
    shadowColor: '#161020',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  button: {
    shadowColor: '#EB8D00',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  header: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  navBar: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 8,
  },
} as const;

export const typography = {
  display: { fontSize: 26, lineHeight: 34, fontWeight: '700' as const, letterSpacing: -0.4 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '600' as const, letterSpacing: -0.2 },
  heading: { fontSize: 16, lineHeight: 22, fontWeight: '600' as const },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
  bodyMedium: { fontSize: 15, lineHeight: 21, fontWeight: '600' as const },
  meta: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const },
} as const;
