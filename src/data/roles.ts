import type { FlavorKey } from '../theme/themes';
import type { WorkMode } from '../engine/sdf';

export interface ResolvedRole {
  word: string;
  mold: string;
  flavour: FlavorKey;
  say?: string;
  does?: string;
  work?: WorkMode;
}

export interface CuratedRole extends ResolvedRole {
  does: string;
  work: WorkMode;
}

export interface DayStop {
  stop: `day-${1 | 2 | 3 | 4}`;
  hour: string;
  role: CuratedRole;
  ask: string;
  does: string;
  gets: string;
}

export interface TeamMate {
  id: `t${0 | 1 | 2 | 3}`;
  word: string;
  doing: string;
  role: CuratedRole;
}

export interface BossScenario {
  ask: string;
  yes: readonly [label: string, reply: string, mold: string];
  no: readonly [label: string, reply: string, mold: string];
}

export const ROLES: readonly CuratedRole[] = [
  {
    word: 'Writer',
    mold: 'pencil',
    flavour: 'lemon',
    work: 'scribble',
    does: 'drafts the post, fixes the grammar and finds the headline.',
  },
  {
    word: 'Designer',
    mold: 'nib',
    flavour: 'grape',
    work: 'scribble',
    does: 'sketches the logo, picks the colours and lays out the page.',
  },
  {
    word: 'Researcher',
    mold: 'magnifier',
    flavour: 'orange',
    work: 'scan',
    does: 'reads the long reports and brings back the short version.',
  },
  {
    word: 'Coder',
    mold: 'code',
    flavour: 'lime',
    work: 'pump',
    does: 'builds the page, finds the bug and tells you what it was.',
  },
  {
    word: 'Support',
    mold: 'headset',
    flavour: 'blueberry',
    say: 'support agent',
    work: 'pump',
    does: 'answers the easy questions and passes you the hard ones.',
  },
  {
    word: 'Marketer',
    mold: 'megaphone',
    flavour: 'strawberry',
    work: 'pump',
    does: 'plans the launch, writes the ads and checks what worked.',
  },
  {
    word: 'Analyst',
    mold: 'chart',
    flavour: 'mint',
    work: 'pump',
    does: 'turns a messy spreadsheet into one clear chart.',
  },
  {
    word: 'Lawyer',
    mold: 'scales',
    flavour: 'cola',
    work: 'rock',
    does: 'reads the contract and marks the parts to worry about.',
  },
  {
    word: 'Teacher',
    mold: 'cap',
    flavour: 'lemon',
    work: 'rock',
    does: 'explains it again, slower, with a better example.',
  },
  {
    word: 'Sales',
    mold: 'phone',
    flavour: 'grape',
    say: 'sales rep',
    work: 'rock',
    does: 'finds the leads, says hello first and follows up.',
  },
  {
    word: 'HR',
    mold: 'people',
    flavour: 'orange',
    say: 'HR manager',
    work: 'hop',
    does: 'sorts the applications and books the interviews.',
  },
  {
    word: 'Accountant',
    mold: 'calculator',
    flavour: 'lime',
    work: 'pump',
    does: 'files the receipts and shows you where the money went.',
  },
  {
    word: 'Founder',
    mold: 'rocket',
    flavour: 'mint',
    work: 'hop',
    does: 'pokes holes in the idea, then helps you pitch it.',
  },
  {
    word: 'Painter',
    mold: 'brush',
    flavour: 'strawberry',
    work: 'scribble',
    does: 'paints the picture you have in your head.',
  },
  {
    word: 'Assistant',
    mold: 'calendar',
    flavour: 'blueberry',
    work: 'hop',
    does: 'books the meeting, moves the meeting, remembers the meeting.',
  },
  {
    word: 'Coach',
    mold: 'whistle',
    flavour: 'orange',
    work: 'pump',
    does: 'sets the goal with you and asks how it is going.',
  },
];

function findRole(word: string): CuratedRole {
  const found = ROLES.find((r) => r.word === word);
  if (!found) {
    throw new Error(`Unknown curated role: ${word}`);
  }
  return found;
}

export const DAY_STOPS: readonly DayStop[] = [
  {
    stop: 'day-1',
    hour: '9 am',
    role: findRole('Lawyer'),
    ask: 'Read this lease before I sign it.',
    does: 'He reads all 14 pages, marks the two lines that could cost you, and writes down what to ask for instead.',
    gets: 'one page of notes in plain words.',
  },
  {
    stop: 'day-2',
    hour: '11 am',
    role: findRole('Accountant'),
    ask: 'Did we make money in March?',
    does: 'He sorts the receipts, adds it all up, and finds the supplier who charged you twice.',
    gets: 'one number, and the three things that moved it.',
  },
  {
    stop: 'day-3',
    hour: '2 pm',
    role: findRole('Support'),
    ask: 'People keep asking if we do gluten-free.',
    does: 'He answers the easy messages the way you would, and keeps the ones that need a person for you.',
    gets: 'two messages to read instead of forty.',
  },
  {
    stop: 'day-4',
    hour: '6 pm',
    role: findRole('Teacher'),
    ask: 'Help my son with his fractions.',
    does: 'He explains it with slices of cake, then again another way, for as long as it takes.',
    gets: 'finished homework and a quiet evening.',
  },
];

export const TEAM_MATES: readonly TeamMate[] = [
  {
    id: 't0',
    word: 'Designer',
    doing: 'draws the pages',
    role: findRole('Designer'),
  },
  {
    id: 't1',
    word: 'Writer',
    doing: 'writes the menu',
    role: findRole('Writer'),
  },
  {
    id: 't2',
    word: 'Coder',
    doing: 'builds the site',
    role: findRole('Coder'),
  },
  {
    id: 't3',
    word: 'Marketer',
    doing: 'tells the town',
    role: findRole('Marketer'),
  },
];

export const BOSS_SCENARIOS: readonly BossScenario[] = [
  {
    ask: 'The newsletter is ready for 214 people. Shall I send it?',
    yes: ['Yes, send it', 'Sent. I’ll tell you when people write back.', 'tick'],
    no: ['Not yet', 'Okay. It stays here until you say so.', 'clock'],
  },
  {
    ask: 'The flour bill is due on Friday. Shall I pay it?',
    yes: ['Yes, pay it', 'Paid. The receipt is with the others.', 'tick'],
    no: ['Not yet', 'Okay. I’ll ask you again on Thursday.', 'clock'],
  },
  {
    ask: 'I found 1,200 blurry photos. Shall I delete them?',
    yes: ['Yes, delete', 'Gone. You can have them back for 30 days.', 'tick'],
    no: ['Keep them', 'Kept. Every last blurry one.', 'heart'],
  },
];

export const FAQ_ITEMS: ReadonlyArray<readonly [question: string, answer: string]> = [
  [
    'Can I use him today?',
    'No. Jellico is a concept design by Krishna Sahu. There is no app behind this page yet. If you want one, press Get Jellico and say what for.',
  ],
  [
    'Why is he made of jelly?',
    'Jelly can take any shape and still be the same jelly. You get to know one character, and he changes to suit the work.',
  ],
  [
    'Why one agent instead of sixteen?',
    'Sixteen agents are sixteen things to set up, and you have to know which one to ask. With one, you just say what you need.',
  ],
  [
    'How many can he split into?',
    'As many as the job has parts. On this page you can pull off 6 pieces and change each one.',
  ],
  [
    'What can I do with him here?',
    'Poke him, pull him, and drag a piece off. Swipe through everybody he can be, or type any job at the top of the page and he turns into it.',
  ],
  [
    'How is the page made?',
    'With React, TypeScript, GSAP and WebGL 2. He is drawn live in your browser while you watch, so nothing here is a video.',
  ],
];

export const INTRO_WHIRL_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['Writer', 'Lawyer'],
  ['Designer', 'Support'],
  ['Coder', 'Marketer'],
  ['Researcher', 'Teacher'],
  ['Analyst', 'Founder'],
  ['Accountant', 'HR'],
];

const NAMED_CAST_KEYS = [
  'ball',
  'magnifier',
  'pencil',
  'code',
  'pin',
  'coin',
  'book',
  'heart',
  'bulb',
  'clock',
  'chart',
  'shield',
  'brush',
  'chat',
  'rocket',
  'gear',
  'wrench',
  'music',
  'camera',
  'chef',
  'scales',
  'megaphone',
  'cup',
  'house',
  'plane',
  'trophy',
  'mail',
  'flask',
  'key',
  'tick',
  'star',
  'dumbbell',
  'cloud',
  'headset',
  'people',
  'calculator',
  'cap',
  'nib',
  'phone',
  'calendar',
  'clipboard',
  'whistle',
  'bell',
  'briefcase',
  'question',
  'football',
  'bed',
] as const;

const ROLE_FLAVOURS: readonly FlavorKey[] = [
  'strawberry',
  'orange',
  'lemon',
  'lime',
  'blueberry',
  'grape',
  'cola',
  'mint',
];

const RAW_KEYWORDS = `
pencil: writer author novelist poet blogger copywriter scriptwriter copy journalist scribe screenwriter ghostwriter storyteller reporter essayist pen pencil writing write blog blogs content newsletter proofreader grammar script scripts resume cv caption captions
nib: designer design ux ui figma logo logos brand branding graphic graphics vector layout
magnifier: researcher research detective investigator sleuth spy search searcher inspector sherlock seo scholar competitor competitors facts factchecker secret
code: coder code coding developer programmer dev software debugger debug frontend backend fullstack webmaster web website websites webpage page app apps devops api sql python javascript typescript java hacker database infrastructure
headset: support customer customers helpdesk service callcenter helpline complaints refunds voice
megaphone: marketer marketing advertiser ads ad advertising promoter announcer publicist publicity growth campaign campaigns pr hype cheerleader
chart: data statistician forecaster economist numbers stats excel spreadsheet spreadsheets bi reports reporting insights trends trend dashboard metrics
scales: lawyer legal law judge solicitor attorney barrister mediator advocate contract contracts paralegal vakil
people: hr recruiter recruiting recruitment hiring headhunter talent people onboarding team staff workforce
cap: teacher tutor professor lecturer educator teaching tutoring student homework exam exams quiz learning study university college guruji masterji
phone: sales salesperson salesman saleswoman seller sdr bdr closer telecaller caller outreach leads leadgen prospecting prospector calls
calculator: accountant accounting accounts bookkeeper bookkeeping budgeter budget budgets budgeting tax taxes ca invoice invoices invoicing payroll expense expenses cfo finance finances financial maths math calculator
brush: painter artist illustrator paint painting art illustration image images picture pictures drawing sketch decorator stylist
calendar: secretary scheduler scheduling schedule calendar organiser organizer pa ea va virtual reminder reminders meeting meetings event events appointment appointments day
rocket: founder cofounder astronaut launcher launch nasa startup startups innovator
whistle: referee motivation motivator accountability habit habits captain whistle life
briefcase: strategy business ceo coo cmo boss entrepreneur career careers job jobs interview interviews corporate procurement account
clipboard: project projects product pm scrum agile tester testing test qa quality compliance auditor audit todo todos checklist task tasks coordinator supply inventory logistics
mail: email emails inbox mail postman mailman emailer correspondent courier messenger postie gmail outlook
chat: translator translation interpreter language languages chatbot greeter negotiator negotiation talker gossip english hindi spanish french chat whatsapp
book: librarian historian reader reading school book books bookworm summary summaries summariser summarizer notes note notetaker transcript transcripts minutes docs document documents documentation knowledge wiki
bulb: inventor thinker genius brainstormer brainstorm brainstorming philosopher idea ideas creative creativity prompt prompts
coin: banker bank money saver savings cashier treasurer investor investing investment investments crypto trader trading stock stocks wealth loan loans
heart: social instagram tiktok twitter linkedin community influencer therapist friend dost matchmaker carer caregiver companion dating romantic lover valentine boyfriend girlfriend bestie wellness
shield: security bodyguard guard protector moderator bouncer guardian antivirus privacy safety fraud risk
gear: ops operations operator automation automator workflow workflows factory mechanical orchestrator admin administrator system systems process
bell: receptionist reception frontdesk concierge bell
camera: photographer photo photos videographer video videos filmmaker vlogger cameraman youtube reels
clock: timekeeper alarm timer clock
star: critic celebrity star superstar reviews
football: footballer football soccer
👑: king queen prince princess ruler royal maharaja
📰: news newspaper digest headlines
🎉: party celebration
chef: chef cook kitchen recipe recipes caterer cooking meal meals food masterchef
pin: local explorer navigator tourist maps map directions
plane: pilot traveller traveler travel trip holiday flight flights steward tours
wrench: plumber mechanic fixer handyman repairman technician repair
music: dj musician composer producer band playlist music
cup: barista waiter tea chai coffee waitress
house: realtor landlord housekeeper broker home house estate property rent
trophy: champion winner athlete sportsman
flask: chemist alchemist lab biologist science
key: locksmith doorman password passwords access
dumbbell: trainer gym bodybuilder lifter fitness gymbro
cloud: weatherman meteorologist weather cloud
bed: hotelier sleeper napper sleep
🩺: doctor nurse physician medic vet surgeon
🦷: dentist
🌷: florist flower tulip
🪴: gardener plant botanist
🌵: cactus
🌳: tree environmentalist
🐱: cat kitten kitty billi
🐶: dog puppy doggo kutta
🦊: fox
🐙: octopus squid
🦄: unicorn
🐻: bear teddy
🐸: frog
🦆: duck
🐟: fish goldfish
🐝: bee
🦋: butterfly
🐢: turtle tortoise
🦖: dinosaur dino trex
🐉: dragon
🐧: penguin
🦉: owl
🐘: elephant hathi
🦁: lion sher
🐯: tiger
🐵: monkey bandar
🐼: panda
🐰: rabbit bunny
🐴: horse
🐷: pig
🐔: chicken hen murgi
🐍: snake
🦈: shark
🐋: whale
🐬: dolphin
🦇: bat vampire batman dracula
⚓: pirate sailor
🎩: magician butler gentleman
🤠: cowboy
👻: ghost bhoot
👽: alien
⚡: electrician superhero hero lightning
🎸: guitarist rockstar guitar rocker
🥁: drummer tabla
🎹: pianist piano
🎻: violinist violin
🎤: singer rapper comedian comic host podcaster
🎬: movie movies film
🎭: actor actress drama
🎮: gamer streamer game
♟️: chess
🏏: cricketer cricket batsman bowler
🏀: basketball
🎾: tennis
🥊: boxer fighter boxing
🏄: surfer
🚲: cyclist bike cycle bicycle
🏍️: biker motorcycle
🚗: driver car racer chauffeur
🚕: taxi cab
🚒: firefighter fireman
🚓: police cop policeman
🚚: trucker delivery mover truck
🚜: farmer tractor kisan
🧹: cleaner maid janitor bai
✂️: barber hairdresser
🧵: tailor seamstress
💄: makeup beautician
👗: fashion model
👟: runner sneaker
🍕: pizza
🍔: burger
🍩: donut doughnut
🍦: icecream
🎂: birthday baker cake
🍣: sushi
🍎: nutritionist dietitian apple
🍌: banana
🥑: avocado
🌮: taco
🧁: cupcake
🥟: momo dumpling
🥭: mango
🌍: geographer world earth
🌙: astrologer moon
☀️: sun optimist
🔥: fire hot
💎: jeweller jeweler diamond
🧲: recruiter magnet headhunter
🤡: clown joker
🎁: gift santa
🧠: psychologist brain psychiatrist
🔮: psychic oracle fortuneteller
🧸: babysitter nanny toy
🛒: shopper grocer shopping
🎒: student
💍: wedding
🪑: carpenter furniture
`;

const RAW_SUFFIXES = `
calendar: assistant planner executive
briefcase: manager strategist consultant advisor adviser director lead head officer partner associate
chart: analyst
whistle: coach
gear: engineer
flask: scientist
house: architect
clipboard: reviewer checker tracker monitor
pencil: editor
magnifier: finder scout hunter scraper
wrench: builder maker
bulb: creator
cap: mentor guru
headset: helper rep representative
pin: guide
🤖: robot android bot
🥷: ninja assassin
🧙: wizard witch sorcerer
`;

function buildLookup(raw: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of raw.trim().split('\n')) {
    const [mold, words] = line.split(': ');
    for (const word of words.split(' ')) {
      if (!map.has(word)) {
        map.set(word, mold);
      }
    }
  }
  return map;
}

const PRIMARY_KEYWORDS = buildLookup(RAW_KEYWORDS);
const SUFFIX_KEYWORDS = buildLookup(RAW_SUFFIXES);

for (const cast of NAMED_CAST_KEYS) {
  if (cast !== 'ball' && !PRIMARY_KEYWORDS.has(cast)) {
    PRIMARY_KEYWORDS.set(cast, cast);
  }
}

function lookupWord(map: Map<string, string>, word: string): string | undefined {
  return (
    map.get(word) ??
    (word.endsWith('s') ? map.get(word.slice(0, -1)) : undefined) ??
    (word.endsWith('es') ? map.get(word.slice(0, -2)) : undefined)
  );
}

function matchTokens(map: Map<string, string>, tokens: readonly string[]): string | undefined {
  return [...tokens]
    .reverse()
    .map((tok) => lookupWord(map, tok.toLowerCase()))
    .find(Boolean);
}

const FILLER_RE =
  /^(a|an|the|my|our|your|some|good|great|best|really|very|be|is|it|him|her|them|make|want|need|i|to|into|like|me|please)$/i;

const GENERIC_AGENT_RE =
  /^(agent|assistant|ai|bot|someone|somebody|something|person|one|guy|tool|helper)$/i;

const ACRONYMS = new Set(
  'hr seo qa pm ceo cfo cto coo cmo pr ai dj pa ea va ca ux ui sdr bdr crm api sql mc tv vc vp pt'.split(
    ' ',
  ),
);

const EMOJI_RE = /\p{Extended_Pictographic}/u;

function formatAcronyms(text: string): string {
  return text
    .split(' ')
    .map((tok) => (ACRONYMS.has(tok.toLowerCase()) ? tok.toUpperCase() : tok))
    .join(' ');
}

export function spokenRole(role: { word: string; say?: string }): string {
  return (
    role.say ??
    (/^[A-Z]{2}/.test(role.word)
      ? role.word
      : role.word.charAt(0).toLowerCase() + role.word.slice(1))
  );
}

export function articleFor(text: string): 'a' | 'an' {
  const first = formatAcronyms(text.trim()).split(' ')[0] ?? '';
  if (/^[A-Z]{2,}$/.test(first)) {
    return /^[AEFHILMNORSX]/.test(first) ? 'an' : 'a';
  }
  return /^[aeiou]/i.test(first) && !/^(uni|use|eu|one)/i.test(first)
    ? 'an'
    : 'a';
}

export function resolveRole(
  raw: string,
  currentFlavour?: FlavorKey,
): ResolvedRole | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let hash = 7;
  for (const ch of trimmed.toLowerCase()) {
    hash = (hash * 31 + (ch.codePointAt(0) ?? 0)) % 9973;
  }

  const pickFlavour = (preferred?: FlavorKey): FlavorKey => {
    if (preferred && preferred !== currentFlavour) return preferred;
    const candidate = ROLE_FLAVOURS[hash % ROLE_FLAVOURS.length];
    return candidate === currentFlavour
      ? ROLE_FLAVOURS[(hash + 1) % ROLE_FLAVOURS.length]
      : candidate;
  };

  const emoji = [...new Intl.Segmenter().segment(trimmed)]
    .map((seg) => seg.segment)
    .find((seg) => EMOJI_RE.test(seg));

  if (emoji) {
    return { word: 'Ta-da', mold: emoji, flavour: pickFlavour() };
  }

  let tokens = trimmed
    .replace(/[^\p{L}\p{M}\p{N}\s'-]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const firstMeaningful = tokens.findIndex((tok) => !FILLER_RE.test(tok));
  if (firstMeaningful > 0) {
    tokens = tokens.slice(firstMeaningful);
  }
  if (!tokens.length) return null;

  const clauseIdx = tokens.findIndex(
    (tok, idx) => idx > 0 && /^(who|that|which|for|with|to|and)$/i.test(tok),
  );
  let head = clauseIdx > 0 ? tokens.slice(0, clauseIdx) : tokens;
  let tail = clauseIdx > 0 ? tokens.slice(clauseIdx + 1) : [];

  if (tail.length && head.every((tok) => GENERIC_AGENT_RE.test(tok))) {
    const tailStart = tail.findIndex((tok) => !FILLER_RE.test(tok));
    if (tailStart >= 0) {
      head = tail.slice(tailStart);
      tail = [];
    }
  }

  const lastWord = head[head.length - 1].toLowerCase();
  const prefixKey =
    lastWord.length > 3
      ? [...PRIMARY_KEYWORDS.keys()].find((key) => key.startsWith(lastWord))
      : undefined;

  const mold =
    matchTokens(PRIMARY_KEYWORDS, head) ??
    matchTokens(PRIMARY_KEYWORDS, tail) ??
    matchTokens(SUFFIX_KEYWORDS, head) ??
    (prefixKey ? PRIMARY_KEYWORDS.get(prefixKey) : undefined) ??
    (head.every((tok) => GENERIC_AGENT_RE.test(tok))
      ? 'ball'
      : [...head[0]][0].toUpperCase());

  let label = '';
  for (const tok of head) {
    if (label && label.length + tok.length > 22) break;
    label = label ? `${label} ${tok}` : tok.slice(0, 22);
  }
  label = formatAcronyms(label);

  const chars = [...label];
  const word = chars[0].toUpperCase() + chars.slice(1).join('');
  const curated =
    ROLES.find((r) => r.word === word) ?? ROLES.find((r) => r.mold === mold);

  return {
    word,
    mold,
    flavour: pickFlavour(curated?.flavour),
  };
}
