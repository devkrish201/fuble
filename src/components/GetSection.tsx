import { useEffect, useRef, useState } from 'react';
import { Goo } from './Goo';
import { ROLES, articleFor } from '../data/roles';

const EMAIL = 'aryanrana762@gmail.com';

export interface GetSectionRole {
  word: string;
  say?: string;
}

export interface GetSectionProps {
  activeRole?: GetSectionRole;
  onCheer?: () => void;
  onTypeTick?: () => void;
}

function spokenRole(role: GetSectionRole): string {
  return (
    role.say ??
    (/^[A-Z]{2}/.test(role.word)
      ? role.word
      : role.word.charAt(0).toLowerCase() + role.word.slice(1))
  );
}

function buildMailto(want: string): string {
  const body = `Hi! I saw Jellico and I want one.\r\n\r\nMine should be ${want}.\r\n\r\n`;
  return `mailto:${EMAIL}?subject=I%20want%20a%20Jellico&body=${encodeURIComponent(body)}`;
}

export function GetSection({
  activeRole,
  onCheer,
  onTypeTick,
}: GetSectionProps) {
  const [want, setWant] = useState('');
  const [copied, setCopied] = useState(false);
  const ctaRef = useRef<HTMLAnchorElement>(null);
  const emailRef = useRef<HTMLSpanElement>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const displayRole =
    !activeRole || activeRole.word === 'Jellico' ? ROLES[0] : activeRole;
  const placeholder = spokenRole(displayRole);
  const target = want.trim() || placeholder;
  const article = /^(a|an|the)\s/i.test(target) ? '' : articleFor(target);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2500);
    } catch {
      if (emailRef.current) {
        window.getSelection()?.selectAllChildren(emailRef.current);
      }
    }
  };

  return (
    <section className="get" id="get" data-stop="get">
      <div className="say">
        <h2>Take him home.</h2>
        <p className="sub">
          He’s a concept design for now. Say who you would want him to be, and
          it goes to the person who made him.
        </p>
      </div>

      <div className="room">
        <i className="wall" />
        <i className="spot" />
      </div>

      <div className="press">
        <p className="hint">
          Opens your email app. Or write to{' '}
          <span className="address">
            <span ref={emailRef}>{EMAIL}</span>{' '}
            <button type="button" onClick={handleCopy}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          </span>
        </p>

        <form
          className="ask"
          onSubmit={(e) => {
            e.preventDefault();
            ctaRef.current?.click();
          }}
        >
          <Goo dark />
          <div className="line">
            <label htmlFor="want">
              Mine should be{article ? ` ${article}` : ''}
            </label>
            <input
              id="want"
              value={want}
              placeholder={placeholder}
              maxLength={60}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="send"
              onChange={(e) => {
                setWant(e.target.value);
                onTypeTick?.();
              }}
            />
          </div>
          <a
            ref={ctaRef}
            className="fat"
            href={buildMailto(`${article} ${target}`.trim())}
            onClick={() => onCheer?.()}
          >
            Get Jellico
          </a>
        </form>
      </div>
    </section>
  );
}
