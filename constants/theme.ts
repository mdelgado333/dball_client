// Design tokens from the "DBALL ALL FLOWS" Figma file.
//
// Two palettes exist in the file and they are kept apart on purpose:
//   * `colors` — the app (Explore, Paywall, Programa, Día, Design System page).
//   * `intro`  — the onboarding + auth screens (V3 · Intro v4), which use a
//     warmer black and the logo orange #FF8200 instead of the app accent #FF6A1A.

export const colors = {
  bg: '#0E0E0F',
  surface: '#1A1A1C',
  surface2: '#232326',
  border: '#2A2A2E',
  borderStrong: '#3A3A3F',
  text: '#F5F5F4',
  textSecondary: '#C2C2C6',
  textMuted: '#9A9AA0',
  accent: '#FF6A1A',
  accentTint: 'rgba(255,106,26,0.12)',
  onAccent: '#0E0E0F',
  success: '#3DDC84',
  successTint: 'rgba(61,220,132,0.14)',
  scrim: 'rgba(0,0,0,0.6)',
} as const;

export const intro = {
  bg: '#141413',
  input: '#121211',
  border: '#2B2B27',
  text: '#F4F4F2',
  textSecondary: '#B4B4AE',
  textMuted: '#7E7E78',
  dot: '#34342F',
  brand: '#FF8200',
  onBrand: '#0C0C0B',
  // One accent per onboarding track, from the logo.
  trainings: '#0082FF',
  courses: '#00FF82',
  physical: '#FF0082',
} as const;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
} as const;
