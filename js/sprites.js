'use strict';
// ===================== PROCEDURAL PIXEL ART =====================
const OUTLINE = [28, 18, 38];
function hex(c) { c = c.replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join(''); return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; }
function mix(c, t, f) { const a = hex(c), b = t === 'w' ? [255, 255, 255] : t === 'k' ? [0, 0, 0] : hex(t); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * f).toString(16).padStart(2, '0')).join(''); }
const lite = (c, f = .25) => mix(c, 'w', f), dark = (c, f = .3) => mix(c, 'k', f);

function paint(w, h, fn, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const H = {
    g, w, h,
    px(x, y, col) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); },
    r(x, y, ww, hh, col) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), ww, hh); },
    e(cx, cy, rx, ry, col) { g.fillStyle = col; for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx + .4) + (y * y) / (ry * ry + .4) <= 1) g.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1); },
    l(x0, y0, x1, y1, col) { g.fillStyle = col; x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (; ;) { g.fillRect(x0, y0, 1, 1); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } },
  };
  fn(H);
  if (!o.raw) post(c, o);
  return c;
}
function post(c, o) {
  const g = c.getContext('2d'), w = c.width, h = c.height, d = g.getImageData(0, 0, w, h), s = d.data, out = new Uint8ClampedArray(s);
  const A = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : s[(y * w + x) * 4 + 3];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (s[i + 3] > 0) {
      if (o.shade !== false) {
        if (!A(x, y - 1)) { for (let k = 0; k < 3; k++) out[i + k] = Math.min(255, s[i + k] + 28); }
        else if (!A(x, y + 1) || (!A(x + 1, y) && o.rim)) { for (let k = 0; k < 3; k++) out[i + k] = s[i + k] * .72; }
      }
    } else if (A(x - 1, y) || A(x + 1, y) || A(x, y - 1) || A(x, y + 1)) {
      out[i] = OUTLINE[0]; out[i + 1] = OUTLINE[1]; out[i + 2] = OUTLINE[2]; out[i + 3] = 255;
    }
  }
  g.putImageData(new ImageData(out, w, h), 0, 0);
}

// ---------------- Characters ----------------
const HAIRS = ['#6a3a1a', '#e8c040', '#c83050', '#3a3a50', '#d8d8e0', '#4a9a5a', '#7a4ac0'];
const SKINS = ['#f4cfa8', '#e0a878', '#a87a54'];
const charCache = {};
function weaponDraw(H, wt, hx, hy, dir) {
  const bl = '#dfe6ee', br = '#7a4a22', gd = '#e8c040';
  const s = dir === 1 ? -1 : 1;
  switch (wt) {
    case 'dagger': H.l(hx, hy, hx + s, hy - 5, bl); H.px(hx, hy + 1, br); break;
    case 'sword': H.l(hx, hy, hx + s, hy - 8, bl); H.r(hx - 1, hy, 3, 1, gd); H.px(hx, hy + 1, br); break;
    case 'sword2': H.l(hx, hy, hx + s, hy - 10, bl); H.l(hx + 1, hy, hx + 1 + s, hy - 10, '#b8c4d4'); H.r(hx - 1, hy, 4, 1, gd); break;
    case 'spear': H.l(hx, hy + 4, hx, hy - 10, br); H.l(hx, hy - 10, hx, hy - 13, bl); H.px(hx - 1, hy - 10, bl); H.px(hx + 1, hy - 10, bl); break;
    case 'mace': H.l(hx, hy + 2, hx, hy - 6, br); H.e(hx, hy - 7, 1, 1, '#b0b0b8'); break;
    case 'rod': H.l(hx, hy + 3, hx, hy - 8, br); H.e(hx, hy - 9, 1, 1, '#60e0ff'); break;
    case 'bow': H.l(hx, hy - 7, hx + 2 * s, hy - 3, br); H.l(hx + 2 * s, hy - 3, hx + 2 * s, hy + 1, br); H.l(hx + 2 * s, hy + 1, hx, hy + 5, br); H.l(hx, hy - 7, hx, hy + 5, '#e8e8e8'); break;
    case 'axe': H.l(hx, hy + 2, hx, hy - 7, br); H.r(hx, hy - 8, 3, 3, '#a8b0bc'); break;
    case 'katar': H.l(hx, hy, hx + s, hy - 5, bl); H.l(hx + 1, hy, hx + 1 + s, hy - 5, bl); break;
    case 'knuckle': H.r(hx - 1, hy - 1, 3, 2, '#c8a060'); break;
    case 'book': H.r(hx - 2, hy - 3, 4, 5, '#6a3a8a'); H.px(hx - 1, hy - 2, gd); break;
    case 'instrument': H.e(hx, hy - 1, 2, 3, '#b87838'); H.l(hx, hy - 3, hx, hy - 8, br); break;
  }
}
function drawChar(H, o) {
  const J = JOBS[o.job] || JOBS.novice;
  const body = o.col || J.col, trim = o.col2 || J.col2, skin = o.skin || SKINS[0], hair = o.hair || HAIRS[0];
  const dir = o.dir | 0, fr = o.frame | 0, side = dir === 1 || dir === 2;
  const bob = fr === 1 || fr === 3 ? 1 : 0;
  const by = 12 + bob * 0;
  // legs
  const lyL = fr === 1 ? 0 : 1, lyR = fr === 3 ? 0 : 1;
  if (side) { H.r(6, 19 + lyL, 3, 3 - lyL, dark(body, .4)); H.r(8, 19 + lyR, 3, 3 - lyR, dark(body, .5)); H.r(6, 22, 3, 1, '#4a3020'); H.r(8, 22, 3, 1, '#4a3020'); }
  else { H.r(5, 19 + lyL, 3, 3 - lyL, dark(body, .4)); H.r(8, 19 + lyR, 3, 3 - lyR, dark(body, .4)); H.r(5, 22, 3, 1, '#4a3020'); H.r(8, 22, 3, 1, '#4a3020'); }
  // weapon behind (up)
  const rhx = 13, lhx = 2;
  if (dir === 3 && o.wp) weaponDraw(H, o.wp, lhx + 1, 17, dir);
  // body
  if (side) { H.r(5, by, 6, 8, body); H.r(5, by + 6, 6, 1, trim); }
  else { H.r(4, by, 8, 8, body); H.r(4, by + 6, 8, 1, trim); H.px(7, by + 1, trim); H.px(8, by + 1, trim); }
  // arms
  if (side) { H.r(dir === 1 ? 4 : 10, by + 1, 2, 5, lite(body, .12)); H.px(dir === 1 ? 4 : 11, by + 6, skin); }
  else { H.r(2, by + 1, 2, 5, lite(body, .12)); H.r(12, by + 1, 2, 5, lite(body, .12)); H.px(2, by + 6, skin); H.px(13, by + 6, skin); }
  // shield
  if (o.shield) { if (dir === 0 || dir === 1) H.r(dir === 1 ? 2 : 1, by + 3, 3, 5, '#a0a8b8'); else if (dir === 2) H.r(11, by + 3, 3, 5, '#a0a8b8'); }
  // head
  H.e(8, 7, 4, 4, skin);
  // hair & face
  if (dir === 0) { H.r(4, 3, 9, 3, hair); H.px(4, 6, hair); H.px(12, 6, hair); H.px(6, 7, '#222'); H.px(10, 7, '#222'); H.px(8, 9, '#c06060'); }
  else if (dir === 3) { H.e(8, 6, 4, 4, hair); H.r(5, 9, 6, 1, hair); }
  else if (dir === 1) { H.r(5, 3, 7, 3, hair); H.r(8, 5, 4, 5, hair); H.px(5, 7, '#222'); }
  else { H.r(4, 3, 7, 3, hair); H.r(4, 5, 4, 5, hair); H.px(11, 7, '#222'); }
  // headgear
  const hd = o.head || J.head;
  if (hd === 'helm') { H.r(4, 2, 9, 3, '#b8c0d0'); H.px(4, 5, '#b8c0d0'); H.px(12, 5, '#b8c0d0'); }
  else if (hd === 'plume') { H.r(4, 2, 9, 3, '#b8c0d0'); H.r(7, 0, 3, 3, '#d02020'); }
  else if (hd === 'cap') H.r(4, 2, 9, 2, trim);
  else if (hd === 'hood') { H.r(3, 2, 11, 3, body); H.r(3, 5, 2, 4, body); H.r(12, 5, 2, 4, body); }
  else if (hd === 'wizhat') { H.r(2, 3, 13, 2, trim === '#e8c840' ? '#3a1a5a' : trim); H.r(5, 1, 7, 2, '#5a2a8a'); H.r(7, -1, 3, 2, '#5a2a8a'); H.px(8, 0, '#e8c840'); }
  else if (hd === 'biretta') { H.r(5, 1, 7, 3, '#f0f0f0'); H.px(8, 0, '#d4a020'); }
  else if (hd === 'ribbon') { H.px(5, 2, '#f060a0'); H.px(6, 2, '#f060a0'); H.px(10, 2, '#f060a0'); H.px(11, 2, '#f060a0'); H.px(8, 2, '#f060a0'); }
  else if (hd === 'hat') H.r(3, 2, 11, 2, '#c0a060');
  if (o.hat2) H.r(4, 2, 9, 2, o.hat2);
  // weapon front
  if (o.wp && dir !== 3) { if (dir === 0) weaponDraw(H, o.wp, rhx - 1, by + 6, dir); else if (dir === 1) weaponDraw(H, o.wp, 3, by + 6, dir); else weaponDraw(H, o.wp, 12, by + 6, dir); }
}
function charSprite(o) {
  const key = [o.job, o.hair, o.skin, o.dir, o.frame, o.wp, o.head, o.col, o.shield, o.hat2].join('|');
  return charCache[key] || (charCache[key] = paint(16, 24, H => drawChar(H, o)));
}

// ---------------- Monsters ----------------
const monCache = {};
function monSprite(look) {
  if (monCache[look]) return monCache[look];
  const f = MLOOK[look] || MLOOK.poring;
  const c = f();
  return monCache[look] = c;
}
const eyes = (H, x1, x2, y, c = '#111') => { H.px(x1, y, c); H.px(x2, y, c); };
const slime = (col, o = {}) => () => paint(16, 16, H => { H.e(8, 10, 6, 5, col); H.e(8, 11, 6, 4, lite(col, .08)); H.px(5, 7, lite(col, .5)); H.px(6, 7, lite(col, .5)); eyes(H, 6, 10, 9); H.px(8, 11, o.mouth || '#703040'); if (o.top) { H.px(8, 4, o.top); H.px(7, 5, o.top); H.px(9, 5, o.top); } });
const bugBody = (col, legs = '#222') => () => paint(16, 16, H => { H.e(8, 9, 4, 3, col); H.e(8, 6, 2, 2, lite(col, .15)); for (let i = 0; i < 3; i++) { H.l(5, 8 + i, 2, 10 + i, legs); H.l(11, 8 + i, 14, 10 + i, legs); } eyes(H, 7, 9, 5, '#fff'); H.px(7, 5, '#c00'); H.px(9, 5, '#c00'); });
const human = (o) => () => paint(o.w || 16, o.h || 24, H => {
  const w = o.w || 16, h = o.h || 24, cx = Math.floor(w / 2);
  const sw = o.sw || 8;
  H.r(cx - 3, h - 5, 3, 4, o.legs || dark(o.cloth, .3)); H.r(cx + 1, h - 5, 3, 4, o.legs || dark(o.cloth, .3));
  H.r(cx - sw / 2, h - 13, sw, 9, o.cloth);
  H.r(cx - sw / 2 - 2, h - 12, 2, 6, o.skin); H.r(cx + sw / 2, h - 12, 2, 6, o.skin);
  H.e(cx, h - 16, 4, 4, o.skin);
  if (o.hair) H.r(cx - 4, h - 20, 9, 3, o.hair);
  if (o.helm) { H.r(cx - 4, h - 20, 9, 4, o.helm); if (o.horn) { H.px(cx - 5, h - 21, '#f0e8d0'); H.px(cx + 5, h - 21, '#f0e8d0'); H.px(cx - 5, h - 22, '#f0e8d0'); H.px(cx + 5, h - 22, '#f0e8d0'); } }
  eyes(H, cx - 2, cx + 2, h - 16, o.eye || '#c00');
  if (o.fang) { H.px(cx - 2, h - 13, '#fff'); H.px(cx + 2, h - 13, '#fff'); }
  if (o.wp === 'axe') { H.l(cx + sw / 2 + 2, h - 6, cx + sw / 2 + 2, h - 18, '#6a4a2a'); H.r(cx + sw / 2 + 2, h - 19, 4, 4, '#aab'); }
  if (o.wp === 'sword') { H.l(cx + sw / 2 + 2, h - 8, cx + sw / 2 + 2, h - 20, '#ccd'); }
  if (o.wp === 'staff') { H.l(cx + sw / 2 + 2, h - 5, cx + sw / 2 + 2, h - 22, '#6a4a2a'); H.e(cx + sw / 2 + 2, h - 23, 1, 1, o.glow || '#6f6'); }
  if (o.wp === 'scythe') { H.l(cx + sw / 2 + 2, h - 5, cx + sw / 2 + 2, h - 24, '#6a4a2a'); H.l(cx + sw / 2 + 2, h - 24, cx + sw / 2 - 3, h - 22, '#ccd'); }
  if (o.wrap) { for (let y = h - 13; y < h - 5; y += 2) H.r(cx - sw / 2, y, sw, 1, o.wrap); H.r(cx - 4, h - 19, 9, 1, o.wrap); H.r(cx - 3, h - 17, 7, 1, o.wrap); }
  if (o.armor) { H.r(cx - sw / 2, h - 13, sw, 4, o.armor); H.px(cx, h - 11, '#fff'); }
  if (o.ghost) { H.r(cx - sw / 2, h - 5, sw, 3, o.cloth); for (let x = 0; x < sw; x += 2) H.px(cx - sw / 2 + x, h - 2, o.cloth); }
  if (o.hat) { H.r(cx - 5, h - 21, 11, 3, o.hat); H.r(cx - 3, h - 23, 7, 2, o.hat); }
}, { shade: true });
const beast = (col, o = {}) => () => paint(o.w || 20, o.h || 14, H => {
  const w = o.w || 20, h = o.h || 14;
  H.e(w / 2 - 1, h - 6, w / 2 - 4, 4, col); H.e(w - 5, h - 8, 3, 3, lite(col, .1));
  H.r(4, h - 4, 2, 4, dark(col, .3)); H.r(8, h - 4, 2, 4, dark(col, .3)); H.r(w - 9, h - 4, 2, 4, dark(col, .3)); H.r(w - 5, h - 4, 2, 4, dark(col, .3));
  H.px(w - 3, h - 9, o.eye || '#ff0'); H.px(w - 6, h - 11, dark(col, .2)); H.px(w - 4, h - 11, dark(col, .2)); H.px(w - 2, h - 7, '#111');
  H.l(2, h - 8, 0, h - 11, col);
  if (o.stripes) for (let x = 5; x < w - 6; x += 3) H.r(x, h - 9, 1, 4, o.stripes);
});
const MLOOK = {
  poring: slime('#f4a0b4'), drops: slime('#f0a040', { top: '#fff' }), poporing: slime('#7ac850'),
  lunatic: () => paint(16, 16, H => { H.e(8, 11, 5, 4, '#f0f0f0'); H.e(8, 7, 4, 3, '#f8f8f8'); H.r(5, 1, 2, 5, '#f8f8f8'); H.r(10, 1, 2, 5, '#f8f8f8'); H.px(6, 3, '#f0a0b0'); H.px(11, 3, '#f0a0b0'); eyes(H, 6, 10, 7, '#c02040'); H.px(8, 9, '#f0a0b0'); }),
  fabre: () => paint(16, 16, H => { H.e(11, 11, 3, 3, '#a8e060'); H.e(8, 11, 3, 3, '#8ad04a'); H.e(5, 10, 3, 3, '#a8e060'); H.e(3, 9, 2, 2, '#c0f070'); eyes(H, 2, 4, 8, '#111'); H.px(1, 7, '#333'); H.px(4, 7, '#333'); }),
  pupa: () => paint(16, 16, H => { H.e(8, 9, 4, 6, '#a07850'); for (let y = 5; y < 14; y += 3) H.r(5, y, 6, 1, '#6a4a28'); H.px(7, 6, '#ddc'); }),
  chonchon: () => paint(16, 16, H => { H.e(8, 9, 3, 3, '#e8c840'); H.r(5, 7, 6, 1, '#222'); H.e(4, 6, 3, 2, '#d0f0ff'); H.e(12, 6, 3, 2, '#d0f0ff'); eyes(H, 7, 9, 8, '#c00'); H.px(8, 12, '#222'); }),
  willow: () => paint(16, 16, H => { H.r(5, 6, 6, 8, '#8a6030'); H.e(8, 5, 6, 3, '#4aa040'); H.e(5, 4, 3, 2, '#60c050'); H.e(11, 4, 3, 2, '#60c050'); eyes(H, 6, 10, 9, '#111'); H.r(7, 11, 2, 1, '#401800'); H.px(4, 12, '#8a6030'); H.px(12, 12, '#8a6030'); }),
  condor: () => paint(16, 16, H => { H.e(8, 9, 4, 3, '#a8784a'); H.e(8, 6, 2, 2, '#c89868'); H.l(2, 8, 5, 9, '#7a5030'); H.l(14, 8, 11, 9, '#7a5030'); H.px(8, 7, '#e8c030'); H.px(8, 6, '#111'); H.px(7, 5, '#111'); }),
  rodafrog: () => paint(16, 16, H => { H.e(8, 10, 5, 4, '#4a9ae0'); H.e(5, 6, 2, 2, '#5ab0f0'); H.e(11, 6, 2, 2, '#5ab0f0'); H.px(5, 6, '#111'); H.px(11, 6, '#111'); H.r(5, 11, 6, 1, '#1a4a80'); H.px(3, 13, '#4a9ae0'); H.px(13, 13, '#4a9ae0'); }),
  thiefbug: bugBody('#5a3a6a', '#2a1a3a'),
  andre: () => paint(16, 16, H => { H.e(5, 10, 3, 3, '#c04030'); H.e(8, 9, 2, 2, '#e05040'); H.e(11, 8, 3, 3, '#a03020'); for (let i = 0; i < 3; i++) { H.l(5 + i * 2, 11, 4 + i * 2, 14, '#222'); } H.px(12, 7, '#fff'); H.l(13, 5, 15, 3, '#222'); H.l(12, 5, 11, 3, '#222'); }),
  spore: () => paint(16, 16, H => { H.e(8, 6, 6, 4, '#4a7ad8'); H.px(5, 5, '#fff'); H.px(10, 4, '#fff'); H.px(8, 7, '#fff'); H.r(6, 9, 5, 5, '#e8e0d0'); eyes(H, 7, 9, 11, '#111'); H.px(8, 13, '#a04040'); }),
  poisonspore: () => paint(16, 16, H => { H.e(8, 6, 6, 4, '#9a4ab8'); H.px(5, 5, '#e0c0f0'); H.px(10, 4, '#e0c0f0'); H.px(8, 7, '#e0c0f0'); H.r(6, 9, 5, 5, '#d8d0e0'); eyes(H, 7, 9, 11, '#c00'); H.px(8, 13, '#703080'); }),
  wolf: beast('#8a8a96'),
  hydra: () => paint(16, 16, H => { H.e(8, 11, 5, 4, '#5a9a40'); for (const x of [4, 8, 12]) { H.l(x, 10, x, 5, '#4a8a30'); H.e(x, 4, 1, 1, '#e060a0'); } H.px(7, 12, '#111'); H.px(9, 12, '#111'); }),
  pecopeco: () => paint(20, 22, H => { H.e(10, 14, 6, 5, '#f0d040'); H.e(14, 7, 3, 3, '#f8e060'); H.r(16, 6, 3, 2, '#f08020'); H.px(15, 6, '#111'); H.r(8, 18, 2, 4, '#e8a020'); H.r(12, 18, 2, 4, '#e8a020'); H.l(3, 11, 1, 15, '#d0b030'); H.px(12, 4, '#e8c030'); H.px(13, 3, '#e8c030'); }),
  skeleton: human({ cloth: '#e0e0d0', skin: '#f0f0e0', eye: '#c00', wp: 'sword', sw: 6, legs: '#d0d0c0' }),
  zombie: human({ cloth: '#6a7a5a', skin: '#8aa070', eye: '#800', sw: 8, hair: '#303020' }),
  orcwarrior: human({ cloth: '#6a4a2a', skin: '#5a9a3a', eye: '#f80', wp: 'axe', fang: true, sw: 10, w: 20, h: 26, helm: '#7a6a5a' }),
  orcskeleton: human({ cloth: '#c0c0b0', skin: '#e8e8d8', eye: '#f80', wp: 'axe', sw: 8, w: 20, h: 26, helm: '#8a7a6a', fang: true }),
  munak: human({ cloth: '#8a3030', skin: '#7a9a70', eye: '#c00', sw: 8, hat: '#2a2a50', wrap: null }),
  bongun: human({ cloth: '#5a3a20', skin: '#6a8a60', eye: '#f80', sw: 8, hat: '#3a2010' }),
  mummy: human({ cloth: '#d8d0b0', skin: '#d8d0b0', eye: '#c00', wrap: '#a89870', sw: 8, w: 18, h: 26 }),
  whisper: () => paint(16, 18, H => { H.e(8, 8, 5, 6, 'rgba(180,210,255,0.85)'); H.r(3, 12, 10, 4, 'rgba(180,210,255,0.8)'); for (let x = 3; x < 13; x += 2) H.px(x, 16, 'rgba(180,210,255,0.8)'); eyes(H, 6, 10, 7, '#223'); H.px(8, 10, '#223'); }, { shade: false }),
  ghoul: human({ cloth: '#5a5a50', skin: '#98a888', eye: '#ff0', sw: 8, w: 20, h: 26, fang: true }),
  eviddruid: human({ cloth: '#2a1a40', skin: '#8a8a98', eye: '#f0f', wp: 'staff', glow: '#f0f', sw: 10, w: 22, h: 28, hat: '#2a1a40' }),
  raydric: human({ cloth: '#2a3a58', skin: '#1a1a2a', eye: '#3ff', sw: 12, w: 24, h: 28, armor: '#4a5a80', helm: '#3a4a68', wp: 'sword' }),
  wraith: human({ cloth: '#3a4a3a', skin: '#8ab08a', eye: '#cf8', sw: 12, w: 24, h: 30, ghost: true, hat: '#2a3a2a' }),
  baphojr: () => paint(16, 18, H => { H.e(8, 12, 4, 4, '#5a3a78'); H.e(8, 6, 4, 4, '#6a4a88'); H.l(4, 3, 2, 0, '#e0d8c0'); H.l(12, 3, 14, 0, '#e0d8c0'); eyes(H, 6, 10, 6, '#f40'); H.px(8, 9, '#fff'); H.r(5, 15, 2, 3, '#3a2a50'); H.r(9, 15, 2, 3, '#3a2a50'); H.l(14, 4, 14, 17, '#6a4a2a'); H.l(14, 4, 11, 6, '#ccd'); }),
  eddgaL: () => paint(34, 28, H => { H.e(16, 18, 13, 7, '#e88a20'); H.e(28, 11, 5, 5, '#f09a30'); for (let x = 6; x < 24; x += 4) H.r(x, 12, 2, 8, '#2a1a10'); H.r(5, 22, 4, 6, '#c87010'); H.r(11, 22, 4, 6, '#c87010'); H.r(21, 22, 4, 6, '#c87010'); H.r(26, 22, 4, 6, '#c87010'); H.px(30, 9, '#ff0'); H.px(32, 9, '#ff0'); H.px(26, 6, '#2a1a10'); H.px(30, 6, '#2a1a10'); H.px(32, 13, '#fff'); H.l(4, 14, 0, 8, '#e88a20'); H.l(5, 14, 1, 8, '#2a1a10'); }),
  orcheroL: human({ cloth: '#4a3a2a', skin: '#4a8a2a', eye: '#f40', wp: 'axe', fang: true, sw: 14, w: 32, h: 36, helm: '#8a8a9a', horn: true, armor: '#5a5a6a' }),
  baphometL: () => paint(36, 40, H => { H.e(18, 26, 8, 9, '#3a2a4a'); H.e(18, 12, 7, 6, '#4a3a5a'); H.l(9, 8, 5, 1, '#e8e0c0'); H.l(10, 8, 6, 2, '#e8e0c0'); H.l(27, 8, 31, 1, '#e8e0c0'); H.l(26, 8, 30, 2, '#e8e0c0'); eyes(H, 14, 22, 11, '#f20'); H.r(16, 16, 5, 2, '#c0c0c0'); H.r(10, 30, 5, 8, '#2a1a3a'); H.r(21, 30, 5, 8, '#2a1a3a'); H.r(6, 20, 4, 10, '#4a3a5a'); H.r(26, 20, 4, 10, '#4a3a5a'); H.l(33, 4, 33, 38, '#6a4a2a'); H.l(33, 4, 25, 8, '#dde'); H.l(4, 16, 0, 10, '#2a1a3a'); H.l(32, 16, 35, 10, '#2a1a3a'); }),
};
const MSIZE = look => { const c = monSprite(look); return [c.width, c.height]; };

// ---------------- Tiles ----------------
const tileImgs = {};
function noiseTile(base, vary, seed, extra) {
  return paint(16, 16, H => {
    const r = RNG(seed); H.r(0, 0, 16, 16, base);
    for (let i = 0; i < 40; i++) { H.px(r() * 16, r() * 16, r() < .5 ? lite(base, vary) : dark(base, vary)); }
    if (extra) extra(H, r);
  }, { raw: true });
}
function initTiles() {
  const T = tileImgs;
  T[TL.GRASS] = [0, 1, 2].map(i => noiseTile('#58a848', .12, 100 + i, (H, r) => { for (let k = 0; k < 4; k++) { const x = r() * 15 | 0, y = r() * 14 | 0; H.px(x, y, '#78c860'); H.px(x, y + 1, '#3f8a38'); } }));
  T[TL.GRASS2] = [0, 1].map(i => noiseTile('#4f9a40', .1, 120 + i));
  T[TL.FLOWER] = [0, 1, 2].map(i => noiseTile('#58a848', .1, 130 + i, (H, r) => { const cols = ['#f8f8f8', '#f8d040', '#f080a0']; for (let k = 0; k < 2; k++) { const x = 2 + r() * 11 | 0, y = 2 + r() * 11 | 0; H.px(x, y, cols[(r() * 3) | 0]); H.px(x, y + 1, '#2f7a30'); } }));
  T[TL.DIRT] = [0, 1, 2].map(i => noiseTile('#b08a58', .1, 140 + i, (H, r) => { for (let k = 0; k < 3; k++) H.px(r() * 16, r() * 16, '#8a6a40'); }));
  T[TL.COBBLE] = [0, 1].map(i => noiseTile('#b0aaa0', .06, 150 + i, (H) => { for (const y of [0, 5, 10]) H.r(0, y, 16, 1, '#8a8478'); for (const [x, y] of [[4, 0], [11, 5], [3, 5], [8, 10], [14, 10]]) H.r(x, y, 1, 5, '#8a8478'); }));
  T[TL.WATER] = [0, 1].map(i => noiseTile('#3a78c8', .08, 160 + i, (H) => { const o = i * 4; H.r(2 + o, 4, 5, 1, '#7ab0f0'); H.r(9 - o, 10, 5, 1, '#7ab0f0'); H.r(1 + o, 13, 3, 1, '#5a98e0'); }));
  T[TL.SAND] = [0, 1].map(i => noiseTile('#e0cc90', .08, 170 + i));
  T[TL.CAVE] = [0, 1, 2].map(i => noiseTile('#6a5a58', .1, 180 + i, (H, r) => { for (let k = 0; k < 3; k++) H.px(r() * 16, r() * 16, '#4a3a3a'); }));
  T[TL.CAVEWALL] = [0, 1].map(i => noiseTile('#3a2a30', .12, 190 + i, (H) => { H.r(0, 12, 16, 4, '#2a1a22'); H.r(2, 2 + i, 4, 3, '#4a3a42'); }));
  T[TL.BRICK] = [0, 1].map(i => noiseTile('#58586a', .06, 200 + i, (H) => { for (const y of [0, 4, 8, 12]) H.r(0, y, 16, 1, '#3a3a4a'); for (const [x, y] of [[4, 0], [12, 0], [0, 4], [8, 4], [4, 8], [12, 8], [0, 12], [8, 12]]) H.r(x, y + 1, 1, 3, '#3a3a4a'); }));
  T[TL.BWALL] = [0, 1].map(i => noiseTile('#2a2a3a', .1, 210 + i, (H) => { H.r(0, 0, 16, 2, '#4a4a5c'); for (const y of [4, 8, 12]) H.r(0, y, 16, 1, '#1a1a28'); }));
  T[TL.WOOD] = [0, 1].map(i => noiseTile('#a07848', .06, 220 + i, (H) => { for (const y of [3, 7, 11, 15]) H.r(0, y, 16, 1, '#7a5a30'); }));
  T[TL.MOSS] = [0, 1].map(i => noiseTile('#4a5a48', .1, 230 + i, (H, r) => { for (let k = 0; k < 5; k++) H.px(r() * 16, r() * 16, '#6a8a58'); }));
}
// Deco sprites (anchored bottom-center of tile)
const decoImgs = {};
function initDecos() {
  const D = decoImgs;
  D.tree = [0, 1].map(i => paint(24, 32, H => { H.r(10, 20, 4, 10, '#6a4020'); H.r(9, 28, 6, 2, '#5a3418'); const g = i ? '#2f8a3a' : '#3a9a40'; H.e(12, 12, 9, 9, g); H.e(9, 9, 5, 5, lite(g, .12)); H.e(15, 15, 5, 4, dark(g, .12)); H.px(8, 8, lite(g, .4)); H.px(14, 11, '#e04040'); }));
  D.pine = [0, 1].map(i => paint(20, 32, H => { H.r(9, 24, 3, 6, '#5a3a20'); const g = i ? '#1f6a3a' : '#2a7a40'; for (let k = 0; k < 4; k++) { const w = 3 + k * 2; H.r(10 - w, 10 + k * 5, w * 2 + 1, 5, k % 2 ? dark(g, .1) : g); } H.r(9, 5, 3, 5, g); H.px(10, 4, g); }));
  D.dead = paint(24, 32, H => { H.r(11, 14, 3, 16, '#4a3a30'); H.l(11, 18, 5, 10, '#4a3a30'); H.l(13, 16, 19, 8, '#4a3a30'); H.l(12, 12, 8, 4, '#4a3a30'); H.l(12, 14, 17, 6, '#4a3a30'); });
  D.rock = paint(16, 16, H => { H.e(8, 10, 6, 4, '#8a8a92'); H.e(7, 8, 3, 2, '#a8a8b0'); H.px(11, 10, '#6a6a72'); });
  D.bush = paint(16, 16, H => { H.e(8, 10, 6, 4, '#3a8a3a'); H.e(6, 8, 3, 3, '#4aa046'); H.px(10, 9, '#e04060'); H.px(5, 10, '#e04060'); });
  D.stal = paint(16, 24, H => { H.l(8, 22, 8, 4, '#6a5a60'); H.r(6, 12, 5, 11, '#6a5a60'); H.r(4, 18, 9, 5, '#5a4a50'); H.px(7, 8, '#7a6a70'); });
  D.pillar = paint(16, 28, H => { H.r(4, 4, 8, 22, '#7a7a8c'); H.r(3, 2, 10, 3, '#9a9aac'); H.r(3, 24, 10, 3, '#9a9aac'); H.r(5, 6, 1, 16, '#9a9aac'); });
  D.grave = paint(16, 20, H => { H.r(4, 6, 8, 12, '#8a8a98'); H.e(8, 6, 4, 3, '#8a8a98'); H.r(7, 8, 2, 6, '#5a5a68'); H.r(5, 10, 6, 2, '#5a5a68'); H.r(2, 17, 12, 2, '#4a4a58'); });
  D.statue = paint(16, 28, H => { H.r(3, 22, 10, 4, '#6a6a7a'); H.r(5, 10, 6, 12, '#8a8a9a'); H.e(8, 7, 3, 3, '#8a8a9a'); H.r(2, 12, 3, 8, '#8a8a9a'); H.r(11, 12, 3, 8, '#8a8a9a'); H.px(7, 7, '#c00'); H.px(9, 7, '#c00'); });
  D.lamp = paint(16, 28, H => { H.r(7, 8, 2, 18, '#3a3a40'); H.r(4, 24, 8, 2, '#3a3a40'); H.r(5, 2, 6, 7, '#f8e080'); H.r(4, 1, 8, 2, '#3a3a40'); H.px(8, 4, '#fff'); });
  D.sign = paint(16, 20, H => { H.r(7, 8, 2, 11, '#6a4a28'); H.r(1, 2, 14, 8, '#b08850'); H.r(2, 3, 12, 6, '#d8b878'); H.r(3, 5, 10, 1, '#6a4a28'); H.r(3, 7, 7, 1, '#6a4a28'); });
  D.well = paint(16, 20, H => { H.e(8, 14, 6, 4, '#8a8a92'); H.e(8, 13, 4, 2, '#2a5a98'); H.r(2, 4, 2, 10, '#6a4a28'); H.r(12, 4, 2, 10, '#6a4a28'); H.r(1, 3, 14, 2, '#a05a30'); });
  D.crystal = paint(16, 24, H => { H.l(8, 22, 8, 4, '#7ad0f0'); H.r(6, 8, 4, 14, '#7ad0f0'); H.r(5, 12, 6, 8, '#5ab0d8'); H.px(7, 9, '#fff'); });
  D.flower = paint(16, 16, H => { H.px(5, 10, '#f080a0'); H.px(5, 11, '#2f7a30'); H.px(10, 8, '#f8d040'); H.px(10, 9, '#2f7a30'); H.px(8, 12, '#fff'); H.px(8, 13, '#2f7a30'); });
  D.cart = paint(16, 16, H => { H.r(2, 6, 12, 6, '#a07040'); H.e(4, 13, 2, 2, '#5a3a20'); H.e(12, 13, 2, 2, '#5a3a20'); H.r(3, 4, 10, 2, '#e8d0a0'); });
}
function buildingSprite(wt, ht, roof, wall) {
  return paint(wt * 16, ht * 16 + 8, H => {
    const W = wt * 16, rh = Math.round(ht * 16 * .55) + 8;
    H.r(1, rh - 6, W - 2, ht * 16 + 8 - rh + 6, wall);
    for (let x = 4; x < W - 4; x += 12) { H.r(x, rh + 4, 6, 6, '#7ad0f0'); H.r(x, rh + 4, 6, 1, '#fff'); H.r(x + 2, rh + 4, 1, 6, '#406080'); }
    H.r(W / 2 - 4, ht * 16 + 8 - 14, 8, 14, '#6a4020'); H.px(W / 2 + 2, ht * 16 + 8 - 7, '#f0d040');
    for (let y = 0; y < rh - 2; y++) { const inset = Math.floor((rh - 2 - y) * .35); H.r(inset, y, W - inset * 2, 1, (y % 4 === 0) ? dark(roof, .2) : roof); }
    H.r(0, rh - 3, W, 3, dark(roof, .3));
  }, { rim: true });
}
function fountainSprite() {
  return paint(48, 48, H => {
    H.e(24, 30, 22, 14, '#9a9aa8'); H.e(24, 29, 19, 11, '#3a88d8'); H.e(24, 29, 15, 8, '#5aa8f0');
    H.r(21, 12, 6, 18, '#b0b0c0'); H.e(24, 10, 5, 3, '#b0b0c0'); H.e(24, 9, 3, 2, '#7ac8ff');
    for (const [x, y] of [[18, 20], [30, 20], [24, 16], [21, 14], [27, 14]]) H.px(x, y, '#d8f4ff');
  });
}
function portalFrame(t) {
  const c = document.createElement('canvas'); c.width = 16; c.height = 16; const g = c.getContext('2d');
  const cx = 8, cy = 8;
  for (let i = 0; i < 3; i++) { g.strokeStyle = ['#7af', '#a8f', '#fff'][i]; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, 3 + i * 2 + Math.sin(t * 3 + i) * .8, t * (2 - i) + i, t * (2 - i) + i + 4.2); g.stroke(); }
  return c;
}

// ---------------- Item icons ----------------
const iconCache = {};
function iconURL(id) {
  if (iconCache[id]) return iconCache[id];
  const d = ITEMS[id]; const col = d.c || '#aaa';
  const c = paint(16, 16, H => {
    if (d.type === 'card') { H.r(3, 1, 10, 14, '#f4e8c0'); H.r(4, 2, 8, 8, '#c8a050'); H.e(8, 6, 2, 2, '#8a3a2a'); H.r(5, 11, 6, 1, '#8a6a30'); H.r(5, 13, 4, 1, '#8a6a30'); }
    else if (d.slot === 'weapon') {
      const f = H; const wt = d.wt;
      if (['sword', 'sword2', 'dagger', 'katar'].includes(wt)) { H.l(3, 13, 12, 3, col); H.l(4, 13, 13, 3, lite(col, .3)); H.r(2, 12, 4, 1, '#c8a030'); H.l(3, 14, 1, 15, '#6a4a22'); }
      else if (wt === 'spear') { H.l(2, 14, 13, 3, '#6a4a22'); H.l(13, 3, 15, 1, col); H.px(12, 3, col); }
      else if (wt === 'bow') { H.l(5, 2, 11, 7, '#8a5a2a'); H.l(11, 7, 5, 13, '#8a5a2a'); H.l(5, 2, 5, 13, '#eee'); }
      else if (wt === 'rod') { H.l(3, 14, 12, 4, '#8a5a2a'); H.e(12, 4, 2, 2, '#60e0ff'); }
      else if (wt === 'axe') { H.l(3, 14, 11, 4, '#6a4a22'); H.r(9, 2, 5, 5, col); }
      else if (wt === 'mace') { H.l(3, 14, 11, 5, '#6a4a22'); H.e(12, 4, 2, 2, col); }
      else if (wt === 'book') { H.r(3, 2, 10, 12, '#6a3a8a'); H.r(4, 3, 8, 10, '#8a5aaa'); H.px(8, 7, '#e8c040'); }
      else if (wt === 'instrument') { H.e(7, 11, 4, 4, '#b87838'); H.l(8, 8, 13, 2, '#6a4a22'); H.px(7, 11, '#222'); }
      else { H.r(3, 6, 10, 5, col); H.r(4, 4, 2, 3, col); H.r(7, 4, 2, 3, col); H.r(10, 4, 2, 3, col); }
    }
    else if (d.slot === 'armor') { H.r(3, 3, 10, 11, col); H.r(1, 3, 3, 5, col); H.r(12, 3, 3, 5, col); H.r(6, 2, 4, 2, dark(col, .4)); H.r(3, 11, 10, 1, dark(col, .25)); }
    else if (d.slot === 'shield') { H.e(8, 8, 5, 6, col); H.r(7, 3, 2, 10, dark(col, .25)); H.r(4, 7, 8, 2, dark(col, .25)); }
    else if (d.slot === 'head') { H.e(8, 8, 5, 4, col); H.r(2, 10, 12, 2, dark(col, .2)); H.px(7, 5, lite(col, .5)); }
    else if (d.slot === 'garment') { H.r(3, 3, 10, 3, col); H.r(2, 6, 12, 8, dark(col, .1)); H.r(7, 3, 2, 11, dark(col, .3)); }
    else if (d.slot === 'shoes') { H.r(3, 6, 5, 7, col); H.r(3, 11, 10, 3, col); H.r(3, 13, 10, 1, dark(col, .4)); }
    else if (d.slot === 'acc') { H.e(8, 9, 4, 4, col); H.e(8, 9, 2, 2, '#0000'); H.px(8, 4, '#f06060'); H.px(8, 3, '#f06060'); }
    else if (d.herb) { H.l(8, 14, 8, 6, '#3a8a30'); H.e(5, 6, 2, 3, col); H.e(11, 6, 2, 3, col); H.e(8, 4, 2, 3, col); }
    else if (d.heal || d.sp || d.cure) { H.r(6, 2, 4, 3, '#a07040'); H.r(5, 5, 6, 2, '#d8f0ff'); H.e(8, 10, 4, 4, '#d8f0ff'); H.e(8, 11, 3, 3, col); }
    else if (id === 'apple' || id === 'unripe_apple') { H.e(8, 9, 5, 5, col); H.px(8, 3, '#3a8a30'); H.r(8, 2, 1, 2, '#6a4020'); H.px(5, 7, lite(col, .5)); }
    else if (id === 'carrot') { H.l(4, 13, 11, 5, col); H.l(5, 13, 12, 5, col); H.l(11, 5, 13, 2, '#3a9a30'); }
    else if (d.fly || d.butterfly) { H.e(5, 8, 4, 3, col); H.e(11, 8, 4, 3, col); H.r(7, 5, 2, 8, '#a08060'); }
    else if (d.type === 'ammo') { H.l(2, 14, 13, 3, '#8a6a30'); H.l(13, 3, 15, 1, col); H.px(2, 14, '#e04040'); H.px(3, 13, '#e04040'); }
    else if (d.ore) { H.e(8, 9, 5, 5, col); H.px(6, 7, lite(col, .6)); H.px(7, 7, lite(col, .6)); H.r(5, 12, 7, 2, dark(col, .3)); }
    else if (d.tame || d.petfood) { H.e(8, 9, 5, 5, col); H.px(8, 3, '#3a8a30'); H.px(5, 8, '#fff'); }
    else { H.e(8, 9, 5, 4, col); H.e(7, 8, 2, 2, lite(col, .4)); }
  });
  return iconCache[id] = c.toDataURL();
}
