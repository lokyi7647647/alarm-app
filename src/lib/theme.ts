/** "Blue sky meadow" colors. There is no dark mode. Only the alarm sheet changes: see `sheetColors`. */
export const colors = {
  /** Matches the sky, and shows while the background image loads. */
  background: '#7CC6FB',
  onBackground: '#0B2A3F',

  /** Slightly see-through so the scene shows behind cards. */
  card: 'rgba(247, 252, 244, 0.93)',
  cardOff: 'rgba(214, 241, 206, 0.93)',
  sheet: '#E4F6DE',
  option: '#D6F1CE',

  ink: '#12352A',
  inkMuted: '#3F6353',
  inkFaint: '#52695D',
  /** Lightest text that still reads on `card`. Too light for `cardOff`. */
  inkSoft: '#61746A',

  pill: '#0B3A55',
  onPill: '#FFFFFF',
  selected: '#14705A',
  onSelected: '#FFFFFF',
  action: '#EEE28E',
  onAction: '#2D2B1C',

  switchOn: '#1B9072',
  switchOff: '#5F8A78',

  chip: '#F3EBB0',
  chipIcon: '#6B5A12',
  chipOff: '#C0E0B7',

  /** Tile behind each day an alarm rings, stronger than `chip` so the days stand out. */
  dayTile: '#EBD968',
  dayTileOff: '#A9CF9F',

  danger: '#A3321F',
} as const;

export type SheetColors = {
  /** Behind the cards. */
  under: string;
  card: string;
  /** Buttons and inputs that are not selected. */
  fill: string;
  selected: string;
  onSelected: string;
  ink: string;
  inkMuted: string;
  line: string;
  switchOff: string;
  danger: string;
};

/** The alarm sheet follows the light outside at the chosen alarm time. */
export const sheetColors: Record<'day' | 'night', SheetColors> = {
  day: {
    under: '#D9EDD1',
    card: '#F7FCF4',
    fill: '#D6F1CE',
    selected: '#14705A',
    onSelected: '#FFFFFF',
    ink: '#12352A',
    inkMuted: '#3F6353',
    line: '#D6E8D0',
    switchOff: '#9DB8A5',
    danger: '#A3321F',
  },
  night: {
    under: '#0B0D11',
    card: '#1B1E26',
    fill: '#30343F',
    selected: '#FFD54A',
    onSelected: '#1A1A1E',
    ink: '#F1F4FF',
    inkMuted: '#B4BAC8',
    line: '#30343F',
    switchOff: '#4A505E',
    danger: '#FF9A85',
  },
};

/** Icon tiles in the alarm sheet's setting rows. White icons read on all of them. */
export const tileColors = {
  vibrate: '#C2452D',
  extraLoud: '#A8641A',
  time: '#2C6FB3',
  weather: '#1D8190',
  label: '#7A56B0',
} as const;

export const radius = { panel: 18, card: 16, chip: 7 } as const;
