import { Goo } from './Goo';

const TEAM_STEPS = [
  [
    'Give him the whole job.',
    'Say it in one line, the way you would to a friend.',
  ],
  [
    'He splits into a team.',
    'A designer, a writer, a coder and a marketer come off him, and all work at the same time.',
  ],
  [
    'They melt back into one.',
    'You get one finished job from one agent. There is nobody to chase.',
  ],
] as const;

const MATE_IDS = ['t0', 't1', 't2', 't3'] as const;

export interface TeamSectionProps {
  step: number;
  whole?: boolean;
}

export function TeamSection({ step, whole = true }: TeamSectionProps) {
  return (
    <section className="team" id="team" data-stop="team">
      <div className="hold">
        <div className="tale">
          <h2>
            <span>Too big for one?</span> <span>He splits.</span>
          </h2>
          <ol>
            {TEAM_STEPS.map(([title, description], index) => (
              <li key={title} className={index === step ? 'on' : undefined}>
                <h3>{title}</h3>
                <div>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="room">
          <i className="spot" />
          {MATE_IDS.map((id) => (
            <i key={id} className="mate" />
          ))}
          <p
            className={step === 0 ? 'bubble on' : 'bubble'}
            aria-hidden={step !== 0}
          >
            <Goo dark />
            Get my bakery online by Friday.
          </p>
          <p
            className={step === 2 && whole ? 'bubble his on' : 'bubble his'}
            aria-hidden={step !== 2}
          >
            <Goo />
            Done! Your bakery is open online.
          </p>
        </div>
      </div>
    </section>
  );
}
