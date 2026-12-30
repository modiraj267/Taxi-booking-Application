export interface ThemeColors {
  background: string;
  backgroundMuted: string;
  surface: string;
  surfaceSunken: string;
  cardBg: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;
  accent: string;
  accentDark: string;
  accentPressed: string;
  accentSoft: string;
  accentBanner: string;
  accentDotInactive: string;
  accentBorder: string;
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  error: string;
  errorBg: string;
  disabled: string;
  disabledText: string;
  mapMarkerPickup: string;
  mapMarkerDrop: string;
  overlay: string;
}

export const lightColors: ThemeColors = {
  background: '#FFFFFF',
  backgroundMuted: '#F6F6F6',
  surface: '#FFFFFF',
  surfaceSunken: '#F6F6F6',
  cardBg: '#FFFFFF',
  border: 'rgba(36, 36, 36, 0.08)',
  borderStrong: '#DADADA',
  textPrimary: '#242424',
  textSecondary: '#797979',
  textMuted: '#8F959E',
  textInverse: '#FFFFFF',
  accent: '#FEA524',
  accentDark: '#EB8D00',
  accentPressed: '#D47F00',
  accentSoft: '#FEF6EA',
  accentBanner: '#FFE5BD',
  accentDotInactive: '#FBD9A5',
  accentBorder: 'rgba(235, 141, 0, 0.35)',
  success: '#209901',
  successBg: '#CBFFDD',
  warning: '#EB8D00',
  warningBg: '#FEF6EA',
  error: '#CE4243',
  errorBg: '#FEF2F2',
  disabled: '#EAEAEA',
  disabledText: '#9EA3AE',
  mapMarkerPickup: '#EB8D00',
  mapMarkerDrop: '#CE4243',
  overlay: 'rgba(0, 0, 0, 0.45)',
};

// Exact Figma Dark Mode tokens (node 318:8434)
export const darkColors: ThemeColors = {
  background: '#181818',
  backgroundMuted: '#1F1F22',
  surface: '#242424',
  surfaceSunken: '#35383F',
  cardBg: '#242424',
  border: 'rgba(255, 255, 255, 0.09)',
  borderStrong: 'rgba(255, 255, 255, 0.16)',
  textPrimary: '#FFFFFF',
  textSecondary: '#D0D0D0',
  textMuted: '#8F959E',
  textInverse: '#FFFFFF',
  accent: '#FEA524',
  accentDark: '#D47F00',
  accentPressed: '#B86E00',
  accentSoft: 'rgba(254, 165, 36, 0.14)',
  accentBanner: '#FFE5BD',
  accentDotInactive: 'rgba(254, 165, 36, 0.35)',
  accentBorder: 'rgba(254, 165, 36, 0.35)',
  success: '#4ADE80',
  successBg: 'rgba(32, 153, 1, 0.22)',
  warning: '#FEA524',
  warningBg: 'rgba(254, 165, 36, 0.16)',
  error: '#EF5350',
  errorBg: 'rgba(206, 66, 67, 0.18)',
  disabled: '#2E2E32',
  disabledText: '#6F737A',
  mapMarkerPickup: '#FEA524',
  mapMarkerDrop: '#EF5350',
  overlay: 'rgba(0, 0, 0, 0.65)',
};

// Default export kept for light-mode auth screens & static stylesheets
export const colors = lightColors;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radii = { sm: 8, control: 10, card: 16, sheet: 24, pill: 999 } as const;
export const layout = {
  screenPaddingHorizontal: 20,
  verticalSpacing: 16,
  cardPadding: 16,
  inputHeight: 50,
  buttonHeight: 50,
  iconSize: 20,
  sectionSpacing: 20,
  bottomSheetPadding: 20,
  headerHeight: 54,
} as const;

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

// System geometric sans approximation (Poppins-equivalent proportions using native RN font stack)
export const typography = {
  display: { fontSize: 26, lineHeight: 34, fontWeight: '700' as const, letterSpacing: -0.4 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '600' as const, letterSpacing: -0.2 },
  screenTitle: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const, letterSpacing: -0.2 },
  sectionHeading: { fontSize: 17, lineHeight: 23, fontWeight: '700' as const },
  heading: { fontSize: 16, lineHeight: 22, fontWeight: '600' as const },
  cardTitle: { fontSize: 15, lineHeight: 21, fontWeight: '600' as const },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
  bodyMedium: { fontSize: 15, lineHeight: 21, fontWeight: '600' as const },
  description: { fontSize: 13, lineHeight: 19, fontWeight: '400' as const },
  buttonLabel: { fontSize: 15, lineHeight: 20, fontWeight: '600' as const },
  inputLabel: { fontSize: 12, lineHeight: 16, fontWeight: '600' as const },
  priceValue: { fontSize: 17, lineHeight: 22, fontWeight: '700' as const },
  statusLabel: { fontSize: 11, lineHeight: 15, fontWeight: '700' as const, letterSpacing: 0.3 },
  meta: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const },
} as const;
