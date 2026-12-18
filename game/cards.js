// cards.js — the Lantern Tide card library: five suits, nineteen original
// cards, and the 30-card deck both duelists draw from. Pure data, no logic
// beyond looking a card up and building a shuffled deck.

// Each suit is told apart by colour AND shape, never by text alone:
// Ember is a vermilion triangle, Tide an azure disc, Gale a teal star,
// Stone an amber square, and Lantern a gold star-burst for the rare cards.
export const SUITS = {
  ember:   { name: 'Ember',   glyph: '▲', hue: '#e4572e', deep: '#8f2d12', glow: 'rgba(255,122,61,.55)' },
  tide:    { name: 'Tide',    glyph: '●', hue: '#2e86e4', deep: '#144a86', glow: 'rgba(84,168,255,.55)' },
  gale:    { name: 'Gale',    glyph: '✦', hue: '#1fae8a', deep: '#0c5f4a', glow: 'rgba(64,224,178,.50)' },
  stone:   { name: 'Stone',   glyph: '■', hue: '#d99a2b', deep: '#7d5410', glow: 'rgba(255,196,86,.55)' },
  lantern: { name: 'Lantern', glyph: '★', hue: '#f2c14e', deep: '#8a6414', glow: 'rgba(255,214,110,.65)' },
};

// Card fields: cost in energy; dmg per hit times hits; shield, heal, draw
// and energy are the other levers. `text` is what the card face promises,
// `flavor` is the one line of night-water poetry under it.
export const CARDS = [
  { id: 'ember-jab',    name: 'Ember Jab',    suit: 'ember',   cost: 1, dmg: 4,
    text: 'Deal 4 damage.', flavor: 'A spark with somewhere to be.' },
  { id: 'flame-arc',    name: 'Flame Arc',    suit: 'ember',   cost: 2, dmg: 7,
    text: 'Deal 7 damage.', flavor: 'The river remembers every fire.' },
  { id: 'cinder-flurry', name: 'Cinder Flurry', suit: 'ember', cost: 3, dmg: 3, hits: 3,
    text: 'Deal 3 damage three times.', flavor: 'Count the sparks. Miss one.' },
  { id: 'pyre-lantern', name: 'Pyre Lantern', suit: 'ember',   cost: 4, dmg: 11,
    text: 'Deal 11 damage.', flavor: 'Some lights are warnings.' },
  { id: 'ember-leech',  name: 'Ember Leech',  suit: 'ember',   cost: 3, dmg: 6, heal: 3,
    text: 'Deal 6 damage. Heal 3.', flavor: 'Warmth, borrowed by force.' },

  { id: 'tide-guard',   name: 'Tide Guard',   suit: 'tide',    cost: 1, shield: 6,
    text: 'Gain 6 shield.', flavor: 'The water stands up for you.' },
  { id: 'wave-crash',   name: 'Wave Crash',   suit: 'tide',    cost: 2, dmg: 5, shield: 4,
    text: 'Deal 5 damage. Gain 4 shield.', flavor: 'It arrives all at once.' },
  { id: 'deep-current', name: 'Deep Current', suit: 'tide',    cost: 2, draw: 2,
    text: 'Draw 2 cards.', flavor: 'What the deep gives back.' },
  { id: 'moonwell',     name: 'Moonwell',     suit: 'tide',    cost: 3, heal: 8, draw: 1,
    text: 'Heal 8. Draw 1 card.', flavor: 'Drink where the moon fell in.' },
  { id: 'siphon-mist',  name: 'Siphon Mist',  suit: 'tide',    cost: 3, dmg: 5, shield: 5,
    text: 'Deal 5 damage. Gain 5 shield.', flavor: 'Cold hands, colder welcome.' },

  { id: 'quick-gust',   name: 'Quick Gust',   suit: 'gale',    cost: 1, dmg: 3, draw: 1,
    text: 'Deal 3 damage. Draw 1 card.', flavor: 'Gone before the ripple.' },
  { id: 'sky-dancer',   name: 'Sky Dancer',   suit: 'gale',    cost: 2, dmg: 4, hits: 2,
    text: 'Deal 4 damage twice.', flavor: 'Two steps, both on air.' },
  { id: 'second-wind',  name: 'Second Wind',  suit: 'gale',    cost: 2, energy: 2, draw: 1,
    text: 'Gain 2 energy. Draw 1 card.', flavor: 'The sail fills again.' },
  { id: 'tempest',      name: 'Tempest',      suit: 'gale',    cost: 5, dmg: 14,
    text: 'Deal 14 damage.', flavor: 'Every lantern bows at once.' },

  { id: 'stonewall',    name: 'Stonewall',    suit: 'stone',   cost: 2, shield: 11,
    text: 'Gain 11 shield.', flavor: 'Built in a single breath.' },
  { id: 'boulder-toss', name: 'Boulder Toss', suit: 'stone',   cost: 3, dmg: 9,
    text: 'Deal 9 damage.', flavor: 'Gravity does the aiming.' },
  { id: 'earthen-mend', name: 'Earthen Mend', suit: 'stone',   cost: 2, heal: 6, shield: 5,
    text: 'Heal 6. Gain 5 shield.', flavor: 'Clay remembers the shape of you.' },
  { id: 'mountain-heart', name: 'Mountain Heart', suit: 'stone', cost: 4, shield: 16, heal: 4,
    text: 'Gain 16 shield. Heal 4.', flavor: 'It beats once a century. Loudly.' },

  { id: 'lantern-light', name: 'Lantern Light', suit: 'lantern', cost: 1, heal: 4, draw: 1,
    text: 'Heal 4. Draw 1 card.', flavor: 'Small, and enough.' },
  { id: 'grand-festival', name: 'Grand Festival', suit: 'lantern', cost: 6, dmg: 8, shield: 8, heal: 6, draw: 1,
    text: 'Deal 8. Shield 8. Heal 6. Draw 1.',
    flavor: 'Ten thousand lights, one river.' },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// How many copies of each card make the shared 30-card duelling deck.
export const DECK_RECIPE = {
  'ember-jab': 3, 'flame-arc': 2, 'cinder-flurry': 1, 'pyre-lantern': 1, 'ember-leech': 1,
  'tide-guard': 2, 'wave-crash': 2, 'deep-current': 2, 'moonwell': 1, 'siphon-mist': 1,
  'quick-gust': 2, 'sky-dancer': 1, 'second-wind': 1, 'tempest': 1,
  'stonewall': 2, 'boulder-toss': 2, 'earthen-mend': 1, 'mountain-heart': 1,
  'lantern-light': 2, 'grand-festival': 1,
};

// The five cards fanned on the title screen: one per suit, so a first
// glance teaches the colour-and-shape language before the duel starts.
export const TITLE_FAN = ['pyre-lantern', 'moonwell', 'grand-festival', 'tempest', 'mountain-heart'];

// A fresh shuffled deck of card ids, shuffled with the caller's rng so a
// seeded game (and every screenshot state) is perfectly reproducible.
export function buildDeck(rng) {
  const deck = [];
  for (const [id, copies] of Object.entries(DECK_RECIPE)) {
    for (let i = 0; i < copies; i++) deck.push(id);
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
