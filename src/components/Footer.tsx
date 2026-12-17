const FOOTER_LINKS = [
  ['be', 'Back to the top'],
  ['who', 'Who he can be'],
  ['day', 'What he does'],
  ['team', 'How he splits'],
  ['boss', 'Who is the boss'],
  ['questions', 'Questions'],
] as const;

export function Footer() {
  return (
    <footer>
      <nav aria-label="Around the page">
        {FOOTER_LINKS.map(([id, label]) => (
          <a key={id} href={`#${id}`}>
            {label}
          </a>
        ))}
      </nav>
      <p>
        <b>© 2026 Krishna Sahu. All rights reserved.</b>
      </p>
      <p>
        Jellico is a concept design, not a real product. The bakery and its
        numbers are made up.
      </p>
    </footer>
  );
}
