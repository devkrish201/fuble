import gsap from 'gsap';
import {
  applyHopUp,
  applyTick,
  Bridge,
  clamp,
  CORE_ID,
  createStrand,
  DropParticle,
  GrabState,
  JellyBody,
  jostleBodies,
  letGoBody,
  MAX_HELPERS,
  ORBIT_DROP_RADII,
  PHYSICS_DT,
  PressState,
  Ripple,
  stepDrops,
  stepRipples,
  vAdd,
  vDot,
  vLen,
  vNorm,
  vRotZ,
  vSub,
  vCross,
  YardBounds,
} from './physics';
import {
  ATLAS_DIMS,
  BakedMold,
  DEFAULT_BAKED_MOLD,
  getBakedMold,
  MoldSpec,
  resolveMold,
  setFlatCastHook,
  Vec3,
  VolumeAtlas,
  WorkMode,
} from './sdf';
import {
  compileProgram,
  DEFAULT_STUDIO_UNIFORMS,
  linkProgramInfo,
  POST_AA_FRAG,
  ProgramInfo,
  QUAD_VERT,
  RAYMARCH_FAST_FRAG,
  RAYMARCH_FULL_FRAG,
  WALL_Z,
} from './shaders';

import { soundEngine } from './audio';
import type { FlavorKey, FlavorSpec, ThemeSpec } from '../theme/themes';
export type { FlavorKey, FlavorSpec, ThemeSpec };

export interface ThemeStudioSpec {
  lampIntensity: [number, number, number];
  stripIntensity: [number, number, number];
  ambientFloor: number;
  backdropTextAlpha: number;
  scatterBoost?: number;
  wallWord?: string;
}

export interface AudioEngineLike {
  enabled?: boolean;
  wake?: () => void;
  poke?: (scale: number) => void;
  playPoke?: (scale: number) => void;
  boing?: (strength: number, scale: number) => void;
  playBoing?: (strength: number, scale: number) => void;
  pop?: (scale: number) => void;
  playPop?: (scale: number) => void;
  snap?: () => void;
  playSnap?: () => void;
  morph?: (scale: number) => void;
  playMorph?: (scale: number) => void;
  gulp?: (scale: number) => void;
  playGulp?: (scale: number) => void;
  land?: (strength: number, scale: number) => void;
  playLand?: (strength: number, scale: number) => void;
  rumble?: (dur: number) => void;
  playRumble?: (dur: number) => void;
  done?: () => void;
  playDone?: () => void;
  type?: () => void;
  playType?: () => void;
  stretch?: (normPull: number) => void;
  wobble?: (normVel: number) => void;
}

export interface RectLike {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SpotPlacement {
  x: number;
  y: number;
  wide: number;
  z?: number;
  push?: number;
}

export type PlaceTarget = SpotPlacement | RectLike | (() => RectLike | SpotPlacement | null) | null;

export interface PlaceOptions {
  z?: number;
  push?: number;
  wide?: number;
}

export interface SpawnOptions {
  pos?: Vec3;
  part?: number;
  mold?: MoldSpec | string;
  flavour?: FlavorKey;
  off?: Vec3;
}

export interface RoleItem {
  id: string;
  mold: MoldSpec | string;
  flavour: FlavorKey;
  word?: string;
}

export interface PlateInfo {
  id: string;
  flavour: FlavorKey;
  mold: MoldSpec;
}

export interface StageOpenOptions {
  onPlates?: (plates: PlateInfo[]) => void;
  onPick?: (id: string | null) => void;
  onTeach?: (level: number) => void;
  onBroken?: (err: unknown) => void;
  onFrame?: () => void;
  onTap?: (id: string) => void;
  onPinch?: (id: string) => void;
  onReturned?: (id: string) => void;
  // Native bundle.js callback aliases
  frame?: () => void;
  tap?: (id: string) => void;
  pinch?: (id: string) => void;
  returned?: (id: string) => void;
  broken?: (err: unknown) => void;
  audio?: AudioEngineLike;
  reducedMotion?: boolean;
  theme?: ThemeSpec;
}

export const ORIGINAL_FLAVORS: Record<FlavorKey, FlavorSpec> = {
  strawberry: { jelly: '#ef1f52', milk: '#ff9fb2', ink: '#57061f', word: '#fff1f3', clear: [0.82, 0.075, 0.16], lit: [1, 0.1, 0.2] },
  orange: { jelly: '#f76a00', milk: '#ffb066', ink: '#571d00', word: '#fff5ea', clear: [0.86, 0.33, 0.03], lit: [1, 0.36, 0.03] },
  lemon: { jelly: '#eaa800', milk: '#ffd14a', ink: '#4a3300', word: '#fffbe8', clear: [0.9, 0.6, 0.03], lit: [1, 0.62, 0.03] },
  lime: { jelly: '#4fa800', milk: '#b4e356', ink: '#1d3d00', word: '#f8ffe6', clear: [0.36, 0.8, 0.05], lit: [0.42, 0.9, 0.06] },
  blueberry: { jelly: '#0b7df0', milk: '#8ec5ff', ink: '#052a55', word: '#f1f8ff', clear: [0.05, 0.38, 0.86], lit: [0.07, 0.42, 1] },
  grape: { jelly: '#8f35e6', milk: '#c9a2ff', ink: '#2f0c5e', word: '#f8f2ff', clear: [0.42, 0.1, 0.8], lit: [0.55, 0.15, 1] },
  cola: { jelly: '#8b3a12', milk: '#dfa27c', ink: '#3d1508', word: '#fff3ea', clear: [0.6, 0.2, 0.06], lit: [0.8, 0.3, 0.08] },
  mint: { jelly: '#00b096', milk: '#7adfc8', ink: '#00382f', word: '#effffb', clear: [0.03, 0.6, 0.47], lit: [0.02, 0.52, 0.4] },
  ice: { jelly: '#0b7df0', milk: '#dcecff', ink: '#052a55', word: '#ffffff', clear: [0.05, 0.38, 0.86], lit: [0.07, 0.42, 1] },
};

const OPENING_MILK_HEX = '#fff4f5';
const FOV_HALF_TAN = 0.3153; // Xa
const CAMERA_Z = 7.4; // Za
const LIGHT_DIR = vNorm([-0.46, 0.8, -0.34]);
const SOFTWARE_RENDERER_RE = /swiftshader|llvmpipe|softpipe|software|basic render|warp/i;
const INTEGRATED_GPU_RE = /intel|mali|adreno|powervr/i;

const hexToLinear = (hex: string): Vec3 => {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  if (clean.length === 3) {
    return [0, 1, 2].map((i) => (parseInt(clean[i] + clean[i], 16) / 255) ** 2.2) as Vec3;
  }
  return [0, 2, 4].map((i) => (parseInt(clean.slice(i, i + 2), 16) / 255) ** 2.2) as Vec3;
};

let colorProbeCtx: CanvasRenderingContext2D | null | undefined;
const resolveCssColorToLinear = (cssExpr: string, jellyHex: string, milkHex: string, fallbackHex: string): Vec3 => {
  const expr = cssExpr.trim();
  if (!expr || expr === 'var(--word)') return hexToLinear(fallbackHex);
  if (expr.startsWith('#')) return hexToLinear(expr);
  const sub = expr
    .replace(/var\(--jelly\)/g, jellyHex)
    .replace(/var\(--milk\)/g, milkHex)
    .replace(/var\(--word\)/g, fallbackHex);
  if (typeof document !== 'undefined') {
    if (colorProbeCtx === undefined) {
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      colorProbeCtx = c.getContext('2d', { willReadFrequently: true });
    }
    if (colorProbeCtx) {
      colorProbeCtx.clearRect(0, 0, 1, 1);
      colorProbeCtx.fillStyle = '#000000';
      colorProbeCtx.fillStyle = sub;
      colorProbeCtx.fillRect(0, 0, 1, 1);
      const d = colorProbeCtx.getImageData(0, 0, 1, 1).data;
      if (d[3] > 0) {
        return [(d[0] / 255) ** 2.2, (d[1] / 255) ** 2.2, (d[2] / 255) ** 2.2];
      }
    }
  }
  const j = hexToLinear(jellyHex);
  const m = hexToLinear(milkHex);
  return [j[0] * 0.3 + m[0] * 0.7, j[1] * 0.3 + m[1] * 0.7, j[2] * 0.3 + m[2] * 0.7];
};

const absorptionOf = (c: number): number => -Math.log(Math.max(c, 0.01)) / 1.25;

const easeBackOut = gsap.parseEase('back.out(1.35)');
const easeBackIn = gsap.parseEase('back.in(1.1)');
const easeBackInOut = gsap.parseEase('back.inOut(1.15)');
const sleepMs = (ms: number) =>
  new Promise<void>((resolve) => {
    if (ms > 0) gsap.delayedCall(ms / 1000, resolve);
    else resolve();
  });

function splitTwoLines(text: string): string[] {
  const words = text.split(' ');
  let best = [text];
  let bestMax = Infinity;
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const maxLen = Math.max(pair[0].length, pair[1].length);
    if (maxLen < bestMax) {
      bestMax = maxLen;
      best = pair;
    }
  }
  return best;
}

interface WordPrint {
  tex: WebGLTexture | null;
  pic: HTMLCanvasElement | null;
  w: number;
  h: number;
  text: string;
  used: number;
}

interface WallWorld {
  css: string;
  milk: Vec3;
  ink: Vec3;
  word: WordPrint | null;
  where: () => RectLike | null;
}

// ka in bundle.js: dual-world wall wipe & Bagel Fat One mipmapped R8 text cache
export class WallWipe {
  static font = 'Bagel Fat One';
  gl: WebGL2RenderingContext | null;
  worlds: [WallWorld, WallWorld];
  prints = new Map<string, WordPrint>();
  clock = 0;
  most = 2800;
  wipe = { x: 0, y: 0, r: 99, ring: 0 };
  palette: Record<FlavorKey, FlavorSpec> = ORIGINAL_FLAVORS;
  wallWordOverride: string | undefined;
  private nextTurn: (() => void) | null = null;

  constructor(gl: WebGL2RenderingContext | null, openingHex = OPENING_MILK_HEX) {
    this.gl = gl;
    const blank = (): WallWorld => ({
      css: openingHex,
      milk: hexToLinear(openingHex),
      ink: hexToLinear(openingHex),
      word: null,
      where: () => null,
    });
    this.worlds = [blank(), blank()];
  }

  get moving(): boolean {
    return this.wipe.r < 99;
  }

  setPalette(palette: Record<FlavorKey, FlavorSpec>, wallWordOverride?: string): void {
    this.palette = palette;
    this.wallWordOverride = wallWordOverride;
  }

  turn(
    flavour: FlavorKey,
    text: string,
    where: () => RectLike | null,
    narrow: boolean,
    origin: [number, number],
    maxRadius: number,
    calm: boolean,
    tempo: number,
  ): void {
    const w = this.wipe;
    if (this.moving && !calm) {
      if (!this.nextTurn) {
        gsap.killTweensOf(w);
        gsap.to(w, {
          r: Math.max(maxRadius, w.r),
          ring: 0,
          duration: 0.14 * tempo * tempo,
          ease: tempo > 1 ? 'sine.inOut' : 'power1.in',
          onComplete: () => {
            w.r = 99;
            const queued = this.nextTurn;
            this.nextTurn = null;
            queued?.();
          },
        });
      }
      this.nextTurn = () => this.turn(flavour, text, where, narrow, origin, maxRadius, calm, tempo);
      return;
    }

    const spec = this.palette[flavour] ?? ORIGINAL_FLAVORS[flavour] ?? ORIGINAL_FLAVORS.strawberry;
    const inkLinear = this.wallWordOverride
      ? resolveCssColorToLinear(this.wallWordOverride, spec.jelly, spec.milk, spec.word)
      : hexToLinear(spec.word);
    this.worlds = [
      this.worlds[1],
      {
        css: spec.milk,
        milk: hexToLinear(spec.milk),
        ink: inkLinear,
        word: text.trim() ? this.print(text, narrow) : null,
        where,
      },
    ];

    gsap.killTweensOf(w);
    if (calm) {
      w.r = 99;
      w.ring = 0;
    } else {
      w.x = origin[0];
      w.y = origin[1];
      w.r = 0.2;
      w.ring = 1;
      gsap.to(w, {
        r: maxRadius,
        duration: 0.85 * tempo,
        ease: tempo > 1 ? 'power1.inOut' : 'power2.inOut',
        onComplete: () => {
          w.r = 99;
        },
      });
      gsap.to(w, {
        ring: 0,
        duration: 0.3 * tempo,
        delay: 0.55 * tempo,
        ease: 'power1.in',
      });
    }
  }

  private keep(key: string, canvas: HTMLCanvasElement, text: string): WordPrint {
    const gl = this.gl;
    const tex = gl ? gl.createTexture() : null;
    if (gl && tex) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    const entry: WordPrint = {
      tex,
      pic: gl ? null : canvas,
      w: canvas.width,
      h: canvas.height,
      text,
      used: ++this.clock,
    };
    this.prints.set(key, entry);

    const active = new Set([this.worlds[0].word, this.worlds[1].word, entry]);
    const evictable = [...this.prints]
      .filter(([, v]) => !active.has(v))
      .sort((a, b) => a[1].used - b[1].used);
    while (this.prints.size > 26 && evictable.length) {
      const oldest = evictable.shift()!;
      gl?.deleteTexture(oldest[1].tex);
      this.prints.delete(oldest[0]);
    }
    return entry;
  }

  print(text: string, narrow: boolean): WordPrint {
    const key = `${text}|${narrow}|${this.most}`;
    const cached = this.prints.get(key);
    if (cached) {
      cached.used = ++this.clock;
      return cached;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 8;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return { tex: null, pic: null, w: 8, h: 8, text, used: ++this.clock };

    const setFont = (px: number) => {
      ctx.font = `${px}px "${WallWipe.font}", system-ui, sans-serif`;
    };
    const lines = narrow && text.length > 9 ? splitTwoLines(text) : [text];
    const lineH = 0.86;
    const measureW = (s: string) => {
      const m = ctx.measureText(s);
      return m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    };

    setFont(200);
    const fontPx = Math.min((200 * this.most) / Math.max(...lines.map(measureW), 1), this.most * 0.36);
    setFont(fontPx);
    const metrics = lines.map((s) => ctx.measureText(s));
    const ascent = metrics[0].actualBoundingBoxAscent;
    canvas.width = Math.ceil(Math.max(...lines.map(measureW))) + 40;
    canvas.height = Math.ceil(ascent + metrics[metrics.length - 1].actualBoundingBoxDescent + (lines.length - 1) * fontPx * lineH) + 40;
    setFont(fontPx);
    ctx.fillStyle = '#fff';
    lines.forEach((line, i) => {
      ctx.fillText(line, (canvas.width - measureW(line)) / 2 + metrics[i].actualBoundingBoxLeft, 20 + ascent + i * fontPx * lineH);
    });
    return this.keep(key, canvas, text);
  }

  box(world: WallWorld): RectLike | null {
    const rect = world.word && world.where();
    if (!world.word || !rect || rect.w < 1 || rect.h < 1) return null;
    const w = Math.min(rect.w, (rect.h * world.word.w) / world.word.h);
    const h = (w * world.word.h) / world.word.w;
    return { x: rect.x + (rect.w - w) / 2, y: rect.y + (rect.h - h) / 2, w, h };
  }

  leave(narrow: boolean): void {
    this.gl = null;
    this.prints.clear();
    for (const w of this.worlds) {
      if (w.word) w.word = this.print(w.word.text, narrow);
    }
  }

  show(
    u: Record<string, WebGLUniformLocation | null>,
    farUnit: number,
    viewW: number,
    viewH: number,
  ): void {
    const gl = this.gl;
    if (!gl) return;
    const [w0, w1] = this.worlds;
    const rects = [w0, w1].map((w): [number, number, number, number, number] => {
      const b = this.box(w);
      if (!b || !w.word) return [0, 0, 0.001, 0.001, 1];
      return [
        (b.x + b.w / 2 - viewW / 2) / farUnit,
        (viewH / 2 - b.y - b.h / 2) / farUnit,
        b.w / 2 / farUnit,
        b.h / 2 / farUnit,
        (w.word.w * farUnit) / b.w,
      ];
    });

    [w0.word, w1.word].forEach((wp, idx) => {
      gl.activeTexture(gl.TEXTURE1 + idx);
      gl.bindTexture(gl.TEXTURE_2D, wp?.tex ?? null);
      gl.uniform1i(u[`uW${idx}`], 1 + idx);
      const [rx, ry, rw, rh] = rects[idx];
      gl.uniform4f(u[`uR${idx}`], wp ? rx : 1e4, ry, rw, rh);
    });

    gl.uniform2f(u.uD, rects[0][4], rects[1][4]);
    gl.uniform3fv(u.uM0, w0.milk);
    gl.uniform3fv(u.uI0, w0.ink);
    gl.uniform3fv(u.uM1, w1.milk);
    gl.uniform3fv(u.uI1, w1.ink);
    gl.uniform3fv(u.uWallWord, w1.ink);
    gl.uniform4f(u.uWipe, this.wipe.x, this.wipe.y, this.wipe.r, this.wipe.ring);
  }

  destroy(): void {
    gsap.killTweensOf(this.wipe);
    if (this.gl) {
      for (const p of this.prints.values()) {
        if (p.tex) this.gl.deleteTexture(p.tex);
      }
    }
    this.prints.clear();
  }
}

// Graceful 2D Canvas fallback renderer when WebGL2 is unavailable/slow
class FlatCanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private dpr = 1;
  private viewW = 1;
  private viewH = 1;
  private palette: Record<FlavorKey, FlavorSpec> = ORIGINAL_FLAVORS;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  setPalette(palette: Record<FlavorKey, FlavorSpec>): void {
    this.palette = palette;
  }

  resize(w: number, h: number, scale: number): void {
    this.viewW = w;
    this.viewH = h;
    this.dpr = scale;
    const rw = Math.max(2, Math.round(w * scale));
    const rh = Math.max(2, Math.round(h * scale));
    if (this.canvas.width !== rw || this.canvas.height !== rh) {
      this.canvas.width = rw;
      this.canvas.height = rh;
    }
  }

  ready(_mold: MoldSpec, _flavour: FlavorKey): Promise<void> {
    return Promise.resolve();
  }

  cast(spec: MoldSpec): Promise<BakedMold> {
    return Promise.resolve({ ...DEFAULT_BAKED_MOLD, mold: spec });
  }

  draw(params: {
    bodies: JellyBody[];
    wall: WallWipe;
    far: number;
    see: (p: Vec3) => [number, number, number];
    strands: Array<{ from: Vec3; to: Vec3; ra: number; rb: number; flavour: string }>;
    drops: Array<{ pos: Vec3; r: number }>;
  }): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const { bodies, wall, far, see, strands, drops } = params;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const w0 = wall.worlds[0];
    const w1 = wall.worlds[1];
    ctx.fillStyle = w1.css || '#fff4f5';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Draw radial wipe if active
    if (wall.moving) {
      const cx = this.viewW / 2 + wall.wipe.x * far;
      const cy = this.viewH / 2 - wall.wipe.y * far;
      const rad = Math.max(1, wall.wipe.r * far);
      ctx.save();
      ctx.fillStyle = w0.css;
      ctx.beginPath();
      ctx.rect(0, 0, this.viewW, this.viewH);
      ctx.arc(cx, cy, rad, 0, Math.PI * 2, true);
      ctx.fill();
      ctx.restore();
    }

    // Draw backdrop word
    const activeWorld = wall.worlds[1];
    const wordBox = wall.box(activeWorld);
    if (activeWorld.word?.pic && wordBox) {
      ctx.save();
      ctx.globalAlpha = 0.88;
      ctx.drawImage(activeWorld.word.pic, wordBox.x, wordBox.y, wordBox.w, wordBox.h);
      ctx.restore();
    }

    const core = bodies[0];
    const coreFlavour = (core?.flavour as FlavorKey) || 'strawberry';
    const coreColor = (this.palette[coreFlavour] ?? ORIGINAL_FLAVORS.strawberry).jelly;

    // Draw strands
    for (const s of strands) {
      const [x0, y0, sc0] = see(s.from);
      const [x1, y1, sc1] = see(s.to);
      const col = (this.palette[s.flavour as FlavorKey] ?? ORIGINAL_FLAVORS.strawberry).jelly;
      ctx.strokeStyle = col;
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2, ((s.ra + s.rb) * 0.5 * (sc0 + sc1)) * 0.5);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    // Draw orbiting droplets
    for (const d of drops) {
      const [dx, dy, sc] = see(d.pos);
      const rr = Math.max(1, d.r * sc);
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(dx, dy, rr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw bodies back-to-front
    const sorted = [...bodies].filter((b) => !b.hidden).sort((a, b) => a.at[2] - b.at[2]);
    for (const b of sorted) {
      const [sx, sy, sc] = see(b.at);
      const r = Math.max(2, b.scale * sc * 0.94);
      const spec = this.palette[b.flavour as FlavorKey] ?? ORIGINAL_FLAVORS.strawberry;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(1 + b.a[0] * 0.45, 1 + b.a[4] * 0.45);

      const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.32, r * 0.08, 0, 0, r * 1.05);
      grad.addColorStop(0, spec.milk);
      grad.addColorStop(0.55, spec.jelly);
      grad.addColorStop(1, spec.ink);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Glossy top-left highlight
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.32, -r * 0.36, r * 0.28, r * 0.14, -0.5, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      if (b.open > 0.05) {
        const er = Math.max(1.5, r * 0.115 * b.open);
        const eyeY = -r * 0.1 + b.look[1] * r * 0.06;
        const eyeSep = r * 0.24;
        const lx = b.look[0] * r * 0.06;
        ctx.fillStyle = '#18040c';
        ctx.strokeStyle = '#18040c';
        ctx.lineWidth = Math.max(1.5, er * 0.45);
        for (const side of [-1, 1]) {
          const ex = side * eyeSep + lx;
          if (b.happy > 0.3) {
            ctx.beginPath();
            ctx.arc(ex, eyeY + er * 0.3, er * 0.95, Math.PI * 1.15, Math.PI * 1.85);
            ctx.stroke();
          } else {
            const hScale = 1 - b.blink * 0.85;
            ctx.beginPath();
            ctx.ellipse(ex, eyeY, er, Math.max(1, er * hScale), 0, 0, Math.PI * 2);
            ctx.fill();
            if (b.blink < 0.5) {
              ctx.fillStyle = '#fff';
              ctx.beginPath();
              ctx.arc(ex - er * 0.3, eyeY - er * 0.3, er * 0.3, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#18040c';
            }
          }
        }
      }
      ctx.restore();
    }

    ctx.restore();
  }

  destroy(): void {
    // Nothing persistent to tear down
  }
}

export class JellyStage {
  canvas!: HTMLCanvasElement;
  on: StageOpenOptions = {};
  flat: FlatCanvasRenderer | null = null;
  quality = 1;
  bodies: JellyBody[] = [];
  gl: WebGL2RenderingContext | null = null;
  wall!: WallWipe;
  main: ProgramInfo | null = null;
  post: ProgramInfo | null = null;
  coming: (() => void) | null = null;
  wakes!: () => void;
  fills!: () => void;
  awake: Promise<void>;
  whole: Promise<void>;
  atlas = new VolumeAtlas();
  ubo: WebGLBuffer | null = null;
  fbo: WebGLFramebuffer | null = null;
  target: WebGLTexture | null = null;
  vao: WebGLVertexArrayObject | null = null;
  vbo: WebGLBuffer | null = null;
  block = new Float32Array(832);
  bridges: Bridge[] = [];
  drops: DropParticle[] = [];
  ripples: Ripple[] = [];
  shock = 0;
  eye: Vec3 = [0, 0, CAMERA_Z];
  rt: Vec3 = [1, 0, 0];
  up: Vec3 = [0, 1, 0];
  fw: Vec3 = [0, 0, -1];
  w = 1;
  h = 1;
  undrawn = 99;
  frames = 0;
  spent = 0;
  late = 0;
  before = 0;
  vain = 0;
  cap = 0;
  ceiling = 1;
  raised = false;
  started = performance.now();
  acc = 0;
  time = 0;
  ptr = { x: 0.5, y: 0.45, seen: -9, lx: 0.5, ly: 0.5 };
  grab: GrabState | null = null;
  press: PressState = { at: [0, 0, 0], r: 0, depth: 0, n: [0, 0, 1] };
  spots = new Map<string, PlaceTarget>();
  tags = new Map<string, HTMLElement>();
  tweens = new Map<JellyBody, gsap.core.Timeline>();
  gaze: 'pointer' | 'prompt' | [number, number] | JellyBody = 'pointer';
  glance = { t: 0, x: 0, y: 0 };
  milk: Vec3 = hexToLinear(OPENING_MILK_HEX);
  leaving = new Map<JellyBody, Promise<void>>();
  act = 0;
  asked = new WeakMap<JellyBody, number>();
  kept = 1;
  sent = 1;
  off: Array<() => void> = [];
  lost = false;
  touched = -9;
  rolled = -9;
  calm = false;
  tempo = 1;
  locked = false;
  yard: YardBounds = { left: 0, top: 0, right: 1, bottom: 9000 };
  switching = false;
  matMode = 0;
  matParam = 0;

  private audio?: AudioEngineLike;
  private palette: Record<FlavorKey, FlavorSpec> = ORIGINAL_FLAVORS;
  private studio: ThemeStudioSpec = { ...DEFAULT_STUDIO_UNIFORMS };
  private currentFlavour: FlavorKey = 'strawberry';
  private currentWord = '';
  private currentWallWhere: () => RectLike | null = () => null;
  private rowItems: RoleItem[] = [];
  private rowPos = 0;
  private rowSides = 2;
  private disposed = false;

  constructor() {
    this.awake = new Promise((r) => {
      this.wakes = r;
    });
    this.whole = new Promise((r) => {
      this.fills = r;
    });
  }

  static async open(canvas: HTMLCanvasElement, options: StageOpenOptions = {}): Promise<JellyStage> {
    const stage = new JellyStage();
    return stage.open(canvas, options);
  }

  async open(canvas: HTMLCanvasElement, options: StageOpenOptions = {}): Promise<JellyStage> {
    this.canvas = canvas;
    this.on = options;
    this.audio = options.audio ?? soundEngine;
    this.calm = options.reducedMotion ?? (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.started = performance.now();

    if (options.theme) {
      const extTheme = options.theme as ThemeSpec & { matMode?: number; matParam?: number };
      this.palette = options.theme.flavors;
      this.studio = {
        ...DEFAULT_STUDIO_UNIFORMS,
        ...options.theme.studio,
        wallWord: options.theme.cssTokens?.['--wall-word'],
      };
      this.milk = hexToLinear(options.theme.openingMilk);
      this.matMode = extTheme.matMode ?? 0;
      this.matParam = extTheme.matParam ?? 0;
    }

    const forceLight = typeof location !== 'undefined' && new URLSearchParams(location.search).has('light');
    let gl: WebGL2RenderingContext | null = null;
    if (!forceLight) {
      try {
        gl = canvas.getContext('webgl2', {
          antialias: false,
          alpha: false,
          powerPreference: 'high-performance',
          failIfMajorPerformanceCaveat: true,
        });
      } catch {
        gl = null;
      }
    }

    const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
    const renderer = dbg && gl ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';

    if (gl && !SOFTWARE_RENDERER_RE.test(renderer)) {
      this.gl = gl;
      this.quality = INTEGRATED_GPU_RE.test(renderer) ? 0.85 : 1;
      this.build();
    } else {
      this.lighten(new FlatCanvasRenderer(canvas), options.theme?.openingMilk);
    }

    const core = new JellyBody(CORE_ID, DEFAULT_BAKED_MOLD);
    this.paint(core, 'strawberry');
    this.bodies.push(core);
    this.listen();
    this.resize();

    for (let i = 0; i < 5; i++) {
      this.drops.push({
        pos: [0, 0, 0],
        vel: [0, 0, 0],
        far: [1.32, 1.5, 1.24, 1.62, 1.4][i],
        turn: i * 2.4,
        tilt: [0.5, -0.8, 0.15, 0.9, -0.3][i],
        pace: [0.21, 0.15, -0.18, 0.12, 0.25][i],
        size: 0,
      });
    }

    gsap.ticker.add(this.frame);
    return this;
  }

  get easy(): number {
    return 1 + (this.tempo - 1) * 0.5;
  }

  get core(): JellyBody {
    return this.bodies[0];
  }

  get helpers(): number {
    return this.bodies.length - 1;
  }

  get idleFor(): number {
    return this.grab ? 0 : this.time - this.touched;
  }

  find(id: string): JellyBody | undefined {
    return this.bodies.find((b) => b.id === id);
  }

  private callAudio<K extends keyof AudioEngineLike>(method: K, altMethod: K | null, ...args: unknown[]): void {
    const fn = this.audio?.[method] ?? (altMethod ? this.audio?.[altMethod] : undefined);
    if (typeof fn === 'function') {
      (fn as (...a: unknown[]) => void).apply(this.audio, args);
    }
  }

  private emitPlates(): void {
    if (!this.on.onPlates) return;
    const plates: PlateInfo[] = this.bodies
      .filter((b) => b !== this.core && b.off && !this.leaving.has(b))
      .map((b) => ({ id: b.id, flavour: b.flavour as FlavorKey, mold: b.to.mold }));
    this.on.onPlates(plates);
  }

  setTheme(theme: ThemeSpec): void {
    const extTheme = theme as ThemeSpec & { matMode?: number; matParam?: number };
    this.matMode = extTheme.matMode ?? 0;
    this.matParam = extTheme.matParam ?? 0;
    this.palette = theme.flavors;
    this.studio = {
      ...DEFAULT_STUDIO_UNIFORMS,
      ...theme.studio,
      wallWord: theme.cssTokens?.['--wall-word'],
    };
    this.wall?.setPalette(this.palette, this.studio.wallWord);
    this.flat?.setPalette(this.palette);

    const dur = this.calm ? 0 : 0.35;
    for (const b of this.bodies) {
      this.paint(b, b.flavour as FlavorKey, dur);
    }
    this.theme(this.currentFlavour, this.currentWord, this.currentWallWhere);
  }

  private lighten(flat: FlatCanvasRenderer, openingHex = OPENING_MILK_HEX): void {
    if (typeof document !== 'undefined') document.documentElement.classList.add('light');
    this.flat = flat;
    this.flat.setPalette(this.palette);
    setFlatCastHook((spec) => flat.cast(spec));
    this.coming = null;
    if (this.wall) {
      this.wall.leave(this.w / this.h < 0.8);
    } else {
      this.wall = new WallWipe(null, openingHex);
      this.wall.setPalette(this.palette, this.studio.wallWord);
    }
    Promise.all([
      flat.ready(DEFAULT_BAKED_MOLD.mold, 'strawberry'),
      ...this.bodies.map((b) => flat.ready(b.to.mold, b.flavour as FlavorKey)),
    ]).then(() => {
      this.wakes();
      this.fills();
    });
  }

  async giveUp(reason: string): Promise<void> {
    if (this.flat || this.switching) return;
    this.switching = true;
    try {
      console.info(`Jellico: drawn the light way from now on (${reason}).`);
      const prevGl = this.gl;
      this.lost = false;
      this.quality = this.ceiling = 1;
      this.gl = null;
      this.lighten(new FlatCanvasRenderer(this.canvas));
      this.resize();
      prevGl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch (err) {
      this.lost = true;
      this.on.onBroken?.(err);
      this.on.broken?.(err);
    }
  }

  private build(): void {
    const gl = this.gl;
    if (!gl) return;
    const parallel = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
    const postProg = compileProgram(gl, QUAD_VERT, POST_AA_FRAG);
    const fastProg = parallel ? compileProgram(gl, QUAD_VERT, RAYMARCH_FAST_FRAG) : null;
    const fullProg = compileProgram(gl, QUAD_VERT, RAYMARCH_FULL_FRAG);
    const isDone = (p: WebGLProgram) => Boolean(gl.getProgramParameter(p, parallel!.COMPLETION_STATUS_KHR));

    const activate = (prog: WebGLProgram) => {
      this.main = linkProgramInfo(gl, prog);
      gl.uniformBlockBinding(prog, gl.getUniformBlockIndex(prog, 'Jelly'), 0);
      this.wakes();
    };

    this.main = null;
    this.post = linkProgramInfo(gl, postProg);
    this.coming = () => {
      if (!fastProg || isDone(fullProg)) {
        this.coming = null;
        activate(fullProg);
        if (fastProg) gl.deleteProgram(fastProg);
        this.frames = this.spent = 0;
        this.fills();
      } else if (performance.now() - this.started > 9000) {
        void this.giveUp('its picture took too long to build');
      } else if (!this.main && isDone(fastProg)) {
        activate(fastProg);
      }
    };

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.atlas.init(gl);

    this.ubo = gl.createBuffer();
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo);
    gl.bufferData(gl.UNIFORM_BUFFER, this.block.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.ubo);

    this.fbo = gl.createFramebuffer();
    this.target = gl.createTexture();
    this.wall = new WallWipe(gl);
    this.wall.setPalette(this.palette, this.studio.wallWord);
  }

  slotOf(baked: BakedMold): number {
    if (!baked.vol || this.flat) return -1;
    const pinned = new Set(this.bodies.flatMap((b) => [b.fromSlot, b.toSlot]));
    return this.atlas.slotOf(this.gl, baked, pinned);
  }

  resize = (): void => {
    if (this.disposed) return;
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(1, rect.width);
    this.h = Math.max(1, rect.height);

    if (this.flat) {
      this.flat.resize(this.w, this.h, Math.min(devicePixelRatio || 1, 1.5) * this.quality);
      this.wall.most = Math.max(900, Math.min(1500, Math.ceil(this.w / 300) * 300));
      return;
    }

    let scale = Math.min(devicePixelRatio || 1, 2) * this.quality;
    const maxPixels = 36e5;
    if (this.w * this.h * scale * scale > maxPixels) {
      scale = Math.sqrt(maxPixels / (this.w * this.h));
    }
    const rw = Math.max(2, Math.round(this.w * scale));
    const rh = Math.max(2, Math.round(this.h * scale));
    if (this.canvas.width !== rw || this.canvas.height !== rh) {
      this.canvas.width = rw;
      this.canvas.height = rh;
    }

    const wallScale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(maxPixels / (this.w * this.h)));
    this.wall.most = Math.min(2800, Math.max(900, Math.ceil((Math.min(this.w, 2600) * wallScale * 1.04) / 300) * 300));

    const gl = this.gl;
    if (!gl || !this.target || !this.fbo) return;
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, this.target);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, rw, rh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) {
      gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
    }
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
      gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.target, 0);
  };

  get unit(): number {
    return this.h / (2 * CAMERA_Z * FOV_HALF_TAN);
  }

  world(px: number, py: number, z = 0): Vec3 {
    const s = (CAMERA_Z - z) / CAMERA_Z / this.unit;
    return [(px - this.w / 2) * s, (this.h / 2 - py) * s, z];
  }

  place(id: string, target: PlaceTarget, opts?: PlaceOptions): void {
    if (target === null) {
      this.spots.delete(id);
      return;
    }
    if (typeof target === 'function') {
      this.spots.set(id, () => {
        const res = target();
        if (!res) return null;
        if ('wide' in res) return opts ? { ...res, ...opts } : res;
        return {
          x: res.x + res.w / 2,
          y: res.y + res.h / 2,
          wide: opts?.wide ?? Math.min(res.w, res.h),
          z: opts?.z,
          push: opts?.push,
        };
      });
      return;
    }
    if ('wide' in target) {
      this.spots.set(id, opts ? { ...target, ...opts } : target);
    } else {
      this.spots.set(id, {
        x: target.x + target.w / 2,
        y: target.y + target.h / 2,
        wide: opts?.wide ?? Math.min(target.w, target.h),
        z: opts?.z,
        push: opts?.push,
      });
    }
  }

  private resolveSpot(target: PlaceTarget): SpotPlacement | null {
    if (!target) return null;
    const val = typeof target === 'function' ? target() : target;
    if (!val) return null;
    if ('wide' in val) return val;
    return { x: val.x + val.w / 2, y: val.y + val.h / 2, wide: Math.min(val.w, val.h) };
  }

  settleSpots(): void {
    const core = this.core;
    for (const b of this.bodies) {
      const spot = this.resolveSpot(this.spots.get(b.id) ?? null);
      if (spot) {
        const s = (CAMERA_Z - (spot.z ?? 0)) / CAMERA_Z / this.unit;
        b.home = this.world(spot.x, spot.y, spot.z ?? 0);
        b.size = (spot.wide / 2) * s;
        b.along = (spot.push ?? 0) * s;
        if (b.fresh) {
          b.fresh = false;
          b.path = null;
          b.pos = [...b.home];
          b.vel = [0, 0, 0];
        }
      } else if (b.off) {
        b.home = [core.home[0] + b.off[0], core.home[1] + b.off[1], b.off[2]];
        b.size = core.size;
      }
    }
  }

  hide(id: string): void {
    const b = this.find(id);
    if (b) b.hidden = true;
  }

  show(id: string): void {
    const b = this.find(id);
    if (!b) return;
    b.hidden = false;
    if (b.part <= 0.001) b.part = 1;
  }

  tag(id: string, el: HTMLElement | null): void {
    if (el) this.tags.set(id, el);
    else this.tags.delete(id);
  }

  theme(flavour: FlavorKey, word = '', wallRectFn: () => RectLike | null = () => null): void {
    this.currentFlavour = flavour;
    this.currentWord = word;
    this.currentWallWhere = wallRectFn;

    const spec = this.palette[flavour] ?? ORIGINAL_FLAVORS[flavour] ?? ORIGINAL_FLAVORS.strawberry;
    const milkLin = hexToLinear(spec.milk);
    const farScale = (CAMERA_Z + WALL_Z) / CAMERA_Z;
    const [cx, cy] = this.core.at;
    const halfW = (this.w / 2 / this.unit) * farScale;
    const halfH = (this.h / 2 / this.unit) * farScale;

    gsap.to(this.milk, {
      0: milkLin[0],
      1: milkLin[1],
      2: milkLin[2],
      duration: this.calm ? 0 : 0.7 * this.tempo,
      ease: 'sine.inOut',
      overwrite: true,
    });

    this.wall.turn(
      flavour,
      word,
      wallRectFn,
      this.w / this.h < 0.8,
      [cx * farScale, cy * farScale],
      (Math.hypot(halfW + Math.abs(cx * farScale), halfH + Math.abs(cy * farScale)) + 0.4) * 1.1,
      this.calm,
      this.tempo,
    );
  }

  ready(word: string): void {
    this.wall.print(word, this.w / this.h < 0.8);
  }

  async prepare(mold: MoldSpec, flavour: FlavorKey): Promise<void> {
    await (this.flat ? this.flat.ready(mold, flavour) : getBakedMold(mold));
  }

  paint(target: string | JellyBody, flavour: FlavorKey, dur = 0): void {
    const body = typeof target === 'string' ? this.find(target) : target;
    if (!body) return;
    const spec = this.palette[flavour] ?? ORIGINAL_FLAVORS[flavour] ?? ORIGINAL_FLAVORS.strawberry;
    const boost = this.studio.scatterBoost ?? 1;
    const lit: Vec3 = [spec.lit[0] * boost, spec.lit[1] * boost, spec.lit[2] * boost];
    body.flavour = flavour;
    if (dur) {
      gsap.to(body.clear, { 0: spec.clear[0], 1: spec.clear[1], 2: spec.clear[2], duration: dur, ease: 'sine.inOut', overwrite: true });
      gsap.to(body.sca, { 0: lit[0], 1: lit[1], 2: lit[2], duration: dur, ease: 'sine.inOut', overwrite: true });
    } else {
      body.clear = [...spec.clear];
      body.sca = [...lit];
    }
  }

  async morph(id: string, mold: MoldSpec | string | null, glyph?: string, work?: WorkMode): Promise<void> {
    let spec: MoldSpec;
    if (glyph) {
      spec = { glyph, work: work ?? 'hop' };
    } else if (typeof mold === 'string') {
      spec = resolveMold(mold);
      if (work) spec = { ...spec, work };
    } else {
      spec = mold ?? DEFAULT_BAKED_MOLD.mold;
      if (work) spec = { ...spec, work };
    }
    await this.become(id, spec);
  }

  async become(id: string, spec: MoldSpec, flavour?: FlavorKey): Promise<void> {
    const body = this.find(id);
    if (!body) return;
    const seq = (this.asked.get(body) ?? 0) + 1;
    this.asked.set(body, seq);
    const baked = await getBakedMold(spec);
    if (!this.bodies.includes(body) || this.asked.get(body) !== seq) return;

    if (flavour) this.paint(body, flavour, this.calm ? 0 : 0.3 * this.tempo);
    body.work = spec.work ?? 'hop';
    if (body !== this.core && body.off) this.on.onTeach?.(2);
    if (body.to === baked) {
      this.emitPlates();
      return;
    }

    this.tweens.get(body)?.kill();
    if (body.morph > 0.5) {
      body.from = body.to;
      body.fromSlot = body.toSlot;
    }
    body.to = baked;
    body.toSlot = this.slotOf(baked);
    body.morph = 0;

    if (this.calm) {
      body.morph = 1;
      body.round = 0;
      body.twirl = 0;
      this.emitPlates();
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        body.from = baked;
        body.fromSlot = body.toSlot;
        body.morph = 1;
        body.twirl = 0;
      },
    });
    this.tweens.set(body, tl);
    tl.to(body, { round: 0.92, duration: 0.22, ease: 'power2.in' })
      .call(
        () => {
          body.squash(body.scale > 0.7 ? 2.4 : 1.8);
          this.callAudio('morph', 'playMorph', body.scale);
        },
        [],
        0.1,
      )
      .fromTo(body, { twirl: 0 }, { twirl: Math.PI * 2, duration: 0.8, ease: 'power2.inOut' }, 0)
      .to(body, { morph: 1, duration: 0.2, ease: 'none' }, 0.18)
      .to(body, { round: 0, duration: 0.95, ease: 'elastic.out(1.05,0.42)' }, 0.32)
      .call(
        () => {
          body.squash(-2.2);
          body.shiver(1);
        },
        [],
        0.34,
      )
      .timeScale(1 / this.tempo);
    this.emitPlates();
    await tl.then();
  }

  spawn(id: string, posOrOpts: Vec3 | SpawnOptions = [...this.core.at], part = 1): JellyBody {
    const opts: SpawnOptions = Array.isArray(posOrOpts) ? { pos: posOrOpts, part } : posOrOpts;
    const core = this.core;
    const body = new JellyBody(id, core.to);
    body.fromSlot = body.toSlot = this.slotOf(core.to);
    body.work = core.work;
    body.flavour = opts.flavour ?? core.flavour;
    body.pos = opts.pos ? [...opts.pos] : [...core.at];
    body.home = [...body.pos];
    body.size = core.size;
    body.part = opts.part ?? 1;
    if (opts.off) body.off = [...opts.off];
    this.paint(body, body.flavour as FlavorKey);
    body.look = [...core.look];
    this.bodies.push(body);
    this.settleSpots();
    body.settle();
    if (opts.mold) {
      void this.become(id, typeof opts.mold === 'string' ? resolveMold(opts.mold) : opts.mold, opts.flavour);
    }
    return body;
  }

  drop(id: string): Promise<void> {
    return this.absorb(id);
  }

  together(): Promise<void> {
    return this.gather();
  }

  private aimCamera(): void {
    const k = this.calm ? 0 : 1;
    const yaw = (this.ptr.lx - 0.5) * 0.11 * k;
    const pitch = (this.ptr.ly - 0.5) * 0.06 * k;
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    this.fw = [-sy * cp, -sp, -cy * cp];
    this.rt = [cy, 0, -sy];
    this.up = vCross(this.rt, this.fw);
    this.eye = [-this.fw[0] * CAMERA_Z, -this.fw[1] * CAMERA_Z, -this.fw[2] * CAMERA_Z];
  }

  ray(px: number, py: number): Vec3 {
    const nx = (px / this.w) * 2 - 1;
    const ny = 1 - (py / this.h) * 2;
    const ax = FOV_HALF_TAN * (this.w / this.h);
    return vNorm([
      this.fw[0] + this.rt[0] * nx * ax + this.up[0] * ny * FOV_HALF_TAN,
      this.fw[1] + this.rt[1] * nx * ax + this.up[1] * ny * FOV_HALF_TAN,
      this.fw[2] + this.rt[2] * nx * ax + this.up[2] * ny * FOV_HALF_TAN,
    ]);
  }

  project(worldPos: Vec3): [number, number] {
    const d = vSub(worldPos, this.eye);
    const z = Math.max(vDot(d, this.fw), 0.1);
    const ax = FOV_HALF_TAN * (this.w / this.h);
    return [(vDot(d, this.rt) / z / ax + 1) * 0.5 * this.w, (1 - vDot(d, this.up) / z / FOV_HALF_TAN) * 0.5 * this.h];
  }

  pick(px: number, py: number): { body: JellyBody; at: Vec3; normal: Vec3 } | null {
    const rd = this.ray(px, py);
    const ro = this.eye;
    let hit: { body: JellyBody; t: number } | null = null;
    for (const b of this.bodies) {
      if (b.hidden) continue;
      const q = vSub(ro, b.at);
      const halfB = vDot(q, rd);
      const disc = halfB * halfB - vDot(q, q) + b.reach * b.reach;
      if (disc < 0) continue;
      let t = Math.max(0, -halfB - Math.sqrt(disc));
      const tMax = -halfB + Math.sqrt(disc);
      for (let s = 0; s < 60 && t < tMax; s++) {
        const d = b.distance(vAdd(ro, rd, t));
        if (d < 0.004) {
          if (!hit || t < hit.t) hit = { body: b, t };
          break;
        }
        t += d * 0.9;
      }
    }
    if (!hit) return null;
    const at = vAdd(ro, rd, hit.t);
    const eps = 0.03;
    const b = hit.body;
    const dAt = (off: Vec3) => b.distance(vAdd(at, off));
    return {
      body: b,
      at,
      normal: vNorm([
        dAt([eps, 0, 0]) - dAt([-eps, 0, 0]),
        dAt([0, eps, 0]) - dAt([0, -eps, 0]),
        dAt([0, 0, eps]) - dAt([0, 0, -eps]),
      ]),
    };
  }

  private listen(): void {
    const el = this.canvas;
    const add = <K extends keyof WindowEventMap>(
      target: EventTarget,
      type: K | string,
      fn: EventListenerOrEventListenerObject,
      opts?: boolean | AddEventListenerOptions,
    ) => {
      target.addEventListener(type, fn, opts);
      this.off.push(() => target.removeEventListener(type, fn, opts));
    };

    const ro = new ResizeObserver(() => this.resize());
    ro.observe(el);
    this.off.push(() => ro.disconnect());

    add(window, 'pointermove', this.onPointerMove as EventListener, { passive: true });
    add(el, 'pointerdown', this.onPointerDown as EventListener);
    add(window, 'pointerup', this.onPointerUp as EventListener);
    add(window, 'pointercancel', this.onPointerUp as EventListener);
    add(el, 'webglcontextlost', ((e: Event) => {
      if (this.flat) return;
      e.preventDefault();
      this.lost = true;
      setTimeout(() => {
        if (this.lost) void this.giveUp('the card went away');
      }, 3000);
    }) as EventListener);
    add(el, 'webglcontextrestored', (() => {
      if (this.flat) return;
      this.build();
      this.resize();
      this.lost = false;
      for (const b of this.bodies) {
        b.fromSlot = this.slotOf(b.from);
        b.toSlot = this.slotOf(b.to);
      }
      dispatchEvent(new Event('jellico:again'));
    }) as EventListener);
  }

  private localCoords(e: PointerEvent): [number, number] {
    const rect = this.canvas.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  }

  private onPlane(px: number, py: number, planeOrigin: Vec3): Vec3 {
    const rd = this.ray(px, py);
    const t = vDot(vSub(planeOrigin, this.eye), this.fw) / vDot(rd, this.fw);
    return vAdd(this.eye, rd, t);
  }

  private onPointerMove = (e: PointerEvent): void => {
    const [px, py] = this.localCoords(e);
    const dx = px - this.ptr.x * this.w;
    const dy = py - this.ptr.y * this.h;
    this.ptr.x = px / this.w;
    this.ptr.y = py / this.h;
    this.ptr.seen = this.time;

    if (this.grab && e.pointerId === this.grab.id) {
      const g = this.grab;
      const to = this.onPlane(px, py, g.start);
      g.fling = [(g.fling[0] + (to[0] - g.to[0]) * 60) / 2, (g.fling[1] + (to[1] - g.to[1]) * 60) / 2, 0];
      g.to = to;
      g.moved = Math.max(g.moved, Math.hypot(px - g.x, py - g.y));
      return;
    }

    const onCanvas = e.target === this.canvas;
    const targetEl = e.target as HTMLElement | null;
    if (!(onCanvas || targetEl?.closest?.('[data-clear]')) || e.pointerType === 'touch' || this.locked) return;

    const hit = this.pick(px, py);
    const speed = Math.hypot(dx, dy);
    if (onCanvas) this.canvas.style.cursor = hit ? 'grab' : '';
    if (hit && speed > 5) {
      const s = Math.min(speed, 40) / speed;
      hit.body.knock(hit.body.toRound(hit.at), [dx * s * 0.008, -dy * s * 0.008, -0.03], 0.6);
      hit.body.vel[0] += dx * s * 0.004;
      hit.body.vel[1] -= dy * s * 0.004;
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 || this.grab || this.locked) return;
    const [px, py] = this.localCoords(e);
    this.ptr.x = px / this.w;
    this.ptr.y = py / this.h;
    this.ptr.seen = this.time;
    const hit = this.pick(px, py);
    this.callAudio('wake', null);
    if (!hit || hit.body.path || this.leaving.has(hit.body)) return;

    this.touched = this.time;
    e.preventDefault();
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic events in tests may lack active pointer
    }
    this.canvas.style.cursor = 'grabbing';
    const b = hit.body;
    this.grab = {
      body: b,
      anchor: b.toCast(b.toRound(hit.at)),
      normal: hit.normal,
      start: hit.at,
      tip: [...hit.at],
      tipV: [0, 0, 0],
      to: [...hit.at],
      id: e.pointerId,
      moved: 0,
      t: this.time,
      x: px,
      y: py,
      carry: false,
      fling: [0, 0, 0],
    };
    b.knock(b.toRound(hit.at), [-hit.normal[0] * 0.8, -hit.normal[1] * 0.8, -hit.normal[2] * 0.8]);
    this.ripple(hit.at, 0.02 * b.scale);
    this.press = { at: hit.at, n: hit.normal, r: 0.2 * Math.max(b.scale, 0.5), depth: 0 };
    gsap.to(this.press, { depth: this.press.r * 0.85, duration: 0.16, ease: 'power2.out' });
    this.callAudio('poke', 'playPoke', b.scale);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') {
      this.ptr.x = 0.5;
      this.ptr.y = 0.45;
      this.ptr.seen = -9;
    }
    const g = this.grab;
    if (!g || e.pointerId !== g.id) return;
    this.grab = null;
    this.canvas.style.cursor = '';
    this.touched = this.time;
    const b = g.body;
    if (g.carry) {
      letGoBody(b, this.core, g.fling, (id) => {
        this.on.onReturned?.(id);
        this.on.returned?.(id);
        if (!this.on.onReturned && !this.on.returned) {
          void this.absorb(id);
        }
      });
    } else {
      b.pull = null;
      gsap.to(this.press, { depth: 0, duration: 0.2, ease: 'power2.out' });
      if (g.moved < 7) {
        if (e.type !== 'pointercancel' && this.time - g.t < 0.4) {
          this.on.onTap?.(b.id);
          this.on.tap?.(b.id);
          this.on.onPick?.(b.id);
        }
      } else {
        this.callAudio('boing', 'playBoing', Math.min(1, vLen(vSub(g.tip, g.start))), b.scale);
      }
      this.recoil(g);
    }
  };

  private recoil(g: GrabState): void {
    const br = this.bridges.find((b) => !b.b && b.a === g.body);
    if (!br) return;
    gsap.to(br, {
      ra: 0.02,
      rb: 0.02,
      duration: 0.24,
      ease: 'power2.in',
      onUpdate: () => {
        const worldAnchor = g.body.toWorld(g.anchor);
        for (let i = 0; i < 3; i++) br.tip[i] += (worldAnchor[i] - br.tip[i]) * 0.34;
      },
      onComplete: () => this.snap(br),
    });
  }

  private pulling(dt: number): void {
    const g = this.grab;
    if (!g) return;
    const b = g.body;
    if (g.carry) {
      g.to = this.onPlane(this.ptr.x * this.w, this.ptr.y * this.h, g.start);
      b.held = [...g.to];
      return;
    }

    const worldAnchor = b.toWorld(g.anchor);
    const pullDist = vLen(vSub(g.to, worldAnchor));
    const sc = b.scale;

    for (let i = 0; i < 3; i++) {
      g.tipV[i] += ((g.to[i] - g.tip[i]) * 900 - g.tipV[i] * 46) * dt;
      g.tip[i] += g.tipV[i] * dt;
    }

    const stretch = clamp((pullDist - 0.06) / 0.22);
    b.pull = { at: worldAnchor, to: g.to, grip: 0.62 * Math.max(0.15, stretch) };
    this.press.at = worldAnchor;
    if (stretch > 0.6) this.press.depth *= Math.exp(-dt * 16);

    const tipDist = vLen(vSub(g.tip, worldAnchor));
    let br = this.bridges.find((x) => !x.b && x.a === b);
    if (tipDist > 0.1 && !br && stretch > 0.2) {
      br = { a: b, b: null, inner: [0, 0, 0], tip: g.tip, ra: 0.05, rb: 0.05, k: 0.3 * sc };
      this.bridges.push(br);
    }
    if (br) {
      const aLen = Math.hypot(g.anchor[0], g.anchor[1], g.anchor[2]) || 1;
      const inset = Math.max(0.3, 1 - 0.34 / aLen);
      const frac = Math.min(1, tipDist / (1.3 * sc));
      br.inner = b.toWorld([g.anchor[0] * inset, g.anchor[1] * inset, g.anchor[2] * inset]);
      br.tip = [...g.tip];
      const ramp = Math.min(1, tipDist / (0.35 * sc));
      br.ra = sc * (0.36 - 0.12 * frac) * ramp;
      br.rb = sc * (0.24 - 0.1 * frac) * ramp;
      br.k = sc * (0.42 - 0.16 * frac);
      this.callAudio('stretch', null, frac);
    }

    const halfWorldW = this.w / 2 / this.unit;
    if (b === this.core) {
      if (pullDist > Math.min(1.35, halfWorldW * 0.6) && this.helpers < MAX_HELPERS && this.bodies.every((x) => x === b || x.off)) {
        this.pinchOff(g, br);
      } else if (pullDist > Math.min(2, halfWorldW * 0.85)) {
        this.grab = null;
        b.pull = null;
        this.recoil(g);
        this.canvas.style.cursor = '';
        gsap.to(this.press, { depth: 0, duration: 0.2 });
        this.callAudio('boing', 'playBoing', 1, sc);
      }
    } else if (b.off && pullDist > 0.6 * sc + 0.1) {
      g.carry = true;
      b.pull = null;
      b.vel = [0, 0, 0];
      if (br) this.snap(br);
      this.callAudio('pop', 'playPop', sc);
      this.press.depth = 0;
    }
  }

  pinchOff(g: GrabState, br?: Bridge): void {
    const core = this.core;
    const id = `h${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
    core.pull = null;
    if (br) this.snap(br);
    this.press.depth = 0;

    const piece = this.spawn(id, [...g.tip], 0.2);
    piece.off = vSub(g.tip, core.home);
    piece.held = [...g.to];
    this.strand(core, piece, 0.2, 0.17, 0.42);
    this.grab = { ...g, body: piece, carry: true, moved: 99 };

    const dir = vNorm(vSub(core.at, g.tip));
    core.knock([-dir[0] * 0.8, -dir[1] * 0.8, -dir[2] * 0.8], [dir[0] * 2.6, dir[1] * 1.4, dir[2] * 2.6]);
    core.vel[0] += dir[0] * 2.2;
    core.vel[1] += dir[1] * 2.2;
    piece.shiver(3);
    this.callAudio('pop', 'playPop', 0.5);
    this.share();

    this.on.onPinch?.(id);
    this.on.pinch?.(id);
    this.on.onPick?.(id);
    this.on.onTeach?.(1);
    this.emitPlates();
  }

  ripple(at: Vec3, amp: number): void {
    this.ripples.push({ at: [...at], t: 0, amp });
    if (this.ripples.length > 4) this.ripples.shift();
  }

  snap(br: Bridge): void {
    gsap.killTweensOf(br);
    const idx = this.bridges.indexOf(br);
    if (idx >= 0) this.bridges.splice(idx, 1);
  }

  strand(a: JellyBody, b: JellyBody | null, ra: number, rb: number, dur: number): void {
    createStrand(this.bridges, this.drops.length, a, b, ra, rb, dur, (br) => {
      this.snap(br);
      this.callAudio('snap', 'playSnap');
    });
  }

  bit(count: number): number {
    return count <= 2 ? 0.54 : count === 3 ? 0.5 : count === 4 ? 0.46 : 0.42;
  }

  share(dur = 0.7): void {
    const pieces = this.bodies.filter((b) => b.off && !this.leaving.has(b));
    const pieceScale = this.bit(pieces.length);
    gsap.to(this.core, {
      part: Math.cbrt(Math.max(1 - 0.8 * pieces.length * pieceScale ** 3, 0.3)),
      duration: dur,
      ease: 'back.out(1.8)',
      overwrite: 'auto',
    });
    for (const p of pieces) {
      gsap.to(p, { part: pieceScale, duration: dur, ease: 'back.out(1.8)', overwrite: 'auto' });
    }
  }

  gulp(fromBody: JellyBody): void {
    const core = this.core;
    const dir = vNorm(vSub(fromBody.at, core.at));
    const vel = fromBody.vel;
    const weight = Math.min(1, fromBody.scale / Math.max(core.scale, 0.1));
    core.knock(
      [dir[0] * 0.8, dir[1] * 0.8, dir[2] * 0.8],
      [clamp(vel[0] * 0.4, -2.4, 2.4), clamp(vel[1] * 0.4, -2.4, 2.4), -0.6],
      0.4 + 0.6 * weight,
    );
    core.vel[0] += clamp(vel[0] * 0.1, -0.8, 0.8);
    core.vel[1] += clamp(vel[1] * 0.1, -0.8, 0.8);
    this.ripple(vAdd(core.at, dir, core.scale), 0.035 * core.scale);
    this.callAudio('gulp', 'playGulp', fromBody.scale);
    this.shock = Math.max(this.shock, 0.5);
    gsap.fromTo(core, { glow: 0.28 }, { glow: 0, duration: 0.55, ease: 'power2.in', overwrite: 'auto' });
  }

  async whirl(
    roles: Array<[RoleItem, RoleItem]>,
    onStepOrOpts?: ((stepIdx: number) => void) | { out?: number; round?: number; back?: number; onStep?: (stepIdx: number) => void },
  ): Promise<void> {
    const opts = typeof onStepOrOpts === 'function' ? { onStep: onStepOrOpts } : (onStepOrOpts ?? {});
    const outDur = opts.out ?? 0.6;
    const roundDur = opts.round ?? 0.86;
    const backDur = opts.back ?? 0.62;
    const onStep = opts.onStep;

    const core = this.core;
    const count = roles.length;
    const act = this.act;
    const halfW = this.w / 2 / this.unit;
    const halfH = this.h / 2 / this.unit;
    const toPart = (r: number) => r / core.size;

    const normMold = (m: MoldSpec | string) => (typeof m === 'string' ? resolveMold(m) : m);
    await Promise.all(roles.flat().map((r) => getBakedMold(normMold(r.mold))));
    if (act !== this.act) return;

    const cloneR = Math.min(0.5, halfW * 0.27);
    const orbitX = Math.min(halfW - cloneR * 1.25, 2.85);
    const orbitY = Math.min(halfH * 0.88 - cloneR * 1.28, 1.6);
    const coreMinR = Math.min(0.6, halfW * 0.36);

    const totalT = outDur + roundDur + backDur + count * 0.04;
    const samples = Math.ceil(totalT * 120) + 2;
    const angleCurve = new Float32Array(samples);
    for (let i = 1; i < samples; i++) {
      const t = i / 120;
      const backFrac = clamp((t - outDur - roundDur) / backDur);
      angleCurve[i] = angleCurve[i - 1] + (1 + 1.5 * clamp(t / outDur) ** 2 + 6.2 * backFrac ** 1.7) / 120;
    }
    const sampleAngle = (t: number) => {
      const f = clamp(t * 120, 0, samples - 1.001);
      const idx = Math.floor(f);
      return angleCurve[idx] + (angleCurve[idx + 1] - angleCurve[idx]) * (f - idx);
    };

    this.shock = 0.6;
    this.callAudio('pop', 'playPop', 0.8);
    gsap.to(core, { part: toPart(coreMinR), duration: 0.5, ease: 'back.out(2.4)', overwrite: 'auto' });
    core.squash(-2.6);
    core.shiver(2);

    for (const d of this.drops) {
      d.pos = [...core.pos];
      d.vel = [(Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, 1];
      gsap.to(d, { size: 1, duration: 0.5, ease: 'back.out(2)' });
    }

    let returnedCount = 0;
    const clones = roles.map(([first]) => this.spawn(first.id, [...core.at], toPart(cloneR * 0.3)));
    this.gaze = clones[0];

    await Promise.all(
      clones.map(async (clone, idx) => {
        const [rA, rB] = roles[idx];
        const baseAng = Math.PI / 2 + ((idx + 0.5) / count) * Math.PI * 2;
        const delayOut = idx * 0.022;
        const backStart = outDur + roundDur + idx * 0.04;

        this.strand(core, clone, coreMinR * 0.42, cloneR * 0.4, 0.34);
        gsap.to(clone, { part: toPart(cloneR), duration: 0.5, delay: delayOut, ease: 'back.out(1.6)' });
        gsap.delayedCall(0.06 + delayOut, () => {
          onStep?.(idx);
          void this.become(rA.id, normMold(rA.mold), rA.flavour);
        });
        gsap.delayedCall(outDur + roundDur * 0.3 + idx * 0.05, () => {
          void this.become(rA.id, normMold(rB.mold), rB.flavour);
        });
        gsap.to(clone, { goo: 0.3 * Math.min(1, coreMinR * 1.6), duration: 0.3, delay: backStart + backDur * 0.4 });
        gsap.to(clone, { part: toPart(cloneR * 0.42), duration: backDur * 0.5, delay: backStart + backDur * 0.5, ease: 'power1.in' });
        gsap.delayedCall(backStart + backDur * 0.45, () => this.paint(clone, core.flavour as FlavorKey, backDur * 0.4));

        await clone.fly(backStart + backDur, (t) => {
          const rFrac = easeBackOut(clamp((t - delayOut) / outDur)) * (1 - easeBackIn(clamp((t - backStart) / backDur)));
          const ang = baseAng - sampleAngle(t);
          const s = Math.sin(ang);
          return [
            core.pos[0] + Math.cos(ang) * orbitX * rFrac,
            core.pos[1] + (s * orbitY + 0.1) * rFrac,
            core.pos[2] - s * 0.8 * rFrac + 0.12,
          ];
        });

        if (this.bodies.includes(clone)) {
          returnedCount++;
          this.gulp(clone);
          this.remove(clone, false);
          gsap.to(core, {
            part: toPart(coreMinR) + (1 - toPart(coreMinR)) * (returnedCount / count),
            duration: 0.4,
            ease: 'back.out(3)',
            overwrite: 'auto',
          });
        }
      }),
    );

    this.gaze = 'pointer';
  }

  async toss(x: number, y: number, size: number, dur: number): Promise<void> {
    const core = this.core;
    const droplet = this.spawn('drop', [...core.at], 0.05);
    const dest = this.world(x, y, 0.4);
    const start: Vec3 = [...core.at];
    droplet.open = 0;
    droplet.size = 1;
    droplet.morph = 1;
    droplet.from = droplet.to = DEFAULT_BAKED_MOLD;
    droplet.fromSlot = droplet.toSlot = -1;
    this.strand(core, droplet, core.scale * 0.3, 0.12, dur * 0.6);
    gsap.to(droplet, { part: size / 2 / this.unit, duration: dur * 0.8, ease: 'power2.out' });
    const ease = gsap.parseEase('power2.inOut');
    await droplet.fly(dur, (t) => {
      const k = ease(t / dur);
      const arc = Math.sin(Math.PI * k);
      return [
        start[0] + (dest[0] - start[0]) * k + 0.55 * arc,
        start[1] + (dest[1] - start[1]) * k,
        start[2] + (dest[2] - start[2]) * k + 0.5 * arc,
      ];
    });
    this.remove(droplet, false);
  }

  land(): void {
    const core = this.core;
    const start: Vec3 = [...core.pos];
    if (this.calm) return;
    const freq = 8.7795;
    core.squash(-1.6);
    this.callAudio('boing', 'playBoing', 0.6, core.scale);
    gsap.delayedCall(0.44, () => core.squash(1.7));
    void core.fly(0.95, (t) => {
      const k = easeBackInOut(clamp(t / 0.6));
      const dy = start[1] - core.home[1];
      return [
        start[0] + (core.home[0] - start[0]) * k,
        core.home[1] + Math.exp(-1.98 * t) * (dy * Math.cos(freq * t) + ((3.1 + 1.98 * dy) / freq) * Math.sin(freq * t)),
        start[2] + (core.home[2] - start[2]) * k,
      ];
    });
  }

  async split(mates: RoleItem[], keepPart: number): Promise<void> {
    const core = this.core;
    const act = this.act;
    const easy = this.easy;
    const filtered = mates.filter((m) => !this.find(m.id)).slice(0, MAX_HELPERS - this.helpers);
    this.kept = keepPart;
    this.sent = filtered.length;
    const normMold = (m: MoldSpec | string) => (typeof m === 'string' ? resolveMold(m) : m);

    await Promise.all(filtered.map((m) => getBakedMold(normMold(m.mold))));
    if (act !== this.act) return;

    if (this.calm) {
      for (const m of filtered) {
        const b = this.spawn(m.id, [...core.at], 1);
        b.pos = [...b.home];
        void this.become(m.id, normMold(m.mold), m.flavour);
      }
      gsap.set(core, { part: keepPart });
      return;
    }

    this.callAudio('rumble', 'playRumble', 0.3);
    core.squash(2.4);
    gsap.to(core, { part: 1.06, duration: 0.24 * easy, ease: 'power1.in', overwrite: 'auto' });
    for (let i = 0; i < 3; i++) {
      core.shiver(1.6 + i * 0.6);
      await sleepMs(80 * easy);
    }
    if (act !== this.act) return;

    gsap.to(core, { part: keepPart, duration: 0.7 * easy, ease: 'back.out(2)', overwrite: 'auto' });
    await Promise.all(
      filtered.map(async (m, idx) => {
        await sleepMs(idx * 85 * easy);
        if (act !== this.act) return;
        const helper = this.spawn(m.id, [...core.at], 0.3);
        const flyDur = 0.95 * easy;
        this.strand(core, helper, core.scale * 0.3, helper.size * 0.5, 0.42 * easy);
        this.callAudio('pop', 'playPop', helper.size);
        const delta = vSub(helper.home, core.pos);
        const dLen = vLen(delta) || 1;
        core.knock([delta[0] / dLen, delta[1] / dLen, 0.3], [-(delta[0] / dLen) * 0.9, -(delta[1] / dLen) * 0.9, -0.6]);
        gsap.to(helper, { part: 1, duration: 0.6 * easy, ease: 'back.out(1.5)' });
        gsap.delayedCall(0.2 * easy, () => void this.become(m.id, normMold(m.mold), m.flavour));
        await helper.fly(flyDur, (t) => {
          const frac = t / flyDur;
          const k = easeBackOut(frac);
          const p = vRotZ(vSub(helper.home, core.pos), 1.15 * (1 - frac) ** 2, k);
          p[2] = (helper.home[2] - core.pos[2]) * k + 0.5 * Math.sin(Math.PI * frac);
          return vAdd(core.pos, p);
        });
      }),
    );
  }

  async splitTeam(mates: RoleItem[], keepPart = 0.74): Promise<void> {
    await this.split(mates, keepPart);
    for (const m of mates) this.work(m.id, true);
  }

  async meltTeam(): Promise<void> {
    this.halt();
    await this.gather();
    this.cheer();
  }

  private rowId(offset: number): string {
    return offset ? `row${offset}` : CORE_ID;
  }

  async row(items: RoleItem[], opts: { sides?: number } = {}): Promise<void> {
    this.rowItems = items;
    if (!items.length) {
      await this.gather();
      return;
    }
    this.rowSides = opts.sides ?? (this.w < 700 ? 1 : 2);
    const len = items.length;
    const center = ((Math.round(this.rowPos) % len) + len) % len;
    const sideOffsets = [1, -1, 2, -2].filter((o) => Math.abs(o) <= this.rowSides);
    const mates = sideOffsets.map((o) => {
      const idx = (((center + o) % len) + len) % len;
      const item = items[idx];
      return { id: this.rowId(o), mold: item.mold, flavour: item.flavour };
    });
    await this.split(mates, 1);
  }

  goTo(idx: number): void {
    if (!this.rowItems.length) return;
    const len = this.rowItems.length;
    const delta = gsap.utils.wrap(-len / 2, len / 2, idx - Math.round(this.rowPos));
    const target = Math.round(this.rowPos) + delta;
    const dir = target > this.rowPos ? 1 : -1;
    while (Math.round(this.rowPos) !== target) {
      const nextMid = Math.round(this.rowPos) + dir;
      this.rowPos = nextMid;
      const item = this.rowItems[(((nextMid + dir * this.rowSides) % len) + len) % len];
      this.shift(dir, this.rowSides, item);
    }
  }

  nudge(dx: number): void {
    if (!this.rowItems.length) return;
    const len = this.rowItems.length;
    const prevMid = Math.round(this.rowPos);
    this.rowPos += dx;
    const nextMid = Math.round(this.rowPos);
    if (nextMid !== prevMid) {
      const dir = nextMid > prevMid ? 1 : -1;
      const item = this.rowItems[(((nextMid + dir * this.rowSides) % len) + len) % len];
      this.shift(dir, this.rowSides, item);
    }
  }

  shift(dir: number, sides: number, item: { mold: MoldSpec | string; flavour: FlavorKey }): boolean {
    const list = Array.from({ length: 2 * sides + 1 }, (_, i) => this.find(this.rowId(i - sides)));
    if (!list[sides + dir]) return false;
    const recycled = list[dir > 0 ? 0 : 2 * sides];
    list.forEach((b, i) => {
      if (b) b.id = this.rowId(b === recycled ? dir * sides : i - sides - dir);
    });
    const core = this.find(CORE_ID);
    if (core) {
      const idx = this.bodies.indexOf(core);
      if (idx > 0) {
        this.bodies.splice(idx, 1);
        this.bodies.unshift(core);
      }
    }
    if (!recycled || recycled === core || this.leaving.has(recycled)) return true;

    const seq = (this.asked.get(recycled) ?? 0) + 1;
    this.asked.set(recycled, seq);
    recycled.fresh = true;
    const moldSpec = typeof item.mold === 'string' ? resolveMold(item.mold) : item.mold;
    void getBakedMold(moldSpec).then((baked) => {
      if (this.asked.get(recycled) === seq) {
        this.tweens.get(recycled)?.kill();
        recycled.from = recycled.to = baked;
        recycled.fromSlot = recycled.toSlot = this.slotOf(baked);
        recycled.morph = 1;
        recycled.round = recycled.twirl = 0;
        recycled.work = moldSpec.work ?? 'hop';
      }
    });
    this.paint(recycled, item.flavour);
    return true;
  }

  absorb(target: string | JellyBody): Promise<void> {
    const body = typeof target === 'string' ? this.find(target) : target;
    if (!body || body === this.core) return Promise.resolve();
    const existing = this.leaving.get(body);
    if (existing) return existing;
    const p = this.comeHome(body);
    if (this.bodies.includes(body)) this.leaving.set(body, p);
    return p;
  }

  private async comeHome(body: JellyBody): Promise<void> {
    const core = this.core;
    body.busy = 0;
    body.held = null;
    body.pull = null;
    if (!this.calm) {
      const delta = vSub(body.pos, core.pos);
      const dur = (0.5 + Math.min(0.35, vLen(delta) * 0.09)) * this.easy;
      const startPart = body.part;
      gsap.to(body, { goo: 0.34 * Math.min(1, core.scale), duration: dur * 0.5, delay: dur * 0.4 });
      gsap.to(body, { part: startPart * 0.5, duration: dur * 0.4, delay: dur * 0.6, ease: 'power1.in', overwrite: 'auto' });
      await body.fly(dur, (t) => {
        const frac = t / dur;
        const p = vRotZ(delta, -1.5 * frac * frac, 1 - easeBackIn(frac));
        p[1] *= 1 - 0.55 * Math.sin(Math.PI * frac);
        return vAdd(core.pos, p);
      });
      if (!this.bodies.includes(body)) return;
      this.gulp(body);
    }
    this.remove(body);
  }

  remove(body: JellyBody, reshare = true): void {
    gsap.killTweensOf(body);
    this.tweens.get(body)?.kill();
    this.tweens.delete(body);
    this.leaving.delete(body);
    this.asked.delete(body);
    for (const br of this.bridges.filter((x) => x.a === body || x.b === body)) this.snap(br);
    if (this.grab?.body === body) this.grab = null;
    if (this.gaze === body) this.gaze = 'pointer';
    const idx = this.bodies.indexOf(body);
    if (idx > 0) this.bodies.splice(idx, 1);
    this.emitPlates();
    if (!reshare) return;

    const remaining = this.bodies.slice(1).filter((b) => !this.leaving.has(b));
    if (remaining.some((b) => b.off) || !remaining.length) {
      this.share(0.5);
    } else {
      gsap.to(this.core, {
        part: this.kept + (1 - this.kept) * (1 - remaining.length / this.sent),
        duration: 0.4,
        ease: 'back.out(2.4)',
        overwrite: 'auto',
      });
    }
  }

  async gather(): Promise<void> {
    await Promise.all(
      this.bodies.slice(1).map(async (b, i) => {
        await sleepMs(this.calm ? 0 : i * 75 * this.easy);
        await this.absorb(b);
      }),
    );
    if (!this.helpers) {
      gsap.to(this.core, { part: 1, duration: this.calm ? 0 : 0.5, ease: 'back.out(2)', overwrite: 'auto' });
    }
    this.emitPlates();
  }

  halt(): void {
    this.act++;
    for (const b of this.bodies.slice(1)) {
      if (b.path) {
        const p = b.path;
        b.path = null;
        p.done?.();
      }
    }
  }

  blankPage(): void {
    const core = this.core;
    core.open = 0;
    core.part = 0.001;
    core.vel = [0, 0, 0];
    this.settleSpots();
    core.pos = [...core.home];
    for (const d of this.drops) {
      d.size = 0;
      d.pos = [...core.pos];
    }
  }

  rest(): void {
    const core = this.core;
    this.act++;
    this.asked = new WeakMap();
    gsap.killTweensOf([core, ...this.drops]);
    this.tweens.get(core)?.kill();
    for (const b of [...this.bodies.slice(1)]) this.remove(b, false);
    core.from = core.to = DEFAULT_BAKED_MOLD;
    core.fromSlot = core.toSlot = -1;
    core.morph = 1;
    core.round = core.twirl = 0;
    core.path = null;
    core.hidden = false;
    this.paint(core, 'strawberry');
    core.open = 1;
    core.part = 1;
    this.gaze = 'pointer';
    this.settleSpots();
    core.pos = [...core.home];
    core.vel = [0, 0, 0];
    for (const d of this.drops) {
      d.size = 1;
      d.pos = [...core.pos];
    }
    this.emitPlates();
  }

  work(id: string, on: boolean): void {
    const b = this.find(id);
    if (b) gsap.to(b, { busy: on ? 1 : 0, fizz: on ? 0.8 : 0, glow: on ? 0.16 : 0, duration: 0.5 });
  }

  cheer(id = CORE_ID): void {
    const b = this.find(id);
    if (!b) return;
    gsap.to(b, { happy: 1, duration: 0.15 });
    gsap.to(b, { happy: 0, duration: 0.25, delay: 1.9 });
    this.callAudio('done', 'playDone');
    if (!this.calm) {
      this.hopUp(id);
      gsap.fromTo(b, { twirl: 0 }, { twirl: Math.PI * 2, duration: 0.9 * this.easy, ease: 'power2.inOut', onComplete: () => { b.twirl = 0; } });
    }
  }

  tick(id = CORE_ID): void {
    const b = this.find(id) ?? this.core;
    applyTick(b);
    this.callAudio('type', 'playType');
  }

  lookAt(target: 'pointer' | 'prompt' | [number, number] | JellyBody | string | null): void {
    if (typeof target === 'string' && target !== 'pointer' && target !== 'prompt') {
      this.gaze = this.find(target) ?? 'pointer';
      return;
    }
    this.gaze = target ?? 'pointer';
  }

  setGaze(target: 'pointer' | 'prompt' | [number, number] | JellyBody | string | null): void {
    this.lookAt(target);
  }

  attend(on: boolean): void {
    this.gaze = on ? 'prompt' : 'pointer';
  }

  hopUp(id = CORE_ID): void {
    const b = this.find(id);
    if (b && applyHopUp(b)) {
      this.callAudio('boing', 'playBoing', 0.7, b.scale);
    }
  }

  drag(amount: number): void {
    this.rolled = this.time;
    for (const b of this.bodies) {
      if (!b.path && !b.held) b.vel[1] += amount;
    }
  }

  private frame = (_time: number, deltaMs: number): void => {
    if (this.lost || this.disposed) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const dt = Math.min(deltaMs / 1000, 0.05);
    this.time += dt;

    if (this.coming) {
      try {
        this.coming();
      } catch (err) {
        console.error(err);
        this.coming = null;
        this.lost = true;
        void this.giveUp('the card could not build him');
        return;
      }
    } else {
      this.pace(deltaMs);
    }

    this.on.onFrame?.();
    this.on.frame?.();
    this.settleSpots();

    const ptrRate = Math.min(1, dt * 3.2);
    this.ptr.lx += (this.ptr.x - this.ptr.lx) * ptrRate;
    this.ptr.ly += (this.ptr.y - this.ptr.ly) * ptrRate;
    this.shock *= Math.exp(-dt * 4.2);

    this.lookAbout(dt);
    jostleBodies(this.bodies, this.core, this.leaving, this.yard, (x, y, z) => this.world(x, y, z), this.unit, dt);

    this.acc = Math.min(this.acc + dt, 0.06);
    const floorY = this.world(0, this.yard.bottom, 0.3)[1] + 0.22;
    while (this.acc >= PHYSICS_DT) {
      this.pulling(PHYSICS_DT);
      for (const b of [...this.bodies]) b.step(PHYSICS_DT, 0.35, this.calm);
      stepDrops(this.drops, this.core, floorY, PHYSICS_DT, this.calm, this.time);
      this.acc -= PHYSICS_DT;
      for (const b of this.bodies) b.settle();
    }

    for (const b of this.bodies) {
      b.wave = this.calm ? 0 : this.time * 1.5;
      b.bubbles(dt);
    }
    this.ripples = stepRipples(this.ripples, dt);

    let maxAv = 0;
    for (const b of this.bodies) {
      for (let i = 0; i < 9; i++) maxAv = Math.max(maxAv, Math.abs(b.av[i]));
    }
    this.callAudio('wobble', null, Math.min(1, maxAv / 7));

    this.undrawn += deltaMs;
    const active =
      this.wall.moving ||
      Boolean(this.grab) ||
      maxAv > 0.04 ||
      this.time - this.rolled < 0.35 ||
      this.time - this.ptr.seen < 1.2;
    const minInterval = active
      ? 0
      : typeof document !== 'undefined' && !document.hasFocus()
        ? 50
        : 33;

    if (this.undrawn + 1 < minInterval) return;
    this.undrawn = 0;
    this.aimCamera();
    this.draw();

    for (const [id, el] of this.tags) {
      const b = this.find(id);
      if (!b || b.hidden || b.part < 0.02) {
        el.style.display = 'none';
        continue;
      }
      const [sx, sy] = this.project([b.at[0], b.at[1] + b.base * b.scale - 0.05, b.at[2]]);
      el.style.display = '';
      el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0)`;
    }
  };

  private pace(deltaMs: number): void {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      this.frames = this.spent = 0;
      return;
    }
    if (performance.now() - this.started < 2500) {
      this.frames = this.spent = 0;
      return;
    }
    this.frames++;
    this.spent += Math.min(deltaMs, 400);
    if (this.frames < 4 || this.spent < 500) return;

    const avg = this.spent / this.frames;
    const minQ = this.flat ? 0.6 : 0.72;
    this.frames = this.spent = 0;
    if (this.cap && avg < this.cap * 1.15) return;

    if (avg > 28 && this.quality > minQ) {
      this.vain = this.before && avg > this.before * 0.9 && avg < 45 ? this.vain + 1 : 0;
      this.before = avg;
      if (this.vain === 2) {
        this.cap = avg;
        this.vain = this.before = 0;
        this.quality = this.ceiling;
        this.resize();
        return;
      }
      if (this.raised) this.ceiling = this.quality * 0.9;
      this.quality = Math.max(minQ, this.quality * clamp(Math.sqrt(16 / avg), 0.55, 0.9));
      this.raised = false;
      this.late = 0;
      this.resize();
    } else if (avg > 55 && !this.flat) {
      if (++this.late >= 3) void this.giveUp(`${Math.round(1000 / avg)} frames a second`);
    } else {
      this.late = 0;
      if (avg < 17.6 && this.quality < this.ceiling) {
        this.quality = Math.min(this.ceiling, this.quality * 1.12);
        this.raised = true;
        this.resize();
      }
    }
  }

  private lookAbout(dt: number): void {
    const stale = this.time - this.ptr.seen > 3.5;
    const core = this.core;
    this.glance.t -= dt;
    if (this.glance.t < 0) {
      this.glance = { t: 1.2 + Math.random() * 2.6, x: (Math.random() - 0.5) * 1.3, y: (Math.random() - 0.4) * 0.7 };
    }
    for (const b of this.bodies) {
      const [sx, sy] = this.project(b.at);
      const gaze = this.gaze;
      if (b === core && gaze instanceof JellyBody) {
        const d = vNorm(vSub(gaze.at, b.at));
        b.lookTo = [d[0], d[1]];
      } else if (b === core && Array.isArray(gaze)) {
        b.lookTo = gaze;
      } else if (b === core && gaze === 'prompt') {
        b.lookTo = [0.1 * Math.sin(this.time), -0.95];
      } else if (b.busy > 0.5) {
        b.lookTo = [Math.sin(this.time * 2.1 + sx) * 0.55, -0.45];
      } else if (stale) {
        b.lookTo = b === core ? [this.glance.x, this.glance.y] : [this.glance.x * 0.6, this.glance.y];
      } else {
        const dx = this.ptr.x * this.w - sx;
        const dy = sy - this.ptr.y * this.h;
        const scale = this.h * 0.3;
        b.lookTo = [dx / Math.hypot(dx, scale), dy / Math.hypot(dy, scale)];
      }
    }
  }

  private pack(activeBodies: JellyBody[]): void {
    const buf = this.block;
    const eye = this.eye;
    let offset = 0;

    for (let bi = 0; bi < activeBodies.length; bi++) {
      const b = activeBodies[bi];
      const { mi, rot, q, at } = b;
      const sc = b.scale;
      const push4 = (x: number, y: number, z: number, w: number) => {
        buf[offset++] = x;
        buf[offset++] = y;
        buf[offset++] = z;
        buf[offset++] = w;
      };

      for (let r = 0; r < 3; r++) {
        const rx = mi[r * 3] / sc;
        const ry = mi[r * 3 + 1] / sc;
        const rz = mi[r * 3 + 2] / sc;
        push4(rx, ry, rz, -(rx * at[0] + ry * at[1] + rz * at[2]));
      }
      push4(rot[0], rot[3], rot[6], b.fromSlot);
      push4(rot[1], rot[4], rot[7], b.toSlot);
      push4(rot[2], rot[5], rot[8], b.morph);

      const mulMi = (v: Vec3): Vec3 => [
        mi[0] * v[0] + mi[1] * v[1] + mi[2] * v[2],
        mi[3] * v[0] + mi[4] * v[1] + mi[5] * v[2],
        mi[6] * v[0] + mi[7] * v[1] + mi[8] * v[2],
      ];

      const morphK = clamp(b.morph) * (1 - 0.6 * b.round);
      const wVals = [b.tight, b.round, 0, b.happy, b.blink, b.glow];
      const density = (b.from.dense + (b.to.dense - b.from.dense) * morphK) / Math.max(sc, 0.1) ** 0.85;
      for (let k = 0; k < 6; k++) {
        const qv = mulMi([q[k], q[6 + k], q[12 + k]]);
        push4(qv[0], qv[1], qv[2], wVals[k]);
      }

      push4(at[0], at[1], at[2], b.reach + b.goo * 1.2);
      push4(absorptionOf(b.clear[0]) * density, absorptionOf(b.clear[1]) * density, absorptionOf(b.clear[2]) * density, b.goo);
      push4(b.sca[0], b.sca[1], b.sca[2], 0);

      const bendLocal = (v: Vec3): Vec3 => {
        const d: Vec3 = [0, 0, 0];
        for (let r = 0; r < 3; r++) {
          const row = r * 6;
          d[r] =
            q[row] * v[0] * v[0] +
            q[row + 1] * v[1] * v[1] +
            q[row + 2] * v[2] * v[2] +
            q[row + 3] * v[0] * v[1] +
            q[row + 4] * v[1] * v[2] +
            q[row + 5] * v[2] * v[0];
        }
        const m = mulMi(d);
        return [v[0] + m[0], v[1] + m[1], v[2] + m[2]];
      };

      const eyeInfo = b.eyes();
      for (const idx of [0, 1] as const) {
        const e = bendLocal(eyeInfo.at[idx]);
        push4(e[0], e[1], e[2], eyeInfo.r);
      }

      const wallT = (-WALL_Z - eye[2]) / (at[2] - eye[2]);
      push4(eye[0] + (at[0] - eye[0]) * wallT + 0.22 * sc, eye[1] + (at[1] - eye[1]) * wallT - 0.42 * sc, Math.max(sc * wallT * 1.3, 0.01), 0.5 * Math.min(1, sc * 1.6));

      const bubOffset = (144 + bi * 8) * 4;
      for (let k = 0; k < 8; k++) {
        const bp = bendLocal(b.fromCast([b.bub[k * 4], b.bub[k * 4 + 1], b.bub[k * 4 + 2]]));
        buf.set([bp[0], bp[1], bp[2], b.bubbleSize(k)], bubOffset + k * 4);
      }
    }
  }

  private sketch(flat: FlatCanvasRenderer): void {
    const coreScale = this.core.scale;
    flat.draw({
      bodies: this.bodies,
      wall: this.wall,
      far: (this.unit * CAMERA_Z) / (CAMERA_Z + WALL_Z),
      see: (p) => [...this.project(p), (this.unit * CAMERA_Z) / (CAMERA_Z - p[2])],
      strands: this.bridges.map((br) => ({
        from: br.b ? br.a.at : br.inner,
        to: br.b ? br.b.at : br.tip,
        ra: br.ra,
        rb: br.rb,
        flavour: br.a.flavour,
      })),
      drops: this.drops
        .map((d, i) => ({ pos: d.pos, r: d.size * coreScale * ORBIT_DROP_RADII[i] }))
        .filter((d) => d.r > 0.004),
    });
  }

  draw(): void {
    if (this.flat) {
      this.sketch(this.flat);
      return;
    }
    const gl = this.gl;
    if (!gl) return;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const coreScale = this.core.scale;

    if (!this.main) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clearColor(this.milk[0] ** (1 / 2.2), this.milk[1] ** (1 / 2.2), this.milk[2] ** (1 / 2.2), 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }

    const { p: prog, u } = this.main;
    const activeBodies = this.bodies.filter((b) => !b.hidden).slice(0, 8);
    this.pack(activeBodies);
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, this.block);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_3D, this.atlas.texture);

    const bridgeBuf = new Float32Array(168);
    let bCount = 0;
    for (const br of this.bridges.slice(0, 14)) {
      const ia = Math.max(0, activeBodies.indexOf(br.a));
      const ib = Math.max(0, activeBodies.indexOf(br.b ?? br.a));
      bridgeBuf.set(
        [
          ...(br.b ? br.a.at : br.inner),
          br.ra,
          ...(br.b ? br.b.at : br.tip),
          br.rb,
          br.k,
          ia,
          ib,
          clamp((0.36 * br.a.scale) / Math.max(br.ra, 0.04), 1, 5),
        ],
        bCount++ * 12,
      );
    }
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      const rad = d.size * coreScale * ORBIT_DROP_RADII[i];
      if (rad > 0.004 && bCount < 14) {
        bridgeBuf.set([...d.pos, rad, ...d.pos, rad, 0.07 * coreScale, 0, 0, clamp((0.42 * coreScale) / rad, 1, 11)], bCount++ * 12);
      }
    }

    const press = this.press;
    const touchPos = vAdd(press.at, press.n, press.r - press.depth);
    const ripPos = new Float32Array(16);
    const ripAmp = new Float32Array(4);
    this.ripples.forEach((r, i) => {
      ripPos.set([...r.at, r.t], i * 4);
      ripAmp[i] = r.amp;
    });

    gl.useProgram(prog);
    gl.uniform1i(u.uN, activeBodies.length);
    gl.uniform1i(u.uVol, 0);
    gl.uniform3fv(u.uL, LIGHT_DIR);
    gl.uniform1f(u.uWave, this.core.wave);
    gl.uniform1i(u.uBN, bCount);
    gl.uniform4fv(u.uBr, bridgeBuf);
    gl.uniform4f(u.uTouch, touchPos[0], touchPos[1], touchPos[2], press.depth > 0.004 ? press.r : 0);
    gl.uniform1i(u.uRN, this.ripples.length);
    gl.uniform4fv(u.uRip, ripPos);
    gl.uniform1fv(u.uRipA, ripAmp);

    gl.uniform3fv(u.uLamp, this.studio.lampIntensity);
    gl.uniform3fv(u.uStrip, this.studio.stripIntensity);
    gl.uniform1f(u.uFloor, this.studio.ambientFloor);
    gl.uniform1f(u.uInkScale, this.studio.backdropTextAlpha);

    this.wall.show(u, (this.unit * CAMERA_Z) / (CAMERA_Z + WALL_Z), this.w, this.h);

    gl.uniform1f(u.uShock, this.calm ? 0 : this.shock);
    gl.uniform1f(u.uTime, this.calm ? 0 : this.time % 600);
    gl.uniform1i(u.uMatMode, this.matMode);
    gl.uniform1f(u.uMatParam, this.matParam);
    gl.uniform3fv(u.uEye, this.eye);
    gl.uniform3fv(u.uRt, this.rt);
    gl.uniform3fv(u.uUp, this.up);
    gl.uniform3fv(u.uFw, this.fw);
    gl.uniform4f(u.uLens, FOV_HALF_TAN * (this.w / this.h), FOV_HALF_TAN, 0, 0);
    gl.uniform1f(u.uPix, (2 * FOV_HALF_TAN) / ch);
    gl.uniform3fv(u.uMilk, this.milk);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, cw, ch);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (this.post) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(this.post.p);
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, this.target);
      gl.uniform1i(this.post.u.uT, 5);
      gl.uniform2f(this.post.u.uS, cw, ch);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  destroy(): void {
    this.dispose();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    gsap.ticker.remove(this.frame);
    this.off.forEach((fn) => fn());
    this.off = [];
    this.wall?.destroy();
    if (this.flat) {
      this.flat.destroy();
      setFlatCastHook(null);
    }
    for (const tl of this.tweens.values()) tl.kill();
    this.tweens.clear();
    gsap.killTweensOf([...this.bodies, ...this.bridges, ...this.drops, this.press, this.milk]);

    const gl = this.gl;
    if (gl) {
      this.atlas.dispose(gl);
      if (this.main) gl.deleteProgram(this.main.p);
      if (this.post) gl.deleteProgram(this.post.p);
      if (this.ubo) gl.deleteBuffer(this.ubo);
      if (this.vbo) gl.deleteBuffer(this.vbo);
      if (this.vao) gl.deleteVertexArray(this.vao);
      if (this.fbo) gl.deleteFramebuffer(this.fbo);
      if (this.target) gl.deleteTexture(this.target);
    }
    this.gl = null;
  }
}

export { ATLAS_DIMS };
