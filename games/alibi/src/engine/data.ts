/**
 * Everything a case is built from: the places ("settings"), their rooms, the items people carried,
 * what was stolen, and the suspects. Plain lists, so adding a place or translating is easy.
 * Emoji are chosen from the long-supported set, so they show on older Android phones too.
 */
export type Thing = { name: string; icon: string; on?: boolean }; // on: say "on the Rooftop", not "in"
export type Setting = {
  key: string;
  name: string; // "the Grand Hotel"
  title: string; // shown on the chapter card
  icon: string;
  rooms: Thing[]; // 6 rooms; a case uses 3 to 5 of them
  items: Thing[]; // 6 items; a case uses 3 to 5
  treasures: string[];
  witness: string[]; // who reports a sighting
};

export const SETTINGS: Setting[] = [
  {
    key: 'hotel',
    name: 'the Grand Hotel',
    title: 'Grand Hotel',
    icon: '🏨',
    rooms: [
      { name: 'Lobby', icon: '🛎' },
      { name: 'Rooftop', on: true, icon: '🌃' },
      { name: 'Kitchen', icon: '🍳' },
      { name: 'Ballroom', icon: '💃' },
      { name: 'Pool', icon: '🏊' },
      { name: 'Library', icon: '📚' },
    ],
    items: [
      { name: 'umbrella', icon: '☂' },
      { name: 'room key', icon: '🔑' },
      { name: 'flashlight', icon: '🔦' },
      { name: 'camera', icon: '📷' },
      { name: 'briefcase', icon: '💼' },
      { name: 'top hat', icon: '🎩' },
    ],
    treasures: ['the Ruby Necklace', 'the Golden Pen', 'the Diamond Ring', 'the Silver Teapot'],
    witness: ['A porter', 'The night manager', 'A waiter', 'A cleaner'],
  },
  {
    key: 'museum',
    name: 'the City Museum',
    title: 'City Museum',
    icon: '🏛',
    rooms: [
      { name: 'Dinosaur Hall', icon: '🦎' },
      { name: 'Gift Shop', icon: '🎁' },
      { name: 'Planetarium', icon: '🌌' },
      { name: 'Café', icon: '☕' },
      { name: 'Art Gallery', icon: '🖼' },
      { name: 'Basement', icon: '📦' },
    ],
    items: [
      { name: 'magnifying glass', icon: '🔍' },
      { name: 'paintbrush', icon: '🎨' },
      { name: 'map', icon: '🗺' },
      { name: 'hammer', icon: '🔨' },
      { name: 'ticket', icon: '🎫' },
      { name: 'backpack', icon: '🎒' },
    ],
    treasures: ['the Jade Cat', 'the Golden Mask', 'the Star Map', 'the Crystal Egg'],
    witness: ['A guard', 'The curator', 'A tour guide', 'A school group'],
  },
  {
    key: 'train',
    name: 'the Night Express',
    title: 'Night Express',
    icon: '🚂',
    rooms: [
      { name: 'Dining Car', icon: '🍽' },
      { name: 'Sleeper', icon: '🛏' },
      { name: 'Cargo Car', icon: '📦' },
      { name: 'Engine', on: true, icon: '🚂' },
      { name: 'Lounge', icon: '🛋' },
      { name: 'Corridor', icon: '🚪' },
    ],
    items: [
      { name: 'newspaper', icon: '📰' },
      { name: 'suitcase', icon: '💼' },
      { name: 'pocket watch', icon: '⌚' },
      { name: 'wrench', icon: '🔧' },
      { name: 'violin', icon: '🎻' },
      { name: 'lantern', icon: '🏮' },
    ],
    treasures: ['the Emerald Brooch', 'the Secret Letter', 'the Gold Bar', 'the Royal Stamp'],
    witness: ['The conductor', 'A ticket inspector', 'A sleepy passenger', 'The cook'],
  },
  {
    key: 'ship',
    name: 'the Ocean Queen',
    title: 'Ocean Queen',
    icon: '🚢',
    rooms: [
      { name: 'Deck', on: true, icon: '⚓' },
      { name: 'Bridge', on: true, icon: '🧭' },
      { name: 'Galley', icon: '🍲' },
      { name: 'Pool Deck', on: true, icon: '🏊' },
      { name: 'Theatre', icon: '🎭' },
      { name: 'Lifeboat', icon: '🚣' },
    ],
    items: [
      { name: 'telescope', icon: '🔭' },
      { name: 'fishing rod', icon: '🎣' },
      { name: 'life ring', icon: '⭕' },
      { name: 'binoculars', icon: '👀' },
      { name: 'guitar', icon: '🎸' },
      { name: 'beach bag', icon: '👜' },
    ],
    treasures: ["the Captain's Compass", 'the Pearl Crown', 'the Sapphire Shell', 'the Gold Anchor'],
    witness: ['A sailor', 'The captain', 'A lifeguard', 'A deckhand'],
  },
  {
    key: 'castle',
    name: 'Ravenstone Castle',
    title: 'Ravenstone Castle',
    icon: '🏰',
    rooms: [
      { name: 'Tower', icon: '🗼' },
      { name: 'Great Hall', icon: '🕯' },
      { name: 'Garden Maze', icon: '🌳' },
      { name: 'Stables', icon: '🐴' },
      { name: 'Cellar', icon: '🍷' },
      { name: 'Chapel', icon: '🔔' },
    ],
    items: [
      { name: 'candle', icon: '🕯' },
      { name: 'old key', icon: '🗝' },
      { name: 'scroll', icon: '📜' },
      { name: 'lute', icon: '🎸' },
      { name: 'shield', icon: '🛡' },
      { name: 'cloak', icon: '👘' },
    ],
    treasures: ['the Raven Ring', "the Queen's Tiara", 'the Silver Goblet', 'the Lost Will'],
    witness: ['The butler', 'A gardener', 'The cook', 'A stable hand'],
  },
  {
    key: 'studio',
    name: 'Starlight Film Studio',
    title: 'Starlight Studio',
    icon: '🎬',
    rooms: [
      { name: 'Sound Stage', icon: '🎬' },
      { name: 'Make-up Room', icon: '💄' },
      { name: 'Prop Store', icon: '📦' },
      { name: 'Canteen', icon: '🍔' },
      { name: 'Back Lot', on: true, icon: '🏙' },
      { name: 'Editing Suite', icon: '🖥' },
    ],
    items: [
      { name: 'megaphone', icon: '📣' },
      { name: 'script', icon: '📄' },
      { name: 'film reel', icon: '🎞' },
      { name: 'microphone', icon: '🎤' },
      { name: 'spotlight', icon: '💡' },
      { name: 'sunglasses', icon: '🕶' },
    ],
    treasures: ['the Golden Statue', "the Star's Diamond", 'the Final Script', 'the Lucky Reel'],
    witness: ['A runner', 'The director', 'A camera operator', 'A stunt double'],
  },
  {
    key: 'observatory',
    name: 'Summit Observatory',
    title: 'Summit Observatory',
    icon: '🔭',
    rooms: [
      { name: 'Dome', icon: '🔭' },
      { name: 'Lab', icon: '🔬' },
      { name: 'Control Room', icon: '🖥' },
      { name: 'Greenhouse', icon: '🌱' },
      { name: 'Dormitory', icon: '🛏' },
      { name: 'Roof Deck', on: true, icon: '🌠' },
    ],
    items: [
      { name: 'star chart', icon: '🗺' },
      { name: 'laptop', icon: '💻' },
      { name: 'thermos', icon: '☕' },
      { name: 'battery', icon: '🔋' },
      { name: 'notebook', icon: '📓' },
      { name: 'radio', icon: '📻' },
    ],
    treasures: ['the Meteor Stone', 'the Moon Rock', 'the Golden Lens', 'the Comet Data'],
    witness: ['An astronomer', 'The night guard', 'A student', 'The director'],
  },
  {
    key: 'carnival',
    name: 'Moonlight Carnival',
    title: 'Moonlight Carnival',
    icon: '🎡',
    rooms: [
      { name: 'Ferris Wheel', on: true, icon: '🎡' },
      { name: 'Big Top', icon: '🎪' },
      { name: 'Carousel', on: true, icon: '🎠' },
      { name: 'Food Stall', icon: '🌭' },
      { name: 'Ticket Booth', icon: '🎟' },
      { name: 'Roller Coaster', on: true, icon: '🎢' },
    ],
    items: [
      { name: 'balloon', icon: '🎈' },
      { name: 'juggling pins', icon: '🎳' },
      { name: 'magic wand', icon: '✨' },
      { name: 'trumpet', icon: '🎺' },
      { name: 'mask', icon: '🎭' },
      { name: 'prize ticket', icon: '🎫' },
    ],
    treasures: ['the Golden Ticket', "the Ringmaster's Hat", 'the Prize Trophy', 'the Lucky Coin'],
    witness: ['A clown', 'The ringmaster', 'A juggler', 'A popcorn seller'],
  },
];

/** Suspects: names from around the world with a title, so every case has a cast. */
export const FIRST = ['Ava', 'Ben', 'Chen', 'Dara', 'Eli', 'Farah', 'Gus', 'Hana', 'Ivan', 'Jade', 'Kofi', 'Lena', 'Mateo', 'Nia', 'Omar', 'Priya', 'Quinn', 'Rosa', 'Sven', 'Tara', 'Umar', 'Vera', 'Wen', 'Yuki', 'Zoe', 'Arjun', 'Lucia', 'Ayo', 'Mila', 'Kenji'];
export const TITLES = ['Chef', 'Captain', 'Dr.', 'Professor', 'Madame', 'Coach', 'Agent', 'Lady', 'Sir', 'Uncle', 'Aunt', 'Judge', 'Nurse', 'Pilot'];
/** Titles that must fit the painted portrait: for the women in the cast, and for the men. Every other title fits everyone. */
const WOMEN = ['Ava', 'Cora', 'Dara', 'Farah', 'Hana', 'Jade', 'Lena', 'Nia', 'Priya', 'Quinn', 'Rosa', 'Tara', 'Vera', 'Yuki', 'Zoe', 'Lucia', 'Mila'];
const FOR_WOMEN: Record<string, string> = { Sir: 'Lady', Uncle: 'Aunt' };
const FOR_MEN: Record<string, string> = { Madame: 'Sir', Lady: 'Sir', Aunt: 'Uncle' };
export const titleFor = (title: string, name: string) => (WOMEN.includes(name) ? FOR_WOMEN : FOR_MEN)[title] ?? title;
/** One colour per suspect slot (avatar circles). */
export const SUSPECT_COLORS = ['#E8634A', '#3A86FF', '#2BB673', '#B15CE0', '#F2A541'];

// Ask for the colourful emoji look everywhere (some of these default to a plain text symbol otherwise)
const VS16 = '\uFE0F';
const emoji = (t: Thing) => (t.icon.endsWith(VS16) ? t : { ...t, icon: t.icon + VS16 });
for (const s of SETTINGS) {
  s.icon = s.icon.endsWith(VS16) ? s.icon : s.icon + VS16;
  s.rooms = s.rooms.map(emoji);
  s.items = s.items.map(emoji);
}
