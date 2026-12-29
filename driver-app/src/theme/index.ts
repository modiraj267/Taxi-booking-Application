export const colors = {
  background: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceSunken: '#E9EEF6',
  border: 'rgba(15, 23, 42, 0.08)',
  borderStrong: 'rgba(15, 23, 42, 0.16)',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textInverse: '#FFFFFF',
  accent: '#2563EB',
  accentDark: '#1D4ED8',
  accentSoft: '#EFF6FF',
  accentBorder: 'rgba(29, 78, 216, 0.25)',
  warn: '#B45309',
  warnBg: '#FFFBEB',
  warnBorder: 'rgba(180, 83, 9, 0.25)',
  success: '#15803D',
  successBg: '#F0FDF4',
  error: '#B91C1C',
  errorBg: '#FEF2F2',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radii = { sm: 8, control: 12, card: 16, sheet: 24, pill: 999 } as const;
export const typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '700' as const, letterSpacing: -0.5 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' as const, letterSpacing: -0.3 },
  heading: { fontSize: 16, lineHeight: 22, fontWeight: '600' as const },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodyMedium: { fontSize: 15, lineHeight: 22, fontWeight: '600' as const },
  meta: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const },
} as const;
