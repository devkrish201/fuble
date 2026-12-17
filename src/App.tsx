import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { SplitText } from 'gsap/SplitText';
import { GooController } from './components/Goo';
import { Navbar } from './components/Navbar';
import { Plates, type PulledPiece } from './components/Plates';
import { Hero } from './components/Hero';
import { WhoReel, WhoSection, type SpotCenter } from './components/WhoSection';
import { DaySection } from './components/DaySection';
import { TeamSection } from './components/TeamSection';
import { BossSection } from './components/BossSection';
import { QuestionsSection } from './components/QuestionsSection';
import { GetSection } from './components/GetSection';
import { Footer } from './components/Footer';
import { ThemeSwitcher } from './components/ThemeSwitcher';
import {
  BOSS_SCENARIOS,
  DAY_STOPS,
  INTRO_WHIRL_PAIRS,
  ROLES,
  TEAM_MATES,
  resolveRole,
  type BossScenario,
  type ResolvedRole,
} from './data/roles';
import { soundEngine } from './engine/audio';
import { resolveMold } from './engine/sdf';
import { JellyStage, type RectLike, type RoleItem } from './engine/stage';
import { useTheme } from './theme/ThemeContext';
import type { FlavorKey, ThemeSpec } from './theme/themes';

gsap.registerPlugin(useGSAP, SplitText);

const HERO_AUTO_CYCLE_S = 2.6;

const DEFAULT_HERO_ROLE: ResolvedRole = {
  word: 'Jellico',
  mold: 'ball',
  flavour: 'strawberry',
  work: 'hop',
};

const SCENE_LOOK: Record<
  string,
  { flavour: FlavorKey; word: string; mold: string }
> = {
  ...Object.fromEntries(
    DAY_STOPS.map((d) => [
      d.stop,
      { flavour: d.role.flavour, word: d.hour, mold: d.role.mold },
    ]),
  ),
  team: { flavour: 'ice', word: '', mold: 'ball' },
  boss: { flavour: 'grape', word: '', mold: 'ball' },
  questions: { flavour: 'orange', word: 'Hmm', mold: 'question' },
  get: { flavour: 'strawberry', word: 'Jellico', mold: 'ball' },
};

const { clamp } = gsap.utils;
const sineInOut = gsap.parseEase('sine.inOut');

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function hashTarget(): HTMLElement | null {
  const id = window.location.hash.slice(1);
  return id ? document.getElementById(id) : null;
}

function faviconUri(jellyHex: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M33 4c17-1 27 11 27 28 0 18-11 28-28 28C14 60 4 49 4 32 4 15 16 5 33 4z" fill="${jellyHex}"/><path d="M15 19c4-6 10-8 17-8" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".85"/><ellipse cx="23" cy="32" rx="5" ry="7"/><ellipse cx="42" cy="32" rx="5" ry="7"/><circle cx="21.6" cy="29" r="2" fill="#fff"/><circle cx="40.6" cy="29" r="2" fill="#fff"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function rectBox(el: Element | null): RectLike | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

function spotCenter(el: Element | null): SpotCenter | null {
  const r = rectBox(el);
  return r && { x: r.x + r.w / 2, y: r.y + r.h / 2, wide: Math.min(r.w, r.h) };
}

function applyDocumentPalette(theme: ThemeSpec, flavour: FlavorKey): void {
  const spec = theme.flavors[flavour] ?? theme.flavors.strawberry;
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--milk', spec.milk);
  rootStyle.setProperty('--ink', spec.ink);
  rootStyle.setProperty('--jelly', spec.jelly);
  rootStyle.setProperty('--word', spec.word);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', spec.milk);
  document
    .querySelector<HTMLLinkElement>('link[rel="icon"]')
    ?.setAttribute('href', faviconUri(spec.jelly));
}

function syncScrollFrame(stage: JellyStage, reel: WhoReel): {
  scene: string;
  step: number;
} {
  const H = window.innerHeight || 1;
  const stops = Array.from(document.querySelectorAll<HTMLElement>('[data-stop]'));
  const stopTop = (el: HTMLElement) =>
    (el.previousElementSibling?.matches('.say') && el.parentElement
      ? el.parentElement
      : el
    ).getBoundingClientRect().top;

  let a = 0;
  for (let k = 1; k < stops.length; k++) {
    a += clamp(0, 1, (0.96 * H - stopTop(stops[k])) / (0.9 * H));
  }

  const whoSpot = spotCenter(document.querySelector('#who .spot'));
  const followedSpot = whoSpot ? reel.follow(stage, whoSpot) : null;
  const spotOfStop = (el: HTMLElement): SpotCenter | null =>
    el.dataset.stop === 'who' && followedSpot
      ? followedSpot
      : spotCenter(el.querySelector('.spot'));

  if (stops.length >= 2) {
    const c = Math.min(Math.floor(a), stops.length - 2);
    const frac = sineInOut(clamp(0, 1, a - c));
    const spotA = spotOfStop(stops[c]);
    const spotB = spotOfStop(stops[c + 1]);
    if (spotA && spotB) {
      stage.place('jellico', {
        x: spotA.x + (spotB.x - spotA.x) * frac,
        y: spotA.y + (spotB.y - spotA.y) * frac,
        wide: spotA.wide + (spotB.wide - spotA.wide) * frac,
        push: (spotA.push ?? 0) * (1 - frac) + (spotB.push ?? 0) * frac,
      });
    }
  }

  document.querySelectorAll('.team .mate').forEach((el, idx) => {
    const r = spotCenter(el);
    if (r) stage.place(`t${idx}`, { ...r, z: 0.5 });
  });

  const heroRoom = rectBox(document.querySelector('.hero .room'));
  stage.yard =
    a < 0.3 && heroRoom
      ? {
          left: 6,
          top: heroRoom.y,
          right: window.innerWidth - 6,
          bottom: heroRoom.y + heroRoom.h,
        }
      : { left: 0, top: 0, right: window.innerWidth, bottom: 9000 };

  const teamRect = rectBox(document.querySelector('.team'));
  const m = teamRect ? -teamRect.y / Math.max(1, teamRect.h - H) : 0;
  const scene = stops[Math.round(a)]?.dataset.stop ?? 'be';
  return { scene, step: m < 0.24 ? 0 : m < 0.72 ? 1 : 2 };
}

export function App() {
  const { theme } = useTheme();
  const themeRef = useRef<ThemeSpec>(theme);
  themeRef.current = theme;
  const lastThemeRef = useRef<ThemeSpec>(theme);

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<JellyStage | null>(null);
  const [reel] = useState(() => new WhoReel());

  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  const [scene, setScene] = useState('be');
  const [teamStep, setTeamStep] = useState(0);
  const [teamWhole, setTeamWhole] = useState(true);
  const [outMode, setOutMode] = useState<'team' | 'row' | null>(null);
  const [redrawn, setRedrawn] = useState(0);

  const [heroRole, setHeroRole] = useState<ResolvedRole>(DEFAULT_HERO_ROLE);
  const [typed, setTyped] = useState('');
  const [pieces, setPieces] = useState<PulledPiece[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [taught, setTaught] = useState(0);
  const [auto, setAuto] = useState(() => !prefersReducedMotion());
  const [sound, setSound] = useState(false);

  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  const heroRoleRef = useRef(heroRole);
  heroRoleRef.current = heroRole;
  const pickedRef = useRef(picked);
  pickedRef.current = picked;
  const piecesRef = useRef(pieces);
  piecesRef.current = pieces;
  const openRef = useRef(open);
  openRef.current = open;
  const curatedIdxRef = useRef(-1);
  const lookFlavourRef = useRef<FlavorKey>('strawberry');

  const applyRoleToTarget = useCallback(
    (role: ResolvedRole, targetId: string | null = null) => {
      if (targetId) {
        setTaught((prev) => Math.max(prev, 2));
        void stageRef.current?.become(targetId, resolveMold(role.mold), role.flavour);
        setPieces((prev) =>
          prev.map((p) => (p.id === targetId ? { ...p, role } : p)),
        );
      } else {
        setHeroRole(role);
        const idx = ROLES.findIndex((r) => r.word === role.word);
        if (idx >= 0) curatedIdxRef.current = idx;
      }
    },
    [],
  );

  const cycleCuratedRole = useCallback(
    (targetId: string | null = null) => {
      curatedIdxRef.current = (curatedIdxRef.current + 1) % ROLES.length;
      applyRoleToTarget(ROLES[curatedIdxRef.current], targetId);
    },
    [applyRoleToTarget],
  );

  const gatherPieces = useCallback(async () => {
    setPicked(null);
    setTyped('');
    await stageRef.current?.gather();
    setPieces([]);
  }, []);

  // Theme switcher handler (preserves active `row` / `team` split)
  const applyThemeUpdate = useCallback((nextTheme: ThemeSpec) => {
    themeRef.current = nextTheme;
    lastThemeRef.current = nextTheme;
    stageRef.current?.setTheme(nextTheme);
    applyDocumentPalette(nextTheme, lookFlavourRef.current);
  }, []);

  const handleThemeChange = useCallback(
    (nextTheme: ThemeSpec) => {
      applyThemeUpdate(nextTheme);
      stageRef.current?.hopUp();
    },
    [applyThemeUpdate],
  );

  useEffect(() => {
    if (lastThemeRef.current === theme) return;
    applyThemeUpdate(theme);
  }, [theme, applyThemeUpdate]);

  // Boot WebGL2 Stage (`xs()` + `gs()`)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let readyToTrack = false;
    let pendingScene = 'be';
    let sceneSince = 0;
    let lastStep = 0;
    const introAc = new AbortController();
    let stage: JellyStage | null = null;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') introAc.abort();
    };
    window.addEventListener('keydown', onKeyDown);
    window.history.scrollRestoration = 'manual';

    const onFrame = () => {
      if (!readyToTrack || !stage) return;
      const res = syncScrollFrame(stage, reel);
      const now = performance.now();
      if (res.step !== lastStep) {
        lastStep = res.step;
        setTeamStep(res.step);
      }
      if (res.scene === pendingScene) {
        if (now - sceneSince > 140 && sceneRef.current !== pendingScene) {
          sceneRef.current = pendingScene;
          setScene(pendingScene);
        }
      } else {
        pendingScene = res.scene;
        sceneSince = now;
      }
    };

    const onAgain = () => setRedrawn((n) => n + 1);
    window.addEventListener('jellico:again', onAgain);

    const runIntro = async (s: JellyStage, signal: AbortSignal) => {
      const core = s.core;
      const aborted = () => signal.aborted;
      const waitOrAbort = (p: Promise<unknown>) =>
        Promise.race([
          p,
          new Promise<void>((resolve) => {
            if (signal.aborted) {
              resolve();
              return;
            }
            signal.addEventListener('abort', () => resolve(), { once: true });
          }),
        ]);
      const delayOrAbort = (sec: number) =>
        new Promise<void>((resolve) => {
          if (signal.aborted) {
            resolve();
            return;
          }
          const call = gsap.delayedCall(sec, resolve);
          signal.addEventListener(
            'abort',
            () => {
              call.kill();
              resolve();
            },
            { once: true },
          );
        });

      const whirlPairs: Array<[RoleItem, RoleItem]> = INTRO_WHIRL_PAIRS.map(
        ([wordA, wordB], idx) => {
          const a = ROLES.find((r) => r.word === wordA) ?? ROLES[0];
          const b = ROLES.find((r) => r.word === wordB) ?? ROLES[0];
          return [
            { id: `i${idx}`, mold: resolveMold(a.mold), flavour: a.flavour },
            { id: `i${idx}`, mold: resolveMold(b.mold), flavour: b.flavour },
          ];
        },
      );

      void (async () => {
        for (const item of whirlPairs.flat()) {
          if (aborted() || disposed) return;
          const spec =
            typeof item.mold === 'string' ? resolveMold(item.mold) : item.mold;
          await s.prepare(spec, item.flavour);
          await new Promise<void>((resolve) =>
            typeof requestAnimationFrame !== 'undefined'
              ? requestAnimationFrame(() => resolve())
              : window.setTimeout(resolve, 16),
          );
        }
      })();

      const unit = s.unit;
      s.place('jellico', {
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
        wide: 2 * unit * Math.min(0.95, ((window.innerWidth / 2) / unit) * 0.62),
      });

      s.locked = true;
      s.blankPage();

      await waitOrAbort(s.awake);
      await delayOrAbort(0.06);
      if (aborted()) return;

      soundEngine.pop(1);
      gsap.to(core, { part: 1, duration: 0.8, ease: 'elastic.out(1,0.6)' });
      await delayOrAbort(0.26);
      if (aborted()) return;

      gsap.to(core, { open: 1, duration: 0.18, ease: 'back.out(3)' });
      await delayOrAbort(0.3);
      await waitOrAbort(s.whole);
      if (aborted()) return;

      core.squash(3);
      gsap.to(core, {
        part: 0.84,
        duration: 0.13,
        ease: 'power2.in',
        overwrite: 'auto',
      });
      await delayOrAbort(0.13);
      if (aborted()) return;

      await waitOrAbort(s.whirl(whirlPairs));
      if (!aborted()) {
        s.theme('strawberry', '', () => null);
      }
    };

    void (async () => {
      try {
        await document.fonts.load('200px "Bagel Fat One"', 'Jellico');
      } catch {
        // Proceed even if font loader fails offline
      }
      if (disposed) return;

      const skipIntro = prefersReducedMotion() || Boolean(hashTarget());
      try {
        const opened = await JellyStage.open(canvas, {
          theme: themeRef.current,
          audio: soundEngine,
          reducedMotion: prefersReducedMotion(),
          frame: onFrame,
          tap: (id) => {
            if (!openRef.current || !stage) return;
            stage.hopUp(id);
            if (id.startsWith('t')) return;
            if (id.startsWith('row')) {
              const offset = Number(id.slice(3));
              if (sceneRef.current === 'who' && Number.isFinite(offset)) {
                reel.go(offset);
              }
              return;
            }
            if (id === 'jellico') {
              if (!pickedRef.current && sceneRef.current === 'be') {
                setTyped('');
                cycleCuratedRole(null);
              }
              setPicked(null);
            } else if (pickedRef.current === id) {
              setTyped('');
              cycleCuratedRole(id);
            } else {
              setPicked(id);
              setTyped('');
            }
          },
          pinch: (id) => {
            setPieces((prev) =>
              prev.some((p) => p.id === id)
                ? prev
                : [...prev, { id, role: heroRoleRef.current }],
            );
            setPicked(id);
            setTyped('');
            setTaught((prev) => Math.max(prev, 1));
          },
          returned: (id) => {
            void stage?.absorb(id).then(() => {
              setPieces((prev) => prev.filter((p) => p.id !== id));
              setPicked((prev) => (prev === id ? null : prev));
              setTyped('');
            });
          },
          onPlates: (list) => {
            setPieces((prev) => {
              const ids = new Set(list.map((p) => p.id));
              const next = prev.filter((p) => ids.has(p.id));
              return next.length === prev.length ? prev : next;
            });
          },
          onTeach: (lvl) => setTaught((prev) => Math.max(prev, lvl)),
          broken: () => {
            setBroken(true);
            introAc.abort();
          },
        });

        if (disposed) {
          opened.dispose();
          return;
        }

        stage = stageRef.current = opened;

        if (skipIntro) {
          readyToTrack = true;
          onFrame();
          opened.rest();
        } else {
          window.scrollTo(0, 0);
          await runIntro(opened, introAc.signal);
          if (disposed) return;

          const prevSize = opened.core.size * opened.core.part;
          readyToTrack = true;
          onFrame();
          opened.locked = false;

          if (introAc.signal.aborted) {
            opened.rest();
          } else {
            const heroSpot = spotCenter(document.querySelector('.hero .spot'));
            const navSpot = spotCenter(document.querySelector('.nav'));
            if (heroSpot) {
              gsap.fromTo(
                opened.core,
                { part: prevSize / (heroSpot.wide / 2 / opened.unit) },
                {
                  part: 1,
                  duration: 0.7,
                  ease: 'back.out(1.6)',
                  overwrite: 'auto',
                },
              );
            }
            opened.land();
            if (navSpot) {
              gsap.delayedCall(
                0.06,
                () => void opened.toss(navSpot.x, navSpot.y, 54, 0.42),
              );
            }
          }
        }

        const setNormalTempo = () => {
          if (stage && !disposed) stage.tempo = 1.3;
        };
        if (skipIntro) {
          setNormalTempo();
        } else {
          gsap.delayedCall(1.5, setNormalTempo);
        }
      } catch {
        setBroken(true);
      }

      if (!disposed) {
        openRef.current = true;
        setOpen(true);
      }
    })();

    return () => {
      disposed = true;
      introAc.abort();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('jellico:again', onAgain);
      stage?.dispose();
      stageRef.current = null;
    };
  }, [reel, cycleCuratedRole]);

  // Smooth Wheel Damper (`ps()` with `prioritize = true`) & Scroll Inertia (`ms()`)
  useEffect(() => {
    if (!open) return;
    const calm = prefersReducedMotion();

    let stopWheel = () => {};
    if (!calm) {
      let targetY = 0;
      let currentY = 0;
      let lastSetY = 0;
      let active = false;
      let tau = 90;

      const stop = () => {
        active = false;
        gsap.ticker.remove(tickWheel);
      };

      const tickWheel = (_time: number, dtMs: number) => {
        if (Math.abs(window.scrollY - lastSetY) > 2) {
          stop();
          return;
        }
        const maxScroll = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight,
        );
        targetY = Math.max(0, Math.min(maxScroll, targetY));
        currentY += (targetY - currentY) * (1 - Math.exp(-dtMs / tau));
        if (Math.abs(targetY - currentY) < 0.5) currentY = targetY;
        window.scrollTo({ top: currentY, behavior: 'instant' as ScrollBehavior });
        lastSetY = window.scrollY;
        if (currentY === targetY) stop();
      };

      const onWheel = (e: WheelEvent) => {
        if (
          e.ctrlKey ||
          e.shiftKey ||
          e.defaultPrevented ||
          Math.abs(e.deltaX) > Math.abs(e.deltaY) ||
          !document.documentElement.classList.contains('open')
        ) {
          return;
        }
        e.preventDefault();
        if (!active) {
          targetY = currentY = lastSetY = window.scrollY;
          active = true;
          gsap.ticker.add(tickWheel, false, true);
        }
        const dy =
          e.deltaY *
          (e.deltaMode === 1
            ? 34
            : e.deltaMode === 2
              ? window.innerHeight * 0.9
              : 1);
        tau = Math.abs(dy) > 48 ? 90 : 18;
        targetY += dy;
      };

      window.addEventListener('wheel', onWheel, { passive: false });
      stopWheel = () => {
        window.removeEventListener('wheel', onWheel);
        stop();
      };
    }

    let prevScrollY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const delta = clamp(-120, 120, y - prevScrollY);
      prevScrollY = y;
      if (!calm) GooController.sag(-delta * 0.75);
      stageRef.current?.drag(calm ? 0 : delta * 0.0026);
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      stopWheel();
      window.removeEventListener('scroll', onScroll);
    };
  }, [open]);

  // Declarative Scene Appearance (`Cs()` in bundle.js)
  const pickedRole = picked
    ? pieces.find((p) => p.id === picked)?.role
    : undefined;
  const activeLook = SCENE_LOOK[scene] ?? {
    flavour: heroRole.flavour,
    word: (pickedRole ?? heroRole).word,
    mold: heroRole.mold,
  };
  lookFlavourRef.current = activeLook.flavour;

  useEffect(() => {
    if (!open) return;
    stageRef.current?.theme(activeLook.flavour, activeLook.word, () =>
      rectBox(document.querySelector(`[data-stop="${scene}"] .wall`)),
    );
    applyDocumentPalette(themeRef.current, activeLook.flavour);
  }, [open, activeLook.flavour, activeLook.word, scene, redrawn]);

  useEffect(() => {
    if (!open) return;
    void stageRef.current?.become(
      'jellico',
      resolveMold(activeLook.mold),
      activeLook.flavour,
    );
  }, [open, activeLook.mold, activeLook.flavour]);

  // Sync Who carousel when entering `#who` (must run BEFORE splitTarget calls reel.others())
  useEffect(() => {
    if (scene !== 'who') return;
    const cur = heroRoleRef.current;
    const matched =
      (cur.does ? ROLES.find((r) => r.word === cur.word) : undefined) ??
      ROLES.find((r) => r.mold === cur.mold) ??
      ROLES[Math.max(curatedIdxRef.current, 0)];
    if (matched.word !== cur.word || !cur.does) {
      setTyped('');
      applyRoleToTarget(matched, null);
    }
    reel.start(matched);
    reel.onTurn = (turnedRole) => {
      setTyped('');
      applyRoleToTarget(turnedRole, null);
    };
  }, [scene, reel, applyRoleToTarget]);

  // Sequential Split/Gather Queue Mutex (`us()` in bundle.js)
  const splitTarget: 'row' | 'team' | null = open
    ? scene === 'who'
      ? 'row'
      : scene === 'team' && teamStep === 1
        ? 'team'
        : null
    : null;

  const splitQueueRef = useRef<{
    want: 'row' | 'team' | null;
    is: 'row' | 'team' | null;
    going: 'row' | 'team' | null;
    busy: boolean;
  }>({ want: null, is: null, going: null, busy: false });

  useEffect(() => {
    const q = splitQueueRef.current;
    q.want = splitTarget;
    if (splitTarget !== 'row') reel.rest();
    if (q.going && q.going !== splitTarget) stageRef.current?.halt();

    void (async () => {
      if (q.busy) return;
      q.busy = true;
      try {
        while (q.want !== q.is) {
          const stage = stageRef.current;
          if (!stage) break;
          if (q.is || stage.helpers) {
            const was = q.is;
            setOutMode(null);
            await stage.gather();
            q.is = null;
            if (stage.helpers) {
              await new Promise<void>((resolve) =>
                requestAnimationFrame(() => resolve()),
              );
            }
            if (was === 'team') {
              setTeamWhole(true);
              if (!q.want) stage.cheer();
            }
          } else if (q.want === 'team') {
            q.going = 'team';
            setOutMode('team');
            setTeamWhole(false);
            await stage.split(
              TEAM_MATES.map((m) => ({
                id: m.id,
                mold: resolveMold(m.role.mold),
                flavour: m.role.flavour,
              })),
              0.74,
            );
            q.is = 'team';
            q.going = null;
            if (q.want === 'team') {
              for (const m of TEAM_MATES) stage.work(m.id, true);
            }
          } else {
            q.going = 'row';
            setOutMode('row');
            await stage.split(reel.others(), 1);
            q.is = 'row';
            q.going = null;
          }
        }
      } finally {
        q.busy = false;
      }
    })();
  }, [reel, splitTarget]);

  // Team Step 0 Gaze (`ws` in bundle.js)
  useEffect(() => {
    if (!open || scene !== 'team' || teamStep !== 0) return;
    const stage = stageRef.current;
    stage?.lookAt([0.05, 0.85]);
    return () => {
      stage?.lookAt(null);
    };
  }, [open, scene, teamStep]);

  // Async Idle Pre-Baker (`fs()` in bundle.js)
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const waitIdle = () =>
      new Promise<void>((resolve) => {
        window.setTimeout(() => {
          if ('requestIdleCallback' in window) {
            window.requestIdleCallback(() => resolve(), { timeout: 900 });
          } else {
            resolve();
          }
        }, 120);
      });

    void (async () => {
      await stageRef.current?.whole;
      const items: Array<{ mold: string; flavour: FlavorKey; word: string }> = [
        ...ROLES.map((r) => ({ mold: r.mold, flavour: r.flavour, word: r.word })),
        ...Object.values(SCENE_LOOK),
        ...BOSS_SCENARIOS.flatMap((s) => [s.yes[2], s.no[2]]).map((mold) => ({
          mold,
          flavour: SCENE_LOOK.boss.flavour,
          word: '',
        })),
      ];
      for (const { mold, flavour, word } of items) {
        await waitIdle();
        if (cancelled) return;
        await stageRef.current?.prepare(resolveMold(mold), flavour);
        if (word) {
          await waitIdle();
          if (cancelled) return;
          stageRef.current?.ready(word);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open]);

  // GSAP SplitText Hero & `.nav` Entrance (`tc()` in bundle.js)
  useLayoutEffect(() => {
    if (open) {
      document.documentElement.classList.add('open');
      hashTarget()?.scrollIntoView();
    }
  }, [open]);

  useGSAP(
    (_ctx, contextSafe) => {
      if (!open || prefersReducedMotion() || hashTarget()) return;

      const { chars } = SplitText.create('.hero h1', { type: 'words,chars' });
      const charEls = chars as HTMLElement[];

      gsap.set('.nav', { opacity: 0 });
      gsap
        .timeline()
        .from(
          charEls,
          {
            yPercent: 130,
            scaleY: 0.2,
            opacity: 0,
            duration: 0.85,
            ease: 'elastic.out(1, 0.65)',
            stagger: { each: 0.011, from: 'center' },
            transformOrigin: '50% 100%',
          },
          0.2,
        )
        .from(
          '.hero .sub',
          { y: 26, opacity: 0, duration: 0.5, ease: 'power3.out' },
          0.46,
        )
        .set('.nav', { opacity: 1 }, 0.42)
        .from(
          '.nav',
          { scaleX: 0.075, duration: 0.85, ease: 'elastic.out(1, 0.62)' },
          0.42,
        )
        .from(
          '.nav',
          { scaleY: 0.72, duration: 0.7, ease: 'elastic.out(1.1, 0.5)' },
          0.42,
        )
        .from(
          '.nav',
          { '--raw': 1, duration: 0.5, ease: 'power1.inOut' },
          0.42,
        )
        .from('.nav > :not(.goo)', { opacity: 0, duration: 0.25 }, 0.64)
        .call(() => GooController.shake(document.querySelector('.nav'), 160), [], 0.56)
        .from(
          '.hero .ask',
          { y: 150, scaleX: 0.5, duration: 0.85, ease: 'elastic.out(1, 0.7)' },
          0.44,
        )
        .call(
          () => GooController.shake(document.querySelector('.hero .ask'), 160),
          [],
          0.66,
        )
        .from(
          '.hero .hint, .hero .knobs, .hero .credit',
          { opacity: 0, duration: 0.4 },
          0.95,
        );

      const onEnter = contextSafe
        ? contextSafe((e: Event) => {
            const target = e.currentTarget as HTMLElement;
            gsap
              .timeline()
              .to(target, {
                scaleY: 0.66,
                scaleX: 1.2,
                duration: 0.09,
                transformOrigin: '50% 100%',
                overwrite: true,
              })
              .to(target, {
                scaleY: 1,
                scaleX: 1,
                duration: 1,
                ease: 'elastic.out(1.1, 0.4)',
              });
          })
        : null;

      if (onEnter) {
        charEls.forEach((ch) => ch.addEventListener('pointerenter', onEnter));
      }
      return () => {
        if (onEnter) {
          charEls.forEach((ch) => ch.removeEventListener('pointerenter', onEnter));
        }
      };
    },
    { dependencies: [open], scope: rootRef },
  );

  // 420ms debounced semantic role parser when typing in `#role`
  useEffect(() => {
    const trimmed = typed.trim();
    if (!trimmed) return;
    const timer = window.setTimeout(() => {
      const resolved = resolveRole(trimmed, heroRoleRef.current.flavour);
      if (resolved) applyRoleToTarget(resolved, pickedRef.current);
    }, 420);
    return () => window.clearTimeout(timer);
  }, [typed, applyRoleToTarget]);

  // Hero auto-cycling when idle in Hero with empty input and 0 pulled pieces
  useEffect(() => {
    if (!auto || !open || typed.trim() || pieces.length > 0 || scene !== 'be') {
      return;
    }
    let timer = 0;
    const tick = () => {
      const stage = stageRef.current;
      if (!document.hidden && stage && stage.idleFor > 3.5) {
        cycleCuratedRole(null);
      }
      timer = window.setTimeout(tick, HERO_AUTO_CYCLE_S * 1000);
    };
    timer = window.setTimeout(
      tick,
      curatedIdxRef.current < 0 ? 1800 : HERO_AUTO_CYCLE_S * 600,
    );
    return () => window.clearTimeout(timer);
  }, [auto, open, typed, pieces.length, scene, cycleCuratedRole]);

  // Gather any pulled Hero pieces when scrolling past `#be`
  useEffect(() => {
    if (scene !== 'be' && pieces.length > 0) {
      void gatherPieces();
    }
  }, [scene, pieces.length, gatherPieces]);

  const handleBossAction = useCallback(
    (kind: 'yes' | 'no' | 'next', scenario: BossScenario) => {
      const stage = stageRef.current;
      if (!stage) return;
      if (kind === 'yes') {
        void stage.become('jellico', resolveMold(scenario.yes[2]));
        stage.cheer();
      } else if (kind === 'no') {
        void stage.become('jellico', resolveMold(scenario.no[2]));
        stage.hopUp();
      } else {
        void stage.become('jellico', resolveMold('ball'));
      }
    },
    [],
  );

  const formRole = pickedRole ?? heroRole;

  return (
    <>
      <canvas ref={canvasRef} className="set" aria-hidden="true" />
      <div ref={rootRef} className={broken ? 'broken' : undefined}>
        <Plates
          pieces={pieces}
          picked={picked}
          onSelectPiece={(id) => {
            if (!openRef.current || !stageRef.current) return;
            stageRef.current.hopUp(id);
            if (picked === id) {
              setTyped('');
              cycleCuratedRole(id);
            } else {
              setPicked(id);
              setTyped('');
            }
          }}
          out={outMode}
          onTag={(id, el) => stageRef.current?.tag(id, el)}
        />

        <Navbar
          activeSection={scene}
          open={open}
          activeRole={heroRole}
          mobileThemeSlot={
            <ThemeSwitcher variant="nav" onThemeChange={handleThemeChange} />
          }
        />

        <main>
          <Hero
            broken={broken}
            taught={taught}
            picked={picked}
            activeRole={formRole}
            piecesCount={pieces.length}
            typed={typed}
            onTypedChange={setTyped}
            onTypeTick={() => stageRef.current?.tick()}
            onInputFocusChange={(focused) =>
              stageRef.current?.attend(focused)
            }
            onSubmit={() => stageRef.current?.hopUp(picked ?? 'jellico')}
            onMerge={() => void gatherPieces()}
            onSwap={() => {
              setTyped('');
              cycleCuratedRole(picked);
            }}
            auto={auto}
            onToggleAuto={() => setAuto((a) => !a)}
            sound={sound}
            onToggleSound={() => {
              setSound((prev) => {
                const next = !prev;
                soundEngine.set(next);
                return next;
              });
            }}
          />

          <WhoSection
            reel={reel}
            role={heroRole}
            out={outMode}
            active={scene === 'who'}
            auto={auto}
            broken={broken}
            onHop={() => stageRef.current?.hopUp()}
            onSelectFallback={(role) => applyRoleToTarget(role, null)}
          />

          <DaySection />

          <TeamSection step={teamStep} whole={teamWhole} />

          <BossSection onAction={handleBossAction} />

          <QuestionsSection />

          <GetSection
            activeRole={heroRole}
            onCheer={() => stageRef.current?.cheer()}
            onTypeTick={() => stageRef.current?.tick()}
          />
        </main>

        <Footer />

        <ThemeSwitcher variant="floating" onThemeChange={handleThemeChange} />
      </div>
    </>
  );
}

export default App;
