/** Pure alarm rules from PLAN.md. No React or native imports, so they stay easy to test. */

/** 0 = Monday … 6 = Sunday */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type PhotoTask = 'toilet' | 'sink' | 'breakfast' | 'outdoors';

/** One time and the weekdays that use it. A weekday belongs to at most one of these. */
export type AlarmTime = {
  id: string;
  hour: number;
  minute: number;
  days: Weekday[];
  enabled: boolean;
};

export type Ring = { timeId: string; day: Weekday; at: Date };

export const WEEKDAYS: { day: Weekday; letter: string; name: string }[] = [
  { day: 0, letter: 'M', name: 'Monday' },
  { day: 1, letter: 'T', name: 'Tuesday' },
  { day: 2, letter: 'W', name: 'Wednesday' },
  { day: 3, letter: 'T', name: 'Thursday' },
  { day: 4, letter: 'F', name: 'Friday' },
  { day: 5, letter: 'S', name: 'Saturday' },
  { day: 6, letter: 'S', name: 'Sunday' },
];

/** The app's day changes at 3 am, so 12:30 AM on Monday rings late on Monday night. */
const DAY_START_HOUR = 3;
const LOCK_WINDOW_MS = 60 * 60 * 1000;

/** Times are stored as 0–23 hours and shown on a 12-hour clock. */
export function toClock(hour: number, minute: number) {
  return {
    clock: `${hour % 12 || 12}:${String(minute).padStart(2, '0')}`,
    period: hour < 12 ? 'AM' : 'PM',
  };
}

export function formatTime(hour: number, minute: number) {
  const { clock, period } = toClock(hour, minute);
  return `${clock} ${period}`;
}

export function describeDays(days: Weekday[]) {
  if (days.length === 7) return 'every day';
  return WEEKDAYS.filter(({ day }) => days.includes(day))
    .map(({ name }) => name)
    .join(', ');
}

/** A short name for a set of days, such as "Weekdays". */
export function summarizeDays(days: Weekday[]) {
  const isWeekend = (day: Weekday) => day >= 5;
  if (days.length === 0) return 'Pick at least one day';
  if (days.length === 7) return 'Daily';
  if (days.length === 5 && !days.some(isWeekend)) return 'Weekdays';
  if (days.length === 2 && days.every(isWeekend)) return 'Weekends';
  if (days.length > 4) return `${days.length} days a week`;
  const names = WEEKDAYS.filter(({ day }) => days.includes(day)).map(({ name }) => name);
  return names.length === 1 ? `${names[0]}s` : names.map((name) => name.slice(0, 3)).join(', ');
}

export function getNextRing(times: AlarmTime[], now: Date): Ring | null {
  // Starts at yesterday, whose alarm may still ring in the hours after midnight.
  for (let offset = -1; offset <= 7; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const day = ((date.getDay() + 6) % 7) as Weekday;
    const time = times.find((t) => t.enabled && t.days.includes(day));
    if (!time) continue;
    if (time.hour < DAY_START_HOUR) date.setDate(date.getDate() + 1);
    date.setHours(time.hour, time.minute, 0, 0);
    if (date > now) return { timeId: time.id, day, at: date };
  }
  return null;
}

/** The ring that can no longer be changed because it is an hour away or less. */
export function getLockedRing(times: AlarmTime[], now: Date): Ring | null {
  const next = getNextRing(times, now);
  return next && next.at.getTime() - now.getTime() <= LOCK_WINDOW_MS ? next : null;
}

export function formatCountdown(at: Date, now: Date) {
  const minutes = Math.max(1, Math.ceil((at.getTime() - now.getTime()) / 60000));
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  if (d) return h ? `${d}d ${h}h` : `${d}d`;
  if (h) return m ? `${h}h ${m}m` : `${h}h`;
  return `${m}m`;
}

/** Adds or replaces a time, taking its days away from the others. Times left with no days go. */
export function upsertTime(times: AlarmTime[], next: AlarmTime): AlarmTime[] {
  const others = times
    .filter((t) => t.id !== next.id)
    .map((t) => ({ ...t, days: t.days.filter((d) => !next.days.includes(d)) }))
    .filter((t) => t.days.length > 0);
  return [...others, next].sort((a, b) => Math.min(...a.days) - Math.min(...b.days));
}
