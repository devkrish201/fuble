export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export type WorkMode = 'scan' | 'scribble' | 'spin' | 'rock' | 'pump' | 'hop';

export type MoldPart =
  | { t: 'ball'; p?: Vec3; r: number; seams?: boolean; rot?: Vec3; k?: number; cut?: boolean }
  | { t: 'egg'; p?: Vec3; s: Vec3; rot?: Vec3; k?: number; cut?: boolean }
  | { t: 'box'; p?: Vec3; s: Vec3; e?: number; rot?: Vec3; k?: number; cut?: boolean }
  | { t: 'rod'; a: Vec3; b: Vec3; r: number; r2?: number; rot?: Vec3; k?: number; cut?: boolean }
  | { t: 'ring'; p?: Vec3; r: number; w: number; rot?: Vec3; k?: number; cut?: boolean }
  | { t: 'disc'; p?: Vec3; r: number; h: number; e?: number; rot?: Vec3; k?: number; cut?: boolean }
  | { t: 'poly'; p?: Vec3; pts: Vec2[]; h: number; e?: number; z?: number; rot?: Vec3; k?: number; cut?: boolean };

export interface MoldSpec {
  work?: WorkMode;
  face?: Vec3;
  parts?: MoldPart[];
  glyph?: string;
}

export interface BakedMold {
  mold: MoldSpec;
  vol: Float32Array | null;
  base: number;
  dense: number;
  eyes: [Vec3, Vec3];
  eyeR: number;
}

export type SdfFn = (x: number, y: number, z: number) => number;

export const VOL_BOUND = 1.3;
export const SLAB_THICK = 0.44;
export const SLAB_POWER = 3.2;
export const ATLAS_DIMS: [number, number, number] = [4, 4, 2]; // 32 slots -> 256x256x128 R16F

const W = (x: number, y: number, z = 0): Vec3 => [x, y, z];

const Ai = (r: number, ...pts: Vec2[]): MoldPart[] =>
  pts.slice(1).map((pt, i) => ({
    t: 'rod' as const,
    a: W(pts[i][0], pts[i][1]),
    b: W(pt[0], pt[1]),
    r,
    k: 0.04,
  }));

const ji = <T>(n: number, fn: (cx: number, sy: number, idx: number) => T): T[] =>
  Array.from({ length: n }, (_, i) => fn(Math.cos((i / n) * 2 * Math.PI), Math.sin((i / n) * 2 * Math.PI), i));

const Mi = (deg: number, parts: MoldPart[]): MoldPart[] => {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const rot2 = <T extends number[]>(p: T): T =>
    [p[0] * c - p[1] * s, p[0] * s + p[1] * c, ...p.slice(2)] as T;
  return parts.map((part) => {
    if (part.t === 'rod') {
      return { ...part, a: rot2(part.a), b: rot2(part.b) };
    }
    if (part.t === 'poly') {
      return { ...part, pts: part.pts.map(rot2) };
    }
    const p = part.p ?? [0, 0, 0];
    return {
      ...part,
      p: rot2(p),
      rot: [part.rot?.[0] ?? 0, part.rot?.[1] ?? 0, (part.rot?.[2] ?? 0) + deg] as Vec3,
    };
  });
};

const HEART_PTS: Vec2[] = Array.from({ length: 40 }, (_, i) => {
  const a = (i / 40) * 2 * Math.PI;
  return [
    Math.sin(a) ** 3,
    (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 15,
  ];
});

const STAR_PTS: Vec2[] = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * 2 * Math.PI;
  const r = i % 2 ? 0.5 : 1;
  return [Math.sin(a) * r, Math.cos(a) * r];
});

// All 47 procedural CSG molds (exact match to Fi in bundle.js)
export const Fi: Record<string, MoldSpec> = {
  ball: {},
  magnifier: {
    work: 'scan',
    face: [-0.2, 0.42, 0.27],
    parts: [
      { t: 'ring', p: W(-0.2, 0.36), r: 0.62, w: 0.17 },
      { t: 'disc', p: W(-0.2, 0.36), r: 0.6, h: 0.15, e: 0.12, k: 0.1 },
      { t: 'rod', a: W(0.3, -0.18), b: W(0.8, -0.82), r: 0.15, r2: 0.2 },
    ],
  },
  pencil: {
    work: 'scribble',
    parts: [
      { t: 'rod', a: W(0.34, 0.86), b: W(-0.2, -0.38), r: 0.3, k: 0.04 },
      { t: 'rod', a: W(-0.2, -0.38), b: W(-0.52, -1.12), r: 0.3, r2: 0.05, k: 0.06 },
      { t: 'ring', p: W(0.26, 0.67), r: 0.3, w: 0.055, rot: [90, 0, -23.5], cut: true, k: 0.04 },
      { t: 'ring', p: W(-0.2, -0.38), r: 0.31, w: 0.04, rot: [90, 0, -23.5], cut: true, k: 0.04 },
    ],
  },
  code: {
    work: 'pump',
    face: [0, 0.06, 0.2],
    parts: [
      ...Ai(0.17, [-0.62, 0.62], [-1.12, 0.02], [-0.62, -0.6]),
      ...Ai(0.17, [0.62, 0.62], [1.12, 0.02], [0.62, -0.6]),
      { t: 'egg', p: W(0, 0), s: [0.5, 0.56, 0.34], k: 0.2 },
    ],
  },
  pin: {
    work: 'hop',
    face: [0, 0.42, 0.24],
    parts: [
      { t: 'ball', p: W(0, 0.4), r: 0.66 },
      { t: 'rod', a: W(0, 0.22), b: W(0, -1.12), r: 0.5, r2: 0.04, k: 0.12 },
    ],
  },
  coin: {
    work: 'spin',
    face: [0, 0.04, 0.24],
    parts: [
      { t: 'disc', p: W(0, 0), r: 0.94, h: 0.22, e: 0.1 },
      { t: 'ring', p: W(0, 0, 0.24), r: 0.7, w: 0.065, cut: true, k: 0.06 },
      { t: 'ring', p: W(0, 0, -0.24), r: 0.7, w: 0.065, cut: true, k: 0.06 },
    ],
  },
  book: {
    work: 'rock',
    face: [0, 0.16, 0.36],
    parts: [
      { t: 'box', p: W(-0.52, 0, 0.1), s: [0.54, 0.68, 0.17], e: 0.1, rot: [0, 22, 0], k: 0.05 },
      { t: 'box', p: W(0.52, 0, 0.1), s: [0.54, 0.68, 0.17], e: 0.1, rot: [0, -22, 0], k: 0.05 },
      { t: 'rod', a: W(0, 0.6, 0.15), b: W(0, -0.6, 0.15), r: 0.07, cut: true, k: 0.08 },
    ],
  },
  heart: {
    work: 'pump',
    face: [0, 0.18, 0.24],
    parts: [{ t: 'poly', pts: HEART_PTS, h: 0.34, e: 0.3 }],
  },
  bulb: {
    work: 'pump',
    face: [0, 0.44, 0.22],
    parts: [
      { t: 'ball', p: W(0, 0.38), r: 0.68 },
      { t: 'rod', a: W(0, 0), b: W(0, -0.5), r: 0.38, r2: 0.32, k: 0.2 },
      { t: 'ring', p: W(0, -0.52), r: 0.31, w: 0.1, rot: [90, 0, 0], k: 0.03 },
      { t: 'ring', p: W(0, -0.74), r: 0.28, w: 0.1, rot: [90, 0, 0], k: 0.03 },
      { t: 'ball', p: W(0, -0.9), r: 0.2, k: 0.06 },
    ],
  },
  clock: {
    work: 'rock',
    face: [0, 0.1, 0.22],
    parts: [
      { t: 'disc', p: W(0, 0), r: 0.76, h: 0.28, e: 0.14 },
      { t: 'ring', p: W(0, 0, 0.3), r: 0.6, w: 0.06, cut: true, k: 0.05 },
      { t: 'egg', p: W(-0.52, 0.82), s: [0.3, 0.22, 0.24], rot: [0, 0, 34], k: 0.05 },
      { t: 'egg', p: W(0.52, 0.82), s: [0.3, 0.22, 0.24], rot: [0, 0, -34], k: 0.05 },
      { t: 'rod', a: W(-0.42, -0.6), b: W(-0.62, -0.92), r: 0.12, k: 0.06 },
      { t: 'rod', a: W(0.42, -0.6), b: W(0.62, -0.92), r: 0.12, k: 0.06 },
    ],
  },
  chart: {
    work: 'pump',
    face: [0.74, 0.5, 0.13],
    parts: [
      { t: 'box', p: W(-0.74, -0.52), s: [0.27, 0.4, 0.27], e: 0.12, k: 0.02 },
      { t: 'box', p: W(0, -0.24), s: [0.27, 0.68, 0.27], e: 0.12, k: 0.02 },
      { t: 'box', p: W(0.74, 0.08), s: [0.27, 1, 0.27], e: 0.12, k: 0.02 },
      { t: 'box', p: W(0, -0.86), s: [1.06, 0.1, 0.3], e: 0.09, k: 0.06 },
    ],
  },
  shield: {
    work: 'rock',
    face: [0, 0.2, 0.25],
    parts: [
      {
        t: 'poly',
        h: 0.27,
        e: 0.2,
        pts: [
          [0, 1.02],
          [0.36, 0.84],
          [0.84, 0.76],
          [0.82, 0.1],
          [0.62, -0.48],
          [0, -1.02],
          [-0.62, -0.48],
          [-0.82, 0.1],
          [-0.84, 0.76],
          [-0.36, 0.84],
        ],
      },
    ],
  },
  brush: {
    work: 'scribble',
    face: [0.2, 0.28, 0.12],
    parts: [
      { t: 'rod', a: W(0.62, 1.06), b: W(0.02, -0.12), r: 0.13, r2: 0.24, k: 0.04 },
      { t: 'egg', p: W(-0.22, -0.56), s: [0.3, 0.54, 0.28], rot: [0, 0, -27], k: 0.06 },
      { t: 'ring', p: W(-0.02, -0.17), r: 0.24, w: 0.045, rot: [90, 0, -27], cut: true, k: 0.04 },
    ],
  },
  chat: {
    work: 'pump',
    face: [0, 0.2, 0.28],
    parts: [
      { t: 'box', p: W(0, 0.18), s: [0.98, 0.66, 0.3], e: 0.28 },
      { t: 'rod', a: W(-0.44, -0.3), b: W(-0.62, -0.86), r: 0.26, r2: 0.05, k: 0.1 },
    ],
  },
  rocket: {
    work: 'hop',
    face: [0, 0.34, 0.16],
    parts: [
      { t: 'egg', p: W(0, 0.16), s: [0.46, 1.02, 0.46] },
      {
        t: 'poly',
        h: 0.1,
        e: 0.06,
        k: 0.08,
        pts: [
          [0.3, -0.14],
          [0.84, -0.6],
          [0.84, -0.96],
          [0.28, -0.66],
          [-0.28, -0.66],
          [-0.84, -0.96],
          [-0.84, -0.6],
          [-0.3, -0.14],
        ],
      },
      { t: 'rod', a: W(0, -0.7), b: W(0, -0.92), r: 0.26, r2: 0.3, k: 0.05 },
      { t: 'ball', p: W(0, -1.24), r: 0.2, cut: true, k: 0.08 },
    ],
  },
  gear: {
    work: 'spin',
    face: [0, 0.02, 0.25],
    parts: [
      { t: 'disc', p: W(0, 0), r: 0.72, h: 0.25, e: 0.1 },
      ...ji(8, (cx, sy, i) => ({
        t: 'box' as const,
        p: W(cx * 0.8, sy * 0.8),
        s: [0.24, 0.17, 0.22] as Vec3,
        e: 0.08,
        rot: [0, 0, i * 45] as Vec3,
        k: 0.06,
      })),
    ],
  },
  wrench: {
    work: 'scribble',
    face: [0.44, 0.52, 0.17],
    parts: [
      { t: 'rod', a: W(-0.6, -0.7), b: W(0.3, 0.34), r: 0.2, k: 0.05 },
      { t: 'disc', p: W(0.44, 0.5), r: 0.5, h: 0.22, e: 0.12, k: 0.12 },
      { t: 'box', p: W(0.78, 0.9), s: [0.17, 0.36, 0.5], e: 0.05, rot: [0, 0, -41], cut: true, k: 0.06 },
      { t: 'ball', p: W(-0.64, -0.75), r: 0.3, k: 0.08 },
    ],
  },
  music: {
    work: 'rock',
    face: [-0.02, 0.72, 0.2],
    parts: [
      { t: 'egg', p: W(-0.62, -0.68), s: [0.36, 0.28, 0.28], rot: [0, 0, 20] },
      { t: 'egg', p: W(0.5, -0.5), s: [0.36, 0.28, 0.28], rot: [0, 0, 20] },
      { t: 'rod', a: W(-0.34, -0.6), b: W(-0.34, 0.7), r: 0.11, k: 0.05 },
      { t: 'rod', a: W(0.78, -0.42), b: W(0.78, 0.86), r: 0.11, k: 0.05 },
      { t: 'rod', a: W(-0.34, 0.66), b: W(0.78, 0.86), r: 0.22, k: 0.05 },
    ],
  },
  camera: {
    work: 'scan',
    face: [0, 0, 0.17],
    parts: [
      { t: 'box', p: W(0, -0.06), s: [1.02, 0.64, 0.3], e: 0.16 },
      { t: 'box', p: W(-0.1, 0.62), s: [0.34, 0.2, 0.24], e: 0.1, k: 0.08 },
      { t: 'disc', p: W(0, -0.08, 0.3), r: 0.45, h: 0.22, e: 0.1, k: 0.05 },
      { t: 'ball', p: W(0.74, 0.62), r: 0.13, k: 0.05 },
    ],
  },
  chef: {
    work: 'hop',
    face: [0, -0.42, 0.22],
    parts: [
      { t: 'ball', p: W(-0.5, 0.42), r: 0.44 },
      { t: 'ball', p: W(0.5, 0.42), r: 0.44 },
      { t: 'ball', p: W(0, 0.6), r: 0.52 },
      { t: 'ball', p: W(0, 0.34, 0.2), r: 0.46 },
      { t: 'rod', a: W(0, 0.1), b: W(0, -0.62), r: 0.56, r2: 0.5, k: 0.16 },
      { t: 'box', p: W(0, -1.2), s: [1, 0.36, 1], e: 0.02, cut: true, k: 0.12 },
    ],
  },
  scales: {
    work: 'rock',
    face: [0, 0.6, 0.14],
    parts: [
      { t: 'rod', a: W(0, 0.7), b: W(0, -0.82), r: 0.13 },
      { t: 'ball', p: W(0, 0.62), r: 0.34, k: 0.08 },
      { t: 'rod', a: W(-0.82, 0.56), b: W(0.82, 0.56), r: 0.1, k: 0.06 },
      { t: 'rod', a: W(-0.82, 0.5), b: W(-0.82, -0.06), r: 0.055, k: 0.03 },
      { t: 'rod', a: W(0.82, 0.5), b: W(0.82, -0.06), r: 0.055, k: 0.03 },
      { t: 'egg', p: W(-0.82, -0.2), s: [0.42, 0.2, 0.38], k: 0.04 },
      { t: 'egg', p: W(0.82, -0.2), s: [0.42, 0.2, 0.38], k: 0.04 },
      { t: 'box', p: W(0, -0.9), s: [0.52, 0.12, 0.36], e: 0.1, k: 0.08 },
    ],
  },
  megaphone: {
    work: 'pump',
    face: [0.4, 0.2, 0.18],
    parts: [
      { t: 'rod', a: W(-0.72, 0.02), b: W(0.46, 0.22), r: 0.22, r2: 0.66 },
      { t: 'egg', p: W(1.06, 0.32), s: [0.4, 0.62, 0.62], rot: [0, 0, 9.6], cut: true, k: 0.08 },
      { t: 'rod', a: W(-0.36, -0.1), b: W(-0.22, -0.82), r: 0.16, k: 0.06 },
      { t: 'ball', p: W(-0.84, 0), r: 0.26, k: 0.06 },
    ],
  },
  cup: {
    work: 'rock',
    face: [-0.12, 0, 0.25],
    parts: [
      { t: 'rod', a: W(-0.12, 0.3), b: W(-0.12, -0.3), r: 0.68, r2: 0.56 },
      { t: 'box', p: W(-0.12, 1.1), s: [1, 0.5, 1], e: 0.02, cut: true, k: 0.06 },
      { t: 'egg', p: W(-0.12, 0.62), s: [0.5, 0.26, 0.5], cut: true, k: 0.08 },
      { t: 'ring', p: W(0.66, 0), r: 0.32, w: 0.12, k: 0.05 },
      { t: 'box', p: W(-0.12, -1.16), s: [1, 0.4, 1], e: 0.02, cut: true, k: 0.1 },
    ],
  },
  house: {
    work: 'hop',
    face: [0, -0.12, 0.24],
    parts: [
      { t: 'box', p: W(0, -0.38), s: [0.7, 0.56, 0.42], e: 0.1 },
      { t: 'poly', pts: [[0, 1.02], [1.04, 0.14], [0.92, 0.02], [-0.92, 0.02], [-1.04, 0.14]], h: 0.5, e: 0.1, k: 0.06 },
      { t: 'box', p: W(0.56, 0.7), s: [0.13, 0.28, 0.14], e: 0.05, k: 0.05 },
    ],
  },
  plane: {
    work: 'rock',
    face: [0, 0.12, 0.17],
    parts: [
      { t: 'egg', p: W(0, 0.08), s: [0.4, 0.44, 0.96] },
      { t: 'box', p: W(0, -0.02, -0.05), s: [1.16, 0.08, 0.3], e: 0.07, k: 0.12 },
      { t: 'box', p: W(0, 0.56, -0.74), s: [0.08, 0.36, 0.18], e: 0.07, k: 0.1 },
      { t: 'box', p: W(0, 0.2, -0.82), s: [0.5, 0.07, 0.16], e: 0.06, k: 0.1 },
      { t: 'ball', p: W(-0.56, -0.2, 0.06), r: 0.18, k: 0.05 },
      { t: 'ball', p: W(0.56, -0.2, 0.06), r: 0.18, k: 0.05 },
    ],
  },
  trophy: {
    work: 'hop',
    face: [0, 0.42, 0.2],
    parts: [
      { t: 'rod', a: W(0, 0.62), b: W(0, 0.2), r: 0.58, r2: 0.4 },
      { t: 'box', p: W(0, 1.36), s: [1, 0.5, 1], e: 0.02, cut: true, k: 0.08 },
      { t: 'ring', p: W(-0.62, 0.46), r: 0.26, w: 0.09, k: 0.04 },
      { t: 'ring', p: W(0.62, 0.46), r: 0.26, w: 0.09, k: 0.04 },
      { t: 'rod', a: W(0, -0.1), b: W(0, -0.66), r: 0.15, k: 0.12 },
      { t: 'box', p: W(0, -0.82), s: [0.5, 0.16, 0.36], e: 0.1, k: 0.08 },
    ],
  },
  mail: {
    work: 'hop',
    face: [0, -0.4, 0.26],
    parts: [
      { t: 'box', p: W(0, 0), s: [1.08, 0.74, 0.25], e: 0.14 },
      { t: 'poly', pts: [[-0.98, 0.7], [0, -0.02], [0.98, 0.7]], h: 0.06, e: 0.04, z: 0.27, k: 0.03 },
      { t: 'rod', a: W(-1.02, 0.6, 0.27), b: W(0, -0.14, 0.27), r: 0.07, cut: true, k: 0.04 },
      { t: 'rod', a: W(1.02, 0.6, 0.27), b: W(0, -0.14, 0.27), r: 0.07, cut: true, k: 0.04 },
    ],
  },
  flask: {
    work: 'rock',
    face: [0, -0.36, 0.26],
    parts: [
      { t: 'rod', a: W(0, 0.3), b: W(0, -0.4), r: 0.22, r2: 0.66 },
      { t: 'rod', a: W(0, 0.2), b: W(0, 0.84), r: 0.23, k: 0.1 },
      { t: 'ring', p: W(0, 0.92), r: 0.24, w: 0.1, rot: [90, 0, 0], k: 0.05 },
      { t: 'box', p: W(0, -1.26), s: [1, 0.36, 1], e: 0.02, cut: true, k: 0.12 },
    ],
  },
  key: {
    work: 'scan',
    face: [0, 0.56, 0.18],
    parts: [
      { t: 'ball', p: W(0, 0.54), r: 0.52 },
      { t: 'rod', a: W(0, 0.2), b: W(0, -0.98), r: 0.15, k: 0.1 },
      { t: 'rod', a: W(0, -0.54), b: W(0.36, -0.54), r: 0.12, k: 0.04 },
      { t: 'rod', a: W(0, -0.9), b: W(0.42, -0.9), r: 0.12, k: 0.04 },
    ],
  },
  tick: {
    work: 'hop',
    face: [-0.2, -0.5, 0.17],
    parts: [
      { t: 'rod', a: W(-0.82, 0.06), b: W(-0.22, -0.52), r: 0.31 },
      { t: 'rod', a: W(-0.22, -0.52), b: W(0.86, 0.66), r: 0.31, k: 0.05 },
    ],
  },
  star: {
    work: 'spin',
    face: [0, 0.06, 0.2],
    parts: [{ t: 'poly', pts: STAR_PTS, h: 0.3, e: 0.2 }],
  },
  dumbbell: {
    work: 'pump',
    face: [0, 0, 0.17],
    parts: [
      { t: 'rod', a: W(-0.8, 0), b: W(0.8, 0), r: 0.24 },
      { t: 'disc', p: W(-0.72, 0), r: 0.6, h: 0.17, e: 0.12, rot: [0, 90, 0], k: 0.05 },
      { t: 'disc', p: W(0.72, 0), r: 0.6, h: 0.17, e: 0.12, rot: [0, 90, 0], k: 0.05 },
      { t: 'disc', p: W(-1.04, 0), r: 0.42, h: 0.13, e: 0.1, rot: [0, 90, 0], k: 0.05 },
      { t: 'disc', p: W(1.04, 0), r: 0.42, h: 0.13, e: 0.1, rot: [0, 90, 0], k: 0.05 },
    ],
  },
  cloud: {
    work: 'rock',
    face: [0, 0.06, 0.25],
    parts: [
      { t: 'ball', p: W(-0.64, -0.16), r: 0.42 },
      { t: 'ball', p: W(0.66, -0.12), r: 0.46 },
      { t: 'ball', p: W(-0.14, 0.2), r: 0.58 },
      { t: 'ball', p: W(0.34, 0.1), r: 0.48 },
      { t: 'rod', a: W(-0.6, -0.3), b: W(0.6, -0.3), r: 0.3, k: 0.12 },
    ],
  },
  headset: {
    work: 'pump',
    face: [0, 0.06, 0.24],
    parts: [
      { t: 'ring', p: W(0, 0.06), r: 0.86, w: 0.11 },
      { t: 'box', p: W(0, -0.9), s: [1.3, 0.86, 0.6], e: 0.02, cut: true, k: 0.04 },
      { t: 'egg', p: W(0, -0.04), s: [0.68, 0.7, 0.46], k: 0.03 },
      { t: 'disc', p: W(-0.86, -0.04), r: 0.34, h: 0.17, e: 0.11, rot: [0, 90, 0], k: 0.05 },
      { t: 'disc', p: W(0.86, -0.04), r: 0.34, h: 0.17, e: 0.11, rot: [0, 90, 0], k: 0.05 },
      { t: 'rod', a: W(-0.9, -0.26, 0.06), b: W(-0.7, -0.62, 0.34), r: 0.07, k: 0.04 },
      { t: 'rod', a: W(-0.7, -0.62, 0.34), b: W(-0.26, -0.6, 0.6), r: 0.07, k: 0.03 },
      { t: 'egg', p: W(-0.18, -0.57, 0.62), s: [0.17, 0.12, 0.12], k: 0.03 },
    ],
  },
  people: {
    work: 'hop',
    face: [0, 0.4, 0.15],
    parts: [
      { t: 'egg', p: W(0, -0.62), s: [0.68, 0.62, 0.44] },
      { t: 'egg', p: W(-0.8, -0.6, -0.16), s: [0.46, 0.48, 0.34], k: 0.02 },
      { t: 'egg', p: W(0.8, -0.6, -0.16), s: [0.46, 0.48, 0.34], k: 0.02 },
      { t: 'box', p: W(0, -1.2), s: [1.5, 0.42, 1], e: 0.02, cut: true, k: 0.1 },
      { t: 'ball', p: W(0, 0.4), r: 0.46, k: 0.02 },
      { t: 'ball', p: W(-0.8, 0.14, -0.16), r: 0.31, k: 0.02 },
      { t: 'ball', p: W(0.8, 0.14, -0.16), r: 0.31, k: 0.02 },
    ],
  },
  calculator: {
    work: 'pump',
    face: [0, 0.54, 0.22],
    parts: [
      { t: 'box', p: W(0, 0), s: [0.74, 1, 0.22], e: 0.14 },
      { t: 'box', p: W(0, 0.54, 0.3), s: [0.54, 0.27, 0.13], e: 0.08, cut: true, k: 0.05 },
      ...[-0.4, 0, 0.4].flatMap((x) =>
        [0.04, -0.3, -0.64].map((y) => ({
          t: 'egg' as const,
          p: W(x, y, 0.2),
          s: [0.145, 0.125, 0.12] as Vec3,
          k: 0.02,
        })),
      ),
    ],
  },
  cap: {
    work: 'rock',
    face: [0, -0.2, 0.2],
    parts: [
      { t: 'rod', a: W(0, 0.14), b: W(0, -0.36), r: 0.56, r2: 0.64 },
      { t: 'box', p: W(0, -0.98), s: [1, 0.42, 1], e: 0.02, cut: true, k: 0.12 },
      { t: 'poly', p: W(0, 0.48, 0), pts: [[0, 1.1], [1.1, 0], [0, -1.1], [-1.1, 0]], h: 0.1, e: 0.08, rot: [-74, 0, 0], k: 0.05 },
      { t: 'egg', p: W(0, 0.6, 0.03), s: [0.13, 0.08, 0.13], k: 0.03 },
      { t: 'rod', a: W(0, 0.62, 0.04), b: W(0.84, 0.5, 0.2), r: 0.055, k: 0.03 },
      { t: 'rod', a: W(0.84, 0.5, 0.22), b: W(0.88, -0.12, 0.26), r: 0.06, k: 0.02 },
      { t: 'rod', a: W(0.88, -0.1, 0.26), b: W(0.89, -0.4, 0.26), r: 0.09, r2: 0.15, k: 0.03 },
    ],
  },
  nib: {
    work: 'scribble',
    face: [0.2, 0.3, 0.16],
    parts: Mi(-32, [
      {
        t: 'poly',
        h: 0.23,
        e: 0.15,
        pts: [
          [0, -1.2],
          [0.15, -0.8],
          [0.36, -0.4],
          [0.57, -0.04],
          [0.6, 0.2],
          [0.44, 0.62],
          [-0.44, 0.62],
          [-0.6, 0.2],
          [-0.57, -0.04],
          [-0.36, -0.4],
          [-0.15, -0.8],
        ],
      },
      { t: 'box', p: W(0, 0.82), s: [0.52, 0.2, 0.28], e: 0.11, k: 0.03 },
      { t: 'rod', a: W(0, -0.2, -0.5), b: W(0, -0.2, 0.5), r: 0.15, cut: true, k: 0.05 },
      { t: 'box', p: W(0, -0.74, 0.16), s: [0.04, 0.5, 0.16], e: 0.02, cut: true, k: 0.03 },
    ]),
  },
  phone: {
    work: 'rock',
    face: [-0.24, -0.24, 0.14],
    parts: [
      { t: 'rod', a: W(-0.66, 0.62), b: W(-0.56, 0.16), r: 0.25 },
      { t: 'rod', a: W(-0.56, 0.16), b: W(-0.25, -0.25), r: 0.25, r2: 0.28, k: 0.05 },
      { t: 'rod', a: W(-0.25, -0.25), b: W(0.16, -0.56), r: 0.28, r2: 0.25, k: 0.05 },
      { t: 'rod', a: W(0.16, -0.56), b: W(0.62, -0.66), r: 0.25, k: 0.05 },
      { t: 'box', p: W(-0.42, 0.78), s: [0.4, 0.27, 0.33], e: 0.16, rot: [0, 0, -14], k: 0.07 },
      { t: 'box', p: W(0.78, -0.42), s: [0.27, 0.4, 0.33], e: 0.16, rot: [0, 0, 14], k: 0.07 },
    ],
  },
  calendar: {
    work: 'hop',
    face: [0, 0.04, 0.24],
    parts: [
      { t: 'box', p: W(0, -0.12), s: [0.92, 0.82, 0.2], e: 0.14 },
      { t: 'rod', a: W(-1, 0.4, 0.22), b: W(1, 0.4, 0.22), r: 0.07, cut: true, k: 0.05 },
      { t: 'rod', a: W(-0.44, 0.58), b: W(-0.44, 0.94), r: 0.12, k: 0.04 },
      { t: 'rod', a: W(0.44, 0.58), b: W(0.44, 0.94), r: 0.12, k: 0.04 },
      ...[-0.54, -0.18, 0.18, 0.54].flatMap((x) =>
        [-0.36, -0.66].map((y) => ({
          t: 'box' as const,
          p: W(x, y, 0.2),
          s: [0.12, 0.095, 0.1] as Vec3,
          e: 0.06,
          k: 0.02,
        })),
      ),
    ],
  },
  clipboard: {
    work: 'scan',
    face: [0, 0.28, 0.22],
    parts: [
      { t: 'box', p: W(0, -0.1), s: [0.78, 0.92, 0.17], e: 0.13 },
      { t: 'box', p: W(0, 0.84), s: [0.36, 0.14, 0.26], e: 0.1, k: 0.03 },
      { t: 'ball', p: W(0, 1), r: 0.16, k: 0.05 },
      { t: 'rod', a: W(-0.32, -0.4, 0.2), b: W(-0.08, -0.64, 0.2), r: 0.1, k: 0.02 },
      { t: 'rod', a: W(-0.08, -0.64, 0.2), b: W(0.38, -0.14, 0.2), r: 0.1, k: 0.02 },
    ],
  },
  whistle: {
    work: 'pump',
    face: [-0.26, -0.16, 0.2],
    parts: [
      { t: 'disc', p: W(-0.26, -0.18), r: 0.64, h: 0.32, e: 0.16 },
      { t: 'box', p: W(0.44, 0.26), s: [0.72, 0.2, 0.3], e: 0.1, k: 0.04 },
      { t: 'box', p: W(0.3, 0.5), s: [0.13, 0.2, 0.5], e: 0.03, rot: [0, 0, -24], cut: true, k: 0.03 },
      { t: 'ring', p: W(-0.98, 0.12), r: 0.16, w: 0.07, k: 0.03 },
    ],
  },
  bell: {
    work: 'pump',
    face: [0, 0.06, 0.25],
    parts: [
      { t: 'ball', p: W(0, -0.3), r: 0.88 },
      { t: 'box', p: W(0, -1.4), s: [1.2, 0.9, 1.2], e: 0.02, cut: true, k: 0.06 },
      { t: 'disc', p: W(0, -0.6), r: 0.98, h: 0.12, e: 0.1, rot: [90, 0, 0], k: 0.02 },
      { t: 'rod', a: W(0, 0.5), b: W(0, 0.7), r: 0.1, k: 0.04 },
      { t: 'egg', p: W(0, 0.76), s: [0.24, 0.13, 0.24], k: 0.02 },
    ],
  },
  briefcase: {
    work: 'hop',
    face: [0, 0.16, 0.26],
    parts: [
      { t: 'box', p: W(0, -0.14), s: [1.04, 0.68, 0.28], e: 0.15 },
      { t: 'ring', p: W(0, 0.54), r: 0.3, w: 0.1, k: 0.03 },
      { t: 'rod', a: W(-1.1, -0.22, 0.3), b: W(1.1, -0.22, 0.3), r: 0.055, cut: true, k: 0.04 },
      { t: 'box', p: W(0, -0.22, 0.28), s: [0.15, 0.13, 0.08], e: 0.06, k: 0.02 },
    ],
  },
  question: {
    work: 'hop',
    face: [0.02, 0.8, 0.2],
    parts: [
      ...Ai(0.27, [-0.52, 0.34], [-0.42, 0.62], [-0.16, 0.79], [0.16, 0.79], [0.42, 0.62], [0.47, 0.32], [0.3, 0.08], [0.08, -0.08], [0.02, -0.28]),
      { t: 'ball', p: W(0.02, -0.92), r: 0.31, k: 0.02 },
    ],
  },
  football: {
    work: 'spin',
    face: [0, 0.12, 0.26],
    parts: [{ t: 'ball', p: W(0, 0), r: 1, seams: true }],
  },
  bed: {
    work: 'rock',
    face: [0.16, 0.02, 0.2],
    parts: [
      { t: 'box', p: W(0, -0.34), s: [1.1, 0.24, 0.5], e: 0.14 },
      { t: 'box', p: W(-1, 0.06), s: [0.13, 0.66, 0.52], e: 0.1, k: 0.05 },
      { t: 'egg', p: W(-0.6, 0.06), s: [0.32, 0.22, 0.4], k: 0.05 },
      { t: 'egg', p: W(0.3, 0), s: [0.78, 0.3, 0.5], k: 0.08 },
    ],
  },
};

export function resolveMold(name?: string | null): MoldSpec {
  const trimmed = (name ?? '').trim();
  const lower = trimmed.toLowerCase();
  if (Object.hasOwn(Fi, lower)) return Fi[lower];
  if (trimmed && [...trimmed].length <= 4) return { glyph: trimmed, work: 'hop' };
  return Fi.ball;
}
export const Ii = resolveMold;

export const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

export const ssub = (a: number, b: number, k: number): number => -smin(-a, -b, k);

export function slabSdf(x: number, y: number, z: number, wave: number): number {
  const r = Math.hypot(x, y);
  const a = Math.atan2(y, x);
  const o = Math.min(1, Math.max(0, (r - 0.1) / 0.7));
  const w =
    1 +
    o * o * (3 - 2 * o) *
      (0.011 * Math.sin(3 * a + wave) +
        0.003 * Math.sin(5 * a - wave * 0.8 + 1.3) +
        0.013 * Math.sin(2 * a - wave * 0.5));
  const u = Math.max(r / w, 0.001);
  const v = Math.max(Math.abs(z) / SLAB_THICK, 0.001);
  const k = (u ** SLAB_POWER + v ** SLAB_POWER) ** (1 / SLAB_POWER);
  return ((k - 1) * 0.95) / (k ** -2.2 * Math.hypot(u ** 2.2 / w, v ** 2.2 / SLAB_THICK));
}

export function capsuleSdf(
  x: number,
  y: number,
  z: number,
  a: Vec3,
  b: Vec3,
  r1: number,
  r2: number,
): number {
  const bax = b[0] - a[0];
  const bay = b[1] - a[1];
  const baz = b[2] - a[2];
  const l2 = Math.max(bax * bax + bay * bay + baz * baz, 1e-9);
  const dr = r1 - r2;
  const a2 = l2 - dr * dr;
  const il2 = 1 / l2;
  const pax = x - a[0];
  const pay = y - a[1];
  const paz = z - a[2];
  const ydot = pax * bax + pay * bay + paz * baz;
  const zdot = ydot - l2;
  const cx = pax * l2 - bax * ydot;
  const cy = pay * l2 - bay * ydot;
  const cz = paz * l2 - baz * ydot;
  const x2 = cx * cx + cy * cy + cz * cz;
  const y2 = ydot * ydot * l2;
  const z2 = zdot * zdot * l2;
  const k = Math.sign(dr) * dr * dr * x2;
  if (Math.sign(zdot) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(ydot) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(Math.max(x2 * a2 * il2, 0)) + ydot * dr) * il2 - r1;
}

export const extrudeSdf = (d2: number, z: number, h: number, e: number): number => {
  const wx = d2 + e;
  const wy = Math.abs(z) - h + e;
  return Math.min(Math.max(wx, wy), 0) + Math.hypot(Math.max(wx, 0), Math.max(wy, 0)) - e;
};

export function poly2dSdf(pts: Vec2[]): (x: number, y: number) => number {
  return (x: number, y: number) => {
    let d = Infinity;
    let s = 1;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i++) {
      const ex = pts[j][0] - pts[i][0];
      const ey = pts[j][1] - pts[i][1];
      const wx = x - pts[i][0];
      const wy = y - pts[i][1];
      const t = Math.min(Math.max((wx * ex + wy * ey) / (ex * ex + ey * ey), 0), 1);
      d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
      const c0 = y >= pts[i][1];
      const c1 = y < pts[j][1];
      const c2 = ex * wy > ey * wx;
      if ((c0 && c1 && c2) || (!c0 && !c1 && !c2)) s = -s;
    }
    return s * Math.sqrt(d);
  };
}

const SOCCER_PLANES: Array<[number, number, number, number]> = (() => {
  const phi = (1 + Math.sqrt(5)) / 2;
  const out: Array<[number, number, number, number]> = [];
  const tilt = 0.42;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const push = (x: number, y: number, z: number, bias: number) => {
    const l = Math.hypot(x, y, z);
    out.push([x / l, (y * ct - z * st) / l, (y * st + z * ct) / l, bias]);
  };
  for (const a of [-1, 1]) {
    for (const b of [-phi, phi]) {
      push(0, a, b, 0);
      push(a, b, 0, 0);
      push(b, 0, a, 0);
    }
  }
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      for (const c of [-1, 1]) push(a, b, c, 0.018);
      push(0, a / phi, b * phi, 0.018);
      push(a / phi, b * phi, 0, 0.018);
      push(a * phi, 0, b / phi, 0.018);
    }
  }
  return out;
})();

export function soccerSeams(nx: number, ny: number, nz: number): number {
  let best = -9;
  let second = -9;
  let bias = 0;
  for (const p of SOCCER_PLANES) {
    const d = nx * p[0] + ny * p[1] + nz * p[2] + p[3];
    if (d > best) {
      second = best;
      best = d;
      bias = p[3];
    } else if (d > second) {
      second = d;
    }
  }
  const t = Math.min(1, (best - second) / 0.05);
  return Math.max(1 - t * t * (3 - 2 * t), bias ? 0 : 0.45);
}

export function Ji(part: MoldPart): SdfFn {
  switch (part.t) {
    case 'ball':
      return part.seams
        ? (x, y, z) => {
            const l = Math.hypot(x, y, z);
            return l - part.r + 0.05 * soccerSeams(x / (l || 1), y / (l || 1), z / (l || 1));
          }
        : (x, y, z) => Math.hypot(x, y, z) - part.r;
    case 'egg': {
      const [sx, sy, sz] = part.s;
      return (x, y, z) => {
        const k0 = Math.hypot(x / sx, y / sy, z / sz);
        const k1 = Math.hypot(x / (sx * sx), y / (sy * sy), z / (sz * sz));
        return k1 < 1e-6 ? -Math.min(sx, sy, sz) : (k0 * (k0 - 1)) / k1;
      };
    }
    case 'box': {
      const e = part.e ?? 0.08;
      const [sx, sy, sz] = part.s;
      return (x, y, z) => {
        const qx = Math.abs(x) - sx + e;
        const qy = Math.abs(y) - sy + e;
        const qz = Math.abs(z) - sz + e;
        return (
          Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) +
          Math.min(Math.max(qx, qy, qz), 0) -
          e
        );
      };
    }
    case 'rod':
      return (x, y, z) => capsuleSdf(x, y, z, part.a, part.b, part.r, part.r2 ?? part.r);
    case 'ring':
      return (x, y, z) => Math.hypot(Math.hypot(x, y) - part.r, z) - part.w;
    case 'disc':
      return (x, y, z) => extrudeSdf(Math.hypot(x, y) - part.r, z, part.h, part.e ?? 0.08);
    case 'poly': {
      const poly = poly2dSdf(part.pts);
      const pz = part.z ?? 0;
      return (x, y, z) => extrudeSdf(poly(x, y), z - pz, part.h, part.e ?? 0.08);
    }
  }
}

function placePart(part: MoldPart): SdfFn {
  const fn = Ji(part);
  const p: Vec3 = 'p' in part && part.p ? part.p : [0, 0, 0];
  if (!part.rot) {
    return p[0] || p[1] || p[2] ? (x, y, z) => fn(x - p[0], y - p[1], z - p[2]) : fn;
  }
  const [rx, ry, rz] = part.rot.map((d) => (d * Math.PI) / 180);
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  const m = [
    cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx,
    sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx,
    -sy, cy * sx, cy * cx,
  ];
  return (x, y, z) => {
    const dx = x - p[0];
    const dy = y - p[1];
    const dz = z - p[2];
    return fn(
      m[0] * dx + m[3] * dy + m[6] * dz,
      m[1] * dx + m[4] * dy + m[7] * dz,
      m[2] * dx + m[5] * dy + m[8] * dz,
    );
  };
}

export function buildPartsSdf(parts: MoldPart[]): SdfFn {
  const fns = parts.map(placePart);
  const ks = parts.map((p) => p.k ?? 0.08);
  const cuts = parts.map((p) => !!p.cut);
  return (x, y, z) => {
    let d = fns[0](x, y, z);
    for (let i = 1; i < fns.length; i++) {
      d = cuts[i] ? ssub(d, -fns[i](x, y, z), ks[i]) : smin(d, fns[i](x, y, z), ks[i]);
    }
    return d;
  };
}

const GLYPH_SIZE = 160;

// Felzenszwalb-Huttenlocher 1D parabolic envelope 2D Euclidean Distance Transform
export function Qi(mask: Uint8Array): Float32Array {
  const d = new Float32Array(GLYPH_SIZE * GLYPH_SIZE);
  const f = new Float32Array(GLYPH_SIZE);
  const v = new Int16Array(GLYPH_SIZE);
  const z = new Float32Array(GLYPH_SIZE + 1);
  for (let i = 0; i < d.length; i++) d[i] = mask[i] ? 0 : 1e6;

  const pass = (offset: number, stride: number) => {
    for (let i = 0; i < GLYPH_SIZE; i++) f[i] = d[offset + i * stride];
    let k = 0;
    v[0] = 0;
    z[0] = -1e9;
    z[1] = 1e9;
    for (let q = 1; q < GLYPH_SIZE; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) {
        k--;
        s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      v[++k] = q;
      z[k] = s;
      z[k + 1] = 1e9;
    }
    k = 0;
    for (let q = 0; q < GLYPH_SIZE; q++) {
      while (z[k + 1] < q) k++;
      d[offset + q * stride] = (q - v[k]) ** 2 + f[v[k]];
    }
  };

  for (let x = 0; x < GLYPH_SIZE; x++) pass(x, GLYPH_SIZE);
  for (let y = 0; y < GLYPH_SIZE; y++) pass(y * GLYPH_SIZE, 1);
  for (let i = 0; i < d.length; i++) d[i] = Math.sqrt(d[i]);
  return d;
}

function boxBlur160(buf: Float32Array, radius: number): Float32Array {
  const tmp = new Float32Array(buf.length);
  for (const stride of [1, GLYPH_SIZE]) {
    for (let i = 0; i < GLYPH_SIZE; i++) {
      for (let j = 0; j < GLYPH_SIZE; j++) {
        const idx = stride === 1 ? i * GLYPH_SIZE + j : j * GLYPH_SIZE + i;
        let sum = 0;
        for (let k = -radius; k <= radius; k++) {
          sum += buf[idx + (Math.min(159, Math.max(0, j + k)) - j) * stride];
        }
        tmp[idx] = sum / (2 * radius + 1);
      }
    }
    buf.set(tmp);
  }
  return buf;
}

// 2D-to-3D EDT text/emoji extrusion (K in bundle.js)
export function K(glyph: string): SdfFn | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = GLYPH_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const isEmoji = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(glyph);
  const fontFamily = isEmoji
    ? '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'
    : '"Bagel Fat One",system-ui,sans-serif';
  ctx.font = `100px ${fontFamily}`;
  const m0 = ctx.measureText(glyph);
  const w0 = m0.actualBoundingBoxLeft + m0.actualBoundingBoxRight;
  const h0 = m0.actualBoundingBoxAscent + m0.actualBoundingBoxDescent;
  if (!(w0 > 0 && h0 > 0)) return null;

  ctx.font = `${13200 / Math.max(w0, h0)}px ${fontFamily}`;
  const m1 = ctx.measureText(glyph);
  ctx.fillStyle = '#888';
  ctx.fillText(
    glyph,
    (GLYPH_SIZE + m1.actualBoundingBoxLeft - m1.actualBoundingBoxRight) / 2,
    (GLYPH_SIZE + m1.actualBoundingBoxAscent - m1.actualBoundingBoxDescent) / 2,
  );

  const img = ctx.getImageData(0, 0, GLYPH_SIZE, GLYPH_SIZE).data;
  const insideMask = new Uint8Array(25600);
  const outsideMask = new Uint8Array(25600);
  const luma = new Float32Array(25600);
  let count = 0;

  for (let i = 0; i < 25600; i++) {
    const on = img[i * 4 + 3] > 110;
    count += on ? 1 : 0;
    insideMask[i] = on ? 1 : 0;
    outsideMask[i] = on ? 0 : 1;
    luma[i] = on ? (0.3 * img[i * 4] + 0.59 * img[i * 4 + 1] + 0.11 * img[i * 4 + 2]) / 255 : 0.5;
  }
  if (count < 300) return null;

  const dOut = Qi(insideMask);
  const dIn = Qi(outsideMask);
  const sdf2 = new Float32Array(25600);
  const relief = new Float32Array(25600);
  const scale = GLYPH_SIZE / 2 - 14;
  for (let i = 0; i < sdf2.length; i++) sdf2[i] = (dOut[i] - dIn[i]) / scale;
  boxBlur160(boxBlur160(sdf2, 1), 1);

  if (isEmoji) {
    const wide = boxBlur160(boxBlur160(luma.slice(), 9), 9);
    const fine = boxBlur160(boxBlur160(luma, 2), 1);
    for (let i = 0; i < relief.length; i++) {
      relief[i] = Math.max(-0.07, Math.min(0.07, (fine[i] - wide[i]) * 0.36));
    }
  }

  const sample = (buf: Float32Array, px: number, py: number) => {
    const cx = Math.min(158.999, Math.max(0, px));
    const cy = Math.min(158.999, Math.max(0, py));
    const ix = cx | 0;
    const iy = cy | 0;
    const fx = cx - ix;
    const fy = cy - iy;
    const idx = iy * GLYPH_SIZE + ix;
    return (
      (buf[idx] * (1 - fx) + buf[idx + 1] * fx) * (1 - fy) +
      (buf[idx + GLYPH_SIZE] * (1 - fx) + buf[idx + GLYPH_SIZE + 1] * fx) * fy
    );
  };

  return (x: number, y: number, z: number) => {
    const px = x * scale + GLYPH_SIZE / 2 - 0.5;
    const py = -y * scale + GLYPH_SIZE / 2 - 0.5;
    const pad = 0.6 * Math.max(0, Math.abs(x) - 1.15, Math.abs(y) - 1.15);
    return extrudeSdf(sample(sdf2, px, py) + pad, z, 0.32 + (z > 0 ? sample(relief, px, py) : 0), 0.26);
  };
}

export const DEFAULT_BAKED_MOLD: BakedMold = {
  mold: Fi.ball,
  vol: null,
  base: -1,
  dense: 1.45,
  eyes: [
    [-0.25, 0.12, 0.29],
    [0.25, 0.12, 0.29],
  ],
  eyeR: 0.125,
};

const bakeCache = new Map<string, Promise<BakedMold>>();
let bakeTail: Promise<BakedMold> = Promise.resolve(DEFAULT_BAKED_MOLD);
let sliceDeadline = 0;

const yieldSlice = () =>
  new Promise<void>((resolve) => {
    if (typeof MessageChannel !== 'undefined') {
      const mc = new MessageChannel();
      mc.port1.onmessage = () => {
        mc.port1.close();
        sliceDeadline = performance.now() + 5;
        resolve();
      };
      mc.port2.postMessage(0);
    } else {
      setTimeout(() => {
        sliceDeadline = performance.now() + 5;
        resolve();
      }, 0);
    }
  });

let flatCastHook: ((spec: MoldSpec) => Promise<BakedMold>) | null = null;
export const setFlatCastHook = (fn: ((spec: MoldSpec) => Promise<BakedMold>) | null): void => {
  flatCastHook = fn;
};

export function getBakedMold(spec: MoldSpec): Promise<BakedMold> {
  if (flatCastHook) return flatCastHook(spec);
  const key = spec.glyph ? `g:${spec.glyph}` : spec.parts ? `p:${JSON.stringify(spec.parts)}` : '';
  if (!key) return Promise.resolve(DEFAULT_BAKED_MOLD);
  let p = bakeCache.get(key);
  if (!p) {
    p = bakeTail.then(() => sa(spec)).catch(() => DEFAULT_BAKED_MOLD);
    bakeTail = p;
    bakeCache.set(key, p);
  }
  return p;
}

export async function sa(spec: MoldSpec): Promise<BakedMold> {
  const fn = spec.glyph ? K(spec.glyph) : spec.parts ? buildPartsSdf(spec.parts) : null;
  if (!fn) return DEFAULT_BAKED_MOLD;

  const step = 3.5 / 46;
  const minB: Vec3 = [9, 9, 9];
  const maxB: Vec3 = [-9, -9, -9];
  let count = 0;

  for (let iz = 0; iz < 46; iz++) {
    for (let iy = 0; iy < 46; iy++) {
      for (let ix = 0; ix < 46; ix++) {
        const p: Vec3 = [-1.75 + (ix + 0.5) * step, -1.75 + (iy + 0.5) * step, -1.75 + (iz + 0.5) * step];
        const d = fn(p[0], p[1], p[2]);
        if (d < 0) count++;
        if (d < step * 0.5) {
          for (let k = 0; k < 3; k++) {
            minB[k] = Math.min(minB[k], p[k] - Math.max(0, -d));
            maxB[k] = Math.max(maxB[k], p[k] + Math.max(0, -d));
          }
        } else {
          ix += Math.max(0, Math.floor((d * 0.8) / step) - 1);
        }
      }
    }
    if (performance.now() > sliceDeadline) await yieldSlice();
  }
  if (!count) return DEFAULT_BAKED_MOLD;

  const center: Vec3 = [(minB[0] + maxB[0]) / 2, (minB[1] + maxB[1]) / 2, (minB[2] + maxB[2]) / 2];
  const halfExtent = Math.max((maxB[0] - minB[0]) / 2, (maxB[1] - minB[1]) / 2, (maxB[2] - minB[2]) / 2);
  const scale = Math.min(Math.cbrt(3.7 / (count * step ** 3)), 1.17 / halfExtent);
  const vol = new Float32Array(64 ** 3);
  const invScale = 1 / scale;
  const h = (2 * VOL_BOUND) / 63;
  const evalAt = (gx: number, gy: number, gz: number) =>
    fn((-1.3 + gx * h) * invScale + center[0], (-1.3 + gy * h) * invScale + center[1], (-1.3 + gz * h) * invScale + center[2]) * scale;

  const coarse = new Float32Array(4913); // 17^3
  const band = h * 5.48;
  for (let z = 0, idx = 0; z < 17; z++) {
    for (let y = 0; y < 17; y++) {
      for (let x = 0; x < 17; x++) {
        coarse[idx++] = evalAt(x * 4, y * 4, z * 4);
      }
    }
    if (performance.now() > sliceDeadline) await yieldSlice();
  }

  for (let cz = 0; cz < 16; cz++) {
    for (let cy = 0; cy < 16; cy++) {
      for (let cx = 0; cx < 16; cx++) {
        const i0 = (cz * 17 + cy) * 17 + cx;
        const c = [
          coarse[i0],
          coarse[i0 + 1],
          coarse[i0 + 17],
          coarse[i0 + 18],
          coarse[i0 + 289],
          coarse[i0 + 290],
          coarse[i0 + 306],
          coarse[i0 + 307],
        ];
        const nearSurface = Math.min(...c.map(Math.abs)) < band;
        for (let dz = 0; dz < 4; dz++) {
          for (let dy = 0; dy < 4; dy++) {
            let base = ((cz * 4 + dz) * 64 + cy * 4 + dy) * 64 + cx * 4;
            if (nearSurface) {
              for (let dx = 0; dx < 4; dx++) vol[base++] = evalAt(cx * 4 + dx, cy * 4 + dy, cz * 4 + dz);
              continue;
            }
            const fy = dy / 4;
            const fz = dz / 4;
            const v0 = (c[0] * (1 - fy) + c[2] * fy) * (1 - fz) + (c[4] * (1 - fy) + c[6] * fy) * fz;
            const v1 = (c[1] * (1 - fy) + c[3] * fy) * (1 - fz) + (c[5] * (1 - fy) + c[7] * fy) * fz;
            for (let dx = 0; dx < 4; dx++) vol[base++] = v0 + ((v1 - v0) * dx) / 4;
          }
        }
      }
      if (performance.now() > sliceDeadline) await yieldSlice();
    }
  }

  const metrics = computeBaseAndDense(vol);
  const eyeInfo = spec.face
    ? da(vol, [(spec.face[0] - center[0]) * scale, (spec.face[1] - center[1]) * scale, spec.face[2] * scale])
    : da(vol);
  return { mold: spec, vol, ...metrics, ...eyeInfo };
}

export function computeBaseAndDense(vol: Float32Array): { base: number; dense: number } {
  let minY = 64;
  let total = 0;
  let cols = 0;
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      let colCount = 0;
      for (let z = 0; z < 64; z++) {
        if (vol[(z * 64 + y) * 64 + x] < 0) colCount++;
      }
      total += colCount;
      if (colCount) {
        cols++;
        minY = Math.min(minY, y);
      }
    }
  }
  if (!cols) return { base: -1, dense: 1 };
  const h = (2 * VOL_BOUND) / 63;
  const avgThick = (total / cols) * h;
  return {
    base: -1.3 + (minY - 0.5) * h,
    dense: Math.min(2.6, Math.max(1, (1.333 / avgThick) ** 0.85)),
  };
}

export function sampleVolume(vol: Float32Array, x: number, y: number, z: number): number {
  const s = 63 / (2 * VOL_BOUND);
  const cx = Math.min(VOL_BOUND, Math.max(-1.3, x));
  const cy = Math.min(VOL_BOUND, Math.max(-1.3, y));
  const cz = Math.min(VOL_BOUND, Math.max(-1.3, z));
  const gx = Math.min(62.999, (cx + VOL_BOUND) * s);
  const gy = Math.min(62.999, (cy + VOL_BOUND) * s);
  const gz = Math.min(62.999, (cz + VOL_BOUND) * s);
  const ix = gx | 0;
  const iy = gy | 0;
  const iz = gz | 0;
  const fx = gx - ix;
  const fy = gy - iy;
  const fz = gz - iz;
  const idx = (iz * 64 + iy) * 64 + ix;
  const strideZ = 4096;
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  return (
    lerp(
      lerp(lerp(vol[idx], vol[idx + 1], fx), lerp(vol[idx + 64], vol[idx + 65], fx), fy),
      lerp(lerp(vol[idx + strideZ], vol[idx + strideZ + 1], fx), lerp(vol[idx + strideZ + 64], vol[idx + strideZ + 65], fx), fy),
      fz,
    ) + Math.hypot(x - cx, y - cy, z - cz)
  );
}

function probeFrontSpan(vol: Float32Array, x: number, y: number): [number, number] {
  let z = VOL_BOUND;
  let front = NaN;
  let thick = 0;
  while (z > -1.3) {
    if (sampleVolume(vol, x, y, z) < 0) {
      if (Number.isNaN(front)) front = z;
      thick += 0.03;
    } else if (!Number.isNaN(front)) {
      break;
    }
    z -= 0.03;
  }
  return [front, thick];
}

export function da(vol: Float32Array, hint?: Vec3): { eyes: [Vec3, Vec3]; eyeR: number } {
  const tryPair = (cx: number, cy: number, halfSep: number) => {
    const maxR = Math.min(0.105, halfSep * 0.42);
    const [zL, tL] = probeFrontSpan(vol, cx - halfSep, cy);
    const [zR, tR] = probeFrontSpan(vol, cx + halfSep, cy);
    const tMin = Math.min(tL, tR);
    if (!(tMin > 0)) return null;
    const r = Math.min(maxR, tMin * 0.36);
    const depth = (z: number, t: number) => z - Math.min(r + 0.035, t / 2);
    return {
      t: tMin,
      skew: Math.abs(zL - zR),
      r,
      eyes: [
        [cx - halfSep, cy, depth(zL, tL)] as Vec3,
        [cx + halfSep, cy, depth(zR, tR)] as Vec3,
      ] as [Vec3, Vec3],
    };
  };

  if (hint) {
    const h = tryPair(hint[0], hint[1], hint[2]);
    if (h && h.r > 0.04) return { eyes: h.eyes, eyeR: h.r };
  }

  let bestScore = -Infinity;
  let best: { eyes: [Vec3, Vec3]; eyeR: number } = { eyes: DEFAULT_BAKED_MOLD.eyes, eyeR: 0.08 };

  for (let y = -0.8; y <= 1; y += 0.1) {
    for (let x = -0.7; x <= 0.71; x += 0.1) {
      for (const sep of [0.28, 0.23, 0.18, 0.14]) {
        const cand = tryPair(x, y, sep);
        if (!cand || cand.skew > 0.16 || cand.t < 0.2) continue;
        let margin = 1;
        for (const [ex, ey, ez] of cand.eyes) {
          for (const [ox, oy] of [[0.11, 0], [-0.11, 0], [0, 0.12], [0, -0.12]]) {
            margin = Math.min(margin, -sampleVolume(vol, ex + ox, ey + oy, ez));
          }
        }
        if (margin < 0.01) continue;
        const score =
          sep * 1.4 +
          Math.min(margin, 0.14) * 3 +
          Math.min(cand.t, 0.6) * 0.3 -
          Math.abs(y - 0.25) * 0.45 -
          Math.abs(x) * 0.5;
        if (score > bestScore) {
          bestScore = score;
          best = { eyes: cand.eyes, eyeR: cand.r };
        }
      }
    }
  }

  if (bestScore > -Infinity) return best;

  for (let y = -0.8; y <= 1; y += 0.07) {
    for (let x = -0.9; x <= 0.91; x += 0.07) {
      for (const sep of [0.12, 0.095, 0.075]) {
        const cand = tryPair(x, y, sep);
        if (!cand) continue;
        const margin = Math.min(...cand.eyes.map(([ex, ey, ez]) => -sampleVolume(vol, ex, ey, ez)));
        const score =
          Math.min(margin, 0.12) * 4 +
          sep +
          Math.min(cand.t, 0.5) * 0.4 +
          y * 0.12 -
          cand.skew -
          Math.abs(x) * 0.15;
        if (score > bestScore) {
          bestScore = score;
          best = { eyes: cand.eyes, eyeR: Math.min(cand.r, sep * 0.6) };
        }
      }
    }
  }
  return best;
}

export class VolumeAtlas {
  readonly slots: Array<BakedMold | null>;
  readonly used: number[];
  clock = 0;
  texture: WebGLTexture | null = null;

  constructor() {
    this.slots = Array(ATLAS_DIMS[0] * ATLAS_DIMS[1] * ATLAS_DIMS[2]).fill(null);
    this.used = this.slots.map(() => 0);
  }

  init(gl: WebGL2RenderingContext): WebGLTexture | null {
    this.texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_3D, this.texture);
    gl.texStorage3D(
      gl.TEXTURE_3D,
      1,
      gl.R16F,
      64 * ATLAS_DIMS[0],
      64 * ATLAS_DIMS[1],
      64 * ATLAS_DIMS[2],
    );
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) {
      gl.texParameteri(gl.TEXTURE_3D, p, gl.LINEAR);
    }
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) {
      gl.texParameteri(gl.TEXTURE_3D, p, gl.CLAMP_TO_EDGE);
    }
    this.slots.fill(null);
    this.used.fill(0);
    return this.texture;
  }

  slotOf(gl: WebGL2RenderingContext | null, baked: BakedMold, pinnedSlots: Set<number>): number {
    if (!baked.vol || !gl || !this.texture) return -1;
    let slot = this.slots.indexOf(baked);
    if (slot < 0) {
      slot = 0;
      let oldest = Infinity;
      for (let i = 0; i < this.slots.length; i++) {
        if (!pinnedSlots.has(i) && this.used[i] < oldest) {
          oldest = this.used[i];
          slot = i;
        }
      }
      this.slots[slot] = baked;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_3D, this.texture);
      gl.texSubImage3D(
        gl.TEXTURE_3D,
        0,
        (slot & 3) * 64,
        ((slot >> 2) & 3) * 64,
        (slot >> 4) * 64,
        64,
        64,
        64,
        gl.RED,
        gl.FLOAT,
        baked.vol,
      );
    }
    this.used[slot] = ++this.clock;
    return slot;
  }

  dispose(gl: WebGL2RenderingContext | null): void {
    if (gl && this.texture) gl.deleteTexture(this.texture);
    this.texture = null;
    this.slots.fill(null);
    this.used.fill(0);
  }
}
