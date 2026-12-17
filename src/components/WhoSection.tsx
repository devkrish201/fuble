import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import gsap from 'gsap';
import { Goo } from './Goo';
import {
  ROLES,
  articleFor,
  spokenRole,
  type CuratedRole,
  type ResolvedRole,
} from '../data/roles';
import { resolveMold } from '../engine/sdf';
import type { JellyStage, RoleItem } from '../engine/stage';

const COUNT = ROLES.length;
const AUTO_ADVANCE_MS = 2600;
const TURN_SETTLE_MS = 160;
const { clamp, interpolate, wrap } = gsap.utils;

export interface SpotCenter {
  x: number;
  y: number;
  wide: number;
  push?: number;
}

export interface WhoSectionProps {
  reel: WhoReel;
  role: ResolvedRole;
  out?: 'row' | 'team' | null;
  active?: boolean;
  auto?: boolean;
  broken?: boolean;
  onHop?: () => void;
  onSelectFallback?: (role: CuratedRole) => void;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function roleAt(index: number): CuratedRole {
  return ROLES[wrap(0, COUNT, index)] ?? ROLES[0];
}

function rowId(offset: number): string {
  return offset ? `row${offset}` : 'jellico';
}

export class WhoReel {
  pos = 0;
  step = 1;
  list: HTMLUListElement | null = null;
  onTurn: (role: CuratedRole) => void = () => {};
  sides = 2;
  far = 0.78;
  middle = 0;
  told = 0;
  since = 0;
  was = 0;
  then = 0;
  laid = '';
  to = 0;
  tween: gsap.core.Tween | null = null;

  start(role: ResolvedRole): void {
    this.tween?.kill();
    const idx = Math.max(
      ROLES.findIndex((r) => r.word === role.word),
      0,
    );
    this.pos = this.was = this.to = this.middle = this.told = idx;
  }

  others(): RoleItem[] {
    this.sides = window.innerWidth < 700 ? 1 : 2;
    return [1, -1, 2, -2]
      .filter((o) => Math.abs(o) <= this.sides)
      .map((o) => {
        const r = roleAt(this.middle + o);
        return {
          id: rowId(o),
          mold: resolveMold(r.mold),
          flavour: r.flavour,
        };
      });
  }

  go(delta: number): void {
    this.glide(Math.round(this.to) + delta, 0.95, 'power2.inOut');
  }

  goTo(index: number): void {
    this.go(wrap(-COUNT / 2, COUNT / 2, index - Math.round(this.to)));
  }

  push(nextPos: number): void {
    this.tween?.kill();
    this.pos = this.to = nextPos;
  }

  release(from: number, velocity = 0): void {
    const delta = this.pos - from;
    let move = Math.round(delta + clamp(-2.5, 2.5, velocity * 0.16));
    if (!move && Math.abs(delta) > 0.12) move = Math.sign(delta);
    const dist = from + move - this.pos;
    const alignedVel = velocity * Math.sign(dist);
    const duration =
      alignedVel > 1 ? clamp(0.6, 1.3, (4 * Math.abs(dist)) / alignedVel) : 0.9;
    this.glide(from + move, duration, 'power3.out');
  }

  rest(): void {
    if (this.pos % 1) {
      this.glide(Math.round(this.pos), 0.4, 'power2.out');
    }
  }

  glide(target: number, duration: number, ease: string): void {
    this.to = target;
    this.tween?.kill();
    if (prefersReducedMotion()) {
      this.pos = target;
    } else {
      this.tween = gsap.to(this, { pos: target, duration, ease });
    }
  }

  spot(center: SpotCenter, offset: number, velocity = 0): SpotCenter {
    return this.at(center, this.middle + offset - this.pos, velocity);
  }

  at(center: SpotCenter, offset: number, velocity: number): SpotCenter {
    const abs = Math.abs(offset);
    const limit = this.sides + 0.5;
    const scale =
      abs <= 1
        ? interpolate(1, 0.56, abs)
        : this.sides === 1
          ? interpolate(0.56, 0, (abs - 1) * 2)
          : abs <= 2
            ? interpolate(0.56, 0.36, abs - 1)
            : interpolate(0.36, 0, (abs - 2) * 2);
    const dist = abs <= 1 ? abs : 1 + (abs - 1) * this.far;
    return {
      x: center.x + Math.sign(offset) * dist * this.step,
      y: center.y + center.wide * 0.1 * Math.min(abs, 1),
      wide: center.wide * (abs < limit ? scale : 0),
      push: -velocity * this.step * (abs <= 1 ? 1 : this.far),
    };
  }

  follow(stage: JellyStage, center: SpotCenter): SpotCenter {
    const now = performance.now();
    const dt = (now - this.then) / 1000;
    const velocity = dt > 0 && dt < 0.12 ? (this.pos - this.was) / dt : 0;
    this.then = now;
    this.was = this.pos;
    this.step = Math.min(center.wide * 1.16, window.innerWidth * 0.5);
    this.far = clamp(0.5, 0.78, (window.innerWidth / 2 - 92) / this.step - 1);

    while (this.middle !== Math.round(this.pos)) {
      const dir = this.pos > this.middle ? 1 : -1;
      this.middle += dir;
      this.since = now;
      const edge = roleAt(this.middle + dir * this.sides);
      stage.shift(dir, this.sides, {
        mold: resolveMold(edge.mold),
        flavour: edge.flavour,
      });
    }

    for (let o = -this.sides; o <= this.sides; o++) {
      if (o) stage.place(rowId(o), this.spot(center, o, velocity));
    }

    if (this.middle !== this.told && now - this.since > TURN_SETTLE_MS) {
      this.told = this.middle;
      this.onTurn(roleAt(this.middle));
    }

    this.lay(center);
    return this.spot(center, 0, velocity);
  }

  lay(center: SpotCenter): void {
    if (!this.list) return;
    const listRect = this.list.getBoundingClientRect();
    const cx = center.x - listRect.left;
    const cy = center.y - listRect.top;
    const sig = [this.pos, cx, cy, center.wide, this.sides]
      .map((v) => v.toFixed(2))
      .join();
    if (sig === this.laid) return;
    this.laid = sig;

    const items = this.list.children;
    for (let i = 0; i < items.length; i++) {
      const style = (items[i] as HTMLElement).style;
      const offset = wrap(-COUNT / 2, COUNT / 2, i - this.pos);
      const abs = Math.abs(offset);
      const visible = abs < this.sides + 0.42;

      style.visibility = visible ? '' : 'hidden';
      if (!visible) continue;

      const pt = this.at({ x: cx, y: cy, wide: center.wide }, offset, 0);
      const edge = Math.min(
        pt.x + listRect.left,
        window.innerWidth - pt.x - listRect.left,
      );
      const nameAlpha = clamp(
        0,
        1,
        Math.min((abs - 0.4) * 2.5, (edge - 64) / 20),
      );

      style.transform = `translate3d(${pt.x.toFixed(1)}px,${pt.y.toFixed(1)}px,0)`;
      style.setProperty('--wide', `${pt.wide.toFixed(1)}px`);
      style.setProperty('--name', nameAlpha.toFixed(2));
    }
  }
}

export function WhoSection({
  reel,
  role,
  out = null,
  active = false,
  auto = true,
  broken = false,
  onHop,
  onSelectFallback,
}: WhoSectionProps) {
  const listRef = useRef<HTMLUListElement>(null);
  const spotRef = useRef<HTMLElement>(null);
  const hoveredRef = useRef(false);
  const [interacted, setInteracted] = useState(false);

  const markInteracted = useCallback(() => setInteracted(true), []);

  const activeRole =
    (role.does ? ROLES.find((r) => r.word === role.word) : undefined) ?? ROLES[0];
  const activeIndex = ROLES.indexOf(activeRole);
  const spokenName = spokenRole(activeRole);

  // Bind UL list to WhoReel controller
  useEffect(() => {
    reel.list = listRef.current;
    return () => {
      reel.list = null;
    };
  }, [reel]);

  // Fallback layout when WebGL2 & 2D fallback are both unavailable
  useEffect(() => {
    if (!broken) return;
    const updateFallback = () => {
      const spotEl = spotRef.current;
      if (!spotEl) return;
      const r = spotEl.getBoundingClientRect();
      if (!r.width || !r.height) return;
      reel.sides = window.innerWidth < 700 ? 1 : 2;
      reel.step = Math.min(Math.min(r.width, r.height) * 1.16, window.innerWidth * 0.5);
      reel.far = clamp(0.5, 0.78, (window.innerWidth / 2 - 92) / reel.step - 1);
      reel.start(activeRole);
      reel.lay({
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
        wide: Math.min(r.width, r.height),
      });
    };
    updateFallback();
    window.addEventListener('resize', updateFallback, { passive: true });
    return () => window.removeEventListener('resize', updateFallback);
  }, [broken, reel, activeRole]);

  // Pointer drag/flick + horizontal trackpad wheel (`dc()` in bundle.js)
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    const ac = new AbortController();
    const { signal } = ac;

    let drag: {
      id: number;
      x: number;
      from: number;
      pos: number;
      moving: boolean;
    } | null = null;
    let samples: Array<{ t: number; x: number }> = [];
    let lastDragEnd = -1000;
    let wheelTimer = 0;
    let wheelFrom = 0;

    list.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0) return;
        drag = { id: e.pointerId, x: e.clientX, from: 0, pos: 0, moving: false };
        samples = [];
      },
      { signal },
    );

    list.addEventListener(
      'pointermove',
      (e) => {
        if (drag?.id !== e.pointerId) return;
        if (!drag.moving) {
          if (Math.abs(e.clientX - drag.x) < 7) return;
          drag = {
            ...drag,
            x: e.clientX,
            from: Math.round(reel.pos),
            pos: reel.pos,
            moving: true,
          };
          list.setPointerCapture(e.pointerId);
          list.classList.add('held');
          markInteracted();
        }
        samples.push({ t: e.timeStamp, x: e.clientX });
        while (samples.length > 1 && e.timeStamp - samples[0].t > 90) {
          samples.shift();
        }
        reel.push(drag.pos - (e.clientX - drag.x) / reel.step);
      },
      { signal },
    );

    const endDrag = (e: PointerEvent) => {
      if (drag?.id !== e.pointerId) return;
      const { moving, from } = drag;
      const first = samples[0];
      const last = samples[samples.length - 1];
      drag = null;
      list.classList.remove('held');

      if (moving) {
        lastDragEnd = e.timeStamp;
        const vel =
          first &&
          last &&
          last.t - first.t > 12 &&
          e.timeStamp - last.t < 60
            ? (first.x - last.x) / reel.step / ((last.t - first.t) / 1000)
            : 0;
        reel.release(from, vel);
      }
    };

    list.addEventListener('pointerup', endDrag, { signal });
    list.addEventListener('pointercancel', endDrag, { signal });
    list.addEventListener(
      'click',
      (e) => {
        if (e.timeStamp - lastDragEnd < 80) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      { signal, capture: true },
    );

    list.addEventListener(
      'wheel',
      (e) => {
        if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
        e.preventDefault();
        markInteracted();
        if (wheelTimer) {
          window.clearTimeout(wheelTimer);
        } else {
          wheelFrom = Math.round(reel.pos);
        }
        const unit = e.deltaMode === 1 ? 34 : 1;
        reel.push(reel.pos + (e.deltaX * unit) / reel.step);
        wheelTimer = window.setTimeout(() => {
          wheelTimer = 0;
          reel.release(wheelFrom);
        }, 120);
      },
      { signal, passive: false },
    );

    return () => {
      ac.abort();
      window.clearTimeout(wheelTimer);
    };
  }, [reel, markInteracted]);

  // Auto-advance while section is visible and unhovered
  useEffect(() => {
    if (!auto || interacted || !active || out !== 'row' || broken) return;
    const id = window.setInterval(() => {
      if (!document.hidden && !hoveredRef.current) {
        reel.go(1);
      }
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(id);
  }, [reel, auto, interacted, active, out, broken, activeIndex]);

  // Keep keyboard focus on active role item when navigating inside carousel
  useEffect(() => {
    const list = listRef.current;
    if (list && list.contains(document.activeElement)) {
      list.querySelector<HTMLElement>('[aria-current]')?.focus({
        preventScroll: true,
      });
    }
  }, [activeIndex]);

  const stepBy = (delta: number) => {
    markInteracted();
    if (broken) {
      onSelectFallback?.(roleAt(activeIndex + delta));
    } else {
      reel.go(delta);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepBy(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepBy(1);
    }
  };

  return (
    <section className="who" id="who" data-stop="who">
      <h2>One agent instead of sixteen.</h2>

      <div
        className="reel"
        role="group"
        aria-roledescription="carousel"
        aria-label="Everybody he can be"
        onKeyDown={handleKeyDown}
        onPointerEnter={() => {
          hoveredRef.current = true;
        }}
        onPointerLeave={() => {
          hoveredRef.current = false;
        }}
      >
        <div className="room">
          <i className="wall" />
          <i ref={spotRef} className="spot" />
        </div>

        <ul
          ref={listRef}
          className={out === 'row' ? 'out' : undefined}
          data-clear="true"
        >
          {ROLES.map((item, index) => (
            <li key={item.word}>
              <button
                type="button"
                tabIndex={index === activeIndex ? 0 : -1}
                aria-current={index === activeIndex ? 'true' : undefined}
                onClick={() => {
                  markInteracted();
                  if (broken) {
                    onSelectFallback?.(item);
                  } else if (index === activeIndex) {
                    onHop?.();
                  } else {
                    reel.goTo(index);
                  }
                }}
              >
                <span>{item.word}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="told">
        <button
          type="button"
          className="arrow"
          aria-label="The one before"
          onClick={() => stepBy(-1)}
        >
          <Goo dark />
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M14.5 6l-6 6 6 6" />
          </svg>
        </button>

        <p
          key={activeRole.word}
          className="does"
          aria-live={auto && !interacted ? 'off' : 'polite'}
        >
          As {articleFor(spokenName)} <b>{spokenName}</b>, he {activeRole.does}
        </p>

        <button
          type="button"
          className="arrow"
          aria-label="The next one"
          onClick={() => stepBy(1)}
        >
          <Goo dark />
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9.5 6l6 6-6 6" />
          </svg>
        </button>
      </div>

      <p className="more">
        {broken ? 'Pick somebody' : 'Swipe to swap'}, or{' '}
        <a
          href="#be"
          onClick={() => {
            window.setTimeout(() => {
              document.getElementById('role')?.focus({ preventScroll: true });
            }, 900);
          }}
        >
          type your own
        </a>
        .
      </p>
    </section>
  );
}
