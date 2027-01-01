export const colors = {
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
  accentCard: '#FFFAF2',
  accentBanner: '#FDE7C2',
  accentDotInactive: '#FBD9A5',
  accentBorder: 'rgba(235, 141, 0, 0.35)',
  success: '#209901',
  successBg: '#CBFFDD',
  error: '#CE4243',
  errorBg: '#FEF2F2',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radii = {
  stat: 6,
  sm: 8,
  input: 8,
  control: 10,
  offerCard: 12,
  card: 16,
  sheet: 24,
  button: 26,
  navBar: 30,
  pill: 999,
} as const;
export const shadows = {
  card: {
    shadowColor: '#161020',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  floatingCard: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 4,
  },
  button: {
    shadowColor: '#EB8D00',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  header: {
    shadowColor: '#1D1E20',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  navBar: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.12,
    shadowRadius: 9,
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
