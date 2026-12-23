// Made-up forum content for demo mode (store and website screenshots). Every member, post and message here is
// invented. Times are minutes before now. Post HTML is what ScubaBoard puts inside `.bbWrapper`.

export type DemoMember = {
  id: number;
  name: string;
  title: string;
  location: string;
  messages: number;
  score: number;
  /** Years ago they joined. */
  joined: number;
  /** Has ScubaBoard's supporter badge. */
  supporter?: boolean;
  /** Has ScubaBoard's staff badge. */
  staff?: boolean;
};

export const MEMBERS = {
  me: {
    id: 5001,
    name: 'TidepoolTess',
    title: 'Kelp forest regular',
    location: 'Monterey, California',
    messages: 1284,
    score: 3906,
    joined: 6,
  },
  nell: {
    id: 5002,
    name: 'NudibranchNell',
    title: 'Macro addict',
    location: 'Anilao',
    messages: 4210,
    score: 11320,
    joined: 9,
  },
  dev: {
    id: 5003,
    name: 'DecoStopDev',
    title: 'Instructor',
    location: 'Gulf Coast',
    messages: 7718,
    score: 15102,
    joined: 12,
  },
  harper: {
    id: 5004,
    name: 'HalocineHarper',
    title: 'Cave diver',
    location: 'High Springs, Florida',
    messages: 2933,
    score: 8840,
    joined: 8,
  },
  bo: {
    id: 5005,
    name: 'Backplate_Bo',
    title: 'Gear tinkerer',
    location: 'Great Lakes',
    messages: 1675,
    score: 4122,
    joined: 5,
  },
  marisol: {
    id: 5006,
    name: 'MantaMarisol',
    title: 'Liveaboard regular',
    location: 'Lisbon',
    messages: 912,
    score: 3377,
    joined: 4,
    supporter: true,
  },
  carver: {
    id: 5007,
    name: 'CenoteCarver',
    title: 'Cavern guide',
    location: 'Tulum',
    messages: 3304,
    score: 9020,
    joined: 10,
  },
  dmitri: {
    id: 5008,
    name: 'DrysuitDmitri',
    title: 'Cold water diver',
    location: 'Baltic coast',
    messages: 640,
    score: 1311,
    joined: 3,
  },
  ria: {
    id: 5009,
    name: 'ReefCheckRia',
    title: 'Survey volunteer',
    location: 'Queensland',
    messages: 1188,
    score: 4570,
    joined: 7,
  },
  sol: {
    id: 5010,
    name: 'SidemountSol',
    title: 'Sidemount instructor',
    location: 'Ginnie Springs',
    messages: 2051,
    score: 6233,
    joined: 6,
  },
  walt: {
    staff: true,
    id: 5011,
    name: 'WreckRatWalt',
    title: 'Wreck diver',
    location: 'North Carolina',
    messages: 5402,
    score: 12876,
    joined: 14,
  },
  gus: {
    id: 5012,
    name: 'GasBlenderGus',
    title: 'Gas blender',
    location: 'Malta',
    messages: 6120,
    score: 17044,
    joined: 11,
  },
  bea: { id: 5013, name: 'BlueHoleBea', title: 'New diver', location: 'Dahab', messages: 23, score: 41, joined: 0 },
} satisfies Record<string, DemoMember>;

export type Who = keyof typeof MEMBERS;
export const ME = MEMBERS.me;

export const CATEGORIES: {
  id: number;
  title: string;
  forums: { id: number; title: string; description: string; threads: string; messages: string; unread?: boolean }[];
}[] = [
  {
    id: 1,
    title: 'Dive science',
    forums: [
      {
        id: 11,
        title: 'Diving Physics & Physiology',
        description: 'Gas laws, decompression theory and how the body handles pressure.',
        threads: '2.4K',
        messages: '31.8K',
        unread: true,
      },
      {
        id: 12,
        title: 'Dive Planning & Gas Management',
        description: 'Turn pressures, reserves and planning tools.',
        threads: '1.1K',
        messages: '14.2K',
      },
    ],
  },
  {
    id: 2,
    title: 'Technical diving',
    forums: [
      {
        id: 21,
        title: 'Rebreathers',
        description: 'CCR and SCR units, bailout and training.',
        threads: '3.2K',
        messages: '48.9K',
        unread: true,
      },
      {
        id: 22,
        title: 'Cave Diving',
        description: 'Cave and cavern diving, line protocol and trips.',
        threads: '1.9K',
        messages: '27.5K',
        unread: true,
      },
      {
        id: 23,
        title: 'Wreck Diving',
        description: 'Penetration, history and wreck trips.',
        threads: '960',
        messages: '11.4K',
      },
    ],
  },
  {
    id: 3,
    title: 'Travel',
    forums: [
      {
        id: 31,
        title: 'Dive Travel',
        description: 'Trip reports, destinations and dive operators.',
        threads: '6.8K',
        messages: '72.1K',
        unread: true,
      },
      {
        id: 32,
        title: 'Liveaboards',
        description: 'Boats, routes and life on board.',
        threads: '1.4K',
        messages: '16.0K',
      },
    ],
  },
  {
    id: 4,
    title: 'Gear',
    forums: [
      {
        id: 41,
        title: 'Gear Talk',
        description: 'Regulators, BCDs, computers and exposure suits.',
        threads: '9.1K',
        messages: '120K',
        unread: true,
      },
      {
        id: 42,
        title: 'Underwater Photography',
        description: 'Cameras, housings, strobes and editing.',
        threads: '2.7K',
        messages: '33.6K',
      },
    ],
  },
  {
    id: 5,
    title: 'Community',
    forums: [
      {
        id: 51,
        title: 'New Member Introductions',
        description: 'Say hello and tell us how you dive.',
        threads: '4.3K',
        messages: '21.9K',
        unread: true,
      },
    ],
  },
];

export type DemoPost = {
  by: Who;
  ago: number;
  html: string;
  unread?: boolean;
  /** Reaction ids shown in the summary, and the "who reacted" line. */
  reactions?: { ids: number[]; text: string };
  votes?: number;
  solution?: boolean;
};

export type DemoThread = {
  id: number;
  forum: number;
  title: string;
  prefix?: string;
  by: Who;
  ago: number;
  replies: number;
  views: string;
  unread?: boolean;
  question?: boolean;
  poll?: { question: string; results: [text: string, votes: number, mine?: boolean][] };
  posts: DemoPost[];
};

const p = (...lines: string[]) => lines.map((l) => `${l}<br />`).join('\n');
const quote = (who: Who, postId: number, text: string) =>
  `<blockquote data-attributes="member: ${MEMBERS[who].id}" data-quote="${MEMBERS[who].name}" data-source="post: ${postId}" class="bbCodeBlock bbCodeBlock--expandable bbCodeBlock--quote"><div class="bbCodeBlock-title">${MEMBERS[who].name} said:</div><div class="bbCodeBlock-content"><div class="bbCodeBlock-expandContent">${text}</div></div></blockquote>`;

/** The drawing in the trip report; `site.ts` swaps in a URL the app can load. */
export const SKETCH = '{{sketch}}';

export const THREADS: DemoThread[] = [
  {
    id: 101,
    forum: 31,
    title: 'Trip report: four days of wall dives and a manta cleaning station',
    prefix: 'Trip report',
    by: 'marisol',
    ago: 26 * 60,
    replies: 12,
    views: '1.9K',
    unread: true,
    posts: [
      {
        by: 'marisol',
        ago: 26 * 60,
        html:
          p(
            'Just back from four days on the east wall. Water was 27°C, visibility 25 to 30 m most mornings, with a gentle current on the outer point.',
            '',
            'The cleaning station sits at about 18 m on a sandy shelf. We knelt well back on the sand and waited; on the third morning two mantas came through and circled for twenty minutes. I made a quick drawing of it on the boat:',
          ) +
          `<div class="bbImageWrapper js-lbImage" title="cleaning-station.jpg"><img src="${SKETCH}" class="bbImage" alt="cleaning-station.jpg" width="1200" height="800" /></div>`,
        reactions: { ids: [1, 2], text: 'NudibranchNell, DecoStopDev and 14 others' },
      },
      {
        by: 'nell',
        ago: 24 * 60,
        html: p('Lovely. Did you see much macro on the wall itself, or is it mostly the big stuff?'),
        reactions: { ids: [1], text: 'MantaMarisol' },
      },
      {
        by: 'marisol',
        ago: 23 * 60,
        html:
          quote('nell', 10102, 'Did you see much macro on the wall itself?') +
          p(
            'Plenty if you slow down. The night dive on the house reef had three kinds of nudibranch and a frogfish the size of a thumbnail.',
          ),
        reactions: { ids: [1, 4], text: 'NudibranchNell and ReefCheckRia' },
      },
      {
        by: 'dev',
        ago: 20 * 60,
        html: p(
          'How did the operator handle the current on the point? Some places drop you up-current and let you drift, others want everyone on a fixed line.',
        ),
      },
      {
        by: 'marisol',
        ago: 19 * 60,
        html:
          quote('dev', 10104, 'How did the operator handle the current on the point?') +
          p(
            'Negative entry, drift along the wall, pick-up at the end. Each group carried a surface marker and the boat followed the bubbles.',
          ),
        reactions: { ids: [4], text: 'DecoStopDev and WreckRatWalt' },
      },
      {
        by: 'walt',
        ago: 17 * 60,
        html: p(
          'Great report. Which boat were you on? The bigger ones sometimes skip the outer point when it’s running.',
        ),
      },
      {
        by: 'marisol',
        ago: 16 * 60,
        html: p('A day boat, twelve divers at most. They went out to the point every morning the current allowed.'),
      },
      {
        by: 'gus',
        ago: 12 * 60,
        html: p('What were you breathing? Four days of repeated dives at 18 m is where EAN32 really earns its keep.'),
        reactions: { ids: [1], text: 'MantaMarisol and DecoStopDev' },
      },
      {
        by: 'marisol',
        ago: 11 * 60,
        html: p('EAN32 on every dive. The shop had us analyse our own tanks on the dock, which I liked.'),
      },
      {
        by: 'carver',
        ago: 8 * 60,
        html: p(
          'Bookmarking. The advice about waiting back from the station applies to cenotes too, for what it’s worth.',
        ),
      },
      {
        by: 'ria',
        ago: 95,
        unread: true,
        html: p(
          'Thank you for staying back from the station. Kneeling on the sand, away from the rock, is exactly what the local survey teams ask for.',
          '',
          'Did the guides brief that before the dive?',
        ),
        reactions: { ids: [1], text: 'MantaMarisol and NudibranchNell' },
      },
      {
        by: 'me',
        ago: 48,
        unread: true,
        html: p('Saving this for next spring. Which month were you there, and would you book the same operator again?'),
      },
      {
        by: 'marisol',
        ago: 6,
        unread: true,
        html:
          quote('ria', 10111, 'Did the guides brief that before the dive?') +
          p('They did, with a little map of where to wait.') +
          quote('me', 10112, 'Which month were you there?') +
          p(
            'Late March. And yes, without hesitation: small groups, good briefings, and a spare-parts box on the boat.',
          ),
      },
    ],
  },
  {
    id: 102,
    forum: 11,
    title: "Why does my computer give me more deco than my buddy's on the same dive?",
    prefix: 'Question',
    by: 'dmitri',
    ago: 5 * 60,
    replies: 5,
    views: '842',
    unread: true,
    question: true,
    posts: [
      {
        by: 'dmitri',
        ago: 5 * 60,
        html: p(
          'Same dive, same profile within a metre, both on air. My computer asked for 6 minutes of deco and my buddy’s showed none.',
          '',
          'Is one of them wrong, or is this normal?',
        ),
        votes: 9,
      },
      {
        by: 'gus',
        ago: 4 * 60,
        votes: 23,
        solution: true,
        reactions: { ids: [1, 2], text: 'DrysuitDmitri, DecoStopDev and 8 others' },
        html: p(
          'Probably neither. Most computers run a Bühlmann model with gradient factors, and the defaults differ a lot between brands.',
          '',
          'A conservative setting like GF 30/70 will ask for stops long before 45/85 does. Check what each of you has set, then compare again on the next dive.',
        ),
      },
      {
        by: 'dev',
        ago: 3 * 60,
        votes: 11,
        html: p(
          'Also check the salinity setting. Fresh water reads deeper than salt for the same pressure, so a computer set to fresh is a little more conservative.',
        ),
      },
      {
        by: 'harper',
        ago: 2 * 60,
        votes: 7,
        html: p(
          'And whether one of you did a dive the day before. Residual nitrogen carries over between days on most models.',
        ),
      },
      {
        by: 'bo',
        ago: 70,
        votes: 2,
        html: p('Mine was set to an altitude mode from a lake trip once. Took me a week to notice.'),
      },
      {
        by: 'dmitri',
        ago: 22,
        votes: 1,
        html: p('That was it: mine is on 35/75, his on 45/85. Thanks all, I learned something today.'),
        reactions: { ids: [1], text: 'GasBlenderGus' },
      },
    ],
  },
  {
    id: 103,
    forum: 41,
    title: 'What cutting tool do you actually carry?',
    prefix: 'Poll',
    by: 'bo',
    ago: 9 * 60,
    replies: 24,
    views: '1.2K',
    poll: {
      question: 'What cutting tool do you carry on most dives?',
      results: [
        ['Line cutter only', 41],
        ['Shears', 29, true],
        ['A knife', 15],
        ['Two of the above', 22],
      ],
    },
    posts: [
      {
        by: 'bo',
        ago: 9 * 60,
        html: p('Curious what people actually carry, as opposed to what the shop sold them on day one.'),
        reactions: { ids: [1], text: 'WreckRatWalt and 5 others' },
      },
      {
        by: 'walt',
        ago: 8 * 60,
        html: p('Two line cutters on the harness, one each side. Knives tangle in monofilament.'),
      },
      {
        by: 'carver',
        ago: 7 * 60,
        html: p('Shears in a pocket and a cutter on the waist strap. Never had to use either, which is the point.'),
      },
    ],
  },
  {
    id: 104,
    forum: 21,
    title: 'First 50 hours on a CCR: what surprised me',
    by: 'gus',
    ago: 3 * 60,
    replies: 31,
    views: '2.6K',
    unread: true,
    posts: [
      {
        by: 'gus',
        ago: 3 * 60,
        html: p(
          'Fifty hours in. The silence is the obvious one; the less obvious one is how much of the dive is spent watching your PO2.',
        ),
      },
    ],
  },
  {
    id: 105,
    forum: 22,
    title: 'Line markers: cookies or arrows on a shared line?',
    by: 'harper',
    ago: 50,
    replies: 18,
    views: '960',
    unread: true,
    posts: [
      {
        by: 'harper',
        ago: 50,
        html: p('A local system has a mix of both on the main line. What do your teams agree on before the dive?'),
      },
    ],
  },
  {
    id: 106,
    forum: 11,
    title: 'Does a 3-minute safety stop really change bubble counts?',
    by: 'dev',
    ago: 2 * 24 * 60,
    replies: 42,
    views: '3.4K',
    posts: [
      {
        by: 'dev',
        ago: 2 * 24 * 60,
        html: p('There’s some Doppler data on this. Let’s look at what it does and doesn’t say.'),
      },
    ],
  },
  {
    id: 107,
    forum: 42,
    title: 'Strobe positioning for backscatter in green water',
    by: 'nell',
    ago: 4 * 60,
    replies: 12,
    views: '715',
    posts: [
      {
        by: 'nell',
        ago: 4 * 60,
        html: p('Pulling the strobes back and out helped me more than any setting. What works for you in murky water?'),
      },
    ],
  },
  {
    id: 108,
    forum: 12,
    title: 'Rule of thirds or rock bottom for a simple wreck penetration?',
    by: 'walt',
    ago: 7 * 60,
    replies: 27,
    views: '1.5K',
    posts: [
      { by: 'walt', ago: 7 * 60, html: p('Short swim-through, no silt to speak of. How do you plan gas for it?') },
    ],
  },
  {
    id: 109,
    forum: 32,
    title: 'Seasickness on longer crossings: what worked for you?',
    by: 'ria',
    ago: 12 * 60,
    replies: 36,
    views: '2.2K',
    posts: [
      {
        by: 'ria',
        ago: 12 * 60,
        html: p('Eight-hour crossing coming up. Looking for what actually worked, not what the label promises.'),
      },
    ],
  },
  {
    id: 110,
    forum: 22,
    title: 'Sidemount trim with steel 12s in fresh water',
    by: 'sol',
    ago: 30 * 60,
    replies: 14,
    views: '880',
    posts: [
      {
        by: 'sol',
        ago: 30 * 60,
        html: p('Moving from aluminium to steel. Notes on where the weight went and how the tanks now hang.'),
      },
    ],
  },
  {
    id: 111,
    forum: 51,
    title: 'Hello from a brand new Open Water diver',
    by: 'bea',
    ago: 2 * 60,
    replies: 9,
    views: '310',
    unread: true,
    posts: [
      {
        by: 'bea',
        ago: 2 * 60,
        html: p('Finished my checkout dives last week and already planning the next trip. Hello everyone!'),
      },
    ],
  },
  {
    id: 112,
    forum: 41,
    title: 'Drysuit zip care after a salty season',
    by: 'carver',
    ago: 3 * 24 * 60,
    replies: 8,
    views: '540',
    posts: [{ by: 'carver', ago: 3 * 24 * 60, html: p('Rinse, wax, store open. Anything else people swear by?') }],
  },
  {
    id: 113,
    forum: 42,
    title: 'Manta shots at a cleaning station: settings that worked',
    by: 'nell',
    ago: 4 * 24 * 60,
    replies: 21,
    views: '1.3K',
    posts: [
      {
        by: 'nell',
        ago: 4 * 24 * 60,
        html: p('Wide angle, strobes low and wide, 1/160 s. Let the manta come to you; chasing gets you tail shots.'),
      },
    ],
  },
  {
    id: 114,
    forum: 32,
    title: 'Best season for mantas on a liveaboard?',
    by: 'ria',
    ago: 6 * 24 * 60,
    replies: 17,
    views: '2.0K',
    posts: [
      { by: 'ria', ago: 6 * 24 * 60, html: p('Planning a week on a boat next year. Which months give the best odds?') },
      {
        by: 'walt',
        ago: 6 * 24 * 60 - 120,
        html: p('Plankton season. Ask the operator when the manta sightings peak; most keep a log by month.'),
      },
    ],
  },
];

/** Feed order: most recent activity first. */
export const lastActivity = (t: DemoThread) => Math.min(t.ago, ...t.posts.map((x) => x.ago));

export const ALERTS: {
  id: number;
  by: Who;
  ago: number;
  unread?: boolean;
  text: string;
  thread?: number;
  post?: number;
  /** A direct message, and its conversation's title. */
  dm?: [number, string];
}[] = [
  { id: 1, by: 'marisol', ago: 6, unread: true, text: 'quoted your post in the thread', thread: 101, post: 10113 },
  { id: 2, by: 'dmitri', ago: 22, unread: true, text: 'replied to the thread', thread: 102, post: 10206 },
  { id: 3, by: 'ria', ago: 64, unread: true, text: 'reacted to your post in the thread', thread: 101, post: 10112 },
  {
    id: 9,
    by: 'walt',
    ago: 2 * 60,
    unread: true,
    text: 'reacted to your message in the direct message',
    dm: [30102, 'Quarry dive on Saturday'],
  },
  { id: 4, by: 'nell', ago: 3 * 60, text: 'mentioned you in the thread', thread: 107, post: 10701 },
  { id: 5, by: 'harper', ago: 9 * 60, text: 'reacted to your post in the thread', thread: 105, post: 10501 },
  { id: 6, by: 'dev', ago: 26 * 60, text: 'started following you.' },
  { id: 7, by: 'walt', ago: 30 * 60, text: 'replied to the thread', thread: 108, post: 10801 },
  { id: 8, by: 'bea', ago: 2 * 24 * 60, text: 'reacted to your post in the thread', thread: 111, post: 11101 },
];
/** Reaction named in "reacted … with X." alerts, by alert id. */
export const ALERT_REACTIONS: Record<number, string> = { 3: 'Like', 5: 'Thanks', 8: 'Brilliant', 9: 'Like' };

export const CHAT: { by: Who; ago: number; html: string }[] = [
  { by: 'carver', ago: 58, html: 'Morning all. Anyone diving this weekend?' },
  { by: 'walt', ago: 55, html: 'Quarry on Saturday if the visibility holds. It was 6 m last week.' },
  { by: 'bea', ago: 41, html: 'Just logged my first dive after the course! 18 m and a turtle 🐢' },
  { by: 'nell', ago: 39, html: 'Congrats Bea! Welcome to the habit.' },
  { by: 'gus', ago: 37, html: 'Congrats! Log every dive, it’s fun to read them back later.' },
  { by: 'dev', ago: 24, html: 'Anyone updated their computer firmware this month? My ascent alarm got a lot pickier.' },
  { by: 'sol', ago: 21, html: 'Did it last week. Same here, it complains at 10 m/min now.' },
  { by: 'me', ago: 12, html: 'Saturday works for me, Walt. What time?' },
  { by: 'walt', ago: 9, html: 'Gate opens at 8. Coffee first ☕' },
  { by: 'marisol', ago: 4, html: 'Posted my trip report in Dive Travel if anyone is planning a manta trip.' },
];
export const CHAT_ONLINE: Who[] = ['walt', 'marisol', 'sol', 'dev', 'nell', 'bea', 'carver'];

export const CONVERSATIONS: {
  id: number;
  title: string;
  with: Who;
  unread?: boolean;
  messages: { by: Who; ago: number; html: string /** Who liked it, as the site says it. */; liked?: string }[];
}[] = [
  {
    id: 301,
    title: 'Quarry dive on Saturday',
    with: 'walt',
    unread: true,
    messages: [
      {
        by: 'walt',
        ago: 3 * 60,
        html: 'Still on for Saturday? I can bring the spare 12 if your tank is still at the test station.',
      },
      { by: 'me', ago: 2 * 60, html: 'Yes please! It’s back on Monday. I’ll bring lunch.', liked: 'walt' },
      {
        by: 'walt',
        ago: 70,
        html: 'Deal. Plan: platform at 8 m first, then the bus at 18 m if the visibility is decent.',
      },
      { by: 'walt', ago: 8, html: 'Forecast looks calm. See you at the gate at 8 ☀️' },
    ],
  },
  {
    id: 302,
    title: 'Cavern course recommendations',
    with: 'harper',
    messages: [
      { by: 'me', ago: 2 * 24 * 60, html: 'Saw your post on line markers. Who did you train with for cavern?' },
      {
        by: 'harper',
        ago: 2 * 24 * 60 - 40,
        html: 'Happy to share. Small classes matter more than the agency; ask how many dives are in the overhead.',
      },
    ],
  },
  {
    id: 303,
    title: 'Spare wing for sale?',
    with: 'bo',
    messages: [
      { by: 'bo', ago: 5 * 24 * 60, html: 'Still looking for a single-tank wing? I have a 30 lb one I no longer use.' },
      { by: 'me', ago: 5 * 24 * 60 - 90, html: 'Found one last week, thanks for thinking of me!' },
    ],
  },
];

/** Unread counts for the tab badges. */
export const VISITOR = { alerts: 3, conversations: 1 };

/** The demo account's About fields and profile settings. */
export const ABOUT: Record<string, string> = {
  'Dive classification': 'Advanced diver',
  'Number of logged dives': '250 – 499',
  'Years certified': '6',
  Location: ME.location,
};
export const ABOUT_HTML =
  'Cold-water diver and kelp forest regular, slowly learning sidemount. Always up for a shore dive.';
