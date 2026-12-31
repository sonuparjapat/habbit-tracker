/**
 * Ajay84sia Studio's games. Each one gets a public privacy-policy page at
 * /games/<slug>/privacy (Google Play asks every app for one, even when it collects nothing).
 *
 * To add a game: add one entry here. Nothing else to change.
 *
 * `ads`: keep false while the released version has no ads. When a version WITH ads is about to be released,
 * set it to true here first (the policy text switches to the AdMob wording automatically), then update that
 * game's Play Console "Ads" and "Data safety" answers. See games/README.md → "Adding ads later".
 */
export const STUDIO = 'Ajay84sia Studio';

export const GAMES = [
  {
    slug: 'sharbat-sort',
    name: 'Sharbat Sort',
    packageName: 'com.ajay84sia.sharbatsort',
    tagline: 'Pour colourful sharbats into glasses until every glass holds one flavour.',
    ads: false,
    updated: '28 December 2026',
  },
  {
    slug: 'gravity-room',
    name: 'Gravity Room',
    packageName: 'com.ajay84sia.gravityroom',
    tagline: 'Turn the whole room and let gravity roll the marble into the hole.',
    ads: false,
    updated: '28 December 2026',
  },
  {
    slug: 'chor-sipahi',
    name: 'Chor Sipahi',
    packageName: 'com.ajay84sia.chorsipahi',
    tagline: 'The classic Raja, Mantri, Sipahi, Chor chit game: play the computer or your family.',
    ads: false,
    updated: '29 December 2026',
  },
  {
    slug: 'echo-loop',
    name: 'Echo Loop',
    packageName: 'com.ajay84sia.echoloop',
    tagline: 'Rewind time and team up with your past selves to escape puzzle rooms.',
    ads: false,
    updated: '28 December 2026',
  },
  {
    slug: 'glow-survivors',
    name: 'Glow Survivors',
    packageName: 'com.ajay84sia.glowsurvivors',
    tagline: 'Steer your glowing hero, dodge the swarm and level up to survive the night.',
    ads: false,
    updated: '29 December 2026',
  },
  {
    slug: 'hill-rush',
    name: 'Hill Rush',
    packageName: 'com.ajay84sia.hillrush',
    tagline: 'Climb wild hills, grab coins and fuel, and fly off ramps in your upgraded car.',
    ads: false,
    updated: '29 December 2026',
  },
  {
    slug: 'lexicon-run',
    name: 'Lexicon Run',
    packageName: 'com.ajay84sia.lexiconrun',
    tagline: 'Spell words, collect relics that bend the rules, and climb the floors of an ancient library.',
    ads: false,
    updated: '28 December 2026',
  },
  {
    slug: 'alibi',
    name: 'Alibi',
    packageName: 'com.ajay84sia.alibi',
    tagline: 'Read the clues, fill the grid and name the thief in 600 logic mystery cases.',
    ads: false,
    updated: '28 December 2026',
  },
  {
    slug: 'quiltwork',
    name: 'Quiltwork',
    packageName: 'com.ajay84sia.quiltwork',
    tagline: 'Fit fabric pieces into the hoop and stitch rows away in 600 block puzzle levels, endless mode and a daily quilt.',
    ads: false,
    updated: '28 December 2026',
  },
  {
    slug: 'marblewood',
    name: 'Marblewood',
    packageName: 'com.ajay84sia.marblewood',
    tagline: 'Tilt your phone and roll a marble through 600 wooden mazes past holes, doors and mud, plus a daily maze.',
    ads: false,
    updated: '28 December 2026',
  },
  {
    slug: 'park-pro',
    name: 'Park Pro',
    packageName: 'com.ajay84sia.parkpro',
    tagline: 'Steer, reverse and slide cars, vans and lorries into tight bays in 600 top-down parking levels, plus a daily lot.',
    ads: false,
    updated: '28 December 2026',
  },
  {
    slug: 'leapline',
    name: 'Leapline',
    packageName: 'com.ajay84sia.leapline',
    tagline: 'Run, jump and slide over hurdles, gaps, barrels and birds in 600 side-view tracks, plus a daily track and an endless run.',
    ads: false,
    updated: '23 December 2026',
  },
  {
    slug: 'ruin-runner',
    name: 'Ruin Runner',
    packageName: 'com.ajay84sia.ruinrunner',
    tagline: 'Run, jump, slide and turn through 600 levels of ruins, rail yards and neon streets, and outrun the Stone Giant.',
    ads: false,
    updated: '29 December 2026',
  },
  {
    slug: 'snip',
    name: 'Snip',
    packageName: 'com.ajay84sia.snip',
    tagline: 'Fold paper, punch a hole, and work out how it opens: 600 paper puzzles with origami bosses, daily papers and a 60-second rush.',
    ads: false,
    updated: '29 December 2026',
  },
  {
    slug: 'fitoga',
    name: 'Fitoga',
    packageName: 'com.ajay84sia.fitoga',
    tagline: 'A 3D trainer for home, gym, yoga and stretching: 133 exercises, a weekly plan made for your goal, habits, a voice that counts with you, and simple food ideas.',
    app: true, // not a game: the privacy page uses the word "app" and explains the workout data
    ads: false,
    updated: '29 December 2026',
  },
  {
    slug: 'life-lab',
    name: 'Life Lab',
    packageName: 'com.ajay84sia.lifelab',
    tagline: 'Plant a few living cells and watch them grow into the golden nests.',
    ads: false,
    updated: '31 December 2026',
  },
];

export const findGame = (slug) => GAMES.find((g) => g.slug === slug);
