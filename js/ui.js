'use strict';
// ===================== UI, NPCs, INPUT, SAVE, MAIN LOOP =====================
const $ = id => document.getElementById(id);
let dirty = true, selInv = -1, invTab = 'all', npcCur = null, mini = null;
window.SOUND_ON = true;
const uiDirty = () => { dirty = true; };
function uiLog(s, cls) { const el = $('log'); if (!el) return; const d = document.createElement('div'); d.className = cls; d.textContent = s; el.appendChild(d); while (el.children.length > 60) el.removeChild(el.firstChild); el.scrollTop = el.scrollHeight; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => Math.floor(n).toLocaleString('en-US');
function itemTip(it) {
  const d = ITEMS[it.id]; let t = `<b>${esc(itemName(it))}</b><br>`;
  if (d.type === 'equip') {
    t += SLOTNAME[d.slot] + (d.wt ? ' · ' + WP[d.wt].n : '') + '<br>';
    if (d.atk) t += `ATK ${d.atk + (it.ref ? it.ref * [0, 2, 3, 5, 7][d.wlv] : 0)} · Weapon Lv${d.wlv}<br>`; if (d.matk) t += `MATK +${d.matk}<br>`;
    if (d.def != null && d.slot !== 'weapon') t += `DEF ${d.def}${it.ref ? ' (+' + it.ref * 4 + ')' : ''}<br>`;
    t += modsText(d.mods); t += `Req. Lv ${d.req || 0} · Slots ${d.slots || 0}<br>`;
    for (const c of it.cards || []) t += `<span class="cardtxt">◆ ${esc(ITEMS[c].n)}: ${modsText(ITEMS[c].mods, true)}</span><br>`;
  } else if (d.type === 'card') t += `Card · ${SLOTNAME[d.cslot]}<br>${modsText(d.mods)}`;
  else { if (d.heal) t += `Heals ${d.heal} HP<br>`; if (d.sp) t += `Restores ${d.sp} SP<br>`; if (d.cure) t += 'Cures status ailments<br>'; if (d.tame) t += 'Use near a ' + PETS[d.tame].n + ' to tame it<br>'; }
  return t + `<span class="dim">Weight ${d.w} · ${fmt(d.price)}z</span>`;
}
function modsText(m, inline) {
  if (!m) return ''; const parts = [];
  const nm = { str: 'STR', agi: 'AGI', vit: 'VIT', int: 'INT', dex: 'DEX', luk: 'LUK', maxHp: 'MaxHP', maxSp: 'MaxSP', maxHpPct: 'MaxHP%', atk: 'ATK', atkPct: 'ATK%', def: 'DEF', mdef: 'MDEF', hit: 'HIT', flee: 'FLEE', crit: 'CRI', pd: 'P.Dodge', haste: 'ASPD%', dmgRed: 'Dmg Reduction%', spdPct: 'Move%', poisonRes: 'Poison Res' };
  for (const k in m) { if (typeof m[k] === 'object') { for (const kk in m[k]) parts.push(`+${m[k][kk]}% vs ${kk}`); } else parts.push(`${nm[k] || k} ${m[k] > 0 ? '+' : ''}${m[k]}`); }
  return parts.length ? parts.join(', ') + (inline ? '' : '<br>') : '';
}

// ---------- windows ----------
function toggleWin(id, force) { const w = $(id); const show = force != null ? force : w.classList.contains('hide'); w.classList.toggle('hide', !show); if (show) { w.style.zIndex = 20 + (toggleWin.z = (toggleWin.z || 0) + 1); } dirty = true; }
function closeAll() { document.querySelectorAll('.win').forEach(w => w.classList.add('hide')); npcCur = null; }
function drawBar(id, v, mx, col) { const el = $(id); el.firstElementChild.style.width = clamp(v / mx * 100, 0, 100) + '%'; }
function refreshUI() {
  if (!P) return; const d = P.d, J = JOBS[P.job];
  $('hudname').textContent = `${P.name} · ${J.n}`; $('hudlv').textContent = `Base ${P.baseLv}  Job ${P.jobLv}`;
  drawBar('hpbar', P.hp, d.maxHp); drawBar('spbar', P.sp, d.maxSp); drawBar('expbar', P.exp, baseNeed(P.baseLv)); drawBar('jexpbar', P.jexp, jobNeed(P.jobLv));
  $('hptxt').textContent = `HP ${Math.floor(P.hp)}/${d.maxHp}`; $('sptxt').textContent = `SP ${Math.floor(P.sp)}/${d.maxSp}`;
  $('exptxt').textContent = P.baseLv >= 99 ? 'MAX' : (P.exp / baseNeed(P.baseLv) * 100).toFixed(1) + '%'; $('jexptxt').textContent = P.jobLv >= J.max ? 'MAX' : (P.jexp / jobNeed(P.jobLv) * 100).toFixed(1) + '%';
  $('zeny').textContent = fmt(P.zeny) + ' z'; $('wt').textContent = `Weight ${fmt(P.weight)}/${fmt(d.weightMax)} (${Math.floor(weightPct())}%)`; $('wt').className = weightPct() >= 90 ? 'bad' : weightPct() >= 50 ? 'warn' : '';
  $('pts').classList.toggle('hide', !(P.statPts > 0 || P.skillPts > 0)); $('pts').textContent = (P.statPts > 0 ? `Stat +${P.statPts} ` : '') + (P.skillPts > 0 ? `Skill +${P.skillPts}` : '');
  // status & buffs
  let st = ''; for (const k in P.buffs) { const b = P.buffs[k]; const left = b.until > 1e11 ? '∞' : Math.ceil((b.until - G.time) / 1000) + 's'; st += `<span class="buff" title="${esc(b.n)}">${esc(b.n.slice(0, 10))} ${left}</span>`; }
  for (const k in P.st) if (P.st[k] > G.time) st += `<span class="debuff">${k}</span>`; if (P.spheres) st += `<span class="buff">● x${P.spheres}</span>`;
  if (G.autoOn) st = '<span class="buff auto">AUTO FARM</span>' + st; if (G.gm) st += '<span class="debuff">GM</span>';
  $('buffs').innerHTML = st;
  // hotbar
  let hb = ''; for (let i = 0; i < 9; i++) { const h = P.hotbar[i]; let inner = '', cd = ''; if (h && h.k === 'skill') { const s = SK[h.id]; const lv = skillLv(h.id); const left = Math.max(0, (P.cds[h.id] || 0) - G.time); const nosp = P.sp < spCost(s, lv || 1); inner = `<div class="sk ${nosp ? 'nosp' : ''}">${esc(s.n.split(' ').filter(w => w.length > 2).slice(0, 2).map(w => w.slice(0, 5)).join('\n'))}</div><small>${spCost(s, lv || 1)}</small>`; if (left > 0) cd = `<i style="height:${clamp(left / Math.max(300, s.cd) * 100, 0, 100)}%"></i>`; }
    else if (h && h.k === 'item') { inner = `<img src="${iconURL(h.id)}"><small>${countItem(h.id)}</small>`; } hb += `<div class="slot" data-i="${i}" title="${h ? esc(h.k === 'skill' ? SK[h.id].n : ITEMS[h.id].n) : ''}"><b>${i + 1}</b>${inner}${cd}</div>`; }
  $('hotbar').innerHTML = hb;
  if (!dirty) return; dirty = false;
  syncAutoWin(); renderStatWin(); renderInvWin(); renderSkillWin(); renderQuestWin(); if (npcCur) renderNpc();
}
function renderStatWin() {
  if ($('statwin').classList.contains('hide')) return; const d = P.d; let h = `<h3>${esc(P.name)} — ${JOBS[P.job].n}</h3><div class="grid2">`;
  for (const k of Object.keys(STATN)) { const c = statCost(P.stats[k]); const bonus = d[k] - P.stats[k]; h += `<div>${STATN[k]} <b>${P.stats[k]}</b>${bonus ? `<span class="bonus">${bonus > 0 ? '+' : ''}${bonus}</span>` : ''}</div><div><button data-stat="${k}" ${P.statPts >= c && P.stats[k] < 99 ? '' : 'disabled'}>+ (${c})</button></div>`; }
  h += `</div><p>Status points: <b>${P.statPts}</b></p><hr><div class="grid2s">`;
  const rows = [['ATK', `${d.atkFlat}+${d.wAtk}`], ['MATK', `${d.matkMin}~${d.matkMax}`], ['HIT', d.hit], ['FLEE', d.flee], ['CRIT', d.crit], ['P.Dodge', d.pd], ['DEF', `${d.def}+${d.softDef}`], ['MDEF', `${d.mdef}+${d.softMdef}`], ['ASPD', (2000 / d.delay * 10 | 0) / 10 + '/s'], ['Move', d.stepMs + 'ms'], ['MaxHP', d.maxHp], ['MaxSP', d.maxSp], ['Weapon', WP[d.wt].n], ['Kills', P.kills]];
  for (const [a, b] of rows) h += `<div>${a}</div><div><b>${b}</b></div>`; h += '</div>';
  $('statbody').innerHTML = h; $('statbody').querySelectorAll('[data-stat]').forEach(b => b.onclick = () => addStat(b.dataset.stat));
}
const EQSLOTS = [['head', 'Head'], ['armor', 'Armor'], ['weapon', 'Weapon'], ['shield', 'Shield'], ['garment', 'Garment'], ['shoes', 'Shoes'], ['acc', 'Acc 1'], ['acc2', 'Acc 2']];
function renderInvWin() {
  if ($('invwin').classList.contains('hide')) return;
  let h = '<div class="tabs">'; for (const t of ['all', 'use', 'equip', 'etc', 'card']) h += `<button class="${invTab === t ? 'on' : ''}" data-tab="${t}">${t}</button>`; h += '</div><div class="invgrid">';
  P.inv.forEach((it, i) => { const d = ITEMS[it.id]; const tp = d.type === 'ammo' ? 'etc' : d.type; if (invTab !== 'all' && tp !== invTab) return; h += `<div class="cell ${i === selInv ? 'sel' : ''}" data-i="${i}" data-tip="${esc(itemTip(it))}"><img src="${iconURL(it.id)}">${it.qty > 1 ? `<small>${it.qty}</small>` : ''}${it.ref ? `<em>+${it.ref}</em>` : ''}${it.cards && it.cards.length ? '<u>◆</u>' : ''}</div>`; });
  h += '</div>'; h += '<div class="eqgrid">'; for (const [k, n] of EQSLOTS) { const it = P.eq[k]; h += `<div class="eqs" data-eq="${k}" ${it ? `data-tip="${esc(itemTip(it))}"` : ''}><span>${n}</span>${it ? `<img src="${iconURL(it.id)}">${it.ref ? `<em>+${it.ref}</em>` : ''}` : ''}</div>`; } h += '</div>';
  const sel = P.inv[selInv]; if (sel) { const d = ITEMS[sel.id]; h += `<div class="seld">${itemTip(sel)}<div class="acts">`; if (d.type === 'use') h += `<button data-act="use">Use</button><button data-act="hot">Hotbar</button>`; if (d.type === 'equip') h += `<button data-act="use">Equip</button>`; if (d.type === 'card') h += `<button data-act="card">Insert into gear…</button>`; h += `<button data-act="drop">Drop</button></div></div>`; }
  $('invbody').innerHTML = h;
  $('invbody').querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { invTab = b.dataset.tab; dirty = true; });
  $('invbody').querySelectorAll('.cell').forEach(c => { c.onclick = () => { selInv = +c.dataset.i; dirty = true; }; c.ondblclick = () => { useItem(+c.dataset.i); selInv = -1; dirty = true; }; });
  $('invbody').querySelectorAll('[data-eq]').forEach(c => c.onclick = () => unequip(c.dataset.eq));
  $('invbody').querySelectorAll('[data-act]').forEach(b => b.onclick = () => invAct(b.dataset.act));
}
function invAct(a) {
  const it = P.inv[selInv]; if (!it) return; const d = ITEMS[it.id];
  if (a === 'use') { useItem(selInv); selInv = -1; }
  else if (a === 'drop') { if (it.qty > 1) { P.inv[selInv].qty--; spawnDropAt(it.id); } else { P.inv.splice(selInv, 1); spawnDropAt(it.id, it); } selInv = -1; recalcWeightOnly(); }
  else if (a === 'hot') { const sl = P.hotbar.findIndex(h => !h); if (sl >= 0) P.hotbar[sl] = { k: 'item', id: it.id }; else log('Hotbar is full (right-click a slot to clear).', 'warn'); }
  else if (a === 'card') { const cand = []; const chk = (x, where) => { const dd = ITEMS[x.id]; if (dd.type === 'equip' && dd.slot === d.cslot && (x.cards || []).length < (dd.slots || 0)) cand.push([x, where]); }; P.inv.forEach((x, i) => chk(x, 'inv' + i)); for (const k in P.eq) if (P.eq[k]) chk(P.eq[k], k);
    if (!cand.length) { log('No ' + SLOTNAME[d.cslot] + ' with a free slot.', 'warn'); return; }
    openChoice('Insert ' + d.n + ' into:', cand.map(([x, w]) => ({ t: itemName(x) + ` (${(x.cards || []).length}/${ITEMS[x.id].slots})` + (w.startsWith('inv') ? '' : ' [equipped]'), f: () => { x.cards = x.cards || []; x.cards.push(it.id); const ci = P.inv.indexOf(it); removeItem(it.id, 1); log(`${d.n} inserted into ${ITEMS[x.id].n}.`, 'lvl'); recalc(); selInv = -1; dirty = true; } }))); }
  recalc(); dirty = true;
}
function spawnDropAt(id, it) { const c = freeCellNear(P.x, P.y, 1, false) || [P.x, P.y]; G.drops.push({ x: c[0], y: c[1], it: it || (stackable(ITEMS[id]) ? { id, qty: 1 } : { id, ref: 0, cards: [] }), t: G.time + 60000, noPick: G.time + 2500 }); }
function renderSkillWin() {
  if ($('skillwin').classList.contains('hide')) return; const chain = jobChain(P.job); let h = `<p>Skill points: <b>${P.skillPts}</b></p>`;
  for (const j of chain) { const list = Object.values(SK).filter(s => s.job === j); h += `<h4>${JOBS[j].n}</h4>`; for (const s of list) { const lv = P.skills[s.id] || 0; h += `<div class="skrow"><div class="skn"><b>${esc(s.n)}</b> <span class="dim">Lv ${lv}/${s.max}${s.t === 'passive' ? ' · passive' : ' · SP ' + spCost(s, Math.max(1, lv))}</span><br><span class="dim">${esc(skillDesc(s.id, Math.max(1, lv)))}</span></div><button data-sk="${s.id}" ${P.skillPts > 0 && lv < s.max ? '' : 'disabled'}>+</button></div>`; } }
  $('skillbody').innerHTML = h; $('skillbody').querySelectorAll('[data-sk]').forEach(b => b.onclick = () => learnSkill(b.dataset.sk));
}
function renderQuestWin() {
  if ($('questwin').classList.contains('hide')) return; let h = '<h4>Active hunts</h4>'; let any = false;
  for (const id in P.quests) { const q = QUESTS.find(z => z.id === id), s = P.quests[id]; any = true; h += `<div class="skrow"><div><b>${q.n}</b><br><span class="dim">Hunt ${MON[q.mon].n}: ${Math.min(s.cnt, q.cnt)}/${q.cnt} · Reward ${fmt(q.zeny)}z + ${fmt(q.exp)} EXP + ${ITEMS[q.item[0]].n} x${q.item[1]}</span></div></div>`; }
  if (!any) h += '<p class="dim">No quests. Visit the Guild Clerk in Prontera.</p>'; $('questbody').innerHTML = h;
}
function openChoice(title, opts) { const w = $('choicewin'); let h = `<h3>${esc(title)}</h3>`; opts.forEach((o, i) => h += `<button class="wide" data-c="${i}">${esc(o.t)}</button>`); h += '<button class="wide" data-c="x">Cancel</button>'; $('choicebody').innerHTML = h; w.classList.remove('hide'); w.style.zIndex = 99; $('choicebody').querySelectorAll('[data-c]').forEach(b => b.onclick = () => { w.classList.add('hide'); if (b.dataset.c !== 'x') opts[+b.dataset.c].f(); dirty = true; }); }

// ---------- NPC dialogs ----------
function openNpc(n) { npcCur = { n, tab: 'main', msg: null }; if (n.k === 'kafra') { } toggleWin('npcwin', true); renderNpc(); }
function npcMsg(s) { npcCur.msg = s; renderNpc(); }
function buyPrice(d) { return Math.max(1, Math.floor(d.price * (1 - clamp(P.d.disc, 0, 24) / 100))); }
function sellPrice(d) { return Math.max(1, Math.floor(d.price * (.5 + clamp(P.d.over, 0, 24) / 100 * .5))); }
function renderNpc() {
  const c = npcCur; if (!c) return; const n = c.n, k = n.k; let h = `<h3>${esc(n.n)}</h3>`; if (c.msg) h += `<div class="msg">${esc(c.msg)}</div>`; const bodyEl = $('npcbody');
  const btn = (id, t, extra = '') => `<button class="wide" data-n="${id}" ${extra}>${esc(t)}</button>`;
  const acts = {};
  if (k.startsWith('shop:')) {
    const stock = SHOPS[k.slice(5)]; if (c.tab === 'main') c.tab = 'buy';
    h += `<div class="tabs"><button class="${c.tab === 'buy' ? 'on' : ''}" data-n="tb">Buy</button><button class="${c.tab === 'sell' ? 'on' : ''}" data-n="ts">Sell</button></div><div class="zline">Zeny: <b>${fmt(P.zeny)}</b> ${P.d.disc ? `· Discount ${P.d.disc}%` : ''}</div><div class="list">`;
    if (c.tab === 'buy') stock.forEach((id, i) => { const d = ITEMS[id]; h += `<div class="shoprow" data-tip="${esc(itemTip({ id }))}"><img src="${iconURL(id)}"><span>${esc(d.n)}</span><b>${fmt(buyPrice(d))}z</b><button data-n="b1:${id}" ${P.zeny >= buyPrice(d) ? '' : 'disabled'}>x1</button><button data-n="b10:${id}" ${P.zeny >= buyPrice(d) * 10 ? '' : 'disabled'}>x10</button>${d.type === 'ammo' ? `<button data-n="b100:${id}" ${P.zeny >= buyPrice(d) * 100 ? '' : 'disabled'}>x100</button>` : ''}</div>`; acts['b1:' + id] = () => buy(id, 1); acts['b10:' + id] = () => buy(id, 10); acts['b100:' + id] = () => buy(id, 100); });
    else P.inv.forEach((it, i) => { const d = ITEMS[it.id]; h += `<div class="shoprow" data-tip="${esc(itemTip(it))}"><img src="${iconURL(it.id)}"><span>${esc(itemName(it))}${it.qty > 1 ? ' x' + it.qty : ''}</span><b>${fmt(sellPrice(d))}z</b><button data-n="s1:${i}">1</button>${it.qty > 1 ? `<button data-n="sa:${i}">All</button>` : ''}</div>`; acts['s1:' + i] = () => sell(i, 1); acts['sa:' + i] = () => sell(i, P.inv[i].qty); });
    h += '</div>'; acts.tb = () => { c.tab = 'buy'; }; acts.ts = () => { c.tab = 'sell'; };
  } else if (k === 'kafra') {
    if (c.tab === 'main') {
      h += `<p>Welcome to Kafra Corp! Save point: <b>${MAPS[P.save.map].n}</b></p>` + btn('save', 'Save my return point here') + btn('storage', 'Open Storage (40z)') + btn('tele', 'Teleport Service') + btn('rest', 'Save game');
      acts.save = () => { P.save = { map: G.map.id, x: P.x, y: P.y }; npcMsg('Your return point has been saved.'); saveGame(); };
      acts.storage = () => { if (P.zeny < 40) return npcMsg('Not enough Zeny.'); P.zeny -= 40; c.tab = 'storage'; }; acts.tele = () => { c.tab = 'tele'; }; acts.rest = () => { saveGame(); npcMsg('Game saved.'); };
    } else if (c.tab === 'tele') {
      h += '<p>Where would you like to go?</p>'; for (const id of Object.keys(MAPS)) { if (MAPS[id].hid || TELEPORT_COST[id] == null) continue; const cost = TELEPORT_COST[id]; h += btn('t:' + id, `${MAPS[id].n}${MAPS[id].lvl ? ' (Lv ' + MAPS[id].lvl + ')' : ''} — ${cost}z`, P.zeny < cost ? 'disabled' : ''); acts['t:' + id] = () => { P.zeny -= cost; closeAll(); const mp = getMap(id); const pt = mp.spawnPoint || (() => { const p = mp.portals[0]; const [ix, iy] = inward(p.side); return [p.x + ix * 3, p.y + iy * 3]; })(); warpTo(id, pt[0], pt[1]); }; }
      h += btn('back', '« Back'); acts.back = () => { c.tab = 'main'; };
    } else if (c.tab === 'storage') {
      h += `<div class="tabs"><button data-n="back">« Back</button></div><div class="two"><div><h4>Inventory</h4><div class="list">`; P.inv.forEach((it, i) => { h += `<div class="shoprow"><img src="${iconURL(it.id)}"><span>${esc(itemName(it))}${it.qty > 1 ? ' x' + it.qty : ''}</span><button data-n="d1:${i}">1</button>${it.qty > 1 ? `<button data-n="da:${i}">All</button>` : ''}</div>`; acts['d1:' + i] = () => stor(i, 1); acts['da:' + i] = () => stor(i, P.inv[i].qty); });
      h += `</div></div><div><h4>Storage (${P.storage.length}/100)</h4><div class="list">`; P.storage.forEach((it, i) => { h += `<div class="shoprow"><img src="${iconURL(it.id)}"><span>${esc(itemName(it))}${it.qty > 1 ? ' x' + it.qty : ''}</span><button data-n="w1:${i}">1</button>${it.qty > 1 ? `<button data-n="wa:${i}">All</button>` : ''}</div>`; acts['w1:' + i] = () => unstor(i, 1); acts['wa:' + i] = () => unstor(i, P.storage[i].qty); }); h += '</div></div></div>'; acts.back = () => { c.tab = 'main'; };
    }
  } else if (k === 'healer') {
    h += `<p>${P.baseLv <= 40 ? 'Blessings of the gods, free of charge for adventurers up to Lv 40.' : 'My services cost a small donation.'}</p>`; const fee = P.baseLv <= 40 ? 0 : P.baseLv * 5;
    h += btn('heal', `Heal me (${fee}z)`) + btn('buff', `Bless + Agility (${fee}z)`) + btn('cure', 'Cure all ailments');
    acts.heal = () => { if (P.zeny < fee) return npcMsg('Not enough Zeny.'); P.zeny -= fee; maxHeal(); npcMsg('You feel refreshed!'); }; acts.buff = () => { if (P.zeny < fee) return npcMsg('Not enough Zeny.'); P.zeny -= fee; const l = clamp(Math.ceil(P.baseLv / 10), 1, 10); addBuff('bless', 'Blessing', 240000, { str: l, dex: l, int: l }, l); addBuff('incagi', 'Increase AGI', 240000, { agi: l + 2, spdPct: 25 }, l); npcMsg('May the gods watch over you.'); }; acts.cure = () => { cleanse(['poison', 'blind', 'silence', 'curse', 'bleed', 'freeze', 'stun']); npcMsg('All ailments cured.'); };
  } else if (k === 'job') {
    const J = JOBS[P.job]; h += `<p>You are a <b>${J.n}</b> — Base ${P.baseLv}, Job ${P.jobLv}/${J.max}.</p>`;
    if (P.job === 'novice') { if (P.jobLv >= 10) { h += '<p>Choose your path!</p>'; for (const j of FIRST) { h += btn('j:' + j, 'Become a ' + JOBS[j].n); acts['j:' + j] = () => changeJob(j); } } else h += '<p>Reach <b>Job Level 10</b> as a Novice to change jobs.</p>'; }
    else if (J.tier === 1) { if (P.jobLv >= 40 && P.baseLv >= 40) { h += '<p>You are ready for your 2nd job!</p>'; for (const j of SECOND[P.job]) { h += btn('j:' + j, 'Become a ' + JOBS[j].n); acts['j:' + j] = () => changeJob(j); } } else h += '<p>Reach <b>Job Level 40</b> and <b>Base Level 40</b> for a 2nd job.</p>'; }
    else h += '<p>You have reached the highest job available. Rune Midgarts salutes you.</p>';
    const fee = P.baseLv * 100; h += '<hr>' + btn('rs', `Reset stats (${fmt(fee)}z)`) + btn('rk', `Reset skills (${fmt(fee)}z)`);
    acts.rs = () => { if (P.zeny < fee) return npcMsg('Not enough Zeny.'); P.zeny -= fee; let tot = 48; for (let l = 2; l <= P.baseLv; l++) tot += Math.floor(l / 5) + 3; P.stats = { str: 1, agi: 1, vit: 1, int: 1, dex: 1, luk: 1 }; P.statPts = tot; recalc(); npcMsg('Stats reset.'); };
    acts.rk = () => { if (P.zeny < fee) return npcMsg('Not enough Zeny.'); P.zeny -= fee; let tot = 0; for (const id in P.skills) tot += P.skills[id]; P.skillPts += tot; P.skills = {}; P.hotbar = P.hotbar.map(h2 => h2 && h2.k === 'skill' ? null : h2); P.buffs = {}; recalc(); npcMsg('Skills reset.'); };
  } else if (k === 'quest') {
    h += '<p>Hunting contracts. Complete them for rewards!</p>';
    for (const q of QUESTS) { const st = P.quests[q.id]; if (st) { const done = st.cnt >= q.cnt; h += `<div class="shoprow"><span><b>${q.n}</b> ${MON[q.mon].n} ${Math.min(st.cnt, q.cnt)}/${q.cnt}</span>${done ? `<button data-n="c:${q.id}">Turn in</button>` : '<span class="dim">in progress</span>'}</div>`; acts['c:' + q.id] = () => { delete P.quests[q.id]; P.zeny += q.zeny; gainExp(q.exp, Math.floor(q.exp / 2)); addItem(q.item[0], q.item[1]); log(`Quest "${q.n}" complete!`, 'lvl'); npcMsg('Well done! Here is your reward.'); }; }
    else { const ok = P.baseLv >= q.minLv; h += `<div class="shoprow"><span><b>${q.n}</b> Lv${q.minLv}+ · ${MON[q.mon].n} x${q.cnt}<br><span class="dim">${fmt(q.zeny)}z, ${fmt(q.exp)} EXP, ${ITEMS[q.item[0]].n} x${q.item[1]}</span></span><button data-n="a:${q.id}" ${ok ? '' : 'disabled'}>Accept</button></div>`; acts['a:' + q.id] = () => { if (Object.keys(P.quests).length >= 5) return npcMsg('You can only hold 5 contracts.'); P.quests[q.id] = { cnt: 0 }; npcMsg('Contract accepted: ' + q.n); }; } }
  } else if (k === 'refine') {
    h += '<p>I can refine your equipment. Failure <b>destroys</b> the item! Safe up to +4 (armor) / +7..+4 (weapon Lv1..4).</p><div class="list">';
    for (const [slot, nm] of [['weapon', 'Weapon'], ['armor', 'Armor'], ['shield', 'Shield'], ['head', 'Head'], ['garment', 'Garment'], ['shoes', 'Shoes']]) { const it = P.eq[slot]; if (!it) continue; const d = ITEMS[it.id]; const info = refineInfo(it); h += `<div class="shoprow"><img src="${iconURL(it.id)}"><span>${nm}: ${esc(itemName(it))}<br><span class="dim">${info.max ? 'MAX' : `+${it.ref + 1}: ${info.rate}% · ${ITEMS[info.ore].n} + ${fmt(info.fee)}z`}</span></span><button data-n="r:${slot}" ${info.max || countItem(info.ore) < 1 || P.zeny < info.fee ? 'disabled' : ''}>Refine</button></div>`; acts['r:' + slot] = () => doRefine(slot); }
    h += '</div><h4>Buy ore</h4>'; for (const id of SHOPS.ore) { h += `<div class="shoprow"><img src="${iconURL(id)}"><span>${ITEMS[id].n} (have ${countItem(id)})</span><b>${fmt(ITEMS[id].price)}z</b><button data-n="o:${id}" ${P.zeny >= ITEMS[id].price ? '' : 'disabled'}>Buy</button></div>`; acts['o:' + id] = () => buy(id, 1); }
  } else if (k === 'alch') {
    const pl = skillLv('pharmacy'); h += `<p>Pharmacy craft. Your Pharmacy skill: <b>${pl}</b> (Alchemists can learn it).</p><div class="list">`;
    for (const r of RECIPES) { const can = pl >= r.req && r.mats.every(([i, q]) => countItem(i) >= q); h += `<div class="shoprow"><img src="${iconURL(r.out)}"><span>${ITEMS[r.out].n}<br><span class="dim">${r.mats.map(([i, q]) => ITEMS[i].n + ' x' + q).join(', ')} · Pharmacy ${r.req}</span></span><button data-n="m:${r.out}" ${can ? '' : 'disabled'}>Make</button></div>`; acts['m:' + r.out] = () => { const chance = clamp(55 + pl * 4 + P.d.int / 3 + P.d.dex / 3 + P.d.luk / 3, 10, 98); for (const [i, q] of r.mats) removeItem(i, q); if (rf() * 100 < chance) { addItem(r.out, 1); npcMsg(`Success! You made a ${ITEMS[r.out].n}.`); } else npcMsg('The mixture failed...'); }; }
    h += '</div>';
  } else if (k === 'pet') {
    h += '<p>Tame monsters with their favorite food (buy at the Tool Dealer): Unripe Apple→Poring, Carrot Juice→Lunatic, Sweet Honey→Fabre, Orange Juice→Drops. Use the item near the monster. Feed Pet Food to keep it happy; at 300+ intimacy it grants bonuses.</p>';
    if (P.pet) { h += `<p>Your <b>${PETS[P.pet.type].n}</b> — Hunger ${Math.floor(P.pet.hunger)}/100, Intimacy ${Math.floor(P.pet.intim)}/1000<br><span class="dim">Bonus: ${modsText(PETS[P.pet.type].mods, true)}</span></p>` + btn('feed', 'Feed (Pet Food)') + btn('ret', 'Return pet to the wild'); acts.feed = () => { const i = P.inv.findIndex(x => x.id === 'pet_food'); if (i < 0) return npcMsg('You have no Pet Food.'); useItem(i); }; acts.ret = () => { P.pet = null; G.pet = null; recalc(); npcMsg('Your pet waves goodbye...'); }; }
    else h += '<p>You have no pet.</p>';
  } else if (k === 'guide') {
    h += `<p>Welcome to Rune-Midgarts, adventurer!</p><p class="dim">• Left-click: move / attack / talk · WASD: walk · 1-9: hotbar skills · Z/X: red/blue potion<br>• C stats · I inventory · K skills · Q quests · R sit/rest · Space: auto-target · F: loot · M: sound<br>• Change job at Job Master at Novice Job Lv10.<br>• Save your return point with Kafra; Butterfly Wing takes you back there.<br>• Ground skills (Thunderstorm, Sanctuary…) aim at the mouse cursor.<br>• Dungeons get dangerous: Payon Forest → Orc Dungeon → Glast Heim. MVPs roam each one.</p>`;
  }
  h += '<button class="wide close" data-n="close">Close</button>'; acts.close = () => { closeAll(); };
  bodyEl.innerHTML = h;
  bodyEl.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const a = acts[b.dataset.n]; if (a) { a(); } dirty = true; renderNpc(); });
}
function buy(id, q) { const d = ITEMS[id], p = buyPrice(d) * q; if (P.zeny < p) return; if (weightPct() >= 100) return npcMsg('You are carrying too much!'); P.zeny -= p; addItem(id, q); sfx('pick'); }
function sell(i, q) { const it = P.inv[i]; if (!it) return; const d = ITEMS[it.id]; P.zeny += sellPrice(d) * q; if (it.qty > 1 && q < it.qty) it.qty -= q; else P.inv.splice(i, 1); recalcWeightOnly(); sfx('pick'); }
function stor(i, q) { const it = P.inv[i]; if (!it) return; if (stackable(ITEMS[it.id])) { const s = P.storage.find(x => x.id === it.id); if (s) s.qty += q; else if (P.storage.length < 100) P.storage.push({ id: it.id, qty: q }); else return; if (it.qty > q) it.qty -= q; else P.inv.splice(i, 1); } else { if (P.storage.length >= 100) return; P.storage.push(it); P.inv.splice(i, 1); } recalcWeightOnly(); }
function unstor(i, q) { const it = P.storage[i]; if (!it) return; if (stackable(ITEMS[it.id])) { addItem(it.id, q); if (it.qty > q) it.qty -= q; else P.storage.splice(i, 1); } else { P.inv.push(it); P.storage.splice(i, 1); } recalcWeightOnly(); }
const REF_SAFE = { weapon: [0, 7, 6, 5, 4], other: [0, 4, 4, 4, 4] };
function refineInfo(it) {
  const d = ITEMS[it.id], isW = d.slot === 'weapon'; const safe = isW ? REF_SAFE.weapon[d.wlv] : 4; const ref = it.ref || 0;
  const ore = isW ? ['', 'phracon', 'emveretarcon', 'oridecon', 'oridecon'][d.wlv] : 'elunium'; const fee = isW ? [0, 50, 200, 5000, 20000][d.wlv] : 2000;
  const tbl = [60, 40, 40, 20, 10, 10]; const rate = ref < safe ? 100 : tbl[Math.min(5, ref - safe)];
  return { max: ref >= 10, rate, ore, fee };
}
function doRefine(slot) {
  const it = P.eq[slot]; const inf = refineInfo(it); if (inf.max || countItem(inf.ore) < 1 || P.zeny < inf.fee) return; removeItem(inf.ore, 1); P.zeny -= inf.fee;
  if (rf() * 100 < inf.rate) { it.ref = (it.ref || 0) + 1; npcMsg(`Success! ${ITEMS[it.id].n} is now +${it.ref}.`); G.flash = .3; sfx('lvl'); }
  else { P.eq[slot] = null; npcMsg(`*clang* The ${ITEMS[it.id].n} shattered into pieces...`); log('Your equipment was destroyed!', 'warn'); }
  recalc();
}
const JOBKIT = { swordman: ['sword0'], mage: ['rod0'], archer: ['bow0', ['arrow', 500]], acolyte: ['mace0'], merchant: ['axe0'], thief: ['dagger0'], knight: ['spear1'], crusader: ['spear1', 'shield'], wizard: ['rod1'], sage: ['book1'], hunter: ['bow1', ['arrow', 500]], bard: ['instrument0'], priest: ['mace1'], monk: ['knuckle0'], blacksmith: ['axe1'], alchemist: ['axe0', ['red_herb', 20], ['empty_bottle', 20]], assassin: ['katar0'], rogue: ['dagger1'] };
function changeJob(j) { P.job = j; P.jobLv = 1; P.jexp = 0; for (const k of JOBKIT[j] || []) { if (Array.isArray(k)) addItem(k[0], k[1]); else addItem(k, 1); } for (const slot in P.eq) { const it = P.eq[slot]; if (it && ITEMS[it.id].slot === 'weapon' && !JOBS[j].wp.includes(ITEMS[it.id].wt)) unequip('weapon'); } recalc(); maxHeal(); log(`You became a ${JOBS[j].n}! Starter equipment granted.`, 'lvl'); G.flash = .6; sfx('lvl'); npcCur.msg = `Congratulations, ${JOBS[j].n}!`; }

// ---------- maps & warping ----------
function getMap(id) { return G.mapCache[id] || (G.mapCache[id] = mkMap(id)); }
function warpTo(id, x, y, fromId) {
  const prev = G.map;
  G.map = getMap(id); G.occ.clear(); G.mons = []; G.drops = []; G.fx = []; G.zones = []; G.traps = []; G.texts = []; G.later = [];
  P.moving = false; P.path = []; P.target = null; P.casting = null; P.queued = null;
  let c = G.map.walk(x, y) ? [x, y] : freeCellNear(x, y, 5, false) || [x, y]; actorPlace(P, c[0], c[1]);
  // npcs
  G.npcs = G.map.npcDefs.map(d => { const n = { k: d.kind, n: d.n, x: d.x, y: d.y, look: d.look }; G.map.block[G.map.I(d.x, d.y)] = 1; return n; });
  setupMapSpawns(); initPet(); G.flash = .8;
  const [px, py] = actorPx(P); G.cam.x = px - VW / 2; G.cam.y = py - VH / 2; updateCamera();
  $('mapname').textContent = G.map.n + (G.map.def.lvl ? ` (Lv ${G.map.def.lvl})` : ''); buildMini(); log(`— ${G.map.n} —`, 'sys'); closeAll(); uiDirty();
  if (G.map.safe) maxHealIfTown();
}
function maxHealIfTown() { }
function enterPortal(p) {
  const to = p.to, from = G.map.id; const mp = getMap(to); const back = mp.portals.find(q => q.to === from) || mp.portals[0]; const [ix, iy] = inward(back.side);
  warpTo(to, back.x + ix * 2, back.y + iy * 2, from); saveGame(true);
}
function buildMini() {
  const m = G.map; mini = document.createElement('canvas'); mini.width = m.w; mini.height = m.h; const g = mini.getContext('2d');
  const cols = { [TL.GRASS]: '#3a7a30', [TL.GRASS2]: '#336a2a', [TL.FLOWER]: '#3a7a30', [TL.DIRT]: '#a08050', [TL.COBBLE]: '#9a9488', [TL.WATER]: '#2a60b0', [TL.SAND]: '#c8b478', [TL.CAVE]: '#5a4a48', [TL.CAVEWALL]: '#1a1018', [TL.BRICK]: '#4a4a5c', [TL.BWALL]: '#14141e', [TL.WOOD]: '#806038', [TL.MOSS]: '#3a4a38' };
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { g.fillStyle = m.block[y * m.w + x] && m.deco[y * m.w + x] ? '#1c4a20' : cols[m.tiles[y * m.w + x]]; g.fillRect(x, y, 1, 1); }
  for (const b of m.bigs) { g.fillStyle = '#6a3a28'; g.fillRect(b.x, b.y, b.w, b.h); }
}
function drawMini() {
  const c = $('minimap'), g = c.getContext('2d'); const m = G.map; if (!mini) return; const sc = Math.min(c.width / m.w, c.height / m.h);
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false; g.drawImage(mini, 0, 0, m.w * sc, m.h * sc);
  g.fillStyle = '#6cf'; for (const p of m.portals) g.fillRect(p.x * sc - 1, p.y * sc - 1, 4, 4);
  g.fillStyle = '#4f4'; for (const n of G.npcs) g.fillRect(n.x * sc, n.y * sc, 2, 2);
  for (const mo of G.mons) if (!mo.dead && dist(mo.x, mo.y, P.x, P.y) < 22) { g.fillStyle = mo.def.mvp ? '#ff0' : '#f44'; g.fillRect(mo.x * sc, mo.y * sc, mo.def.mvp ? 4 : 2, mo.def.mvp ? 4 : 2); }
  g.fillStyle = '#fff'; g.fillRect(P.x * sc - 1, P.y * sc - 1, 4, 4);
}

// ---------- save / load ----------
function saveGame(silent) {
  if (!P || P.dead) return; try {
    const o = JSON.parse(JSON.stringify({ ...P, path: [], target: null, casting: null, queued: null, buffs: {}, st: {}, d: undefined, atkAnim: 0 })); o.map = G.map.id; o.x = P.x; o.y = P.y; o.t = Date.now();
    localStorage.setItem('ro2d_save', JSON.stringify(o)); if (!silent) log('Game saved.', 'sys');
  } catch (e) { console.warn(e); }
}
function loadGame() { try { const s = localStorage.getItem('ro2d_save'); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function startGame(p, fresh) {
  P = p; G.player = P; P.buffs = {}; P.st = {}; P.cds = {}; P.path = []; P.d = {}; P.moving = false; P.dead = false;
  const mapId = P.map || 'prontera'; recalc(); if (fresh) { giveStarter(); recalc(); maxHeal(); } else { P.hp = Math.max(1, P.hp); }
  G.clock = 600; G.map = null; G.cam.x = G.cam.y = 0;
  const sx = fresh ? 23 : P.x, sy = fresh ? 32 : P.y; P.x = sx; P.y = sy;
  warpTo(mapId, sx, sy); recalc(); P.hp = Math.min(P.hp, P.d.maxHp); if (fresh) maxHeal();
  $('title').classList.add('hide'); $('game').classList.remove('hide'); uiDirty(); if (fresh) { log('Welcome to Rune-Midgarts! Visit the Guide near the fountain.', 'lvl'); log('Tip: press K for skills, C for stats. Hunt Porings south of town!', 'sys'); }
  if (!G.running) { G.running = true; requestAnimationFrame(frame); }
}
function showDeath() { $('death').classList.remove('hide'); }
function hideDeath() { $('death').classList.add('hide'); }

// ---------- input ----------
const keys = {};
function openChat() { const c = $('chat'); c.classList.remove('hide'); c.focus(); for (const k in keys) keys[k] = false; }
function tileAt(e) { const r = cv.getBoundingClientRect(); const sx = (e.clientX - r.left) / r.width * VW, sy = (e.clientY - r.top) / r.height * VH; const cx = G.rcx ?? G.cam.x, cy = G.rcy ?? G.cam.y; return [Math.floor((sx + cx) / TS), Math.floor((sy + cy) / TS), sx, sy]; }
function monAtPixel(sx, sy) {
  const wx = sx + (G.rcx ?? G.cam.x), wy = sy + (G.rcy ?? G.cam.y); let best = null, bd = 1e9;
  for (const m of G.mons) { if (m.dead) continue; const spr = monSprite(m.def.look), [px, py] = actorPx(m); const x0 = px + 8 - spr.width / 2, y0 = py + 16 - spr.height; if (wx >= x0 - 2 && wx <= x0 + spr.width + 2 && wy >= y0 - 2 && wy <= y0 + spr.height + 2) { const dd = Math.abs(wy - (y0 + spr.height / 2)); if (dd < bd) { bd = dd; best = m; } } }
  return best;
}
function onMouseMove(e) { const [tx, ty, sx, sy] = tileAt(e); G.mouse.tx = tx; G.mouse.ty = ty; G.hover = monAtPixel(sx, sy); G.hoverNpc = G.npcs.find(n => n.x === tx && n.y === ty) || G.npcs.find(n => Math.abs(n.x - tx) <= 0 && Math.abs(n.y - ty + 1) <= 0); cv.style.cursor = G.hover ? 'crosshair' : G.hoverNpc ? 'pointer' : 'default'; }
function onMouseDown(e) {
  if (!P || P.dead) return; e.preventDefault(); const [tx, ty, sx, sy] = tileAt(e); G.mouse.tx = tx; G.mouse.ty = ty;
  if (e.button === 2) { P.target = null; P.path = []; P.queued = null; G.aimSkill = null; return; }
  if (G.aimSkill) { const id = G.aimSkill; G.aimSkill = null; useSkill(id); return; }
  if (P.buffs.hiding) return;
  const m = monAtPixel(sx, sy); const npc = G.npcs.find(n => (n.x === tx && n.y === ty) || (n.x === tx && n.y === ty + 1));
  const dr = G.drops.find(d => d.x === tx && d.y === ty);
  P.sitting = false; P.interact = null;
  if (m) { P.target = m; P.path = []; G.hover = m; }
  else if (npc) { P.target = null; P.interact = npc; P.path = findPath(G.map, P.x, P.y, npc.x, npc.y, { range: 2 }) || []; }
  else if (dr) { P.target = null; P.interact = dr; P.path = findPath(G.map, P.x, P.y, dr.x, dr.y, { range: 0 }) || []; }
  else { if (G.autoOn) G.autoPause = G.time + 2500; P.target = null; P.queued = null; let tx2 = tx, ty2 = ty; if (!G.map.inb(tx, ty)) return; const rg = G.map.walk(tx, ty) ? 0 : 1; const path = findPath(G.map, P.x, P.y, tx, ty, { range: rg, partial: true }); P.path = path || []; if (P.path.length === 0 && (P.x !== tx || P.y !== ty)) { } }
}
function bindInput() {
  cv.addEventListener('mousemove', onMouseMove); cv.addEventListener('mousedown', onMouseDown); cv.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keydown', e => {
    if (!P || e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase(); keys[k] = true;
    if (/^[1-9]$/.test(k)) { hotkey(+k - 1); e.preventDefault(); return; }
    switch (k) {
      case 'c': toggleWin('statwin'); break; case 'i': toggleWin('invwin'); break; case 'k': toggleWin('skillwin'); break; case 'q': toggleWin('questwin'); break;
      case 'escape': if (G.aimSkill) G.aimSkill = null; else if (!$('helpwin').classList.contains('hide') || document.querySelector('.win:not(.hide)')) closeAll(); else { P.target = null; P.queued = null; P.path = []; } break;
      case 'z': useBest(['white_potion', 'yellow_potion', 'orange_potion', 'red_potion', 'red_herb', 'apple']); break; case 'x': useBest(['blue_potion']); break;
      case 'r': if (!P.moving && !P.dead) { P.sitting = !P.sitting; log(P.sitting ? 'You sit down to rest.' : 'You stand up.'); } break;
      case ' ': { e.preventDefault(); let b = null, bd = 99; for (const m of G.mons) { if (m.dead) continue; const dd = dist(m.x, m.y, P.x, P.y); if (dd < bd && dd < 12) { bd = dd; b = m; } } if (b) { P.target = b; P.path = []; } break; }
      case 'f': { for (const d of G.drops) if (dist(d.x, d.y, P.x, P.y) <= 3 && !(d.noPick > G.time)) pickupDrop(d); break; }
      case 'm': window.SOUND_ON = !window.SOUND_ON; log('Sound ' + (window.SOUND_ON ? 'on' : 'off')); break;
      case 'h': toggleWin('helpwin'); break; case 'l': P.autoLoot = !P.autoLoot; log('Auto-loot ' + (P.autoLoot ? 'on' : 'off')); break;
      case 'tab': e.preventDefault(); break;
      case 'enter': e.preventDefault(); openChat(); break;
      case 't': toggleAuto(); break;
      case 'g': toggleWin('autowin'); break;
    }
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  $('hotbar').addEventListener('mousedown', e => { const s = e.target.closest('.slot'); if (!s) return; const i = +s.dataset.i; if (e.button === 2) { P.hotbar[i] = null; dirty = true; } else hotkey(i); });
  $('hotbar').addEventListener('contextmenu', e => e.preventDefault());
  document.querySelectorAll('.win .x').forEach(b => b.onclick = () => { b.closest('.win').classList.add('hide'); npcCur = null; });
  $('btnstat').onclick = () => toggleWin('statwin'); $('btninv').onclick = () => toggleWin('invwin'); $('btnskill').onclick = () => toggleWin('skillwin'); $('btnquest').onclick = () => toggleWin('questwin'); $('btnhelp').onclick = () => toggleWin('helpwin'); $('btnsave').onclick = () => saveGame();
  $('respawn').onclick = respawnPlayer;
  $('btnauto').onclick = () => toggleWin('autowin');
  const ch = $('chat'); ch.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { const t = ch.value.trim(); ch.value = ''; ch.classList.add('hide'); ch.blur(); if (t) runChat(t); } else if (e.key === 'Escape') { ch.value = ''; ch.classList.add('hide'); ch.blur(); } });
  ch.addEventListener('keyup', e => e.stopPropagation()); buildAutoWin(); buildGmWin();
  const tip = $('tip'); document.addEventListener('mousemove', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t) { tip.innerHTML = t.dataset.tip; tip.classList.remove('hide'); tip.style.left = Math.min(window.innerWidth - 230, e.clientX + 14) + 'px'; tip.style.top = Math.min(window.innerHeight - tip.offsetHeight - 6, e.clientY + 12) + 'px'; } else tip.classList.add('hide'); });
  document.querySelectorAll('.win .hd').forEach(h => { let dx, dy, w = h.parentElement, drag = false; h.addEventListener('mousedown', e => { if (e.target.classList.contains('x')) return; drag = true; const r = w.getBoundingClientRect(); dx = e.clientX - r.left; dy = e.clientY - r.top; w.style.zIndex = 20 + (toggleWin.z = (toggleWin.z || 0) + 1); }); window.addEventListener('mousemove', e => { if (drag) { w.style.left = (e.clientX - dx) + 'px'; w.style.top = (e.clientY - dy) + 'px'; w.style.right = 'auto'; } }); window.addEventListener('mouseup', () => drag = false); });
}
function hotkey(i) { const h = P.hotbar[i]; if (!h || P.dead) return; if (h.k === 'item') { const idx = P.inv.findIndex(x => x.id === h.id); if (idx >= 0) useItem(idx); else log('Out of ' + ITEMS[h.id].n, 'warn'); } else { const s = SK[h.id]; if (s.t === 'aoeGround' || s.t === 'trap') { if (G.aimSkill === h.id) { G.aimSkill = null; useSkill(h.id); } else { G.aimSkill = h.id; log(`Click to cast ${s.n} (or press again).`); } } else useSkill(h.id); } }
function useBest(ids) { for (const id of ids) { const idx = P.inv.findIndex(x => x.id === id); if (idx >= 0) { useItem(idx); return; } } log('You have none.', 'warn'); }

// ---------- update loop ----------
function updatePlayer(dt) {
  const d = P.d; P.playTime += dt;
  if (P.dead) return;
  // timers: buffs
  for (const id in P.buffs) { const b = P.buffs[id]; if (G.time > b.until) { delete P.buffs[id]; recalc(); dirty = true; } }
  for (const k in P.st) if (P.st[k] < G.time) { delete P.st[k]; if (k === 'curse' || k === 'blind' || k === 'slow') recalc(); }
  // regen & dots
  P.nextTick -= dt; if (P.nextTick <= 0) {
    P.nextTick = 1000;
    const heavy = weightPct() >= 50; const mult = (P.sitting ? 3 : 1);
    if (pStat('poison')) { const dmg = Math.max(2, Math.floor(d.maxHp * .015)); if (P.hp - dmg > d.maxHp * .1) { P.hp -= dmg; floatText(...pcenter(), dmg, '#a6f', { size: 7 }); } }
    else if (pStat('bleed')) { const dmg = Math.max(2, Math.floor(d.maxHp * .01)); P.hp = Math.max(1, P.hp - dmg); floatText(...pcenter(), dmg, '#f44', { size: 7 }); }
    else if (!heavy && !(P.moving) && P.hp < d.maxHp) { P.hp = Math.min(d.maxHp, P.hp + (1 + d.vit / 5 + d.maxHp / 200) * (1 + d.hpRegen / 100) * .6 * mult * (P.moving ? .5 : 1)); }
    if (!heavy && P.sp < d.maxSp && !pStat('poison')) P.sp = Math.min(d.maxSp, P.sp + (1 + d.int / 6 + d.maxSp / 100) * (1 + d.spRegen / 100) * .45 * mult);
    if (P.buffs.hiding || P.buffs.cloak) { P.sp -= 2; if (P.sp <= 0) { P.sp = 0; removeBuff('hiding'); removeBuff('cloak'); } }
    if (P.buffs.maximize) { P.sp -= 1; if (P.sp <= 0) { P.sp = 0; removeBuff('maximize'); } }
    if (G.map.safe) { /* town: faster recovery */ P.hp = Math.min(d.maxHp, P.hp + d.maxHp * .004); }
    if (Math.floor(G.time / 30000) !== Math.floor((G.time - 1000) / 30000)) saveGame(true);
    dirty = true;
  }
  if (G.gmInfSp) P.sp = d.maxSp;
  if (G.autoOn) autoMaintain();
  const stunned = inactive();
  // casting
  if (P.casting) {
    const c = P.casting; if (G.time >= c.t0 + c.dur) { P.casting = null; if (!c.tgt || !c.tgt.dead) execSkill(c.id, c.lv, c.tgt, c.tile); }
    else if ((P.path.length || P.moving) && !d.freeCast) { P.casting = null; log('Cast cancelled.', 'warn'); }
    if (P.casting) { actorUpdateMove(P, dt * 0 + dt); return; }
  }
  if (actorUpdateMove(P, dt)) onStepDone();
  if (P.moving || stunned) return;
  autoLootNear();
  if (G.autoOn) autoFarmTick(dt);
  if (P.sitting || P.buffs.hiding) { return; }
  // queued skill
  if (P.queued) { const q = P.queued; if (!q.tgt || q.tgt.dead) P.queued = null; else { const s = SK[q.id]; const rg = Math.floor(s.range + .01 + (s.t === 'ranged' && P.d.wt === 'bow' ? (P.d.mods.bowRange || 0) : 0)); if (dist(P.x, P.y, q.tgt.x, q.tgt.y) <= rg) { P.queued = null; useSkill(q.id, true); return; } if (!P.path.length || P.repathT <= 0) { P.path = findPath(G.map, P.x, P.y, q.tgt.x, q.tgt.y, { range: rg, partial: true }) || []; P.repathT = 300; } } }
  // target
  const t = P.target;
  if (t && t.dead) P.target = null;
  else if (t && !P.queued) {
    const rg = Math.floor(d.range + .01);
    if (dist(P.x, P.y, t.x, t.y) <= rg) { P.path = []; if (G.map.safe) { P.target = null; } else if (G.time >= P.nextAtk) { if (weightPct() >= 90) { log('You are carrying too much to attack.', 'warn'); P.target = null; } else basicAttack(t); } else P.dir = Math.abs(t.x - P.x) >= Math.abs(t.y - P.y) ? (t.x < P.x ? 1 : 2) : (t.y < P.y ? 3 : 0); }
    else { P.repathT -= dt; if (!P.path.length || P.repathT <= 0) { P.path = findPath(G.map, P.x, P.y, t.x, t.y, { range: rg, partial: true }) || []; P.repathT = 350; } }
  }
  if (P.repathT > 0) P.repathT -= dt;
  // keyboard
  let kx = 0, ky = 0; if (keys['a'] || keys['arrowleft']) kx = -1; else if (keys['d'] || keys['arrowright']) kx = 1; if (keys['w'] || keys['arrowup']) ky = -1; else if (keys['s'] || keys['arrowdown']) ky = 1;
  if (kx || ky) { if (G.autoOn) G.autoPause = G.time + 2500; P.path = []; P.target = null; P.queued = null; P.interact = null; if (P.casting) return; if (!(kx && ky && (!canStep(P, P.x + kx, P.y + ky)))) { if (canStep(P, P.x + kx, P.y + ky)) actorStep(P, P.x + kx, P.y + ky, d.stepMs); else if (kx && ky) { if (canStep(P, P.x + kx, P.y)) actorStep(P, P.x + kx, P.y, d.stepMs); else if (canStep(P, P.x, P.y + ky)) actorStep(P, P.x, P.y + ky, d.stepMs); } } else { if (canStep(P, P.x + kx, P.y)) actorStep(P, P.x + kx, P.y, d.stepMs); else if (canStep(P, P.x, P.y + ky)) actorStep(P, P.x, P.y + ky, d.stepMs); } return; }
  // path following
  if (P.path.length) { const [nx, ny] = P.path[0]; if (canStep(P, nx, ny)) { P.path.shift(); actorStep(P, nx, ny, d.stepMs); } else { if (!P.target) P.path = []; else P.path = []; } }
  else if (P.interact) {
    const it = P.interact;
    if (it.k !== undefined) { if (dist(P.x, P.y, it.x, it.y) <= 2) { P.interact = null; openNpc(it); } }
    else if (it.it) { if (P.x === it.x && P.y === it.y) { P.interact = null; pickupDrop(it); } }
    else P.interact = null;
  }
}
function onStepDone() {
  for (const p of G.map.portals) if (p.x === P.x && p.y === P.y) { enterPortal(p); return; }
  autoLootNear();
}
function autoLootNear() { if (P.autoLoot) for (const d of G.drops.slice()) if (dist(d.x, d.y, P.x, P.y) <= 1 && !(d.noPick > G.time)) pickupDrop(d); }
function frame(ts) {
  const now = performance.now(); let dt = now - (frame.last || now); frame.last = now; dt = Math.min(dt, 60); G.time += dt; G.dt = dt;
  if (P && G.map) {
    G.clock += dt / 1000 * 3; updatePlayer(dt); updateMons(dt); updateTraps(); updatePet(dt);
    for (let i = G.later.length - 1; i >= 0; i--) { /* process in order below */ }
    const due = G.later.filter(l => l.t <= G.time); if (due.length) { G.later = G.later.filter(l => l.t > G.time); due.sort((a, b) => a.t - b.t).forEach(l => l.fn()); }
    for (let i = G.zones.length - 1; i >= 0; i--) { const z = G.zones[i]; if (G.time >= z.next) { tickZone(z); z.left--; z.next += z.tickMs; if (z.left <= 0) G.zones.splice(i, 1); } }
    G.fx = G.fx.filter(f => G.time - f.t0 < f.dur); G.texts = G.texts.filter(t => G.time - t.t0 < t.dur);
    G.drops = G.drops.filter(d => d.t > G.time);
    for (const d of G.rain) { d.y += d.s * dt / 1000; d.x -= d.s * .3 * dt / 1000; if (d.y > VH) { d.y = -5; d.x = Math.random() * VW + 40; } }
    G.shake = Math.max(0, G.shake - dt * .02); G.flash = Math.max(0, G.flash - dt * .0015);
    G.hover = G.hover && !G.hover.dead ? G.hover : null; if (P.target && P.target.dead) P.target = null;
    if (!P.dead) { /* pet follow etc */ }
    render(); drawMini();
    frame.ui = (frame.ui || 0) + dt; if (frame.ui > 100) { frame.ui = 0; dirty = true; refreshUI(); } else if (dirty) { refreshUI(); }
  }
  requestAnimationFrame(frame);
}

// ---------- title screen ----------
let selHair = 0, selSkin = 0;
function initTitle() {
  const hp = $('hairpick'); hp.innerHTML = HAIRS.map((c, i) => `<span class="sw ${i === 0 ? 'on' : ''}" data-h="${i}" style="background:${c}"></span>`).join(''); hp.querySelectorAll('.sw').forEach(s => s.onclick = () => { selHair = +s.dataset.h; hp.querySelectorAll('.sw').forEach(x => x.classList.remove('on')); s.classList.add('on'); drawPreview(); });
  const sp = $('skinpick'); sp.innerHTML = SKINS.map((c, i) => `<span class="sw ${i === 0 ? 'on' : ''}" data-s="${i}" style="background:${c}"></span>`).join(''); sp.querySelectorAll('.sw').forEach(s => s.onclick = () => { selSkin = +s.dataset.s; sp.querySelectorAll('.sw').forEach(x => x.classList.remove('on')); s.classList.add('on'); drawPreview(); });
  drawPreview();
  $('newgame').onclick = () => { const nm = ($('pname').value || 'Hero').trim().slice(0, 12) || 'Hero'; const p = newPlayer(nm, selHair, selSkin); startGame(p, true); };
  const sv = loadGame(); if (sv) { $('cont').classList.remove('hide'); $('cont').textContent = `Continue — ${sv.name} (${JOBS[sv.job].n} Lv${sv.baseLv}/${sv.jobLv}) @ ${MAPS[sv.map || 'prontera'].n}`; $('cont').onclick = () => { startGame(sv, false); }; }
}
function drawPreview() { const c = $('preview'), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, c.width, c.height); const s = charSprite({ job: 'novice', hair: HAIRS[selHair], skin: SKINS[selSkin], dir: 0, anim: 'idle', wp: window.selWp || 'dagger', job: window.selJob || 'novice' }); g.drawImage(s, 0, 0, 24, 32, 12, 12, 112, 148); }
window.addEventListener('load', () => { initRender($('screen')); bindInput(); initTitle(); window.G = G; });


// ===================== CHAT & COMMANDS =====================
function runChat(t) {
  if (t[0] !== '/') { log(`${P.name}: ${t}`, 'sys'); const [x, y] = pcenter(); floatText(x, y - 22, t.slice(0, 30), '#fff', { size: 7, dur: 2200 }); return; }
  const cmd = t.slice(1).trim().split(/\s+/)[0].toLowerCase();
  if (cmd === 'gmstefan2551') { G.gm = true; toggleWin('gmwin', true); log('GM console unlocked.', 'lvl'); return; }
  if (cmd === 'auto' || cmd === 'autofarm') { toggleAuto(); return; }
  if (cmd === 'sit') { P.sitting = !P.sitting; return; }
  if (cmd === 'save') { saveGame(); return; }
  if (cmd === 'help') { log('Commands: /auto  /sit  /save  /help   (Enter = chat, T = auto farm, G = auto settings)', 'sys'); return; }
  log('Unknown command. Try /help', 'warn');
}

// ===================== AUTO FARM =====================
const AUTO_DEF = { skills: true, hpPct: 45, spPct: 25, skipBoss: true, radius: 14, spReserve: 0, stopNoPotion: true, loot: true };
function acfg() { if (!P.autoCfg) P.autoCfg = Object.assign({}, AUTO_DEF); return P.autoCfg; }
function totalExp() { let t = P.exp; for (let l = 1; l < P.baseLv; l++) t += baseNeed(l); return t; }
function toggleAuto(force) {
  const on = force != null ? force : !G.autoOn;
  if (on) { if (G.map.safe) { log('Auto farm cannot be used in town. Go hunting first!', 'warn'); return; } if (P.dead) return; G.autoOn = true; G.autoHome = [P.x, P.y]; G.autoPause = 0; G.autoStat = { t: performance.now(), kills: P.kills, exp: totalExp(), zeny: P.zeny }; P.sitting = false; log(`Auto farm ON — hunting within ${acfg().radius} tiles of here. (T to stop)`, 'lvl'); }
  else if (G.autoOn) { G.autoOn = false; P.target = null; P.path = []; log('Auto farm OFF.', 'sys'); }
  uiDirty();
}
function stopAuto(why) { if (G.autoOn) { log('Auto farm stopped: ' + why, 'warn'); toggleAuto(false); } }
function autoMaintain() {
  const A = acfg(); if (P.dead) return;
  if (G.map.safe) { toggleAuto(false); return; }
  if (P.hp < P.d.maxHp * A.hpPct / 100 && (P.itemCd || 0) <= G.time) {
    const ids = ['white_potion', 'yellow_potion', 'orange_potion', 'red_potion', 'red_herb', 'apple', 'carrot', 'yellow_herb']; const i = ids.map(id => P.inv.findIndex(x => x.id === id)).find(x => x >= 0);
    if (i != null) useItem(i);
    else if (P.hp < P.d.maxHp * .3) { const w = P.inv.findIndex(x => x.id === 'butterfly_wing'); if (w >= 0) { log('Out of potions — using Butterfly Wing!', 'warn'); toggleAuto(false); useItem(w); } else if (A.stopNoPotion) stopAuto('out of potions and HP is low'); }
  }
  if (P.sp < P.d.maxSp * A.spPct / 100 && countItem('blue_potion') > 0 && (P.itemCd || 0) <= G.time) { const i = P.inv.findIndex(x => x.id === 'blue_potion'); useItem(i); }
  if (P.d.wt === 'bow' && arrowsLeft() < 1) stopAuto('out of arrows');
  if (weightPct() >= 90) stopAuto('overweight (sell your loot!)');
}
function autoPickTarget(A) {
  const home = G.autoHome || [P.x, P.y]; let best = null, bd = 1e9;
  G.autoBad = G.autoBad || new Map();
  for (const m of G.mons) {
    if (m.dead) continue; if (A.skipBoss && (m.def.mvp || m.def.boss)) continue;
    if ((G.autoBad.get(m) || 0) > G.time) continue;
    const dh = dist(m.x, m.y, home[0], home[1]); if (dh > A.radius) continue;
    let d = dist(m.x, m.y, P.x, P.y); if (m.target === P && m.mode === 'chase') d -= 6; if (d < bd) { bd = d; best = m; }
  }
  if (best) { const p = findPath(G.map, P.x, P.y, best.x, best.y, { range: 1, maxN: 1500 }); if (!p) { G.autoBad.set(best, G.time + 8000); return null; } }
  return best;
}
function autoFarmTick(dt) {
  const A = acfg(); if (G.time < (G.autoPause || 0)) { G.autoHome = [P.x, P.y]; return; }
  if (P.dead) return;
  P.sitting = false;
  if (P.target && P.target.dead) P.target = null;
  G.autoT = (G.autoT || 0) - dt;
  if (!P.target || (P.target.def.mvp && A.skipBoss)) { if (G.autoT > 0) return; G.autoT = 250; const t = autoPickTarget(A); if (t) { P.target = t; P.path = []; G.autoIdle = 0; } else { G.autoIdle = (G.autoIdle || 0) + 250; const h = G.autoHome; if (h && dist(P.x, P.y, h[0], h[1]) > 3 && !P.path.length) P.path = findPath(G.map, P.x, P.y, h[0], h[1], { range: 1, partial: true }) || []; if (G.autoIdle > 60000) stopAuto('no monsters nearby for a minute'); } }
  if (A.skills) autoSkills(A);
  if (A.loot) { P.autoLoot = true; }
}
function autoSkills(A) {
  if (P.casting || (P.gcd || 0) > G.time || silenced()) return; const t = P.target;
  for (const h of P.hotbar) {
    if (!h || h.k !== 'skill') continue; const s = SK[h.id], lv = skillLv(h.id); if (!lv || s.t === 'passive') continue;
    if ((P.cds[h.id] || 0) > G.time || P.sp < spCost(s, lv)) continue;
    if (s.hpCost && P.hp < P.d.maxHp * .5) continue; if (s.zenyCost && P.zeny < s.zenyCost(lv) * 3) continue;
    if (s.t === 'buff') { if (!P.buffs[s.buff.id] && !(s.wpReq && !s.wpReq.includes(P.d.wt))) { useSkill(h.id); return; } continue; }
    if (s.t === 'heal') { if (P.hp < P.d.maxHp * .6) { const save = P.target; P.target = null; useSkill(h.id); P.target = save; return; } continue; }
    if (!t || t.dead || !['melee', 'ranged', 'magic', 'aoeSelf', 'aoeGround'].includes(s.t)) continue;
    if (A.spReserve && P.sp - spCost(s, lv) < P.d.maxSp * A.spReserve / 100) continue;
    const rg = Math.floor((s.t === 'aoeSelf' ? s.radius - .5 : s.range) + .01) + (s.t === 'ranged' && P.d.wt === 'bow' ? (P.d.mods.bowRange || 0) : 0);
    if (dist(P.x, P.y, t.x, t.y) > rg) continue;
    if (s.needBow && (P.d.wt !== 'bow' || arrowsLeft() < 2)) continue; if (s.wpReq && !s.wpReq.includes(P.d.wt)) continue; if (s.needSph && P.spheres < s.needSph) continue;
    if (s.id === 'asura') continue;
    if (s.t === 'aoeGround') { G.mouse.tx = t.x; G.mouse.ty = t.y; }
    useSkill(h.id); return;
  }
}
function buildAutoWin() {
  const A = () => acfg(); const w = $('autobody');
  w.innerHTML = `<button id="autotoggle" class="wide"></button>
  <label class="chk"><input type="checkbox" id="a_skills"> Use hotbar skills (attacks, buffs, heal)</label>
  <label class="chk"><input type="checkbox" id="a_boss"> Skip MVP / boss monsters</label>
  <label class="chk"><input type="checkbox" id="a_stop"> Stop when out of potions</label>
  <div class="rng">Hunt radius <b id="v_rad"></b><input type="range" id="a_rad" min="4" max="24"></div>
  <div class="rng">Drink HP potion below <b id="v_hp"></b>%<input type="range" id="a_hp" min="10" max="90"></div>
  <div class="rng">Drink Blue Potion below <b id="v_sp"></b>%<input type="range" id="a_sp" min="0" max="80"></div>
  <div class="rng">Keep SP reserve <b id="v_res"></b>%<input type="range" id="a_res" min="0" max="60"></div>
  <div id="autostat" class="dim"></div>
  <p class="dim">Put attack skills on the hotbar (1-9). Auto farm hunts around the spot where you turned it on. Moving manually pauses it for 2.5s and re-centres it. Stops on death, overweight, no arrows or no potions.</p>`;
  const bind = (id, key, vid, bool) => { const el = $(id); el.oninput = el.onchange = () => { A()[key] = bool ? el.checked : +el.value; if (vid) $(vid).textContent = el.value; }; };
  bind('a_skills', 'skills', null, true); bind('a_boss', 'skipBoss', null, true); bind('a_stop', 'stopNoPotion', null, true); bind('a_rad', 'radius', 'v_rad'); bind('a_hp', 'hpPct', 'v_hp'); bind('a_sp', 'spPct', 'v_sp'); bind('a_res', 'spReserve', 'v_res');
  $('autotoggle').onclick = () => toggleAuto();
}
function syncAutoWin() {
  if ($('autowin').classList.contains('hide') || !P) return; const A = acfg();
  const set = (id, v, vid) => { const el = $(id); if (document.activeElement !== el) { if (el.type === 'checkbox') el.checked = v; else el.value = v; } if (vid) $(vid).textContent = v; };
  set('a_skills', A.skills); set('a_boss', A.skipBoss); set('a_stop', A.stopNoPotion); set('a_rad', A.radius, 'v_rad'); set('a_hp', A.hpPct, 'v_hp'); set('a_sp', A.spPct, 'v_sp'); set('a_res', A.spReserve, 'v_res');
  $('autotoggle').textContent = G.autoOn ? '■ Stop auto farm (T)' : '▶ Start auto farm (T)'; $('autotoggle').classList.toggle('on', !!G.autoOn);
  if (G.autoOn && G.autoStat) { const h = (performance.now() - G.autoStat.t) / 3600000; const ex = totalExp() - G.autoStat.exp; $('autostat').innerHTML = `Running ${Math.floor(h * 60)} min · Kills <b>${P.kills - G.autoStat.kills}</b> · EXP <b>${fmt(ex)}</b> (${fmt(ex / Math.max(h, 1 / 3600))}/h) · Zeny ${P.zeny - G.autoStat.zeny >= 0 ? '+' : ''}${fmt(P.zeny - G.autoStat.zeny)}`; } else $('autostat').textContent = '';
}

// ===================== GM CONSOLE =====================
function buildGmWin() {
  const mapOpts = Object.keys(MAPS).map(id => `<option value="${id}">${MAPS[id].n}</option>`).join('');
  const jobOpts = Object.keys(JOBS).map(id => `<option value="${id}">${JOBS[id].n}</option>`).join('');
  const monOpts = Object.keys(MON).map(id => `<option value="${id}">Lv${MON[id].lv} ${MON[id].n}</option>`).join('');
  const groups = { equip: 'Equipment', use: 'Consumables', etc: 'Etc', card: 'Cards', ammo: 'Ammo' }; let itemOpts = '';
  for (const g in groups) { itemOpts += `<optgroup label="${groups[g]}">` + Object.values(ITEMS).filter(i => i.type === g).map(i => `<option value="${i.id}">${esc(i.n)}</option>`).join('') + '</optgroup>'; }
  $('gmbody').innerHTML = `
  <h4>Character</h4>
  <div class="gmrow"><label>Base Lv <input id="g_blv" type="number" min="1" max="99" value="50"></label><button data-g="blv">Set</button><label>Job Lv <input id="g_jlv" type="number" min="1" max="50" value="50"></label><button data-g="jlv">Set</button></div>
  <div class="gmrow"><label>Job <select id="g_job">${jobOpts}</select></label><button data-g="job">Change</button><button data-g="allskills">Max all skills</button></div>
  <div class="gmrow"><button data-g="stat">+100 Stat pts</button><button data-g="skill">+30 Skill pts</button><button data-g="maxstats">Set all stats 99</button><button data-g="resetstats">Reset stats</button></div>
  <div class="gmrow"><label>Zeny <input id="g_zeny" type="number" value="1000000" step="100000"></label><button data-g="zeny">Add</button><button data-g="heal">Full heal</button><button data-g="clear">Cure status</button></div>
  <h4>Items</h4>
  <div class="gmrow"><select id="g_item">${itemOpts}</select><label>x <input id="g_qty" type="number" min="1" value="1" style="width:56px"></label><button data-g="item">Give</button></div>
  <div class="gmrow"><label>Refine equipped to <input id="g_ref" type="number" min="0" max="10" value="10" style="width:50px"></label><button data-g="ref">Weapon</button><button data-g="refarmor">All armor</button><button data-g="kit">Starter ore + potions</button></div>
  <h4>World</h4>
  <div class="gmrow"><select id="g_map">${mapOpts}</select><button data-g="warp">Warp</button><label>Time <input id="g_time" type="range" min="0" max="1439" style="width:100px"></label></div>
  <div class="gmrow"><select id="g_mon">${monOpts}</select><label>x <input id="g_mn" type="number" min="1" max="20" value="1" style="width:46px"></label><button data-g="spawn">Spawn</button><button data-g="killall">Kill all</button><button data-g="drops">Clear drops</button></div>
  <h4>Toggles</h4>
  <div class="gmrow"><label class="chk"><input type="checkbox" id="g_god"> God mode</label><label class="chk"><input type="checkbox" id="g_sp"> Infinite SP</label><label class="chk"><input type="checkbox" id="g_ghost"> Monsters ignore me</label><label class="chk"><input type="checkbox" id="g_speed"> 2× move speed</label></div>
  <h4>Server rates</h4>
  <div class="gmrow"><label>EXP ×<input id="g_rexp" type="number" min="0" step="1"></label><label>Job ×<input id="g_rjob" type="number" min="0" step="1"></label><label>Drop ×<input id="g_rdrop" type="number" min="0" step="1"></label><label>Card % <input id="g_rcard" type="number" min="0" step="0.1"></label><button data-g="rates">Apply</button></div>
  <p class="dim">Single-player cheat console. Anything done here is local to this browser save.</p>`;
  const gm = $('gmbody'); const v = id => $(id).value, n = id => Math.max(0, Math.floor(+$(id).value || 0));
  const acts = {
    blv() { const L = clamp(n('g_blv'), 1, 99); P.baseLv = L; P.exp = 0; let tot = 48; for (let l = 2; l <= L; l++) tot += Math.floor(l / 5) + 3; P.stats = { str: 1, agi: 1, vit: 1, int: 1, dex: 1, luk: 1 }; P.statPts = tot; recalc(); maxHeal(); log(`GM: Base level ${L} (stats reset, ${tot} points).`, 'lvl'); },
    jlv() { const mx = JOBS[P.job].max; const L = clamp(n('g_jlv'), 1, mx); if (L > P.jobLv) P.skillPts += L - P.jobLv; P.jobLv = L; P.jexp = 0; recalc(); log(`GM: Job level ${L}.`, 'lvl'); },
    job() { const j = v('g_job'); P.job = j; for (const k of ['weapon', 'shield']) { const it = P.eq[k]; if (it && !canEquipSilent(it)) unequip(k); } recalc(); maxHeal(); log('GM: Job → ' + JOBS[j].n, 'lvl'); },
    allskills() { for (const j of jobChain(P.job)) for (const s of Object.values(SK)) if (s.job === j) { P.skills[s.id] = s.max; if (s.t !== 'passive' && !P.hotbar.some(h => h && h.id === s.id)) { const sl = P.hotbar.findIndex(h => !h); if (sl >= 0) P.hotbar[sl] = { k: 'skill', id: s.id }; } } recalc(); log('GM: all skills maxed.', 'lvl'); },
    stat() { P.statPts += 100; }, skill() { P.skillPts += 30; },
    maxstats() { for (const k in P.stats) P.stats[k] = 99; P.statPts = 0; recalc(); maxHeal(); },
    resetstats() { let tot = 48; for (let l = 2; l <= P.baseLv; l++) tot += Math.floor(l / 5) + 3; P.stats = { str: 1, agi: 1, vit: 1, int: 1, dex: 1, luk: 1 }; P.statPts = tot; recalc(); },
    zeny() { P.zeny += +v('g_zeny') || 0; }, heal() { maxHeal(); }, clear() { cleanse(['poison', 'blind', 'silence', 'curse', 'bleed', 'freeze', 'stun', 'slow']); },
    item() { addItem(v('g_item'), Math.max(1, n('g_qty'))); log('GM: gave ' + ITEMS[v('g_item')].n, 'loot'); },
    ref() { const it = P.eq.weapon; if (it) { it.ref = clamp(n('g_ref'), 0, 10); recalc(); } },
    refarmor() { for (const k of ['armor', 'shield', 'head', 'garment', 'shoes']) if (P.eq[k]) P.eq[k].ref = clamp(n('g_ref'), 0, 10); recalc(); },
    kit() { for (const id of ['phracon', 'emveretarcon', 'oridecon', 'elunium']) addItem(id, 20); addItem('white_potion', 100); addItem('blue_potion', 50); addItem('butterfly_wing', 10); addItem('fly_wing', 10); addItem('arrow', 1000); },
    warp() { const id = v('g_map'); const mp = getMap(id); const pt = mp.spawnPoint || (() => { const p = mp.portals[0]; const [ix, iy] = inward(p.side); return [p.x + ix * 3, p.y + iy * 3]; })(); G.autoOn = false; warpTo(id, pt[0], pt[1]); },
    spawn() { for (let i = 0; i < n('g_mn'); i++) { const c = freeCellNear(P.x, P.y, 3); if (c) { const m = spawnMon(v('g_mon'), c[0], c[1], { summoned: true }); m.mode = 'chase'; m.target = P; } } },
    killall() { for (const m of G.mons.slice()) if (!m.dead) { m.hp = 1; hurtMon(m, 999999999, {}); } },
    drops() { G.drops = []; },
    rates() { RATE.exp = +v('g_rexp') || 0; RATE.job = +v('g_rjob') || 0; RATE.drop = +v('g_rdrop') || 0; RATE.card = (+v('g_rcard') || 0) / 100; log(`GM: rates EXP×${RATE.exp} Job×${RATE.job} Drop×${RATE.drop} Card ${(RATE.card * 100).toFixed(2)}%`, 'lvl'); },
  };
  gm.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { acts[b.dataset.g](); uiDirty(); });
  $('g_god').onchange = e => G.gmGod = e.target.checked; $('g_sp').onchange = e => G.gmInfSp = e.target.checked; $('g_ghost').onchange = e => G.gmGhost = e.target.checked; $('g_speed').onchange = e => { G.gmSpeed = e.target.checked; recalc(); };
  $('g_time').oninput = e => { G.clock = +e.target.value; };
  $('g_rexp').value = RATE.exp; $('g_rjob').value = RATE.job; $('g_rdrop').value = RATE.drop; $('g_rcard').value = (RATE.card * 100).toFixed(1);
}
function canEquipSilent(it) { const d = ITEMS[it.id]; if (d.slot === 'weapon') return JOBS[P.job].wp.includes(d.wt); return true; }
