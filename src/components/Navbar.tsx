import { useCallback, useEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import gsap from 'gsap';
import { Goo } from './Goo';
import { ROLES, articleFor } from '../data/roles';

const EMAIL = 'aryanrana762@gmail.com';

const NAV_LINKS = [
  ['who', 'Who he can be'],
  ['day', 'What he does'],
  ['team', 'How he splits'],
  ['questions', 'Questions'],
] as const;

export interface RoleLabel {
  word: string;
  say?: string;
}

export interface NavbarProps {
  activeSection: string;
  open?: boolean;
  activeRole?: RoleLabel;
  onNavGoo?: ComponentProps<typeof Goo>['onEngine'];
  mobileThemeSlot?: ReactNode;
}

function spokenRole(role: RoleLabel): string {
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

function moveBead(bead: HTMLSpanElement | null, target: HTMLElement | null) {
  if (!bead) return;
  if (!target?.offsetWidth) {
    gsap.to(bead, { opacity: 0, scale: 0.6, duration: 0.25, overwrite: 'auto' });
    return;
  }

  const left = target.offsetLeft;
  const right = left + target.offsetWidth;
  const hidden = Number(gsap.getProperty(bead, 'opacity')) < 0.1;
  const goingRight = left > parseFloat(String(gsap.getProperty(bead, '--l')));

  if (hidden) {
    gsap.set(bead, { '--l': `${left}px`, '--r': `${right}px` });
  }

  const lead = { duration: 0.28, ease: 'power3.out' };
  const lag = { duration: 0.7, ease: 'elastic.out(1, 0.6)', delay: 0.04 };

  gsap.to(bead, { opacity: 1, scale: 1, duration: 0.2, overwrite: true });
  gsap.to(bead, { '--r': `${right}px`, ...(goingRight ? lead : lag) });
  gsap.to(bead, { '--l': `${left}px`, ...(goingRight ? lag : lead) });
}

export function Navbar({
  activeSection,
  open = true,
  activeRole,
  onNavGoo,
  mobileThemeSlot,
}: NavbarProps) {
  const navRef = useRef<HTMLElement>(null);
  const beadRef = useRef<HTMLSpanElement>(null);

  const current = activeSection.split('-')[0];
  const displayRole =
    !activeRole || activeRole.word === 'Jellico' ? ROLES[0] : activeRole;
  const roleText = spokenRole(displayRole);
  const ctaHref = buildMailto(`${articleFor(roleText)} ${roleText}`);

  const snapBead = useCallback(() => {
    const activeLink =
      navRef.current?.querySelector<HTMLElement>('[aria-current]') ?? null;
    moveBead(beadRef.current, activeLink);
  }, []);

  useEffect(() => {
    snapBead();
  }, [current, open, snapBead]);

  return (
    <header className="nav" onPointerLeave={snapBead}>
      <Goo onEngine={onNavGoo} />
      <a className="logo" href="#be">
        Jellico
      </a>
      <nav ref={navRef} aria-label="On this page">
        <span ref={beadRef} className="bead" />
        {NAV_LINKS.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            aria-current={current === id ? 'true' : undefined}
            onPointerEnter={(e) => moveBead(beadRef.current, e.currentTarget)}
            onFocus={(e) => moveBead(beadRef.current, e.currentTarget)}
          >
            {label}
          </a>
        ))}
      </nav>
      {mobileThemeSlot}
      <a
        className="cta"
        href={ctaHref}
        onClick={() => {
          document.querySelector('#get')?.scrollIntoView({ behavior: 'smooth' });
        }}
      >
        <Goo dark />
        <span>Get Jellico</span>
      </a>
    </header>
  );
}
