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
  readonly marigold: string;
  readonly marigoldSoft: string;
  readonly marigoldText: string;
  readonly ink: string;
  readonly inkShadow: string;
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
  brand: '#D93D14',
  brandIcon: '#D93D14',
  brandHover: '#B3330F',
  brandSoft: '#FDE6D8',
  brandForeground: '#FFFFFF',
  brandBadgeBg: '#FDECC8',
  brandBadgeFg: '#7A5200',
  focusRing: '#D93D14',
  link: '#B3330F',
  marigold: '#F3A11B',
  marigoldSoft: '#FDECC8',
  marigoldText: '#7A5200',
  ink: '#2F2C28',
  inkShadow: '#2F2C28',
  background: '#FDF7EC',
  surface: '#FFFDF8',
  surfaceMuted: '#F8EFDF',
  surfaceElevated: '#FFFDF8',
  surfaceHover: '#F3E7D2',
  textPrimary: '#2F2C28',
  textSecondary: '#5F5446',
  textMuted: '#74665A',
  border: '#E6DCCB',
  borderStrong: '#CBBDA5',
  status: {
    successBg: '#E6F4EA',
    successBorder: '#97C9A8',
    successText: '#2F7A4B',
    warningBg: '#FDECC8',
    warningBorder: '#F3A11B',
    warningText: '#7A5200',
    errorBg: '#FDE8E6',
    errorBorder: '#D9665B',
    errorText: '#A3261A',
    infoBg: '#E6EFFB',
    infoBorder: '#8FB2DF',
    infoText: '#1F4F86',
  },
};

export const darkPalette: ThemePalette = {
  brand: '#FF7A52',
  brandIcon: '#FF7A52',
  brandHover: '#FF9B7A',
  brandSoft: '#3A2219',
  brandForeground: '#1C0B05',
  brandBadgeBg: '#3A2C10',
  brandBadgeFg: '#F7C86A',
  focusRing: '#FF9B7A',
  link: '#FF9B7A',
  marigold: '#F3A11B',
  marigoldSoft: '#3A2C10',
  marigoldText: '#F7C86A',
  ink: '#F1EBE0',
  inkShadow: '#0F0D0B',
  background: '#1D1B18',
  surface: '#25221E',
  surfaceMuted: '#2C2924',
  surfaceElevated: '#2C2924',
  surfaceHover: '#34302A',
  textPrimary: '#F1EBE0',
  textSecondary: '#C9BEAD',
  textMuted: '#A39684',
  border: '#3D3830',
  borderStrong: '#5A5247',
  status: {
    successBg: '#16301F',
    successBorder: '#3C7A52',
    successText: '#8FD6A8',
    warningBg: '#3A2C10',
    warningBorder: '#9A7222',
    warningText: '#F7C86A',
    errorBg: '#4A1A16',
    errorBorder: '#B8544B',
    errorText: '#FFA49A',
    infoBg: '#182637',
    infoBorder: '#3F658F',
    infoText: '#A9CBF5',
  },
};

export const analogFilmPalette = {
  base: '#2F2018',
  frameBg: '#17110D',
  stripBg: '#3D2A1F',
  frameDone: '#F8DFB0',
  frameDoneText: '#3A2413',
  frameHalted: '#CFC3B2',
  frameUpcoming: '#2A1B13',
  frameUpcomingText: '#C9B299',
  frameNumber: '#F0B04A',
  frameCurrent: '#D93D14',
  frameCurrentRing: '#FFB37A',
  miniUpcoming: '#5F4837',
  miniCurrent: '#FF6A3D',
  metalLight: '#2B2724',
  metalDark: '#0F0D0B',
  metalDarkBorder: '#5A5247',
} as const;

export const brandMarkPalette = {
  frameBg: '#FFFDF8',
  frameBorder: '#2F2C28',
  shadow: '#2F2C28',
  sprocket: '#F26F21',
  blueFrame: '#1F5FAE',
  greenFrame: '#35964A',
} as const;

export type FilmBrandLabelPalette = {
  readonly paper: string;
  readonly ink: string;
  readonly accent: string;
};

export const filmBrandColors = {
  kodak: { paper: '#F6B221', ink: '#2A1A08', accent: '#C8281E' },
  fujifilm: { paper: '#1F7A48', ink: '#FFFFFF', accent: '#E4EFDF' },
  ilford: { paper: '#F7F4EE', ink: '#1C1A18', accent: '#1C1A18' },
  cinestill: { paper: '#B9352A', ink: '#FFFFFF', accent: '#F0C36B' },
  foma: { paper: '#245F9E', ink: '#FFFFFF', accent: '#D8E3EF' },
  kentmere: { paper: '#5A5650', ink: '#FFFFFF', accent: '#CFC6B6' },
  harman: { paper: '#C9481D', ink: '#FFFFFF', accent: '#2B2724' },
  lomography: { paper: '#226F6B', ink: '#FFFFFF', accent: '#F3C13A' },
  defaultKraft: { paper: '#EAD9B8', ink: '#4A3622', accent: '#8A7458' },
} as const satisfies Readonly<Record<string, FilmBrandLabelPalette>>;

export const filmProcessColors = {
  C41: '#D93D14',
  BW: '#2F2C28',
  E6: '#2C6CAE',
  ECN2: '#2F8F8A',
  FALLBACK: '#8A7458',
} as const;

export const colors = {
  transparent: 'transparent',
  primary: { DEFAULT: '#D93D14', pressed: '#B3330F', foreground: '#FFFFFF' },
  danger: { DEFAULT: '#A3261A', pressed: '#7D1B12', foreground: '#FFFFFF' },
  surface: { DEFAULT: '#FFFDF8', muted: '#F8EFDF', pressed: '#F3E7D2' },
  content: { DEFAULT: '#2F2C28', muted: '#5F5446', inverse: '#FFFFFF' },
  border: { DEFAULT: '#E6DCCB' },
} as const;

export const FONT_FAMILIES = {
  sans: 'PlusJakartaSans_400Regular',
  sansMedium: 'PlusJakartaSans_500Medium',
  sansSemiBold: 'PlusJakartaSans_600SemiBold',
  sansBold: 'PlusJakartaSans_700Bold',
  mono: 'JetBrainsMono_500Medium',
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
