import type { ComponentProps } from 'react';
import { Goo } from './Goo';
import { ROLES, articleFor } from '../data/roles';

export interface HeroRole {
  word: string;
  say?: string;
}

export interface HeroProps {
  broken?: boolean;
  taught: number;
  picked: string | null;
  activeRole?: HeroRole;
  piecesCount: number;
  typed: string;
  onTypedChange: (value: string) => void;
  onTypeTick?: () => void;
  onInputFocusChange?: (focused: boolean) => void;
  onSubmit?: () => void;
  onMerge: () => void;
  onSwap: () => void;
  auto: boolean;
  onToggleAuto: () => void;
  sound: boolean;
  onToggleSound: () => void;
  onAskGoo?: ComponentProps<typeof Goo>['onEngine'];
}

function spokenRole(role: HeroRole): string {
  return (
    role.say ??
    (/^[A-Z]{2}/.test(role.word)
      ? role.word
      : role.word.charAt(0).toLowerCase() + role.word.slice(1))
  );
}

export function Hero({
  broken = false,
  taught,
  picked,
  activeRole,
  piecesCount,
  typed,
  onTypedChange,
  onTypeTick,
  onInputFocusChange,
  onSubmit,
  onMerge,
  onSwap,
  auto,
  onToggleAuto,
  sound,
  onToggleSound,
  onAskGoo,
}: HeroProps) {
  const displayRole =
    !activeRole || activeRole.word === 'Jellico' ? ROLES[0] : activeRole;
  const placeholder = spokenRole(displayRole);
  const article = /^\s*(a|an|the)\s/i.test(typed)
    ? ''
    : articleFor(typed.trim() || placeholder);
  const labelText = `Make ${picked ? 'this one' : 'him'}${article ? ` ${article}` : ''}`;

  const hintText = broken
    ? ''
    : taught === 0
      ? 'Pull hard and a piece comes off.'
      : taught === 1 && piecesCount > 0
        ? 'Change this one, or drop it back on him.'
        : '';

  const autoLabel = auto ? 'Hold still' : 'Carry on changing';
  const soundLabel = sound ? 'Turn sound off' : 'Turn sound on';

  return (
    <section className="hero" id="be" data-stop="be">
      <div className="say">
        <h1>What do you want your agent to be?</h1>
        <p className="sub">
          Jellico is one AI agent that turns into whoever you need. For a big
          job, he splits into a whole team.
        </p>
        {broken && (
          <p>
            This browser can’t draw him. He needs WebGL 2, which any recent
            Chrome, Edge, Safari or Firefox has.
          </p>
        )}
      </div>

      <div className="room">
        <i className="wall" />
        <i className="spot" />
      </div>

      <div className="press">
        <p className="hint">{hintText}</p>
        <form
          className="ask"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit?.();
          }}
        >
          <Goo dark onEngine={onAskGoo} />
          <div className="line">
            <label htmlFor="role">{labelText}</label>
            <input
              id="role"
              value={typed}
              placeholder={placeholder}
              maxLength={40}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="go"
              onChange={(e) => {
                onTypedChange(e.target.value);
                onTypeTick?.();
              }}
              onFocus={() => onInputFocusChange?.(true)}
              onBlur={() => onInputFocusChange?.(false)}
            />
          </div>
          {piecesCount > 0 && (
            <button type="button" className="fat quiet" onClick={onMerge}>
              Merge
            </button>
          )}
          <button type="button" className="fat" onClick={onSwap}>
            Swap
          </button>
        </form>
      </div>

      <p className="credit">
        Concept design <span>by Krishna Sahu</span>
      </p>

      <div className="knobs">
        <button
          type="button"
          onClick={onToggleAuto}
          aria-label={autoLabel}
          title={autoLabel}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={auto ? 'M8 6v12M16 6v12' : 'M8.5 6.2v11.6L18 12z'} />
          </svg>
        </button>
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundLabel}
          title={soundLabel}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d={`M4 9.8v4.4h3.4L12 18V6L7.4 9.8z${
                sound
                  ? 'M15.4 9.2a4 4 0 0 1 0 5.6M18 6.8a7.4 7.4 0 0 1 0 10.4'
                  : 'M16 10l4 4M20 10l-4 4'
              }`}
            />
          </svg>
        </button>
      </div>
    </section>
  );
}
