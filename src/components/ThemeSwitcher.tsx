import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Goo } from './Goo';
import { useTheme } from '../theme/ThemeContext';
import type { ThemeId, ThemeSpec } from '../theme/themes';
import { soundEngine } from '../engine/audio';

export interface ThemeSwitcherProps {
  variant?: 'floating' | 'nav';
  onThemeChange?: (theme: ThemeSpec) => void;
}

let floatingInstances = 0;

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

interface MaterialThemeSpec extends ThemeSpec {
  materialTag: string;
  tagline: string;
}

function MaterialIcon({ id }: { id: string }) {
  const uid = useId();
  switch (id) {
    case 'mercury': {
      const gradId = `${uid}-mercury`;
      return (
        <svg className="theme-mat-icon" viewBox="0 0 20 20" aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="48%" stopColor="#cbd5e1" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0.55" />
            </linearGradient>
          </defs>
          <circle cx="10" cy="10" r="7.5" fill={`url(#${gradId})`} stroke="#ffffff" strokeOpacity="0.85" strokeWidth="1.2" />
          <path d="M5.5 7.5a5.5 5.5 0 0 1 7-2.2" fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    }
    case 'clay':
      return (
        <svg className="theme-mat-icon" viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M10.4 3.2c3.8-.2 6.6 2.5 6.4 6.4-.2 3.7-2.6 7-6.8 7.1-3.9.1-6.9-2.8-6.7-6.7.2-3.8 3.2-6.6 7.1-6.8Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          <circle cx="7.6" cy="9.6" r="1.1" fill="currentColor" fillOpacity="0.72" />
          <circle cx="12.2" cy="9.6" r="1.1" fill="currentColor" fillOpacity="0.72" />
        </svg>
      );
    case 'prism':
      return (
        <svg className="theme-mat-icon" viewBox="0 0 20 20" aria-hidden="true">
          <polygon
            points="10,2.4 17,9.6 10,17.4 3,9.6"
            fill="#ffffff"
            fillOpacity="0.22"
            stroke="#ffffff"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M10 2.4v15M3 9.6h14M6.5 6l7 7.4"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.8"
            strokeWidth="1"
          />
        </svg>
      );
    case 'magma':
      return (
        <svg className="theme-mat-icon" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="7.2" fill="#090404" fillOpacity="0.45" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1" />
          <path
            d="M10 4.6c1.8 2.2 3.4 3.6 3.4 6a3.4 3.4 0 1 1-6.8 0c0-1.6.9-3 1.9-4.1.2 1.1.8 1.6 1.5 1.8-.3-1.3-.3-2.5 0-3.7Z"
            fill="#ffedd5"
            fillOpacity="0.95"
          />
        </svg>
      );
    case 'hologram':
      return (
        <svg className="theme-mat-icon" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="7" fill="none" stroke="#ffffff" strokeOpacity="0.9" strokeWidth="1.2" />
          <ellipse cx="10" cy="10" rx="3.4" ry="7" fill="none" stroke="#ffffff" strokeOpacity="0.72" strokeWidth="1" />
          <path d="M3.4 10h13.2M4.8 6.5h10.4M4.8 13.5h10.4" fill="none" stroke="#ffffff" strokeOpacity="0.68" strokeWidth="1" />
        </svg>
      );
    default:
      return null;
  }
}

export function ThemeSwitcher({
  variant = 'floating',
  onThemeChange,
}: ThemeSwitcherProps) {
  const { theme, themeId, setThemeId, cycleTheme, themes, themeOrder } =
    useTheme();
  const [trayOpen, setTrayOpen] = useState(false);
  const [toastText, setToastText] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const isFirstRenderRef = useRef(true);

  const currentIdx = themeOrder.indexOf(themeId);

  const showToastFor = useCallback(
    (spec: ThemeSpec) => {
      const idx = themeOrder.indexOf(spec.id);
      setToastText(`${spec.name} • ${idx + 1}/${themeOrder.length}`);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToastText(null);
        toastTimerRef.current = null;
      }, 1400);
    },
    [themeOrder]
  );

  // Sync toast across instances when theme changes via another switcher or shortcut
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    showToastFor(theme);
  }, [theme, showToastFor]);

  useEffect(() => {
    if (variant === 'floating') floatingInstances += 1;
    return () => {
      if (variant === 'floating') floatingInstances -= 1;
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [variant]);

  const handleCycle = useCallback(() => {
    soundEngine.wake();
    const nextTheme = cycleTheme();
    soundEngine.pop(0.7);
    showToastFor(nextTheme);
    setTrayOpen(false);
    onThemeChange?.(nextTheme);
  }, [cycleTheme, onThemeChange, showToastFor]);

  const handleSelect = useCallback(
    (id: ThemeId) => {
      const target = themes[id];
      soundEngine.wake();
      if (id !== themeId) {
        setThemeId(id);
        onThemeChange?.(target);
      }
      soundEngine.pop(0.7);
      showToastFor(target);
      setTrayOpen(false);
    },
    [onThemeChange, setThemeId, showToastFor, themeId, themes]
  );

  // Global T shortcut (single active handler even if floating + nav both mount)
  useEffect(() => {
    if (variant === 'nav' && floatingInstances > 0) return;

    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (isTypingTarget(e.target)) return;
      if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        handleCycle();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCycle, variant]);

  // Close tray on outside pointerdown or Escape
  useEffect(() => {
    if (!trayOpen) return;

    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setTrayOpen(false);
      }
    };
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTrayOpen(false);
        btnRef.current?.focus();
      }
    };

    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [trayOpen]);

  const openTray = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setTrayOpen(true);
  };

  const scheduleCloseTray = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setTrayOpen(false);
      closeTimerRef.current = null;
    }, 160);
  };

  const onButtonKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowUp' || (variant === 'nav' && e.key === 'ArrowDown')) {
      e.preventDefault();
      openTray();
    }
  };

  const classes = [
    'theme-switcher',
    variant === 'nav' ? 'in-nav' : '',
    trayOpen ? 'open' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={rootRef}
      className={classes}
      onMouseEnter={openTray}
      onMouseLeave={scheduleCloseTray}
    >
      <button
        ref={btnRef}
        type="button"
        className="theme-btn"
        onClick={handleCycle}
        onKeyDown={onButtonKeyDown}
        aria-label={`Switch theme (${theme.name}, ${currentIdx + 1} of ${themeOrder.length})`}
        title={`Theme: ${theme.name} (Click or T to cycle)`}
      >
        <Goo />
        <span
          className="theme-drop"
          data-mat={themeId}
          aria-hidden="true"
          style={{
            background: `linear-gradient(155deg, ${theme.swatch[0]} 0%, ${theme.swatch[1]} 100%)`,
          }}
        >
          <MaterialIcon id={themeId} />
        </span>
      </button>

      <button
        type="button"
        className="theme-chevron"
        aria-label="Open theme tray"
        aria-haspopup="menu"
        aria-expanded={trayOpen}
        onClick={(e) => {
          e.stopPropagation();
          setTrayOpen((prev) => !prev);
        }}
      >
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 7.5L6 4l3.5 3.5" />
        </svg>
      </button>

      <div
        className={`theme-tray${trayOpen ? ' open' : ''}`}
        role="menu"
        aria-label="Themes"
        aria-hidden={!trayOpen}
      >
        <Goo most={26} />
        {themeOrder.map((id) => {
          const item = themes[id] as MaterialThemeSpec;
          const active = id === themeId;
          const subLabel = item.tagline ?? item.subtitle;
          return (
            <button
              key={id}
              type="button"
              role="menuitemradio"
              aria-checked={active}
              tabIndex={trayOpen ? 0 : -1}
              className="theme-swatch"
              onClick={() => handleSelect(id)}
            >
              <span
                className="theme-swatch-orb"
                data-mat={id}
                aria-hidden="true"
                style={{
                  background: `linear-gradient(155deg, ${item.swatch[0]} 0%, ${item.swatch[1]} 100%)`,
                }}
              >
                <MaterialIcon id={id} />
              </span>
              <span className="theme-swatch-meta">
                <span className="theme-swatch-head">
                  <span className="theme-swatch-name">{item.name}</span>
                  {item.materialTag && (
                    <span className="theme-swatch-tag">{item.materialTag}</span>
                  )}
                </span>
                {subLabel && (
                  <span className="theme-swatch-sub">{subLabel}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {toastText && (
        <div className="theme-toast" role="status" aria-live="polite">
          <Goo dark />
          {toastText}
        </div>
      )}
    </div>
  );
}
