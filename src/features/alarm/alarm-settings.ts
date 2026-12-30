import type { PhotoTask } from './alarm-rules';

export type SoundId =
  | 'you-can-do-it'
  | 'first-light'
  | 'birdsong'
  | 'marimba-hop'
  | 'twin-bell'
  | 'beeper';

/** Shared by every alarm time, because the user has one alarm. */
export type AlarmSettings = {
  task: PhotoTask;
  sound: SoundId;
  /** 10–100. Never 0, so the alarm can't be silent. */
  volume: number;
  extraLoud: boolean;
  vibrate: boolean;
  /** How long the sound takes to reach full volume. 0 starts at full volume. */
  gentleSeconds: number;
  speakTime: boolean;
  speakWeather: boolean;
  speakLabel: boolean;
  label: string;
};

export type ChangeSettings = (change: Partial<AlarmSettings>) => void;

export const MIN_VOLUME = 10;

export const GENTLE_OPTIONS: { seconds: number; short: string; long: string }[] = [
  { seconds: 0, short: 'Off', long: 'Off' },
  { seconds: 15, short: '15s', long: '15 seconds' },
  { seconds: 30, short: '30s', long: '30 seconds' },
  { seconds: 60, short: '1m', long: '1 minute' },
  { seconds: 120, short: '2m', long: '2 minutes' },
  { seconds: 300, short: '5m', long: '5 minutes' },
];
