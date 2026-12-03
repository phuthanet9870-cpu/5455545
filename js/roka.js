'use strict';
// ===================== ROKA ONLINE layer (part 1) =====================
// World (4 realms / 44 maps), Awakening, Passive Skill Tree, Runes, Zoom, Touch controls, visual polish.
// Everything here is single-player: "other players", rival guilds and market sellers are simulated.

// ---------- world: 4 realms, 44 maps ----------
const REALMS = [
  { id: 1, n: 'เมืองหลวงนคร Roka', en: 'Roka Capital', maps: 14, lv: [1, 14], col: '#e8c060', x: 46, y: 52 },
  { id: 2, n: 'นครปีศาจ', en: 'Demon City', maps: 10, lv: [11, 20], col: '#e04060', x: 78, y: 24 },
  { id: 3, n: 'เมืองลอยฟ้า', en: 'Sky Realm', maps: 10, lv: [21, 30], col: '#78b8ff', x: 40, y: 18 },
  { id: 4, n: 'ป่าพงไพร', en: 'Forest Wilds', maps: 10, lv: [31, 44], col: '#58c868', x: 80, y: 74 },
];
const RK_NAMES = {
  1: ['Roka Capital', 'Capital Outskirts', 'Wheatfield Road', 'Riverside Meadow', 'Windmill Hill', 'Old Aqueduct', 'Merchant Highway', 'Lakeside Shore', 'Stonebridge Pass', 'Ruined Watchtower', 'Hollow Orchard', 'Misty Moor', 'Royal Quarry', 'Capital Eastern Gate'],
  2: ['Ashen Gate', 'Cinder Streets', 'Bloodmoon Plaza', 'Chained Cathedral', 'Brimstone Market', 'Obsidian Walls', 'Wailing Catacombs', 'Lava Canal', 'Throne Approach', "Demon Lord's Keep"],
  3: ['Cloud Landing', 'Skybridge', 'Floating Gardens', 'Aether Falls', 'Wind Temple', 'Stormcrest Isle', 'Crystal Spires', 'Halo Terrace', 'Seraph Corridor', 'Celestial Palace'],
  4: ['Wilds Edge', 'Ancient Grove', 'Fireflies Hollow', 'Thornwood', 'Moonwell Glade', 'Giant Roots', 'Spirit Marsh', 'Elder Canopy', 'Whispering Ruins', 'World Tree Heart'],
};
const RK_MAPS = [];
function rkVariant(baseId, lv, tag, o) {
  const b = MON[baseId], id = baseId + '@' + tag; if (MON[id]) return id;
  const k = clamp(lv / b.lv, .55, 2.2), R = v => Math.max(1, Math.round(v * k));
  MON[id] = Object.assign({}, b, { id, lv, hp: R(b.hp), atk: [R(b.atk[0]), R(b.atk[1])], def: Math.round(b.def * k), mdef: Math.round(b.mdef * k), exp: R(b.exp), jexp: R(b.jexp), hit: lv + 30, flee: lv + 20, look: b.look + (o && o.tint ? '~' + o.tint : '') }, o && o.over);
  if (o && o.mod) o.mod(MON[id]);
  return id;
}
function rkMonPool(L) { return Object.values(MON).filter(m => !m.mvp && !m.boss && !m.pvp && !m.pc && m.id.indexOf('@') < 0 && m.lv >= 1); }
function rkBuildWorld() {
  let g = 0;
  for (const R of REALMS) for (let i = 0; i < R.maps; i++) {
    const lv = Math.round(R.lv[0] + (R.lv[1] - R.lv[0]) * (R.maps > 1 ? i / (R.maps - 1) : 0));
    const id = R.id === 1 && i === 0 ? 'prontera' : R.id === 1 && i === 1 ? 'prt_fild' : `r${R.id}_${String(i + 1).padStart(2, '0')}`;
    RK_MAPS.push({ id, realm: R.id, i, n: RK_NAMES[R.id][i], lv, g: g++ });
  }
  const pool = rkMonPool();
  RK_MAPS.forEach((rm, k) => {
    const R = REALMS[rm.realm - 1], r = RNG(7000 + k * 31);
    if (rm.id === 'prontera') { MAPS.prontera.n = 'Roka Capital'; MAPS.prontera.realm = 1; return; }
    const tint = { 1: 0, 2: 300, 3: 175, 4: 85 }[rm.realm];
    const near = pool.map(m => ({ m, s: Math.abs(m.lv - rm.lv) + r() * 5 })).sort((a, b) => a.s - b.s).slice(0, 5).map(z => z.m);
    const types = [], pick = near.slice(0, 4 + (k % 2));
    const spawns = pick.map((b, j) => [rkVariant(b.id, Math.max(1, rm.lv + (j % 3) - 1), 'm' + k, { tint: tint && j % 2 ? tint : 0, over: { n: (rm.realm === 2 ? 'Abyssal ' : rm.realm === 3 ? 'Sky ' : rm.realm === 4 ? 'Wild ' : '') + b.n } }), 7 + Math.floor(r() * 5)]);
    if (rm.id === 'prt_fild') { MAPS.prt_fild.n = 'Capital Outskirts'; MAPS.prt_fild.realm = 1; return; }
    const lastOf = rm.i === R.maps - 1;
    const type = rm.realm === 2 ? (k % 2 ? 'cave' : 'ruins') : rm.realm === 3 ? (lastOf ? 'ruins' : 'field') : rm.realm === 4 ? 'forest' : (rm.i % 3 === 2 ? 'forest' : lastOf ? 'ruins' : 'field');
    MAPS[rm.id] = { n: rm.n, w: 54 + (k % 4) * 4, h: 42 + (k % 3) * 4, type, seed: 700 + k * 13, lvl: `${Math.max(1, rm.lv - 1)}-${rm.lv + 2}`, spawns, hid: true, realm: rm.realm, dark: rm.realm === 2 ? .16 + (rm.i % 3) * .05 : (type === 'ruins' ? .12 : 0), rain: rm.realm === 4 && rm.i % 3 === 1, grade: { 1: null, 2: 'rgba(190,20,50,.16)', 3: 'rgba(150,200,255,.09)', 4: 'rgba(40,150,70,.10)' }[rm.realm] };
  });
  // portal chain
  RK_MAPS.forEach((rm, k) => {
    const prev = RK_MAPS[k - 1], next = RK_MAPS[k + 1];
    if (rm.id === 'prontera') return;
    if (rm.id === 'prt_fild') { PORTALS.prt_fild = [{ to: 'prontera', side: 'n' }, { to: next.id, side: 'e' }]; return; }
    PORTALS[rm.id] = [{ to: prev.id, side: 'w' }].concat(next ? [{ to: next.id, side: 'e' }] : []);
  });
  PORTALS.pay_fild[0] = { to: 'prontera', side: 'w' };
  for (const id of ['prt_fild', 'pay_fild', 'orc_dun', 'gl_church']) MAPS[id].realm = MAPS[id].realm || 0;
  for (const rm of RK_MAPS) TELEPORT_COST[rm.id] = rm.id === 'prontera' ? 0 : 150 + rm.lv * 60;
}
rkBuildWorld();
// main story: "Roka Chronicle" (kill quests tied to each realm, posted on the Guild Clerk's board)
[['r1_03', 'Roka Chronicle I — Cracks in the Dawn', 12], ['r1_14', 'Roka Chronicle II — The Rift of Shadows', 25], ['r2_05', 'Roka Chronicle III — Streets of Ash', 25], ['r2_10', 'Roka Chronicle IV — The Demon Lord\'s Gate', 30], ['r3_05', 'Roka Chronicle V — Above the Clouds', 30], ['r3_10', 'Roka Chronicle VI — The Celestial Oath', 30], ['r4_05', 'Roka Chronicle VII — Roots of the World', 35], ['r4_10', 'Roka Chronicle VIII — Heart of the World Tree', 40]].forEach(([mid, n, cnt], i) => {
  const rm = rkMapInfo2(mid), lv = rm.lv; QUESTS.push({ id: 'st' + (i + 1), n, mon: MAPS[mid].spawns[0][0], cnt, minLv: Math.max(1, lv - 3), zeny: lv * 500 + 1000, exp: lv * lv * 70, item: [i % 2 ? 'oridecon' : 'elunium', 3 + i] });
});
function rkMapInfo2(id) { return RK_MAPS.find(m => m.id === id); }
const rkMapInfo = id => RK_MAPS.find(m => m.id === id);
// Kafra list shouldn't show hidden instance/realm maps

// ---------- generic helpers ----------
const rkSave = () => { try { saveGame(true); } catch (e) { } };
function rkInit() {
  const d = { awk: 0, tree: {}, runes: {}, slots: [null, null, null, null, null, null], dust: 0, wb: {}, pvp: { kills: 0, wins: 0, losses: 0, honor: 0 }, guild: null, rd: { runs: 0, best: 0 }, visited: { prontera: 1 }, cls: P.job };
  P.rk = P.rk || {}; for (const k in d) if (P.rk[k] == null) P.rk[k] = d[k];
}
function rkWin(id, title, css) {
  let w = document.getElementById(id); if (w) return w;
  w = document.createElement('div'); w.id = id; w.className = 'win hide'; w.style.cssText = css || '';
  w.innerHTML = `<div class="hd"><span>${title}</span> <span class="x">✕</span></div><div class="bd"></div>`;
  document.getElementById('game').appendChild(w);
  w.querySelector('.x').onclick = () => w.classList.add('hide');
  const h = w.querySelector('.hd'); let dx, dy, drag = false;
  const mv = (cx, cy) => { w.style.left = cx - dx + 'px'; w.style.top = cy - dy + 'px'; w.style.transform = 'none'; w.style.right = 'auto'; };
  h.addEventListener('mousedown', e => { if (e.target.classList.contains('x')) return; drag = true; const r = w.getBoundingClientRect(); dx = e.clientX - r.left; dy = e.clientY - r.top; });
  window.addEventListener('mousemove', e => { if (drag) mv(e.clientX, e.clientY); }); window.addEventListener('mouseup', () => drag = false);
  return w;
}
const rkBody = id => document.getElementById(id).querySelector('.bd');
function rkOpen(id, render) { const w = document.getElementById(id); if (!w) return; w.classList.remove('hide'); w.style.zIndex = 40 + (toggleWin.z = (toggleWin.z || 0) + 1); render(); }
const rkVisible = id => { const w = document.getElementById(id); return w && !w.classList.contains('hide'); };
const rkSafe = () => G.map && G.map.safe;
function rkPct(n) { return Math.round(n * 10) / 10; }

// ---------- classes (title screen) ----------
const START_CLASSES = [
  { job: 'swordman', n: 'นักดาบอัศวินศักดิ์สิทธิ์', en: 'Holy Swordsman', wp: 'sword', col: '#c04a4a', d: 'ด่านหน้าที่ทนทาน ฟันแรง' },
  { job: 'archer', n: 'เอลฟ์นักธนูแห่งสายลม', en: 'Wind Elf Archer', wp: 'bow', col: '#58a858', d: 'ยิงไกล คล่องแคล่ว' },
  { job: 'mage', n: 'นักเวทแห่งเมืองหลวง', en: 'Capital Mage', wp: 'rod', col: '#7a5ad8', d: 'เวทกว้างแรงสูง เปราะบาง' },
  { job: 'acolyte', n: 'นักบวชศักดิ์สิทธิ์', en: 'Saintly Cleric', wp: 'mace', col: '#e8e0b0', d: 'ฮีลและเสริมพลังทีม' },
];
window.selJob = 'swordman'; window.selWp = 'sword';
function rkClassPicker() {
  const t = document.getElementById('title'); const box = t.querySelector('#newgame').parentElement;
  const wrap = document.createElement('div'); wrap.id = 'clspick'; wrap.innerHTML = '<div class="cl-t">เลือกอาชีพเริ่มต้น</div><div class="cl-g"></div>';
  const g = wrap.querySelector('.cl-g');
  START_CLASSES.forEach((c, i) => { const b = document.createElement('button'); b.className = 'clb' + (i === 0 ? ' on' : ''); b.title = c.d; b.innerHTML = `<canvas width="48" height="64"></canvas><span>${c.n}</span>`; b.onclick = () => { window.selJob = c.job; window.selWp = c.wp; g.querySelectorAll('.clb').forEach(x => x.classList.remove('on')); b.classList.add('on'); drawPreview(); rkClassIcons(); }; g.appendChild(b); });
  const lock = document.createElement('button'); lock.className = 'clb lock'; lock.disabled = true; lock.innerHTML = '<canvas width="48" height="64"></canvas><span>ปีศาจ<br><i>Coming Soon</i></span>'; g.appendChild(lock);
  box.insertBefore(wrap, document.getElementById('newgame'));
  rkClassIcons();
}
function rkClassIcons() {
  const g = document.querySelectorAll('#clspick .clb canvas');
  START_CLASSES.forEach((c, i) => { const cv = g[i]; if (!cv) return; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 48, 64); x.drawImage(charSprite({ job: c.job, hair: HAIRS[selHair || 0], skin: SKINS[selSkin || 0], dir: 0, anim: 'idle', wp: c.wp }), 0, 0, 24, 32, 0, 0, 48, 64); });
  const lc = g[START_CLASSES.length]; if (lc) { const x = lc.getContext('2d'); x.clearRect(0, 0, 48, 64); x.fillStyle = '#16101e'; x.beginPath(); x.ellipse(24, 42, 14, 18, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(12, 28); x.lineTo(8, 10); x.lineTo(19, 22); x.moveTo(36, 28); x.lineTo(40, 10); x.lineTo(29, 22); x.fill(); x.fillStyle = '#e050a0'; x.fillRect(18, 36, 4, 2); x.fillRect(27, 36, 4, 2); }
}
function rkApplyClass(job) {
  P.job = job; P.jobLv = 1; P.skillPts = 9; P.rk.cls = job;
  for (const k of JOBKIT[job] || []) { if (Array.isArray(k)) addItem(k[0], k[1]); else addItem(k, 1); }
  const wid = (JOBKIT[job] || [])[0]; const wi = P.inv.findIndex(i => i.id === wid); if (wi >= 0) equipItem(wi);
  P.hotbar[8] = { k: 'item', id: 'red_potion' };
  recalc(); maxHeal(); uiDirty();
}

// ---------- awakening ----------
const FAMILY = { swordman: 'm', knight: 'm', crusader: 'm', thief: 'm', assassin: 'm', rogue: 'm', merchant: 'm', blacksmith: 'm', monk: 'm', novice: 'm', archer: 'r', hunter: 'r', bard: 'r', mage: 'g', wizard: 'g', sage: 'g', alchemist: 'g', acolyte: 'h', priest: 'h' };
const famOf = j => FAMILY[j] || 'm';
const AWK_TITLES = { m: ['Awakened Blade', 'Radiant Paladin', 'Divine Paladin'], r: ['Wind Ranger', 'Storm Archer', 'Sky Sovereign'], g: ['Arcane Adept', 'Grand Magus', 'Archmage Supreme'], h: ['Light Bearer', 'High Cleric', 'Saint of Roka'] };
const AWK = [
  { baseLv: 20, jobLv: 10, zeny: 20000, mats: [['elunium', 5]], dust: 0 },
  { baseLv: 35, jobLv: 20, zeny: 80000, mats: [['oridecon', 10], ['elunium', 5]], dust: 20 },
  { baseLv: 50, jobLv: 30, zeny: 250000, mats: [['oridecon', 20], ['elunium', 20]], dust: 60 },
];
A('awk_m1', 'Radiant Slash', 'awk', 1, { sp: 18, cd: 900, hits: 2, m: () => 280, ele: 'holy', d: 'Awaken I: two radiant strikes.' });
A('awk_m2', 'Valor Aura', 'awk', 1, { t: 'buff', sp: 40, buff: { id: 'valor', n: 'Valor Aura', d: () => 60000, mods: () => ({ atkPct: 15, defPct: 15, haste: 15 }) }, d: 'Awaken II: +ATK%, +DEF%, faster attacks.' });
A('awk_m3', 'Judgement Blade', 'awk', 1, { t: 'aoeSelf', sp: 60, cd: 4000, radius: 4, m: () => 600, ele: 'holy', d: 'Awaken III: devastating holy shockwave.' });
A('awk_r1', 'Wind Barrage', 'awk', 1, { t: 'ranged', sp: 20, cd: 900, range: 9, hits: 3, m: () => 150, d: 'Awaken I: three swift shots.' });
A('awk_r2', 'Gale Step', 'awk', 1, { t: 'buff', sp: 35, buff: { id: 'gale', n: 'Gale Step', d: () => 60000, mods: () => ({ spdPct: 20, flee: 25, haste: 15 }) }, d: 'Awaken II: move and attack faster.' });
A('awk_r3', 'Storm of Arrows', 'awk', 1, { t: 'aoeGround', sp: 55, cd: 3500, range: 9, radius: 4, ticks: () => 6, tickMs: 350, m: () => 170, ele: 'wind', d: 'Awaken III: a hurricane of arrows.' });
A('awk_g1', 'Arcane Burst', 'awk', 1, { t: 'aoeSelf', sp: 40, cd: 2000, radius: 3.5, m: () => 380, mag: true, ele: 'neutral', d: 'Awaken I: arcane explosion around you.' });
A('awk_g2', 'Mana Veil', 'awk', 1, { t: 'buff', sp: 40, buff: { id: 'manaveil', n: 'Mana Veil', d: () => 60000, mods: () => ({ matkPct: 15, maxSpPct: 20, mdef: 10 }) }, d: 'Awaken II: more MATK, SP and MDEF.' });
A('awk_g3', 'Astral Meteor', 'awk', 1, { t: 'aoeGround', sp: 80, cast: 1500, cd: 4000, range: 9, radius: 4, ticks: () => 5, tickMs: 500, m: () => 230, mag: true, ele: 'fire', rand: true, d: 'Awaken III: astral meteors.' });
A('awk_h1', 'Holy Nova', 'awk', 1, { t: 'aoeSelf', sp: 35, cd: 1800, radius: 3.5, m: () => 320, mag: true, ele: 'holy', d: 'Awaken I: burst of holy light.' });
A('awk_h2', 'Sanctuary Blessing', 'awk', 1, { t: 'buff', sp: 45, buff: { id: 'sancbless', n: 'Sanctuary Blessing', d: () => 60000, mods: () => ({ maxHpPct: 20, defPct: 15, hpRegen: 80 }) }, d: 'Awaken II: tougher and regenerating.' });
A('awk_h3', 'Heavenly Light', 'awk', 1, { t: 'aoeGround', sp: 70, cast: 1500, cd: 4000, range: 8, radius: 4, ticks: () => 6, tickMs: 600, m: () => 250, mag: true, ele: 'holy', d: 'Awaken III: pillars of heavenly light.' });
function rkAwkTitle() { const a = P.rk.awk; return a ? AWK_TITLES[famOf(P.job)][a - 1] : ''; }
function rkAwkCheck(n) {
  const R = AWK[n], out = []; const ok = (c, t) => out.push({ ok: c, t });
  ok(P.baseLv >= R.baseLv, `Base Lv ${R.baseLv} (now ${P.baseLv})`);
  ok(P.jobLv >= R.jobLv, `Job Lv ${R.jobLv} (now ${P.jobLv})`);
  ok(P.zeny >= R.zeny, `${fmt(R.zeny)} zeny`);
  for (const [id, q] of R.mats) ok(countItem(id) >= q, `${ITEMS[id].n} ×${q} (have ${countItem(id)})`);
  if (R.dust) ok(P.rk.dust >= R.dust, `Rune Dust ×${R.dust} (have ${P.rk.dust})`);
  return out;
}
function rkAwaken() {
  const n = P.rk.awk; if (n >= 3) return; const chk = rkAwkCheck(n); if (chk.some(c => !c.ok)) { log('Awakening requirements not met.', 'warn'); return; }
  const R = AWK[n]; P.zeny -= R.zeny; for (const [id, q] of R.mats) removeItem(id, q); P.rk.dust -= R.dust || 0;
  P.rk.awk++; const sid = 'awk_' + famOf(P.job) + P.rk.awk; P.skills[sid] = 1;
  const sl = P.hotbar.findIndex(h => !h); if (sl >= 0) P.hotbar[sl] = { k: 'skill', id: sid };
  rkRefreshLook(); recalc(); P.hp = P.d.maxHp; P.sp = P.d.maxSp; G.flash = 1; sfx('lvl');
  addFx({ k: 'burst', x: pcenter()[0], y: pcenter()[1], n: 24, col: '#ffe070', r: 40, dur: 1200, seed: Array.from({ length: 24 }, rf) });
  log(`✦ AWAKENING ${['I', 'II', 'III'][P.rk.awk - 1]} — ${rkAwkTitle()}! New skill: ${SK[sid].n}. +3 Tree Points.`, 'lvl'); rkSave(); uiDirty();
}
function rkRefreshLook() { P.awkTrim = P.rk.awk ? ['#d4b030', '#40e0ff', '#ff80ff'][P.rk.awk - 1] : undefined; }
function renderAwaken() {
  const awk = P.rk.awk; let h = `<h3>Awakening Master</h3><p class="dim">ปลุกพลังอาชีพได้ 3 รอบ คงอาชีพเดิมแต่ได้สกิลใหม่ + พลังเพิ่ม + Tree Points</p>`;
  h += `<p>Class: <b>${JOBS[P.job].n}</b> · Awakening: <b>${awk}/3</b> ${awk ? '· <span style="color:#ffe070">' + rkAwkTitle() + '</span>' : ''}</p>`;
  h += '<div class="rkflow">' + ['Base', 'Awaken I', 'Awaken II', 'Awaken III'].map((t, i) => `<span class="${i <= awk ? 'on' : ''}">${t}</span>`).join('<i>▶</i>') + '</div>';
  AWK.forEach((R, i) => {
    const sid = 'awk_' + famOf(P.job) + (i + 1), s = SK[sid];
    h += `<div class="skrow"><div class="skn"><b>Awaken ${['I', 'II', 'III'][i]}</b> — ${AWK_TITLES[famOf(P.job)][i]}<br><span class="dim">+10% HP, +4% ATK/MATK, +2 all stats, +3 Tree Pts · Skill: <b>${s.n}</b> (${s.d.replace(/^Awaken [I]+: /, '')})</span>`;
    if (i === awk) h += '<br>' + rkAwkCheck(i).map(c => `<span style="color:${c.ok ? '#7f7' : '#f88'}">${c.ok ? '✔' : '✘'} ${c.t}</span>`).join('<br>');
    h += `</div>${i < awk ? '<span style="color:#7f7">Done</span>' : i === awk ? '<button data-awk="1">Awaken</button>' : '<span class="dim">Locked</span>'}</div>`;
  });
  const b = rkBody('rk_awk'); b.innerHTML = h; const bt = b.querySelector('[data-awk]'); if (bt) bt.onclick = () => { rkAwaken(); renderAwaken(); };
}

// ---------- passive skill tree ----------
const TREE_FAM = {
  m: { o: ['Sharpened Blade', 'atkPct', 2, 'Precision Strike', 'Brutality', 'Executioner'], t: ['Swordsmanship', 'Warrior Spirit'] },
  r: { o: ['Keen Arrows', 'atkPct', 2, 'Eagle Eye', 'Piercing Shot', 'Deadeye'], t: ['Hunter Instinct', 'Wind Whisper'] },
  g: { o: ['Arcane Power', 'matkPct', 3, 'Mind Focus', 'Spell Fury', 'Archmage Will'], t: ['Mana Well', 'Spell Echo'] },
  h: { o: ['Holy Power', 'matkPct', 2, 'Devotion', 'Divine Wrath', 'Saint Oath'], t: ['Grace', 'Soul Recovery'] },
};
function treeNodes() {
  const f = TREE_FAM[famOf(P.job)], atkKey = f.o[1], per = f.o[2];
  return [
    { id: 'core', n: 'Origin', x: 50, y: 50, max: 3, req: [], br: 'c', m: r => ({ str: r, agi: r, vit: r, int: r, dex: r, luk: r }), d: '+1 all stats per rank' },
    { id: 'o1', n: f.o[0], x: 32, y: 50, max: 5, req: ['core'], br: 'o', m: r => ({ [atkKey]: per * r }), d: `+${per}% ${atkKey === 'atkPct' ? 'ATK' : 'MATK'} per rank` },
    { id: 'o2', n: f.o[3], x: 18, y: 33, max: 5, req: ['o1'], br: 'o', m: r => ({ hit: 4 * r, crit: r }), d: '+4 HIT, +1 CRIT per rank' },
    { id: 'o3', n: f.o[4], x: 18, y: 67, max: 5, req: ['o1'], br: 'o', m: r => ({ [atkKey]: 3 * r }), d: `+3% ${atkKey === 'atkPct' ? 'ATK' : 'MATK'} per rank` },
    { id: 'o4', n: f.o[5], x: 5, y: 50, max: 1, req: ['o2', 'o3'], awk: 1, br: 'o', m: r => ({ crit: 10 * r, [atkKey]: 10 * r }), d: '+10 CRIT, +10% damage (Awaken I)' },
    { id: 'd1', n: 'Hardened', x: 68, y: 50, max: 5, req: ['core'], br: 'd', m: r => ({ defPct: 3 * r }), d: '+3% DEF per rank' },
    { id: 'd2', n: 'Vitality', x: 82, y: 33, max: 5, req: ['d1'], br: 'd', m: r => ({ maxHpPct: 3 * r }), d: '+3% Max HP per rank' },
    { id: 'd3', n: 'Warding', x: 82, y: 67, max: 5, req: ['d1'], br: 'd', m: r => ({ mdef: 3 * r }), d: '+3 MDEF per rank' },
    { id: 'd4', n: 'Bulwark', x: 95, y: 50, max: 1, req: ['d2', 'd3'], awk: 2, br: 'd', m: r => ({ maxHpPct: 10 * r, defPct: 10 * r }), d: '+10% HP & DEF (Awaken II)' },
    { id: 'u1', n: 'Swift Feet', x: 50, y: 72, max: 5, req: ['core'], br: 'u', m: r => ({ spdPct: 4 * r }), d: '+4% move speed per rank' },
    { id: 'u2', n: 'Evasion', x: 34, y: 86, max: 5, req: ['u1'], br: 'u', m: r => ({ flee: 5 * r }), d: '+5 FLEE per rank' },
    { id: 'u3', n: 'Pack Mule', x: 66, y: 86, max: 5, req: ['u1'], br: 'u', m: r => ({ weight: 150 * r, over: r }), d: '+150 weight, +1% sell price' },
    { id: 'u4', n: "Fortune's Favor", x: 50, y: 96, max: 1, req: ['u2', 'u3'], awk: 1, br: 'u', m: r => ({ luk: 5 * r, disc: 3 * r }), d: '+5 LUK, 3% shop discount (Awaken I)' },
    { id: 't1', n: f.t[0], x: 50, y: 28, max: 5, req: ['core'], br: 't', m: r => ({ maxSpPct: 4 * r }), d: '+4% Max SP per rank' },
    { id: 't2', n: f.t[1], x: 36, y: 13, max: 5, req: ['t1'], br: 't', m: r => ({ hpRegen: 20 * r }), d: '+20% HP regen per rank' },
    { id: 't3', n: 'Quick Hands', x: 64, y: 13, max: 5, req: ['t1'], br: 't', m: r => ({ haste: 2 * r }), d: '+2% attack speed per rank' },
    { id: 't4', n: 'Ascension', x: 50, y: 4, max: 1, req: ['t2', 't3'], awk: 3, br: 't', m: r => ({ str: 5 * r, agi: 5 * r, vit: 5 * r, int: 5 * r, dex: 5 * r, luk: 5 * r }), d: '+5 all stats (Awaken III)' },
  ];
}
const treeTotal = () => Math.max(0, Math.floor(P.baseLv / 2) - 4) + P.rk.awk * 3 + (P.rk.bonus || 0);
const treeUsed = () => Object.values(P.rk.tree).reduce((a, b) => a + b, 0);
let treeSel = null;
function treeCanAdd(n) { const t = P.rk.tree; if ((t[n.id] || 0) >= n.max) return 'Max rank'; if (treeUsed() >= treeTotal()) return 'No points'; if (n.awk && P.rk.awk < n.awk) return `Needs Awaken ${['I', 'II', 'III'][n.awk - 1]}`; if (n.req.length && !n.req.some(r => (t[r] || 0) > 0)) return 'Needs previous node'; return null; }
function treeAdd(id) { const n = treeNodes().find(x => x.id === id); const e = treeCanAdd(n); if (e) { log(e, 'warn'); return; } P.rk.tree[id] = (P.rk.tree[id] || 0) + 1; recalc(); uiDirty(); renderTree(); }
function treeSub(id) {
  const nodes = treeNodes(), t = P.rk.tree; if (!(t[id] > 0)) return;
  if (t[id] === 1 && nodes.some(n => n.req.includes(id) && (t[n.id] || 0) > 0 && !n.req.some(r => r !== id && (t[r] || 0) > 0))) { log('Other nodes depend on this one.', 'warn'); return; }
  t[id]--; if (!t[id]) delete t[id]; recalc(); uiDirty(); renderTree();
}
function renderTree() {
  const nodes = treeNodes(), t = P.rk.tree, left = treeTotal() - treeUsed(); const col = { c: '#e8d070', o: '#ff7a5a', d: '#6ab0ff', u: '#7ae07a', t: '#c88aff' };
  let lines = ''; for (const n of nodes) for (const r of n.req) { const a = nodes.find(x => x.id === r); const on = (t[n.id] || 0) > 0 && (t[r] || 0) > 0; lines += `<line x1="${a.x}" y1="${a.y}" x2="${n.x}" y2="${n.y}" stroke="${on ? col[n.br] : '#3a4268'}" stroke-width="${on ? .9 : .5}" />`; }
  let nh = ''; for (const n of nodes) { const r = t[n.id] || 0, e = treeCanAdd(n); const st = r >= n.max ? 'max' : r > 0 ? 'has' : e ? 'lock' : 'open'; nh += `<button class="rkn ${st} ${n.awk ? 'key' : ''}" data-n="${n.id}" style="left:${n.x}%;top:${n.y}%;--c:${col[n.br]}"><b>${r}/${n.max}</b></button><span class="rkl" style="left:${n.x}%;top:${n.y}%">${esc(n.n)}</span>`; }
  const sel = nodes.find(n => n.id === treeSel) || nodes[0]; const rk = t[sel.id] || 0; const err = treeCanAdd(sel);
  rkBody('rk_tree').innerHTML = `<div class="rkbar"><span>Tree Points: <b style="color:#ffe070">${left}</b> / ${treeTotal()}</span><span class="dim">Base Lv ÷2 − 4, +3 per Awakening</span><button id="tr_reset">Reset (${fmt(Math.max(1000, P.baseLv * 300))}z)</button></div>
  <div class="rktree"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>${nh}</div>
  <div class="rkdesc"><b style="color:${col[sel.br]}">${esc(sel.n)}</b> · rank ${rk}/${sel.max}<br>${sel.d} ${rk ? '· <span class="dim">now: ' + Object.entries(sel.m(rk)).map(([k, v]) => k + ' +' + v).join(', ') + '</span>' : ''}<br><button id="tr_add" ${err ? 'disabled' : ''}>+ Learn${err ? ' (' + err + ')' : ''}</button> <button id="tr_sub" ${rk ? '' : 'disabled'}>− Refund</button></div>`;
  const b = rkBody('rk_tree'); b.querySelectorAll('.rkn').forEach(x => { x.onclick = () => { treeSel = x.dataset.n; if (treeCanAdd(nodes.find(n => n.id === treeSel)) === null && x.dataset.dbl === '1') { } renderTree(); }; x.ondblclick = () => treeAdd(x.dataset.n); x.oncontextmenu = e => { e.preventDefault(); treeSub(x.dataset.n); }; });
  b.querySelector('#tr_add').onclick = () => treeAdd(sel.id); b.querySelector('#tr_sub').onclick = () => treeSub(sel.id);
  b.querySelector('#tr_reset').onclick = () => { const c = Math.max(1000, P.baseLv * 300); if (P.zeny < c) { log('Not enough zeny.', 'warn'); return; } P.zeny -= c; P.rk.tree = {}; recalc(); uiDirty(); renderTree(); };
}

// ---------- runes ----------
const RUNES = {
  flame: { n: 'Flame Rune', cat: 0, col: '#ff5a3c', ch: '火', m: t => ({ atkPct: 2 * t, str: t }), d: t => `+${2 * t}% ATK, +${t} STR` },
  frost: { n: 'Frost Rune', cat: 0, col: '#58c8ff', ch: '氷', m: t => ({ matkPct: 2 * t, int: t }), d: t => `+${2 * t}% MATK, +${t} INT` },
  stone: { n: 'Stone Rune', cat: 1, col: '#d8a860', ch: '岩', m: t => ({ defPct: 3 * t, maxHpPct: 2 * t }), d: t => `+${3 * t}% DEF, +${2 * t}% HP` },
  aegis: { n: 'Aegis Rune', cat: 1, col: '#78e078', ch: '盾', m: t => ({ mdef: 3 * t, vit: t }), d: t => `+${3 * t} MDEF, +${t} VIT` },
  gale: { n: 'Gale Rune', cat: 2, col: '#9af0d0', ch: '風', m: t => ({ flee: 4 * t, spdPct: 2 * t }), d: t => `+${4 * t} FLEE, +${2 * t}% speed` },
  lumen: { n: 'Lumen Rune', cat: 2, col: '#ffe878', ch: '光', m: t => ({ maxSpPct: 3 * t, hpRegen: 15 * t, dex: t }), d: t => `+${3 * t}% SP, +${15 * t}% regen, +${t} DEX` },
};
const CATN = ['Attack', 'Defense', 'Support'], TIERN = ['', 'Lesser', 'Common', 'Greater', 'Superior', 'Mythic'], TIERC = ['', '#b8b8b8', '#7ae07a', '#5aa8ff', '#c070ff', '#ffb040'];
const rkKey = (id, t) => id + ':' + t, rkParse = k => { const [id, t] = k.split(':'); return { id, t: +t, r: RUNES[id] }; };
const rkRuneName = k => { const z = rkParse(k); return `${TIERN[z.t]} ${z.r.n}`; };
function rkAddRune(id, t, n = 1) { const k = rkKey(id, t); P.rk.runes[k] = (P.rk.runes[k] || 0) + n; }
function rkRandRune(maxT) { const ids = Object.keys(RUNES); return [ids[(rf() * ids.length) | 0], Math.min(5, Math.max(1, maxT))]; }
function rkRuneMods() { const acc = {}; for (const k of P.rk.slots) { if (!k) continue; const z = rkParse(k); const m = z.r.m(z.t); for (const q in m) acc[q] = (acc[q] || 0) + m[q]; } return acc; }
let runeSel = null;
function renderRunes() {
  const R = P.rk; let slots = '';
  for (let i = 0; i < 6; i++) { const a = (-90 + i * 60) * Math.PI / 180, x = 50 + Math.cos(a) * 36, y = 50 + Math.sin(a) * 36, k = R.slots[i]; const z = k && rkParse(k); slots += `<button class="rkslot" data-s="${i}" style="left:${x}%;top:${y}%;border-color:${z ? TIERC[z.t] : '#444a70'};--c:${z ? z.r.col : '#445'}" title="${z ? rkRuneName(k) : CATN[i >> 1] + ' slot'}">${z ? `<b>${z.r.ch}</b><i>${TIERN[z.t][0]}${z.t}</i>` : `<span>${CATN[i >> 1][0]}</span>`}</button>`; }
  const bag = Object.entries(R.runes).filter(([, n]) => n > 0).sort((a, b) => a[0].localeCompare(b[0]));
  let bh = bag.length ? '' : '<p class="dim">ยังไม่มีรูน — มอนสเตอร์ มินิบอส และดันเจี้ยนสุ่มจะดรอปรูน</p>';
  for (const [k, n] of bag) { const z = rkParse(k); bh += `<div class="skrow"><div class="skn"><span class="rkdot" style="background:${z.r.col};border-color:${TIERC[z.t]}">${z.r.ch}</span> <b style="color:${TIERC[z.t]}">${rkRuneName(k)}</b> ×${n}<br><span class="dim">${CATN[z.r.cat]} · ${z.r.d(z.t)}</span></div><div class="rkact"><button data-rs="${k}">Socket</button><button data-rc="${k}" ${n >= 3 && z.t < 5 ? '' : 'disabled'}>3→1 ↑</button><button data-rd="${k}">Dismantle</button></div></div>`; }
  const mods = rkRuneMods();
  rkBody('rk_rune').innerHTML = `<div class="rkbar"><span>Rune Dust: <b style="color:#c8a0ff">${R.dust}</b></span><button id="ru_forge" ${R.dust >= 20 && P.zeny >= 1000 ? '' : 'disabled'}>Forge random rune (20 dust + 1,000z)</button></div>
  <div class="rkcircle"><div class="rkring"></div>${slots}<div class="rkcore">✦</div></div>
  <div class="rkdesc">${Object.keys(mods).length ? 'Active: ' + Object.entries(mods).map(([k, v]) => `${k} +${v}`).join(' · ') : 'No runes socketed. Slots: 2 Attack · 2 Defense · 2 Support'}<br><span class="dim">Select a rune in the bag → Socket. Click a slot to remove. Combine 3 same runes → next tier.</span></div>${bh}`;
  const b = rkBody('rk_rune');
  b.querySelectorAll('[data-s]').forEach(x => x.onclick = () => { const i = +x.dataset.s; const cur = R.slots[i]; if (cur) { rkAddRune(...cur.split(':'), 1); R.slots[i] = null; recalc(); renderRunes(); } else if (runeSel) { const z = rkParse(runeSel); if (z.r.cat !== i >> 1) { log(`${z.r.n} fits ${CATN[z.r.cat]} slots only.`, 'warn'); return; } if (!(R.runes[runeSel] > 0)) return; R.runes[runeSel]--; R.slots[i] = runeSel; recalc(); uiDirty(); renderRunes(); } });
  b.querySelectorAll('[data-rs]').forEach(x => x.onclick = () => { const k = x.dataset.rs; const z = rkParse(k); const free = R.slots.findIndex((s, i) => !s && (i >> 1) === z.r.cat); if (free >= 0) { R.runes[k]--; R.slots[free] = k; recalc(); uiDirty(); renderRunes(); } else { const i0 = z.r.cat * 2; const w = R.slots[i0], w2 = R.slots[i0 + 1]; const worst = (w && rkParse(w).t <= rkParse(w2 || w).t) ? i0 : i0 + 1; const old = R.slots[worst]; const [oi, ot] = old.split(':'); rkAddRune(oi, +ot, 1); R.runes[k]--; R.slots[worst] = k; recalc(); uiDirty(); renderRunes(); } runeSel = null; });
  b.querySelectorAll('[data-rc]').forEach(x => x.onclick = () => { const z = rkParse(x.dataset.rc); R.runes[x.dataset.rc] -= 3; rkAddRune(z.id, z.t + 1, 1); log(`Combined into ${rkRuneName(rkKey(z.id, z.t + 1))}!`, 'lvl'); sfx('lvl'); renderRunes(); });
  b.querySelectorAll('[data-rd]').forEach(x => x.onclick = () => { const z = rkParse(x.dataset.rd); R.runes[x.dataset.rd]--; const d = 2 * z.t * z.t; R.dust += d; log(`Dismantled → ${d} Rune Dust.`, 'sys'); renderRunes(); });
  const fg = b.querySelector('#ru_forge'); if (fg) fg.onclick = () => { R.dust -= 20; P.zeny -= 1000; const [id, t] = rkRandRune(rf() < .15 ? 3 : rf() < .5 ? 2 : 1); rkAddRune(id, t); log(`Forged ${rkRuneName(rkKey(id, t))}!`, 'lvl'); uiDirty(); renderRunes(); };
}
function rkRuneDrop(m) {
  const d = m.def, lv = d.lv; let chance = Math.min(9, .9 + lv * .05) * (G.map.def.rdBounty ? 2 : 1);
  if (d.mvp) chance = 100; else if (d.boss) chance = 45;
  if (rf() * 100 < chance) { const maxT = d.mvp ? 2 + (lv > 40) + (lv > 60) : lv < 15 ? 1 : lv < 30 ? 2 : lv < 45 ? 3 : 4; const tier = d.mvp ? Math.max(2, maxT - (rf() < .4 ? 1 : 0)) : Math.max(1, maxT - (rf() < .6 ? 1 : 0)); const [id] = rkRandRune(1); rkAddRune(id, tier); log(`◆ ${rkRuneName(rkKey(id, tier))} dropped!`, 'lvl'); }
  if (rf() * 100 < 10 + (d.mvp ? 90 : 0)) { const n = 1 + (rf() * (2 + lv / 15) | 0); P.rk.dust += n; floatText(...mpx(m), `+${n} Rune Dust`, '#c8a0ff', { size: 6 }); }
}

// ---------- mod aggregation ----------
const _collect = collectMods;
collectMods = function () {
  const acc = _collect(); if (!P.rk) return acc;
  const add = m => { for (const k in m) acc[k] = (acc[k] || 0) + m[k]; };
  const t = P.rk.tree; for (const n of treeNodes()) if (t[n.id]) add(n.m(t[n.id]));
  add(rkRuneMods());
  const a = P.rk.awk; if (a) add({ maxHpPct: 10 * a, atkPct: 4 * a, matkPct: 4 * a, str: 2 * a, agi: 2 * a, vit: 2 * a, int: 2 * a, dex: 2 * a, luk: 2 * a });
  const g = P.rk.guild; if (g) add({ maxHpPct: g.lv, atkPct: g.lv, matkPct: g.lv, def: g.lv * 2 });
  return acc;
};

// ---------- world map ----------
function rkVisitedOk(rm) { const v = P.rk.visited; return v[rm.id] || (rm.g > 0 && v[RK_MAPS[rm.g - 1].id]) || rm.g === 0; }
let wmRealm = 1;
function drawWorldMap(cv) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height; const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#2a3a6a'); sky.addColorStop(1, '#1c2c48'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const blob = (R, rx, ry) => { const cx = R.x / 100 * W, cy = R.y / 100 * H; const gr = g.createRadialGradient(cx, cy, 4, cx, cy, rx); gr.addColorStop(0, R.col + 'dd'); gr.addColorStop(.7, R.col + '66'); gr.addColorStop(1, R.col + '00'); g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.fill(); };
  g.strokeStyle = '#8890b8'; g.setLineDash([4, 4]); g.lineWidth = 1.5; g.beginPath(); const pts = [REALMS[0], REALMS[1], REALMS[2], REALMS[3]]; g.moveTo(REALMS[0].x / 100 * W, REALMS[0].y / 100 * H); for (const R of [REALMS[1], REALMS[2], REALMS[3]]) { g.moveTo(REALMS[0].x / 100 * W, REALMS[0].y / 100 * H); g.lineTo(R.x / 100 * W, R.y / 100 * H); } g.stroke(); g.setLineDash([]);
  blob(REALMS[0], W * .2, H * .22); blob(REALMS[1], W * .17, H * .2); blob(REALMS[2], W * .17, H * .18); blob(REALMS[3], W * .17, H * .2);
  for (const R of REALMS) { const cx = R.x / 100 * W, cy = R.y / 100 * H; g.fillStyle = R.id === wmRealm ? '#fff' : '#0008'; g.beginPath(); g.arc(cx, cy, R.id === wmRealm ? 9 : 7, 0, 7); g.fill(); g.fillStyle = R.col; g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fill(); g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#000a'; g.fillText(`${R.id}. ${R.n}`, cx + 1, cy - 14 + 1); g.fillStyle = '#fff'; g.fillText(`${R.id}. ${R.n}`, cx, cy - 14); g.font = '10px sans-serif'; g.fillStyle = '#dde'; g.fillText(`${R.en} · ${R.maps} maps · Lv ${R.lv[0]}-${R.lv[1]}`, cx, cy + 20); }
  const cur = rkMapInfo(G.map.id); if (cur) { const R = REALMS[cur.realm - 1]; g.fillStyle = '#ff0'; g.fillText('▼ You', R.x / 100 * W, R.y / 100 * H - 28); }
}
function renderWorld() {
  const R = REALMS[wmRealm - 1]; const maps = RK_MAPS.filter(m => m.realm === wmRealm);
  let h = `<canvas id="wm_cv" width="560" height="260"></canvas><div class="rkbar">${REALMS.map(r => `<button data-wr="${r.id}" class="${r.id === wmRealm ? 'on' : ''}" style="border-color:${r.col}">${r.id}. ${r.en}</button>`).join('')}</div>`;
  h += `<h4 style="color:${R.col}">${R.n} (${R.en}) — ${R.maps} maps, Lv ${R.lv[0]}-${R.lv[1]}</h4>`;
  const here = G.map.id; for (const m of maps) { const ok = rkVisitedOk(m), seen = P.rk.visited[m.id], cost = m.id === 'prontera' ? 0 : TELEPORT_COST[m.id]; h += `<div class="skrow"><div class="skn">${m.g + 1}. <b>${m.n}</b> <span class="dim">Lv ${Math.max(1, m.lv - 1)}-${m.lv + 2} ${seen ? '✔' : ok ? '' : '🔒'}</span></div>${here === m.id ? '<span style="color:#ff0">You are here</span>' : ok ? `<button data-wt="${m.id}" ${P.zeny >= cost && rkSafe() ? '' : 'disabled'}>${cost ? fmt(cost) + 'z' : 'Free'}</button>` : '<span class="dim">Locked</span>'}</div>`; }
  h += `<p class="dim">Teleport only from a town (safe map). Unlock maps by reaching them on foot; each map's gate leads to the next. Total: ${RK_MAPS.length} maps (14 + 10 + 10 + 10). Legacy zones remain via Kafra.</p>`;
  const b = rkBody('rk_world'); b.innerHTML = h; drawWorldMap(b.querySelector('#wm_cv'));
  b.querySelectorAll('[data-wr]').forEach(x => x.onclick = () => { wmRealm = +x.dataset.wr; renderWorld(); });
  b.querySelectorAll('[data-wt]').forEach(x => x.onclick = () => { const id = x.dataset.wt, cost = id === 'prontera' ? 0 : TELEPORT_COST[id]; if (P.zeny < cost) return; P.zeny -= cost; const mp = getMap(id); const pt = mp.spawnPoint || (() => { const p = mp.portals[0]; const [ix, iy] = inward(p.side); return [p.x + ix * 3, p.y + iy * 3]; })(); warpTo(id, pt[0], pt[1]); });
}

// ---------- hooks ----------
const _mkMap = mkMap;
mkMap = function (id) {
  const m = _mkMap(id); m.grade = m.def.grade || null;
  if (id === 'prontera') {
    const N = (id2, n, x, y, kind, look) => { let c = [x, y]; if (!m.walk(x, y) || m.block[m.I(x, y)]) { for (let r = 1; r < 4; r++) { let f = null; for (let dy = -r; dy <= r && !f; dy++) for (let dx = -r; dx <= r && !f; dx++) if (m.walk(x + dx, y + dy) && !m.deco[m.I(x + dx, y + dy)] && !m.npcDefs.some(q => q.x === x + dx && q.y === y + dy)) f = [x + dx, y + dy]; if (f) { c = f; break; } } } m.npcDefs.push({ id: id2, n, x: c[0], y: c[1], kind, look }); };
    N('awk', 'Awakening Master', 17, 14, 'roka:awk', { col: '#e8c040', col2: '#fff', hair: HAIRS[4], head: 'biretta', skin: SKINS[0] });
    N('tree', 'Sage of Paths', 29, 14, 'roka:tree', { col: '#6a4ac0', col2: '#e8d080', hair: HAIRS[6], head: 'wizhat' });
    N('rune', 'Runesmith Ilya', 15, 21, 'roka:rune', { col: '#3a8a9a', col2: '#f0e060', hair: HAIRS[5], head: 'hood' });
    N('market', 'Market Broker', 31, 21, 'roka:market', { col: '#a06a30', col2: '#f0d890', hair: HAIRS[2], head: 'hat' });
    N('rd', 'Dungeon Gatekeeper', 18, 25, 'roka:rd', { col: '#4a4a58', col2: '#c04040', hair: HAIRS[3], head: 'helm' });
    N('wb', 'World Boss Board', 28, 25, 'roka:wb', { col: '#802020', col2: '#f0b020', hair: HAIRS[0], head: 'plume' });
    N('pvp', 'Arena Master', 20, 28, 'roka:pvp', { col: '#c06020', col2: '#fff', hair: HAIRS[1], head: 'cap' });
    N('gvg', 'Guild Registrar', 26, 28, 'roka:gvg', { col: '#2a5ab0', col2: '#f0e0a0', hair: HAIRS[2], head: 'biretta' });
    N('wm', 'Cartographer', 23, 20, 'roka:world', { col: '#8a6a3a', col2: '#e8d8b0', hair: HAIRS[0], head: 'hat' });
  }
  return m;
};
const _openNpc = openNpc;
openNpc = function (n) { if (n.k && n.k.startsWith('roka:')) { rkOpenSys(n.k.slice(5)); return; } _openNpc(n); };
function rkOpenSys(k) {
  closeAll();
  const map = { awk: ['rk_awk', renderAwaken], tree: ['rk_tree', renderTree], rune: ['rk_rune', renderRunes], world: ['rk_world', renderWorld], market: ['rk_market', () => window.renderMarket && renderMarket()], rd: ['rk_rd', () => window.renderRD && renderRD()], wb: ['rk_wb', () => window.renderWB && renderWB()], pvp: ['rk_pvp', () => window.renderPvP && renderPvP()], gvg: ['rk_gvg', () => window.renderGvG && renderGvG()] };
  const e = map[k]; if (!e) return; if (document.getElementById(e[0]) && !document.getElementById(e[0]).classList.contains('hide') && !window.__rkForce) { document.getElementById(e[0]).classList.add('hide'); return; } rkOpen(e[0], e[1]);
}
const _warpTo = warpTo;
warpTo = function (id, x, y, from) {
  const prevDef = G.map && G.map.def;
  if (G.rk && G.rk.mode && !(MAPS[id] && MAPS[id].inst === G.rk.inst)) { if (window.rkLeaveMode) rkLeaveMode(); }
  _warpTo(id, x, y, from); P.rk.visited[id] = 1; if (window.rkAfterWarp) rkAfterWarp(); rkApplyMapLook();
};
function rkApplyMapLook() { const d = G.map.def; const el = document.getElementById('mapname'); if (el && rkMapInfo(G.map.id)) { const R = REALMS[rkMapInfo(G.map.id).realm - 1]; el.innerHTML = `<span style="color:${R.col}">${R.en}</span> · ${G.map.n}${d.lvl ? ' (Lv ' + d.lvl + ')' : ''}`; } }
const _kill = killMon;
killMon = function (m) { if (m.dead) return; _kill(m); try { rkOnKill(m); } catch (e) { console.error(e); } };
function rkOnKill(m) {
  if (m.def.pvp || m.def.noRune) { if (window.rkOnKillMode) rkOnKillMode(m); return; }
  rkRuneDrop(m);
  if (window.rkOnKillMode) rkOnKillMode(m);
}
const _startGame = startGame;
startGame = function (p, fresh) { P = p; rkInit(); const job = window.__rkNewClass; window.__rkNewClass = null; _startGame(p, fresh); rkInit(); if (fresh && job) rkApplyClass(job); rkRefreshLook(); recalc(); rkBuild(); };
const _newCharOnclick = null;
const _drawPlayerBase = drawPlayer;
drawPlayer = function (P2, camx, camy) {
  const a = P.rk && P.rk.awk; if (a) {
    const [px, py] = actorPx(P2), cx = px + 8 - camx, cy = py + 14 - camy, t = G.time / 1000; const col = ['255,224,112', '64,224,255', '255,128,255'][a - 1];
    ctx.save(); const gr = ctx.createRadialGradient(cx, cy, 2, cx, cy, 16 + a * 3); gr.addColorStop(0, `rgba(${col},.45)`); gr.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(cx, cy, 17 + a * 3, 7 + a, 0, 0, 7); ctx.fill();
    for (let i = 0; i < a * 2; i++) { const ph = (t * .7 + i / (a * 2)) % 1; ctx.fillStyle = `rgba(${col},${1 - ph})`; ctx.fillRect(Math.round(cx + Math.sin(i * 2.4 + t) * 9), Math.round(cy - ph * 26), 1, 1); }
    ctx.restore();
  }
  _drawPlayerBase(P2, camx, camy);
  // footstep dust
  if (P2.moving && P2._dustX !== P2.x + ',' + P2.y) { P2._dustX = P2.x + ',' + P2.y; const m = G.map; if (m.type !== 'cave' && m.tiles[m.I(P2.x, P2.y)] !== TL.WATER) addFx({ k: 'burst', x: px16(P2)[0] + 8, y: px16(P2)[1] + 15, n: 4, col: m.type === 'town' ? '#b8b0a0' : '#a89870', r: 4, dur: 320, seed: Array.from({ length: 4 }, rf) }); }
};
const px16 = a => actorPx(a);
// post-render grading + vignette
const _render = render;
render = function () {
  _render(); const m = G.map; if (!m || !ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0); const W = cv.width, H = cv.height;
  if (m.grade) { ctx.fillStyle = m.grade; ctx.fillRect(0, 0, W, H); }
  const gr = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .42, W / 2, H / 2, Math.max(W, H) * .78); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,10,.38)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
};
// monster look: tint ("look~deg") + AI-player sprites + soft shadows
const _monSprite = monSprite;
monSprite = function (look) {
  const k = String(look); const i = k.indexOf('~'); if (i < 0) return _monSprite(look);
  if (monCache[k]) return monCache[k]; const base = _monSprite(k.slice(0, i)); const c = document.createElement('canvas'); c.width = base.width; c.height = base.height; const g = c.getContext('2d'); g.filter = `hue-rotate(${+k.slice(i + 1)}deg) saturate(1.15)`; g.drawImage(base, 0, 0); return monCache[k] = c;
};
const _drawMonster = drawMonster;
drawMonster = function (a, camx, camy) {
  const d = a.def, [px, py] = actorPx(a);
  if (!a.dead || G.time - a.deadAt < 600) { ctx.save(); ctx.globalAlpha = a.dead ? .15 : .26; ctx.fillStyle = '#000'; const sw = d.size === 'large' ? 9 : d.size === 'small' ? 5 : 7; ctx.beginPath(); ctx.ellipse(px + 8 - camx, py + 15 - camy, sw, sw * .38, 0, 0, 7); ctx.fill(); ctx.restore(); }
  if (!d.pc) return _drawMonster(a, camx, camy);
  const dirv = [[0, 1], [-1, 0], [1, 0], [0, -1]][a.dir | 0] || [0, 1];
  let anim = 'idle'; if (a.moving) { anim = 'walk' + ((((a.x + a.y) & 1) ? 2 : 0) + ((a.mt || 0) / (a.moveDur || 1) < .5 ? 0 : 1)); } if (a.atkT && a.atkT > G.time) anim = 'atk1'; if (a.casting) anim = 'cast0';
  const spr = charSprite(Object.assign({ dir: a.dir | 0, anim }, d.pc));
  let sx = q(px - 4 - camx), sy = q(py - 16 - camy - (a.moving ? Math.abs(Math.sin(G.time / 90)) : 0));
  ctx.save(); if (a.dead) ctx.globalAlpha = Math.max(0, 1 - (G.time - a.deadAt) / 600); if (a.flashT > G.time) ctx.filter = 'brightness(2.2)'; ctx.drawImage(spr, sx, sy); ctx.restore();
  if (!a.dead) { textOut(d.n, px + 8 - camx, py - 18 - camy, d.team === 'enemy' ? '#ff8a8a' : '#9fe', 'center', 7); }
  return [sx, sy, spr];
};

// ---------- zoom ----------
function rkZoom(d) {
  G.zoom = clamp((G.zoom | 0) + d, -1, 4); try { localStorage.setItem('ro2d_zoom', G.zoom); } catch (e) { } resizeRender(); rkShowZoom();
}
function rkShowZoom() { let z = document.getElementById('zoomind'); if (!z) { z = document.createElement('div'); z.id = 'zoomind'; document.getElementById('game').appendChild(z); } z.textContent = `🔍 ${VS}×  (ล้อเมาส์ / + − / บีบนิ้ว)`; z.classList.add('show'); clearTimeout(rkShowZoom.t); rkShowZoom.t = setTimeout(() => z.classList.remove('show'), 1200); }

// ---------- hub, keys, UI build ----------
function renderHub() {
  const tiles = [['world', '🗺', 'World Map', 'Y'], ['awk', '✦', 'Awakening', ''], ['tree', '🌳', 'Skill Tree', 'U'], ['rune', '◆', 'Runes', 'N'], ['market', '⚖', 'Trade Market', 'B'], ['rd', '🌀', 'Random Dungeon', ''], ['wb', '🐉', 'World Boss', ''], ['pvp', '⚔', 'PvP / Arena', ''], ['gvg', '🏰', 'Guild War', '']];
  rkBody('rk_hub').innerHTML = `<div class="rkhub">${tiles.map(t => `<button data-h="${t[0]}"><span>${t[1]}</span>${t[2]}${t[3] ? ' <i>(' + t[3] + ')</i>' : ''}</button>`).join('')}</div><div class="rkhub" style="margin-top:8px">${[['statwin', 'Stats (C)'], ['invwin', 'Items (I)'], ['skillwin', 'Skills (K)'], ['questwin', 'Quests (Q)'], ['autowin', 'Auto Farm (T/G)'], ['helpwin', 'Help (H)']].map(t => `<button data-w="${t[0]}">${t[1]}</button>`).join('')}<button data-w="save">Save</button></div><p class="dim">Zoom: wheel / + − / pinch · Chat: Enter, /help</p>`;
  rkBody('rk_hub').querySelectorAll('[data-w]').forEach(b => b.onclick = () => { document.getElementById('rk_hub').classList.add('hide'); if (b.dataset.w === 'save') saveGame(); else toggleWin(b.dataset.w, true); });
  rkBody('rk_hub').querySelectorAll('[data-h]').forEach(b => b.onclick = () => { window.__rkForce = true; rkOpenSys(b.dataset.h); window.__rkForce = false; });
}
function rkBuild() {
  if (rkBuild.done) return; rkBuild.done = true;
  rkWin('rk_hub', 'ROKA Menu', 'left:50%;top:50%;transform:translate(-50%,-50%);width:420px');
  rkWin('rk_awk', 'Awakening', 'left:50%;top:50%;transform:translate(-50%,-50%);width:520px');
  rkWin('rk_tree', 'Passive Skill Tree', 'left:50%;top:50%;transform:translate(-50%,-50%);width:620px');
  rkWin('rk_rune', 'Rune System', 'left:50%;top:50%;transform:translate(-50%,-50%);width:560px');
  rkWin('rk_world', 'World Map — 4 Realms · 44 Maps', 'left:50%;top:50%;transform:translate(-50%,-50%);width:600px');
  const menu = document.getElementById('menu'); const mk = (id, t, fn) => { const b = document.createElement('button'); b.id = id; b.textContent = t; b.onclick = fn; menu.insertBefore(b, menu.firstChild); };
  mk('btnmap', 'Map', () => { window.__rkForce = true; rkOpenSys('world'); window.__rkForce = false; }); mk('btnroka', 'ROKA', () => rkOpen('rk_hub', renderHub));
  window.addEventListener('keydown', e => {
    if (!P || e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); window.__rkForce = true;
    if (k === 'o') { const w = document.getElementById('rk_hub'); if (w.classList.contains('hide')) rkOpen('rk_hub', renderHub); else w.classList.add('hide'); }
    else if (k === 'y') rkOpenSys('world'); else if (k === 'u') rkOpenSys('tree'); else if (k === 'n') rkOpenSys('rune'); else if (k === 'b') rkOpenSys('market');
    else if (k === '+' || k === '=') rkZoom(1); else if (k === '-' || k === '_') rkZoom(-1);
    window.__rkForce = false;
  });
  cv.addEventListener('wheel', e => { e.preventDefault(); rkZoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
  rkTouch(); if (window.rkBuild2) rkBuild2();
}
function rkTouch() {
  const coarse = (window.matchMedia && matchMedia('(pointer:coarse)').matches) || 'ontouchstart' in window || /[?&]touch/.test(location.search); if (!coarse) return;
  document.body.classList.add('touch'); const g = document.getElementById('game');
  const stick = document.createElement('div'); stick.id = 'stick'; stick.innerHTML = '<div id="knob"></div>'; g.appendChild(stick);
  const btns = document.createElement('div'); btns.id = 'tbtns'; btns.innerHTML = '<button id="tb_atk">⚔</button><button id="tb_auto">AUTO</button><button id="tb_menu">☰</button><button id="tb_zi">＋</button><button id="tb_zo">－</button>'; g.appendChild(btns);
  document.getElementById('tb_atk').onclick = () => { let b = null, bd = 99; for (const m of G.mons) { if (m.dead) continue; const dd = dist(m.x, m.y, P.x, P.y); if (dd < bd && dd < 12) { bd = dd; b = m; } } if (b) { P.target = b; P.path = []; } };
  document.getElementById('tb_auto').onclick = () => toggleAuto(); document.getElementById('tb_menu').onclick = () => rkOpen('rk_hub', renderHub);
  document.getElementById('tb_zi').onclick = () => rkZoom(1); document.getElementById('tb_zo').onclick = () => rkZoom(-1);
  const knob = document.getElementById('knob'); let id = null, cx = 0, cy = 0;
  const setKeys = (dx, dy) => { keys['a'] = dx < -.35; keys['d'] = dx > .35; keys['w'] = dy < -.35; keys['s'] = dy > .35; };
  const upd = t => { const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; let dx = (t.clientX - cx) / (r.width / 2), dy = (t.clientY - cy) / (r.height / 2); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } knob.style.transform = `translate(${dx * 28}px,${dy * 28}px)`; setKeys(dx, dy); };
  stick.addEventListener('touchstart', e => { e.preventDefault(); id = e.changedTouches[0].identifier; upd(e.changedTouches[0]); }, { passive: false });
  stick.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === id) upd(t); }, { passive: false });
  const end = e => { for (const t of e.changedTouches) if (t.identifier === id) { id = null; knob.style.transform = ''; setKeys(0, 0); } };
  stick.addEventListener('touchend', end); stick.addEventListener('touchcancel', end);
  // pinch zoom on canvas
  let pd = 0; cv.addEventListener('touchstart', e => { if (e.touches.length === 2) pd = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }, { passive: true });
  cv.addEventListener('touchmove', e => { if (e.touches.length === 2 && pd) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); if (Math.abs(d - pd) > 60) { rkZoom(d > pd ? 1 : -1); pd = d; } } }, { passive: true });
  cv.addEventListener('touchend', () => { pd = 0; }, { passive: true });
}

// CSS for this layer
(function () {
  const s = document.createElement('style'); s.textContent = `
#clspick{margin:6px 0}.tbox{max-height:98vh;overflow:auto}.tbox .clb{width:78px;margin:0;padding:3px 2px}.tbox #clspick .cl-g{gap:3px}.tbox .clb canvas{width:36px;height:48px}.cl-t{font-size:12px;color:#9cf;margin-bottom:3px}.cl-g{display:flex;gap:4px;flex-wrap:wrap;justify-content:center}
.clb{width:84px;padding:4px 2px;text-align:center;font-size:10px;display:flex;flex-direction:column;align-items:center;gap:2px;line-height:1.15}.clb canvas{width:48px;height:64px;image-rendering:pixelated}
.clb.on{background:#4a5aa8;border-color:#ffe070}.clb.lock{opacity:.55;filter:grayscale(.6);cursor:not-allowed}.clb i{color:#e8a0ff}
.rkbar{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:6px}.rkbar button.on{background:#4a5aa8}
.rkflow{display:flex;align-items:center;gap:6px;margin:6px 0;flex-wrap:wrap}.rkflow span{padding:2px 8px;border:1px solid #444a70;border-radius:10px;font-size:12px;color:#889}.rkflow span.on{color:#ffe070;border-color:#ffe070;background:#3a3010}.rkflow i{color:#667;font-style:normal}
.rktree{position:relative;width:100%;aspect-ratio:16/9;background:radial-gradient(circle at 50% 50%,#252c58,#141830);border:1px solid #333a66;border-radius:4px;overflow:hidden}
.rktree svg{position:absolute;inset:0;width:100%;height:100%}.rkn{position:absolute;transform:translate(-50%,-50%);width:38px;height:38px;border-radius:50%;padding:0;border:2px solid #3a4268;background:#181c38;color:#889;font-size:10px}
.rkn b{font-size:10px}.rkn.open{border-color:var(--c);color:#fff;box-shadow:0 0 8px var(--c)}.rkn.has{border-color:var(--c);background:#2a3060;color:#fff}.rkn.max{background:var(--c);color:#111}.rkn.key{border-radius:6px;transform:translate(-50%,-50%) rotate(45deg)}.rkn.key b{display:inline-block;transform:rotate(-45deg)}
.rkl{position:absolute;transform:translate(-50%,24px);font-size:9px;color:#aab;white-space:nowrap;pointer-events:none;text-shadow:0 1px 2px #000}
.rkdesc{margin:6px 0;padding:6px;background:#1a1f3c;border:1px solid #333a66;border-radius:3px;min-height:40px;font-size:12px}
.rkcircle{position:relative;width:260px;height:260px;margin:4px auto}.rkring{position:absolute;inset:14%;border:2px dashed #4a5aa8;border-radius:50%;box-shadow:0 0 18px #4a5aa855 inset}.rkcore{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:30px;color:#ffe070;text-shadow:0 0 12px #ffb000}
.rkslot{position:absolute;transform:translate(-50%,-50%);width:50px;height:50px;border-radius:50%;border:2px solid #444a70;background:radial-gradient(circle,var(--c),#10142a 85%);padding:0;color:#fff;font-size:20px}.rkslot b{font-size:20px;text-shadow:0 0 6px #000}.rkslot i{position:absolute;bottom:-1px;right:2px;font-size:9px;font-style:normal}.rkslot span{font-size:11px;color:#778}
.rkdot{display:inline-block;width:18px;height:18px;border-radius:50%;border:2px solid;text-align:center;line-height:15px;font-size:11px;color:#fff}.rkact{display:flex;gap:3px}
.rkhub{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.rkhub button{padding:10px 4px;text-align:center}.rkhub span{display:block;font-size:22px}.rkhub i{color:#889;font-style:normal}
#wm_cv{width:100%;border:1px solid #333a66;border-radius:4px;margin-bottom:6px}
#zoomind{position:fixed;left:50%;top:14px;transform:translateX(-50%);background:#000b;color:#fff;padding:3px 10px;border-radius:12px;font-size:12px;opacity:0;transition:opacity .25s;pointer-events:none;z-index:90}#zoomind.show{opacity:1}
#rkbanner{position:fixed;left:50%;top:44px;transform:translateX(-50%);background:#100a1cdd;border:1px solid #e0a030;color:#ffe9b0;padding:4px 14px;border-radius:4px;font-size:13px;z-index:30;text-align:center;pointer-events:none}
.rkmk td,.rkmk th{padding:2px 5px;border-bottom:1px solid #2a3050;font-size:12px;text-align:left}.rkmk table{width:100%;border-collapse:collapse}
#stick{position:fixed;left:18px;bottom:96px;width:120px;height:120px;border-radius:50%;background:#ffffff18;border:2px solid #ffffff44;z-index:25;touch-action:none}#knob{position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-22px;border-radius:50%;background:#ffffff66}
#tbtns{position:fixed;right:12px;bottom:92px;display:grid;grid-template-columns:repeat(2,52px);gap:8px;z-index:25}#tbtns button{height:52px;border-radius:50%;font-size:18px;background:#2c3560cc}
body.touch #hotbar{bottom:4px}body.touch #logbox{display:none}body.touch #menu{display:none}body.touch #tbtns{bottom:10px}
@media (max-width:820px){.win{left:2vw!important;right:auto!important;width:96vw!important;max-width:96vw;top:5vh!important;transform:none!important}.win .bd{max-height:78vh}#status{transform:scale(.85);transform-origin:top left}#mapbox{transform:scale(.8);transform-origin:top right}#menu{max-width:60vw;flex-wrap:wrap}.rkslot{width:44px;height:44px}.rkn{width:32px;height:32px}.rkl{font-size:8px}}
`; document.head.appendChild(s);
})();
// init zoom + class picker when DOM is ready (scripts are at end of body)
(function () { try { G.zoom = +localStorage.getItem('ro2d_zoom') || 0; } catch (e) { G.zoom = 0; } try { resizeRender && cv && resizeRender(); } catch (e) { } })();

window.addEventListener('load', () => {
  rkClassPicker();
  document.getElementById('newgame').onclick = () => { const nm = (document.getElementById('pname').value || 'Hero').trim().slice(0, 12) || 'Hero'; const p = newPlayer(nm, selHair, selSkin); window.__rkNewClass = window.selJob; startGame(p, true); };
});
