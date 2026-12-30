/** Sky, stars and Earth in one element. Browser only: used by the `earth-scene` DOM component. */
import { getSky } from './day-sky';
import { placeEarth, type SceneLayout } from './earth-layout';
import { createEarth } from './earth-renderer';

const MINUTES_IN_DAY = 1440;
const STAR_COUNT = 620;
const MAX_ZOOM = 3;

const HINT = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M9 11.2V4.5a1.7 1.7 0 0 1 3.4 0V10l5.9 1.3a2.5 2.5 0 0 1 1.9 2.9l-.9 4.6A4 4 0 0 1 15.4 22h-3.300a4 4 0 0 1-3-1.4l-4.700-5.500a1.500 1.500 0 0 1 2.100-2.100L9 15z"/></svg><span>Drag to turn the Earth</span>`;

function layer(css: string, tag: 'div' | 'canvas' = 'div') {
  const element = document.createElement(tag);
  element.style.cssText = `position:absolute;${css}`;
  return element;
}

function drawStars(canvas: HTMLCanvasElement, width: number, height: number) {
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const context = canvas.getContext('2d');
  if (!context) return;
  context.scale(ratio, ratio);
  context.fillStyle = '#c9ced8';
  // A fixed seed keeps the stars in the same places every time.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < STAR_COUNT; i++) {
    const big = i % 17 === 0;
    const x = random() * width;
    const y = random() * height;
    const radius = big ? 0.55 + random() * 0.4 : 0.22 + random() * 0.26;
    context.globalAlpha = big ? 0.55 + random() * 0.35 : 0.16 + random() ** 2 * 0.6;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
}

type SceneOptions = {
  minute: number;
  layout: SceneLayout;
  onReady: () => void;
  /** Someone zoomed in with two fingers while the sheet was still up. */
  onZoomIn: () => void;
};

export function createScene(host: HTMLElement, options: SceneOptions) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let layout = options.layout;
  let minute = options.minute;
  let shownMinute = options.minute;
  /** 0 = sheet up, 1 = sheet down. */
  let pulled = 0;
  let shownPulled = 0;
  let zoom = 1;
  let shownZoom = 1;
  let frame = 0;
  let previous = 0;

  // Stays clear until the Earth is ready, so the native picture behind it shows meanwhile.
  const root = layer('inset:0;overflow:hidden;opacity:0;transition:opacity .4s');
  const sky = layer('inset:0');
  const stars = layer('inset:0;width:100%;height:100%', 'canvas') as HTMLCanvasElement;
  const globe = layer('inset:0');
  const hint = layer(
    "left:50%;transform:translateX(-50%);pointer-events:none;display:flex;align-items:center;gap:7px;white-space:nowrap;padding:7px 14px 7px 10px;border-radius:20px;background:rgba(6,28,48,.62);color:#fff;font:600 14px/20px -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;transition:opacity .4s"
  );
  hint.innerHTML = HINT;
  root.append(sky, stars, globe, hint);
  host.append(root);

  const earth = createEarth({
    host: globe,
    reducedMotion,
    onReady: () => {
      root.style.opacity = '1';
      options.onReady();
    },
    onFirstTouch: () => {
      hint.style.opacity = '0';
    },
    onZoom: (factor) => {
      if (pulled < 1 && factor > 1.01) options.onZoomIn();
      zoomBy(factor);
    },
  });

  function zoomBy(factor: number) {
    zoom = Math.max(1, Math.min(MAX_ZOOM, (pulled > 0.5 ? zoom : 1) * factor));
    animate();
  }

  function arrange() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    const at = placeEarth(width, height, layout, shownPulled, shownZoom);
    earth.place(at);
    const sheetTop = height - layout.sheetHeight;
    const edge = sheetTop + (layout.sheetHeight - layout.peekHeight) * shownPulled;
    hint.style.top = `${Math.min(at.y + at.radius - 16 + 40 * shownPulled, edge - 46)}px`;
  }

  function paintSky() {
    const { gradient, stars: starlight } = getSky(shownMinute);
    sky.style.background = gradient;
    stars.style.opacity = String(starlight);
    earth.setTime(shownMinute);
  }

  /** The light and the Earth's place both glide to where they should be. */
  function tick(now: number) {
    frame = 0;
    const seconds = Math.min(0.05, (now - previous) / 1000 || 0.016);
    previous = now;
    const ease = (rate: number) => (reducedMotion ? 1 : 1 - Math.exp(-seconds * rate));
    let moving = false;

    if (shownMinute !== minute) {
      // The short way round the clock.
      const gap = ((minute - shownMinute + MINUTES_IN_DAY * 1.5) % MINUTES_IN_DAY) - 720;
      const settled = reducedMotion || Math.abs(gap) < 0.6;
      shownMinute = settled
        ? minute
        : (shownMinute + gap * ease(8.4) + MINUTES_IN_DAY) % MINUTES_IN_DAY;
      paintSky();
      moving = !settled;
    }
    if (shownPulled !== pulled || shownZoom !== zoom) {
      const follow = (from: number, to: number) =>
        Math.abs(to - from) < 0.002 ? to : from + (to - from) * ease(24);
      shownPulled = follow(shownPulled, pulled);
      shownZoom = follow(shownZoom, zoom);
      arrange();
      moving = moving || shownPulled !== pulled || shownZoom !== zoom;
    }
    if (moving) animate();
  }
  function animate() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  const observer = new ResizeObserver(() => {
    drawStars(stars, host.clientWidth, host.clientHeight);
    earth.resize();
    arrange();
  });
  observer.observe(host);
  paintSky();

  return {
    setMinute(next: number) {
      minute = next;
      animate();
    },
    setLayout(next: SceneLayout) {
      layout = next;
      arrange();
    },
    setPulled(next: number) {
      pulled = next;
      if (next === 0) zoom = 1;
      animate();
    },
    zoomBy,
    destroy() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      earth.destroy();
      root.remove();
    },
  };
}
