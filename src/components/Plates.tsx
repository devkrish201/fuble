import type { CSSProperties } from 'react';

const TEAM_MATES = [
  { id: 't0', word: 'Designer', doing: 'draws the pages' },
  { id: 't1', word: 'Writer', doing: 'writes the menu' },
  { id: 't2', word: 'Coder', doing: 'builds the site' },
  { id: 't3', word: 'Marketer', doing: 'tells the town' },
] as const;

export interface PlateCoord {
  x: number;
  y: number;
  visible?: boolean;
}

export interface PulledPiece {
  id: string;
  role: {
    word: string;
    say?: string;
  };
}

export interface PlatesProps {
  pieces: readonly PulledPiece[];
  picked: string | null;
  onSelectPiece: (id: string) => void;
  out: 'team' | 'row' | null;
  plates?: Record<string, PlateCoord> | ReadonlyMap<string, PlateCoord>;
  onTag?: (id: string, el: HTMLElement | null) => void;
}

function getCoord(
  plates: PlatesProps['plates'],
  id: string,
): PlateCoord | undefined {
  if (!plates) return undefined;
  return plates instanceof Map
    ? plates.get(id)
    : (plates as Record<string, PlateCoord>)[id];
}

function plateStyle(
  coord: PlateCoord | undefined,
  useTag: boolean,
): CSSProperties | undefined {
  if (useTag && !coord) return undefined;
  if (!coord || coord.visible === false) {
    return { display: 'none' };
  }
  return {
    transform: `translate3d(${coord.x.toFixed(1)}px, ${coord.y.toFixed(1)}px, 0)`,
  };
}

export function Plates({
  pieces,
  picked,
  onSelectPiece,
  out,
  plates,
  onTag,
}: PlatesProps) {
  const useTag = Boolean(onTag);
  return (
    <>
      {pieces.map(({ id, role }) => (
        <button
          key={id}
          ref={onTag ? (el) => onTag(id, el) : undefined}
          type="button"
          className="plate"
          aria-pressed={picked === id}
          onClick={() => onSelectPiece(id)}
          style={plateStyle(getCoord(plates, id), useTag) ?? { display: 'none' }}
        >
          <b key={role.word}>{role.word}</b>
        </button>
      ))}
      {out === 'team' &&
        TEAM_MATES.map(({ id, word, doing }, index) => (
          <p
            key={id}
            ref={onTag ? (el) => onTag(id, el) : undefined}
            className="plate mate"
            style={plateStyle(getCoord(plates, id), useTag) ?? { display: 'none' }}
          >
            <b style={{ animationDelay: `${0.8 + index * 0.12}s` }}>
              {word}
              <span>{doing}</span>
            </b>
          </p>
        ))}
      <p className="hidden" aria-live="polite">
        {pieces.length > 0 ? `${pieces.length} of 6 pieces are out` : ''}
      </p>
    </>
  );
}
