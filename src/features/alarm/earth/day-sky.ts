/** The sky for every minute of the day. Pure, so the native screen and the web view share it. */

type Rgb = [number, number, number];

type SkyStop = {
  hour: number;
  top: string;
  middle: string;
  horizon: string;
  /** 0–1, how visible the stars are. */
  stars: number;
  /** 0–1, how dark it is. */
  night: number;
};

const SKY: SkyStop[] = [
  { hour: 0, top: '#040405', middle: '#030304', horizon: '#020202', stars: 1, night: 1 },
  { hour: 4.1, top: '#040405', middle: '#030304', horizon: '#020202', stars: 1, night: 1 },
  { hour: 4.5, top: '#050e1b', middle: '#091a2f', horizon: '#0f263f', stars: 0.8, night: 0.9 },
  { hour: 4.95, top: '#0b2848', middle: '#17406c', horizon: '#2a5a89', stars: 0.35, night: 0.62 },
  { hour: 5, top: '#0d2c50', middle: '#1b4674', horizon: '#316291', stars: 0.32, night: 0.58 },
  { hour: 5.35, top: '#0a3a68', middle: '#1e578e', horizon: '#3973a8', stars: 0.08, night: 0.34 },
  { hour: 5.7, top: '#06487e', middle: '#2468a4', horizon: '#4584bd', stars: 0, night: 0.1 },
  { hour: 6, top: '#045591', middle: '#2d77b5', horizon: '#5193cb', stars: 0, night: 0 },
  { hour: 6.5, top: '#0c6aac', middle: '#428fcc', horizon: '#6aaadf', stars: 0, night: 0 },
  { hour: 7, top: '#1e7ec3', middle: '#5ca7dd', horizon: '#86c1ec', stars: 0, night: 0 },
  { hour: 7.5, top: '#3291d6', middle: '#78bce7', horizon: '#a3d5f2', stars: 0, night: 0 },
  { hour: 8, top: '#45a1e4', middle: '#95cdec', horizon: '#c0e6f4', stars: 0, night: 0 },
  { hour: 8.5, top: '#56aeef', middle: '#b0daee', horizon: '#dcf2f3', stars: 0, night: 0 },
  { hour: 9, top: '#63b8f6', middle: '#c5e3ef', horizon: '#f2f9f6', stars: 0, night: 0 },
  { hour: 9.5, top: '#5cb4f5', middle: '#b4e2fd', horizon: '#eefaff', stars: 0, night: 0 },
  { hour: 15, top: '#48a9f3', middle: '#a6dcfc', horizon: '#eaf8ff', stars: 0, night: 0 },
  { hour: 16.5, top: '#3c98e4', middle: '#8bcbf5', horizon: '#cfeafc', stars: 0, night: 0 },
  { hour: 17.5, top: '#2b7ac6', middle: '#64abe2', horizon: '#a0d0f1', stars: 0, night: 0.1 },
  { hour: 18.5, top: '#184b88', middle: '#3373b0', horizon: '#609dcd', stars: 0.08, night: 0.32 },
  { hour: 19.2, top: '#0b2848', middle: '#17406c', horizon: '#2a5a89', stars: 0.35, night: 0.51 },
  { hour: 19.7, top: '#050e1b', middle: '#091a2f', horizon: '#0f263f', stars: 0.8, night: 0.85 },
  { hour: 20, top: '#040405', middle: '#030304', horizon: '#020202', stars: 1, night: 1 },
  { hour: 24, top: '#040405', middle: '#030304', horizon: '#020202', stars: 1, night: 1 },
];

function toRgb(hex: string): Rgb {
  const at = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  return [at(1), at(3), at(5)];
}

function mix(from: string, to: string, t: number) {
  const a = toRgb(from);
  const b = toRgb(to);
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(', ')})`;
}

export function getSky(minuteOfDay: number) {
  const hour = minuteOfDay / 60;
  const next = Math.max(
    1,
    SKY.findIndex((stop) => stop.hour >= hour)
  );
  const a = SKY[next - 1];
  const b = SKY[next];
  const t = (hour - a.hour) / (b.hour - a.hour);
  return {
    /** Works as a CSS background and as a React Native `backgroundImage`. */
    gradient: `linear-gradient(to bottom, ${mix(a.top, b.top, t)} 0%, ${mix(a.middle, b.middle, t)} 58%, ${mix(a.horizon, b.horizon, t)} 100%)`,
    stars: a.stars + (b.stars - a.stars) * t,
    night: a.night + (b.night - a.night) * t,
    /** The top of the sky is dark enough to need white text and a light status bar. */
    needsLightText: hour > 17.2 || hour < 7.27,
  };
}

export function describeDayPart(minuteOfDay: number) {
  const hour = minuteOfDay / 60;
  if (hour < 4.5) return 'Night';
  if (hour < 5.7) return 'Before sunrise';
  if (hour < 7.5) return 'Sunrise';
  if (hour < 12) return 'Morning';
  if (hour < 17) return 'Afternoon';
  if (hour < 19.3) return 'Sunset';
  if (hour < 22) return 'Evening';
  return 'Night';
}
