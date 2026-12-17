import { useRef, useState } from 'react';
import { Goo } from './Goo';
import { BOSS_SCENARIOS, type BossScenario } from '../data/roles';

const BOSS_VOWS = [
  [
    'He asks first.',
    'Anything that sends, spends or deletes waits for your yes. Try it with him.',
  ],
  [
    'He shows his work.',
    'Every answer says where it came from, so you can check it.',
  ],
  [
    'He owns up.',
    'When he isn’t sure, he says so instead of guessing.',
  ],
  [
    'He forgets when you ask.',
    'Tell him to drop something, and it’s gone.',
  ],
] as const;

export interface BossSectionProps {
  onAction?: (kind: 'yes' | 'no' | 'next', scenario: BossScenario) => void;
}

export function BossSection({ onAction }: BossSectionProps) {
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<'yes' | 'no' | null>(null);
  const primaryButtonRef = useRef<HTMLButtonElement>(null);

  const scenario = BOSS_SCENARIOS[index % BOSS_SCENARIOS.length];

  const handleDecision = (kind: 'yes' | 'no') => {
    setChoice(kind);
    primaryButtonRef.current?.focus({ preventScroll: true });
    onAction?.(kind, scenario);
  };

  const handleNext = () => {
    const nextIndex = index + 1;
    setChoice(null);
    setIndex(nextIndex);
    onAction?.('next', BOSS_SCENARIOS[nextIndex % BOSS_SCENARIOS.length]);
  };

  return (
    <section className="boss" id="boss" data-stop="boss">
      <div className="room">
        <i className="spot" />
        <div className="wish">
          <Goo most={38} />
          <p key={`${index}${choice}`} aria-live="polite">
            {choice ? scenario[choice][1] : scenario.ask}
          </p>
          <div>
            <button
              ref={primaryButtonRef}
              type="button"
              className="fat"
              onClick={() => (choice ? handleNext() : handleDecision('yes'))}
            >
              {choice ? 'What else?' : scenario.yes[0]}
            </button>
            {!choice && (
              <button
                type="button"
                className="fat quiet"
                onClick={() => handleDecision('no')}
              >
                {scenario.no[0]}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="vows">
        <h2>You stay the boss.</h2>
        <ul>
          {BOSS_VOWS.map(([title, body]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
