// Block textures. Ground tops come from Lucas's DF v2 tiles; everything else is drawn here,
// 64 px per 1 m block, same pixel-noise style. Returns layer names -> index in one texture array.
import * as THREE from 'three';
import { natureLayers } from './world/naturetex.js';
import { farmLayers } from './world/farmtex.js';
import { hospLayers } from './world/hosptex.js';
import { finishLayers } from './world/fintex.js';
const S = 64;
let seed = 99; const r = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const cl = v => v < 0 ? 0 : v > 255 ? 255 : v;
function vnoise(cells) { // periodic value noise 0..1
  const g = Array.from({ length: cells * cells }, r), out = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const fx = x * cells / S, fy = y * cells / S, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
    const a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1];
    out[y * S + x] = (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
  } return out;
}
function img(fn) { const d = new Uint8ClampedArray(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = fn(x, y); const i = (y * S + x) * 4; d[i] = cl(c[0]); d[i + 1] = cl(c[1]); d[i + 2] = cl(c[2]); d[i + 3] = c[3] === undefined ? 255 : c[3]; } return d; }
const pal = (stops, t) => { t = Math.max(0, Math.min(.999, t)); const k = stops[Math.floor(t * stops.length)]; return k; };
function noisy(base, amt, n) { const v = (n - .5) * amt + (r() - .5) * amt * .5; return [base[0] + v, base[1] + v, base[2] + v * .9]; }

const T = {};
T.dirt = () => { const n = vnoise(8), m = vnoise(16); return img((x, y) => { const p = pal([[74, 56, 38], [90, 68, 46], [104, 80, 54], [118, 92, 62]], n[y * S + x] * .6 + m[y * S + x] * .4 + (r() - .5) * .2); return r() < .03 ? [130, 118, 100] : p; }); };
T.grassSide = (top) => { const d = T.dirt(), n = vnoise(16); return img((x, y) => { const i = (y * S + x) * 4, edge = 8 + n[x] * 10 + (r() < .3 ? 3 : 0);
  if (y < edge) { const t = top ? top[(y * S + x) * 4] : 0; return top ? [top[(y * S + x) * 4], top[(y * S + x) * 4 + 1], top[(y * S + x) * 4 + 2]] : [80, 94, 50]; }
  return [d[i], d[i + 1], d[i + 2]]; }); };
T.stone = () => { const n = vnoise(8); return img((x, y) => noisy([72, 70, 68], 40, n[y * S + x])); };
T.concrete = (b = [150, 146, 138]) => { const n = vnoise(8), m = vnoise(32); return img((x, y) => { const c = noisy(b, 26, n[y * S + x] * .6 + m[y * S + x] * .4); if (r() < .025) return [b[0] - 40, b[1] - 40, b[2] - 40]; return c; }); };
T.sidewalk = () => { const c = T.concrete([138, 134, 126]); return img((x, y) => { const i = (y * S + x) * 4; if (x === 0 || y === 0 || x === 63 || y === 63) return [96, 92, 86]; if (x === 1 || y === 1) return [160, 156, 148]; return [c[i], c[i + 1], c[i + 2]]; }); };
T.brick = (base = [128, 58, 42], mortar = [140, 132, 118]) => { const n = vnoise(8), tint = Array.from({ length: 64 }, () => (r() - .5) * 34);
  return img((x, y) => { const row = Math.floor(y / 8), off = row % 2 ? 8 : 0, col = Math.floor((x + off) / 16), bx = (x + off) % 16, by = y % 8;
    if (by === 7 || bx === 15) return noisy(mortar, 20, n[y * S + x]);
    const t = tint[(row * 5 + col) % 64]; const c = noisy([base[0] + t, base[1] + t * .5, base[2] + t * .4], 22, n[y * S + x]);
    if (by === 0) return [c[0] + 12, c[1] + 10, c[2] + 8]; if (r() < .04) return [c[0] - 30, c[1] - 18, c[2] - 14]; return c; }); };
T.planks = (base = [120, 88, 56]) => { const n = vnoise(16), t = Array.from({ length: 8 }, () => (r() - .5) * 30);
  return img((x, y) => { const p = Math.floor(y / 16), py = y % 16; if (py === 15) return [52, 38, 26]; const k = t[p];
    const grain = Math.sin((x + p * 13) * .35 + n[y * S + x] * 5) * 8; const c = [base[0] + k + grain, base[1] + k * .8 + grain * .8, base[2] + k * .6 + grain * .5];
    if ((x + p * 23) % 32 === 0 && py > 1 && py < 14) return [60, 44, 30]; if (py === 0) return [c[0] + 14, c[1] + 12, c[2] + 8]; return noisy(c, 12, .5); }); };
T.boards = () => { const p = T.planks([100, 74, 50]); return img((x, y) => { const i = (y * S + x) * 4; const dark = [18, 16, 15];
  const onBoard = Math.abs((x - y)) < 7 || Math.abs((x + y) - 63) < 7 || (y > 26 && y < 38); if (!onBoard) return noisy(dark, 10, .5); return [p[i], p[i + 1], p[i + 2]]; }); };
T.logSide = () => { const n = vnoise(8); return img((x, y) => { const s = Math.sin(x * .9 + n[y * S + x] * 6) * 12; return noisy([84 + s, 62 + s * .8, 42 + s * .6], 16, n[y * S + x]); }); };
T.logTop = () => img((x, y) => { const d = Math.hypot(x - 31.5, y - 31.5); if (d > 29) return [84, 62, 42]; const ring = Math.sin(d * .9) * 12; return [150 + ring, 116 + ring, 74 + ring * .8]; });
T.leaves = () => { const n = vnoise(16); return img((x, y) => { const v = n[y * S + x]; if (r() < .2 + (v < .35 ? .4 : 0)) return [0, 0, 0, 0]; return pal([[38, 50, 24], [52, 66, 30], [66, 80, 34], [86, 96, 40]], v + (r() - .5) * .3); }); };
T.glass = () => img((x, y) => { if (x < 3 || y < 3 || x > 60 || y > 60 || (x > 30 && x < 34)) return noisy([62, 60, 58], 14, .5);
  const shard = (y < 14 && x < 18 + y) || (x > 46 && y > 40 + (63 - x) * .4); if (shard) return [70 + r() * 20, 84 + r() * 20, 92 + r() * 20, 200]; return [0, 0, 0, 0]; });
T.window = (lit) => img((x, y) => { if (x < 4 || y < 4 || x > 59 || y > 59 || x === 31 || x === 32 || y === 31 || y === 32) return noisy([70, 64, 58], 16, .5);
  return lit ? [230 + r() * 20, 150 + r() * 30, 70 + r() * 20] : [26 + r() * 10, 30 + r() * 10, 36 + r() * 12]; });
T.roof = () => { const n = vnoise(8); return img((x, y) => { const row = Math.floor(y / 8), off = row % 2 ? 6 : 0; if (y % 8 === 7) return [26, 24, 24]; if ((x + off) % 12 === 0) return [34, 32, 32]; return noisy([62, 56, 54], 20, n[y * S + x]); }); };
T.siding = (b = [196, 190, 176]) => { const n = vnoise(8); return img((x, y) => { const py = y % 10; if (py === 9) return [b[0] - 70, b[1] - 70, b[2] - 70]; const c = noisy(b, 22, n[y * S + x]);
  if (n[y * S + x] > .7 && r() < .5) return [c[0] - 50, c[1] - 56, c[2] - 60]; return py === 0 ? [c[0] + 10, c[1] + 10, c[2] + 10] : c; }); };
T.trim = () => { const n = vnoise(8), m = vnoise(32); return img((x, y) => { const v = n[y * S + x]; const c = noisy([138, 44, 36], 14, m[y * S + x]); if (v > .78 && m[y * S + x] > .55) return noisy([150, 140, 128], 12, .5); // faded red paint, a few chips
  if (y % 16 === 15) return [c[0] * .75, c[1] * .75, c[2] * .75]; return c; }); };
T.rust = () => { const n = vnoise(8), m = vnoise(16); return img((x, y) => { const v = n[y * S + x] * .6 + m[y * S + x] * .4; return pal([[70, 36, 22], [104, 54, 30], [132, 72, 40], [156, 98, 60], [120, 112, 100]], v + (r() - .5) * .25); }); };
T.crate = () => { const p = T.planks([136, 102, 64]); return img((x, y) => { const i = (y * S + x) * 4; if (x < 5 || y < 5 || x > 58 || y > 58) return [86, 62, 40]; if (Math.abs(x - y) < 4) return [96, 70, 44]; return [p[i], p[i + 1], p[i + 2]]; }); };
T.gravel = () => img((x, y) => { const k = r(); return k < .3 ? [70, 66, 62] : k < .6 ? [98, 92, 86] : k < .85 ? [120, 114, 106] : [58, 54, 50]; });
T.hazard = () => { const n = vnoise(8); return img((x, y) => { const red = Math.floor((x + y) / 16) % 2 === 0; const c = red ? [160, 52, 38] : [208, 200, 186]; if (n[y * S + x] > .74) return [110, 104, 96]; return noisy(c, 22, n[y * S + x]); }); };
T.tile = () => { const n = vnoise(8); return img((x, y) => { if (x % 16 === 15 || y % 16 === 15) return [70, 66, 60]; const w = (Math.floor(x / 16) + Math.floor(y / 16)) % 2 === 0; const c = w ? [168, 160, 146] : [92, 84, 76];
  const d = n[y * S + x]; return noisy([c[0] - d * 30, c[1] - d * 32, c[2] - d * 34], 14, r()); }); };
T.carpet = () => { const n = vnoise(8), m = vnoise(16); return img((x, y) => { const v = n[y * S + x] * .6 + m[y * S + x] * .4; const c = noisy([92, 70, 58], 22, v);
  if ((x + y) % 8 === 0) return [c[0] * .85, c[1] * .85, c[2] * .85]; if (v > .72) return [c[0] * .7, c[1] * .65, c[2] * .6]; return c; }); };
T.wallpaper = () => { const n = vnoise(8), m = vnoise(16); return img((x, y) => { const v = n[y * S + x], w = m[y * S + x];
  if (v > .8 && w > .45) return noisy([150, 142, 126], 14, w); // peeled off, plaster showing
  const stripe = x % 16 < 8; let c = stripe ? [150, 138, 112] : [134, 124, 102]; if ((x % 16 === 12) && (y % 12 === 6)) c = [118, 84, 70]; // faded flowers
  c = noisy(c, 14, w); if (y > 50) { const k = 1 - (y - 50) * .025; c = [c[0] * k, c[1] * k, c[2] * k * .95]; } if (v > .77 && w > .45) return [c[0] - 22, c[1] - 22, c[2] - 20]; return c; }); };
T.bars = () => img((x, y) => { if (y < 4 || y > 59) return noisy([60, 62, 62], 16, .5); if (x % 16 >= 6 && x % 16 <= 9) { const sh = x % 16 === 6 ? 1.2 : x % 16 === 9 ? .7 : 1; return noisy([86 * sh, 88 * sh, 86 * sh], 14, r()); } return [0, 0, 0, 0]; });
T.plaster = () => { const n = vnoise(8), m = vnoise(32); return img((x, y) => { const c = noisy([172, 166, 152], 16, n[y * S + x] * .6 + m[y * S + x] * .4); if (r() < .012) return [c[0] - 26, c[1] - 26, c[2] - 24]; return c; }); };
T.asphaltSide = () => { const n = vnoise(8); return img((x, y) => y < 10 ? noisy([52, 51, 50], 20, n[y * S + x]) : noisy([84, 76, 66], 30, n[y * S + x])); };
T.plant = (k) => { seed = 500 + k * 31; const d = new Uint8ClampedArray(S * S * 4); const cols = k === 2 ? [[150, 128, 80], [176, 152, 96], [124, 104, 66]] : [[66, 80, 30], [86, 98, 38], [108, 112, 46], [130, 126, 56], [56, 68, 26]];
  for (let i = 0; i < (k === 1 ? 14 : 22); i++) { let x = 6 + r() * 52, h = 18 + r() * 40, lean = (r() - .5) * .6; const c = cols[Math.floor(r() * cols.length)];
    for (let j = 0; j < h; j++) { const px = Math.round(x + lean * j), py = 63 - j, w = j < h * .7 ? 2 : 1; for (let q = 0; q < w; q++) { const idx = (py * S + px + q) * 4; if (px + q < 0 || px + q > 63) continue; d[idx] = c[0] * (.8 + .2 * j / h); d[idx + 1] = c[1] * (.8 + .2 * j / h); d[idx + 2] = c[2]; d[idx + 3] = 255; } } }
  return d; };
T.bedrock = () => img(() => { const k = r(); return k < .5 ? [40, 40, 42] : [60, 60, 62]; });
T.shelf = () => { const p = T.planks([96, 72, 48]); const items = []; seed = 4242;
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) if (r() < .32) items.push({ x: 5 + i * 6 + Math.floor(r() * 2), w: 4 + Math.floor(r() * 2), h: 6 + Math.floor(r() * 8), row, fallen: r() < .2,
    c: [[150, 70, 50], [70, 96, 120], [170, 150, 90], [96, 116, 80], [180, 176, 166]][Math.floor(r() * 5)] });
  return img((x, y) => { const i = (y * S + x) * 4; const row = Math.floor(y / 21), base = row * 21 + 20; if (y % 21 >= 18 || x < 3 || x > 60) return [p[i], p[i + 1], p[i + 2]]; // shelf boards and sides
    for (const it of items) { if (it.row !== row) continue; const w = it.fallen ? it.h : it.w, h = it.fallen ? it.w : it.h; if (x >= it.x && x < it.x + w && y < base - 2 && y >= base - 2 - h) { const band = !it.fallen && (y - (base - 2 - h)) > h * .35 && (y - (base - 2 - h)) < h * .7; const c = band ? [226, 218, 200] : it.c; return [c[0] * (x === it.x ? .7 : 1), c[1] * (x === it.x ? .7 : 1), c[2] * (x === it.x ? .7 : 1)]; } }
    return noisy([34, 28, 22], 10, .5); }); };
T.counter = () => { const s = T.siding([170, 60, 50]); return img((x, y) => { const i = (y * S + x) * 4; if (y < 8) return [190, 186, 176]; return [s[i], s[i + 1], s[i + 2]]; }); };
T.door = () => { const p = T.planks([92, 66, 44]); return img((x, y) => { const i = (y * S + x) * 4; if (x < 5 || x > 58) return [56, 40, 28]; if (x > 50 && x < 55 && y > 30 && y < 36) return [180, 160, 90]; return [p[i], p[i + 1], p[i + 2]]; }); };

// suspended ceiling: two 0.5 m acoustic tiles per block in a painted T-bar grid, fissured pinhole pattern, a little sag shading
T.ceilTile = () => { const n = vnoise(8), m = vnoise(32); return img((x, y) => { const gx = x % 32, gy = y % 32;
  if (gx === 0 || gy === 0) return noisy([186, 184, 176], 10, .5); if (gx === 1 || gy === 1) return [128, 126, 120]; if (gx === 31 || gy === 31) return [150, 146, 138];
  const c = noisy([204, 198, 182], 14, n[y * S + x] * .5 + m[y * S + x] * .5); if (r() < .09) return [c[0] - 46, c[1] - 46, c[2] - 44]; // pinholes
  if (m[y * S + x] > .62 && r() < .25) return [c[0] - 22, c[1] - 22, c[2] - 22]; // fissures
  const d = Math.hypot(gx - 16, gy - 16) / 16; return [c[0] - d * 10, c[1] - d * 10, c[2] - d * 12]; }); };
// painted steel (handrails, stair stringers): pale institutional green-grey, scuffed, chipped to dark metal and rust at the edges
T.steel = () => { const n = vnoise(8), m = vnoise(32); return img((x, y) => { const v = n[y * S + x], w = m[y * S + x]; const c = noisy([122, 132, 124], 12, w);
  if (v > .74 && w > .5) return r() < .5 ? noisy([92, 56, 36], 18, .5) : noisy([58, 58, 60], 12, .5); if (v > .7 && w > .42) return [c[0] - 26, c[1] - 26, c[2] - 24];
  if ((y + Math.floor(n[x] * 6)) % 23 === 0 && r() < .5) return [c[0] + 18, c[1] + 18, c[2] + 18]; return c; }); };

// ================= HOSPITAL PACK: floors, walls, windows, structure =================
// Base materials only, close to new: the decay comes from the wear layer (blocks default to "abandoned"), so the
// repaired look is the same block with its wear removed.
const H = {};
const blend = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
// vinyl composition tile, 4 x 4 tiles of 25 cm: chips of a second colour, slightly different batches, bevelled seams, heel scuffs
H.vinyl = (base, chipA, chipB) => { const n = vnoise(8), tint = Array.from({ length: 16 }, () => (r() - .5) * 10); const scuffs = Array.from({ length: 3 }, () => [r() * 64, r() * 64, (r() - .5) * 1.4, 4 + r() * 6]);
  return img((x, y) => { const tx = x % 16, ty = y % 16; if (tx === 15 || ty === 15) return blend(base, [96, 92, 84], .45); const t = tint[(y >> 4) * 4 + (x >> 4)];
    let c = noisy([base[0] + t, base[1] + t, base[2] + t * .8], 8, n[y * S + x]); if (tx === 0 || ty === 0) c = shade(c, 1.04);
    const k = r(); if (k < .07) c = blend(c, chipA, .55); else if (k < .1) c = blend(c, chipB, .5);
    for (const [sx, sy, sl, len] of scuffs) { const dx = x - sx, dy = y - sy; if (Math.abs(dy - dx * sl) < .7 && dx >= 0 && dx < len) c = shade(c, .72); }
    return c; }); };
// terrazzo: cement matrix full of marble chips, brass divider strips on a 50 cm grid
H.terrazzo = () => { const n = vnoise(16), chips = [[226, 222, 210], [120, 116, 108], [40, 38, 38], [150, 92, 70], [196, 186, 160], [96, 110, 104]];
  const d = img((x, y) => { if (x % 32 === 0 || y % 32 === 0) return noisy([176, 146, 82], 18, r()); return noisy([170, 166, 154], 10, n[y * S + x]); });
  for (let i = 0; i < 260; i++) { const cx = 1 + Math.floor(r() * 62), cy = 1 + Math.floor(r() * 62), c = chips[Math.floor(r() * chips.length)], w = r() < .7 ? 1 : 2, h = r() < .6 ? 1 : 2;
    for (let yy = cy; yy < Math.min(63, cy + h); yy++) for (let xx = cx; xx < Math.min(63, cx + w); xx++) { if (xx % 32 === 0 || yy % 32 === 0) continue; const j = (yy * S + xx) * 4; const v = (r() - .5) * 16; d[j] = cl(c[0] + v); d[j + 1] = cl(c[1] + v); d[j + 2] = cl(c[2] + v); } }
  return d; };
// sealed concrete: troweled, glossy patches of sealer, a saw-cut control joint along one edge, pinholes
H.sealed = () => { const n = vnoise(8), m = vnoise(32); return img((x, y) => { if (y === 63) return [92, 90, 86]; if (y === 62) return [120, 118, 112];
  let c = noisy([146, 144, 138], 12, n[y * S + x] * .7 + m[y * S + x] * .3); const sw = Math.sin(Math.hypot(x - 20, y - 70) * .45 + n[y * S + x] * 3); if (sw > .93) c = shade(c, 1.07);
  if (m[y * S + x] > .66) c = blend(c, [170, 168, 160], .25); if (r() < .012) c = shade(c, .7); return c; }); };
// raised-stud rubber flooring (ambulance bays, ER): slate blue-grey, studs lit from the top left
H.rubber = () => { const n = vnoise(8); return img((x, y) => { const base = noisy([62, 66, 72], 6, n[y * S + x]); const row = Math.floor(y / 8), ox = row % 2 ? 4 : 0;
  const cx = Math.floor((x + ox) / 8) * 8 + 4 - ox, cy = row * 8 + 4, dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
  if (d < 2.6) return shade(base, 1.12 + (-dx - dy) * .05); if (d < 3.3) return shade(base, (dx + dy) > 0 ? .72 : 1.05); return base; }); };
// small square ceramic tile (morgue, wash rooms): 8 per metre, grey grout that has darkened
H.smallTile = (base = [204, 206, 200], grout = [118, 120, 116], drain = false) => { const n = vnoise(8), tint = Array.from({ length: 64 }, () => (r() - .5) * 8);
  return img((x, y) => { if (drain) { const d = Math.hypot(x - 31.5, y - 31.5); if (d < 10) { const ring = d > 8.6, hole = !ring && ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0) && d < 8;
      return ring ? noisy([150, 150, 146], 12, r()) : hole ? [22, 22, 22] : noisy([126, 124, 120], 18, r()); } if (d < 13) { const k = .78 + (d - 10) * .06; const c = x % 8 === 7 || y % 8 === 7 ? grout : base; return shade(c, k); } }
    if (x % 8 === 7 || y % 8 === 7) return noisy(grout, 8, n[y * S + x]); const t = tint[(y >> 3) * 8 + (x >> 3)]; let c = noisy([base[0] + t, base[1] + t, base[2] + t], 6, n[y * S + x]);
    if (x % 8 === 0 || y % 8 === 0) c = shade(c, 1.05); return c; }); };
// painted drywall: eggshell paint over drywall, faint roller stipple and a taped joint every 1.2 m (here at the block edge)
H.drywall = (base) => { const n = vnoise(16), m = vnoise(32); return img((x, y) => { let c = noisy(base, 6, n[y * S + x] * .5 + m[y * S + x] * .5); if (x < 3) c = shade(c, 1.025);
  if ((x * 7 + y * 3) % 11 === 0 && r() < .4) c = shade(c, .975); return c; }); };
// ceramic wall tile: 4 x 4 glazed tiles, glaze highlight along the top-left, a cracked tile and a chipped corner
H.wallTile = (base = [214, 216, 210]) => { const n = vnoise(8), cracked = 5 + Math.floor(r() * 6); return img((x, y) => { const tx = x % 16, ty = y % 16, ti = (y >> 4) * 4 + (x >> 4);
  if (tx === 15 || ty === 15) return noisy([150, 148, 140], 10, n[y * S + x]); if (ti === 9 && tx > 11 && ty < 4 && tx - 11 > ty) return [138, 132, 122];
  let c = noisy(base, 5, n[y * S + x]); if (tx === 0 || ty === 0) c = shade(c, 1.06); if (tx === 14 || ty === 14) c = shade(c, .93); if (tx + ty === 6 && tx < 5) c = shade(c, 1.08);
  if (ti === cracked && Math.abs(ty - (tx * .7 + 3)) < .6) c = [96, 94, 90]; return c; }); };
// wainscot: the bottom metre of a corridor wall: pale green upper wall, a beige vinyl handrail at 90 cm on steel brackets,
// a scuffed darker crash panel below it and a black rubber cove base
H.wainscot = (upper) => { const n = vnoise(16); return img((x, y) => {
  if (y < 4) return noisy(upper, 6, n[y * S + x]);
  if (y < 11) { const top = y === 4, bot = y === 10; const c = noisy([186, 168, 132], 6, n[y * S + x]); return top ? shade(c, 1.15) : bot ? shade(c, .7) : y === 5 ? shade(c, 1.08) : c; }
  if (y === 11 && (x % 32 > 13 && x % 32 < 18)) return [104, 106, 104]; if (y === 12 && (x % 32 > 14 && x % 32 < 17)) return [88, 90, 88];
  if (y < 56) { let c = noisy([128, 146, 132], 7, n[y * S + x]); if (y === 11) c = shade(c, .78); if ((x * 13 + y * 7) % 37 === 0) c = shade(c, .86); if (y > 44 && r() < .05) c = shade(c, .8); return c; }
  if (y === 56) return [84, 80, 74]; return noisy([42, 40, 38], 6, r()); }); };
// exterior precast concrete panel: sandy aggregate, caulked joints along two edges, streaks under the joint
H.extPanel = () => { const n = vnoise(8), m = vnoise(32); return img((x, y) => { if (x < 2 || y < 2) return x < 1 || y < 1 ? [58, 56, 52] : [92, 88, 82];
  let c = noisy([170, 162, 146], 14, n[y * S + x] * .6 + m[y * S + x] * .4); if (r() < .06) c = shade(c, r() < .5 ? .8 : 1.1); const st = Math.sin(x * 1.7 + n[x] * 4); if (st > .85 && y < 30 + n[x] * 30) c = shade(c, .9); return c; }); };
// glass block: 4 x 4 blocks in mortar, rippled pale sea-green glass that catches light in rings
H.glassBlock = () => img((x, y) => { const tx = x % 16, ty = y % 16; if (tx < 1 || ty < 1 || tx > 14 || ty > 14) return noisy([150, 148, 140], 10, r());
  const d = Math.hypot(tx - 7.5, ty - 7.5), w = Math.sin(d * 1.6) * .5 + .5, edge = tx < 3 || ty < 3 ? 1.1 : tx > 12 || ty > 12 ? .82 : 1; return shade(blend([112, 142, 138], [178, 204, 196], w * .7), edge); });
// concrete column: smooth painted concrete with steel corner guards up to 1.2 m, form-tie plugs
H.column = () => { const n = vnoise(8); return img((x, y) => { if (x < 3 || x > 60) { const c = noisy([156, 158, 158], 10, r()); return x === 2 || x === 61 ? shade(c, .7) : c; }
  if ((x === 16 || x === 47) && (y === 20 || y === 52)) return [96, 94, 90]; return noisy([178, 176, 168], 8, n[y * S + x]); }); };
// red oxide primed steel (beams), worn through to rust
H.primer = () => { const n = vnoise(8), m = vnoise(32); return img((x, y) => { const v = n[y * S + x], w = m[y * S + x]; if (v > .72 && w > .5) return noisy([96, 52, 30], 16, r());
  const c = noisy([132, 60, 44], 10, w); return v > .66 ? shade(c, .85) : c; }); };
// galvanized duct: spangled zinc, raised seams every 50 cm, screw heads
H.duct = () => { const n = vnoise(16), m = vnoise(8); return img((x, y) => { if (x % 32 === 0) return [196, 200, 202]; if (x % 32 === 1) return [104, 108, 110]; if ((x % 32 === 3 || x % 32 === 29) && y % 16 === 8) return [80, 82, 84];
  const sp = Math.floor(n[y * S + x] * 6) / 6; return noisy([150 + sp * 30, 154 + sp * 30, 156 + sp * 28], 6, m[y * S + x]); }); };
// painted ceiling grid (T-bar) for the missing-tile gap
H.tbar = () => img((x, y) => noisy([190, 188, 180], 8, r()));
// broken ceiling tile: holes punched through (cut out), water rings, sagging corner
H.ceilBroken = (base) => { const n = vnoise(8); return img((x, y) => { const i = (y * S + x) * 4; const gx = x % 32, gy = y % 32;
  if (gx > 1 && gy > 1 && n[y * S + x] > .68 && !(gx === 31 || gy === 31)) return [0, 0, 0, 0];
  const c = [base[i], base[i + 1], base[i + 2]], d = Math.hypot(x - 44, y - 20); if (d < 14 && Math.abs(d - 11) < 1.2) return shade(c, .62); if (d < 11) return blend(c, [168, 140, 96], .28); return c; }); };
// tar and gravel roof
H.roofGravel = () => { const n = vnoise(8); return img((x, y) => { if (r() < .45) { const k = r(); return k < .3 ? [150, 146, 138] : k < .6 ? [112, 108, 102] : k < .85 ? [86, 82, 78] : [174, 166, 150]; }
  const c = noisy([52, 50, 50], 10, n[y * S + x]); return n[y * S + x] > .72 ? shade(c, .7) : c; }); };
// aluminium hospital window: dark glass with a hint of sky up top, frosted lower light below the transom
H.metalWindow = () => img((x, y) => { const fr = x < 4 || x > 59 || y < 4 || y > 59 || (y >= 40 && y <= 43); if (fr) { const c = noisy([150, 152, 150], 10, r()); return x === 3 || y === 3 || y === 43 ? shade(c, .7) : x === 0 || y === 0 ? shade(c, 1.1) : c; }
  if (y > 43) return noisy([150, 162, 166], 6, r()); const t = y / 40; return blend([96, 112, 124], [26, 32, 38], t * .9 + (x - y) * .004); });
// wired safety glass in a steel frame (thin pane): clear glass with a 12 mm wire grid, cut out where clear
H.wiredGlass = (broken = false) => { const n = vnoise(8); return img((x, y) => { if (x < 3 || x > 60 || y < 3 || y > 60) { const c = noisy([118, 128, 122], 10, r()); return x === 2 || y === 2 || x === 61 || y === 61 ? shade(c, .7) : c; }
  if (broken && Math.hypot(x - 36, y - 30) < 9 + n[y * S + x] * 14) return ((x + 1) % 5 === 0 || (y + 2) % 5 === 0) && r() < .7 ? [70, 72, 72] : [0, 0, 0, 0];
  if ((x + 1) % 5 === 0 || (y + 2) % 5 === 0) return [88, 92, 92, 255]; if (n[y * S + x] > .78 && r() < .5) return [150, 160, 156]; return [0, 0, 0, 0]; }); };
// interior observation window (thin pane): thick painted frame, clear glass with smears, one crack
H.obsWindow = (broken = false) => { const n = vnoise(8); return img((x, y) => { if (x < 5 || x > 58 || y < 5 || y > 58) { const c = noisy([168, 174, 166], 8, r()); return x === 4 || y === 4 || x === 59 || y === 59 ? shade(c, .65) : c; }
  if (broken) { const jag = 8 + Math.sin(x * 1.3) * 3 + Math.sin(y * .9) * 3; const ex = Math.min(x - 5, 58 - x, y - 5, 58 - y); return ex < jag * .5 ? (r() < .7 ? [120, 138, 140, 255] : [0, 0, 0, 0]) : [0, 0, 0, 0]; }
  if (Math.abs((y - 10) - (x - 20) * 1.6) < .6 && x > 20 && x < 40) return [196, 206, 206]; if (n[y * S + x] > .8 && r() < .35) return [160, 170, 168]; return [0, 0, 0, 0]; }); };
// curtain wall glass (thin pane): dark bronze mullions on the edges so a wall of them reads as a grid of big panes; clear glass with reflection streaks, dust at the foot
H.curtain = (broken = false) => { const n = vnoise(8); return img((x, y) => { if (x < 3 || x > 60 || y < 3 || y > 60) { const c = noisy([62, 56, 48], 8, r()); return x === 2 || y === 2 || x === 61 || y === 61 ? shade(c, .7) : x === 0 || y === 0 ? shade(c, 1.25) : c; }
  if (broken) { const ex = Math.min(x - 3, 60 - x, y - 3, 60 - y), jag = 5 + Math.sin(x * 1.7 + y * .3) * 3 + Math.sin(y * 1.1) * 3 + n[y * S + x] * 6; if (ex < jag) return r() < .75 ? (r() < .3 ? [190, 204, 206] : [118, 136, 140]) : [0, 0, 0, 0]; return [0, 0, 0, 0]; }
  if ((x === 3 || x === 60 || y === 3 || y === 60) && r() < .6) return [168, 186, 190]; // the glass edge in its gasket catches the light
  if (x + y < 14 && (x + y) % 5 === 0 && r() < .7) return [204, 216, 220]; // one small glint in the top corner
  if (y > 57 && r() < .18 + (y - 57) * .08) return noisy([150, 142, 124], 14, r()); if (n[y * S + x] > .9 && r() < .12) return [168, 176, 176]; return [0, 0, 0, 0]; }); };
// opaque curtain wall panel (between floors): dark tinted glass in the same mullions
H.spandrel = () => { const n = vnoise(8); return img((x, y) => { if (x < 3 || x > 60 || y < 3 || y > 60) { const c = noisy([62, 56, 48], 8, r()); return x === 2 || y === 2 || x === 61 || y === 61 ? shade(c, .7) : x === 0 || y === 0 ? shade(c, 1.25) : c; }
  const band = x - y * .55; let c = blend([58, 66, 74], [30, 36, 42], y / 64 * .8 + n[y * S + x] * .3); if (band > 6 && band < 9) c = shade(c, 1.35); return noisy(c, 5, r()); }); };
// steel ladder: safety-yellow paint worn through to rust where hands and boots go
H.ladder = () => img((x, y) => { const c = noisy([206, 164, 46], 14, r()); if (r() < .12 + (y > 40 ? .1 : 0)) return noisy([126, 70, 36], 18, r()); return (x + y) % 9 === 0 ? shade(c, .85) : c; });
// rusty railing paint: old dark-red primer flaking to brown rust
H.oldRail = () => { const n = vnoise(16); return img((x, y) => { const v = n[y * S + x]; if (v > .62) return noisy([112, 62, 36], 20, r()); if (v > .55) return noisy([84, 46, 28], 14, r()); return noisy([132, 44, 34], 14, v); }); };
// steel bar grating: a square mesh with open holes (alpha), rust at the edges
H.grate = () => { const n = vnoise(8); return img((x, y) => { const bar = x % 8 < 2 || y % 8 < 2, edge = x < 3 || y < 3 || x > 60 || y > 60; if (!bar && !edge) return [0, 0, 0, 0];
  const c = noisy([92, 94, 92], 14, n[y * S + x]); return n[y * S + x] > .66 ? noisy([112, 66, 38], 16, r()) : (x % 8 === 0 || y % 8 === 0) ? shade(c, 1.2) : c; }); };
// trench drain: floor tiles either side of a long slotted cast-iron grate (along x, or along z when turned)
H.trench = (alongZ, base) => img((x, y) => { const u = alongZ ? x : y, v = alongZ ? y : x; if (u > 23 && u < 40) { if (u === 24 || u === 39) return [40, 38, 36]; const slot = v % 6 < 3 && u > 26 && u < 37; return slot ? [10, 10, 10] : noisy(r() < .2 ? [96, 62, 38] : [58, 56, 54], 10, r()); }
  const c = base[y * S + x] !== undefined ? null : null; const i = (y * S + x) * 4; return [base[i], base[i + 1], base[i + 2]]; });
// boarded-up window: weathered planks nailed across, gaps showing through
H.boarded = () => { const n = vnoise(8); return img((x, y) => { const row = Math.floor(y / 13), gap = y % 13 > 10; if (gap && row % 2 === 0) return [0, 0, 0, 0]; const off = (row * 17) % 9, lean = Math.round((x - 32) * (row % 3 === 1 ? .06 : 0));
  if (y % 13 + lean < 0 || x < 2 + off % 3 || x > 61 - off % 4) return [0, 0, 0, 0]; const grain = Math.sin(x * .35 + row * 7 + n[y * S + x] * 6); let c = blend([138, 116, 86], [96, 80, 60], (grain + 1) / 2 * .6 + n[y * S + x] * .4);
  if ((x === 6 || x === 57) && y % 13 === 5) return [40, 38, 36]; if (y % 13 === 0 || y % 13 === 10) c = shade(c, .78); return noisy(c, 10, r()); }); };
// yellow and black hazard stripes on concrete (helipad and loading edges)
H.hazardYB = () => { const n = vnoise(8); return img((x, y) => { const yel = Math.floor((x + y) / 11) % 2 === 0, v = n[y * S + x]; if (v > .7) return noisy([120, 116, 108], 16, r()); return noisy(yel ? [206, 166, 40] : [34, 32, 30], 16, v); }); };
// partition with a vinyl bumper rail: cream wall above, a beige bumper band gouged by trolleys, pale green below
H.partRail = () => { const n = vnoise(16), m = vnoise(32); return img((x, y) => { const v = n[y * S + x] * .5 + m[y * S + x] * .5;
  if (y < 5) return noisy([204, 194, 166], 6, v); if (y === 5) return [120, 110, 92];
  if (y < 13) { let c = noisy([184, 166, 128], 6, v); if (y === 6) c = shade(c, 1.12); if (y === 12) c = shade(c, .72); if ((x * 5 + y * 11) % 23 === 0 && r() < .6) c = shade(c, .7); if (x > 40 && x < 47 && y > 7 && y < 11) c = shade(c, .62); return c; }
  if (y === 13) return [104, 112, 104]; let c = noisy([164, 186, 166], 6, v); if (y > 30 && y < 44 && (x * 3 + y) % 29 === 0) c = shade(c, .85); return c; }); };
// rubber cove base: near-black, scuffed grey by mops and trolleys, a corner lifting away from the wall
H.coveBase = () => { const n = vnoise(8); return img((x, y) => { let c = noisy([48, 46, 44], 8, n[y * S + x]); if (y < 4) c = shade(c, 1.35); if (n[y * S + x] > .74) c = blend(c, [112, 108, 102], .45);
  if ((x * 7 + y * 3) % 19 === 0 && r() < .5) c = shade(c, 1.5); return c; }); };
// aluminium end cap: dull anodised metal, scratches, a dent with dirt in it
H.endCap = () => { const n = vnoise(8); return img((x, y) => { let c = noisy([150, 152, 150], 10, n[y * S + x]); if (x % 16 === 0) c = shade(c, .82); if ((y * 3 + x) % 37 === 0) c = shade(c, 1.2);
  if (Math.hypot(x - 30, y - 40) < 5) c = blend(c, [92, 86, 76], .5); if (y > 52) c = blend(c, [96, 90, 80], (y - 52) / 24); return c; }); };
// enamelled aluminium window frame: chalky off-white, black grime in the corners and along the bottom, rust blooms at the screws
H.winFrame = () => { const n = vnoise(8); return img((x, y) => { let c = noisy([194, 192, 182], 8, n[y * S + x]); if (n[y * S + x] > .7) c = blend(c, [128, 122, 108], .35);
  if (y > 54) c = blend(c, [70, 66, 58], (y - 54) / 14); if ((x === 8 || x === 55) && y % 32 === 16) return [80, 56, 40]; if ((x === 8 || x === 55) && Math.abs(y % 32 - 16) < 3 && r() < .6) c = blend(c, [140, 86, 52], .5); return c; }); };
// window sill: speckled grey stone laminate, a film of dust, a dried ring where a cup stood, peeling at the nose
H.winSill = () => { const n = vnoise(8); return img((x, y) => { let c = r() < .2 ? noisy([120, 118, 112], 18, r()) : noisy([176, 172, 164], 8, n[y * S + x]); c = blend(c, [150, 140, 120], .25 * n[y * S + x]);
  const d = Math.hypot(x - 22, y - 30); if (Math.abs(d - 5) < .8) c = shade(c, .8); if (y < 2 || y > 61) c = shade(c, .78); return c; }); };
// window glass (cutout): grime gathered at the foot, rain streaks run down, smears; cracked = a star crack from a stone; taped = an old masking tape X
H.winGlass = (kind = '') => { const n = vnoise(8); return img((x, y) => { const v = n[y * S + x];
  if (kind === 'smashed') { const ex = Math.min(x, 63 - x, y, 63 - y), jag = 3 + Math.sin(x * 1.7 + y * .4) * 3 + Math.sin(y * 1.3) * 2 + v * 8; if (ex < jag) return r() < .8 ? (r() < .3 ? [196, 208, 210] : [112, 128, 130]) : [0, 0, 0, 0]; return [0, 0, 0, 0]; }
  if (kind === 'taped') { const a = Math.abs(x - y), b = Math.abs(x + y - 63); if ((a < 3 || b < 3) && x > 6 && x < 57 && !(x > 26 && x < 30 && y < 36)) return noisy([172, 156, 112], 12, r()); }
  if (kind === 'cracked') { const dx = x - 40, dy = y - 22, d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx); if (d < 3) return [210, 220, 222];
    if (d < 30 && Math.abs(Math.sin(ang * 4 + d * .03)) < .05 + 1 / (d + 4)) return [196, 206, 208]; if (Math.abs(d - 9) < .5 && Math.sin(ang * 3) > 0) return [182, 194, 196]; }
  { const ex = Math.min(x, 63 - x, y, 63 - y); if (ex < 6 && r() < .24 - ex * .035) return noisy([130, 124, 108], 12, r()); const c2 = (x * 37 + 5) % 13; if ((c2 === 3 || c2 === 9) && y > (x * 13) % 22 && r() < .42 - y / 260) return noisy([150, 146, 128], 12, r()); } // grime in the corners, dried rain runs
  if (y > 59 && r() < .1 + (y - 59) * .1) return noisy([138, 128, 108], 14, r()); if (x % 17 === 4 && v > .6 && r() < .12 + (y / 64) * .15) return [150, 152, 140];
  if (v > .84 && r() < .2) return [168, 172, 166]; return [0, 0, 0, 0]; }); };
// glass balcony railing: steel posts at the ends, a steel handrail, a shoe channel and clear glass with edge glints
H.glassRail = () => img((x, y) => { if (y < 5) return noisy(y === 4 ? [104, 106, 106] : [150, 152, 150], 8, r()); if (x < 6 || x > 57) return noisy(x === 5 || x === 58 ? [104, 106, 106] : [146, 148, 146], 8, r()); if (y > 59) return noisy([86, 88, 90], 6, r());
  if (x < 8 || x > 55 || y < 7 || y > 57) return r() < .7 ? [176, 196, 200] : [0, 0, 0, 0]; const band = x - y * .7; if (band > 10 && band < 12.5) return r() < .4 ? [200, 214, 218] : [0, 0, 0, 0]; if (y > 50 && r() < .12) return [150, 142, 124]; return [0, 0, 0, 0]; });
// lift doors, two blocks tall: brushed steel leaves meeting in the middle, jamb, header with the dead floor indicator
H.elev = (part, open) => { return img((x, y) => { if (x < 4 || x > 59) return noisy([70, 72, 74], 8, r()); if (part === 'high' && y < 10) { if (y > 2 && y < 8 && x > 26 && x < 38) return x % 4 === 0 ? [40, 20, 18] : [24, 22, 22]; return noisy([92, 94, 96], 8, r()); }
  const gap = open ? 12 : 0, cx = 31.5; if (Math.abs(x - cx) < gap) return part === 'low' && y > 58 ? [30, 28, 26] : noisy([14, 14, 16], 4, r());
  if (Math.abs(x - cx) < gap + 1) return [40, 42, 44]; const c = noisy([168, 170, 172], 10, ((x * 13) % 7) / 7); return part === 'low' && y > 60 ? shade(c, .6) : c; }); };
// ---- plant room (batch C): pipes, fittings and ducts that join up on their own ----
// painted steel pipe: grey-green enamel, rust blooms where the paint has gone, a darker underside band of grime
H.pipePaint = (base, rustK = 1) => { const n = vnoise(8), m = vnoise(16); return img((x, y) => { const v = n[y * S + x], w = m[y * S + x]; let c = noisy(base, 10, w);
  if (v > .74 - .08 * rustK && w > .45) return noisy(v > .82 ? [96, 52, 30] : [132, 74, 40], 18, r()); if (y > 36 && y < 40) c = shade(c, .86); if (y > 24 && y < 27) c = shade(c, 1.08); if (r() < .015) c = shade(c, .7); return c; }); };
// lagged pipe: canvas-wrapped insulation, painted once, now yellowed and water-stained, a torn patch showing the mineral wool
H.pipeLag = () => { const n = vnoise(8), m = vnoise(32); return img((x, y) => { const v = n[y * S + x]; let c = noisy([206, 200, 184], 8, m[y * S + x]); if ((x + y) % 9 === 0) c = shade(c, .94);
  if (v > .7) c = blend(c, [150, 128, 90], (v - .7) * 2.5); if (x % 32 === 0 || x % 32 === 1) c = shade(c, .82); return c; }); }; // a lap seam every 50 cm
// copper medical gas line: tarnished brown copper going green at the joints
H.pipeCopper = () => { const n = vnoise(8); return img((x, y) => { const v = n[y * S + x]; let c = noisy([168, 104, 60], 14, v); if (v > .72) c = blend(c, [80, 140, 110], (v - .72) * 2.4); if (y > 30 && y < 33) c = shade(c, 1.15); return c; }); };
// cast fittings and flanges: dark iron, rust in the recesses, a few bright bolt heads
H.pipeFit = () => { const n = vnoise(8); return img((x, y) => { const v = n[y * S + x]; let c = noisy([70, 68, 64], 14, v); if (v > .6) c = blend(c, [110, 60, 34], (v - .6) * 1.8); if (x % 16 === 8 && y % 16 === 8) return [150, 146, 136]; return c; }); };
H.valveRed = () => { const n = vnoise(8); return img((x, y) => { const v = n[y * S + x]; return v > .72 ? noisy([92, 50, 30], 16, r()) : noisy([168, 40, 32], 14, v); }); };
// pressure gauge: white dial, black ticks round the rim, a needle stuck at zero, a brass bezel, cracked glass
H.gaugeFace = () => img((x, y) => { const dx = x - 31.5, dy = y - 31.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx); if (d > 30) return noisy([150, 120, 60], 12, r()); if (d > 27) return noisy([176, 146, 76], 10, r());
  if (d > 21 && d < 25 && Math.abs(Math.sin(a * 12)) < .12 && dy < 10) return [30, 30, 30]; const na = -2.3; if (Math.abs(dx * Math.sin(na) - dy * Math.cos(na)) < 1.2 && dx * Math.cos(na) + dy * Math.sin(na) > -3 && d < 22) return [190, 30, 26];
  if (d < 3) return [30, 30, 30]; if (Math.abs(dx - dy * .4 - 6) < .6 && d < 26) return [170, 176, 176]; return noisy([228, 226, 216], 6, r()); });
// galvanized hanger rod and strap: threaded rod stripes, zinc gone dull
H.hanger = () => img((x, y) => noisy((x + y) % 3 === 0 ? [104, 106, 108] : [146, 148, 150], 10, r()));
// foil-wrapped duct insulation: crinkled aluminium, taped seams, dust settled on top
H.ductFoil = () => { const n = vnoise(16), m = vnoise(8); return img((x, y) => { const v = n[y * S + x]; let c = noisy([196, 198, 196], 18, v); if (Math.abs(((x * .7 + y * 1.3) % 6) - 3) < .6) c = shade(c, .86);
  if (x % 32 < 3) c = noisy([214, 212, 200], 8, r()); if (m[y * S + x] > .7) c = blend(c, [140, 130, 110], .35); return c; }); };
H.foilTape = () => img((x, y) => noisy((x + y * 3) % 7 === 0 ? [176, 176, 170] : [214, 214, 206], 10, r()));
// duct joint flange (TDC): darker galvanized steel with corner clips
H.ductFlange = () => { const n = vnoise(8); return img((x, y) => { const v = n[y * S + x]; if ((x < 6 || x > 57) && (y < 6 || y > 57)) return [70, 72, 74]; return noisy([120, 124, 126], 12, v); }); };
// supply grille: slotted aluminium face, the slots black, dust caked round them
H.grille = () => img((x, y) => { if (x < 4 || x > 59 || y < 4 || y > 59) return noisy([176, 176, 170], 8, r()); if (y % 6 < 3) return r() < .15 ? [92, 86, 76] : [20, 20, 22]; return noisy([166, 166, 160], 10, r()); });
export async function buildTextures(load) {
  const layers = [], names = {}; const add = (name, data) => { names[name] = layers.length; layers.push(data); };
  const fromFile = async (name, file) => add(name, await load(file));
  const v = i => String(i).padStart(2, '0');
  // Lucas's v2 ground tiles
  for (let i = 1; i <= 8; i++) await fromFile('grass' + i, `tex/DF_TERR_001_V${v(i)}_v2.png`);
  for (let i = 1; i <= 6; i++) await fromFile('dead' + i, `tex/DF_TERR_003_V${v(i)}_v2.png`);
  for (let i = 1; i <= 8; i++) await fromFile('asphalt' + i, `tex/DF_ROAD_002_V${v(i)}_v2.png`);
  for (let i = 1; i <= 12; i++) await fromFile('crack' + i, `tex/DF_ROAD_003_V${v(i)}_v2.png`);
  seed = 11;
  add('dirt', T.dirt()); add('grassSide', T.grassSide(layers[names.grass1])); add('deadSide', T.grassSide(layers[names.dead1]));
  add('stone', T.stone()); add('bedrock', T.bedrock()); add('concrete', T.concrete()); add('sidewalk', T.sidewalk());
  add('brick', T.brick()); add('brickBrown', T.brick([104, 74, 56], [128, 120, 108])); add('planks', T.planks()); add('boards', T.boards());
  add('logSide', T.logSide()); add('logTop', T.logTop()); add('leaves', T.leaves()); add('glass', T.glass()); add('window', T.window(false)); add('windowLit', T.window(true));
  add('roof', T.roof()); add('siding', T.siding()); add('sidingBlue', T.siding([110, 128, 140])); add('trim', T.trim()); add('rust', T.rust()); add('crate', T.crate());
  add('gravel', T.gravel()); add('hazard', T.hazard()); add('tile', T.tile()); add('carpet', T.carpet()); add('asphaltSide', T.asphaltSide()); add('shelf', T.shelf()); add('counter', T.counter()); add('door', T.door()); add('wallpaper', T.wallpaper()); add('bars', T.bars()); add('plaster', T.plaster());
  add('plant0', T.plant(0)); add('plant1', T.plant(1)); add('plant2', T.plant(2));
  seed = 7311; add('ceilTile', T.ceilTile()); add('steel', T.steel());
  seed = 9001; add('vinylWhite', H.vinyl([196, 192, 178], [140, 136, 126], [226, 222, 208])); add('vinylFleck', H.vinyl([168, 184, 164], [112, 134, 116], [218, 220, 206])); add('terrazzo', H.terrazzo());
  add('sealed', H.sealed()); add('rubber', H.rubber()); add('smallTile', H.smallTile()); add('drainTile', H.smallTile(undefined, undefined, true));
  add('dryGreen', H.drywall([164, 186, 166])); add('dryCream', H.drywall([204, 194, 166])); add('dryWhite', H.drywall([206, 204, 196])); add('wallTile', H.wallTile()); add('wainscot', H.wainscot([164, 186, 166]));
  add('extPanel', H.extPanel()); add('glassBlock', H.glassBlock()); add('column', H.column()); add('primer', H.primer()); add('duct', H.duct()); add('tbar', H.tbar());
  add('pipeSteel', H.pipePaint([124, 136, 126])); add('pipeRed', H.pipePaint([164, 44, 36], 1.4)); add('pipeLag', H.pipeLag()); add('pipeCopper', H.pipeCopper()); add('pipeFit', H.pipeFit()); add('valveRed', H.valveRed()); add('gaugeFace', H.gaugeFace());
  add('hanger', H.hanger()); add('ductFoil', H.ductFoil()); add('foilTape', H.foilTape()); add('ductFlange', H.ductFlange()); add('grille', H.grille());
  add('ceilBroken', H.ceilBroken(layers[names.ceilTile])); add('roofGravel', H.roofGravel()); add('metalWindow', H.metalWindow()); add('wiredGlass', H.wiredGlass()); add('wiredBroken', H.wiredGlass(true));
  add('curtain', H.curtain()); add('curtainBroken', H.curtain(true)); add('spandrel', H.spandrel()); add('glassRail', H.glassRail()); add('ladder', H.ladder()); add('oldRail', H.oldRail()); add('grate', H.grate()); add('trenchX', H.trench(false, layers[names.smallTile])); add('trenchZ', H.trench(true, layers[names.smallTile])); add('boarded', H.boarded()); add('hazardYB', H.hazardYB()); add('obsWindow', H.obsWindow()); add('obsBroken', H.obsWindow(true)); add('elevLow', H.elev('low', false)); add('elevHigh', H.elev('high', false)); add('elevOpenLow', H.elev('low', true)); add('elevOpenHigh', H.elev('high', true)); add('partRail', H.partRail()); add('coveBase', H.coveBase()); add('endCap', H.endCap()); add('winFrame', H.winFrame()); add('winSill', H.winSill()); add('winGlass', H.winGlass()); add('winCracked', H.winGlass('cracked')); add('winTaped', H.winGlass('taped')); add('winSmashed', H.winGlass('smashed'));
  natureLayers(add, top => T.grassSide(top), n => layers[names[n]]);
  farmLayers(add); // Phase B8 farm buildings
  hospLayers(add); // Riverside General Hospital facades
  finishLayers(add); // interior wall finishes (world.js FINISHES)
  const data = new Uint8Array(S * S * 4 * layers.length); layers.forEach((l, i) => data.set(l, i * S * S * 4));
  const tex = new THREE.DataArrayTexture(data, S, S, layers.length);
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return { tex, names, layers };
}
export async function arrayFromFiles(load, files) {
  const ls = []; for (const f of files) ls.push(await load(f));
  const data = new Uint8Array(S * S * 4 * ls.length); ls.forEach((l, i) => data.set(l, i * S * S * 4));
  const t = new THREE.DataArrayTexture(data, S, S, ls.length); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
