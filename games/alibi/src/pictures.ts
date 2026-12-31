/** The pictures painted by scripts/make-art.mjs (npm run art). */
/** One portrait for every first name in the engine. */
export const PEOPLE_ART: Record<string, number> = {
  Arjun: require('../assets/people/Arjun.webp'),
  Ava: require('../assets/people/Ava.webp'),
  Ayo: require('../assets/people/Ayo.webp'),
  Ben: require('../assets/people/Ben.webp'),
  Chen: require('../assets/people/Chen.webp'),
  Cora: require('../assets/people/Cora.webp'),
  Dara: require('../assets/people/Dara.webp'),
  Eli: require('../assets/people/Eli.webp'),
  Farah: require('../assets/people/Farah.webp'),
  Gus: require('../assets/people/Gus.webp'),
  Hana: require('../assets/people/Hana.webp'),
  Ivan: require('../assets/people/Ivan.webp'),
  Jade: require('../assets/people/Jade.webp'),
  Kenji: require('../assets/people/Kenji.webp'),
  Kofi: require('../assets/people/Kofi.webp'),
  Lena: require('../assets/people/Lena.webp'),
  Lucia: require('../assets/people/Lucia.webp'),
  Mateo: require('../assets/people/Mateo.webp'),
  Mila: require('../assets/people/Mila.webp'),
  Nia: require('../assets/people/Nia.webp'),
  Omar: require('../assets/people/Omar.webp'),
  Priya: require('../assets/people/Priya.webp'),
  Quinn: require('../assets/people/Quinn.webp'),
  Rosa: require('../assets/people/Rosa.webp'),
  Sven: require('../assets/people/Sven.webp'),
  Tara: require('../assets/people/Tara.webp'),
  Umar: require('../assets/people/Umar.webp'),
  Vera: require('../assets/people/Vera.webp'),
  Wen: require('../assets/people/Wen.webp'),
  Yuki: require('../assets/people/Yuki.webp'),
  Zoe: require('../assets/people/Zoe.webp'),
};
/** What each title wears, drawn over the portrait. */
export const TITLE_ART: Record<string, number> = {
  Agent: require('../assets/titles/agent.webp'),
  Aunt: require('../assets/titles/aunt.webp'),
  Captain: require('../assets/titles/captain.webp'),
  Chef: require('../assets/titles/chef.webp'),
  Coach: require('../assets/titles/coach.webp'),
  'Dr.': require('../assets/titles/dr.webp'),
  Judge: require('../assets/titles/judge.webp'),
  Lady: require('../assets/titles/lady.webp'),
  Madame: require('../assets/titles/madame.webp'),
  Nurse: require('../assets/titles/nurse.webp'),
  Pilot: require('../assets/titles/pilot.webp'),
  Professor: require('../assets/titles/professor.webp'),
  Sir: require('../assets/titles/sir.webp'),
  Uncle: require('../assets/titles/uncle.webp'),
};
/** The place of each chapter, by the key of its setting. */
export const PLACE_ART: Record<string, number> = {
  carnival: require('../assets/places/carnival.webp'),
  castle: require('../assets/places/castle.webp'),
  hotel: require('../assets/places/hotel.webp'),
  museum: require('../assets/places/museum.webp'),
  observatory: require('../assets/places/observatory.webp'),
  ship: require('../assets/places/ship.webp'),
  studio: require('../assets/places/studio.webp'),
  train: require('../assets/places/train.webp'),
};
/** The sky behind each place, from top to horizon. */
export const SKY: Record<string, [string, string]> = {
  hotel: ['#7F8FC8', '#FBD9B4'],
  museum: ['#8CC2EC', '#EEF6FB'],
  train: ['#6E7FC0', '#F6C9A8'],
  ship: ['#6FB4E6', '#E4F4FB'],
  castle: ['#8A9AD8', '#FBE3C2'],
  studio: ['#E89A6A', '#FBE6C0'],
  observatory: ['#2B3670', '#8E9AD0'],
  carnival: ['#5A4AA0', '#F4B0B8'],
};
/** The desk tops, in the order of DESKS. */
export const DESK_ART: number[] = [
  require('../assets/desks/0.webp'),
  require('../assets/desks/1.webp'),
  require('../assets/desks/2.webp'),
  require('../assets/desks/3.webp'),
  require('../assets/desks/4.webp'),
  require('../assets/desks/5.webp'),
];
export const PIC = {
  town: require('../assets/places/town.webp') as number,
  moon: require('../assets/places/moon.webp') as number,
  folder: require('../assets/things/folder.webp') as number,
  clip: require('../assets/things/clip.webp') as number,
  lens: require('../assets/things/lens.webp') as number,
};
