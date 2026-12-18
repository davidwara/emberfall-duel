// EMBERFALL — card pool, courts and opponents.
// Every card is original to this game: four elemental courts (Ember, Tide,
// Thorn, Storm) plus neutral relics. A card is data only; the engine in
// main.js interprets the effect fields, so new cards need no new code.
//
// Effect fields (all optional, combined freely):
//   dmg     damage to the foe (blocked by Guard unless pierce)
//   pierce  damage ignores Guard
//   guard   Guard gained (absorbs damage, halves at your next turn)
//   heal    life restored
//   draw    cards drawn
//   aether  Aether gained this turn
//   burn    Burn stacks on the foe (ticks at their turn start, then -1)
//   venom   Venom stacks on the foe (ticks every turn, never fades)
//   weak    foe's next attack is reduced by this much
//   drain   heal for the damage actually dealt
//   hits    strike this many times (dmg each)
//   self    damage to yourself (a price, shown on the card)

export const COURTS = {
  ember: { name: 'Ember', glyph: '▲', hue: '#ff7a3c', deep: '#7a2408', motto: 'Burn bright, burn first.' },
  tide:  { name: 'Tide',  glyph: '●', hue: '#39c6d8', deep: '#0a4a5c', motto: 'The sea always answers.' },
  thorn: { name: 'Thorn', glyph: '◆', hue: '#7ed957', deep: '#1d4d16', motto: 'Every rose keeps its knives.' },
  storm: { name: 'Storm', glyph: '✦', hue: '#b78bff', deep: '#3d1a78', motto: 'Strike before the thunder.' },
  relic: { name: 'Relic', glyph: '⬢', hue: '#f2c14e', deep: '#6b4a08', motto: 'Older than the courts.' },
};

export const RARITY = {
  common:   { label: 'Common',   frame: '#9fb4c7' },
  rare:     { label: 'Rare',     frame: '#4ea8ff' },
  epic:     { label: 'Epic',     frame: '#c77dff' },
  legendary:{ label: 'Legendary',frame: '#ffb703' },
};

// id, name, court, cost, rarity, art (glyph scene), text, effects, flavour
const C = (id, name, court, cost, rarity, art, text, fx, flavour) =>
  ({ id, name, court, cost, rarity, art, text, fx, flavour });

export const CARDS = [
  // ---- Ember: burst damage and Burn -------------------------------------
  C('cinder-jab', 'Cinder Jab', 'ember', 0, 'common', '▲·',
    'Deal 3 damage.', { dmg: 3 }, 'A spark with opinions.'),
  C('flame-lance', 'Flame Lance', 'ember', 1, 'common', '▲▲',
    'Deal 6 damage.', { dmg: 6 }, 'The court duellist\u2019s handshake.'),
  C('kindle', 'Kindle', 'ember', 1, 'common', '▲○',
    'Apply 3 Burn.', { burn: 3 }, 'Patience, set alight.'),
  C('ash-veil', 'Ash Veil', 'ember', 1, 'common', '○▲',
    'Gain 7 Guard. Draw 1 card.', { guard: 7, draw: 1 }, 'What fire leaves, shields.'),
  C('pyre-strike', 'Pyre Strike', 'ember', 2, 'rare', '▲▲▲',
    'Deal 10 damage. Apply 2 Burn.', { dmg: 10, burn: 2 }, 'Funeral arrangements included.'),
  C('wildfire', 'Wildfire', 'ember', 2, 'rare', '≋▲≋',
    'Apply 5 Burn. Gain 1 Aether.', { burn: 5, aether: 1 }, 'It only needs the once.'),
  C('magma-fist', 'Magma Fist', 'ember', 3, 'epic', '⬢▲',
    'Deal 16 damage. Take 3 damage.', { dmg: 16, self: 3 }, 'The mountain punches back.'),
  C('phoenix-heart', 'Phoenix Heart', 'ember', 3, 'legendary', '✿▲✿',
    'Deal 12 damage. Heal 8. Apply 4 Burn.', { dmg: 12, heal: 8, burn: 4 },
    'Death is merely a draft.'),
  // ---- Tide: draw, flow, Aether ------------------------------------------
  C('ripple', 'Ripple', 'tide', 0, 'common', '●·',
    'Draw 1 card. Gain 2 Guard.', { draw: 1, guard: 2 }, 'Small water, long memory.'),
  C('wave-slap', 'Wave Slap', 'tide', 1, 'common', '≋●',
    'Deal 5 damage. Draw 1 card.', { dmg: 5, draw: 1 }, 'The tide edits your plans.'),
  C('deep-current', 'Deep Current', 'tide', 1, 'rare', '●●●',
    'Gain 2 Aether. Draw 1 card.', { aether: 2, draw: 1 }, 'Borrow from tomorrow\u2019s sea.'),
  C('mist-shroud', 'Mist Shroud', 'tide', 1, 'common', '○●○',
    'Gain 9 Guard.', { guard: 9 }, 'You cannot hit the weather.'),
  C('undertow', 'Undertow', 'tide', 2, 'rare', '●↯●',
    'Deal 8 damage. Foe\u2019s next attack −4.', { dmg: 8, weak: 4 }, 'The shore was never yours.'),
  C('tidal-memory', 'Tidal Memory', 'tide', 2, 'epic', '≋≋≋',
    'Draw 3 cards. Heal 4.', { draw: 3, heal: 4 }, 'Every wave remembers the last.'),
  C('leviathan', 'Leviathan Wake', 'tide', 4, 'legendary', '●⬢●',
    'Deal 20 damage. Draw 2 cards.', { dmg: 20, draw: 2 }, 'Something vast just turned over.'),
  // ---- Thorn: Guard, healing, Venom --------------------------------------
  C('thorn-prick', 'Thorn Prick', 'thorn', 0, 'common', '◆·',
    'Deal 2 damage. Apply 2 Venom.', { dmg: 2, venom: 2 }, 'A polite poisoning.'),
  C('bark-shield', 'Bark Shield', 'thorn', 1, 'common', '◆◆',
    'Gain 10 Guard.', { guard: 10 }, 'A hundred years of standing still.'),
  C('sap-mend', 'Sap Mend', 'thorn', 1, 'common', '✿◆',
    'Heal 7.', { heal: 7 }, 'Slow gold, patient mercy.'),
  C('briar-lash', 'Briar Lash', 'thorn', 1, 'rare', '◆↯◆',
    'Deal 4 damage twice.', { dmg: 4, hits: 2 }, 'It comes back for the other cheek.'),
  C('venom-bloom', 'Venom Bloom', 'thorn', 2, 'rare', '✿◆✿',
    'Apply 5 Venom. Gain 5 Guard.', { venom: 5, guard: 5 }, 'Beautiful. Do not touch.'),
  C('rootwall', 'Rootwall', 'thorn', 2, 'epic', '◆⬢◆',
    'Gain 16 Guard. Heal 4.', { guard: 16, heal: 4 }, 'The forest votes no.'),
  C('eldertree', 'Heart of the Eldertree', 'thorn', 4, 'legendary', '✿⬢✿',
    'Heal 14. Gain 14 Guard. Draw 1 card.', { heal: 14, guard: 14, draw: 1 },
    'It was old when the courts were young.'),
  // ---- Storm: multi-hit, Pierce, tempo -----------------------------------
  C('static-snap', 'Static Snap', 'storm', 0, 'common', '✦·',
    'Deal 2 damage twice.', { dmg: 2, hits: 2 }, 'Twice, because once is a warning.'),
  C('gale-cut', 'Gale Cut', 'storm', 1, 'common', '✦↯',
    'Deal 6 damage. Pierce.', { dmg: 6, pierce: true }, 'Armour is a suggestion.'),
  C('tailwind', 'Tailwind', 'storm', 1, 'rare', '≋✦≋',
    'Gain 1 Aether. Draw 2 cards.', { aether: 1, draw: 2 }, 'Run with it, not from it.'),
  C('chain-lightning', 'Chain Lightning', 'storm', 2, 'rare', '✦✦✦',
    'Deal 4 damage three times.', { dmg: 4, hits: 3 }, 'It shares. Generously.'),
  C('skyfall', 'Skyfall', 'storm', 3, 'epic', '✦⬢✦',
    'Deal 13 damage. Pierce. Draw 1 card.', { dmg: 13, pierce: true, draw: 1 },
    'The sky keeps its promises.'),
  C('tempest-crown', 'Tempest Crown', 'storm', 4, 'legendary', '♛✦♛',
    'Deal 9 damage twice. Gain 2 Aether.', { dmg: 9, hits: 2, aether: 2 },
    'Wear the weather. Rule it.'),
  // ---- Relics: neutral tools ---------------------------------------------
  C('iron-ward', 'Iron Ward', 'relic', 1, 'common', '⬢⬢',
    'Gain 8 Guard. Deal 3 damage.', { guard: 8, dmg: 3 }, 'A shield with a grudge.'),
  C('blood-ruby', 'Blood Ruby', 'relic', 2, 'rare', '⬢♥⬢',
    'Deal 9 damage. Drain.', { dmg: 9, drain: true }, 'It drinks first.'),
  C('hourglass', 'Cracked Hourglass', 'relic', 2, 'epic', '⧗⬢⧗',
    'Gain 3 Aether. Take 2 damage.', { aether: 3, self: 2 }, 'Time, at a discount.'),
  C('starfall-blade', 'Starfall Blade', 'relic', 3, 'epic', '⬢✦⬢',
    'Deal 12 damage. Pierce.', { dmg: 12, pierce: true }, 'Forged where a star landed.'),
  C('court-sigil', 'Sigil of Four Courts', 'relic', 2, 'legendary', '▲●◆✦',
    'Deal 6 damage. Gain 8 Guard. Heal 5. Draw 1 card.',
    { dmg: 6, guard: 8, heal: 5, draw: 1 }, 'All four courts, one signature.'),
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// The deck every run begins with: a taste of all four courts so Resonance
// (three different courts in one turn) is reachable from the first duel.
export const STARTER_DECK = [
  'flame-lance', 'flame-lance', 'cinder-jab', 'kindle',
  'wave-slap', 'wave-slap', 'ripple', 'mist-shroud',
  'bark-shield', 'thorn-prick', 'sap-mend',
  'gale-cut', 'static-snap', 'iron-ward', 'ash-veil',
];

// Five duellists of the Ember Court ladder. Each favours two courts, telegraphs
// an intent, and grows bolder (and tougher) than the last.
export const OPPONENTS = [
  { name: 'Squire Pell', title: 'Keeper of the Gate', court: 'thorn', hp: 30,
    deck: ['thorn-prick', 'bark-shield', 'flame-lance', 'sap-mend', 'cinder-jab',
           'iron-ward', 'ripple', 'thorn-prick', 'bark-shield', 'wave-slap'],
    taunt: 'The gate stays shut, traveller.', crest: '◆' },
  { name: 'Maris of the Shoals', title: 'Tidecaller', court: 'tide', hp: 36,
    deck: ['wave-slap', 'mist-shroud', 'undertow', 'ripple', 'gale-cut',
           'deep-current', 'wave-slap', 'iron-ward', 'mist-shroud', 'kindle'],
    taunt: 'Drown politely, if you please.', crest: '●' },
  { name: 'Captain Vex', title: 'Stormrider', court: 'storm', hp: 42,
    deck: ['static-snap', 'gale-cut', 'chain-lightning', 'tailwind', 'flame-lance',
           'gale-cut', 'ash-veil', 'static-snap', 'chain-lightning', 'iron-ward'],
    taunt: 'Blink and I\u2019ve already won.', crest: '✦' },
  { name: 'Mother Briar', title: 'Warden of Roots', court: 'thorn', hp: 50,
    deck: ['venom-bloom', 'rootwall', 'briar-lash', 'sap-mend', 'bark-shield',
           'venom-bloom', 'thorn-prick', 'rootwall', 'briar-lash', 'blood-ruby'],
    taunt: 'The garden decides who leaves.', crest: '✿' },
  { name: 'The Ember Sovereign', title: 'First of the Four Courts', court: 'ember', hp: 60,
    deck: ['pyre-strike', 'wildfire', 'magma-fist', 'phoenix-heart', 'flame-lance',
           'kindle', 'ash-veil', 'pyre-strike', 'starfall-blade', 'wildfire'],
    taunt: 'Four courts bow. Will you?', crest: '♛' },
];

export const PLAYER = { name: 'You — the Ashen Challenger', hp: 42, crest: '⬢' };
