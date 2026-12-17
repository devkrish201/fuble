import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { THEME_ORDER, THEMES, type ThemeId, type ThemeSpec } from './themes';

const STORAGE_KEY = 'jellico-theme';

function isValidThemeId(value: string | null | undefined): value is ThemeId {
  return (
    !!value &&
    (THEME_ORDER as readonly string[]).includes(value) &&
    Object.prototype.hasOwnProperty.call(THEMES, value)
  );
}

function getInitialThemeId(): ThemeId {
  if (typeof window === 'undefined') return 'original';
  try {
    const param = new URLSearchParams(window.location.search).get('theme');
    if (isValidThemeId(param)) return param;
  } catch {
    // ignore malformed location
  }
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isValidThemeId(stored)) return stored;
  } catch {
    // ignore storage access errors
  }
  return 'original';
}

function applyThemeTokens(theme: ThemeSpec): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  root.dataset.matMode = String(theme.matMode);
  root.style.colorScheme = theme.colorScheme;
  for (const [token, value] of Object.entries(theme.cssTokens)) {
    root.style.setProperty(token, value);
  }
}

export interface ThemeContextValue {
  theme: ThemeSpec;
  themeId: ThemeId;
  setThemeId: (id: ThemeId) => void;
  cycleTheme: () => ThemeSpec;
  themes: Record<ThemeId, ThemeSpec>;
  themeOrder: readonly ThemeId[];
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>(() => {
    const initial = getInitialThemeId();
    applyThemeTokens(THEMES[initial]);
    return initial;
  });

  const theme = THEMES[themeId] ?? THEMES.original;

  useLayoutEffect(() => {
    applyThemeTokens(theme);
    try {
      window.localStorage.setItem(STORAGE_KEY, theme.id);
    } catch {
      // ignore storage write errors
    }
  }, [theme]);

  const setThemeId = useCallback((nextId: ThemeId) => {
    if (!isValidThemeId(nextId)) return;
    applyThemeTokens(THEMES[nextId]);
    setThemeIdState(nextId);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextId);
    } catch {
      // ignore storage write errors
    }
  }, []);

  const cycleTheme = useCallback(() => {
    const idx = THEME_ORDER.indexOf(themeId);
    const safeIdx = idx >= 0 ? idx : 0;
    const nextId = THEME_ORDER[(safeIdx + 1) % THEME_ORDER.length];
    const nextTheme = THEMES[nextId];
    applyThemeTokens(nextTheme);
    setThemeIdState(nextId);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextId);
    } catch {
      // ignore storage write errors
    }
    return nextTheme;
  }, [themeId]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themeId,
      setThemeId,
      cycleTheme,
      themes: THEMES,
      themeOrder: THEME_ORDER,
    }),
    [theme, themeId, setThemeId, cycleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
