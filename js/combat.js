'use strict';
// ===================== PLAYER, STATS, COMBAT, SKILLS, AI =====================
let P = null;
const TWOHAND = ['sword2', 'bow', 'instrument', 'katar'];
const STATN = { str: 'STR', agi: 'AGI', vit: 'VIT', int: 'INT', dex: 'DEX', luk: 'LUK' };
const baseNeed = lv => Math.floor(20 * Math.pow(lv, 2.2));
const jobNeed = lv => Math.floor(6 * lv * lv + 10);
const statCost = v => Math.floor((v - 1) / 10) + 2;
const later = (ms, fn) => G.later.push({ t: G.time + ms, fn });
const spCost = (s, lv) => typeof s.sp === 'function' ? s.sp(lv) : s.sp;
const sv = (v, lv) => typeof v === 'function' ? v(lv) : v;
function log(s, cls = 'sys') { if (typeof uiLog === 'function') uiLog(s, cls); }

function newPlayer(name, hair, skin) {
  const p = { name, hair, skin, job: 'novice', baseLv: 1, jobLv: 1, exp: 0, jexp: 0, stats: { str: 1, agi: 1, vit: 1, int: 1, dex: 1, luk: 1 }, statPts: 48, skillPts: 0, skills: {}, hotbar: Array(9).fill(null), inv: [], eq: {}, storage: [], zeny: 500, hp: 1, sp: 1, x: 0, y: 0, dir: 0, buffs: {}, st: {}, cds: {}, quests: {}, save: { map: 'prontera', x: 23, y: 32 }, pet: null, spheres: 0, playTime: 0, kills: 0, path: [], target: null, casting: null, queued: null, nextAtk: 0, autoLoot: true, sitting: false, d: {}, nextTick: 0, stolen: 0 };
  return p;
}
function giveStarter() {
  addItem('dagger0', 1); addItem('cotton_shirt', 1); addItem('red_potion', 10); addItem('apple', 5); addItem('fly_wing', 3);
  equipItem(P.inv.findIndex(i => i.id === 'dagger0')); equipItem(P.inv.findIndex(i => i.id === 'cotton_shirt'));
}

// ---------- inventory ----------
const stackable = d => d.type !== 'equip';
function addItem(id, qty = 1, extra) {
  const d = ITEMS[id]; if (!d) return false;
  if (stackable(d)) { const s = P.inv.find(i => i.id === id); if (s) s.qty += qty; else P.inv.push({ id, qty }); }
  else for (let i = 0; i < qty; i++) P.inv.push(Object.assign({ id, ref: 0, cards: [] }, extra || {}));
  recalcWeightOnly(); if (typeof uiDirty === 'function') uiDirty(); return true;
}
function countItem(id) { const s = P.inv.find(i => i.id === id); return s ? s.qty || 1 : 0; }
function removeItem(id, qty = 1) { const i = P.inv.findIndex(x => x.id === id); if (i < 0) return false; const it = P.inv[i]; if (it.qty != null) { if (it.qty < qty) return false; it.qty -= qty; if (it.qty <= 0) P.inv.splice(i, 1); } else P.inv.splice(i, 1); recalcWeightOnly(); uiDirty(); return true; }
function itemWeight(it) { return ITEMS[it.id].w * (it.qty || 1); }
function weightNow() { let w = 0; for (const i of P.inv) w += itemWeight(i); for (const k in P.eq) if (P.eq[k]) w += ITEMS[P.eq[k].id].w; return w; }
function recalcWeightOnly() { P.weight = weightNow(); }
function weightPct() { return P.weight / P.d.weightMax * 100; }

function canEquip(it) {
  const d = ITEMS[it.id];
  if (P.baseLv < (d.req || 0)) return 'Requires base level ' + d.req;
  if (d.slot === 'weapon' && !JOBS[P.job].wp.includes(d.wt)) return JOBS[P.job].n + ' cannot use ' + WP[d.wt].n;
  if (d.slot === 'shield') { const w = P.eq.weapon; if (w && TWOHAND.includes(ITEMS[w.id].wt)) return 'Cannot use a shield with a two-handed weapon'; if (!['swordman', 'knight', 'crusader', 'acolyte', 'priest', 'monk', 'merchant', 'blacksmith', 'alchemist', 'thief', 'assassin', 'rogue', 'novice'].includes(P.job)) return 'Your job cannot use shields'; }
  return null;
}
function equipItem(idx) {
  const it = P.inv[idx]; if (!it) return; const d = ITEMS[it.id]; if (d.type !== 'equip') return;
  const err = canEquip(it); if (err) { log(err, 'warn'); return; }
  let slot = d.slot; if (slot === 'acc') slot = !P.eq.acc ? 'acc' : (!P.eq.acc2 ? 'acc2' : 'acc');
  P.inv.splice(idx, 1);
  if (P.eq[slot]) P.inv.push(P.eq[slot]);
  P.eq[slot] = it;
  if (d.slot === 'weapon' && TWOHAND.includes(d.wt) && P.eq.shield) { P.inv.push(P.eq.shield); P.eq.shield = null; }
  recalc(); uiDirty(); log('Equipped ' + itemName(it), 'sys');
}
function unequip(slot) { const it = P.eq[slot]; if (!it) return; P.eq[slot] = null; P.inv.push(it); recalc(); uiDirty(); }
function maxHeal() { P.hp = P.d.maxHp; P.sp = P.d.maxSp; }

// ---------- stats ----------
function collectMods() {
  const acc = {};
  const add = m => { if (!m) return; for (const k in m) { const v = m[k]; if (typeof v === 'object') { acc[k] = acc[k] || {}; for (const kk in v) acc[k][kk] = (acc[k][kk] || 0) + v[kk]; } else acc[k] = (acc[k] || 0) + v; } };
  for (const s in P.eq) { const it = P.eq[s]; if (!it) continue; const d = ITEMS[it.id]; add(d.mods); for (const c of it.cards || []) add(ITEMS[c].mods); }
  for (const id in P.skills) { const s = SK[id], lv = P.skills[id]; if (s && s.t === 'passive' && lv > 0) add(s.mods(lv)); }
  for (const id in P.buffs) add(P.buffs[id].mods);
  if (P.pet && P.pet.intim >= 300) add(PETS[P.pet.type].mods);
  return acc;
}
function recalc() {
  const p = P, J = JOBS[p.job], m = collectMods(), lv = p.baseLv, d = {};
  const cursed = (p.st.curse || 0) > G.time;
  const S = k => p.stats[k] + (m[k] || 0);
  d.str = S('str'); d.agi = S('agi'); d.vit = S('vit'); d.int = S('int'); d.dex = S('dex'); d.luk = cursed ? 0 : S('luk');
  d.mods = m;
  d.maxHp = Math.floor(((35 + lv * J.hp * 3 + lv * lv * J.hp * .05) * (1 + d.vit / 100) + (m.maxHp || 0)) * (1 + (m.maxHpPct || 0) / 100));
  d.maxSp = Math.floor(((10 + lv * J.sp * 1.4) * (1 + d.int / 100) + (m.maxSp || 0)) * (1 + (m.maxSpPct || 0) / 100));
  const w = p.eq.weapon, wd = w ? ITEMS[w.id] : null, wt = wd ? wd.wt : 'fist';
  d.wt = wt; d.wlv = wd ? wd.wlv : 0;
  const bow = wt === 'bow';
  const statAtk = bow ? d.dex + Math.pow(Math.floor(d.dex / 10), 2) + Math.floor(d.str / 5) + Math.floor(d.luk / 3) : d.str + Math.pow(Math.floor(d.str / 10), 2) + Math.floor(d.dex / 5) + Math.floor(d.luk / 3);
  let wAtk = wd ? wd.atk : 0;
  if (w && w.ref) wAtk += w.ref * [0, 2, 3, 5, 7][wd.wlv] + (w.ref > 7 ? (w.ref - 7) * 3 : 0);
  d.wAtk = wAtk; d.statAtk = statAtk;
  d.atkFlat = statAtk + ((m.mast || {})[wt] || 0) + (m.atk || 0) + (p.spheres * 3);
  d.atkPct = m.atkPct || 0;
  d.matkMin = Math.floor((d.int + Math.pow(Math.floor(d.int / 7), 2)) * (1 + (m.matkPct || 0) / 100)) + (wd && wd.matk || 0) + (m.matk || 0);
  d.matkMax = Math.floor((d.int + Math.pow(Math.floor(d.int / 5), 2)) * (1 + (m.matkPct || 0) / 100)) + (wd && wd.matk || 0) + (m.matk || 0);
  d.hit = lv + d.dex + (m.hit || 0) - ((p.st.blind || 0) > G.time ? 25 : 0);
  d.flee = lv + d.agi + (m.flee || 0) - ((p.st.blind || 0) > G.time ? 25 : 0);
  d.crit = 1 + Math.floor(d.luk * .3) + (m.crit || 0);
  d.pd = 1 + Math.floor(d.luk / 10) + (m.pd || 0);
  let hd = (m.def || 0); for (const s in p.eq) { const it = p.eq[s]; if (!it) continue; const id = ITEMS[it.id]; hd += (id.def || 0); if (it.ref && id.slot !== 'weapon') hd += it.ref * 4; }
  d.def = Math.floor(hd * (1 + (m.defPct || 0) / 100)); d.softDef = Math.floor(d.vit / 2) + Math.floor(d.agi / 5);
  d.mdef = Math.min(90, (m.mdef || 0)); d.softMdef = d.int + Math.floor(d.vit / 5) + Math.floor(d.dex / 5);
  const base = WP[wt].delay; let delay = base / (1 + (d.agi + d.dex / 4) / 150) * (1 - (m.haste || 0) / 100);
  d.delay = Math.max(240, Math.round(delay));
  let spd = (m.spdPct || 0) + (cursed ? -25 : 0) + ((p.st.slow || 0) > G.time ? -30 : 0); d.stepMs = clamp(Math.round(150 / (1 + spd / 100)), 70, 400);
  if (G.gmSpeed) d.stepMs = Math.max(60, Math.round(d.stepMs / 2));
  d.weightMax = 2000 + d.str * 30 + (m.weight || 0);
  d.range = WP[wt].range + (bow ? (m.bowRange || 0) : 0);
  d.disc = m.disc || 0; d.over = m.over || 0;
  d.hpRegen = m.hpRegen || 0; d.spRegen = m.spRegen || 0;
  d.raceDmg = m.raceDmg || {}; d.raceAtk = m.raceAtk || {}; d.vsRaceRed = m.vsRaceRed || {};
  d.dmgRed = m.dmgRed || 0; d.block = m.block || 0; d.castRed = m.castRed || 0; d.noFlinch = !!m.noFlinch;
  d.dbl = m.dbl || 0; d.triple = m.triple || 0; d.autoSpell = m.autoSpell || 0; d.falcon = m.falcon || 0; d.poisonAtk = m.poisonAtk || 0; d.freeCast = m.freeCast || 0; d.barrierPct = m.barrierPct || 0;
  d.poisonRes = m.poisonRes || 0;
  p.d = d; p.weight = weightNow();
  p.hp = Math.min(p.hp, d.maxHp); p.sp = Math.min(p.sp, d.maxSp);
}
function addStat(k) {
  const v = P.stats[k], c = statCost(v); if (P.statPts < c || v >= 99) return;
  P.statPts -= c; P.stats[k]++; recalc(); uiDirty();
}
function learnSkill(id) {
  const s = SK[id]; if (!s || P.skillPts < 1) return; const cur = P.skills[id] || 0; if (cur >= s.max) return;
  if (!jobChain(P.job).includes(s.job)) return;
  // first-job skills need the novice basic skill at 5? (RO: Basic Skill lv9) -> keep light: no prerequisite
  P.skillPts--; P.skills[id] = cur + 1;
  if (cur === 0 && s.t !== 'passive') { const slot = P.hotbar.findIndex(h => !h); if (slot >= 0) P.hotbar[slot] = { k: 'skill', id }; }
  recalc(); uiDirty(); log(`${s.n} Lv${cur + 1}`, 'sys');
}
function gainExp(b, j) {
  P.exp += b; let lvled = false;
  while (P.baseLv < 99 && P.exp >= baseNeed(P.baseLv)) { P.exp -= baseNeed(P.baseLv); P.baseLv++; P.statPts += Math.floor(P.baseLv / 5) + 3; lvled = true; }
  if (P.baseLv >= 99) P.exp = 0;
  const jmax = JOBS[P.job].max; let jl = false;
  P.jexp += j; while (P.jobLv < jmax && P.jexp >= jobNeed(P.jobLv)) { P.jexp -= jobNeed(P.jobLv); P.jobLv++; P.skillPts++; jl = true; }
  if (P.jobLv >= jmax) P.jexp = 0;
  if (lvled) { recalc(); maxHeal(); levelFx('BASE LEVEL UP!', '#ffe070'); log(`Base level ${P.baseLv}! Stat points: ${P.statPts}`, 'lvl'); sfx('lvl'); }
  if (jl) { recalc(); levelFx('JOB LEVEL UP!', '#70e0ff'); log(`Job level ${P.jobLv}! Skill points: ${P.skillPts}`, 'lvl'); sfx('lvl'); }
}
function levelFx(txt, col) { const [px, py] = actorPx(P); floatText(px + 8, py - 12, txt, col, { dur: 1800, size: 10, rise: 30 }); addFx({ k: 'ring', x: px + 8, y: py + 8, r: 3, col, dur: 900, fill: true }); addFx({ k: 'burst', x: px + 8, y: py + 8, n: 18, col, r: 26, dur: 900, seed: Array.from({ length: 18 }, rf) }); }

// ---------- buffs & statuses ----------
function addBuff(id, n, dur, mods, lv) { P.buffs[id] = { id, n, until: G.time + dur, mods: mods || {}, lv }; recalc(); uiDirty(); }
function removeBuff(id) { if (P.buffs[id]) { delete P.buffs[id]; recalc(); uiDirty(); } }
function tryStatusP(k, ch, dur) {
  if (P.dead) return; const d = P.d; if (k === 'poison' && d.poisonRes) return;
  const res = { poison: d.vit, stun: d.vit, bleed: d.vit, curse: d.luk, blind: d.int, silence: d.int, freeze: d.int, slow: d.agi }[k] || 0;
  if (rf() * 100 < ch * (1 - Math.min(.8, res / 130))) { P.st[k] = G.time + dur; if (k === 'curse' || k === 'blind' || k === 'slow') recalc(); log(`You are ${k === 'poison' ? 'poisoned' : k === 'stun' ? 'stunned' : k === 'freeze' ? 'frozen' : k === 'curse' ? 'cursed' : k === 'blind' ? 'blinded' : k === 'silence' ? 'silenced' : k === 'bleed' ? 'bleeding' : 'slowed'}!`, 'warn'); P.path = []; uiDirty(); }
}
function tryStatusM(m, k, ch, dur) { if (m.def.boss || m.def.mvp) { ch *= .3; } if (k === 'freeze' && m.def.ele === 'undead') ch *= .5; if (rf() * 100 < ch) { m.st[k] = G.time + dur; floatText(...mpx(m), k.toUpperCase(), '#ffd060', { size: 7 }); return true; } return false; }
const mpx = m => { const [x, y] = actorPx(m); return [x + 8, y - 6]; };
const pcenter = () => { const [x, y] = actorPx(P); return [x + 8, y + 8]; };
const mcenter = m => { const [x, y] = actorPx(m); return [x + 8, y + 8]; };
function pStat(k) { return (P.st[k] || 0) > G.time; }
function cleanse(list) { for (const k of list) delete P.st[k]; recalc(); uiDirty(); }

// ---------- damage ----------
function sizeMod(m) { return WP[P.d.wt].sz[SIZE[m.def.size]] / 100; }
function monDef(m) { let d = m.def.def; if (monHasStatus(m, 'provoke')) d *= (1 - (m.provLv || 1) / 100); if (monHasStatus(m, 'poison')) d *= .75; return Math.max(0, d); }
function pPhys(m, o = {}) {
  const d = P.d, md = m.def;
  const flee = md.flee + (monHasStatus(m, 'blind') ? 0 : 0);
  const crit = o.noCrit ? false : rf() * 100 < d.crit * (o.critMul || 1) - 0;
  if (!o.forceHit && !crit) { const ch = clamp(80 + d.hit - flee, 5, 100); if (rf() * 100 > ch) return { miss: true }; }
  const wd = P.eq.weapon && ITEMS[P.eq.weapon.id]; let wa = d.wAtk;
  if (wa > 0) { const v = .05 * d.wlv; wa = (crit || P.buffs.maximize) ? wa * (1 + v) : wa * (1 - v + 2 * v * rf()); }
  wa *= sizeMod(m);
  let atk = d.atkFlat + wa + (d.raceAtk[md.race] || 0);
  atk *= (1 + d.atkPct / 100) * (1 + (d.raceDmg[md.race] || 0) / 100);
  atk *= eleMod(o.ele || 'neutral', md.ele);
  atk *= (o.mult || 100) / 100;
  if (crit) atk *= 1.4;
  let dmg = atk;
  if (!crit && !o.ignoreDef) { const hd = monDef(m); dmg = dmg * (4000 + hd) / (4000 + hd * 10) - hd * .4; }
  if (m.lex) { dmg *= 2; m.lex = false; floatText(...mpx(m), 'Lex!', '#fff', { size: 7 }); }
  return { dmg: Math.max(1, Math.floor(dmg)), crit };
}
function pMagic(m, o = {}) {
  const d = P.d, md = m.def; let mat = rnd(d.matkMin, Math.max(d.matkMin, d.matkMax));
  mat *= (o.mult || 100) / 100 * eleMod(o.ele || 'neutral', md.ele);
  const mdf = md.mdef; mat = mat * (1000 + mdf) / (1000 + mdf * 10) - mdf * .5;
  if (m.lex) { mat *= 2; m.lex = false; floatText(...mpx(m), 'Lex!', '#fff', { size: 7 }); }
  return { dmg: Math.max(1, Math.floor(mat)) };
}
function hurtMon(m, dmg, o = {}) {
  if (m.dead || !dmg) return;
  m.hp -= dmg; m.hitT = G.time + 140; m.flashT = G.time + 90;
  const [x, y] = mpx(m);
  floatText(x, y, dmg, o.crit ? '#ffe040' : (o.magic ? '#a0c8ff' : '#fff'), { size: o.crit ? 10 : 8 });
  if (!m.target && !m.def.boss) { m.target = P; m.mode = 'chase'; m.lostT = 0; } else if (m.mode !== 'chase') { m.mode = 'chase'; m.target = P; }
  if (m.casting && dmg > 0 && !m.def.mvp) { m.casting = null; }
  if (m.hp <= 0) killMon(m);
}
function killMon(m) {
  if (m.dead) return; m.dead = true; m.deadAt = G.time; m.hp = 0; m.mode = 'idle'; m.target = null; actorRemove(m);
  m.respawnT = m.def.rt; P.kills++;
  if (P.target === m) P.target = null;
  const d = m.def; let be = d.exp * RATE.exp, je = d.jexp * RATE.job;
  const diff = P.baseLv - d.lv; if (diff > 8) { const k = Math.max(.2, 1 - (diff - 8) * .05); be *= k; je *= k; }
  gainExp(Math.floor(be), Math.floor(je));
  const [x, y] = mpx(m); floatText(x, y - 8, `+${Math.floor(be)} EXP`, '#ffe070', { size: 7, dur: 1100 });
  addFx({ k: 'burst', x, y: y + 6, n: 10, col: '#ddd', r: 12, dur: 500, seed: Array.from({ length: 10 }, rf) });
  const q = P.quests; for (const id in q) { const qd = QUESTS.find(z => z.id === id); if (qd && qd.mon === d.id && q[id].cnt < qd.cnt) q[id].cnt++; }
  // loot
  for (const [id, rate] of d.drops) if (rf() * 100 < Math.min(100, rate * RATE.drop)) spawnDrop(id, m.x, m.y);
  if (d.card && rf() < RATE.card) { spawnDrop(d.card, m.x, m.y); log(`★ ${m.def.n} dropped a card!`, 'lvl'); }
  if (d.mvp) { log(`★★ MVP! You defeated ${d.n}! ★★`, 'lvl'); G.flash = .5; sfx('lvl'); for (const [id, r] of d.mvpDrops || []) if (rf() * 100 < r) { addItem(id, 1); log('MVP reward: ' + ITEMS[id].n, 'lvl'); } P.zeny += 5000 * Math.floor(d.lv / 10); gainExp(d.exp * RATE.exp, d.jexp * RATE.job); }
  uiDirty(); sfx('kill');
  // pet loot love
}
function spawnDrop(id, x, y) {
  const c = freeCellNear(x, y, 2, false) || [x, y]; const d = ITEMS[id];
  const it = stackable(d) ? { id, qty: 1 } : { id, ref: 0, cards: [] };
  G.drops.push({ x: c[0], y: c[1], it, t: G.time + 90000 });
}
function pickupDrop(dr) {
  const idx = G.drops.indexOf(dr); if (idx < 0) return;
  const d = ITEMS[dr.it.id]; if (weightPct() >= 100) { log('You are carrying too much.', 'warn'); return; }
  G.drops.splice(idx, 1);
  if (stackable(d)) addItem(dr.it.id, dr.it.qty || 1); else P.inv.push(dr.it);
  recalcWeightOnly(); log('Picked up: ' + itemName(dr.it), 'loot'); uiDirty(); sfx('pick');
}

// ---------- player gets hurt ----------
function monHitRoll(m, mult = 1, o = {}) {
  const d = P.d, md = m.def;
  const hit = md.hit * (monHasStatus(m, 'blind') ? .6 : 1);
  if (!o.sure) { if (rf() * 100 < d.pd) return { dodge: true }; const ch = clamp(80 + hit - d.flee, 5, 95); if (rf() * 100 > ch) return { miss: true }; }
  let atk = rnd(md.atk[0], md.atk[1]) * mult;
  if (monHasStatus(m, 'provoke')) atk *= 1 + (m.provLv || 1) / 100; if (monHasStatus(m, 'strip')) atk *= .75; if (monHasStatus(m, 'curse')) atk *= .8;
  if (d.block && !o.sure && rf() * 100 < d.block) return { blocked: true };
  const hd = d.def; let dmg = atk * (4000 + hd) / (4000 + hd * 10) - rnd(Math.floor(d.softDef * .7), Math.max(1, Math.ceil(d.softDef * 1.3)));
  dmg *= (1 - (d.vsRaceRed[md.race] || 0) / 100) * (1 - d.dmgRed / 100);
  return { dmg: Math.max(1, Math.floor(dmg)) };
}
function playerHurt(dmg, src) {
  if (P.dead || dmg <= 0 || G.gmGod) return;
  if (P.buffs.kyrie) { const b = P.buffs.kyrie; if (b.abs == null) b.abs = Math.floor(P.d.maxHp * (b.mods.barrierPct || 10) / 100); const a = Math.min(b.abs, dmg); b.abs -= a; dmg -= a; floatText(...pcenter(), 'Absorb', '#ffe', { size: 7 }); if (b.abs <= 0) removeBuff('kyrie'); if (dmg <= 0) return; }
  P.hp -= dmg; P.flashT = G.time + 100; P.sitting = false;
  const [x, y] = pcenter(); floatText(x, y - 6, dmg, '#ff6a6a', { size: 9 });
  if (P.casting && !P.d.noFlinch && !P.d.freeCast) { P.casting = null; log('Cast interrupted!', 'warn'); }
  if (P.hp <= 0) { P.hp = 0; playerDie(); }
  if (typeof sfx === 'function') sfx('hurt');
}
function playerDie() {
  P.dead = true; P.target = null; P.path = []; P.casting = null; P.buffs = {}; P.st = {};
  if (P.job !== 'novice') { P.exp = Math.max(0, P.exp - Math.floor(baseNeed(P.baseLv) * .01)); }
  for (const m of G.mons) if (m.target === P) { m.target = null; m.mode = 'return'; }
  recalc(); showDeath();
}
function respawnPlayer() {
  P.dead = false; recalc(); P.hp = Math.ceil(P.d.maxHp * .5); P.sp = Math.ceil(P.d.maxSp * .3);
  warpTo(P.save.map, P.save.x, P.save.y); hideDeath();
}

// ---------- monster AI ----------
function monAttack(m, mult = 1) {
  const d = m.def; if (P.dead) return;
  const [mx, my] = mcenter(m), [px, py] = pcenter();
  if (d.range > 1) { addFx({ k: 'proj', x: mx, y: my, x2: px, y2: py, col: '#c8f', size: 3, dur: 300 }); later(300, () => monApply(m, mult)); }
  else { addFx({ k: 'slash', x: px, y: py, a: Math.atan2(py - my, px - mx), col: '#f88', dur: 180 }); monApply(m, mult); }
}
function monApply(m, mult) {
  if (P.dead || m.dead) return; const r = monHitRoll(m, mult);
  const [px, py] = pcenter();
  if (r.dodge) { floatText(px, py - 6, 'Dodge', '#9f9', { size: 7 }); return; }
  if (r.miss) { floatText(px, py - 6, 'Miss', '#bbb', { size: 7 }); return; }
  if (r.blocked) { floatText(px, py - 6, 'Guard!', '#9cf', { size: 7 }); return; }
  playerHurt(r.dmg, m);
  if (m.def.status && !P.dead) tryStatusP(...m.def.status);
}
function stepToward(m, tx, ty, range, hard) {
  if (m.moving) return; if (monHasStatus(m, 'snare')) return;
  const path = findPath(G.map, m.x, m.y, tx, ty, { range, maxN: 500, avoid: true, partial: true });
  if (path && path.length) { const [nx, ny] = path[0]; if (canStep(m, nx, ny)) { actorStep(m, nx, ny, monStepMs(m)); return true; } }
  // greedy fallback
  let best = null, bd = 1e9; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = m.x + dx, ny = m.y + dy; if (!canStep(m, nx, ny)) continue; const dd = dist(nx, ny, tx, ty) + rf() * .3; if (dd < bd) { bd = dd; best = [nx, ny]; } }
  if (best && bd < dist(m.x, m.y, tx, ty) + .5) { actorStep(m, best[0], best[1], monStepMs(m)); return true; }
  return false;
}
function respawnMon(m) {
  const mp = G.map; let c = [m.sx, m.sy];
  if (G.occ.has(c[1] * mp.w + c[0])) c = freeCellNear(m.sx, m.sy, 4) || c;
  m.dead = false; m.hp = m.maxHp; m.mode = 'idle'; m.st = {}; m.target = null; m.lex = false; m.stolen = false; m.casting = null; actorPlace(m, c[0], c[1]); m.sx = c[0]; m.sy = c[1];
}
function updateMon(m, dt) {
  const d = m.def;
  if (m.dead) { if (m.summoned) { if (G.time - m.deadAt > 900) m.remove = true; } else { m.respawnT -= dt; if (m.respawnT <= 0) respawnMon(m); } return; }
  // dots
  if (monHasStatus(m, 'poison') || monHasStatus(m, 'bleed')) { m.dotT = (m.dotT || 0) + dt; if (m.dotT > 1000) { m.dotT = 0; hurtMon(m, Math.max(2, Math.floor(m.maxHp * .012)), {}); if (m.dead) return; } }
  if (monHasStatus(m, 'stun') || monHasStatus(m, 'freeze')) { actorUpdateMove(m, dt); return; }
  if (m.casting) { if (G.time >= m.casting.t0 + m.casting.dur) { const c = m.casting; m.casting = null; c.fn(); } return; }
  actorUpdateMove(m, dt); if (m.moving) return;
  const dd = dist(m.x, m.y, P.x, P.y); const hidden = P.buffs.hiding || P.buffs.cloak; const vis = !P.dead && !hidden && !G.map.safe && !G.gmGhost;
  if (m.mode === 'idle') {
    if (d.aggr && vis && dd <= d.sight) { m.target = P; m.mode = 'chase'; m.lostT = 0; }
    else { m.wanderT -= dt; if (m.wanderT <= 0) { m.wanderT = 2500 + rf() * 4500; const dx = rnd(-1, 1), dy = rnd(-1, 1); const nx = m.x + dx, ny = m.y + dy; if ((dx || dy) && canStep(m, nx, ny) && dist(nx, ny, m.sx, m.sy) <= 6) actorStep(m, nx, ny, monStepMs(m) * 1.4); } }
  } else if (m.mode === 'chase') {
    if (!vis || dd > d.sight + 10) { m.lostT += dt; if (m.lostT > 4500) { m.mode = 'return'; m.target = null; } } else m.lostT = 0;
    if (dist(m.x, m.y, m.sx, m.sy) > 24) { m.mode = 'return'; m.target = null; return; }
    if (vis) {
      if (d.sk && dd <= d.sight) for (let i = 0; i < d.sk.length; i++) { m.skT[i] -= dt; if (m.skT[i] <= 0 && bossSkill(m, d.sk[i])) { m.skT[i] = d.sk[i].cd; return; } }
      const rng = d.range;
      if (dd <= rng && (rng === 1 || hasLine(m))) { m.dir = Math.abs(P.x - m.x) >= Math.abs(P.y - m.y) ? (P.x < m.x ? 1 : 2) : (P.y < m.y ? 3 : 0); if (G.time >= m.nextAtk) { m.nextAtk = G.time + d.aspd * (monHasStatus(m, 'slow') ? 1.4 : 1); monAttack(m); } }
      else stepToward(m, P.x, P.y, rng === 1 ? 1 : rng - 1);
    }
  } else if (m.mode === 'return') {
    m.hp = Math.min(m.maxHp, m.hp + m.maxHp * dt / 9000);
    if (m.x === m.sx && m.y === m.sy) { m.mode = 'idle'; return; }
    m.retT = (m.retT || 0) + dt; if (!stepToward(m, m.sx, m.sy, 0) && m.retT > 3000) { m.retT = 0; const c = freeCellNear(m.sx, m.sy, 2); if (c) { actorRemove(m); actorPlace(m, c[0], c[1]); } }
    if (d.aggr && vis && dd <= 3) { m.mode = 'chase'; m.target = P; }
  }
}
function hasLine(m) { return true; }
function bossSkill(m, s) {
  const [mx, my] = mcenter(m);
  if (s.t === 'summon') { const n = G.mons.filter(z => z.summoned && !z.dead).length; if (n >= 6) return false; floatText(mx, my - 18, 'Summon!', '#f8f', { size: 9 }); for (let i = 0; i < s.n; i++) { const c = freeCellNear(m.x, m.y, 3); if (c) { const z = spawnMon(s.mon, c[0], c[1], { summoned: true }); z.mode = 'chase'; z.target = P; addFx({ k: 'burst', x: c[0] * TS + 8, y: c[1] * TS + 8, n: 8, col: '#c6f', r: 12, dur: 500, seed: Array.from({ length: 8 }, rf) }); } } return true; }
  if (s.t === 'aoe') { if (dist(m.x, m.y, P.x, P.y) > s.r + 3) return false; addFx({ k: 'tele', x: mx, y: my, r: s.r, dur: s.tele }); m.casting = { t0: G.time, dur: s.tele, fn: () => { if (m.dead) return; G.shake = 6; addFx({ k: 'ring', x: mx, y: my, r: s.r, col: '#f60', dur: 400, fill: true }); const [px, py] = pcenter(); if (!P.dead && Math.hypot(px - mx, py - my) <= s.r * TS + 6) { const r = monHitRoll(m, s.m, { sure: true }); if (r.dmg) playerHurt(r.dmg, m); } } }; return true; }
  if (s.t === 'ranged') { const dd = dist(m.x, m.y, P.x, P.y); if (dd > s.r || dd < 2) return false; const [px, py] = pcenter(); floatText(mx, my - 18, '!', '#ff0', { size: 10 }); m.casting = { t0: G.time, dur: 600, fn: () => { if (m.dead) return; addFx({ k: 'proj', x: mx, y: my, x2: px, y2: py, col: '#f4f', size: 5, dur: 300 }); later(300, () => { if (P.dead) return; const r = monHitRoll(m, s.m); if (r.dmg) playerHurt(r.dmg, m); }); } }; return true; }
  return false;
}
function updateMons(dt) {
  for (const m of G.mons) { if (dist(m.x, m.y, P.x, P.y) > 40 && !m.dead && m.mode === 'idle') continue; updateMon(m, dt); }
  if (G.mons.some(m => m.remove)) { G.mons = G.mons.filter(m => !m.remove); }
}

// ---------- player attacks ----------
function arrowsLeft() { return countItem('arrow'); }
function basicAttack(m) {
  const d = P.d, wt = d.wt;
  if (wt === 'bow') { if (arrowsLeft() < 1) { log('You have no arrows!', 'warn'); P.target = null; return; } removeItem('arrow', 1); }
  const [px, py] = pcenter(), [mx, my] = mcenter(m); P.atkAnim = G.time + 160;
  P.dir = Math.abs(m.x - P.x) >= Math.abs(m.y - P.y) ? (m.x < P.x ? 1 : 2) : (m.y < P.y ? 3 : 0);
  if (wt === 'bow') addFx({ k: 'proj', x: px, y: py, x2: mx, y2: my, col: '#ddd', arrow: true, dur: 200 }); else if (wt === 'instrument') addFx({ k: 'proj', x: px, y: py, x2: mx, y2: my, col: '#fe8', size: 2, dur: 200 });
  else addFx({ k: 'slash', x: mx, y: my, a: Math.atan2(my - py, mx - px), dur: 160 });
  let hits = 1;
  if (d.dbl && wt === 'dagger' && rf() * 100 < d.dbl) hits = 2;
  if (d.triple && (wt === 'fist' || wt === 'knuckle') && rf() * 100 < d.triple) hits = 3;
  for (let h = 0; h < hits; h++) later(h * 110, () => {
    if (m.dead) return; const r = pPhys(m, { mult: hits === 3 ? 100 : 100, ele: 'neutral' });
    if (r.miss) { floatText(...mpx(m), 'Miss', '#bbb', { size: 7 }); return; }
    hurtMon(m, r.dmg, { crit: r.crit }); if (r.crit) sfx('crit'); else sfx('hit');
  });
  if (hits > 1) floatText(...pcenter(), hits === 3 ? 'Triple!' : 'Double!', '#ff8', { size: 7 });
  later(120, () => { if (m.dead) return;
    if (d.poisonAtk && rf() * 100 < d.poisonAtk) tryStatusM(m, 'poison', 100, 15000);
    if (d.autoSpell && rf() * 100 < 8 + d.autoSpell * 2) { const lv = Math.min(5, d.autoSpell); castFree('firebolt', lv, m); }
    if (d.falcon && rf() * 100 < clamp(1 + d.luk / 3, 1, 40)) doBlitz(m, Math.min(5, P.skills.blitz || 1));
  });
  P.nextAtk = G.time + d.delay;
}
function castFree(id, lv, m) { const s = SK[id]; doMagic(s, lv, m, true); }
function doBlitz(m, lv) {
  const hits = Math.ceil((lv + 1) / 2), d = P.d, dmg = (Math.floor(d.dex / 10) + Math.floor(d.int / 2) + 6 * (P.skills.falconry || 1) * 3 + 20) * 2;
  const [px, py] = pcenter(), [mx, my] = mcenter(m); addFx({ k: 'proj', x: px, y: py - 20, x2: mx, y2: my, col: '#e8d0a0', size: 3, dur: 250 });
  for (let i = 0; i < hits; i++) later(250 + i * 140, () => { for (const t of G.mons) if (!t.dead && Math.hypot(t.x - m.x, t.y - m.y) <= 1.5) hurtMon(t, Math.max(1, Math.floor(dmg * (.9 + rf() * .2) * eleMod('neutral', t.def.ele))), {}); });
  floatText(...pcenter(), 'Blitz Beat!', '#fc8', { size: 8 });
}

// ---------- skills ----------
function skillLv(id) { return P.skills[id] || 0; }
function silenced() { return pStat('silence'); }
function inactive() { return P.dead || pStat('stun') || pStat('freeze'); }
function pickTarget(s, lv) {
  if (P.target && !P.target.dead) return P.target;
  const h = G.hover && !G.hover.dead ? G.hover : null; if (h) return h;
  let best = null, bd = 1e9; for (const m of G.mons) { if (m.dead) continue; const dd = dist(m.x, m.y, P.x, P.y); if (dd < bd && dd <= Math.max(2, s.range)) { bd = dd; best = m; } } return best;
}
const NEEDTARGET = new Set(['melee', 'ranged', 'magic', 'debuff']);
const SPECIAL_TARGET = new Set(['steal', 'blitz', 'stealcoin', 'turnundead', 'asura']);
function useSkill(id, fromQueue) {
  const s = SK[id]; if (!s) return; const lv = skillLv(id);
  if (!lv) { log('You have not learned that skill.', 'warn'); return; }
  if (s.t === 'passive') return;
  if (inactive()) return;
  if (P.casting) return;
  if (silenced()) { log('You are silenced!', 'warn'); return; }
  if ((P.cds[id] || 0) > G.time) return;
  if ((P.gcd || 0) > G.time) return;
  if (G.map.safe && s.t !== 'buff' && s.t !== 'heal' && s.t !== 'special' && !s.toggle) { log('Cannot use attack skills in town.', 'warn'); return; }
  if (weightPct() >= 90) { log('You are too heavy to use skills.', 'warn'); return; }
  if (P.buffs.hiding && !s.toggle && id !== 'grimtooth' && id !== 'detox') { log('Cannot use skills while hiding.', 'warn'); return; }
  const spc = spCost(s, lv);
  if (P.sp < spc) { log('Not enough SP.', 'warn'); return; }
  if (s.hpCost && P.hp <= s.hpCost + 1) { log('Not enough HP.', 'warn'); return; }
  if (s.wpReq && !s.wpReq.includes(P.d.wt)) { log('Wrong weapon for this skill (' + s.wpReq.map(w => WP[w].n).join('/') + ').', 'warn'); return; }
  if (s.needBow && (P.d.wt !== 'bow' || arrowsLeft() < 2)) { log('You need a bow and arrows.', 'warn'); return; }
  if (s.needSph && P.spheres < s.needSph) { log('You need spirit spheres. (Call Spirits)', 'warn'); return; }
  if (s.zenyCost && P.zeny < s.zenyCost(lv)) { log('Not enough Zeny.', 'warn'); return; }
  if (s.needHide && !(P.buffs.hiding || P.buffs.cloak)) { log('You must be hiding.', 'warn'); return; }
  let tgt = null, tile = null;
  const needT = NEEDTARGET.has(s.t) || (s.t === 'special' && SPECIAL_TARGET.has(id));
  if (needT) { tgt = pickTarget(s, lv); if (!tgt) { log('No target.', 'warn'); return; } }
  if (s.t === 'heal') { const c = P.target && !P.target.dead && P.target.def.race === 'undead' ? P.target : null; tgt = c; }
  if (s.t === 'aoeGround' || s.t === 'trap') { tile = [G.mouse.tx, G.mouse.ty]; const rg = Math.floor(s.range); const dd = dist(tile[0], tile[1], P.x, P.y); if (dd > rg) { const k = rg / dd; tile = [Math.round(P.x + (tile[0] - P.x) * k), Math.round(P.y + (tile[1] - P.y) * k)]; } if (!G.map.inb(tile[0], tile[1])) return; }
  if (tgt && !(s.t === 'heal')) {
    const rg = Math.floor(s.range + (s.t === 'ranged' && P.d.mods.bowRange && P.d.wt === 'bow' ? P.d.mods.bowRange : 0) + .01);
    if (dist(P.x, P.y, tgt.x, tgt.y) > rg) { if (fromQueue) return; P.queued = { id, tgt }; P.target = tgt; P.path = []; return; }
  }
  let cast = sv(s.cast, lv); if (cast) cast = Math.round(cast * (1 - clamp(P.d.castRed, 0, 80) / 100) * (1 - Math.min(.5, P.d.dex / 300)));
  P.queued = null;
  if (cast > 0) { P.casting = { id, lv, tgt, tile, t0: G.time, dur: cast }; P.path = []; if (tgt) { P.dir = tgt.x < P.x ? 1 : tgt.x > P.x ? 2 : (tgt.y < P.y ? 3 : 0); } const [x, y] = pcenter(); addFx({ k: 'ring', x, y: y + 4, r: 1.2, col: '#8cf', dur: cast }); return; }
  execSkill(id, lv, tgt, tile);
}
function payCost(s, lv) {
  P.sp -= spCost(s, lv); if (s.hpCost) { P.hp = Math.max(1, P.hp - s.hpCost); }
  if (s.zenyCost) P.zeny -= s.zenyCost(lv); if (s.needSph && s.id !== 'steelbody') { /* consumed by handler */ }
}
function execSkill(id, lv, tgt, tile) {
  const s = SK[id]; if (tgt && tgt.dead && s.t !== 'heal') return;
  payCost(s, lv); P.cds[id] = G.time + s.cd; P.gcd = G.time + 250;
  const [px, py] = pcenter(); P.atkAnim = G.time + 180;
  if (tgt) P.dir = Math.abs(tgt.x - P.x) >= Math.abs(tgt.y - P.y) ? (tgt.x < P.x ? 1 : 2) : (tgt.y < P.y ? 3 : 0);
  switch (s.t) {
    case 'melee': case 'ranged': doPhysSkill(s, lv, tgt); break;
    case 'magic': doMagic(s, lv, tgt, false); break;
    case 'aoeSelf': doAoeSelf(s, lv); break;
    case 'aoeGround': doAoeGround(s, lv, tile); break;
    case 'heal': doHeal(s, lv, tgt); break;
    case 'buff': { const b = s.buff; addBuff(b.id, b.n, sv(b.d, lv), b.mods(lv), lv); addFx({ k: 'ring', x: px, y: py, r: 2, col: '#fe8', dur: 600 }); floatText(px, py - 14, b.n, '#fe8', { size: 7 }); if (id === 'steelbody') P.spheres -= 5; break; }
    case 'debuff': doDebuff(s, lv, tgt); break;
    case 'trap': { G.traps.push({ x: tile[0], y: tile[1], k: s.trap, lv, until: G.time + 120000 }); floatText(tile[0] * TS + 8, tile[1] * TS, 'Trap set', '#9cf', { size: 7 }); break; }
    case 'special': doSpecial(id, s, lv, tgt); break;
  }
  uiDirty(); sfx(s.t === 'magic' || s.t === 'aoeGround' ? 'magic' : 'skill');
}
function applySkillStatus(s, lv, m) { if (!s.st) return; const st = s.st(lv); if (st) tryStatusM(m, st[0], st[1], st[2]); }
function doPhysSkill(s, lv, tgt) {
  const hits = s.hitsBySize ? [1, 2, 3][SIZE[tgt.def.size]] : sv(s.hits, lv) || 1, mult = s.m(lv), [px, py] = pcenter();
  if (s.needBow) removeItem('arrow', hits);
  if (s.t === 'ranged' || s.id === 'pierce') { const [mx, my] = mcenter(tgt); addFx({ k: 'proj', x: px, y: py, x2: mx, y2: my, col: s.needBow ? '#ddd' : '#fe8', arrow: s.needBow, size: 3, dur: 220 }); }
  const targets = [tgt]; if (s.aoeT) for (const m of G.mons) if (!m.dead && m !== tgt && Math.hypot(m.x - tgt.x, m.y - tgt.y) <= s.aoeT) targets.push(m);
  if (s.id === 'sonicblow' || s.id === 'bowlingbash') G.shake = 3;
  const delay0 = s.t === 'ranged' ? 220 : 0;
  for (let h = 0; h < hits; h++) later(delay0 + h * (s.id === 'sonicblow' ? 80 : 130), () => {
    for (const m of targets) {
      if (m.dead) continue; const [mx, my] = mcenter(m);
      let mm = mult * (s.defScale ? 1 + m.def.def / 50 : 1);
      const r = pPhys(m, { mult: mm, ele: s.ele, ignoreDef: s.ignoreDef, forceHit: s.id === 'backstab' || s.id === 'sonicblow' ? false : false });
      addFx({ k: 'slash', x: mx, y: my, a: rf() * 6, col: s.ele === 'fire' ? '#f84' : s.ele === 'holy' ? '#ffe' : '#fff', dur: 200 });
      if (r.miss) { floatText(...mpx(m), 'Miss', '#bbb', { size: 7 }); continue; }
      hurtMon(m, r.dmg, { crit: r.crit }); if (h === hits - 1) applySkillStatus(s, lv, m);
    }
  });
  if (s.needSph) P.spheres = Math.max(0, P.spheres - s.needSph);
  if (s.id === 'bash' || s.id === 'pierce') P.nextAtk = G.time + P.d.delay;
  recalc();
}
function doMagic(s, lv, tgt, free) {
  const hits = sv(s.hits, lv) || 1, [px, py] = pcenter(), [mx, my] = mcenter(tgt);
  const col = { fire: '#f84', water: '#6cf', wind: '#ff6', earth: '#c96', holy: '#fff', ghost: '#c8f', neutral: '#fff', poison: '#8d4' }[s.ele] || '#fff';
  for (let h = 0; h < hits; h++) later(h * 130, () => {
    if (tgt.dead && !s.aoe) return; const [tx, ty] = mcenter(tgt); const [ax, ay] = pcenter();
    if (s.ele === 'wind') addFx({ k: 'pillar', x: tx, y: ty, col, dur: 300 }); else if (s.ele === 'earth') addFx({ k: 'burst', x: tx, y: ty, n: 10, col, r: 14, dur: 400, seed: Array.from({ length: 10 }, rf) });
    else addFx({ k: 'proj', x: ax, y: ay - 4, x2: tx, y2: ty, col, size: 4, dur: 200 });
    later(s.ele === 'wind' || s.ele === 'earth' ? 0 : 200, () => {
      const list = s.aoe ? G.mons.filter(m => !m.dead && Math.hypot(m.x - tgt.x, m.y - tgt.y) <= s.aoe) : [tgt];
      if (s.aoe) addFx({ k: 'ring', x: tx, y: ty, r: s.aoe, col, dur: 350, fill: true });
      for (const m of list) { if (m.dead) continue; const r = pMagic(m, { mult: s.m(lv), ele: s.ele }); hurtMon(m, r.dmg, { magic: true }); if (h === hits - 1) applySkillStatus(s, lv, m); }
    });
  });
}
function doAoeSelf(s, lv) {
  const [px, py] = pcenter(), rad = s.radius;
  addFx({ k: 'ring', x: px, y: py, r: rad, col: s.ele === 'fire' ? '#f64' : s.ele === 'holy' ? '#ffe' : '#fc8', dur: 450, fill: true }); G.shake = 5;
  if (s.selfPct) playerHurt(Math.floor(P.d.maxHp * s.selfPct / 100), null);
  for (const m of G.mons) { if (m.dead || Math.hypot(m.x - P.x, m.y - P.y) > rad) continue;
    const r = s.mag ? pMagic(m, { mult: s.m(lv), ele: s.ele }) : pPhys(m, { mult: s.m(lv), ele: s.ele, forceHit: s.id !== 'magnum' });
    if (r.miss) continue; hurtMon(m, r.dmg, { crit: r.crit }); applySkillStatus(s, lv, m); if (s.id === 'magnum') { m.mode = 'chase'; } }
}
function doAoeGround(s, lv, tile) {
  const ticks = sv(s.ticks, lv) || 1; const z = { cx: tile[0], cy: tile[1], r: s.radius, left: ticks, tickMs: s.tickMs || 400, next: G.time, s, lv, t0: G.time, col: s.healZone ? '#8f8' : { fire: '#f64', water: '#6cf', wind: '#ff6', holy: '#ffe', earth: '#c96' }[s.ele] || '#fff', mine: true };
  G.zones.push(z); floatText(tile[0] * TS + 8, tile[1] * TS - 6, s.n, z.col, { size: 7 });
}
function tickZone(z) {
  const s = z.s, lv = z.lv, cx = z.cx * TS + 8, cy = z.cy * TS + 8;
  if (s.healZone) { if (Math.hypot(P.x - z.cx, P.y - z.cy) <= z.r) { const a = 60 * lv + P.d.int; P.hp = Math.min(P.d.maxHp, P.hp + a); floatText(...pcenter(), '+' + a, '#8f8', { size: 8 }); addFx({ k: 'plus', x: pcenter()[0], y: pcenter()[1], col: '#8f8', dur: 500 }); } for (const m of G.mons) if (!m.dead && m.def.race === 'undead' && Math.hypot(m.x - z.cx, m.y - z.cy) <= z.r) hurtMon(m, Math.floor(30 * lv + P.d.int), { magic: true }); return; }
  let centers = [[z.cx, z.cy, z.r]];
  if (s.rand) { const a = rf() * 6.28, d = rf() * z.r; const x = z.cx + Math.cos(a) * d, y = z.cy + Math.sin(a) * d; centers = [[x, y, 1.6]]; addFx({ k: 'meteor', x: x * TS + 8, y: y * TS + 8, dur: 650 }); }
  else if (s.ele === 'wind') { for (let i = 0; i < 2; i++) { const a = rf() * 6.28, d = rf() * z.r; addFx({ k: 'pillar', x: (z.cx + Math.cos(a) * d) * TS + 8, y: (z.cy + Math.sin(a) * d) * TS + 8, col: '#ff8', dur: 250 }); } }
  else if (s.ele === 'water') { for (let i = 0; i < 3; i++) { const a = rf() * 6.28, d = rf() * z.r * TS; addFx({ k: 'burst', x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, n: 6, col: '#cef', r: 10, dur: 400, seed: Array.from({ length: 6 }, rf) }); } }
  else addFx({ k: 'ring', x: cx, y: cy, r: z.r, col: z.col, dur: 350, fill: true });
  const apply = () => { for (const [x, y, r] of centers) for (const m of G.mons) { if (m.dead) continue; if (s.onlyRace && !s.onlyRace.includes(m.def.race)) continue; if (Math.hypot(m.x - x, m.y - y) > r + .3) continue;
    let res; if (s.mag) res = pMagic(m, { mult: s.m(lv), ele: s.ele }); else { res = pPhys(m, { mult: s.m(lv), ele: s.ele, forceHit: true, noCrit: true }); }
    hurtMon(m, res.dmg, { magic: !!s.mag }); applySkillStatus(s, lv, m); } };
  if (s.rand) later(450, apply); else apply();
}
function doHeal(s, lv, tgt) {
  const amt = Math.floor((P.baseLv + P.d.int) / 8) * (4 + 8 * lv);
  if (tgt && !tgt.dead) { const [mx, my] = mcenter(tgt); addFx({ k: 'pillar', x: mx, y: my, col: '#ffe', dur: 300 }); hurtMon(tgt, Math.max(1, Math.floor(amt / 2 * eleMod('holy', tgt.def.ele))), { magic: true }); return; }
  P.hp = Math.min(P.d.maxHp, P.hp + amt); const [x, y] = pcenter(); floatText(x, y - 8, '+' + amt, '#8f8', { size: 9 }); addFx({ k: 'plus', x, y, col: '#8f8', dur: 600 }); addFx({ k: 'ring', x, y, r: 1.5, col: '#8f8', dur: 500 });
}
function doDebuff(s, lv, tgt) {
  const [mx, my] = mcenter(tgt);
  if (s.fx === 'provoke') { tgt.st.provoke = G.time + 30000; tgt.provLv = 5 + 5 * lv; tgt.mode = 'chase'; tgt.target = P; floatText(mx, my - 14, 'Provoked!', '#f66', { size: 7 }); }
  else if (s.fx === 'slow') { tgt.st.slow = G.time + 8000 + lv * 3000; floatText(mx, my - 14, 'Slow', '#9cf', { size: 7 }); }
  else if (s.fx === 'lex') { tgt.lex = true; floatText(mx, my - 14, 'Lex Aeterna', '#fff', { size: 7 }); }
  else if (s.fx === 'strip') { tgt.st.strip = G.time + 60000; floatText(mx, my - 14, 'Weapon Stripped', '#fa6', { size: 7 }); }
  addFx({ k: 'ring', x: mx, y: my, r: 1.2, col: '#f8f', dur: 400 });
}
function doSpecial(id, s, lv, tgt) {
  const [px, py] = pcenter();
  switch (id) {
    case 'firstaid': P.hp = Math.min(P.d.maxHp, P.hp + 20); floatText(px, py - 8, '+20', '#8f8'); break;
    case 'cure': cleanse(['poison', 'blind', 'silence', 'curse', 'bleed']); floatText(px, py - 8, 'Cured', '#8f8'); addFx({ k: 'plus', x: px, y: py, col: '#8f8', dur: 600 }); break;
    case 'detox': cleanse(['poison']); floatText(px, py - 8, 'Detoxified', '#8f8'); break;
    case 'teleport': randomTeleport(); break;
    case 'steal': { if (tgt.stolen) { floatText(...mpx(tgt), 'Nothing left', '#bbb', { size: 7 }); break; } const ch = clamp(6 + 3 * lv + (P.d.dex - tgt.def.lv) * .4, 5, 75); tgt.stolen = true; tgt.mode = 'chase'; tgt.target = P; if (rf() * 100 < ch && tgt.def.drops.length) { const pool = tgt.def.drops; const [iid] = pool[(rf() * pool.length) | 0]; addItem(iid, 1); log(`Stole ${ITEMS[iid].n} from ${tgt.def.n}!`, 'loot'); floatText(...mpx(tgt), 'Stolen!', '#ff8', { size: 8 }); } else floatText(...mpx(tgt), 'Failed', '#bbb', { size: 7 }); break; }
    case 'stealcoin': { if (tgt.stolen) break; tgt.stolen = true; tgt.mode = 'chase'; tgt.target = P; const z = Math.floor(tgt.def.lv * (4 + lv) * (.6 + rf())); P.zeny += z; log(`Stole ${z} Zeny!`, 'loot'); floatText(...mpx(tgt), '+' + z + 'z', '#fd4', { size: 8 }); break; }
    case 'hiding': case 'cloaking': toggleHide(id); break;
    case 'peco': if (P.buffs.peco) removeBuff('peco'); else addBuff('peco', 'Peco Peco', 1e12, { spdPct: 30, weight: 1000 }, 1); break;
    case 'maximize': if (P.buffs.maximize) removeBuff('maximize'); else addBuff('maximize', 'Maximize Power', 1e12, {}, lv); break;
    case 'callspirits': if (P.spheres < lv) { P.spheres++; recalc(); floatText(px, py - 10, 'Spirit Sphere ' + P.spheres, '#ff8', { size: 7 }); addFx({ k: 'ring', x: px, y: py, r: 1.5, col: '#ff8', dur: 400 }); } else { P.sp += spCost(s, lv); } break;
    case 'blitz': doBlitz(tgt, lv); break;
    case 'turnundead': { const [mx, my] = mcenter(tgt); addFx({ k: 'pillar', x: mx, y: my, col: '#fff', dur: 400 }); if (tgt.def.race === 'undead' && !tgt.def.mvp && rf() * 100 < 20 + lv * 5 + P.d.luk * .5 + P.d.int * .2) { hurtMon(tgt, tgt.hp + 1, { magic: true }); floatText(mx, my - 10, 'Turn Undead!', '#fff', { size: 9 }); } else { const r = pMagic(tgt, { mult: 120 + lv * 20, ele: 'holy' }); hurtMon(tgt, r.dmg, { magic: true }); } break; }
    case 'asura': { if (P.sp < 1 && false) break; const spUsed = P.sp; P.sp = 0; P.spheres = 0; const [mx, my] = mcenter(tgt); G.shake = 10; G.flash = .6; addFx({ k: 'ring', x: mx, y: my, r: 4, col: '#fff', dur: 700, fill: true }); const base = (P.d.statAtk + P.d.wAtk + P.d.atkFlat) * (8 + lv) + spUsed * (10 + lv * 10); for (const m of G.mons) { if (m.dead || Math.hypot(m.x - tgt.x, m.y - tgt.y) > 2.2) continue; hurtMon(m, Math.floor(base * eleMod('neutral', m.def.ele) * (m === tgt ? 1 : .6) * (1 + (m.def.race ? 0 : 0))), { crit: true }); } recalc(); P.casting = null; break; }
    case 'pitcher': { const pots = ['white_potion', 'yellow_potion', 'orange_potion', 'red_potion']; const pid = pots.find(p => countItem(p) > 0); if (!pid) { log('No potion to pitch.', 'warn'); P.sp += 1; return; } removeItem(pid, 1); const a = Math.floor(ITEMS[pid].heal * (1 + .4 * lv) * (1 + P.d.int / 100)); P.hp = Math.min(P.d.maxHp, P.hp + a); floatText(px, py - 8, '+' + a, '#8f8', { size: 9 }); addFx({ k: 'plus', x: px, y: py, col: '#8f8', dur: 600 }); break; }
  }
}
function toggleHide(id) {
  const key = id === 'hiding' ? 'hiding' : 'cloak';
  if (P.buffs[key]) { removeBuff(key); log('You are visible again.'); return; }
  addBuff(key, key === 'hiding' ? 'Hiding' : 'Cloaking', 1e12, key === 'cloak' ? { spdPct: 20 } : {}, 1);
  P.path = []; for (const m of G.mons) if (m.target === P && m.mode === 'chase' && !m.def.mvp) { m.mode = 'return'; m.target = null; }
  if (P.target) P.target = null;
}
function randomTeleport() {
  const m = G.map; for (let i = 0; i < 200; i++) { const x = rnd(3, m.w - 4), y = rnd(3, m.h - 4); if (m.walk(x, y) && !G.occ.has(y * m.w + x) && !m.portals.some(p => dist(p.x, p.y, x, y) < 4)) { const [ox, oy] = pcenter(); addFx({ k: 'burst', x: ox, y: oy, n: 12, col: '#8cf', r: 16, dur: 500, seed: Array.from({ length: 12 }, rf) }); actorRemove(P); actorPlace(P, x, y); P.path = []; P.target = null; G.cam.x = x * TS - VW / 2; G.cam.y = y * TS - VH / 2; G.flash = .4; return; } }
}
function skillDesc(id, lv) {
  const s = SK[id]; lv = lv || 1; let t = s.d || ''; const bits = [];
  if (s.m) bits.push(`${s.m(lv)}%${s.t === 'magic' || s.mag ? ' MATK' : ' ATK'}`);
  if (s.hits || s.hitsBySize) bits.push(s.hitsBySize ? '1-3 hits' : `${sv(s.hits, lv)} hit${sv(s.hits, lv) > 1 ? 's' : ''}`);
  if (s.cast) bits.push(`cast ${(sv(s.cast, lv) / 1000).toFixed(1)}s`);
  if (s.radius) bits.push(`radius ${s.radius}`);
  if (s.ele) bits.push(s.ele);
  return t + (bits.length ? ' [' + bits.join(', ') + ']' : '');
}

// ---------- traps ----------
function updateTraps() {
  for (let i = G.traps.length - 1; i >= 0; i--) {
    const t = G.traps[i]; if (G.time > t.until) { G.traps.splice(i, 1); continue; }
    for (const m of G.mons) { if (m.dead) continue; if (m.x === t.x && m.y === t.y || (t.k === 'claymore' && dist(m.x, m.y, t.x, t.y) <= 1)) {
      const cx = t.x * TS + 8, cy = t.y * TS + 8;
      if (t.k === 'snare') { tryStatusM(m, 'snare', 100, 3000 + t.lv * 1000); addFx({ k: 'ring', x: cx, y: cy, r: 1, col: '#6af', dur: 400 }); }
      else if (t.k === 'mine') { const r = pMagic(m, { mult: 100 + t.lv * 60 + P.d.dex * 2, ele: 'earth' }); hurtMon(m, r.dmg, {}); addFx({ k: 'burst', x: cx, y: cy, n: 14, col: '#c96', r: 18, dur: 500, seed: Array.from({ length: 14 }, rf) }); }
      else { addFx({ k: 'ring', x: cx, y: cy, r: 2, col: '#f60', dur: 500, fill: true }); G.shake = 6; for (const o of G.mons) if (!o.dead && Math.hypot(o.x - t.x, o.y - t.y) <= 2.2) { const r = pMagic(o, { mult: 250 + t.lv * 100 + P.d.dex * 2, ele: 'fire' }); hurtMon(o, r.dmg, {}); } }
      G.traps.splice(i, 1); break; } }
  }
}

// ---------- items ----------
function useItem(idx) {
  const it = P.inv[idx]; if (!it) return; const d = ITEMS[it.id];
  if (d.type === 'equip') { equipItem(idx); return; }
  if (d.type !== 'use' || P.dead) return;
  if ((P.itemCd || 0) > G.time) return; P.itemCd = G.time + 250;
  const [px, py] = pcenter();
  if (d.heal) { if (P.hp >= P.d.maxHp && !d.cure) { log('HP is already full.'); return; } const a = Math.floor(d.heal * (1 + P.d.vit / 100) * (1 + (P.skills.pitcher ? .1 : 0))); P.hp = Math.min(P.d.maxHp, P.hp + a); floatText(px, py - 8, '+' + a, '#8f8', { size: 8 }); addFx({ k: 'plus', x: px, y: py, col: '#8f8', dur: 500 }); }
  if (d.sp) { const a = Math.floor(d.sp * (1 + P.d.int / 100)); P.sp = Math.min(P.d.maxSp, P.sp + a); floatText(px, py - 8, '+' + a + ' SP', '#8cf', { size: 8 }); addFx({ k: 'plus', x: px, y: py, col: '#8cf', dur: 500 }); }
  if (d.cure) { cleanse(['poison', 'blind', 'silence', 'curse', 'bleed']); floatText(px, py - 8, 'Cured', '#8f8'); }
  if (d.fly) { if (G.map.safe) { log('Cannot use Fly Wing in town.', 'warn'); return; } randomTeleport(); }
  if (d.butterfly) { removeItem(it.id, 1); warpTo(P.save.map, P.save.x, P.save.y); return; }
  if (d.tame) { if (!tameNearby(d.tame)) { log('No ' + PETS[d.tame].n + ' nearby to tame.', 'warn'); return; } removeItem(it.id, 1); return; }
  if (d.petfood) { if (!P.pet) { log('You have no pet.', 'warn'); return; } P.pet.hunger = Math.min(100, P.pet.hunger + 25); P.pet.intim = Math.min(1000, P.pet.intim + (P.pet.hunger > 90 ? 2 : 12)); log(`${PETS[P.pet.type].n} enjoyed the food.`, 'sys'); }
  removeItem(it.id, 1); sfx('use'); uiDirty();
}
function tameNearby(type) {
  if (P.pet) { log('You already have a pet.', 'warn'); return true; }
  const m = G.mons.find(z => !z.dead && z.id === type && dist(z.x, z.y, P.x, P.y) <= 6); if (!m) return false;
  const [mx, my] = mcenter(m);
  if (rf() * 100 < 30 + P.d.luk / 3) { actorRemove(m); m.dead = true; m.deadAt = G.time; m.respawnT = 8000; P.pet = { type, hunger: 70, intim: 250 }; initPet(); log(`You tamed a ${PETS[type].n}!`, 'lvl'); addFx({ k: 'plus', x: mx, y: my, col: '#f8a', dur: 800 }); }
  else { log('The taming failed...', 'warn'); m.mode = 'chase'; m.target = P; }
  return true;
}
function initPet() { if (!P.pet) { G.pet = null; return; } const [x, y] = actorPx(P); G.pet = { look: P.pet.type, px: x - 8, py: y + 4 }; }
function updatePet(dt) {
  if (!P.pet) { G.pet = null; return; } if (!G.pet) initPet();
  const pt = P.pet; pt.t = (pt.t || 0) + dt; if (pt.t > 30000) { pt.t = 0; pt.hunger = Math.max(0, pt.hunger - 2); if (pt.hunger === 0) pt.intim = Math.max(0, pt.intim - 15); if (pt.hunger > 75) pt.intim = Math.min(1000, pt.intim + 1); if (pt.intim <= 0) { log(`${PETS[pt.type].n} ran away because it was starving...`, 'warn'); P.pet = null; G.pet = null; recalc(); return; } }
  const [x, y] = actorPx(P); const tx = x + (P.dir === 1 ? 14 : P.dir === 2 ? -14 : 0) - 2, ty = y + (P.dir === 3 ? 12 : P.dir === 0 ? -8 : 6);
  const dx = tx - G.pet.px, dy = ty - G.pet.py, d = Math.hypot(dx, dy);
  if (d > 140) { G.pet.px = tx; G.pet.py = ty; } else if (d > 1) { const k = 1 - Math.exp(-dt / 130); G.pet.px += dx * k; G.pet.py += dy * k; }
}

// ---------- audio ----------
let AC = null;
function sfx(k) {
  try {
    if (!window.SOUND_ON) return; AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(); o.connect(g); g.connect(AC.destination);
    const t = AC.currentTime; const cfg = { hit: [220, 'square', .04, .06], crit: [440, 'sawtooth', .07, .12], hurt: [110, 'sawtooth', .06, .12], magic: [660, 'sine', .05, .2], skill: [330, 'triangle', .05, .12], kill: [180, 'square', .03, .15], pick: [880, 'sine', .04, .08], use: [520, 'sine', .04, .12], lvl: [660, 'triangle', .07, .5] }[k]; if (!cfg) return;
    o.type = cfg[1]; o.frequency.setValueAtTime(cfg[0], t); if (k === 'lvl') o.frequency.linearRampToValueAtTime(1320, t + .4); else o.frequency.exponentialRampToValueAtTime(cfg[0] * .6, t + cfg[3]);
    g.gain.setValueAtTime(cfg[2], t); g.gain.exponentialRampToValueAtTime(.0001, t + cfg[3]); o.start(t); o.stop(t + cfg[3] + .02);
  } catch (e) { }
}
