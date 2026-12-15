export type ThemePalette = {
  readonly brand: string;
  readonly brandIcon: string;
  readonly brandHover: string;
  readonly brandSoft: string;
  readonly brandForeground: string;
  readonly brandBadgeBg: string;
  readonly brandBadgeFg: string;
  readonly focusRing: string;
  readonly link: string;
  readonly background: string;
  readonly surface: string;
  readonly surfaceMuted: string;
  readonly surfaceElevated: string;
  readonly surfaceHover: string;
  readonly textPrimary: string;
  readonly textSecondary: string;
  readonly textMuted: string;
  readonly border: string;
  readonly borderStrong: string;
  readonly status: {
    readonly successBg: string;
    readonly successBorder: string;
    readonly successText: string;
    readonly warningBg: string;
    readonly warningBorder: string;
    readonly warningText: string;
    readonly errorBg: string;
    readonly errorBorder: string;
    readonly errorText: string;
    readonly infoBg: string;
    readonly infoBorder: string;
    readonly infoText: string;
  };
};

export const lightPalette: ThemePalette = {
  brand: '#8D3900',
  brandIcon: '#B44B00',
  brandHover: '#702D00',
  brandSoft: '#FFF1EB',
  brandForeground: '#FFFFFF',
  brandBadgeBg: '#FDF2D6',
  brandBadgeFg: '#793000',
  focusRing: '#8D3900',
  link: '#8D3900',
  background: '#FFF8F6',
  surface: '#FFFFFF',
  surfaceMuted: '#F7EAE3',
  surfaceElevated: '#FFFFFF',
  surfaceHover: '#F3E3DA',
  textPrimary: '#241914',
  textSecondary: '#574238',
  textMuted: '#6A5349',
  border: '#DEC0B3',
  borderStrong: '#C4A293',
  status: {
    successBg: '#ECFDF5',
    successBorder: '#A7F3D0',
    successText: '#047857',
    warningBg: '#FEF3C7',
    warningBorder: '#F59E0B',
    warningText: '#78350F',
    errorBg: '#FFDAD6',
    errorBorder: '#BA1A1A',
    errorText: '#BA1A1A',
    infoBg: '#E0F2FE',
    infoBorder: '#0284C7',
    infoText: '#075985',
  },
};

export const darkPalette: ThemePalette = {
  brand: '#FFB692',
  brandIcon: '#FFB692',
  brandHover: '#FA9E72',
  brandSoft: '#3A1F12',
  brandForeground: '#562000',
  brandBadgeBg: '#3A2314',
  brandBadgeFg: '#FFD9C7',
  focusRing: '#FFB692',
  link: '#FFB692',
  background: '#1B110C',
  surface: '#241914',
  surfaceMuted: '#2B1E18',
  surfaceElevated: '#2F221C',
  surfaceHover: '#382922',
  textPrimary: '#F4DED5',
  textSecondary: '#DEC0B3',
  textMuted: '#B89B8E',
  border: '#574238',
  borderStrong: '#755B4E',
  status: {
    successBg: '#064E3B',
    successBorder: '#059669',
    successText: '#6EE7B7',
    warningBg: '#452408',
    warningBorder: '#D97706',
    warningText: '#FDE68A',
    errorBg: '#5C1116',
    errorBorder: '#FFB4AB',
    errorText: '#FFB4AB',
    infoBg: '#0C3452',
    infoBorder: '#38BDF8',
    infoText: '#BAE6FD',
  },
};

export const colors = {
  transparent: 'transparent',
  primary: { DEFAULT: '#8D3900', pressed: '#702D00', foreground: '#FFFFFF' },
  danger: { DEFAULT: '#BA1A1A', pressed: '#93000A', foreground: '#FFFFFF' },
  surface: { DEFAULT: '#FFFFFF', muted: '#F7EAE3', pressed: '#F3E3DA' },
  content: { DEFAULT: '#241914', muted: '#574238', inverse: '#FFFFFF' },
  border: { DEFAULT: '#DEC0B3' },
} as const;

export const radius = {
  none: '0px',
  xs: '4px',
  sm: '8px',
  DEFAULT: '12px',
  lg: '16px',
  xl: '20px',
  '2xl': '24px',
  full: '9999px',
} as const;
