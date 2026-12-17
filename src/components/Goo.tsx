import { useEffect, useId, useRef } from 'react';
import gsap from 'gsap';

const POINT_SPACING = 13;

export interface GooEngine {
  poke(x: number, y: number, impulse: number, radius?: number): void;
  sag(amount: number): void;
  shake(amount: number): void;
  readonly element: HTMLElement;
}

const activeEngines = new Set<Xo>();

export const GooController = {
  sag(amount: number): void {
    for (const engine of activeEngines) {
      if (engine.element.matches('.nav')) {
        engine.sag(amount);
      }
    }
  },
  shake(target: Element | null, amount: number): void {
    if (!target) return;
    for (const engine of activeEngines) {
      if (engine.element === target) {
        engine.shake(amount);
      }
    }
  },
};

class Xo implements GooEngine {
  private readonly most: number;
  private n = 0;
  private w = 0;
  private h = 0;
  private still = 0;
  private awake = false;

  private x = new Float32Array(0);
  private y = this.x;
  private nx = this.x;
  private ny = this.x;
  private u = this.x;
  private v = this.x;

  private top: [number, number] = [0, 0];
  private low: [number, number] = [0, 0];
  private ptr = { x: -999, y: -999, vx: 0, vy: 0, over: false };

  private readonly ro: ResizeObserver;
  private readonly host: HTMLElement;
  private readonly paths: SVGPathElement[];
  private readonly glints: SVGPathElement[];
  private readonly glow: SVGPathElement | null;

  constructor(svg: SVGSVGElement, most = Infinity) {
    this.most = most;
    this.host = svg.parentElement!;
    this.paths = Array.from(svg.querySelectorAll<SVGPathElement>('.edge'));
    this.glints = Array.from(svg.querySelectorAll<SVGPathElement>('.glint'));
    this.glow = svg.querySelector<SVGPathElement>('.glow');

    this.ro = new ResizeObserver(() => this.lay());
    this.ro.observe(this.host);

    this.host.addEventListener('pointerdown', this.press);
    this.host.addEventListener('pointerleave', this.leave);
    window.addEventListener('pointermove', this.move, { passive: true });

    activeEngines.add(this);
    this.lay();
  }

  get element(): HTMLElement {
    return this.host;
  }

  destroy(): void {
    this.ro.disconnect();
    activeEngines.delete(this);
    gsap.ticker.remove(this.step);
    this.host.removeEventListener('pointerdown', this.press);
    this.host.removeEventListener('pointerleave', this.leave);
    window.removeEventListener('pointermove', this.move);
  }

  private lay(): void {
    const w = this.host.offsetWidth;
    const h = this.host.offsetHeight;
    if (!w || !h || (w === this.w && h === this.h)) return;

    this.w = w;
    this.h = h;

    const r = Math.min(w, h, this.most * 2) / 2;
    const straightW = w - 2 * r;
    const straightH = h - 2 * r;
    const arc = (Math.PI * r) / 2;
    const segs = [straightW, arc, straightH, arc, straightW, arc, straightH, arc];
    const perim = segs.reduce((sum, len) => sum + len, 0);
    const count = Math.max(16, Math.round(perim / POINT_SPACING));

    const alloc = () => new Float32Array(count);
    const prevU = this.n === count ? this.u : null;

    this.n = count;
    this.x = alloc();
    this.y = alloc();
    this.nx = alloc();
    this.ny = alloc();
    this.u = prevU ?? alloc();
    this.v = alloc();

    const setArc = (idx: number, cx: number, cy: number, angle: number) => {
      this.nx[idx] = Math.cos(angle);
      this.ny[idx] = Math.sin(angle);
      this.x[idx] = cx + r * this.nx[idx];
      this.y[idx] = cy + r * this.ny[idx];
    };

    const setEdge = (idx: number, px: number, py: number, nx: number, ny: number) => {
      this.x[idx] = px;
      this.y[idx] = py;
      this.nx[idx] = nx;
      this.ny[idx] = ny;
    };

    for (let i = 0; i < count; i++) {
      let dist = (i / count) * perim;
      let seg = 0;
      while (seg < 7 && dist > segs[seg]) {
        dist -= segs[seg++];
      }
      const angle = arc ? (dist / arc) * (Math.PI / 2) : 0;

      if (seg === 0) setEdge(i, r + dist, 0, 0, -1);
      else if (seg === 1) setArc(i, w - r, r, angle - Math.PI / 2);
      else if (seg === 2) setEdge(i, w, r + dist, 1, 0);
      else if (seg === 3) setArc(i, w - r, h - r, angle);
      else if (seg === 4) setEdge(i, w - r - dist, h, 0, 1);
      else if (seg === 5) setArc(i, r, h - r, angle + Math.PI / 2);
      else if (seg === 6) setEdge(i, 0, h - r - dist, -1, 0);
      else setArc(i, r, r, angle + Math.PI);
    }

    const indexAt = (dist: number) => Math.round((dist / perim) * count);
    const lowOffset = straightW > 300 ? 0.34 : 0.04;

    this.top = [-indexAt(arc * 0.76), indexAt(Math.min(straightW * 0.46, 170))];
    this.low = [
      indexAt(straightW + arc * 2 + straightH + straightW * lowOffset),
      indexAt(
        straightW +
          arc * 2 +
          straightH +
          straightW * lowOffset +
          Math.min(straightW * 0.56, 230),
      ),
    ];

    this.draw();
  }

  private local(e: PointerEvent): [number, number] {
    const rect = this.host.getBoundingClientRect();
    return [
      (e.clientX - rect.left) * (this.w / (rect.width || 1)),
      (e.clientY - rect.top) * (this.h / (rect.height || 1)),
    ];
  }

  private move = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    const p = this.ptr;
    const [lx, ly] = this.local(e);
    if (lx > -40 && ly > -40 && lx < this.w + 40 && ly < this.h + 40) {
      if (p.x > -900) {
        p.vx = lx - p.x;
        p.vy = ly - p.y;
      }
      p.x = lx;
      p.y = ly;
      p.over = true;
      this.wake();
    } else {
      p.over = false;
      p.x = -999;
      p.y = -999;
    }
  };

  private leave = (): void => {
    this.ptr.over = false;
    this.wake();
  };

  private press = (e: PointerEvent): void => {
    const [lx, ly] = this.local(e);
    this.poke(lx, ly, -230);
  };

  poke(x: number, y: number, impulse: number, radius = 34): void {
    const denom = 2 * radius * radius;
    for (let i = 0; i < this.n; i++) {
      const dx = this.x[i] - x;
      const dy = this.y[i] - y;
      this.v[i] += impulse * Math.exp(-(dx * dx + dy * dy) / denom);
    }
    this.wake();
  }

  shake(amount: number): void {
    for (let i = 0; i < this.n; i++) {
      this.v[i] +=
        amount *
        Math.sin((i / this.n) * Math.PI * 6) *
        (0.6 + Math.random() * 0.6);
    }
    this.wake();
  }

  sag(amount: number): void {
    if (!this.w) return;
    for (let i = 0; i < this.n; i++) {
      this.v[i] +=
        amount * this.ny[i] * Math.sin((Math.PI * this.x[i]) / this.w);
    }
    this.wake();
  }

  private wake(): void {
    this.still = 0;
    if (
      this.n &&
      !this.awake &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      this.awake = true;
      gsap.ticker.add(this.step);
    }
  }

  private step = (_time: number, deltaMs: number): void => {
    const { n, u, v, x, y, nx, ny, ptr } = this;
    const substeps = Math.min(5, Math.max(1, Math.round(deltaMs / 8.3)));
    const dt = 1 / 120;
    let energy = 0;

    for (let s = 0; s < substeps; s++) {
      for (let i = 0; i < n; i++) {
        const prev = i ? i - 1 : n - 1;
        const next = i < n - 1 ? i + 1 : 0;
        let acc =
          -460 * u[i] + 1500 * (u[prev] + u[next] - 2 * u[i]) - 8.5 * v[i];

        if (ptr.over) {
          const dx = x[i] - ptr.x;
          const dy = y[i] - ptr.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 9000) {
            const falloff = Math.exp(-d2 / 1500);
            acc += falloff * (1900 + 60 * (ptr.vx * nx[i] + ptr.vy * ny[i]));
          }
        }
        v[i] += acc * dt;
      }

      const maxDisp = this.h * 0.3;
      for (let i = 0; i < n; i++) {
        u[i] = Math.max(-maxDisp, Math.min(maxDisp, u[i] + v[i] * dt));
      }
    }

    ptr.vx *= 0.7;
    ptr.vy *= 0.7;

    for (let i = 0; i < n; i++) {
      energy = Math.max(
        energy,
        Math.abs(v[i]) + (ptr.over ? 0 : Math.abs(u[i]) * 8),
      );
    }

    this.draw();

    if (energy < 1.2 && ++this.still > 12) {
      this.awake = false;
      gsap.ticker.remove(this.step);
    }
  };

  private line(from: number, to: number, inset: number, closed: boolean): string {
    const { n, x, y, nx, ny, u } = this;
    const fmt = (val: number) => val.toFixed(1);
    const px = (idx: number) => {
      const k = ((idx % n) + n) % n;
      return x[k] + nx[k] * (u[k] - inset);
    };
    const py = (idx: number) => {
      const k = ((idx % n) + n) % n;
      return y[k] + ny[k] * (u[k] - inset);
    };

    let d = closed
      ? `M${fmt((px(from) + px(from - 1)) / 2)} ${fmt((py(from) + py(from - 1)) / 2)}`
      : `M${fmt(px(from))} ${fmt(py(from))}`;

    for (let i = from; i < to; i++) {
      d += `Q${fmt(px(i))} ${fmt(py(i))} ${fmt((px(i) + px(i + 1)) / 2)} ${fmt((py(i) + py(i + 1)) / 2)}`;
    }

    return closed ? `${d}Z` : d;
  }

  private draw(): void {
    const hull = this.line(0, this.n, 0, true);
    const inset = Math.min(10, this.h * 0.16);
    const [topStart, topEnd] = this.top;

    for (const path of this.paths) {
      path.setAttribute('d', hull);
    }

    const split = topStart + Math.round((topEnd - topStart) * 0.84);
    this.glints[0]?.setAttribute('d', this.line(topStart, split, inset, false));
    this.glints[1]?.setAttribute(
      'd',
      this.line(Math.max(split + 1, topEnd - 1), topEnd + 1, inset, false),
    );
    this.glow?.setAttribute(
      'd',
      this.line(
        this.low[0],
        Math.max(this.low[1], this.low[0] + 1),
        inset * 0.8,
        false,
      ),
    );
  }
}

export interface GooProps {
  dark?: boolean;
  most?: number;
  onEngine?: (xo: GooEngine | null) => void;
}

export function Goo({ dark = false, most, onEngine }: GooProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const onEngineRef = useRef(onEngine);
  onEngineRef.current = onEngine;
  const uid = useId();

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !svg.parentElement) return;
    const engine = new Xo(svg, most);
    onEngineRef.current?.(engine);
    return () => {
      onEngineRef.current?.(null);
      engine.destroy();
    };
  }, [most]);

  return (
    <svg
      ref={svgRef}
      className={dark ? 'goo dark' : 'goo'}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="s0" />
          <stop offset=".55" className="s1" />
          <stop offset="1" className="s2" />
        </linearGradient>
        <clipPath id={`${uid}c`}>
          <path className="edge" />
        </clipPath>
      </defs>
      <path className="edge flesh" fill={`url(#${uid}g)`} />
      <g clipPath={`url(#${uid}c)`}>
        <path className="edge rim wide" />
        <path className="edge rim" />
      </g>
      <path className="glow" />
      <path className="glint" />
      <path className="glint" />
    </svg>
  );
}
