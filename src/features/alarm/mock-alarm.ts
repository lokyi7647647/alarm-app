import type { AlarmTime } from './alarm-rules';
import type { AlarmSettings } from './alarm-settings';

/** Hard-coded until the SQLite `alarms` table exists (Phase 2). */
export const MOCK_TIMES: AlarmTime[] = [
  { id: 'weekdays', hour: 6, minute: 30, days: [0, 1, 2, 3, 4], enabled: true },
  { id: 'saturday', hour: 8, minute: 0, days: [5], enabled: true },
  { id: 'sunday', hour: 9, minute: 30, days: [6], enabled: false },
];

export const MOCK_SETTINGS: AlarmSettings = {
  task: 'sink',
  sound: 'you-can-do-it',
  volume: 80,
  extraLoud: false,
  vibrate: true,
  gentleSeconds: 30,
  speakTime: true,
  speakWeather: false,
  speakLabel: false,
  label: 'Get up, today matters',
};
