'use strict';
// ===================== WORLD: maps, pathing, actors, rendering =====================
let VW = 480, VH = 270, VS = 2;
const G = { map: null, mons: [], npcs: [], drops: [], fx: [], texts: [], zones: [], traps: [], later: [], time: 0, clock: 100, occ: new Map(), cam: { x: 0, y: 0 }, mouse: { x: 0, y: 0, tx: 0, ty: 0 }, mapCache: {}, rain: [], shake: 0, flash: 0 };

function hash2(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }

// ---------- map generation ----------
const BLOCK_DECO = new Set(['tree', 'pine', 'dead', 'rock', 'bush', 'stal', 'pillar', 'grave', 'statue', 'lamp', 'well', 'crystal', 'sign', 'cart']);
function mkMap(id) {
  const def = MAPS[id], w = def.w, h = def.h, r = RNG(def.seed);
  const m = { id, def, n: def.n, w, h, type: def.type, tiles: new Uint8Array(w * h), block: new Uint8Array(w * h), deco: new Array(w * h).fill(null), portals: [], bigs: [], npcDefs: [], dark: def.dark || 0, safe: !!def.safe, rain: !!def.rain, seed: def.seed };
  m.I = (x, y) => y * w + x;
  m.inb = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  m.walk = (x, y) => m.inb(x, y) && !m.block[y * w + x];
  if (m.type === 'town') genTown(m, r); else if (m.type === 'cave' || m.type === 'ruins') genCave(m, r); else genField(m, r);
  return m;
}
function portalPos(m, side, r) {
  const { w, h } = m, jx = Math.floor((r() - .5) * 10), jy = Math.floor((r() - .5) * 10);
  return side === 'n' ? [(w >> 1) + jx, 3] : side === 's' ? [(w >> 1) + jx, h - 4] : side === 'e' ? [w - 4, (h >> 1) + jy] : [3, (h >> 1) + jy];
}
function inward(side) { return side === 'n' ? [0, 1] : side === 's' ? [0, -1] : side === 'e' ? [-1, 0] : [1, 0]; }
function carve(m, x0, y0, x1, y1, r, fn, wob = 0.35) {
  let x = x0, y = y0, guard = 4000;
  while ((x !== x1 || y !== y1) && guard-- > 0) {
    fn(x, y);
    const dx = Math.sign(x1 - x), dy = Math.sign(y1 - y);
    if (r() < wob) { if (r() < .5) { y += (r() < .5 ? -1 : 1); } else { x += (r() < .5 ? -1 : 1); } }
    else if (dx && (!dy || r() < .5)) x += dx; else if (dy) y += dy;
    x = clamp(x, 2, m.w - 3); y = clamp(y, 2, m.h - 3);
  }
  fn(x1, y1);
}
function floodReach(m, sx, sy) {
  const seen = new Uint8Array(m.w * m.h), st = [[sx, sy]]; seen[m.I(sx, sy)] = 1;
  while (st.length) { const [x, y] = st.pop(); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (m.walk(nx, ny) && !seen[m.I(nx, ny)]) { seen[m.I(nx, ny)] = 1; st.push([nx, ny]); } } }
  return seen;
}
function genField(m, r) {
  const { w, h } = m, forest = m.type === 'forest', s = m.seed;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = m.I(x, y); const n = vnoise(x / 7, y / 7, s), p = vnoise(x / 6, y / 6, s + 1);
    let t = n > .56 ? TL.GRASS2 : TL.GRASS; if (r() < .06) t = TL.FLOWER;
    if (p > .74) t = TL.WATER; else if (p > .68) t = TL.SAND;
    m.tiles[i] = t; if (t === TL.WATER) m.block[i] = 1;
  }
  const pts = PORTALS[m.id].map(p => { const [x, y] = portalPos(m, p.side, r); return { x, y, to: p.to, side: p.side }; });
  // dirt path between portals
  const mk = (x, y, rad) => { for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { const nx = x + dx, ny = y + dy; if (!m.inb(nx, ny)) continue; const i = m.I(nx, ny); m.tiles[i] = TL.DIRT; m.block[i] = 0; m.deco[i] = null; } };
  if (pts.length > 1) for (let i = 0; i < pts.length - 1; i++) carve(m, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, r, (x, y) => mk(x, y, 1));
  else carve(m, pts[0].x, pts[0].y, w >> 1, h >> 1, r, (x, y) => mk(x, y, 1));
  for (const p of pts) mk(p.x, p.y, 2);
  // decorations
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = m.I(x, y); if (m.block[i] || m.tiles[i] === TL.DIRT) continue;
    const nz = vnoise(x / 4, y / 4, s + 2); const edge = x < 2 || y < 2 || x >= w - 2 || y >= h - 2;
    let d = null;
    if (edge) d = forest ? 'pine' : 'tree';
    else if (nz > (forest ? .5 : .63) && r() < .55) d = forest ? (r() < .7 ? 'pine' : 'tree') : 'tree';
    else if (r() < .02) d = forest ? 'pine' : 'tree';
    else if (r() < .012) d = 'rock'; else if (r() < .012) d = 'bush';
    if (d) { m.deco[i] = { t: d, v: (x + y) % 2 }; m.block[i] = 1; }
  }
  for (const p of pts) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const i = m.I(p.x + dx, p.y + dy); if (m.inb(p.x + dx, p.y + dy) && m.deco[i]) { m.deco[i] = null; m.block[i] = 0; } }
  for (const p of pts) { m.portals.push(p); }
  // keep only reachable cells
  const seen = floodReach(m, pts[0].x, pts[0].y);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = m.I(x, y); if (!m.block[i] && !seen[i]) { m.deco[i] = { t: 'bush', v: 0 }; m.block[i] = 1; } }
}
function genCave(m, r) {
  const { w, h } = m, ruins = m.type === 'ruins', s = m.seed;
  let g = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[m.I(x, y)] = (x < 2 || y < 2 || x >= w - 2 || y >= h - 2 || r() < (ruins ? .39 : .44)) ? 1 : 0;
  for (let it = 0; it < 5; it++) {
    const n = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { let c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) c += g[m.I(x + dx, y + dy)]; n[m.I(x, y)] = c >= 5 ? 1 : 0; }
    g = n;
  }
  const pts = PORTALS[m.id].map(p => { const [x, y] = portalPos(m, p.side, r); return { x, y, to: p.to, side: p.side }; });
  const open = (x, y, rad) => { for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { const nx = x + dx, ny = y + dy; if (nx > 1 && ny > 1 && nx < w - 2 && ny < h - 2) g[m.I(nx, ny)] = 0; } };
  for (const p of pts) open(p.x, p.y, 3);
  if (pts.length > 1) carve(m, pts[0].x, pts[0].y, pts[1].x, pts[1].y, r, (x, y) => open(x, y, 1), .45);
  // a few extra tunnels to make loops
  for (let k = 0; k < 4; k++) { const ax = 4 + (r() * (w - 8) | 0), ay = 4 + (r() * (h - 8) | 0), bx = 4 + (r() * (w - 8) | 0), by = 4 + (r() * (h - 8) | 0); carve(m, ax, ay, bx, by, r, (x, y) => open(x, y, 1), .5); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = m.I(x, y); m.block[i] = g[i]; m.tiles[i] = g[i] ? (ruins ? TL.BWALL : TL.CAVEWALL) : (ruins ? (r() < .15 ? TL.MOSS : TL.BRICK) : TL.CAVE); }
  for (const p of pts) m.portals.push(p);
  const seen = floodReach(m, pts[0].x, pts[0].y);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = m.I(x, y); if (!m.block[i] && !seen[i]) { m.block[i] = 1; m.tiles[i] = ruins ? TL.BWALL : TL.CAVEWALL; } }
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const i = m.I(x, y); if (m.block[i]) continue; if (pts.some(p => dist(p.x, p.y, x, y) < 4)) continue;
    const q = r();
    if (ruins) { if (q < .018) m.deco[i] = { t: 'pillar' }; else if (q < .032) m.deco[i] = { t: 'grave' }; else if (q < .036) m.deco[i] = { t: 'statue' }; }
    else { if (q < .03) m.deco[i] = { t: 'stal' }; else if (q < .035) m.deco[i] = { t: 'crystal' }; }
    if (m.deco[i]) m.block[i] = 1;
  }
  const seen2 = floodReach(m, pts[0].x, pts[0].y);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = m.I(x, y); if (!m.block[i] && !seen2[i]) { m.block[i] = 1; m.tiles[i] = ruins ? TL.BWALL : TL.CAVEWALL; } }
}
function building(m, x, y, bw, bh, roof, wall) {
  for (let yy = y; yy < y + bh; yy++) for (let xx = x; xx < x + bw; xx++) m.block[m.I(xx, yy)] = 1;
  m.bigs.push({ x, y, w: bw, h: bh, img: buildingSprite(bw, bh, roof, wall), footY: (y + bh) * 16, ox: x * 16, oy: y * 16 - 8 });
}
function genTown(m, r) {
  const { w, h } = m;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = m.I(x, y); const inside = x >= 2 && x <= w - 3 && y >= 2 && y <= h - 5;
    m.tiles[i] = inside ? TL.COBBLE : (r() < .08 ? TL.FLOWER : TL.GRASS);
    if (!inside && (x < 2 || x >= w - 2 || y < 2)) { m.deco[i] = { t: 'tree', v: (x + y) & 1 }; m.block[i] = 1; }
  }
  // bottom grass strip with trees except the gate
  for (let x = 0; x < w; x++) for (let y = h - 4; y < h; y++) { const i = m.I(x, y); m.tiles[i] = TL.GRASS; if ((x < 20 || x > 26) && (y >= h - 2 || r() < .25)) { m.deco[i] = { t: 'tree', v: (x + y) & 1 }; m.block[i] = 1; } else { m.deco[i] = null; m.block[i] = 0; } }
  for (let x = 20; x <= 26; x++) for (let y = h - 6; y < h; y++) { m.tiles[m.I(x, y)] = TL.DIRT; m.deco[m.I(x, y)] = null; m.block[m.I(x, y)] = 0; }
  const B = [[6, 5, 6, 4, '#c04040', '#e8d8b8'], [16, 5, 6, 4, '#3a6ac0', '#e8d8b8'], [26, 5, 6, 4, '#3a9a4a', '#e8d8b8'], [36, 5, 6, 4, '#707078', '#c8c0b0'], [6, 25, 6, 4, '#d88a30', '#e8d8b8'], [16, 25, 6, 4, '#8a4ac0', '#e8d8b8'], [26, 25, 6, 4, '#2a9a9a', '#e8d8b8'], [36, 25, 6, 4, '#8a5a30', '#d8c8a0']];
  for (const b of B) building(m, ...b);
  // fountain
  for (let y = 16; y <= 18; y++) for (let x = 22; x <= 24; x++) m.block[m.I(x, y)] = 1;
  m.bigs.push({ x: 22, y: 16, w: 3, h: 3, img: fountainSprite(), footY: 19 * 16, ox: 22 * 16, oy: 16 * 16 - 8 });
  for (const [x, y] of [[12, 15], [34, 15], [12, 21], [34, 21], [18, 12], [28, 12], [18, 22], [28, 22]]) { m.deco[m.I(x, y)] = { t: 'lamp' }; m.block[m.I(x, y)] = 1; }
  for (const [x, y] of [[4, 13], [41, 13], [4, 22], [41, 22], [14, 18], [32, 18]]) { m.deco[m.I(x, y)] = { t: 'tree', v: 0 }; m.block[m.I(x, y)] = 1; }
  m.deco[m.I(21, 31)] = { t: 'sign' }; m.block[m.I(21, 31)] = 1;
  m.deco[m.I(14, 28)] = { t: 'well' }; m.block[m.I(14, 28)] = 1;
  const N = (id, n, x, y, kind, look) => m.npcDefs.push({ id, n, x, y, kind, look });
  N('tool', 'Tool Dealer', 9, 10, 'shop:tool', { col: '#c04040', col2: '#fff', hair: HAIRS[1], head: 'cap' });
  N('weapon', 'Weapon Dealer', 19, 10, 'shop:weapon', { col: '#3a6ac0', col2: '#c0c0c0', hair: HAIRS[3], head: 'helm' });
  N('armor', 'Armor Dealer', 29, 10, 'shop:armor', { col: '#3a9a4a', col2: '#f0f0f0', hair: HAIRS[0], head: 'hat' });
  N('smith', 'Hollgrehenn (Refiner)', 39, 10, 'refine', { col: '#6a6a70', col2: '#e08030', hair: HAIRS[0], head: 'cap' });
  N('kafra', 'Kafra Employee', 9, 30, 'kafra', { col: '#a84030', col2: '#f4e8d0', hair: HAIRS[0], head: 'ribbon', skin: SKINS[0] });
  N('alch', 'Pharmacist', 19, 30, 'alch', { col: '#e8e8f0', col2: '#4a9a6a', hair: HAIRS[5], head: 'none' });
  N('job', 'Job Master', 29, 30, 'job', { col: '#2a8a9a', col2: '#f0e060', hair: HAIRS[4], head: 'biretta' });
  N('quest', 'Guild Clerk', 39, 30, 'quest', { col: '#8a5a30', col2: '#f0e0b0', hair: HAIRS[2], head: 'hat' });
  N('healer', 'Healer', 20, 17, 'healer', { col: '#f8f8f8', col2: '#d4b030', hair: HAIRS[1], head: 'biretta' });
  N('kafra2', 'Kafra (Teleport)', 26, 17, 'kafra', { col: '#a84030', col2: '#f4e8d0', hair: HAIRS[2], head: 'ribbon' });
  N('pet', 'Pet Breeder', 12, 18, 'pet', { col: '#60a860', col2: '#f0f0a0', hair: HAIRS[1], head: 'cap' });
  N('guide', 'Guide', 23, 14, 'guide', { col: '#4060c0', col2: '#f0d060', hair: HAIRS[3], head: 'cap' });
  m.portals.push({ x: 23, y: h - 3, to: 'prt_fild', side: 's' });
  m.spawnPoint = [23, h - 8];
}

// ---------- pathfinding ----------
function findPath(m, sx, sy, tx, ty, o = {}) {
  const range = o.range || 0, maxN = o.maxN || 3000, w = m.w, N = w * m.h;
  if (dist(sx, sy, tx, ty) <= range) return [];
  const gs = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const heap = []; const push = (f, i) => { heap.push([f, i]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break;[heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let c = 0; for (; ;) { let a = c * 2 + 1, b = a + 1, s = c; if (a < heap.length && heap[a][0] < heap[s][0]) s = a; if (b < heap.length && heap[b][0] < heap[s][0]) s = b; if (s === c) break;[heap[s], heap[c]] = [heap[c], heap[s]]; c = s; } } return t; };
  const si = sy * w + sx; gs[si] = 0; push(0, si); let it = 0, best = si, bestH = 1e9;
  const hh = (x, y) => { const dx = Math.abs(x - tx), dy = Math.abs(y - ty); return Math.max(dx, dy) + .41 * Math.min(dx, dy); };
  while (heap.length && it++ < maxN) {
    const [, ci] = pop(); if (closed[ci]) continue; closed[ci] = 1;
    const cx = ci % w, cy = (ci / w) | 0;
    const ch = hh(cx, cy); if (ch < bestH) { bestH = ch; best = ci; }
    if (dist(cx, cy, tx, ty) <= range) { best = ci; bestH = -1; break; }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy; if (!m.walk(nx, ny)) continue;
      if (dx && dy && (!m.walk(cx + dx, cy) || !m.walk(cx, cy + dy))) continue;
      const ni = ny * w + nx; if (closed[ni]) continue;
      if (o.avoid && G.occ.has(ni) && !(nx === tx && ny === ty && range === 0)) continue;
      const ng = gs[ci] + (dx && dy ? 1.41 : 1); if (ng < gs[ni]) { gs[ni] = ng; from[ni] = ci; push(ng + hh(nx, ny), ni); }
    }
  }
  if (bestH > 0 && !o.partial) return null;
  const path = []; let c = best; while (c !== si && c >= 0) { path.push([c % w, (c / w) | 0]); c = from[c]; }
  return path.reverse();
}

// ---------- actors ----------
function occKey(a, x, y) { return y * G.map.w + x; }
function actorPlace(a, x, y) { a.x = x; a.y = y; a.moving = false; G.occ.set(y * G.map.w + x, a); }
function actorRemove(a) { if (!G.map) return; const w = G.map.w; if (G.occ.get(a.y * w + a.x) === a) G.occ.delete(a.y * w + a.x); if (a.moving && G.occ.get(a.my * w + a.mx) === a) G.occ.delete(a.my * w + a.mx); a.moving = false; }
function canStep(a, nx, ny) {
  const m = G.map; if (!m.walk(nx, ny)) return false;
  const dx = nx - a.x, dy = ny - a.y; if (dx && dy && (!m.walk(a.x + dx, a.y) || !m.walk(a.x, a.y + dy))) return false;
  const o = G.occ.get(ny * m.w + nx); return !o || o === a;
}
function actorStep(a, nx, ny, stepMs) {
  const m = G.map, dx = nx - a.x, dy = ny - a.y;
  a.mx = nx; a.my = ny; a.mt = Math.min(a.carry || 0, 40); a.carry = 0; a.moving = true; a.moveDur = stepMs * (dx && dy ? 1.35 : 1);
  if (Math.abs(dx) >= Math.abs(dy) && dx) a.dir = dx < 0 ? 1 : 2; else if (dy) a.dir = dy < 0 ? 3 : 0;
  G.occ.set(ny * m.w + nx, a);
}
function actorUpdateMove(a, dt) {
  if (!a.moving) return false;
  a.mt += dt;
  if (a.mt >= a.moveDur) {
    const w = G.map.w; if (G.occ.get(a.y * w + a.x) === a) G.occ.delete(a.y * w + a.x);
    a.carry = a.mt - a.moveDur; a.x = a.mx; a.y = a.my; a.moving = false; return true;
  }
  return false;
}
function actorPx(a) {
  if (!a.moving) return [a.x * TS, a.y * TS];
  const k = Math.min(1, a.mt / a.moveDur); return [(a.x + (a.mx - a.x) * k) * TS, (a.y + (a.my - a.y) * k) * TS];
}
function freeCellNear(x, y, rad = 3, avoidOcc = true) {
  const m = G.map; const cands = [];
  for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { const nx = x + dx, ny = y + dy; if (m.walk(nx, ny) && (!avoidOcc || !G.occ.has(ny * m.w + nx))) cands.push([nx, ny, Math.abs(dx) + Math.abs(dy)]); }
  if (!cands.length) return null; cands.sort((a, b) => a[2] - b[2] + (rf() - .5) * 2); return cands[0];
}

// ---------- monsters ----------
function spawnMon(id, x, y, o = {}) {
  const d = MON[id]; const m = { kind: 'mon', def: d, id, hp: d.hp, maxHp: d.hp, x, y, sx: x, sy: y, dir: 0, mode: 'idle', target: null, nextAtk: 0, wanderT: 1000 + rf() * 3000, st: {}, dead: false, flash: 0, skT: (d.sk || []).map(s => s.cd * rf()), alive: true, summoned: !!o.summoned, bob: rf() * 6, lostT: 0 };
  actorPlace(m, x, y); G.mons.push(m); return m;
}
function setupMapSpawns() {
  const m = G.map; G.mons = []; const def = m.def;
  if (!def.spawns) return;
  const cells = []; for (let y = 3; y < m.h - 3; y++) for (let x = 3; x < m.w - 3; x++) if (m.walk(x, y) && !m.deco[m.I(x, y)] && !m.portals.some(p => dist(p.x, p.y, x, y) < 8)) cells.push([x, y]);
  for (const [id, n] of def.spawns) {
    for (let i = 0; i < n; i++) {
      let c, tries = 0; do { c = cells[(rf() * cells.length) | 0]; tries++; } while (c && (G.occ.has(c[1] * m.w + c[0]) || (MON[id].mvp && m.portals.some(p => dist(p.x, p.y, c[0], c[1]) < 22) && tries < 80)) && tries < 120);
      if (c && !G.occ.has(c[1] * m.w + c[0])) spawnMon(id, c[0], c[1]);
    }
  }
}
function monStepMs(m) { let s = m.def.spd; if (m.st.slow > G.time) s *= 1.8; return s; }
function monHasStatus(m, k) { return (m.st[k] || 0) > G.time; }

// ---------- rendering ----------
let cv, ctx, lightCv, lightCtx;
function initRender(canvas) {
  cv = canvas; ctx = cv.getContext('2d');
  lightCv = document.createElement('canvas'); lightCtx = lightCv.getContext('2d');
  resizeRender(); window.addEventListener('resize', resizeRender);
  initTiles(); initDecos();
  for (let i = 0; i < 90; i++) G.rain.push({ x: Math.random() * VW, y: Math.random() * VH, s: 120 + Math.random() * 80 });
}
function resizeRender() {
  const dpr = window.devicePixelRatio || 1, W = Math.max(320, Math.floor(window.innerWidth * dpr)), H = Math.max(240, Math.floor(window.innerHeight * dpr));
  VS = clamp(Math.max(1, Math.round(H / 300)) + (G.zoom | 0), 1, 8); VW = Math.ceil(W / VS); VH = Math.ceil(H / VS);
  cv.width = W; cv.height = H; cv.style.width = '100vw'; cv.style.height = '100vh';
  lightCv.width = W; lightCv.height = H;
}
// text is drawn at full screen resolution (not scaled up) so it stays crisp
function textOut(s, x, y, col = '#fff', align = 'center', size = 8) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `bold ${Math.round(size * VS * .95)}px "Courier New",monospace`; ctx.textAlign = align; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, VS); ctx.strokeStyle = 'rgba(0,0,0,.85)';
  const X = Math.round(x * VS), Y = Math.round(y * VS); ctx.strokeText(s, X, Y); ctx.fillStyle = col; ctx.fillText(s, X, Y); ctx.restore();
}
function updateCamera() {
  const P = G.player, m = G.map; const [px, py] = actorPx(P);
  let cx = px + 8 - VW / 2, cy = py + 8 - VH / 2;
  cx = m.w * TS <= VW ? (m.w * TS - VW) / 2 : clamp(cx, 0, m.w * TS - VW); cy = m.h * TS <= VH ? (m.h * TS - VH) / 2 : clamp(cy, 0, m.h * TS - VH);
  const k = 1 - Math.exp(-(G.dt || 16) / 90); G.cam.x += (cx - G.cam.x) * k; G.cam.y += (cy - G.cam.y) * k;
  if (Math.abs(cx - G.cam.x) < .05) G.cam.x = cx; if (Math.abs(cy - G.cam.y) < .05) G.cam.y = cy;
}
const q = v => Math.round(v * VS) / VS; // snap to a screen pixel (smooth but still crisp)
function w2s(x, y) { return [x - Math.round(G.cam.x), y - Math.round(G.cam.y)]; }
function drawMonster(a, camx, camy) {
  const spr = monSprite(a.def.look); const [px, py] = actorPx(a);
  const bob = a.moving ? Math.abs(Math.sin(G.time / 90 + a.bob)) * 2 : Math.sin(G.time / 400 + a.bob) * .8;
  let sx = q(px + 8 - spr.width / 2 - camx), sy = q(py + 16 - spr.height - camy - bob);
  if (a.dead) { ctx.globalAlpha = Math.max(0, 1 - (G.time - a.deadAt) / 600); }
  const flip = a.dir === 1; const shake = a.hitT > G.time ? (Math.random() - .5) * 2 : 0;
  ctx.save();
  if (a.flashT > G.time) { ctx.filter = 'brightness(2.2)'; }
  if (monHasStatus(a, 'freeze')) ctx.filter = 'hue-rotate(160deg) saturate(1.5) brightness(1.3)';
  if (monHasStatus(a, 'poison')) ctx.filter = 'hue-rotate(90deg) saturate(1.4)';
  if (flip) { ctx.translate(sx + spr.width + shake, sy); ctx.scale(-1, 1); ctx.drawImage(spr, 0, 0); } else ctx.drawImage(spr, sx + shake, sy);
  ctx.restore(); ctx.globalAlpha = 1;
  return [sx, sy, spr];
}
function render() {
  const m = G.map, P = G.player; if (!m || !P) return;
  ctx.setTransform(VS, 0, 0, VS, 0, 0); ctx.imageSmoothingEnabled = false; ctx.filter = 'none';
  updateCamera();
  const shk = G.shake > 0 ? (Math.random() - .5) * G.shake : 0;
  const camx = q(G.cam.x + shk), camy = q(G.cam.y + (G.shake > 0 ? (Math.random() - .5) * G.shake : 0)); G.rcx = camx; G.rcy = camy;
  ctx.fillStyle = '#10101c'; ctx.fillRect(0, 0, VW, VH);
  const x0 = Math.max(0, (camx / TS) | 0), y0 = Math.max(0, (camy / TS) | 0), x1 = Math.min(m.w - 1, ((camx + VW) / TS) | 0), y1 = Math.min(m.h - 1, ((camy + VH) / TS) | 0);
  const wf = ((G.time / 500) | 0) % 2;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const t = m.tiles[y * m.w + x]; const arr = tileImgs[t]; const v = t === TL.WATER ? wf : (x * 7 + y * 13) % arr.length;
    ctx.drawImage(arr[v], x * TS - camx, y * TS - camy);
  }
  // ground effects: zones & traps & portals
  for (const p of m.portals) { const f = portalFrame(G.time / 1000); ctx.drawImage(f, p.x * TS - camx, p.y * TS - camy); const g2 = ctx.createRadialGradient(p.x * TS - camx + 8, p.y * TS - camy + 8, 2, p.x * TS - camx + 8, p.y * TS - camy + 8, 18); g2.addColorStop(0, 'rgba(140,170,255,.45)'); g2.addColorStop(1, 'rgba(140,170,255,0)'); ctx.fillStyle = g2; ctx.fillRect(p.x * TS - camx - 12, p.y * TS - camy - 12, 40, 40); }
  for (const z of G.zones) drawZone(z, camx, camy);
  for (const t of G.traps) { const [sx, sy] = [t.x * TS - camx, t.y * TS - camy]; ctx.fillStyle = t.k === 'claymore' ? '#d05020' : t.k === 'mine' ? '#8a6a30' : '#60a0d0'; ctx.fillRect(sx + 4, sy + 4, 8, 8); ctx.fillStyle = '#fff'; ctx.fillRect(sx + 7, sy + 7, 2, 2); }
  // gather drawables
  const items = [];
  for (const b of m.bigs) items.push({ y: b.footY, f: () => ctx.drawImage(b.img, b.ox - camx, b.oy - camy) });
  for (let y = y0 - 2; y <= Math.min(m.h - 1, y1 + 2); y++) for (let x = Math.max(0, x0 - 1); x <= Math.min(m.w - 1, x1 + 1); x++) {
    const d = m.deco[y * m.w + x]; if (!d) continue;
    const img = d.t === 'tree' || d.t === 'pine' ? decoImgs[d.t][d.v | 0] : decoImgs[d.t]; if (!img) continue;
    items.push({ y: (y + 1) * TS, f: () => ctx.drawImage(img, x * TS + 8 - (img.width >> 1) - camx, (y + 1) * TS - img.height - camy) });
  }
  for (const n of G.npcs) items.push({ y: n.y * TS + 16, f: () => { const spr = charSprite({ job: 'novice', dir: 0, anim: 'idle', ...n.look }); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(n.x * TS + 8 - camx, n.y * TS + 15 - camy, 6.5, 2.6, 0, 0, 7); ctx.fill(); ctx.drawImage(spr, n.x * TS - 4 - camx, n.y * TS - 16 - camy + (Math.sin(G.time / 700 + n.x) > .93 ? -1 : 0)); textOut(n.n, n.x * TS + 8 - camx, n.y * TS - 18 - camy, '#9ff', 'center', 7); if (n.kind === 'quest') { } } });
  for (const d of G.drops) items.push({ y: d.y * TS + 12, f: () => { const bob = Math.sin(G.time / 250 + d.x) * 1.5; const ic = iconImg(d.it.id); ctx.drawImage(ic, 0, 0, 16, 16, d.x * TS - camx, d.y * TS - camy + bob, 16, 16); } });
  for (const mo of G.mons) {
    if (mo.dead && G.time - mo.deadAt > 700) continue;
    items.push({ y: actorPx(mo)[1] + 16, f: () => { const [sx, sy, spr] = drawMonster(mo, camx, camy); if (!mo.dead && (G.player.target === mo || G.hover === mo)) { const bw = Math.max(16, spr.width); ctx.fillStyle = '#000'; ctx.fillRect(sx + spr.width / 2 - bw / 2 - 1, sy - 6, bw + 2, 5); ctx.fillStyle = '#d03030'; ctx.fillRect(sx + spr.width / 2 - bw / 2, sy - 5, bw * mo.hp / mo.maxHp, 3); textOut(mo.def.n + ' Lv' + mo.def.lv, sx + spr.width / 2, sy - 8, mo.def.mvp ? '#ff6' : '#fff', 'center', 7); } if (mo.casting) { const k = clamp((G.time - mo.casting.t0) / mo.casting.dur, 0, 1); ctx.fillStyle = '#000'; ctx.fillRect(sx + spr.width / 2 - 12, sy - 12, 24, 4); ctx.fillStyle = '#f80'; ctx.fillRect(sx + spr.width / 2 - 11, sy - 11, 22 * k, 2); } if (monHasStatus(mo, 'stun')) textOut('★ ★', sx + spr.width / 2, sy - 2, '#ff0', 'center', 8); } });
  }
  if (G.pet) items.push({ y: G.pet.py + 14, f: () => { const sp = monSprite(G.pet.look); ctx.drawImage(sp, 0, 0, sp.width, sp.height, q(G.pet.px - camx), q(G.pet.py - camy + Math.sin(G.time / 160) * 1.2), sp.width * .5, sp.height * .5); } });
  items.push({ y: actorPx(P)[1] + 16, f: () => drawPlayer(P, camx, camy) });
  items.sort((a, b) => a.y - b.y); for (const it of items) it.f();
  // fx
  for (const f of G.fx) drawFx(f, camx, camy);
  // texts
  for (const t of G.texts) { const k = (G.time - t.t0) / t.dur; if (k > 1) continue; const a = 1 - Math.max(0, (k - .6) / .4); ctx.globalAlpha = a; textOut(t.s, t.x - camx, t.y - camy - k * (t.rise || 18), t.col, 'center', t.size || 8); ctx.globalAlpha = 1; }
  // overlays
  if (m.type === 'field' || m.type === 'forest' || m.type === 'town') {
    const ph = (G.clock % 1440) / 1440; // 0..1 day
    const night = Math.max(0, Math.cos((ph - .5) * Math.PI * 2 * 1)) ; // 1 at ph 0/1 ... map: ph .5 noon
    const n = clamp((Math.cos(ph * Math.PI * 2) + .35) / 1.35, 0, 1);
    if (n > 0.02) { ctx.fillStyle = `rgba(14,18,60,${(n * .5).toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    else if (Math.cos(ph * Math.PI * 2) > -0.9 && Math.cos(ph * Math.PI * 2) < -0.5) { }
  }
  if (m.dark) {
    lightCtx.setTransform(VS, 0, 0, VS, 0, 0); lightCtx.globalCompositeOperation = 'source-over'; lightCtx.fillStyle = `rgba(4,2,12,${m.dark})`; lightCtx.fillRect(0, 0, VW, VH);
    lightCtx.globalCompositeOperation = 'destination-out'; const [px, py] = actorPx(P); const lx = px + 8 - camx, ly = py + 8 - camy; const g = lightCtx.createRadialGradient(lx, ly, 20, lx, ly, 120); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); lightCtx.fillStyle = g; lightCtx.fillRect(0, 0, VW, VH);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(lightCv, 0, 0); ctx.restore();
  }
  if (m.rain) { ctx.strokeStyle = 'rgba(170,190,255,.55)'; ctx.lineWidth = 1; ctx.beginPath(); for (const d of G.rain) { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 2, d.y + 5); } ctx.stroke(); ctx.fillStyle = 'rgba(20,30,60,.18)'; ctx.fillRect(0, 0, VW, VH); }
  if (P.st && P.st.blind > G.time) { ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(0, 0, VW, VH); }
  if (G.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${G.flash})`; ctx.fillRect(0, 0, VW, VH); }
  // target cursor
  if (G.mouse.tx >= 0 && G.mouse.tx < m.w && G.mouse.ty >= 0 && G.mouse.ty < m.h) { ctx.strokeStyle = G.hover ? '#f55' : (G.hoverNpc ? '#5f5' : 'rgba(255,255,255,.5)'); ctx.lineWidth = 1; ctx.strokeRect(G.mouse.tx * TS - camx + .5, G.mouse.ty * TS - camy + .5, TS - 1, TS - 1); }
  // ground-target AoE preview
  if (G.aimSkill) { const s = SK[G.aimSkill]; ctx.strokeStyle = 'rgba(255,230,120,.8)'; ctx.beginPath(); ctx.arc(G.mouse.tx * TS + 8 - camx, G.mouse.ty * TS + 8 - camy, (s.radius || 1) * TS, 0, 7); ctx.stroke(); }
}
const iconImgCache = {};
function iconImg(id) { if (!iconImgCache[id]) { const i = new Image(); i.src = iconURL(id); iconImgCache[id] = i; } return iconImgCache[id]; }
function playerAnim(P) {
  if (P.casting) return (((G.time / 220) | 0) & 1) ? 'cast1' : 'cast0';
  if (P.atkAnim > G.time) { const t = 1 - (P.atkAnim - G.time) / 160; return t < .34 ? 'atk0' : t < .67 ? 'atk1' : 'atk2'; }
  if (P.moving) { if (P._lx !== P.x || P._ly !== P.y) { P._lx = P.x; P._ly = P.y; P._par = (P._par || 0) ^ 1; } const pr = P.mt / P.moveDur; return 'walk' + ((P._par ? 2 : 0) + (pr < .5 ? 0 : 1)); }
  P._lx = P.x; P._ly = P.y; return 'idle';
}
function drawPlayer(P, camx, camy) {
  const [px, py] = actorPx(P);
  const J = P.job; const wp = P.eq.weapon ? ITEMS[P.eq.weapon.id].wt : null;
  let hair = HAIRS[P.hair], head = undefined, col = null;
  const hd = P.eq.head; if (hd) head = { hat: 'hat', ribbon: 'ribbon', cap: 'cap', biretta: 'biretta', helm: 'helm' }[hd.id] || undefined;
  const ar = P.eq.armor; if (ar && J === 'novice') col = ITEMS[ar.id].c;
  let lunge = 0; if (P.atkAnim > G.time) { lunge = Math.sin((1 - (P.atkAnim - G.time) / 160) * Math.PI) * 3; }
  const dirv = [[0, 1], [-1, 0], [1, 0], [0, -1]][P.dir];
  const spr = charSprite({ job: J, hair, skin: SKINS[P.skin], dir: P.dir, anim: playerAnim(P), wp, head, col, shield: !!P.eq.shield, trim: P.awkTrim });
  const stepBob = P.moving ? -Math.abs(Math.sin(P.mt / P.moveDur * Math.PI)) * 1.2 : 0;
  const sx = q(px - 4 - camx + dirv[0] * lunge), sy = q(py - 16 - camy + dirv[1] * lunge + stepBob);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(px + 8 - camx, py + 15 - camy, 6.5, 2.6, 0, 0, 7); ctx.fill();
  const hidden = P.buffs.hiding || P.buffs.cloak; if (hidden) ctx.globalAlpha = .4;
  if (P.buffs.peco) { const peco = monSprite('pecopeco'); ctx.drawImage(peco, sx + 2, sy + 18, 20, 16); }
  if (P.flashT > G.time) ctx.filter = 'brightness(2)';
  ctx.drawImage(spr, sx, sy - (P.buffs.peco ? 6 : 0));
  ctx.restore();
  textOut(P.name, px + 8 - camx, py - 18 - camy - (P.buffs.peco ? 6 : 0), '#fff', 'center', 7);
  if (P.casting) { const k = clamp((G.time - P.casting.t0) / P.casting.dur, 0, 1); ctx.fillStyle = '#000'; ctx.fillRect(px - 4 - camx, py + 17 - camy, 24, 4); ctx.fillStyle = '#4af'; ctx.fillRect(px - 3 - camx, py + 18 - camy, 22 * k, 2); }
  if (P.sitting) textOut('zZ', px + 14 - camx, py - 6 - camy, '#9cf', 'center', 8);
}
function drawZone(z, camx, camy) {
  const x = z.cx * TS + 8 - camx, y = z.cy * TS + 8 - camy, r = z.r * TS; const k = (G.time - z.t0) / 1000;
  ctx.save(); ctx.globalAlpha = .35 + Math.sin(k * 6) * .1;
  const col = z.col || '#fff'; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.globalAlpha = .8; ctx.strokeStyle = col; ctx.setLineDash([3, 3]); ctx.lineDashOffset = -k * 8; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.restore();
}
function drawFx(f, camx, camy) {
  const k = (G.time - f.t0) / f.dur; if (k < 0 || k > 1) return;
  const x = f.x - camx, y = f.y - camy;
  ctx.save();
  switch (f.k) {
    case 'slash': ctx.strokeStyle = f.col || '#fff'; ctx.lineWidth = 2; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(x, y, 8 + k * 4, f.a - 1 + k * 1.8, f.a + k * 1.8); ctx.stroke(); break;
    case 'ring': ctx.strokeStyle = f.col; ctx.lineWidth = 2; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(x, y, f.r * TS * (.2 + k * .8), 0, 7); ctx.stroke(); if (f.fill) { ctx.globalAlpha = (1 - k) * .3; ctx.fillStyle = f.col; ctx.fill(); } break;
    case 'burst': for (let i = 0; i < f.n; i++) { const a = f.seed[i] * 6.28, d = k * (f.r || 14) * (.5 + f.seed[(i + 3) % f.n]); ctx.globalAlpha = 1 - k; ctx.fillStyle = f.col; ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d - k * 4, 2, 2); } break;
    case 'bolt': { ctx.strokeStyle = f.col; ctx.lineWidth = 2; ctx.globalAlpha = 1 - k; ctx.beginPath(); const x2 = f.x2 - camx, y2 = f.y2 - camy; ctx.moveTo(x, y); const n = 6; for (let i = 1; i < n; i++) { const t = i / n; ctx.lineTo(x + (x2 - x) * t + (Math.random() - .5) * 8, y + (y2 - y) * t + (Math.random() - .5) * 8); } ctx.lineTo(x2, y2); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke(); break; }
    case 'proj': { const x2 = f.x2 - camx, y2 = f.y2 - camy; const cx = x + (x2 - x) * k, cy = y + (y2 - y) * k; ctx.fillStyle = f.col; if (f.arrow) { ctx.strokeStyle = f.col; ctx.lineWidth = 1.5; ctx.beginPath(); const a = Math.atan2(y2 - y, x2 - x); ctx.moveTo(cx, cy); ctx.lineTo(cx - Math.cos(a) * 7, cy - Math.sin(a) * 7); ctx.stroke(); } else { ctx.beginPath(); ctx.arc(cx, cy, f.size || 3, 0, 7); ctx.fill(); ctx.globalAlpha = .4; ctx.beginPath(); ctx.arc(cx - (x2 - x) * .05, cy - (y2 - y) * .05, (f.size || 3) + 1.5, 0, 7); ctx.fill(); } break; }
    case 'pillar': ctx.globalAlpha = 1 - k; ctx.fillStyle = f.col; ctx.fillRect(x - 3 - (1 - k) * 2, y - 60 * Math.min(1, k * 4 + .2), 6 + (1 - k) * 4, 60 * Math.min(1, k * 4 + .2)); ctx.fillStyle = '#fff'; ctx.fillRect(x - 1, y - 60 * Math.min(1, k * 4 + .2), 2, 60 * Math.min(1, k * 4 + .2)); break;
    case 'meteor': { const kk = Math.min(1, k * 1.6); ctx.globalAlpha = 1; if (kk < 1) { const mx = x + (1 - kk) * 40, my = y - (1 - kk) * 90; ctx.fillStyle = '#f80'; ctx.beginPath(); ctx.arc(mx, my, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#ff0'; ctx.beginPath(); ctx.arc(mx, my, 2.5, 0, 7); ctx.fill(); } else { ctx.globalAlpha = 1 - (k - .625) / .375; ctx.fillStyle = '#f60'; ctx.beginPath(); ctx.arc(x, y, 14 * (k - .6) * 3, 0, 7); ctx.fill(); } break; }
    case 'plus': ctx.globalAlpha = 1 - k; ctx.fillStyle = f.col; { const yy = y - k * 14; ctx.fillRect(x - 1, yy - 4, 2, 8); ctx.fillRect(x - 4, yy - 1, 8, 2); } break;
    case 'tele': ctx.globalAlpha = .35 + .25 * Math.sin(k * 30); ctx.fillStyle = '#f40'; ctx.beginPath(); ctx.arc(x, y, f.r * TS, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = '#ff0'; ctx.beginPath(); ctx.arc(x, y, f.r * TS * k, 0, 7); ctx.stroke(); break;
    case 'text': break;
  }
  ctx.restore();
}
function addFx(o) { o.t0 = G.time + (o.delay || 0); o.dur = o.dur || 300; G.fx.push(o); return o; }
function floatText(wx, wy, s, col = '#fff', o = {}) { G.texts.push(Object.assign({ x: wx + (o.jx ?? (Math.random() - .5) * 8), y: wy, s: String(s), col, t0: G.time, dur: 900 }, o)); }
