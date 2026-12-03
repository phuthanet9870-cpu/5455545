'use strict';
// ===================== ROKA ONLINE layer (part 2) =====================
// Trade Market, Random Dungeon, World Bosses, PvP / Arena, Guild + Guild War.
// Other "players" are simulated (this is an offline single-player build).

const fmtT = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const pick = a => a[(rf() * a.length) | 0];
function rkGo(id) { const mp = getMap(id); const pt = mp.spawnPoint || (() => { const p = mp.portals[0]; const [ix, iy] = inward(p.side); return [p.x + ix * 3, p.y + iy * 3]; })(); warpTo(id, pt[0], pt[1]); }
function needTown() { if (!rkSafe()) { log('Go to a town (safe map) first.', 'warn'); return true; } if (P.dead) return true; return false; }
function rkBanner(t) { let b = document.getElementById('rkbanner'); if (!b) { b = document.createElement('div'); b.id = 'rkbanner'; document.getElementById('game').appendChild(b); } if (!t) { b.style.display = 'none'; return; } b.style.display = 'block'; b.innerHTML = t; }
function rkTown() { warpTo('prontera', 23, 31); }
function giveRunes(n, minT, maxT) { for (let i = 0; i < n; i++) { const [id] = rkRandRune(1); const t = minT + ((rf() * (maxT - minT + 1)) | 0); rkAddRune(id, t); log(`◆ Reward: ${rkRuneName(rkKey(id, t))}`, 'lvl'); } }

// ---------- TRADE MARKET ----------
const MK_KEY = 'ro2d_market'; let MK = null, mkTab = 'browse', mkQ = '', mkType = 'all', mkSort = 'price';
const SELLERS = ['Aria', 'Bram', 'Cyra', 'Dax', 'Eira', 'Finn', 'Gale', 'Hana', 'Ivor', 'Juno', 'Kai', 'Luna', 'Milo', 'Nova', 'Orin', 'Pia', 'Quin', 'Rex', 'Sana', 'Tor'];
function mkLoad() { try { MK = JSON.parse(localStorage.getItem(MK_KEY)); } catch (e) { MK = null; } if (!MK || !MK.npc) MK = { npc: [], mine: [], earn: 0, gen: 0, uid: 1 }; }
function mkSave() { try { localStorage.setItem(MK_KEY, JSON.stringify(MK)); } catch (e) { } }
function mkBase(l) { if (l.k === 'r') { const t = +l.key.split(':')[1]; return 800 * Math.pow(3, t - 1); } const d = ITEMS[l.id]; let p = d.price || (d.type === 'card' || /card$/.test(l.id) ? 25000 : 80); if (l.ref) p *= 1 + l.ref * .35; if (l.cards && l.cards.length) p += 15000 * l.cards.length; return Math.max(5, Math.round(p)); }
function mkName(l) { if (l.k === 'r') return rkRuneName(l.key); const n = itemName({ id: l.id, ref: l.ref, cards: l.cards || [] }); return n; }
function mkType_(l) { if (l.k === 'r') return 'rune'; const d = ITEMS[l.id]; if (d.type === 'equip') return 'equip'; if (/card$/.test(l.id) || d.type === 'card') return 'card'; return d.type === 'use' ? 'use' : 'etc'; }
const mkTrend = key => { let h = 0; const s = key + ((Date.now() / 3600000) | 0); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return .85 + ((h >>> 0) % 400) / 1000; };
function mkRefresh() {
  if (MK.npc.length >= 40 && Date.now() - MK.gen < 20 * 60000) return; MK.gen = Date.now(); MK.npc = [];
  const ids = Object.keys(ITEMS).filter(k => ITEMS[k].price > 0 || /card$/.test(k)); const out = [];
  for (let i = 0; i < 70; i++) {
    let l; if (rf() < .18) { const [id] = rkRandRune(1); const t = rf() < .6 ? 1 : rf() < .6 ? 2 : rf() < .6 ? 3 : 4; l = { k: 'r', key: rkKey(id, t), qty: 1 + ((rf() * 3) | 0) }; }
    else { const id = pick(ids), d = ITEMS[id]; l = { k: 'i', id, qty: d.type === 'equip' ? 1 : 1 + ((rf() * (d.price < 100 ? 40 : d.price < 1000 ? 12 : 4)) | 0) }; if (d.type === 'equip') { l.ref = rf() < .25 ? 1 + ((rf() * 6) | 0) : 0; l.cards = []; } }
    const tr = mkTrend(l.k === 'r' ? l.key : l.id); l.unit = Math.max(1, Math.round(mkBase(l) * tr * (.9 + rf() * .9))); l.seller = pick(SELLERS) + rnd(10, 99); l.uid = MK.uid++; out.push(l);
  }
  MK.npc = out; mkSave();
}
function mkSim() {
  let sold = 0, now = Date.now(); for (let i = MK.mine.length - 1; i >= 0; i--) {
    const l = MK.mine[i], minutes = Math.min(720, (now - (l.sim || l.t || now)) / 60000); l.sim = now; if (minutes <= 0) continue; const ratio = l.unit / (mkBase(l) * mkTrend(l.k === 'r' ? l.key : l.id)); const p = ratio <= .9 ? .5 : ratio <= 1.2 ? .22 : ratio <= 1.6 ? .07 : ratio <= 2.3 ? .015 : 0; const pm = 1 - Math.pow(1 - p, minutes);
    if (rf() < pm) { const gain = Math.floor(l.unit * l.qty * .95); MK.earn += gain; MK.mine.splice(i, 1); sold++; log(`⚖ Market: ${mkName(l)} ×${l.qty} sold for ${fmt(gain)}z (after 5% tax)`, 'lvl'); }
  }
  mkSave(); if (sold && rkVisible('rk_market')) renderMarket();
}
function mkBuy(uid, n) {
  const l = MK.npc.find(x => x.uid === uid); if (!l) return; n = clamp(n, 1, l.qty); const cost = l.unit * n; if (P.zeny < cost) { log('Not enough zeny.', 'warn'); return; }
  P.zeny -= cost; if (l.k === 'r') rkAddRune(...l.key.split(':').map((v, i) => i ? +v : v), n); else if (ITEMS[l.id].type === 'equip') { for (let i = 0; i < n; i++) addItem(l.id, 1, { ref: l.ref || 0, cards: [] }); } else addItem(l.id, n);
  l.qty -= n; if (l.qty <= 0) MK.npc.splice(MK.npc.indexOf(l), 1); mkSave(); log(`Bought ${mkName(l)} ×${n} for ${fmt(cost)}z`, 'sys'); sfx('buy'); uiDirty(); renderMarket();
}
function mkList(idx, unit, qty) {
  const it = P.inv[idx]; if (!it) return; const d = ITEMS[it.id]; const st = d.type !== 'equip'; qty = st ? clamp(qty | 0, 1, it.qty) : 1; unit = Math.max(1, unit | 0);
  const fee = Math.max(1, Math.floor(unit * qty * .02)); if (P.zeny < fee) { log(`Listing fee ${fmt(fee)}z needed.`, 'warn'); return; }
  if (MK.mine.length >= 12) { log('You can list up to 12 items.', 'warn'); return; }
  P.zeny -= fee; let l; if (st) { removeItem(it.id, qty); l = { k: 'i', id: it.id, qty }; } else { P.inv.splice(idx, 1); l = { k: 'i', id: it.id, qty: 1, ref: it.ref || 0, cards: it.cards || [] }; recalcWeightOnly(); }
  l.unit = unit; l.t = Date.now(); l.uid = MK.uid++; MK.mine.push(l); mkSave(); log(`Listed ${mkName(l)} ×${l.qty} @ ${fmt(unit)}z (fee ${fmt(fee)}z)`, 'sys'); uiDirty(); renderMarket();
}
function mkListRune(key, unit) {
  if (!(P.rk.runes[key] > 0)) return; unit = Math.max(1, unit | 0); const fee = Math.max(1, Math.floor(unit * .02)); if (P.zeny < fee || MK.mine.length >= 12) return; P.zeny -= fee; P.rk.runes[key]--;
  MK.mine.push({ k: 'r', key, qty: 1, unit, t: Date.now(), uid: MK.uid++ }); mkSave(); uiDirty(); renderMarket();
}
function mkCancel(uid) { const i = MK.mine.findIndex(x => x.uid === uid); if (i < 0) return; const l = MK.mine.splice(i, 1)[0]; if (l.k === 'r') rkAddRune(...l.key.split(':').map((v, j) => j ? +v : v), l.qty); else if (ITEMS[l.id].type === 'equip') addItem(l.id, 1, { ref: l.ref || 0, cards: l.cards || [] }); else addItem(l.id, l.qty); mkSave(); uiDirty(); renderMarket(); }
function renderMarket() {
  if (!MK) { mkLoad(); } mkRefresh(); const b = rkBody('rk_market');
  const tabs = ['browse', 'sell', 'mine'].map(t => `<button data-mt="${t}" class="${mkTab === t ? 'on' : ''}">${{ browse: 'Browse', sell: 'Sell', mine: `My listings (${MK.mine.length})` }[t]}</button>`).join('');
  let h = `<div class="rkbar"><span>${tabs}</span><span>Zeny: <b>${fmt(P.zeny)}</b>${MK.earn ? ` · <button id="mk_col">Collect ${fmt(MK.earn)}z</button>` : ''}</span></div>`;
  if (mkTab === 'browse') {
    h += `<div class="rkbar"><input id="mk_q" placeholder="Search item…" value="${esc(mkQ)}" style="flex:1;min-width:90px"><select id="mk_t">${['all', 'equip', 'use', 'etc', 'card', 'rune'].map(t => `<option ${t === mkType ? 'selected' : ''}>${t}</option>`).join('')}</select><select id="mk_s">${['price', 'name', 'newest'].map(t => `<option ${t === mkSort ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
    let rows = MK.npc.filter(l => (mkType === 'all' || mkType_(l) === mkType) && (!mkQ || mkName(l).toLowerCase().includes(mkQ.toLowerCase())));
    rows.sort((a, b) => mkSort === 'price' ? a.unit - b.unit : mkSort === 'name' ? mkName(a).localeCompare(mkName(b)) : b.uid - a.uid);
    h += `<div class="rkmk"><table><tr><th>Item</th><th>Qty</th><th>Price</th><th>Seller</th><th></th></tr>${rows.slice(0, 60).map(l => { const tr = l.unit / mkBase(l); return `<tr><td>${l.k === 'i' ? `<img src="${iconURL(l.id)}" width="16" height="16" style="image-rendering:pixelated;vertical-align:middle"> ` : '◆ '}${esc(mkName(l))}</td><td>${l.qty}</td><td style="color:${tr < 1 ? '#7f7' : tr > 1.5 ? '#f98' : '#fff'}">${fmt(l.unit)}z</td><td class="dim">${l.seller}</td><td><button data-b="${l.uid}" ${P.zeny >= l.unit ? '' : 'disabled'}>Buy</button>${l.qty > 1 ? ` <button data-ba="${l.uid}" ${P.zeny >= l.unit ? '' : 'disabled'}>All</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="5" class="dim">No listings match.</td></tr>'}</table></div>`;
  } else if (mkTab === 'sell') {
    h += '<p class="dim">Listing fee 2%, sale tax 5%. Other players buy within minutes if the price is fair (≤ ~1.2× market). Equipped items are not listed.</p><div class="rkmk"><table><tr><th>Item</th><th>Qty</th><th>Unit price</th><th></th></tr>';
    P.inv.forEach((it, i) => { const d = ITEMS[it.id]; const l = { k: 'i', id: it.id, ref: it.ref, cards: it.cards }; const sug = Math.round(mkBase(l) * mkTrend(it.id)); h += `<tr><td>${esc(itemName(it))}</td><td>${it.qty || 1}</td><td><input type="number" min="1" value="${sug}" id="mkp${i}" style="width:84px"></td><td>${d.type !== 'equip' && it.qty > 1 ? `<input type="number" min="1" max="${it.qty}" value="${it.qty}" id="mkq${i}" style="width:48px"> ` : ''}<button data-l="${i}">List</button></td></tr>`; });
    for (const [k, n] of Object.entries(P.rk.runes)) if (n > 0) h += `<tr><td>◆ ${rkRuneName(k)}</td><td>${n}</td><td><input type="number" min="1" value="${Math.round(mkBase({ k: 'r', key: k }))}" id="mkr_${k.replace(':', '_')}" style="width:84px"></td><td><button data-lr="${k}">List 1</button></td></tr>`;
    h += '</table></div>';
  } else {
    h += `<div class="rkmk"><table><tr><th>Item</th><th>Qty</th><th>Price</th><th>Listed</th><th></th></tr>${MK.mine.map(l => `<tr><td>${esc(mkName(l))}</td><td>${l.qty}</td><td>${fmt(l.unit)}z</td><td class="dim">${fmtT(Date.now() - l.t)} ago</td><td><button data-c="${l.uid}">Cancel</button></td></tr>`).join('') || '<tr><td colspan="5" class="dim">Nothing listed.</td></tr>'}</table></div>`;
  }
  b.innerHTML = h;
  b.querySelectorAll('[data-mt]').forEach(x => x.onclick = () => { mkTab = x.dataset.mt; renderMarket(); });
  const q = b.querySelector('#mk_q'); if (q) { q.oninput = () => { mkQ = q.value; const pos = q.selectionStart; renderMarket(); const q2 = rkBody('rk_market').querySelector('#mk_q'); q2.focus(); q2.setSelectionRange(pos, pos); }; b.querySelector('#mk_t').onchange = e => { mkType = e.target.value; renderMarket(); }; b.querySelector('#mk_s').onchange = e => { mkSort = e.target.value; renderMarket(); }; }
  b.querySelectorAll('[data-b]').forEach(x => x.onclick = () => mkBuy(+x.dataset.b, 1)); b.querySelectorAll('[data-ba]').forEach(x => x.onclick = () => mkBuy(+x.dataset.ba, 999));
  b.querySelectorAll('[data-l]').forEach(x => x.onclick = () => { const i = +x.dataset.l; const qEl = b.querySelector('#mkq' + i); mkList(i, +b.querySelector('#mkp' + i).value, qEl ? +qEl.value : 1); });
  b.querySelectorAll('[data-lr]').forEach(x => x.onclick = () => mkListRune(x.dataset.lr, +b.querySelector('#mkr_' + x.dataset.lr.replace(':', '_')).value));
  b.querySelectorAll('[data-c]').forEach(x => x.onclick = () => mkCancel(+x.dataset.c));
  const col = b.querySelector('#mk_col'); if (col) col.onclick = () => { P.zeny += MK.earn; log(`Collected ${fmt(MK.earn)}z from the market.`, 'lvl'); MK.earn = 0; mkSave(); uiDirty(); renderMarket(); };
}

// ---------- RANDOM DUNGEON ----------
const RD_AFF = [
  { id: 'swift', n: 'Swift', d: 'Monsters move 25% faster', f: d => { d.spd = Math.round(d.spd * .75); } },
  { id: 'armored', n: 'Armored', d: 'Monsters +50% HP, +40% EXP', f: d => { d.hp = Math.round(d.hp * 1.5); d.exp = Math.round(d.exp * 1.4); d.jexp = Math.round(d.jexp * 1.4); d.def = Math.round(d.def * 1.3 + 2); } },
  { id: 'horde', n: 'Horde', d: '+50% monsters', cnt: 1.5, f: () => { } },
  { id: 'bounty', n: 'Bountiful', d: 'Double rune & drop chance', f: d => { d.drops = d.drops.map(([i, r]) => [i, Math.min(100, r * 2)]); } },
  { id: 'frenzy', n: 'Frenzied', d: 'Faster, harder-hitting monsters', f: d => { d.aspd = Math.round(d.aspd * .7); d.atk = [Math.round(d.atk[0] * 1.15), Math.round(d.atk[1] * 1.15)]; } },
];
const RD_DIFF = [{ n: 'Normal', off: 0, cost: 2000, aff: 1, m: 1 }, { n: 'Hard', off: 3, cost: 6000, aff: 1, m: 1.4 }, { n: 'Nightmare', off: 7, cost: 15000, aff: 2, m: 2 }];
let rdN = 0;
function rdPrepFloor(f) {
  const R = G.rk, id = 'rd_' + (++rdN), lv = R.lv; const pool = rkMonPool().map(m => ({ m, s: Math.abs(m.lv - lv) + rf() * 6 })).sort((a, b) => a.s - b.s).slice(0, 4).map(z => z.m);
  const prefix = n => n;
  const spawns = pool.map((b, j) => [rkVariant(b.id, lv + (j % 2), id, { over: { n: b.n }, mod: d => { for (const a of R.aff) a.f(d); } }), Math.round((10 + j) * (R.aff.some(a => a.cnt) ? 1.5 : 1))]);
  const eb = pool[0]; const elite = rkVariant(eb.id, lv + 2, id + 'e', { over: { n: 'Elite ' + eb.n, aggr: true }, mod: d => { d.hp *= 4; d.exp *= 6; d.jexp *= 6; d.atk = [Math.round(d.atk[0] * 1.5), Math.round(d.atk[1] * 1.5)]; d.drops = d.drops.map(([i, r]) => [i, Math.min(100, r * 3)]); } }); spawns.push([elite, 1]);
  MAPS[id] = { n: `Random Dungeon B${f}F`, w: 48, h: 40, type: 'cave', seed: rnd(1000, 999999), dark: .5, lvl: String(lv), spawns, hid: true, inst: 'rd', rd: true, floor: f, rdBounty: R.aff.some(a => a.id === 'bounty') };
  PORTALS[id] = [{ to: 'prontera', side: 'w' }]; return id;
}
function rdStart(di) {
  if (needTown()) return; const D = RD_DIFF[di], cost = D.cost; if (P.zeny < cost) { log('Not enough zeny.', 'warn'); return; }
  P.zeny -= cost; const aff = []; while (aff.length < D.aff) { const a = pick(RD_AFF); if (!aff.includes(a)) aff.push(a); }
  G.rk = { mode: 'rd', inst: 'rd', floor: 1, floors: 5, lv: clamp(P.baseLv + D.off, 3, 99), aff, di, killed: 0, total: 0, open: false, t0: G.time, done: false, pending: true };
  const id = rdPrepFloor(1); G.rk.id = id; rkClosePanels(); rkGo(id);
}
function rkClosePanels() { document.querySelectorAll('.win').forEach(w => w.classList.add('hide')); }
function rdOnFloor() {
  const R = G.rk; R.killed = 0; R.open = false; R.total = G.mons.filter(m => !m.summoned).length;
  if (R.floor === R.floors) {
    const lv = R.lv, bid = 'rdboss' + rdN, look = pick(['eddgaL', 'orcheroL', 'baphometL']); const aff = R.aff; const hp = Math.round(lv * lv * 22 * RD_DIFF[R.di].m);
    mon(bid, pick(['Gloom', 'Hollow', 'Dread', 'Ashen', 'Wrath']) + ' ' + pick(['Tyrant', 'Warden', 'Devourer', 'Colossus']), lv + 3, hp, [Math.round(lv * 5), Math.round(lv * 8)], lv + 10, lv, lv * lv * 12, lv * lv * 6, 'demon', pick(['shadow', 'fire', 'dark', 'neutral']), 'large', { aggr: true, mvp: true, boss: true, spd: 190, aspd: 1000, rt: 1e9, sight: 14, look: look + '~' + rnd(0, 359), sk: [{ t: 'aoe', r: 3.5, m: 2.4, cd: 8000, tele: 1100 }, { t: 'summon', mon: 'skeleton', n: 2, cd: 22000 }, { t: 'ranged', r: 7, m: 1.5, cd: 6000 }], drops: [['oridecon', 60], ['elunium', 50], ['white_potion', 50]], mvpDrops: [['mvp_proof', 100]] });
    const c = rdFarCell(); const m = spawnMon(bid, c[0], c[1]); m.sx = c[0]; m.sy = c[1]; R.bossId = bid; R.total++; log('A powerful presence awaits on this floor…', 'warn');
  }
  log(`— Random Dungeon B${R.floor}F — [${R.aff.map(a => a.n).join(', ')}]`, 'lvl');
}
function rdFarCell() { const m = G.map, p = m.portals[0]; let best = null, bd = -1; for (let i = 0; i < 400; i++) { const x = rnd(4, m.w - 5), y = rnd(4, m.h - 5); if (m.walk(x, y) && !G.occ.has(y * m.w + x)) { const d = dist(x, y, p.x, p.y); if (d > bd) { bd = d; best = [x, y]; } } } return best || [m.w >> 1, m.h >> 1]; }
function rdKill(m) {
  const R = G.rk; if (R.done || m.summoned) return; R.killed++;
  if (R.floor < R.floors && !R.open && R.killed >= Math.ceil(R.total * .8)) { R.open = true; const c = rdFarCell(); const nid = rdPrepFloor(R.floor + 1); G.map.portals.push({ x: c[0], y: c[1], to: nid, side: 'e' }); R.nextId = nid; floatText(...pcenter(), 'The way forward opens!', '#6cf', { size: 9, dur: 2200 }); log('▶ A portal to the next floor has opened (glowing on the minimap).', 'lvl'); sfx('lvl'); buildMini(); }
  if (m.id === R.bossId) { R.done = true; const D = RD_DIFF[R.di], lv = R.lv; const z = lv * 300 * (R.di + 1); P.zeny += z; giveRunes(2 + R.di, 2 + (R.di > 0), 3 + R.di); P.rk.dust += 10 * (R.di + 1); addItem('elunium', 2 + R.di * 2); addItem('oridecon', 2 + R.di * 2); P.rk.rd.runs++; P.rk.rd.best = Math.max(P.rk.rd.best, R.di + 1);
    log(`✦ DUNGEON CLEARED (${D.n})! +${fmt(z)}z, runes, dust and ore. Time ${fmtT(G.time - R.t0)}. Use the exit portal.`, 'lvl'); G.flash = .6; rkSave(); uiDirty(); }
}
function renderRD() {
  const b = rkBody('rk_rd'); let h = '<h3>Dungeon Gatekeeper</h3><p class="dim">ดันเจี้ยนสุ่ม 5 ชั้น: แมพ มอนสเตอร์ และ Affix เปลี่ยนทุกครั้ง ฆ่าให้ครบ 80% เพื่อเปิดประตูชั้นถัดไป ชั้นสุดท้ายมีบอส ได้ไอเทม วัตถุดิบ รูน และของหายาก</p>';
  h += `<p>Cleared: <b>${P.rk.rd.runs}</b> runs · Best difficulty: <b>${['—', 'Normal', 'Hard', 'Nightmare'][P.rk.rd.best]}</b></p>`;
  RD_DIFF.forEach((D, i) => { h += `<div class="skrow"><div class="skn"><b>${D.n}</b> <span class="dim">monsters Lv ${clamp(P.baseLv + D.off, 3, 99)} · ${D.aff} affix · rewards ×${D.m}</span></div><button data-rd="${i}" ${P.zeny >= D.cost ? '' : 'disabled'}>Enter — ${fmt(D.cost)}z</button></div>`; });
  h += '<h4>Possible affixes</h4>' + RD_AFF.map(a => `<div class="dim">• <b>${a.n}</b>: ${a.d}</div>`).join(''); b.innerHTML = h; b.querySelectorAll('[data-rd]').forEach(x => x.onclick = () => rdStart(+x.dataset.rd));
}

// ---------- WORLD BOSSES ----------
const WBOSS = [
  { id: 'wb1', n: 'Stonehide Behemoth', lv: 18, look: 'eddgaL', tint: 20, type: 'field', start: true, dark: 0 },
  { id: 'wb2', n: 'Goblin King Grakk', lv: 28, look: 'orcheroL', tint: 60, type: 'ruins', start: true, dark: .25 },
  { id: 'wb3', n: 'Abyssal Warden', lv: 38, look: 'baphometL', tint: 300, type: 'cave', start: true, dark: .5 },
  { id: 'wb4', n: 'Sky Seraph Aurelia', lv: 50, look: 'baphometL', tint: 170, type: 'ruins', dark: .2 },
  { id: 'wb5', n: 'Elder Wyrm Vael', lv: 62, look: 'eddgaL', tint: 200, type: 'field', dark: .1 },
  { id: 'wb6', n: 'Void Sovereign Nyx', lv: 78, look: 'baphometL', tint: 260, type: 'cave', dark: .6 },
];
for (const B of WBOSS) {
  mon(B.id, B.n, B.lv, B.lv * B.lv * 14, [B.lv * 4, B.lv * 7], B.lv + 5, B.lv, B.lv * B.lv * 18, B.lv * B.lv * 9, 'demon', 'neutral', 'large', { aggr: true, mvp: true, boss: true, wb: true, spd: 185, aspd: 1000, rt: 1e9, sight: 16, look: B.look + '~' + B.tint, sk: [{ t: 'aoe', r: 3.5, m: 2.4, cd: 8000, tele: 1100 }, { t: 'summon', mon: 'skeleton', n: 2, cd: 25000 }, { t: 'ranged', r: 7, m: 1.6, cd: 6000 }], drops: [['oridecon', 60], ['elunium', 50], ['white_potion', 60], ['blue_potion', 30], ['gold_dust', 30]], mvpDrops: [['mvp_proof', 100]] });
  MAPS['wb_' + B.id] = { n: 'World Boss: ' + B.n, w: 56, h: 44, type: B.type, seed: 3000 + B.lv * 7, dark: B.dark, lvl: String(B.lv), spawns: [[B.id, 1]], hid: true, inst: 'wb', wb: B.id };
  PORTALS['wb_' + B.id] = [{ to: 'prontera', side: 'w' }];
}
const wbCool = 4 * 60000;
const wbOpen = B => B.start || WBOSS.filter(x => x.start).every(x => (P.rk.wb[x.id] || {}).kills > 0);
function wbEnter(B) { if (needTown()) return; if (!wbOpen(B)) return; const s = P.rk.wb[B.id] || {}; if ((s.next || 0) > Date.now()) { log('The boss has not respawned yet.', 'warn'); return; } G.rk = { mode: 'wb', inst: 'wb', boss: B.id, t0: G.time, done: false, pending: true }; rkClosePanels(); rkGo('wb_' + B.id); }
function wbKill(m) {
  const R = G.rk; if (!R || R.mode !== 'wb' || R.done || m.id !== R.boss) return; R.done = true; const B = WBOSS.find(x => x.id === R.boss); const s = P.rk.wb[B.id] = P.rk.wb[B.id] || { kills: 0 }; const first = !s.kills; s.kills++; s.next = Date.now() + wbCool;
  P.zeny += B.lv * 600; giveRunes(2, 3, 4 + (B.lv > 50)); P.rk.dust += 20 + B.lv; if (first) { P.rk.bonus = (P.rk.bonus || 0) + 1; log('First kill bonus: +1 Tree Point!', 'lvl'); }
  log(`✦ WORLD BOSS DEFEATED: ${B.n}! +${fmt(B.lv * 600)}z`, 'lvl'); if (B.start && WBOSS.filter(x => x.start).every(x => (P.rk.wb[x.id] || {}).kills > 0) && first) log('★ All 3 starter World Bosses slain — the next World Bosses are UNLOCKED!', 'lvl'); G.flash = .6; rkSave(); uiDirty();
}
function renderWB() {
  const b = rkBody('rk_wb'); let h = '<h3>World Boss Board</h3><p class="dim">กำจัด World Boss เริ่มต้น 3 ตัวก่อน จึงจะปลดล็อก World Boss ถัดไป · บอสเกิดใหม่ทุก 4 นาที</p>';
  const left = WBOSS.filter(x => x.start && !(P.rk.wb[x.id] || {}).kills).length; h += `<p>Starter bosses slain: <b>${3 - left}/3</b></p>`;
  for (const B of WBOSS) { const s = P.rk.wb[B.id] || {}, open = wbOpen(B), cd = (s.next || 0) - Date.now(); h += `<div class="skrow"><div class="skn"><b>${B.start ? '' : '🔒 '}${B.n}</b> <span class="dim">Lv ${B.lv} · HP ${fmt(B.lv * B.lv * 14)} · kills ${s.kills || 0}${open ? '' : ' · locked'}</span></div>${!open ? '<span class="dim">Locked</span>' : cd > 0 ? `<span class="dim">Respawn ${fmtT(cd)}</span>` : `<button data-wb="${B.id}">Challenge</button>`}</div>`; }
  b.innerHTML = h; b.querySelectorAll('[data-wb]').forEach(x => x.onclick = () => wbEnter(WBOSS.find(z => z.id === x.dataset.wb)));
}

// ---------- PvP: AI "players" ----------
const PC_JOBS = [
  { job: 'knight', wp: 'spear', head: 'plume', shield: true, range: 1, hp: 1.3, atk: 1, spd: 190, aspd: 1000 },
  { job: 'swordman', wp: 'sword2', head: 'helm', range: 1, hp: 1.1, atk: 1.1, spd: 180, aspd: 950 },
  { job: 'hunter', wp: 'bow', head: 'cap', range: 7, hp: .8, atk: 1.15, spd: 190, aspd: 1000 },
  { job: 'wizard', wp: 'rod', head: 'wizhat', range: 6, hp: .7, atk: 1.35, spd: 210, aspd: 1500, sk: [{ t: 'aoe', r: 2.5, m: 2, cd: 7000, tele: 900 }] },
  { job: 'priest', wp: 'mace', head: 'biretta', range: 1, hp: 1.1, atk: .8, spd: 200, aspd: 1100 },
  { job: 'assassin', wp: 'katar', head: 'hood', range: 1, hp: .85, atk: 1.2, spd: 140, aspd: 700 },
];
const PC_NAMES = ['Vex', 'Lyra', 'Kael', 'Mira', 'Dren', 'Sora', 'Thane', 'Nyx', 'Rook', 'Ember', 'Zane', 'Iris', 'Galen', 'Opal', 'Crow', 'Sable'];
let pcN = 0;
function mkPc(scale, tag) {
  const t = pick(PC_JOBS), id = 'pc_' + (++pcN), lv = Math.max(1, P.baseLv), hp = Math.round(Math.max(150, P.d.maxHp * .9 * t.hp * scale)), a = Math.round(Math.max(10, (lv * 3 + 14) * t.atk * scale));
  mon(id, (tag ? `[${tag}] ` : '') + pick(PC_NAMES), lv, hp, [a, Math.round(a * 1.45)], Math.round(lv * 1.2 * scale), Math.round(lv * .8), lv * 10, lv * 5, 'demihuman', 'neutral', 'medium', { aggr: true, sight: 16, spd: t.spd, aspd: t.aspd, range: t.range, rt: 1e9, pvp: true, team: 'enemy', noRune: true, sk: t.sk, drops: [], pc: { job: t.job, wp: t.wp, head: t.head, shield: t.shield, hair: pick(HAIRS), skin: pick(SKINS) } });
  return id;
}
function pvpSpawn(n, scale, tag, near) {
  for (let i = 0; i < n; i++) { const m = G.map; let c = null; for (let k = 0; k < 60 && !c; k++) { const x = near ? near[0] + rnd(-5, 5) : rnd(4, m.w - 5), y = near ? near[1] + rnd(-5, 5) : rnd(4, m.h - 5); if (m.walk(x, y) && !G.occ.has(y * m.w + x) && dist(x, y, P.x, P.y) > (near ? 3 : 9)) c = [x, y]; } if (c) { const mo = spawnMon(mkPc(scale, tag), c[0], c[1]); mo.sx = c[0]; mo.sy = c[1]; } }
}
for (const [id, w, h, t] of [['duel', 30, 24, 'ruins'], ['free', 44, 34, 'field'], ['arena', 40, 32, 'ruins'], ['gvg', 58, 46, 'ruins']]) { MAPS['pvp_' + id] = { n: { duel: 'Duel Ring', free: 'Free PvP Grounds', arena: 'Colosseum Arena', gvg: 'Castle Siege: Crimson Keep' }[id], w, h, type: t, seed: 5100 + w, dark: id === 'gvg' ? .08 : 0, hid: true, inst: id === 'gvg' ? 'gvg' : 'pvp', pvpMap: id }; PORTALS['pvp_' + id] = [{ to: 'prontera', side: 'w' }]; }
mon('emperium', 'Emperium', 40, 0, [0, 0], 0, 0, 0, 0, 'formless', 'holy', 'medium', { spd: 999999, aggr: false, rt: 1e9, look: 'emperium', noRune: true, emp: true, boss: true });
MLOOK.emperium = () => paint(24, 28, H => { const g = H.g; g.fillStyle = '#e8c040'; g.beginPath(); g.moveTo(12, 1); g.lineTo(21, 11); g.lineTo(12, 26); g.lineTo(3, 11); g.closePath(); g.fill(); g.fillStyle = '#fff3a0'; g.beginPath(); g.moveTo(12, 3); g.lineTo(16, 11); g.lineTo(12, 22); g.lineTo(8, 11); g.closePath(); g.fill(); H.r(7, 24, 10, 3, '#6a5a30'); });
function pvpStart(mode) {
  if (needTown()) return; const cost = { duel: 0, free: 500, arena: 1000 }[mode]; if (P.zeny < cost) { log('Not enough zeny.', 'warn'); return; } P.zeny -= cost;
  G.rk = { mode, inst: 'pvp', t0: G.time, kills: 0, wave: 0, done: false, pending: true, score: 0 }; rkClosePanels(); rkGo('pvp_' + mode);
}
function pvpBegin() {
  const R = G.rk; if (R.mode === 'duel') { R.scale = 1; pvpSpawn(1, 1); R.total = 1; log('⚔ Duel! Defeat your opponent.', 'lvl'); }
  else if (R.mode === 'free') { R.endAt = G.time + 180000; R.nextSp = G.time + 3000; log('⚔ Free PvP: rival players keep arriving. Score as many kills as you can in 3 minutes!', 'lvl'); }
  else if (R.mode === 'arena') { R.wave = 1; pvpSpawn(2, .85); R.wavT = G.time; log('⚔ Arena Wave 1/5', 'lvl'); }
}
function pvpAlive() { return G.mons.filter(m => m.def.pvp && !m.dead).length; }
function pvpTick() {
  const R = G.rk; if (!R || R.done) return;
  if (R.mode === 'free') { if (G.time >= R.endAt) { pvpFinish(true); return; } if (G.time >= R.nextSp && pvpAlive() < 5) { R.nextSp = G.time + 12000; pvpSpawn(1, .9 + R.kills * .02); } }
  if (R.mode === 'arena' && !R.done && pvpAlive() === 0 && G.time - R.wavT > 1500) { if (R.wave >= 5) { pvpFinish(true); return; } R.wave++; R.wavT = G.time; pvpSpawn(1 + R.wave, .8 + R.wave * .08); log(`⚔ Arena Wave ${R.wave}/5`, 'lvl'); }
}
function pvpFinish(win) {
  const R = G.rk; if (!R || R.done) return; R.done = true; const pv = P.rk.pvp; const lv = P.baseLv;
  if (win) {
    const base = { duel: 15, free: 5 + R.kills * 4, arena: 60 }[R.mode]; pv.honor += base; pv.wins++; const z = lv * 120 * (R.mode === 'arena' ? 3 : 1) + R.kills * 150; P.zeny += z; if (R.mode === 'arena') giveRunes(2, 2, 3); else if (R.mode === 'free' && R.kills >= 5) giveRunes(1, 1, 3); else if (R.mode === 'duel') giveRunes(1, 1, 2);
    log(`🏆 ${{ duel: 'Duel won', free: 'Free PvP ended', arena: 'Arena cleared' }[R.mode]}! Kills ${R.kills} · +${base} Honor · +${fmt(z)}z`, 'lvl'); sfx('lvl');
  } else { pv.losses++; log('You were defeated in PvP. No penalty — try again!', 'warn'); }
  rkSave(); uiDirty();
}
const PVP_SHOP = [['Rune Pack (3 runes, T1-T2)', 50, () => giveRunes(3, 1, 2)], ['Elunium ×5', 40, () => addItem('elunium', 5)], ['Oridecon ×5', 40, () => addItem('oridecon', 5)], ['White Potion ×20', 30, () => addItem('white_potion', 20)], ['Boss Trophy ×1', 60, () => addItem('mvp_proof', 1)], ['Rune Dust ×40', 45, () => { P.rk.dust += 40; }], ['Tree Point +1 (max 5)', 200, () => { if ((P.rk.bonusBuys || 0) >= 5) return false; P.rk.bonusBuys = (P.rk.bonusBuys || 0) + 1; P.rk.bonus = (P.rk.bonus || 0) + 1; }]];
function renderPvP() {
  const pv = P.rk.pvp, b = rkBody('rk_pvp'); let h = '<h3>Arena Master</h3><p class="dim">PvP (1v1 · Free PvP · Arena) — คู่ต่อสู้เป็น AI จำลองผู้เล่น (ไม่ใช่ผู้เล่นจริง)</p>';
  h += `<p>Honor <b style="color:#ffe070">${pv.honor}</b> · Wins ${pv.wins} · Losses ${pv.losses} · Kills ${pv.kills}</p>`;
  h += [['duel', '1v1 Duel', 'ดวลตัวต่อตัวกับผู้เล่น AI 1 คน · ฟรี'], ['free', 'Free PvP', 'สนามเปิด 3 นาที ผู้เล่น AI ทยอยเข้ามาเรื่อยๆ ยิ่งฆ่ายิ่งได้ Honor · 500z'], ['arena', 'Arena (5 Waves)', 'เอาตัวรอด 5 เวฟ ศัตรูแรงขึ้นเรื่อยๆ ได้รูนและ Honor สูง · 1,000z']].map(([m, n, d]) => `<div class="skrow"><div class="skn"><b>${n}</b><br><span class="dim">${d}</span></div><button data-pm="${m}">Enter</button></div>`).join('');
  h += '<h4>Honor Shop</h4>' + PVP_SHOP.map((s, i) => `<div class="skrow"><div class="skn">${s[0]}</div><button data-ps="${i}" ${pv.honor >= s[1] ? '' : 'disabled'}>${s[1]} Honor</button></div>`).join('');
  const seed = ((Date.now() / 86400000) | 0), r = RNG(seed); const rank = Array.from({ length: 9 }, (_, i) => ({ n: pick(PC_NAMES) + rnd(1, 99), s: Math.round(900 - i * 80 + r() * 60) })); rank.push({ n: P.name + ' (you)', s: pv.honor * 4 + pv.wins * 20, me: 1 }); rank.sort((a, b) => b.s - a.s);
  h += '<h4>Weekly ranking (simulated)</h4><div class="rkmk"><table>' + rank.map((x, i) => `<tr style="${x.me ? 'color:#ffe070' : ''}"><td>${i + 1}</td><td>${esc(x.n)}</td><td>${x.s}</td></tr>`).join('') + '</table></div>';
  b.innerHTML = h; b.querySelectorAll('[data-pm]').forEach(x => x.onclick = () => pvpStart(x.dataset.pm));
  b.querySelectorAll('[data-ps]').forEach(x => x.onclick = () => { const s = PVP_SHOP[+x.dataset.ps]; if (pv.honor < s[1]) return; if (s[2]() === false) { log('Limit reached.', 'warn'); return; } pv.honor -= s[1]; uiDirty(); renderPvP(); });
}

// ---------- Guild + Guild War ----------
const GUILD_RIVALS = ['Dark Crest', 'Silver Fang', 'Iron Phoenix', 'Moon Covenant', 'Crimson Tide'];
function guildNeed(lv) { return lv * 400; }
function guildGain(xp) { const g = P.rk.guild; g.xp += xp; while (g.lv < 10 && g.xp >= guildNeed(g.lv)) { g.xp -= guildNeed(g.lv); g.lv++; log(`🏰 Guild "${g.name}" reached level ${g.lv}!`, 'lvl'); } recalc(); }
function gvgStart() {
  if (needTown()) return; if (!P.rk.guild) { log('You need a guild first.', 'warn'); return; }
  G.rk = { mode: 'gvg', inst: 'gvg', t0: G.time, endAt: 0, done: false, pending: true, kills: 0 }; rkClosePanels(); rkGo('pvp_gvg');
}
function gvgBegin() {
  const R = G.rk, m = G.map; R.endAt = G.time + 8 * 60000; const lv = P.baseLv; const hp = Math.round(Math.max(6000, lv * lv * 22)); MON.emperium.hp = hp; MON.emperium.lv = lv; MON.emperium.def = Math.round(lv * 1.5);
  const cx = m.w - 12, cy = (m.h >> 1); const c = freeCellNear(cx, cy, 6, true) || [cx, cy]; const e = spawnMon('emperium', c[0], c[1]); e.sx = c[0]; e.sy = c[1]; R.emp = e; e.wanderT = 1e12;
  const tag = pick(GUILD_RIVALS); R.rival = tag; pvpSpawn(6, 1.05, tag, c); log(`🏰 Guild War vs [${tag}] — destroy the Emperium within 8 minutes!`, 'lvl');
}
function gvgOnKill(m) {
  const R = G.rk; if (R.done) return; if (m.def.emp) { R.done = true; const g = P.rk.guild; guildGain(250 + P.baseLv * 5); g.wins = (g.wins || 0) + 1; const pv = P.rk.pvp; pv.honor += 60; const z = P.baseLv * 800; P.zeny += z; giveRunes(2, 3, 4); log(`🏰 VICTORY! The Emperium has fallen. +250 guild XP, +60 Honor, +${fmt(z)}z`, 'lvl'); G.flash = .6; sfx('lvl'); rkSave(); uiDirty(); }
}
function gvgTick() { const R = G.rk; if (!R || R.done || !R.endAt) return; if (G.time >= R.endAt) { R.done = true; const g = P.rk.guild; g.losses = (g.losses || 0) + 1; log('⏱ Time is up — the siege has failed.', 'warn'); pvpFinish(false); R.done = true; } }
function renderGvG() {
  const b = rkBody('rk_gvg'), g = P.rk.guild; let h = '<h3>Guild Registrar</h3><p class="dim">GvG แย่งชิงปราสาท — ทำลาย Emperium ของกิลด์คู่แข่ง (AI) ภายใน 8 นาที ชนะเพื่อรับค่าประสบการณ์กิลด์ บัฟกิลด์ถาวรและรางวัลพิเศษ</p>';
  if (!g) { h += `<div class="skrow"><div class="skn"><b>Create a guild</b> <span class="dim">20,000z</span><br><input id="gd_name" maxlength="14" placeholder="Guild name" style="width:90%"></div><button id="gd_make" ${P.zeny >= 20000 ? '' : 'disabled'}>Create</button></div>`; }
  else { h += `<p><b>${esc(g.name)}</b> · Lv ${g.lv} · XP ${g.xp}/${guildNeed(g.lv)} · Wins ${g.wins || 0} / Losses ${g.losses || 0}<br><span class="dim">Guild buff: +${g.lv}% HP, ATK, MATK · +${g.lv * 2} DEF</span></p><div class="skrow"><div class="skn"><b>Castle Siege: Crimson Keep</b><br><span class="dim">6 rival guild members defend the Emperium (HP scaled to your level).</span></div><button id="gd_war">Declare war</button></div>`; }
  const r = RNG(((Date.now() / 86400000) | 0) + 9); const rows = GUILD_RIVALS.map(n => ({ n, s: Math.round(1200 + r() * 1200) })); if (g) rows.push({ n: g.name + ' (you)', s: g.lv * 150 + (g.wins || 0) * 300 + g.xp, me: 1 }); rows.sort((a, c) => c.s - a.s);
  h += '<h4>Guild ranking (simulated)</h4><div class="rkmk"><table>' + rows.map((x, i) => `<tr style="${x.me ? 'color:#ffe070' : ''}"><td>${i + 1}</td><td>${esc(x.n)}</td><td>${x.s}</td></tr>`).join('') + '</table></div>';
  b.innerHTML = h; const mk = b.querySelector('#gd_make'); if (mk) mk.onclick = () => { const nm = b.querySelector('#gd_name').value.trim(); if (nm.length < 2) { log('Name too short.', 'warn'); return; } P.zeny -= 20000; P.rk.guild = { name: nm, lv: 1, xp: 0, wins: 0, losses: 0 }; recalc(); uiDirty(); log(`Guild "${nm}" founded!`, 'lvl'); renderGvG(); };
  const w = b.querySelector('#gd_war'); if (w) w.onclick = gvgStart;
}

// ---------- mode plumbing ----------
function rkAfterWarp() {
  const R = G.rk; if (!R) { rkBanner(''); return; } const d = G.map.def;
  if (R.pending && d.inst && d.inst === R.inst) {
    R.pending = false; R.mapId = G.map.id;
    if (R.mode === 'rd') rdOnFloor(); else if (R.mode === 'wb') { R.t0 = G.time; log(`— World Boss: ${MON[R.boss].n} —`, 'lvl'); } else if (R.mode === 'gvg') gvgBegin(); else pvpBegin();
  } else if (R.mode === 'rd' && d.rd) { R.floor = d.floor; R.id = G.map.id; rdOnFloor(); }
}
function rkLeaveMode() {
  const R = G.rk; if (!R) return; if (!R.done) { if (R.mode === 'duel' || R.mode === 'arena') { P.rk.pvp.losses++; log('You left the match.', 'warn'); } else if (R.mode === 'gvg') { const g = P.rk.guild; if (g) g.losses = (g.losses || 0) + 1; log('You abandoned the siege.', 'warn'); } else if (R.mode === 'free') { R.done = false; pvpFinish(R.kills > 0); } }
  G.rk = null; rkBanner('');
}
function rkOnKillMode(m) {
  const R = G.rk; if (!R) return;
  if (m.def.pvp) { P.rk.pvp.kills++; R.kills = (R.kills || 0) + 1; if (R.mode === 'duel' && pvpAlive() === 0) { pvpFinish(true); } if (R.mode === 'free') { P.rk.pvp.honor += 1; } }
  if (R.mode === 'rd' && m.def.id !== undefined) rdKill(m);
  if (R.mode === 'wb') wbKill(m);
  if (R.mode === 'gvg') gvgOnKill(m);
}
const _pDie = playerDie;
playerDie = function () { _pDie(); const R = G.rk; if (R && !R.done) { if (R.mode === 'duel' || R.mode === 'arena' || R.mode === 'free') pvpFinish(R.mode === 'free' && R.kills > 0); else if (R.mode === 'gvg') { const g = P.rk.guild; if (g) g.losses = (g.losses || 0) + 1; R.done = true; log('The siege failed — you fell.', 'warn'); } } };
function rkTick() {
  if (!P || !G.map || !P.rk) return; const R = G.rk; if (!R) { rkBanner(''); return; }
  try { pvpTick(); gvgTick(); } catch (e) { console.error(e); }
  let t = '';
  if (R.mode === 'rd') t = `<b>Random Dungeon B${R.floor}F / ${R.floors}</b> · [${R.aff.map(a => a.n).join(', ')}] · Kills ${R.killed}/${Math.ceil(R.total * (R.floor < R.floors ? .8 : 1))}${R.open ? ' · <span style="color:#6cf">Portal open!</span>' : ''}${R.done ? ' · <span style="color:#7f7">CLEARED</span>' : ''}`;
  else if (R.mode === 'wb') { const m = G.mons.find(z => z.id === R.boss); t = `<b>${MON[R.boss].n}</b> ${m ? `HP ${Math.max(0, Math.ceil(m.hp / m.maxHp * 100))}%` : ''}${R.done ? ' · <span style="color:#7f7">DEFEATED</span>' : ''}`; }
  else if (R.mode === 'duel') t = `<b>1v1 Duel</b>${R.done ? ' · Finished' : ''}`;
  else if (R.mode === 'free') t = `<b>Free PvP</b> · Kills ${R.kills} · Time ${fmtT(R.endAt - G.time)}`;
  else if (R.mode === 'arena') t = `<b>Arena</b> · Wave ${R.wave}/5 · Enemies ${pvpAlive()}`;
  else if (R.mode === 'gvg') { const e = R.emp; t = `<b>Guild War vs [${R.rival}]</b> · Emperium ${e ? Math.max(0, Math.ceil(e.hp / e.maxHp * 100)) : '?'}% · ${R.endAt ? fmtT(R.endAt - G.time) : ''}${R.done && e && !e.dead ? ' · FAILED' : ''}`; }
  rkBanner(t);
}
function rkBuild2() {
  const css = 'left:50%;top:50%;transform:translate(-50%,-50%);width:';
  rkWin('rk_market', 'Trade Market', css + '640px'); rkWin('rk_rd', 'Random Dungeon', css + '460px'); rkWin('rk_wb', 'World Boss', css + '480px'); rkWin('rk_pvp', 'PvP / Arena', css + '480px'); rkWin('rk_gvg', 'Guild War', css + '480px');
  mkLoad(); mkSim();
  setInterval(() => { if (!P) return; mkSim(); }, 15000); setInterval(rkTick, 250);
}

const _updMon = updateMon;
updateMon = function (m, dt) { if (m.def.emp) return; _updMon(m, dt); };
