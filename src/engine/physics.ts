import gsap from 'gsap';
import { BakedMold, sampleVolume, slabSdf, Vec3, VOL_BOUND, WorkMode } from './sdf';

export const CORE_ID = 'jellico';
export const MAX_HELPERS = 6;
export const PHYSICS_DT = 1 / 240;
export const ORBIT_DROP_RADII = [0.085, 0.05, 0.065, 0.036, 0.045] as const;

export const vAdd = (a: Vec3, b: Vec3, s = 1): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const vSub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const vDot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vLen = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
export const vNorm = (a: Vec3): Vec3 => {
  const l = vLen(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const vCross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const vRotZ = (v: Vec3, ang: number, scale = 1): Vec3 => {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [(v[0] * c - v[1] * s) * scale, (v[0] * s + v[1] * c) * scale, v[2] * scale];
};
export const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v));
export const clampAbs = (v: number, lim: number): number => Math.max(-lim, Math.min(lim, v));

// fa in bundle.js
export class SpringAngle {
  x: number;
  hz: number;
  zeta: number;
  v = 0;
  to = 0;

  constructor(x = 0, hz = 2.2, zeta = 0.28) {
    this.x = x;
    this.hz = hz;
    this.zeta = zeta;
  }

  step(dt: number): void {
    const w = this.hz * 6.283;
    this.v += (w * w * (this.to - this.x) - 2 * this.zeta * w * this.v) * dt;
    this.x += this.v * dt;
  }
}

export interface PullTarget {
  at: Vec3;
  to: Vec3;
  grip: number;
}

export interface FlightPath {
  at: (t: number) => Vec3;
  end: number;
  t: number;
  done?: () => void;
}

export interface Bridge {
  a: JellyBody;
  b: JellyBody | null;
  inner: Vec3;
  tip: Vec3;
  ra: number;
  rb: number;
  k: number;
}

export interface DropParticle {
  pos: Vec3;
  vel: Vec3;
  far: number;
  turn: number;
  tilt: number;
  pace: number;
  size: number;
}

export interface Ripple {
  at: Vec3;
  t: number;
  amp: number;
}

export interface PressState {
  at: Vec3;
  r: number;
  depth: number;
  n: Vec3;
}

export interface GrabState {
  body: JellyBody;
  anchor: Vec3;
  normal: Vec3;
  start: Vec3;
  tip: Vec3;
  tipV: Vec3;
  to: Vec3;
  id: number;
  moved: number;
  t: number;
  x: number;
  y: number;
  carry: boolean;
  fling: Vec3;
}

export interface YardBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

// ma in bundle.js
export class JellyBody {
  id: string;
  pos: Vec3 = [0, 0, 0];
  vel: Vec3 = [0, 0, 0];
  home: Vec3 = [0, 0, 0];
  size = 1;
  part = 1;
  hidden = false;
  held: Vec3 | null = null;
  pull: PullTarget | null = null;
  path: FlightPath | null = null;
  off: Vec3 | null = null;
  along = 0;
  fresh = false;
  yaw = new SpringAngle(0, 1.6, 0.35);
  pitch = new SpringAngle(0, 2, 0.3);
  roll = new SpringAngle(0, 2.1, 0.22);
  spin = 0;
  twirl = 0;
  wave = 0;
  look: [number, number] = [0, 0];
  lookTo: [number, number] = [0, 0];
  blink = 0;
  happy = 0;
  open = 1;
  blinkIn = 1 + Math.random() * 3;
  from: BakedMold;
  to: BakedMold;
  fromSlot = -1;
  toSlot = -1;
  morph = 1;
  round = 0;
  work: WorkMode = 'hop';
  busy = 0;
  fizz = 0;
  flavour = 'strawberry';
  clear: Vec3 = [1, 1, 1];
  sca: Vec3 = [1, 1, 1];
  goo = 0.001;
  glow = 0;
  a = new Float32Array(9);
  av = new Float32Array(9);
  q = new Float32Array(18);
  qv = new Float32Array(18);
  bub = new Float32Array(32);
  bubAge = new Float32Array(8);
  phase = Math.random() * 6;
  t = 0;
  m = new Float32Array(9);
  mi = new Float32Array(9);
  rot = new Float32Array(9);
  at: Vec3 = [0, 0, 0];
  reach = 1;
  tight = 1;

  constructor(id: string, mold: BakedMold) {
    this.id = id;
    this.from = this.to = mold;
    for (let i = 0; i < 8; i++) this.newBubble(i, true);
  }

  get base(): number {
    return this.from.base + (this.to.base - this.from.base) * Math.min(1, Math.max(0, this.morph));
  }

  get scale(): number {
    return Math.max(this.size * this.part, 0.001);
  }

  knock(at: Vec3, dir: Vec3, mult = 1): void {
    const { av, qv } = this;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) av[i * 3 + j] += dir[i] * at[j] * 1.5 * mult;
      const o = dir[i] * 1.3 * mult;
      const row = i * 6;
      qv[row] += o * (at[0] * at[0] - 0.2);
      qv[row + 1] += o * (at[1] * at[1] - 0.2);
      qv[row + 2] += o * (at[2] * at[2] - 0.2);
      qv[row + 3] += o * at[0] * at[1];
      qv[row + 4] += o * at[1] * at[2];
      qv[row + 5] += o * at[2] * at[0];
    }
  }

  squash(amount: number): void {
    this.av[4] -= amount;
    this.av[0] += amount * 0.5;
    this.av[8] += amount * 0.5;
    this.qv[7] -= amount * 0.25;
  }

  shiver(amount: number): void {
    const s = amount * 0.5;
    for (let i = 0; i < 9; i++) this.av[i] += (Math.random() - 0.5) * s;
    for (let i = 0; i < 18; i++) this.qv[i] += (Math.random() - 0.5) * s * 0.8;
  }

  fly(end: number, at: (t: number) => Vec3): Promise<void> {
    return new Promise((resolve) => {
      this.held = null;
      this.path?.done?.();
      this.path = { at, end, t: 0, done: resolve };
    });
  }

  step(dt: number, softness: number, calm: boolean): void {
    this.t += dt;
    const { a, av, q, qv, pos, vel } = this;
    const sc = this.scale;
    const omega = ((2 + 2.2 * softness) / Math.max(sc, 0.2) ** 0.45) * 6.283;
    const zeta = calm ? 0.45 : 0.15 + 0.08 * softness;
    const prevVel: Vec3 = [vel[0], vel[1], vel[2]];
    const path = this.path;

    if (path) {
      path.t += dt;
      const nextPos = path.at(Math.min(path.t, path.end));
      for (let i = 0; i < 3; i++) {
        vel[i] = (nextPos[i] - pos[i]) / dt;
        pos[i] = nextPos[i];
      }
      if (path.t >= path.end) {
        this.path = null;
        path.done?.();
      }
    } else {
      const tp = this.t + this.phase;
      const bobScale = calm || this.held ? 0 : sc;
      const target = this.held ?? this.home;
      const stiff = this.held ? 320 : 64;
      const damp = this.held ? 30 : 10.5;
      const bob: Vec3 = [
        0.024 * Math.sin(tp * 0.83),
        0.05 * Math.sin(tp * 1.35) + 0.018 * Math.sin(tp * 2.3),
        0,
      ];
      for (let i = 0; i < 3; i++) {
        let f = (target[i] + bob[i] * bobScale - pos[i]) * stiff - (vel[i] - (i ? 0 : this.along)) * damp;
        if (this.pull) f += (this.pull.to[i] - this.pull.at[i]) * this.pull.grip * 14;
        vel[i] += f * dt;
        pos[i] += vel[i] * dt;
      }
    }

    const speed = Math.hypot(vel[0], vel[1], vel[2]);
    const stretchK = Math.min(speed * 0.05, 0.42) * 144 * dt;
    for (let i = 0; i < 3; i++) {
      const acc = clampAbs((vel[i] - prevVel[i]) / dt, 60) * 0.95 * dt;
      for (let j = 0; j < 3; j++) {
        if (j !== i) qv[i * 6 + j] -= acc;
        if (speed > 0.1) av[i * 3 + j] += ((vel[i] * vel[j]) / (speed * speed) - (i === j ? 1 / 3 : 0)) * stretchK;
      }
    }

    if (this.pull) {
      const pullVec: Vec3 = [
        this.pull.to[0] - this.pull.at[0],
        this.pull.to[1] - this.pull.at[1],
        this.pull.to[2] - this.pull.at[2],
      ];
      const local = this.toRound(this.pull.at);
      const gain = (omega * omega * 0.5 * this.pull.grip * dt) / sc;
      const pullLen = Math.hypot(pullVec[0], pullVec[1], pullVec[2]);
      const cap = pullLen > 1.1 * sc ? (1.1 * sc) / pullLen : 1;
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) av[i * 3 + j] += pullVec[i] * cap * local[j] * gain;
        qv[i * 6 + 1] += pullVec[i] * cap * local[1] * local[1] * gain * 0.4;
      }
    }

    const breath = calm ? 0 : 0.014 * Math.sin(this.t * 1.9);
    const linDamp = 2 * zeta * omega * (this.pull ? 4 : 1);
    for (let i = 0; i < 9; i++) {
      const rest = i === 4 ? breath : i === 0 || i === 8 ? -breath * 0.5 : 0;
      av[i] += (omega * omega * (rest - a[i]) - linDamp * av[i]) * dt;
    }

    const qOmega = omega * 1.5;
    const qDamp = 2 * zeta * 1.3 * qOmega * (this.pull ? 3 : 1);
    for (let i = 0; i < 18; i++) {
      qv[i] += (-qOmega * qOmega * q[i] - qDamp * qv[i]) * dt;
      q[i] += qv[i] * dt;
      if (Math.abs(q[i]) > 0.24) {
        q[i] = Math.sign(q[i]) * 0.24;
        qv[i] *= -0.2;
      }
    }

    const trAv = (av[0] + av[4] + av[8]) * 0.2;
    av[0] -= trAv;
    av[4] -= trAv;
    av[8] -= trAv;

    for (let i = 0; i < 9; i++) {
      a[i] += av[i] * dt;
      const lim = i % 4 === 0 ? (a[i] < 0 ? 0.5 : 0.7) : 0.62;
      if (Math.abs(a[i]) > lim) {
        a[i] = Math.sign(a[i]) * lim;
        av[i] *= -0.25;
      }
    }

    const trA = (a[0] + a[4] + a[8]) * 0.12;
    a[0] -= trA;
    a[4] -= trA;
    a[8] -= trA;

    this.move(dt, calm);
  }

  // 6 work animation loops (scan, scribble, spin, rock, pump, hop) + gaze & blinking
  move(dt: number, calm: boolean): void {
    const tp = this.t + this.phase;
    const busy = calm ? 0 : this.busy;
    const idle = calm ? 0 : 1 - busy;
    let yawTo = -0.24 + this.look[0] * 0.24 + Math.sin(tp * 0.7) * 0.26 * idle;
    let pitchTo = -this.look[1] * 0.1 + Math.sin(tp * 0.91 + 1) * 0.07 * idle;
    let rollTo = Math.sin(tp * 0.77) * 0.07 * idle;

    rollTo -= clampAbs(this.vel[0] * 0.055, 0.4);
    pitchTo += clampAbs(this.vel[1] * 0.03, 0.25);

    if (busy > 0) {
      switch (this.work) {
        case 'scan':
          yawTo += Math.sin(tp * 1.7) * 0.5 * busy;
          rollTo += Math.sin(tp * 1.7 + 0.6) * 0.2 * busy;
          break;
        case 'scribble':
          rollTo += (Math.sin(tp * 11) * 0.09 + Math.sin(tp * 2.1) * 0.14) * busy;
          pitchTo += Math.sin(tp * 7.3) * 0.06 * busy;
          break;
        case 'spin':
          this.spin += dt * 1.5 * busy;
          break;
        case 'rock':
          rollTo += Math.sin(tp * 3) * 0.17 * busy;
          yawTo += Math.sin(tp * 1.5) * 0.2 * busy;
          break;
        case 'pump':
          if (Math.sin(tp * 5.4) > 0.995) this.squash(1.5 * busy);
          break;
        case 'hop':
          rollTo += Math.sin(tp * 2.7) * 0.09 * busy;
          break;
      }
    }

    if (busy > 0 && !this.held && !this.pull && this.work !== 'pump' && Math.sin(tp * 2.7) > 0.9995) {
      this.squash(1.3 * busy);
    }

    this.yaw.to = yawTo;
    this.pitch.to = pitchTo;
    this.roll.to = rollTo;
    this.yaw.step(dt);
    this.pitch.step(dt);
    this.roll.step(dt);

    if (busy <= 0 && this.spin) {
      const target = Math.round(this.spin / 6.283) * 6.283;
      this.spin += (target - this.spin) * Math.min(1, dt * 5);
      if (Math.abs(target - this.spin) < 0.002) this.spin = 0;
    }

    for (const i of [0, 1] as const) {
      this.look[i] += (this.lookTo[i] - this.look[i]) * Math.min(1, dt * 7);
    }

    this.blinkIn -= dt;
    if (this.blinkIn < 0) {
      this.blink = Math.min(1, this.blink + dt * 12);
      if (this.blinkIn < -0.12) this.blinkIn = Math.random() < 0.2 ? 0.16 : 2 + Math.random() * 4;
    } else {
      this.blink = Math.max(0, this.blink - dt * 9);
    }
  }

  newBubble(idx: number, init = false): void {
    const baked = this.morph > 0.5 ? this.to : this.from;
    for (let attempt = 0; attempt < 8; attempt++) {
      const x = (Math.random() * 2 - 1) * 0.8;
      const y = init ? (Math.random() * 2 - 1) * 0.8 : baked.base + 0.15 + Math.random() * 0.4;
      const z = (Math.random() * 2 - 1) * 0.4;
      const d = baked.vol ? sampleVolume(baked.vol, x, y, z) : slabSdf(x, y, z, 0);
      if (d < -0.14) {
        this.bub.set([x, y, z, 0.012 + Math.random() ** 3 * 0.034], idx * 4);
        this.bubAge[idx] = init ? 1 : 0;
        return;
      }
    }
    this.bub[idx * 4 + 3] = 0;
    this.bubAge[idx] = 0;
  }

  bubbles(dt: number): void {
    const baked = this.morph > 0.5 ? this.to : this.from;
    for (let i = 0; i < 8; i++) {
      const o = i * 4;
      this.bubAge[i] = Math.min(1, this.bubAge[i] + dt * 3);
      if (this.fizz > 0.01) {
        this.bub[o + 1] += dt * this.fizz * (0.5 + 9 * this.bub[o + 3]);
        this.bub[o] += Math.sin(this.t * 6 + i) * dt * 0.05 * this.fizz;
      }
      const d = baked.vol
        ? sampleVolume(baked.vol, this.bub[o], this.bub[o + 1], this.bub[o + 2])
        : slabSdf(this.bub[o], this.bub[o + 1], this.bub[o + 2], 0);
      if ((d > -0.07 || this.bub[o + 3] === 0) && (this.fizz > 0.01 || Math.random() < dt)) {
        this.newBubble(i);
      }
    }
  }

  bubbleSize(idx: number): number {
    return this.bub[idx * 4 + 3] * this.bubAge[idx] * (1 - 0.9 * this.round);
  }

  settle(): void {
    const { a, m, mi, rot, q } = this;
    const sc = this.scale;
    for (let i = 0; i < 9; i++) m[i] = a[i] + (i % 4 === 0 ? 1 : 0);
    let det =
      m[0] * (m[4] * m[8] - m[5] * m[7]) -
      m[1] * (m[3] * m[8] - m[5] * m[6]) +
      m[2] * (m[3] * m[7] - m[4] * m[6]);
    det = Math.max(det, 0.2);
    const invCbrt = 1 / Math.cbrt(det);
    for (let i = 0; i < 9; i++) m[i] *= invCbrt;

    mi[0] = m[4] * m[8] - m[5] * m[7];
    mi[1] = m[2] * m[7] - m[1] * m[8];
    mi[2] = m[1] * m[5] - m[2] * m[4];
    mi[3] = m[5] * m[6] - m[3] * m[8];
    mi[4] = m[0] * m[8] - m[2] * m[6];
    mi[5] = m[2] * m[3] - m[0] * m[5];
    mi[6] = m[3] * m[7] - m[4] * m[6];
    mi[7] = m[1] * m[6] - m[0] * m[7];
    mi[8] = m[0] * m[4] - m[1] * m[3];

    const y = this.yaw.x + this.spin + this.twirl;
    const p = this.pitch.x;
    const r = this.roll.x;
    const cy = Math.cos(y), sy = Math.sin(y);
    const cp = Math.cos(p), sp = Math.sin(p);
    const cr = Math.cos(r), sr = Math.sin(r);

    rot.set([
      cr * cy - sr * sp * sy, -sr * cp, cr * sy + sr * sp * cy,
      sr * cy + cr * sp * sy, cr * cp, sr * sy - cr * sp * cy,
      -cp * sy, sp, cp * cy,
    ]);
    this.at = [this.pos[0], this.pos[1], this.pos[2]];

    let eig: Vec3 = [0.5, 0.7, 0.5];
    let sv = 1;
    for (let it = 0; it < 5; it++) {
      const u: Vec3 = [
        mi[0] * eig[0] + mi[1] * eig[1] + mi[2] * eig[2],
        mi[3] * eig[0] + mi[4] * eig[1] + mi[5] * eig[2],
        mi[6] * eig[0] + mi[7] * eig[1] + mi[8] * eig[2],
      ];
      const v: Vec3 = [
        mi[0] * u[0] + mi[3] * u[1] + mi[6] * u[2],
        mi[1] * u[0] + mi[4] * u[1] + mi[7] * u[2],
        mi[2] * u[0] + mi[5] * u[1] + mi[8] * u[2],
      ];
      const l = Math.hypot(v[0], v[1], v[2]) || 1;
      sv = Math.sqrt(l);
      eig = [v[0] / l, v[1] / l, v[2] / l];
    }

    let qNorm = 0;
    for (let i = 0; i < 18; i++) qNorm += q[i] * q[i];
    qNorm = Math.sqrt(qNorm);
    this.tight = (sc / sv) * Math.max(0.45, 1 - 0.9 * qNorm);

    let aNorm = 0;
    for (let i = 0; i < 9; i++) aNorm += a[i] * a[i];
    this.reach = sc * ((this.from.vol || this.to.vol ? 1.46 : 1.08) + Math.sqrt(aNorm) + qNorm * 0.9);
  }

  bend(v: Vec3): Vec3 {
    const { m, q } = this;
    const d = Math.max(1, vLen(v) / VOL_BOUND);
    const x = v[0] / d;
    const y = v[1] / d;
    const z = v[2] / d;
    const out: Vec3 = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      const k = i * 6;
      out[i] =
        m[i * 3] * v[0] +
        m[i * 3 + 1] * v[1] +
        m[i * 3 + 2] * v[2] +
        q[k] * x * x +
        q[k + 1] * y * y +
        q[k + 2] * z * z +
        q[k + 3] * x * y +
        q[k + 4] * y * z +
        q[k + 5] * z * x;
    }
    return out;
  }

  toRound(p: Vec3): Vec3 {
    const { mi, q, at } = this;
    const sc = this.scale;
    const dx = (p[0] - at[0]) / sc;
    const dy = (p[1] - at[1]) / sc;
    const dz = (p[2] - at[2]) / sc;
    const r: Vec3 = [
      mi[0] * dx + mi[1] * dy + mi[2] * dz,
      mi[3] * dx + mi[4] * dy + mi[5] * dz,
      mi[6] * dx + mi[7] * dy + mi[8] * dz,
    ];
    const d = Math.max(1, vLen(r) / VOL_BOUND);
    const x = r[0] / d;
    const y = r[1] / d;
    const z = r[2] / d;
    const b: Vec3 = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      const k = i * 6;
      b[i] =
        q[k] * x * x +
        q[k + 1] * y * y +
        q[k + 2] * z * z +
        q[k + 3] * x * y +
        q[k + 4] * y * z +
        q[k + 5] * z * x;
    }
    return [
      r[0] - (mi[0] * b[0] + mi[1] * b[1] + mi[2] * b[2]),
      r[1] - (mi[3] * b[0] + mi[4] * b[1] + mi[5] * b[2]),
      r[2] - (mi[6] * b[0] + mi[7] * b[1] + mi[8] * b[2]),
    ];
  }

  toCast(v: Vec3): Vec3 {
    const r = this.rot;
    return [
      r[0] * v[0] + r[3] * v[1] + r[6] * v[2],
      r[1] * v[0] + r[4] * v[1] + r[7] * v[2],
      r[2] * v[0] + r[5] * v[1] + r[8] * v[2],
    ];
  }

  fromCast(v: Vec3): Vec3 {
    const r = this.rot;
    return [
      r[0] * v[0] + r[1] * v[1] + r[2] * v[2],
      r[3] * v[0] + r[4] * v[1] + r[5] * v[2],
      r[6] * v[0] + r[7] * v[1] + r[8] * v[2],
    ];
  }

  toWorld(v: Vec3): Vec3 {
    const b = this.bend(this.fromCast(v));
    const sc = this.scale;
    return [this.at[0] + sc * b[0], this.at[1] + sc * b[1], this.at[2] + sc * b[2]];
  }

  distance(p: Vec3): number {
    const x = this.toCast(this.toRound(p));
    const evalMold = (b: BakedMold) => (b.vol ? sampleVolume(b.vol, x[0], x[1], x[2]) : slabSdf(x[0], x[1], x[2], this.wave));
    const m = this.morph;
    const d = m <= 0 ? evalMold(this.from) : m >= 1 ? evalMold(this.to) : evalMold(this.from) * (1 - m) + evalMold(this.to) * m;
    return d * this.tight;
  }

  eyes(): { at: [Vec3, Vec3]; r: number } {
    const m = clamp(this.morph);
    const t = m * m * (3 - 2 * m);
    const lx = this.look[0] * 0.05;
    const ly = this.look[1] * 0.05;
    const eyeAt = (i: 0 | 1): Vec3 => {
      const a = this.from.eyes[i];
      const b = this.to.eyes[i];
      return this.fromCast([a[0] + (b[0] - a[0]) * t + lx, a[1] + (b[1] - a[1]) * t + ly, a[2] + (b[2] - a[2]) * t]);
    };
    return {
      at: [eyeAt(0), eyeAt(1)],
      r: (this.from.eyeR + (this.to.eyeR - this.from.eyeR) * t) * this.open,
    };
  }
}

export function createStrand(
  bridges: Bridge[],
  maxDropsCount: number,
  a: JellyBody,
  b: JellyBody | null,
  ra: number,
  rb: number,
  dur: number,
  onSnap: (bridge: Bridge) => void,
): Bridge | null {
  if (bridges.length >= 14 - maxDropsCount) return null;
  const bridge: Bridge = { a, b, inner: a.at, tip: b ? b.at : a.at, ra, rb, k: 0.24 };
  bridges.push(bridge);
  gsap.to(bridge, {
    ra: 0.012,
    rb: 0.012,
    k: 0.05,
    duration: dur,
    ease: 'power2.in',
    onComplete: () => onSnap(bridge),
  });
  return bridge;
}

export function jostleBodies(
  bodies: JellyBody[],
  core: JellyBody,
  leaving: Map<JellyBody, Promise<void>>,
  yard: YardBounds,
  worldFn: (x: number, y: number, z: number) => Vec3,
  unit: number,
  dt: number,
): void {
  const pieces = bodies.filter((b) => b.off && !b.held && !leaving.has(b));
  if (!pieces.length) return;
  const [minX, maxY] = worldFn(yard.left, yard.top, 0.55);
  const [maxX, minY] = worldFn(yard.right, yard.bottom, 0.55);
  const rate = Math.min(1, dt * 5);

  for (const b of pieces) {
    if (!b.off) continue;
    for (const other of [core, ...pieces]) {
      if (other === b) continue;
      const ref = other === core ? ([0, 0, 0] as Vec3) : other.off!;
      const dx = b.off[0] - ref[0] || 0.01;
      const dy = b.off[1] - ref[1] || 0.01;
      const dist = Math.hypot(dx, dy);
      const minDist = (other === core ? core.scale * 0.86 : other.scale) + b.scale * 1.04 - dist;
      if (minDist > 0) {
        b.off[0] += (dx / dist) * minDist * rate;
        b.off[1] += (dy / dist) * minDist * rate;
      }
    }
    const pad = b.scale * 1.04;
    const x = clamp(core.home[0] + b.off[0], Math.min(minX + pad, 0), Math.max(maxX - pad, 0));
    const yLo = minY + pad + 46 / unit;
    const yHi = maxY - b.scale * 1.2;
    const y = clamp(core.home[1] + b.off[1], Math.min(yLo, yHi), yHi);
    b.off[0] += (x - core.home[0] - b.off[0]) * rate * 2;
    b.off[1] += (y - core.home[1] - b.off[1]) * rate * 2;
  }
}

export function letGoBody(
  body: JellyBody,
  core: JellyBody,
  fling: Vec3,
  onReturned: (id: string) => void,
): void {
  body.held = null;
  const dx = body.pos[0] - core.pos[0];
  const dy = body.pos[1] - core.pos[1];
  if (Math.hypot(dx, dy) < core.scale * 0.6) {
    onReturned(body.id);
  } else {
    body.off = [
      body.pos[0] - core.home[0] + clamp(fling[0] * 0.06, -0.6, 0.6),
      body.pos[1] - core.home[1] + clamp(fling[1] * 0.06, -0.6, 0.6),
      0.55,
    ];
    body.vel = [clamp(fling[0] * 0.3, -3, 3), clamp(fling[1] * 0.3, -3, 3), 0];
  }
}

export function stepDrops(
  drops: DropParticle[],
  core: JellyBody,
  floorY: number,
  dt: number,
  calm: boolean,
  time: number,
): void {
  const sc = core.scale;
  const t = calm ? 0 : time;
  for (const d of drops) {
    const ang = d.turn + t * d.pace;
    const r = d.far * sc;
    const cx = Math.cos(ang) * r;
    const cy = Math.sin(ang) * r * 0.82;
    const target: Vec3 = [
      core.pos[0] + cx,
      Math.max(core.pos[1] + cy * Math.cos(d.tilt), floorY),
      core.pos[2] + cy * Math.sin(d.tilt) + 0.1,
    ];
    for (let i = 0; i < 3; i++) {
      d.vel[i] += ((target[i] - d.pos[i]) * 22 - d.vel[i] * 6.2) * dt;
      d.pos[i] += d.vel[i] * dt;
    }
  }
}

export function stepRipples(ripples: Ripple[], dt: number): Ripple[] {
  for (const r of ripples) r.t += dt;
  return ripples.filter((r) => r.t < 1.3);
}

export function applyTick(body: JellyBody): void {
  body.knock([(Math.random() - 0.5) * 0.6, -0.5, 0.7], [(Math.random() - 0.5) * 0.35, 0.4, 0.1], 0.7);
}

export function applyHopUp(body: JellyBody): boolean {
  if (body.path || body.held) return false;
  body.vel[1] += 3.2 * Math.max(body.scale, 0.5);
  body.squash(-2);
  return true;
}

export function applySquash(body: JellyBody, amount: number): void {
  body.squash(amount);
}
