/**
 * A live 3D Earth drawn with WebGL 2. The grass, land height, clouds and city positions come from
 * the Blender model. The light, shadows and sea are worked out for every pixel, so it turns freely.
 * City lights: NASA Earth Observatory, VIIRS City Lights 2012.
 *
 * Runs in the browser only (web view on iPhone, page on web).
 */
import type { Placement } from './earth-layout';
import { BOX_VERTEX, CUBE_MAP_FRAGMENT, EARTH_FRAGMENT } from './earth-shaders';
import textures from './earth-textures.json';

type Vec3 = [number, number, number];

/** Directions are right, up, towards you. */
type Light = {
  sunDirection: Vec3;
  sunColor: Vec3;
  sunPower: number;
  fillDirection: Vec3;
  fillColor: Vec3;
  fillPower: number;
  rimDirection: Vec3;
  rimColor: Vec3;
  rimPower: number;
  skyColor: Vec3;
  skyPower: number;
  cityLights: number;
  exposure: number;
  /** 1 is the realistic night. */
  night: number;
};

const DAY: Light = {
  sunDirection: [-0.84, 0.42, 0.34],
  sunColor: [1, 0.93, 0.78],
  sunPower: 5.6,
  fillDirection: [-0.93, 0.32, 0.36],
  fillColor: [0.95, 1, 1],
  fillPower: 620,
  rimDirection: [0.7, 0.3, -0.6],
  rimColor: [0.6, 0.9, 1],
  rimPower: 1,
  skyColor: [0.36, 0.8, 1],
  skyPower: 0.62,
  cityLights: 0,
  exposure: 0.12,
  night: 0,
};
const DAWN: Light = {
  sunDirection: [-0.76, 0.3, 0.56],
  sunColor: [1, 0.66, 0.3],
  sunPower: 6.6,
  fillDirection: [-0.9, 0.2, 0.36],
  fillColor: [1, 0.84, 0.58],
  fillPower: 800,
  rimDirection: [0.5, 0.5, -0.6],
  rimColor: [1, 0.72, 0.62],
  rimPower: 1.2,
  skyColor: [0.8, 0.78, 0.88],
  skyPower: 0.72,
  cityLights: 0,
  exposure: 0.25,
  night: 0,
};
const DUSK: Light = {
  sunDirection: [-0.6, 0.64, 0.48],
  sunColor: [1, 0.98, 0.95],
  sunPower: 0.95,
  fillDirection: [-0.6, 0.7, 0.3],
  fillColor: [0.66, 0.84, 1],
  fillPower: 12,
  rimDirection: [-0.62, 0.72, -0.42],
  rimColor: [0.3, 0.55, 1],
  rimPower: 0.15,
  skyColor: [0.62, 0.82, 1],
  skyPower: 0.034,
  cityLights: 0.7,
  exposure: 0.1,
  night: 0.84,
};
const NIGHT: Light = {
  sunDirection: [-0.52, 0.7, 0.49],
  sunColor: [1, 0.96, 0.93],
  sunPower: 1,
  fillDirection: [-0.6, 0.7, 0.3],
  fillColor: [0.7, 0.84, 1],
  fillPower: 14,
  rimDirection: [-0.62, 0.72, -0.42],
  rimColor: [0.3, 0.55, 1],
  rimPower: 0.5,
  skyColor: [1, 1, 1.06],
  skyPower: 0.022,
  cityLights: 1,
  exposure: 0.1,
  night: 1,
};

const LIGHT_BY_HOUR: [number, Light][] = [
  [0, NIGHT],
  [4.7, NIGHT],
  [6, DAWN],
  [7.2, DAWN],
  [10, DAY],
  [16.7, DAY],
  [18.5, DUSK],
  [19.3, DUSK],
  [20, NIGHT],
  [24, NIGHT],
];

const RAD = Math.PI / 180;
const LAND_CUBE_SIZE = 1280;
const CLOUD_CUBE_SIZE = 1024;
const GLOW_CUBE_SIZE = 256;
const MAX_LATITUDE = 80;
/** Degrees a second while nobody touches it. */
const IDLE_SPIN = 1.6;
/** How far a drag turns it. 1 keeps the same spot under the finger, lower is less sensitive. */
const DRAG_SENSITIVITY = 0.6;
/** Fastest spin after a flick, in degrees a second. */
const MAX_FLICK = { longitude: 150, latitude: 80 };
/** The Earth fills this much of its drawing box, so the thin air around it fits too. */
const DRAW_MARGIN = 1.62;
const TOUCH_MARGIN = 1.15;

function smoothstep(from: number, to: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function mixLight(a: Light, b: Light, t: number): Light {
  const mixed: Record<string, number | number[]> = {};
  for (const key of Object.keys(a) as (keyof Light)[]) {
    const from = a[key];
    const to = b[key];
    mixed[key] =
      typeof from === 'number'
        ? from + ((to as number) - from) * t
        : from.map((v, i) => v + ((to as Vec3)[i] - v) * t);
  }
  return mixed as Light;
}

function lightAt(hour: number) {
  const next = Math.max(
    1,
    LIGHT_BY_HOUR.findIndex(([h]) => h >= hour)
  );
  const [fromHour, from] = LIGHT_BY_HOUR[next - 1];
  const [toHour, to] = LIGHT_BY_HOUR[next];
  return mixLight(from, to, smoothstep(fromHour, toHour, hour));
}

const normalize = (v: Vec3) => scale(v, 1 / Math.hypot(...v));
const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];

async function decode(base64: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return createImageBitmap(new Blob([bytes], { type: 'image/webp' }), {
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  });
}

function buildProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? 'The Earth shader did not compile');
    }
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, 'p');
  gl.linkProgram(program);
  const locations = new Map<string, WebGLUniformLocation | null>();
  const uniform = (name: string) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
    return locations.get(name)!;
  };
  return { program, uniform };
}

type Scene = ReturnType<typeof buildProgram> & {
  gl: WebGL2RenderingContext;
  quad: WebGLVertexArrayObject;
  citySize: number;
};

async function buildScene(canvas: HTMLCanvasElement): Promise<Scene | null> {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;

  const [grass, height, clouds, coast, lights, glow] = await Promise.all(
    [
      textures.grass,
      textures.height,
      textures.clouds,
      textures.coast,
      textures.lights,
      textures.glow,
    ].map(decode)
  );
  if (gl.isContextLost()) return null;

  const quad = gl.createVertexArray()!;
  gl.bindVertexArray(quad);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const cube = buildProgram(gl, BOX_VERTEX, CUBE_MAP_FRAGMENT);
  const framebuffer = gl.createFramebuffer();
  gl.useProgram(cube.program);
  gl.uniform4f(cube.uniform('box'), -1, -1, 1, 1);
  gl.uniform1i(cube.uniform('a'), 0);
  gl.uniform1i(cube.uniform('b'), 1);

  function flatTexture(image: ImageBitmap) {
    const texture = gl!.createTexture();
    gl!.bindTexture(gl!.TEXTURE_2D, texture);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, image);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.REPEAT);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    return texture;
  }

  /** `mode` picks how the two maps are packed: see CUBE_MAP_FRAGMENT. */
  function cubeTexture(first: ImageBitmap, second: ImageBitmap, size: number, mode: 0 | 1 | 2) {
    const target = gl!.TEXTURE_CUBE_MAP;
    const texture = gl!.createTexture();
    gl!.activeTexture(gl!.TEXTURE2);
    gl!.bindTexture(target, texture);
    gl!.texStorage2D(
      target,
      Math.floor(Math.log2(size)) + 1,
      mode === 2 ? gl!.R8 : gl!.RGBA8,
      size,
      size
    );
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, framebuffer);
    gl!.viewport(0, 0, size, size);
    gl!.uniform1f(cube.uniform('n'), size);
    gl!.uniform1i(cube.uniform('mode'), mode);
    const a = flatTexture(first);
    const b = flatTexture(second);
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, a);
    gl!.activeTexture(gl!.TEXTURE1);
    gl!.bindTexture(gl!.TEXTURE_2D, b);
    for (let face = 0; face < 6; face++) {
      gl!.uniform1i(cube.uniform('face'), face);
      gl!.framebufferTexture2D(
        gl!.FRAMEBUFFER,
        gl!.COLOR_ATTACHMENT0,
        gl!.TEXTURE_CUBE_MAP_POSITIVE_X + face,
        texture,
        0
      );
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    }
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.activeTexture(gl!.TEXTURE2);
    gl!.generateMipmap(target);
    gl!.texParameteri(target, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
    gl!.texParameteri(target, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
    gl!.deleteTexture(a);
    gl!.deleteTexture(b);
    return texture;
  }

  const citySize = Math.min(2048, gl.getParameter(gl.MAX_CUBE_MAP_TEXTURE_SIZE) as number);
  const cubes = [
    cubeTexture(grass, height, LAND_CUBE_SIZE, 0),
    cubeTexture(clouds, coast, CLOUD_CUBE_SIZE, 1),
    cubeTexture(lights, glow, citySize, 2),
    cubeTexture(glow, glow, GLOW_CUBE_SIZE, 2),
  ];
  for (const image of [grass, height, clouds, coast, lights, glow]) image.close();

  const earth = buildProgram(gl, BOX_VERTEX, EARTH_FRAGMENT);
  gl.useProgram(earth.program);
  ['A', 'B', 'N', 'G'].forEach((name, unit) => {
    gl.uniform1i(earth.uniform(name), unit);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, cubes[unit]);
  });
  return { ...earth, gl, quad, citySize };
}

type EarthOptions = {
  /** Fills this element, and listens to touches on it. */
  host: HTMLElement;
  reducedMotion: boolean;
  onReady: () => void;
  onFirstTouch: () => void;
  /** Two fingers or the mouse wheel. `factor` is above 1 to zoom in. */
  onZoom: (factor: number) => void;
};

export function createEarth({ host, reducedMotion, onReady, onFirstTouch, onZoom }: EarthOptions) {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '3D Earth. Drag it to turn it.');
  host.append(canvas);

  let scene: Scene | null = null;
  let light = lightAt(12);
  let calm = 0;
  let place: Placement = { x: 0, y: 0, radius: 100 };
  let latitude = 27;
  let longitude = 16;
  let speed = { latitude: 0, longitude: 0 };
  let cloudDrift = 0;
  let fade = 0;
  let fadeStart = 0;

  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  /** Drops on slow phones, so turning stays smooth. */
  let quality = 1;
  let slowness = 0;
  let framesAtQuality = 0;

  let frame = 0;
  let previous = 0;
  let idleAfter = 0;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let destroyed = false;

  function draw() {
    if (!frame && !destroyed) frame = requestAnimationFrame(tick);
  }

  function resize() {
    width = host.clientWidth;
    height = host.clientHeight;
    pixelRatio = Math.max(1, Math.min(window.devicePixelRatio || 1, 2) * quality);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    draw();
  }

  function tick(now: number) {
    frame = 0;
    const seconds = Math.min(0.05, (now - previous) / 1000 || 0.016);
    previous = now;
    const coasting = Math.abs(speed.latitude) + Math.abs(speed.longitude) > 0.4;
    let moving = fingers.size > 0;

    if (fingers.size === 0) {
      if (coasting) {
        longitude += speed.longitude * seconds;
        latitude += speed.latitude * seconds;
        const slowdown = Math.exp(-seconds * 2.1);
        speed = {
          longitude: speed.longitude * slowdown,
          latitude: speed.latitude * slowdown * slowdown,
        };
        moving = true;
      } else if (!reducedMotion && now > idleAfter) {
        longitude -= IDLE_SPIN * seconds;
        moving = true;
      }
    }
    latitude = Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, latitude));
    longitude = ((longitude + 540) % 360) - 180;
    if (!reducedMotion) cloudDrift += seconds * 0.003;
    if (scene && fade < 1) {
      fade = Math.min(1, (now - fadeStart) / 450 + 0.01);
      moving = true;
    }

    if (scene) paint(scene);
    if (!moving) return;
    if (fingers.size > 0 || coasting) {
      slowness = slowness * 0.9 + seconds * 0.1;
      if (++framesAtQuality > 40 && slowness > 0.03 && quality > 0.55) {
        quality *= 0.8;
        framesAtQuality = 0;
        resize();
      }
    }
    draw();
  }

  function paint({ gl, program, uniform, quad, citySize }: Scene) {
    const a = latitude * RAD;
    const l = longitude * RAD;
    const z: Vec3 = [Math.cos(a) * Math.cos(l), Math.cos(a) * Math.sin(l), Math.sin(a)];
    const x: Vec3 = [-Math.sin(l), Math.cos(l), 0];
    const y: Vec3 = [
      z[1] * x[2] - z[2] * x[1],
      z[2] * x[0] - z[0] * x[2],
      z[0] * x[1] - z[1] * x[0],
    ];
    const toEarth = (direction: Vec3): Vec3 => {
      const d = normalize(direction);
      const at = (i: number) => x[i] * d[0] + y[i] * d[1] + z[i] * d[2];
      return [at(0), at(1), at(2)];
    };

    const radius = place.radius * pixelRatio;
    const centerX = place.x * pixelRatio;
    const centerY = canvas.height - place.y * pixelRatio;
    const reach = radius * DRAW_MARGIN;
    const clip = (value: number, size: number) =>
      Math.max(-1, Math.min(1, (value / size) * 2 - 1));

    const number = (name: string, value: number) => gl.uniform1f(uniform(name), value);
    const vector = (name: string, value: Vec3) => gl.uniform3fv(uniform(name), value);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.useProgram(program);
    gl.uniform4f(
      uniform('box'),
      clip(centerX - reach, canvas.width),
      clip(centerY - reach, canvas.height),
      clip(centerX + reach, canvas.width),
      clip(centerY + reach, canvas.height)
    );
    gl.uniform2f(uniform('C'), centerX, centerY);
    number('R', radius);
    number('ex', light.exposure);
    number('drift', cloudDrift);
    number('ga', 0);
    number('ready', smoothstep(0, 1, fade));
    number('lod', Math.max(0, Math.log2(LAND_CUBE_SIZE / 2 / radius) - 0.8));
    number('ll', Math.log2(citySize / 2 / radius));
    number('nt', light.night);
    number('calm', calm);
    number('city', light.cityLights);
    gl.uniformMatrix3fv(uniform('M'), false, [...x, ...y, ...z]);
    vector('sunD', toEarth(light.sunDirection));
    vector('sunC', scale(light.sunColor, light.sunPower / Math.PI));
    vector('sun2', normalize(light.sunDirection));
    vector('keyD', toEarth(light.fillDirection));
    vector('keyC', scale(light.fillColor, light.fillPower / 420));
    vector('rimD', toEarth(light.rimDirection));
    vector('rimC', scale(light.rimColor, light.rimPower / Math.PI));
    vector('sky', scale(light.skyColor, light.skyPower));
    vector('glow', [1, 1, 1]);
    gl.bindVertexArray(quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function load() {
    buildScene(canvas).then(
      (built) => {
        if (destroyed || !built) return;
        scene = built;
        fade = 0.01;
        fadeStart = performance.now();
        onReady();
        draw();
      },
      (error) => console.error('The Earth could not be drawn', error)
    );
  }

  /* One finger turns the Earth and a flick keeps it turning. Two fingers zoom. */
  type Point = { x: number; y: number; time: number };
  const fingers = new Map<number, Point>();
  let trail: Point[] = [];
  let travelled = 0;
  let spread = 0;
  let touched = false;

  function toPoint(event: PointerEvent | WheelEvent): Point {
    const box = host.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top, time: performance.now() };
  }
  const isOnEarth = (p: Point) =>
    Math.hypot(p.x - place.x, p.y - place.y) <= place.radius * TOUCH_MARGIN;
  function fingerSpread() {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  function rest() {
    idleAfter = performance.now() + 3500;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(draw, 3600);
  }

  function onDown(event: PointerEvent) {
    const point = toPoint(event);
    if (!isOnEarth(point)) return;
    if (fingers.size === 0) travelled = 0;
    fingers.set(event.pointerId, point);
    speed = { latitude: 0, longitude: 0 };
    trail = [point];
    if (fingers.size === 2) spread = fingerSpread();
    host.setPointerCapture(event.pointerId);
  }
  function onMove(event: PointerEvent) {
    const before = fingers.get(event.pointerId);
    if (!before) return;
    const point = toPoint(event);
    const dx = point.x - before.x;
    const dy = point.y - before.y;
    fingers.set(event.pointerId, point);
    travelled += Math.hypot(dx, dy);
    if (travelled > 5 && !touched) {
      touched = true;
      onFirstTouch();
    }
    if (fingers.size === 2) {
      const now = fingerSpread();
      if (spread) onZoom(now / spread);
      spread = now;
    }
    const degrees = DRAG_SENSITIVITY / RAD / place.radius / fingers.size;
    longitude -= (dx * degrees) / Math.max(0.45, Math.cos(latitude * RAD));
    latitude += dy * degrees;
    trail.push(point);
    while (trail.length > 2 && point.time - trail[0].time > 90) trail.shift();
    draw();
  }
  function onUp(event: PointerEvent) {
    if (!fingers.delete(event.pointerId)) return;
    spread = 0;
    if (fingers.size > 0) return;
    rest();
    const first = trail[0];
    const last = trail[trail.length - 1];
    const seconds = (last.time - first.time) / 1000;
    const flicked = seconds > 0.01 && performance.now() - last.time < 60 && travelled > 5;
    if (flicked && !reducedMotion) {
      const degrees = DRAG_SENSITIVITY / RAD / place.radius / seconds;
      const limit = (value: number, max: number) => Math.max(-max, Math.min(max, value));
      speed = {
        longitude: limit(-(last.x - first.x) * degrees, MAX_FLICK.longitude),
        latitude: limit((last.y - first.y) * degrees, MAX_FLICK.latitude),
      };
    }
    draw();
  }
  function onWheel(event: WheelEvent) {
    if (!isOnEarth(toPoint(event))) return;
    event.preventDefault();
    onZoom(Math.exp(-event.deltaY * 0.0016));
  }
  function onContextLost(event: Event) {
    event.preventDefault();
    scene = null;
  }
  function onVisibility() {
    previous = performance.now();
    if (!document.hidden) draw();
  }

  host.addEventListener('pointerdown', onDown);
  host.addEventListener('pointermove', onMove);
  host.addEventListener('pointerup', onUp);
  host.addEventListener('pointercancel', onUp);
  host.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', load);
  document.addEventListener('visibilitychange', onVisibility);
  resize();
  load();

  return {
    resize,
    place(next: Placement) {
      place = next;
      draw();
    },
    setTime(minuteOfDay: number) {
      const hour = minuteOfDay / 60;
      light = lightAt(hour);
      calm = Math.max(
        smoothstep(16.2, 17, hour) * (1 - smoothstep(20.3, 21, hour)),
        smoothstep(4.2, 4.7, hour) * (1 - smoothstep(6.1, 7, hour))
      );
      draw();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      clearTimeout(idleTimer);
      host.removeEventListener('pointerdown', onDown);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerup', onUp);
      host.removeEventListener('pointercancel', onUp);
      host.removeEventListener('wheel', onWheel);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', load);
      scene?.gl.getExtension('WEBGL_lose_context')?.loseContext();
      scene = null;
      canvas.remove();
    },
  };
}
