'use strict';
// ===================== DATA: Ragnarok-like (pre-renewal inspired) =====================
const TS = 16;
const RATE = { exp: 5, job: 5, drop: 3, card: 0.002 }; // boosted "server rates"
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const rf = Math.random;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
function RNG(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- Elements / sizes / races ----------
const ELEM = {
  neutral: { ghost: 25 },
  water: { water: 25, fire: 150, wind: 50, ghost: 100 },
  fire: { fire: 25, earth: 150, water: 50, undead: 150 },
  earth: { earth: 25, wind: 150, fire: 50 },
  wind: { wind: 25, water: 175, earth: 50 },
  poison: { poison: 0, undead: 50, holy: 50 },
  holy: { holy: 0, shadow: 150, undead: 150, ghost: 100 },
  shadow: { shadow: 0, holy: 125, undead: 0 },
  ghost: { ghost: 150, neutral: 25, holy: 100 },
  undead: { undead: 0, holy: 100, neutral: 100 },
};
const eleMod = (a, d) => ((ELEM[a] || {})[d] ?? 100) / 100;
const WP = { // weapon types: delay ms, size modifier [small, medium, large], ranged
  fist: { n: 'Fist', delay: 900, sz: [100, 100, 100], range: 1 },
  dagger: { n: 'Dagger', delay: 650, sz: [100, 75, 50], range: 1 },
  sword: { n: 'Sword', delay: 750, sz: [75, 100, 75], range: 1 },
  sword2: { n: 'Two-Hand Sword', delay: 900, sz: [75, 75, 100], range: 1 },
  spear: { n: 'Spear', delay: 900, sz: [75, 75, 100], range: 2 },
  mace: { n: 'Mace', delay: 800, sz: [75, 100, 100], range: 1 },
  rod: { n: 'Rod', delay: 800, sz: [100, 100, 100], range: 1 },
  bow: { n: 'Bow', delay: 850, sz: [100, 100, 75], range: 8 },
  axe: { n: 'Axe', delay: 900, sz: [50, 75, 100], range: 1 },
  katar: { n: 'Katar', delay: 700, sz: [75, 100, 75], range: 1 },
  knuckle: { n: 'Knuckle', delay: 600, sz: [100, 100, 50], range: 1 },
  book: { n: 'Book', delay: 800, sz: [100, 100, 50], range: 1 },
  instrument: { n: 'Instrument', delay: 800, sz: [100, 100, 75], range: 4 },
};
const SIZE = { small: 0, medium: 1, large: 2 };

// ---------- Jobs ----------
const JOBS = {
  novice: { n: 'Novice', hp: 4, sp: 1, max: 10, tier: 0, wp: ['fist', 'dagger'], col: '#d9c9a3', col2: '#8a6a3a', head: 'none' },
  swordman: { n: 'Swordman', hp: 6, sp: 1.3, max: 50, tier: 1, from: 'novice', wp: ['fist', 'dagger', 'sword', 'sword2', 'spear', 'mace', 'axe'], col: '#b8c0d0', col2: '#a02828', head: 'helm' },
  mage: { n: 'Mage', hp: 3, sp: 6, max: 50, tier: 1, from: 'novice', wp: ['fist', 'dagger', 'rod', 'book'], col: '#3d56c8', col2: '#e8d8a0', head: 'none' },
  archer: { n: 'Archer', hp: 4, sp: 2, max: 50, tier: 1, from: 'novice', wp: ['fist', 'dagger', 'bow'], col: '#3f8f3f', col2: '#7a5a2a', head: 'cap' },
  acolyte: { n: 'Acolyte', hp: 4, sp: 5, max: 50, tier: 1, from: 'novice', wp: ['fist', 'mace', 'book', 'knuckle'], col: '#f2f2ee', col2: '#d4b030', head: 'none' },
  merchant: { n: 'Merchant', hp: 5, sp: 2, max: 50, tier: 1, from: 'novice', wp: ['fist', 'dagger', 'sword', 'mace', 'axe'], col: '#b07a3a', col2: '#e8e0c0', head: 'cap' },
  thief: { n: 'Thief', hp: 4.5, sp: 2, max: 50, tier: 1, from: 'novice', wp: ['fist', 'dagger', 'sword', 'bow', 'katar'], col: '#4a4a58', col2: '#c04040', head: 'hood' },
  knight: { n: 'Knight', hp: 8, sp: 2, max: 50, tier: 2, from: 'swordman', wp: ['fist', 'dagger', 'sword', 'sword2', 'spear', 'mace', 'axe'], col: '#8a93a8', col2: '#c02020', head: 'plume' },
  crusader: { n: 'Crusader', hp: 8, sp: 4, max: 50, tier: 2, from: 'swordman', wp: ['fist', 'dagger', 'sword', 'spear', 'mace', 'axe'], col: '#e8ecf2', col2: '#3050a0', head: 'helm' },
  wizard: { n: 'Wizard', hp: 4, sp: 7, max: 50, tier: 2, from: 'mage', wp: ['fist', 'dagger', 'rod', 'book'], col: '#5a2a8a', col2: '#e8c840', head: 'wizhat' },
  sage: { n: 'Sage', hp: 4, sp: 7, max: 50, tier: 2, from: 'mage', wp: ['fist', 'dagger', 'rod', 'book'], col: '#2a8a8a', col2: '#e8e0c0', head: 'cap' },
  hunter: { n: 'Hunter', hp: 5, sp: 3, max: 50, tier: 2, from: 'archer', wp: ['fist', 'dagger', 'bow'], col: '#2a5a2a', col2: '#8a6a3a', head: 'hood' },
  bard: { n: 'Bard', hp: 5, sp: 3.5, max: 50, tier: 2, from: 'archer', wp: ['fist', 'dagger', 'instrument'], col: '#d86a20', col2: '#f0e060', head: 'cap' },
  priest: { n: 'Priest', hp: 5, sp: 6, max: 50, tier: 2, from: 'acolyte', wp: ['fist', 'mace', 'book', 'knuckle'], col: '#f8f8f4', col2: '#d4a020', head: 'biretta' },
  monk: { n: 'Monk', hp: 6.5, sp: 3.5, max: 50, tier: 2, from: 'acolyte', wp: ['fist', 'mace', 'knuckle', 'book'], col: '#d88a20', col2: '#7a3a10', head: 'none' },
  blacksmith: { n: 'Blacksmith', hp: 7, sp: 2.5, max: 50, tier: 2, from: 'merchant', wp: ['fist', 'dagger', 'sword', 'mace', 'axe'], col: '#8a5a2a', col2: '#2a2a2a', head: 'cap' },
  alchemist: { n: 'Alchemist', hp: 6, sp: 4, max: 50, tier: 2, from: 'merchant', wp: ['fist', 'dagger', 'sword', 'mace', 'axe'], col: '#e8e8e0', col2: '#4a9a6a', head: 'none' },
  assassin: { n: 'Assassin', hp: 6, sp: 3, max: 50, tier: 2, from: 'thief', wp: ['fist', 'dagger', 'sword', 'katar'], col: '#2a2030', col2: '#a02030', head: 'hood' },
  rogue: { n: 'Rogue', hp: 5.5, sp: 3, max: 50, tier: 2, from: 'thief', wp: ['fist', 'dagger', 'sword', 'bow'], col: '#7a2a3a', col2: '#d8c070', head: 'hood' },
};
const FIRST = ['swordman', 'mage', 'archer', 'acolyte', 'merchant', 'thief'];
const SECOND = { swordman: ['knight', 'crusader'], mage: ['wizard', 'sage'], archer: ['hunter', 'bard'], acolyte: ['priest', 'monk'], merchant: ['blacksmith', 'alchemist'], thief: ['assassin', 'rogue'] };
function jobChain(j) { const c = []; while (j) { c.unshift(j); j = JOBS[j].from; } return c; }

// ---------- Skills ----------
const SK = {};
function A(id, n, job, max, o) { SK[id] = Object.assign({ id, n, job, max, sp: 0, cast: 0, cd: 500, range: 1.5, t: 'melee' }, o); }
const spf = (b, i) => lv => b + (i || 0) * (lv - 1);
// NOVICE
A('basic', 'Basic Skill', 'novice', 9, { t: 'passive', mods: lv => ({ maxHp: 12 * lv }), d: '+12 MaxHP per level.' });
A('firstaid', 'First Aid', 'novice', 1, { t: 'special', sp: 3, cd: 800, d: 'Restore 20 HP.' });
// SWORDMAN
A('swordmastery', 'Sword Mastery', 'swordman', 10, { t: 'passive', mods: lv => ({ mast: { dagger: 4 * lv, sword: 4 * lv } }), d: '+4 ATK/lv with dagger & one-hand sword.' });
A('twohandmastery', 'Two-Hand Mastery', 'swordman', 10, { t: 'passive', mods: lv => ({ mast: { sword2: 4 * lv } }), d: '+4 ATK/lv with two-hand sword.' });
A('hprecovery', 'Increase HP Recovery', 'swordman', 10, { t: 'passive', mods: lv => ({ hpRegen: 5 * lv }), d: 'Faster HP regeneration.' });
A('bash', 'Bash', 'swordman', 10, { sp: lv => lv > 5 ? 15 : 8, cd: 700, m: lv => 130 + 30 * (lv - 1), st: lv => lv > 5 ? ['stun', 5 * (lv - 5), 3000] : null, d: 'Powerful strike. Stuns at Lv6+.' });
A('provoke', 'Provoke', 'swordman', 10, { t: 'debuff', sp: lv => 4 + lv * 0, range: 8, cd: 1000, fx: 'provoke', d: 'Lower enemy DEF, raise its ATK. Enemy aggroes.' });
A('magnum', 'Magnum Break', 'swordman', 10, { t: 'aoeSelf', sp: 30, cd: 1800, radius: 2.5, m: lv => 100 + 20 * lv, ele: 'fire', hpCost: 20, d: 'Fire burst around you. Costs 20 HP.' });
A('endure', 'Endure', 'swordman', 10, { t: 'buff', sp: 10, cd: 1000, buff: { id: 'endure', n: 'Endure', d: lv => 7000 * lv + 3000, mods: lv => ({ mdef: lv, noFlinch: 1 }) }, d: 'Not interrupted by hits. +MDEF.' });
// MAGE
const bolt = (id, n, ele) => A(id, n, 'mage', 10, { t: 'magic', sp: lv => 12 + lv * 0, cast: lv => 500 + lv * 100, cd: 400, range: 9, hits: lv => lv, m: () => 100, ele, d: `${n}: Lv hits of ${ele} magic.` });
bolt('firebolt', 'Fire Bolt', 'fire'); bolt('coldbolt', 'Cold Bolt', 'water'); bolt('lightning', 'Lightning Bolt', 'wind');
A('napalm', 'Napalm Beat', 'mage', 10, { t: 'magic', sp: lv => 9 + lv, cast: 400, cd: 600, range: 9, hits: () => 1, m: lv => 70 + 20 * lv, ele: 'ghost', aoe: 1.5, d: 'Ghost magic splash.' });
A('soulstrike', 'Soul Strike', 'mage', 10, { t: 'magic', sp: lv => 8 + lv * 2, cast: lv => 600 + 100 * lv, cd: 500, range: 9, hits: lv => Math.ceil(lv / 2), m: () => 100, ele: 'ghost', d: 'Ghost bolts. Strong vs undead.' });
A('fireball', 'Fire Ball', 'mage', 10, { t: 'magic', sp: lv => 20 + lv, cast: 1200, cd: 700, range: 9, hits: () => 1, m: lv => 100 + 20 * lv, ele: 'fire', aoe: 2, d: 'Explosive fire splash.' });
A('frostdiver', 'Frost Diver', 'mage', 10, { t: 'magic', sp: lv => 25 + lv * 0, cast: 800, cd: 800, range: 9, hits: () => 1, m: lv => 100 + 10 * lv, ele: 'water', st: lv => ['freeze', 35 + 3 * lv, 4000 + lv * 400], d: 'Freezes enemy.' });
A('thunderstorm', 'Thunderstorm', 'mage', 10, { t: 'aoeGround', sp: lv => 29 + lv * 0, cast: 1000, cd: 900, range: 9, radius: 2.5, ticks: lv => lv, tickMs: 250, m: () => 80, mag: true, ele: 'wind', d: 'Lightning rains on an area.' });
A('sprecovery', 'SP Recovery', 'mage', 10, { t: 'passive', mods: lv => ({ spRegen: 6 * lv }), d: 'Faster SP regen.' });
A('energycoat', 'Energy Coat', 'mage', 5, { t: 'buff', sp: 30, buff: { id: 'ecoat', n: 'Energy Coat', d: () => 60000, mods: lv => ({ dmgRed: 6 * lv }) }, d: 'Reduce damage taken by 6%/lv.' });
// ARCHER
A('doublestrafe', 'Double Strafe', 'archer', 10, { t: 'ranged', sp: 12, cd: 600, range: 9, hits: 2, m: lv => 90 + 10 * lv, needBow: true, d: 'Fire two arrows.' });
A('arrowshower', 'Arrow Shower', 'archer', 10, { t: 'aoeGround', sp: 15, cd: 900, range: 9, radius: 2, ticks: () => 1, m: lv => 100 + 5 * lv, needBow: true, ele: 'neutral', d: 'Arrow rain on an area.' });
A('owleye', "Owl's Eye", 'archer', 10, { t: 'passive', mods: lv => ({ dex: lv }), d: '+1 DEX/lv.' });
A('vultureeye', "Vulture's Eye", 'archer', 10, { t: 'passive', mods: lv => ({ hit: lv, bowRange: lv }), d: '+HIT, +bow range.' });
A('concentration', 'Improve Concentration', 'archer', 10, { t: 'buff', sp: lv => 20 + 5 * lv, buff: { id: 'concen', n: 'Concentration', d: lv => 40000 + 20000 * lv, mods: lv => ({ agi: Math.floor(lv * 0.5) + 1, dex: Math.floor(lv * 0.5) + 1, hit: lv * 2 }) }, d: '+AGI/DEX.' });
// ACOLYTE
A('heal', 'Heal', 'acolyte', 10, { t: 'heal', sp: lv => 10 + 3 * lv, cd: 800, range: 9, d: 'Heal self; damages Undead target.' });
A('cure', 'Cure', 'acolyte', 1, { t: 'special', sp: 15, cd: 800, d: 'Remove Poison/Blind/Silence/Curse/Bleed.' });
A('blessing', 'Blessing', 'acolyte', 10, { t: 'buff', sp: lv => 24 + 4 * lv, buff: { id: 'bless', n: 'Blessing', d: lv => 40000 + 20000 * lv, mods: lv => ({ str: lv, dex: lv, int: lv }) }, d: '+STR/DEX/INT.' });
A('incagi', 'Increase AGI', 'acolyte', 10, { t: 'buff', sp: lv => 14 + 4 * lv, hpCost: 15, buff: { id: 'incagi', n: 'Increase AGI', d: lv => 40000 + 20000 * lv, mods: lv => ({ agi: lv + 2, spdPct: 25 }) }, d: '+AGI, move faster. Costs 15 HP.' });
A('decagi', 'Decrease AGI', 'acolyte', 10, { t: 'debuff', sp: lv => 15 + 2 * lv, range: 9, fx: 'slow', d: 'Slow an enemy.' });
A('angelus', 'Angelus', 'acolyte', 10, { t: 'buff', sp: lv => 20 + 3 * lv, buff: { id: 'angelus', n: 'Angelus', d: lv => 30000 + 30000 * lv, mods: lv => ({ defPct: 5 * lv }) }, d: '+DEF%.' });
A('divineprot', 'Divine Protection', 'acolyte', 10, { t: 'passive', mods: lv => ({ vsRaceRed: { undead: 3 * lv, demon: 3 * lv } }), d: 'Reduce damage from Undead/Demon.' });
A('demonbane', 'Demon Bane', 'acolyte', 10, { t: 'passive', mods: lv => ({ raceAtk: { undead: 3 + 5 * lv, demon: 3 + 5 * lv } }), d: '+ATK vs Undead/Demon.' });
A('holylight', 'Holy Light', 'acolyte', 1, { t: 'magic', sp: 15, cast: 1800, cd: 600, range: 9, hits: () => 1, m: () => 125, ele: 'holy', d: 'Holy bolt.' });
A('teleport', 'Teleport', 'acolyte', 1, { t: 'special', sp: 10, cd: 1000, d: 'Teleport randomly on this map.' });
// MERCHANT
A('mammonite', 'Mammonite', 'merchant', 10, { sp: 5, cd: 700, m: lv => 100 + 50 * lv, zenyCost: lv => 100 * lv, d: 'Costs Zeny, high damage.' });
A('discount', 'Discount', 'merchant', 10, { t: 'passive', mods: lv => ({ disc: 5 + 2 * lv }), d: 'Cheaper shop prices.' });
A('overcharge', 'Overcharge', 'merchant', 10, { t: 'passive', mods: lv => ({ over: 5 + 2 * lv }), d: 'Sell for more.' });
A('enlarge', 'Enlarge Weight Limit', 'merchant', 10, { t: 'passive', mods: lv => ({ weight: 200 * lv }), d: '+200 weight/lv.' });
// THIEF
A('doubleattack', 'Double Attack', 'thief', 10, { t: 'passive', mods: lv => ({ dbl: 5 * lv }), d: 'Chance to hit twice (dagger).' });
A('dodge', 'Improve Dodge', 'thief', 10, { t: 'passive', mods: lv => ({ flee: 3 * lv }), d: '+3 FLEE/lv.' });
A('steal', 'Steal', 'thief', 10, { t: 'special', sp: 10, cd: 1000, range: 1.5, d: 'Steal an item from a monster (once each).' });
A('hiding', 'Hiding', 'thief', 10, { t: 'special', toggle: true, sp: 10, cd: 800, d: 'Become hidden; cannot move. Drains SP.' });
A('envenom', 'Envenom', 'thief', 10, { sp: 12, cd: 700, m: lv => 100 + 15 * lv, ele: 'poison', st: lv => ['poison', 10 + 4 * lv, 20000], d: 'Poison strike.' });
A('detox', 'Detoxify', 'thief', 1, { t: 'special', sp: 10, cd: 800, d: 'Cure poison.' });
A('sandattack', 'Sand Attack', 'thief', 1, { sp: 9, range: 6, t: 'ranged', hits: 1, m: () => 130, ele: 'earth', st: () => ['blind', 20, 12000], d: 'Throw sand, may blind.' });
// KNIGHT
A('pierce', 'Pierce', 'knight', 10, { sp: 7, cd: 800, m: lv => 110 + 10 * lv, hitsBySize: true, wpReq: ['spear'], range: 2.5, d: 'Spear: 1/2/3 hits by size.' });
A('bowlingbash', 'Bowling Bash', 'knight', 10, { t: 'melee', sp: lv => 13 + lv * 0, cd: 1100, m: lv => 100 + 40 * lv, hits: 2, aoeT: 2, d: 'Crushing blow with splash.' });
A('twohandquicken', 'Two-Hand Quicken', 'knight', 10, { t: 'buff', sp: lv => 14 + lv, wpReq: ['sword2'], buff: { id: 'thq', n: 'Two-Hand Quicken', d: lv => 30000 + 6000 * lv, mods: lv => ({ haste: 30 }) }, d: '+30% attack speed (2H sword).' });
A('spearmastery', 'Spear Mastery', 'knight', 10, { t: 'passive', mods: lv => ({ mast: { spear: 4 * lv } }), d: '+4 ATK/lv with spear.' });
A('peco', 'Peco Peco Riding', 'knight', 1, { t: 'special', toggle: true, sp: 0, cd: 1000, d: 'Ride: move 30% faster.' });
// CRUSADER
A('holycross', 'Holy Cross', 'crusader', 10, { sp: 11, cd: 800, hits: 2, m: lv => 135 + 35 * lv, ele: 'holy', d: 'Two holy strikes.' });
A('grandcross', 'Grand Cross', 'crusader', 10, { t: 'aoeSelf', sp: 37, cd: 2500, radius: 3, m: lv => 140 + 40 * lv, ele: 'holy', mag: false, selfPct: 5, d: 'Holy explosion. Hurts you a little.' });
A('autoguard', 'Auto Guard', 'crusader', 10, { t: 'buff', sp: 12, buff: { id: 'guard', n: 'Auto Guard', d: () => 120000, mods: lv => ({ block: 10 + 3 * lv }) }, d: 'Chance to block physical hits.' });
A('shieldboomerang', 'Shield Boomerang', 'crusader', 5, { t: 'ranged', sp: 12, cd: 800, range: 8, hits: 1, m: lv => 130 + 50 * lv, ele: 'neutral', d: 'Throw your shield.' });
A('faith', 'Faith', 'crusader', 10, { t: 'passive', mods: lv => ({ maxHp: 200 * lv }), d: '+200 MaxHP/lv.' });
// WIZARD
A('jupitel', 'Jupitel Thunder', 'wizard', 10, { t: 'magic', sp: lv => 20 + 3 * lv, cast: lv => 1200 + 100 * lv, cd: 700, range: 9, hits: lv => lv + 2, m: () => 100, ele: 'wind', d: 'Wind bolts.' });
A('stormgust', 'Storm Gust', 'wizard', 10, { t: 'aoeGround', sp: lv => 58 + 2 * lv, cast: 2500, cd: 1500, range: 9, radius: 3, ticks: () => 10, tickMs: 450, m: lv => 80 + 10 * lv, mag: true, ele: 'water', st: () => ['freeze', 10, 3000], d: 'Frost storm. Can freeze.' });
A('lov', 'Lord of Vermilion', 'wizard', 10, { t: 'aoeGround', sp: lv => 54 + 2 * lv, cast: 2200, cd: 1500, range: 9, radius: 3, ticks: () => 4, tickMs: 600, m: lv => 100 + 20 * lv, mag: true, ele: 'wind', d: 'Thunder blasts.' });
A('meteor', 'Meteor Storm', 'wizard', 10, { t: 'aoeGround', sp: lv => 20 + 6 * lv, cast: 1800, cd: 1500, range: 9, radius: 3, ticks: lv => 1 + Math.ceil(lv / 2), tickMs: 500, m: () => 140, mag: true, ele: 'fire', rand: true, d: 'Meteors fall randomly.' });
A('earthspike', 'Earth Spike', 'wizard', 10, { t: 'magic', sp: lv => 12 + 0 * lv, cast: lv => 600 + 100 * lv, cd: 500, range: 9, hits: lv => lv, m: () => 100, ele: 'earth', d: 'Earth spikes.' });
A('heavensdrive', "Heaven's Drive", 'wizard', 5, { t: 'aoeGround', sp: lv => 28 + 2 * lv, cast: 1000, cd: 1000, range: 9, radius: 2.5, ticks: () => 3, tickMs: 500, m: lv => 100 + 10 * lv, mag: true, ele: 'earth', d: 'Earth geysers.' });
// SAGE
A('advbook', 'Advanced Book', 'sage', 10, { t: 'passive', mods: lv => ({ mast: { book: 3 * lv }, haste: lv * 1 }), d: '+ATK & ASPD with book.' });
A('dragonology', 'Dragonology', 'sage', 5, { t: 'passive', mods: lv => ({ int: lv, raceDmg: { dragon: 4 * lv } }), d: '+INT, +dmg vs dragons.' });
A('freecast', 'Free Cast', 'sage', 10, { t: 'passive', mods: lv => ({ freeCast: lv }), d: 'Move while casting.' });
A('autospell', 'Auto Spell', 'sage', 10, { t: 'buff', sp: 30, buff: { id: 'autospell', n: 'Auto Spell', d: lv => 60000 + 30000 * lv, mods: lv => ({ autoSpell: lv }) }, d: 'Normal attacks may auto-cast Fire Bolt.' });
// HUNTER
A('blitz', 'Blitz Beat', 'hunter', 5, { t: 'special', sp: 10, cd: 900, range: 9, d: 'Falcon strikes (damage from DEX/INT).' });
A('falconry', 'Falconry Mastery', 'hunter', 1, { t: 'passive', mods: () => ({ falcon: 1 }), d: 'Falcon auto-Blitz on attacks.' });
A('beastbane', 'Beast Bane', 'hunter', 10, { t: 'passive', mods: lv => ({ raceAtk: { brute: 4 * lv, insect: 4 * lv } }), d: '+ATK vs Brute/Insect.' });
A('anklesnare', 'Ankle Snare', 'hunter', 5, { t: 'trap', sp: 12, range: 6, trap: 'snare', d: 'Trap that immobilizes.' });
A('landmine', 'Land Mine', 'hunter', 5, { t: 'trap', sp: 10, range: 6, trap: 'mine', d: 'Trap: earth damage.' });
A('claymore', 'Claymore Trap', 'hunter', 5, { t: 'trap', sp: 15, range: 6, trap: 'claymore', d: 'Trap: big fire blast.' });
// BARD
A('musical', 'Musical Strike', 'bard', 10, { t: 'ranged', sp: 12, cd: 800, range: 8, hits: 1, m: lv => 150 + 20 * lv, ele: 'neutral', d: 'Sonic strike.' });
A('whistle', 'Whistle', 'bard', 10, { t: 'buff', sp: lv => 20 + lv * 2, buff: { id: 'whistle', n: 'Whistle', d: () => 60000, mods: lv => ({ flee: 10 + lv * 2, pd: 1 + Math.floor(lv / 2) }) }, d: '+FLEE, +Perfect Dodge.' });
A('assassincross', 'Assassin Cross of Sunset', 'bard', 10, { t: 'buff', sp: lv => 30 + 3 * lv, buff: { id: 'acs', n: 'Sunset Cross', d: () => 60000, mods: lv => ({ haste: 10 + 2 * lv }) }, d: '+ASPD.' });
A('bragi', 'Poem of Bragi', 'bard', 10, { t: 'buff', sp: lv => 30 + 3 * lv, buff: { id: 'bragi', n: 'Poem of Bragi', d: () => 60000, mods: lv => ({ castRed: 3 * lv }) }, d: 'Cast time reduced.' });
A('idun', 'Apple of Idun', 'bard', 10, { t: 'buff', sp: lv => 35 + 3 * lv, buff: { id: 'idun', n: 'Apple of Idun', d: () => 60000, mods: lv => ({ maxHpPct: 3 + lv, hpRegen: 20 * lv }) }, d: '+MaxHP, +HP regen.' });
// PRIEST
A('sanctuary', 'Sanctuary', 'priest', 10, { t: 'aoeGround', sp: lv => 15 + 3 * lv, cast: 1200, cd: 1500, range: 6, radius: 2.5, ticks: lv => 4 + lv, tickMs: 1000, healZone: true, d: 'Healing area.' });
A('magnus', 'Magnus Exorcismus', 'priest', 10, { t: 'aoeGround', sp: 40, cast: 2000, cd: 1500, range: 9, radius: 3, ticks: lv => 3 + lv, tickMs: 700, m: () => 130, mag: true, ele: 'holy', onlyRace: ['undead', 'demon'], d: 'Holy rain vs Undead/Demon.' });
A('kyrie', 'Kyrie Eleison', 'priest', 10, { t: 'buff', sp: lv => 20 + 2 * lv, buff: { id: 'kyrie', n: 'Kyrie Eleison', d: () => 120000, mods: lv => ({ barrierPct: 10 + 2 * lv }) }, d: 'Barrier absorbs damage.' });
A('lex', 'Lex Aeterna', 'priest', 1, { t: 'debuff', sp: 20, range: 9, fx: 'lex', d: 'Next hit on the enemy deals double.' });
A('impositio', 'Impositio Manus', 'priest', 5, { t: 'buff', sp: lv => 13 + 0 * lv, buff: { id: 'impo', n: 'Impositio Manus', d: () => 60000, mods: lv => ({ atk: 5 * lv }) }, d: '+ATK.' });
A('turnundead', 'Turn Undead', 'priest', 10, { t: 'special', sp: 20, cast: 1000, cd: 1500, range: 9, d: 'Chance to destroy Undead; else holy damage.' });
A('magnificat', 'Magnificat', 'priest', 5, { t: 'buff', sp: 40, buff: { id: 'magni', n: 'Magnificat', d: () => 30000, mods: () => ({ spRegen: 300 }) }, d: 'SP regenerates much faster.' });
// MONK
A('callspirits', 'Call Spirits', 'monk', 5, { t: 'special', sp: 10, cd: 1200, d: 'Summon a spirit sphere (max = Lv).' });
A('ironhand', 'Iron Fists', 'monk', 10, { t: 'passive', mods: lv => ({ mast: { fist: 3 * lv, knuckle: 3 * lv } }), d: '+3 ATK/lv with fists & knuckles.' });
A('tripleattack', 'Triple Attack', 'monk', 10, { t: 'passive', mods: lv => ({ triple: 30 - lv }), d: 'Chance for a 3-hit combo.' });
A('fingeroffensive', 'Finger Offensive', 'monk', 5, { t: 'ranged', sp: 10, cd: 800, range: 8, hits: 1, m: lv => 100 + 20 * lv, needSph: 1, d: 'Spend spheres to fire bolts.' });
A('investigate', 'Investigate', 'monk', 5, { sp: 10, cd: 800, m: lv => 100 + 75 * lv, defScale: true, needSph: 1, d: 'Damage scales with enemy DEF.' });
A('asura', 'Asura Strike', 'monk', 5, { t: 'special', sp: 1, cd: 4000, range: 1.5, d: 'Needs 5 spheres. Consumes ALL SP.' });
A('steelbody', 'Steel Body', 'monk', 5, { t: 'buff', sp: 100, needSph: 5, buff: { id: 'steel', n: 'Steel Body', d: () => 60000, mods: () => ({ defPct: 60, mdef: 60, spdPct: -25 }) }, d: 'Huge DEF, slower.' });
// BLACKSMITH
A('hammerfall', 'Hammer Fall', 'blacksmith', 5, { t: 'aoeSelf', sp: 10, cd: 1500, radius: 2.5, m: () => 100, st: lv => ['stun', 20 + 10 * lv, 3500], d: 'Stunning ground pound.' });
A('adrenaline', 'Adrenaline Rush', 'blacksmith', 5, { t: 'buff', sp: lv => 25 + 0 * lv, buff: { id: 'adren', n: 'Adrenaline Rush', d: lv => 60000 + 30000 * lv, mods: () => ({ haste: 30 }) }, d: '+30% attack speed.' });
A('cartrev', 'Cart Revolution', 'blacksmith', 1, { t: 'aoeSelf', sp: 12, cd: 1200, radius: 2, m: () => 150, d: 'Swing your cart around.' });
A('weaponry', 'Weaponry Research', 'blacksmith', 10, { t: 'passive', mods: lv => ({ atk: 2 * lv, hit: 2 * lv }), d: '+ATK +HIT.' });
A('maximize', 'Maximize Power', 'blacksmith', 5, { t: 'special', toggle: true, sp: 10, cd: 1000, d: 'Always max weapon damage; drains SP.' });
A('powerthrust', 'Power Thrust', 'blacksmith', 5, { t: 'buff', sp: lv => 18 + lv, buff: { id: 'pthrust', n: 'Power Thrust', d: () => 60000, mods: lv => ({ atkPct: 5 * lv }) }, d: '+ATK%.' });
// ALCHEMIST
A('acidterror', 'Acid Terror', 'alchemist', 5, { t: 'ranged', sp: 15, cd: 900, range: 7, hits: 1, m: lv => 140 + 40 * lv, ignoreDef: true, st: () => ['bleed', 15, 8000], d: 'Ignores DEF, may cause bleeding.' });
A('demonstration', 'Demonstration', 'alchemist', 5, { t: 'aoeGround', sp: lv => 17 + lv, cd: 1500, range: 7, radius: 2, ticks: () => 4, tickMs: 700, m: lv => 100 + 20 * lv, ele: 'fire', d: 'Flaming bottle.' });
A('pitcher', 'Potion Pitcher', 'alchemist', 5, { t: 'special', sp: 1, cd: 1000, d: 'Throw a potion on yourself (boosted heal).' });
A('pharmacy', 'Pharmacy', 'alchemist', 10, { t: 'passive', mods: () => ({}), d: 'Unlocks potion crafting at the Alchemist NPC.' });
A('axemastery', 'Axe/Mace Mastery', 'alchemist', 10, { t: 'passive', mods: lv => ({ mast: { axe: 3 * lv, mace: 3 * lv } }), d: '+3 ATK/lv.' });
// ASSASSIN
A('sonicblow', 'Sonic Blow', 'assassin', 10, { sp: lv => 16 + lv, cd: 1500, hits: 8, m: lv => 40 + 5 * lv, wpReq: ['katar', 'dagger', 'sword'], d: '8 rapid strikes.' });
A('cloaking', 'Cloaking', 'assassin', 10, { t: 'special', toggle: true, sp: 10, cd: 800, d: 'Invisible and fast. Drains SP.' });
A('enchantpoison', 'Enchant Poison', 'assassin', 10, { t: 'buff', sp: lv => 20 + 0 * lv, buff: { id: 'enpoison', n: 'Enchant Poison', d: () => 120000, mods: lv => ({ poisonAtk: 3 + lv * 1 }) }, d: 'Attacks may poison.' });
A('katarmastery', 'Katar Mastery', 'assassin', 10, { t: 'passive', mods: lv => ({ mast: { katar: 3 * lv } }), d: '+3 ATK/lv with katar.' });
A('grimtooth', 'Grimtooth', 'assassin', 5, { t: 'melee', sp: lv => 3 + 0 * lv, cd: 900, range: 3.5, m: lv => 100 + 20 * lv, needHide: true, aoeT: 1.5, d: 'Strike from hiding.' });
// ROGUE
A('backstab', 'Back Stab', 'rogue', 10, { sp: lv => 16 + 0 * lv, cd: 1000, hits: 2, m: lv => 100 + 40 * lv, wpReq: ['dagger'], d: 'Heavy dagger strike (x2 hits).' });
A('raid', 'Raid', 'rogue', 5, { t: 'aoeSelf', sp: lv => 15 + 0 * lv, cd: 1500, radius: 2.5, m: lv => 140 + 20 * lv, st: () => ['stun', 15, 2500], d: 'Surprise attack all around.' });
A('stealcoin', 'Steal Coin', 'rogue', 10, { t: 'special', sp: 15, cd: 1000, range: 1.5, d: 'Steal Zeny from a monster.' });
A('strip', 'Strip Weapon', 'rogue', 5, { t: 'debuff', sp: lv => 14 + 0 * lv, range: 1.5, fx: 'strip', d: 'Reduce enemy ATK.' });

// ---------- Items ----------
const ITEMS = {};
function item(id, n, type, o) { ITEMS[id] = Object.assign({ id, n, type, w: 1, price: 0 }, o); }
item('red_potion', 'Red Potion', 'use', { heal: 45, price: 50, w: 7, c: '#d83030' });
item('orange_potion', 'Orange Potion', 'use', { heal: 105, price: 200, w: 7, c: '#e88a20' });
item('yellow_potion', 'Yellow Potion', 'use', { heal: 175, price: 550, w: 7, c: '#e8d020' });
item('white_potion', 'White Potion', 'use', { heal: 325, price: 1200, w: 7, c: '#f0f0f0' });
item('blue_potion', 'Blue Potion', 'use', { sp: 60, price: 5000, w: 7, c: '#3050e8' });
item('green_potion', 'Panacea', 'use', { cure: 1, price: 400, w: 7, c: '#30c050' });
item('red_herb', 'Red Herb', 'use', { heal: 18, price: 18, w: 3, c: '#d85050', herb: 1 });
item('yellow_herb', 'Yellow Herb', 'use', { heal: 38, price: 40, w: 3, c: '#d8c850', herb: 1 });
item('green_herb', 'Green Herb', 'use', { cure: 1, price: 10, w: 3, c: '#50b050', herb: 1 });
item('apple', 'Apple', 'use', { heal: 17, price: 15, w: 2, c: '#e04040' });
item('carrot', 'Carrot', 'use', { heal: 20, price: 15, w: 2, c: '#e87820' });
item('fly_wing', 'Fly Wing', 'use', { fly: 1, price: 60, w: 5, c: '#f4f4ff' });
item('butterfly_wing', 'Butterfly Wing', 'use', { butterfly: 1, price: 300, w: 5, c: '#f0b0f0' });
item('unripe_apple', 'Unripe Apple', 'use', { tame: 'poring', price: 100, w: 2, c: '#80c040' });
item('carrot_juice', 'Carrot Juice', 'use', { tame: 'lunatic', price: 100, w: 2, c: '#f09030' });
item('honey_item', 'Sweet Honey', 'use', { tame: 'fabre', price: 100, w: 2, c: '#f0c030' });
item('orange_juice', 'Orange Juice', 'use', { tame: 'drops', price: 100, w: 2, c: '#f08020' });
item('pet_food', 'Pet Food', 'use', { petfood: 1, price: 30, w: 3, c: '#a07040' });
item('arrow', 'Arrow', 'ammo', { price: 2, w: 0.1, c: '#c8c8c8' });
item('empty_bottle', 'Empty Bottle', 'etc', { price: 3, w: 1, c: '#a0d0e0' });
[ // id, name, price, weight, color
  ['jellopy', 'Jellopy', 6, 1, '#d8e8f8'], ['sticky_mucus', 'Sticky Mucus', 7, 1, '#a0e0a0'], ['fluff', 'Fluff', 6, 1, '#f8f4e8'],
  ['clover', 'Clover', 4, 1, '#40b040'], ['feather', 'Feather', 5, 1, '#f0f0f0'], ['shell', 'Shell', 8, 1, '#c8a870'],
  ['stem', 'Stem', 5, 1, '#60a040'], ['spore', 'Mushroom Spore', 10, 1, '#b090d0'], ['resin', 'Resin', 12, 1, '#e8b040'],
  ['honey', 'Honey', 25, 1, '#f0c020'], ['skin', 'Animal Skin', 20, 1, '#a0703a'], ['claw', 'Claw of Wolf', 18, 1, '#e0e0d0'],
  ['horn', 'Horn', 30, 1, '#e8e0c0'], ['bone', 'Bone Fragment', 10, 1, '#f0f0e0'], ['bandage', 'Rotten Bandage', 15, 1, '#d0c8a8'],
  ['skull', 'Skull', 40, 1, '#f0f0f0'], ['zargon', 'Zargon', 50, 1, '#b030d0'], ['cursed_water', 'Cursed Water', 60, 1, '#4040a0'],
  ['evil_horn', 'Evil Horn', 90, 1, '#802020'], ['tooth', 'Orcish Tooth', 70, 1, '#f0e8d0'], ['voucher', 'Orc Voucher', 55, 1, '#c8a050'],
  ['cobweb', 'Cobweb', 15, 1, '#e8e8f0'], ['rosary_part', 'Cursed Cloth', 80, 1, '#503070'], ['iron_ore', 'Iron Ore', 25, 7, '#a0a0b0'],
  ['steel', 'Steel', 100, 5, '#c0c8d8'], ['gold_dust', 'Gold Dust', 200, 1, '#f0d040'], ['mvp_proof', 'Boss Trophy', 500, 1, '#f0b020'],
].forEach(([id, n, p, w, c]) => item(id, n, 'etc', { price: p, w, c }));
item('phracon', 'Phracon', 'etc', { price: 200, w: 1, c: '#6090d0', ore: 1 });
item('emveretarcon', 'Emveretarcon', 'etc', { price: 1000, w: 1, c: '#60b0c0', ore: 2 });
item('oridecon', 'Oridecon', 'etc', { price: 5000, w: 1, c: '#e0c040', ore: 3 });
item('elunium', 'Elunium', 'etc', { price: 2500, w: 1, c: '#a0c0f0', ore: 5 });

const WLIST = { // type: [names], atk[], req[]
  dagger: [['Knife', 'Main Gauche', 'Stiletto', 'Gladius'], [17, 43, 59, 83]],
  sword: [['Sword', 'Blade', 'Slayer', 'Claymore'], [25, 53, 75, 100]],
  sword2: [['Bastard Sword', 'Broad Sword', 'Zweihander', 'Executioner'], [70, 100, 140, 170]],
  spear: [['Javelin', 'Spear', 'Lance', 'Pike'], [40, 56, 95, 120]],
  mace: [['Club', 'Mace', 'Morning Star', 'Flail'], [30, 45, 60, 80]],
  rod: [['Rod', 'Wand', 'Staff', 'Arc Wand'], [15, 25, 40, 60]],
  bow: [['Bow', 'Composite Bow', 'Great Bow', 'Hunter Bow'], [15, 50, 70, 100]],
  axe: [['Axe', 'Battle Axe', 'Hammer', 'Great Axe'], [38, 70, 100, 140]],
  katar: [['Jur', 'Katar', 'Jamadhar', 'Damascus'], [40, 70, 100, 130]],
  knuckle: [['Waghnakh', 'Knuckle Duster', 'Hora', 'Fist of Fury'], [30, 55, 80, 100]],
  book: [['Bible', 'Book of Billows', 'Hardcover Book', 'Principles of Magic'], [30, 50, 70, 90]],
  instrument: [['Guitar', 'Violin', 'Lute', 'Harp'], [40, 70, 100, 120]],
};
const WREQ = [0, 12, 24, 38], WSLOT = [3, 3, 2, 1], WPRICE = [50, 1500, 6000, 20000];
for (const [wt, [names, atks]] of Object.entries(WLIST)) names.forEach((n, i) => {
  const id = wt + i;
  const extra = wt === 'rod' ? { matk: [10, 30, 60, 100][i] } : {};
  item(id, n, 'equip', Object.assign({ slot: 'weapon', wt, atk: atks[i], wlv: i + 1, req: WREQ[i], slots: WSLOT[i], price: WPRICE[i] * (wt === 'sword2' ? 2 : 1), w: 40 + i * 20, c: ['#c8c8d0', '#e0e0e8', '#f0d870', '#a0e0f0'][i] }, extra));
});
const EQ = (id, n, slot, def, req, slots, price, mods, extra) => item(id, n, 'equip', Object.assign({ slot, def, req, slots, price, mods: mods || {}, w: 30, c: '#a0a0b0' }, extra || {}));
EQ('cotton_shirt', 'Cotton Shirt', 'armor', 10, 0, 0, 10, {}, { c: '#e8e0d0' });
EQ('adv_suit', "Adventurer's Suit", 'armor', 24, 5, 1, 400, {}, { c: '#b08a50' });
EQ('silk_robe', 'Silk Robe', 'armor', 20, 10, 2, 1600, { mdef: 5 }, { c: '#8a5ad0' });
EQ('chain_mail', 'Chain Mail', 'armor', 55, 20, 1, 5000, {}, { c: '#b0b8c8' });
EQ('saint_robe', "Saint's Robe", 'armor', 36, 25, 1, 6000, { mdef: 15 }, { c: '#f8f0d0' });
EQ('plate_armor', 'Full Plate', 'armor', 85, 35, 1, 22000, { spdPct: -5 }, { c: '#8890a0', w: 120 });
EQ('guard', 'Guard', 'shield', 20, 0, 1, 500, {}, { c: '#a08060' });
EQ('buckler', 'Buckler', 'shield', 40, 15, 1, 5000, {}, { c: '#b0a080' });
EQ('shield', 'Shield', 'shield', 60, 30, 1, 12000, {}, { c: '#c0c8d0' });
EQ('hat', 'Hat', 'head', 3, 0, 1, 120, {}, { c: '#c0a060' });
EQ('ribbon', 'Ribbon', 'head', 3, 0, 1, 800, { mdef: 3, int: 1 }, { c: '#f060a0' });
EQ('cap', 'Cap', 'head', 8, 5, 1, 800, {}, { c: '#5080c0' });
EQ('biretta', 'Biretta', 'head', 10, 15, 1, 3000, { mdef: 5 }, { c: '#e0d0f0' });
EQ('helm', 'Helm', 'head', 15, 20, 1, 6000, {}, { c: '#b0b8c8' });
EQ('muffler', 'Muffler', 'garment', 4, 0, 1, 500, {}, { c: '#e04040' });
EQ('hood', 'Hood', 'garment', 6, 12, 1, 3000, { mdef: 3 }, { c: '#607050' });
EQ('cloak', 'Cloak', 'garment', 12, 30, 1, 11000, { mdef: 5, flee: 5 }, { c: '#504070' });
EQ('sandals', 'Sandals', 'shoes', 5, 0, 1, 400, {}, { c: '#b09060' });
EQ('boots', 'Boots', 'shoes', 10, 15, 1, 3500, {}, { c: '#705030' });
EQ('greaves', 'Greaves', 'shoes', 18, 32, 1, 12000, { maxHp: 100 }, { c: '#8890a0' });
EQ('clip', 'Clip', 'acc', 0, 0, 0, 800, { maxHp: 20, int: 1 }, { c: '#e0c040' });
EQ('glove', 'Glove', 'acc', 0, 10, 0, 4000, { dex: 2, flee: 3 }, { c: '#a08040' });
EQ('rosary', 'Rosary', 'acc', 0, 15, 0, 8000, { luk: 3, mdef: 3 }, { c: '#c0a0e0' });
EQ('ring', 'Ring', 'acc', 0, 25, 0, 12000, { str: 2, atk: 5 }, { c: '#e8d070' });

const CARDS = { // id: [name, equip slot, mods, source monster]
  poring_card: ['Poring Card', 'armor', { luk: 2, pd: 1 }],
  lunatic_card: ['Lunatic Card', 'armor', { crit: 1, luk: 1 }],
  fabre_card: ['Fabre Card', 'armor', { maxHp: 100 }],
  pupa_card: ['Pupa Card', 'armor', { maxHp: 400 }],
  drops_card: ['Drops Card', 'weapon', { hit: 3, dex: 1 }],
  chonchon_card: ['Chonchon Card', 'armor', { agi: 1, flee: 20 }],
  willow_card: ['Willow Card', 'head', { int: 1, maxSp: 80 }],
  wolf_card: ['Wolf Card', 'garment', { flee: 8, raceDmg: { brute: 5 } }],
  andre_card: ['Andre Card', 'weapon', { atk: 20 }],
  hydra_card: ['Hydra Card', 'weapon', { raceDmg: { demihuman: 20 } }],
  spore_card: ['Spore Card', 'shoes', { maxHp: 150, vit: 1 }],
  poporing_card: ['Poporing Card', 'garment', { poisonRes: 100 }],
  skeleton_card: ['Skeleton Card', 'weapon', { atk: 15, hit: 5 }],
  zombie_card: ['Zombie Card', 'armor', { maxHp: 20, maxHpPct: 5, vit: 1 }],
  orc_card: ['Orc Warrior Card', 'armor', { def: 20, vit: 1 }],
  peco_card: ['Peco Peco Card', 'armor', { maxHp: 200, maxHpPct: 10 }],
  ghoul_card: ['Ghoul Card', 'shield', { raceDmg: { undead: 10 }, def: 10 }],
  raydric_card: ['Raydric Card', 'armor', { dmgRed: 20 }],
  wraith_card: ['Wraith Card', 'weapon', { atkPct: 5, hit: 10 }],
  eddga_card: ['Eddga Card', 'head', { haste: 15, maxHpPct: 5 }],
  orchero_card: ['Orc Hero Card', 'armor', { vit: 3, def: 25, maxHpPct: 8 }],
  baphomet_card: ['Baphomet Card', 'shield', { dmgRed: 10, atkPct: 8, crit: 5 }],
};
for (const [id, [n, slot, mods]] of Object.entries(CARDS)) item(id, n, 'card', { cslot: slot, mods, price: 1, w: 1, c: '#f0e0a0' });
const SLOTNAME = { weapon: 'Weapon', armor: 'Armor', shield: 'Shield', head: 'Headgear', garment: 'Garment', shoes: 'Shoes', acc: 'Accessory' };

// ---------- Pets ----------
const PETS = {
  poring: { n: 'Poring', mods: { luk: 2, pd: 1 }, food: 'pet_food' },
  lunatic: { n: 'Lunatic', mods: { crit: 2, agi: 1 }, food: 'pet_food' },
  fabre: { n: 'Fabre', mods: { maxHp: 80, vit: 1 }, food: 'pet_food' },
  drops: { n: 'Drops', mods: { hit: 5, dex: 1 }, food: 'pet_food' },
};

// ---------- Monsters ----------
const MON = {};
function mon(id, n, lv, hp, atk, def, mdef, exp, jexp, race, ele, size, o) {
  MON[id] = Object.assign({ id, n, lv, hp, atk, def, mdef, exp, jexp, race, ele, size, aggr: false, spd: 220, aspd: 1500, range: 1, sight: 7, hit: lv + 30, flee: lv + 20, drops: [], rt: 6000, look: id }, o);
}
// id, name, lv, hp, [atk], def, mdef, exp, jexp, race, ele, size
mon('poring', 'Poring', 1, 50, [7, 10], 0, 5, 2, 1, 'plant', 'water', 'medium', { drops: [['jellopy', 70], ['apple', 10], ['sticky_mucus', 4], ['unripe_apple', 1.5], ['empty_bottle', 2]], card: 'poring_card' });
mon('lunatic', 'Lunatic', 3, 60, [9, 14], 0, 0, 5, 3, 'brute', 'neutral', 'small', { drops: [['clover', 70], ['carrot', 10], ['feather', 3], ['carrot_juice', 1.5]], card: 'lunatic_card' });
mon('fabre', 'Fabre', 6, 72, [8, 15], 0, 5, 6, 4, 'insect', 'earth', 'small', { drops: [['fluff', 70], ['green_herb', 8], ['honey_item', 1.5], ['red_herb', 5]], card: 'fabre_card' });
mon('pupa', 'Pupa', 2, 427, [1, 3], 17, 20, 4, 3, 'insect', 'earth', 'medium', { spd: 400, aspd: 2200, drops: [['shell', 60], ['sticky_mucus', 20], ['honey', 2]], card: 'pupa_card' });
mon('drops', 'Drops', 3, 55, [10, 15], 0, 0, 7, 5, 'plant', 'fire', 'medium', { drops: [['jellopy', 50], ['orange_juice', 1.5], ['apple', 10]], card: 'drops_card' });
mon('chonchon', 'Chonchon', 4, 55, [10, 16], 0, 0, 8, 6, 'insect', 'wind', 'small', { aggr: true, spd: 180, drops: [['shell', 40], ['iron_ore', 3], ['yellow_herb', 5]], card: 'chonchon_card' });
mon('willow', 'Willow', 4, 95, [9, 16], 5, 10, 8, 6, 'plant', 'earth', 'small', { drops: [['stem', 60], ['resin', 15], ['green_herb', 8]], card: 'willow_card' });
mon('condor', 'Condor', 5, 92, [10, 18], 0, 0, 10, 8, 'brute', 'wind', 'medium', { aggr: true, spd: 170, drops: [['feather', 60], ['claw', 5]] });
mon('rodafrog', 'Roda Frog', 9, 119, [14, 24], 0, 5, 20, 14, 'fish', 'water', 'medium', { drops: [['jellopy', 40], ['red_potion', 5], ['clover', 8]] });
mon('thiefbug', 'Thief Bug', 12, 150, [20, 31], 8, 10, 40, 30, 'insect', 'shadow', 'small', { aggr: true, drops: [['iron_ore', 6], ['sticky_mucus', 30], ['blue_potion', 0.5], ['cobweb', 10]] });
mon('spore', 'Spore', 12, 510, [28, 40], 5, 10, 55, 40, 'plant', 'water', 'medium', { spd: 330, drops: [['spore', 50], ['red_herb', 10], ['jellopy', 20]], card: 'spore_card' });
mon('poisonspore', 'Poison Spore', 14, 560, [32, 44], 5, 10, 70, 52, 'plant', 'poison', 'medium', { spd: 330, aggr: true, status: ['poison', 20, 15000], drops: [['spore', 50], ['green_herb', 15], ['yellow_herb', 8]] });
mon('wolf', 'Wolf', 14, 330, [45, 62], 5, 5, 80, 60, 'brute', 'earth', 'medium', { aggr: true, spd: 190, aspd: 1200, drops: [['claw', 50], ['skin', 30], ['orange_potion', 3]], card: 'wolf_card' });
mon('poporing', 'Poporing', 14, 344, [30, 40], 0, 10, 85, 60, 'plant', 'poison', 'medium', { status: ['poison', 10, 12000], drops: [['sticky_mucus', 40], ['green_potion', 4], ['jellopy', 50]], card: 'poporing_card' });
mon('hydra', 'Hydra', 20, 1000, [35, 55], 0, 20, 140, 100, 'plant', 'water', 'small', { spd: 380, drops: [['sticky_mucus', 40], ['yellow_herb', 10]], card: 'hydra_card' });
mon('pecopeco', 'Peco Peco', 19, 900, [55, 75], 5, 5, 130, 95, 'brute', 'fire', 'large', { aggr: false, spd: 200, drops: [['feather', 60], ['skin', 25], ['orange_potion', 5], ['yellow_potion', 1]], card: 'peco_card' });
mon('andre', 'Andre', 24, 1100, [60, 85], 15, 10, 180, 130, 'insect', 'earth', 'small', { aggr: true, drops: [['shell', 40], ['iron_ore', 8], ['honey', 5]], card: 'andre_card' });
mon('skeleton', 'Skeleton', 10, 234, [30, 42], 10, 5, 45, 34, 'undead', 'undead', 'medium', { aggr: true, drops: [['bone', 50], ['skull', 3], ['red_potion', 6]], card: 'skeleton_card' });
mon('zombie', 'Zombie', 15, 534, [40, 60], 5, 5, 90, 65, 'undead', 'undead', 'medium', { aggr: true, spd: 340, drops: [['bandage', 40], ['skull', 4], ['zargon', 3], ['red_potion', 8]], card: 'zombie_card' });
mon('orcwarrior', 'Orc Warrior', 24, 1400, [95, 125], 12, 8, 240, 160, 'demihuman', 'earth', 'medium', { aggr: true, drops: [['tooth', 30], ['voucher', 15], ['iron_ore', 6], ['orange_potion', 10], ['phracon', 4]], card: 'orc_card' });
mon('orcskeleton', 'Orc Skeleton', 26, 1500, [100, 135], 20, 5, 270, 180, 'undead', 'undead', 'medium', { aggr: true, drops: [['bone', 50], ['skull', 5], ['elunium', 1], ['yellow_potion', 3]] });
mon('munak', 'Munak', 28, 1700, [85, 120], 15, 30, 330, 210, 'undead', 'undead', 'medium', { aggr: true, status: ['curse', 5, 8000], drops: [['bandage', 30], ['cursed_water', 3], ['emveretarcon', 3]] });
mon('bongun', 'Bongun', 29, 1800, [95, 135], 20, 25, 350, 220, 'undead', 'undead', 'medium', { aggr: true, status: ['stun', 8, 3000], drops: [['bone', 40], ['skull', 5], ['cursed_water', 4], ['white_potion', 1]] });
mon('mummy', 'Mummy', 32, 2200, [110, 150], 20, 10, 420, 270, 'undead', 'undead', 'medium', { aggr: true, spd: 330, drops: [['bandage', 50], ['cursed_water', 5], ['elunium', 1.5]] });
mon('whisper', 'Whisper', 34, 1500, [90, 130], 0, 60, 460, 300, 'demon', 'ghost', 'small', { aggr: true, spd: 160, flee: 90, drops: [['cobweb', 40], ['cursed_water', 5], ['rosary_part', 3]] });
mon('ghoul', 'Ghoul', 40, 3500, [150, 200], 25, 20, 700, 450, 'undead', 'undead', 'medium', { aggr: true, status: ['curse', 6, 8000], drops: [['bandage', 40], ['cursed_water', 8], ['oridecon', 1.5], ['blue_potion', 2]], card: 'ghoul_card' });
mon('eviddruid', 'Evil Druid', 41, 4200, [140, 190], 15, 55, 800, 500, 'undead', 'undead', 'large', { aggr: true, range: 5, status: ['curse', 8, 9000], drops: [['cursed_water', 12], ['rosary_part', 6], ['white_potion', 4]] });
mon('raydric', 'Raydric', 43, 5200, [180, 240], 50, 25, 950, 600, 'demon', 'shadow', 'large', { aggr: true, spd: 260, drops: [['steel', 8], ['evil_horn', 5], ['oridecon', 2]], card: 'raydric_card' });
mon('wraith', 'Wraith', 46, 5800, [200, 260], 30, 40, 1100, 700, 'undead', 'undead', 'large', { aggr: true, spd: 280, drops: [['cursed_water', 12], ['evil_horn', 4], ['gold_dust', 3], ['oridecon', 2]], card: 'wraith_card' });
mon('baphojr', 'Baphomet Jr.', 57, 9000, [260, 340], 40, 50, 3500, 2200, 'demon', 'shadow', 'small', { aggr: true, spd: 200, aspd: 1000, boss: true, rt: 60000, drops: [['evil_horn', 40], ['oridecon', 8], ['elunium', 6], ['white_potion', 20], ['blue_potion', 10]] });
// MVPs
mon('eddga', 'Tiger Lord Eddga', 45, 24000, [260, 340], 35, 25, 8000, 5000, 'brute', 'fire', 'large', { aggr: true, mvp: true, spd: 170, aspd: 1100, rt: 180000, sight: 10, look: 'eddgaL', sk: [{ t: 'summon', mon: 'wolf', n: 3, cd: 20000 }, { t: 'aoe', r: 3, m: 2.2, cd: 9000, tele: 900 }], card: 'eddga_card', drops: [['claw', 60], ['skin', 50], ['oridecon', 40], ['elunium', 25], ['yellow_potion', 30], ['gold_dust', 20]], mvpDrops: [['eddga_card', 12], ['mvp_proof', 100]] });
mon('orchero', 'Orc Hero', 52, 38000, [360, 460], 55, 30, 12000, 7500, 'demihuman', 'earth', 'large', { aggr: true, mvp: true, spd: 200, aspd: 1200, rt: 240000, sight: 10, look: 'orcheroL', sk: [{ t: 'aoe', r: 3.5, m: 2.5, cd: 8000, tele: 1100 }, { t: 'summon', mon: 'orcwarrior', n: 3, cd: 25000 }], drops: [['tooth', 60], ['voucher', 50], ['oridecon', 50], ['elunium', 30], ['white_potion', 40], ['gold_dust', 30]], mvpDrops: [['orchero_card', 12], ['mvp_proof', 100]] });
mon('baphomet', 'Baphomet', 81, 70000, [520, 680], 70, 55, 30000, 20000, 'demon', 'shadow', 'large', { aggr: true, mvp: true, spd: 190, aspd: 1000, rt: 300000, sight: 12, look: 'baphometL', sk: [{ t: 'aoe', r: 4, m: 2.6, cd: 7000, tele: 1200 }, { t: 'summon', mon: 'baphojr', n: 2, cd: 30000 }, { t: 'ranged', r: 7, m: 1.6, cd: 5000 }], drops: [['evil_horn', 80], ['oridecon', 60], ['elunium', 40], ['white_potion', 50], ['blue_potion', 30], ['gold_dust', 40]], mvpDrops: [['baphomet_card', 12], ['mvp_proof', 100]] });

// ---------- Maps ----------
// tile ids
const TL = { GRASS: 0, GRASS2: 1, FLOWER: 2, DIRT: 3, COBBLE: 4, WATER: 5, SAND: 6, CAVE: 7, CAVEWALL: 8, BRICK: 9, BWALL: 10, WOOD: 11, MOSS: 12 };
const MAPS = {
  prontera: { n: 'Prontera', w: 46, h: 38, type: 'town', safe: true, seed: 11 },
  prt_fild: { n: 'Prontera Field', w: 60, h: 46, type: 'field', seed: 21, lvl: '1-10', spawns: [['poring', 16], ['lunatic', 12], ['fabre', 12], ['pupa', 6], ['drops', 10], ['chonchon', 8], ['willow', 8]] },
  pay_fild: { n: 'Payon Forest', w: 64, h: 50, type: 'forest', seed: 31, lvl: '10-25', rain: true, spawns: [['willow', 8], ['condor', 8], ['rodafrog', 10], ['thiefbug', 10], ['spore', 8], ['poisonspore', 8], ['wolf', 10], ['poporing', 8], ['hydra', 5], ['pecopeco', 6], ['andre', 5], ['eddga', 1]] },
  orc_dun: { n: 'Orc Dungeon', w: 64, h: 50, type: 'cave', seed: 41, lvl: '24-45', dark: .55, spawns: [['skeleton', 10], ['zombie', 10], ['orcwarrior', 16], ['orcskeleton', 10], ['munak', 8], ['bongun', 8], ['mummy', 8], ['orchero', 1]] },
  gl_church: { n: 'Glast Heim Abbey', w: 64, h: 52, type: 'ruins', seed: 51, lvl: '40-80', dark: .62, spawns: [['whisper', 10], ['ghoul', 12], ['eviddruid', 8], ['raydric', 10], ['wraith', 10], ['baphojr', 3], ['baphomet', 1]] },
};
const PORTALS = { // [map]: list of {to, side}
  prontera: [{ to: 'prt_fild', side: 's', tx: 'n' }],
  prt_fild: [{ to: 'prontera', side: 'n' }, { to: 'pay_fild', side: 'e' }],
  pay_fild: [{ to: 'prt_fild', side: 'w' }, { to: 'orc_dun', side: 'e' }],
  orc_dun: [{ to: 'pay_fild', side: 'w' }, { to: 'gl_church', side: 'e' }],
  gl_church: [{ to: 'orc_dun', side: 'w' }],
};
const TELEPORT_COST = { prontera: 0, prt_fild: 600, pay_fild: 1200, orc_dun: 1800, gl_church: 3000 };

// ---------- Quests ----------
const QUESTS = [
  { id: 'q1', n: 'Poring Pest', mon: 'poring', cnt: 10, minLv: 1, zeny: 300, exp: 60, item: ['red_potion', 5] },
  { id: 'q2', n: 'Fluffy Business', mon: 'fabre', cnt: 15, minLv: 3, zeny: 600, exp: 120, item: ['fly_wing', 5] },
  { id: 'q3', n: 'Lunatic Hunt', mon: 'lunatic', cnt: 15, minLv: 4, zeny: 700, exp: 150, item: ['orange_potion', 5] },
  { id: 'q4', n: 'Frog Crossing', mon: 'rodafrog', cnt: 20, minLv: 9, zeny: 1800, exp: 700, item: ['yellow_potion', 5] },
  { id: 'q5', n: 'Wolf Pack', mon: 'wolf', cnt: 20, minLv: 14, zeny: 3500, exp: 1800, item: ['phracon', 10] },
  { id: 'q6', n: 'Rest the Dead', mon: 'zombie', cnt: 25, minLv: 15, zeny: 5000, exp: 2500, item: ['white_potion', 5] },
  { id: 'q7', n: 'Orc Menace', mon: 'orcwarrior', cnt: 30, minLv: 24, zeny: 12000, exp: 9000, item: ['elunium', 8] },
  { id: 'q8', n: 'Mummy Wrap', mon: 'mummy', cnt: 30, minLv: 32, zeny: 20000, exp: 16000, item: ['oridecon', 8] },
  { id: 'q9', n: 'Ghoul Ghosting', mon: 'ghoul', cnt: 30, minLv: 40, zeny: 40000, exp: 35000, item: ['blue_potion', 20] },
  { id: 'q10', n: 'Slay the Tiger Lord', mon: 'eddga', cnt: 1, minLv: 40, zeny: 50000, exp: 60000, item: ['gold_dust', 10] },
  { id: 'q11', n: 'Slay the Orc Hero', mon: 'orchero', cnt: 1, minLv: 48, zeny: 80000, exp: 120000, item: ['oridecon', 20] },
  { id: 'q12', n: 'Slay Baphomet', mon: 'baphomet', cnt: 1, minLv: 70, zeny: 300000, exp: 600000, item: ['elunium', 30] },
];

// Shop stocks
const SHOPS = {
  tool: ['red_potion', 'orange_potion', 'yellow_potion', 'white_potion', 'blue_potion', 'green_potion', 'fly_wing', 'butterfly_wing', 'arrow', 'empty_bottle', 'unripe_apple', 'carrot_juice', 'honey_item', 'orange_juice', 'pet_food', 'red_herb', 'green_herb'],
  weapon: Object.keys(ITEMS).filter(k => ITEMS[k].slot === 'weapon' && ITEMS[k].wlv <= 3),
  armor: ['cotton_shirt', 'adv_suit', 'silk_robe', 'chain_mail', 'saint_robe', 'plate_armor', 'guard', 'buckler', 'shield', 'hat', 'ribbon', 'cap', 'biretta', 'helm', 'muffler', 'hood', 'cloak', 'sandals', 'boots', 'greaves', 'clip', 'glove', 'rosary', 'ring'],
  ore: ['phracon', 'emveretarcon', 'oridecon', 'elunium'],
};
// Pharmacy recipes
const RECIPES = [
  { out: 'red_potion', n: 1, req: 1, mats: [['red_herb', 1], ['empty_bottle', 1]] },
  { out: 'orange_potion', n: 1, req: 3, mats: [['yellow_herb', 1], ['empty_bottle', 1]] },
  { out: 'yellow_potion', n: 1, req: 5, mats: [['yellow_herb', 2], ['sticky_mucus', 1], ['empty_bottle', 1]] },
  { out: 'white_potion', n: 1, req: 7, mats: [['yellow_herb', 3], ['honey', 1], ['empty_bottle', 1]] },
  { out: 'blue_potion', n: 1, req: 9, mats: [['spore', 3], ['honey', 1], ['empty_bottle', 1]] },
  { out: 'green_potion', n: 1, req: 4, mats: [['green_herb', 2], ['empty_bottle', 1]] },
];

function itemName(it) {
  const d = ITEMS[it.id];
  let s = d.n;
  if (it.ref) s = `+${it.ref} ` + s;
  if (it.cards && it.cards.length) s += ' [' + it.cards.length + ']';
  return s;
}
