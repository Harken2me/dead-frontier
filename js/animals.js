// Animals: one articulated voxel quadruped rig (the German Shepherd is the master canine) adapted per species/breed
// by proportions + coat functions. Parts are separate meshes on pivots: torso, neck, head, jaw, two ears,
// four legs (upper + lower with paw), three tail segments. Model faces +z. Condition/infection variants and
// equipment (collar, harness, saddlebags) are applied as colour/geometry overlays on the same model.
import * as THREE from 'three';
import { voxGeo, MATS } from './props.js';

const h3 = (x, y, z, s = 0) => { let h = (x * 374761393 + y * 1103515245 + z * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
function vn(x, y, z, s) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = sm(x - xi), fy = sm(y - yi), fz = sm(z - zi); let r = 0;
  for (let k = 0; k < 8; k++) { const dx = k & 1, dy = k >> 1 & 1, dz = k >> 2 & 1; r += h3(xi + dx, yi + dy, zi + dz, s) * (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz); } return r; }
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// ---- species / breeds (sizes in voxels of S metres) ----
// leg: [upper, lower]; t: torso {len, w, top, chest, rump}; nk: neck {len, w, h, ang}; hd: head {w, h, l, mz: [w, h, l]}
// ear: point | flop | cat | half; tl: tail {t: bushy|curl|otter|stub|cat|thin, n: segment length, r}
export const SPECIES = {
  gshep: { name: 'German Shepherd', id: 'DF_ANI_001', kind: 'dog', S: 1 / 50, sc: 1.08, leg: [10, 11], t: { len: 30, w: 11, top: 7, chest: 7, rump: 4 }, nk: { len: 9, w: 8, h: 10, ang: .7 }, hd: { w: 10, h: 9, l: 9, mz: [5, 4, 7] }, ear: 'point', tl: { t: 'bushy', n: 6, r: 2.2 }, coat: 'gshep', eye: [120, 76, 30], hp: 90, spd: 7.2 },
  lab: { name: 'Labrador Retriever', id: 'DF_ANI_003', kind: 'dog', S: 1 / 50, sc: 1.04, leg: [10, 10], t: { len: 29, w: 13, top: 7, chest: 7, rump: 5 }, nk: { len: 7, w: 8, h: 8, ang: .7 }, hd: { w: 10, h: 8, l: 8, mz: [6, 5, 7] }, ear: 'flop', tl: { t: 'otter', n: 6, r: 1.8 }, coat: 'lab', eye: [90, 56, 26], hp: 85, spd: 6.6 },
  husky: { name: 'Siberian Husky', id: 'DF_ANI_005', kind: 'dog', S: 1 / 50, sc: 1, leg: [10, 10], t: { len: 28, w: 11, top: 7, chest: 6, rump: 4 }, nk: { len: 8, w: 7, h: 8, ang: .75 }, hd: { w: 9, h: 8, l: 7, mz: [5, 4, 7] }, ear: 'point', tl: { t: 'curl', n: 5, r: 2.4 }, coat: 'husky', eye: [90, 160, 220], hp: 80, spd: 7.4 },
  rott: { name: 'Rottweiler', id: 'DF_ANI_007', kind: 'dog', S: 1 / 50, sc: 1.06, leg: [10, 10], t: { len: 29, w: 14, top: 8, chest: 8, rump: 5 }, nk: { len: 7, w: 9, h: 9, ang: .6 }, hd: { w: 11, h: 9, l: 8, mz: [7, 5, 6] }, ear: 'half', tl: { t: 'stub', n: 3, r: 1.8 }, coat: 'rott', eye: [70, 44, 24], hp: 110, spd: 6.4 },
  stray: { name: 'Mixed-breed stray', id: 'DF_ANI_018', kind: 'dog', S: 1 / 50, sc: .96, leg: [10, 10], t: { len: 27, w: 9, top: 6, chest: 6, rump: 4 }, nk: { len: 8, w: 6, h: 7, ang: .75 }, hd: { w: 8, h: 7, l: 7, mz: [5, 4, 7] }, ear: 'half', tl: { t: 'thin', n: 6, r: 1.4 }, coat: 'stray', eye: [110, 70, 30], hp: 70, spd: 6.8 },
  catO: { name: 'Orange tabby cat', id: 'DF_ANI_021', kind: 'cat', S: 1 / 80, sc: 1, leg: [9, 9], t: { len: 26, w: 10, top: 6, chest: 5, rump: 5 }, nk: { len: 4, w: 7, h: 7, ang: .7 }, hd: { w: 10, h: 9, l: 8, mz: [5, 3, 3] }, ear: 'cat', tl: { t: 'cat', n: 9, r: 1.6 }, coat: 'tabbyO', eye: [190, 190, 60], hp: 25, spd: 6 },
  catB: { name: 'Black cat', id: 'DF_ANI_023', kind: 'cat', S: 1 / 80, sc: .95, leg: [9, 9], t: { len: 25, w: 9, top: 6, chest: 5, rump: 5 }, nk: { len: 4, w: 7, h: 7, ang: .7 }, hd: { w: 9, h: 9, l: 8, mz: [5, 3, 3] }, ear: 'cat', tl: { t: 'cat', n: 9, r: 1.5 }, coat: 'black', eye: [170, 200, 60], hp: 22, spd: 6.2 },
  catG: { name: 'Grey tabby cat', id: 'DF_ANI_022', kind: 'cat', S: 1 / 80, sc: 1, leg: [9, 9], t: { len: 26, w: 10, top: 6, chest: 5, rump: 5 }, nk: { len: 4, w: 7, h: 7, ang: .7 }, hd: { w: 10, h: 9, l: 8, mz: [5, 3, 3] }, ear: 'cat', tl: { t: 'cat', n: 9, r: 1.6 }, coat: 'tabbyG', eye: [120, 180, 90], hp: 25, spd: 6 },
  // batch 02: woodland wildlife (kind deer = hooves; small = rabbit/squirrel/raccoon/opossum; fox = wild canine)
  buck: { hitS: 1.25, hitH: 1.8, name: 'White-tailed buck', id: 'DF_WLD_001', kind: 'deer', wild: 1, S: 1 / 40, sc: 1, leg: [15, 18], t: { len: 34, w: 12, top: 7, chest: 8, rump: 5 }, nk: { len: 16, w: 7, h: 8, ang: 1.0 }, hd: { w: 7, h: 7, l: 8, mz: [5, 5, 8] }, ear: 'deer', tl: { t: 'flag', n: 5, r: 2.2 }, coat: 'deer', eye: [36, 28, 22], hp: 90, spd: 9.5, antler: 1, meat: [['venison', 4], ['hide', 1], ['antler', 1]] },
  doe: { hitS: 1.2, hitH: 1.7, name: 'White-tailed doe', id: 'DF_WLD_002', kind: 'deer', wild: 1, S: 1 / 40, sc: .9, leg: [15, 18], t: { len: 32, w: 11, top: 7, chest: 7, rump: 5 }, nk: { len: 15, w: 6, h: 7, ang: 1.0 }, hd: { w: 7, h: 7, l: 7, mz: [5, 5, 7] }, ear: 'deer', tl: { t: 'flag', n: 5, r: 2.2 }, coat: 'deer', eye: [36, 28, 22], hp: 70, spd: 9.5, meat: [['venison', 3], ['hide', 1]] },
  fawn: { hitS: 1.2, hitH: 1.7, name: 'White-tailed fawn', id: 'DF_WLD_003', kind: 'deer', wild: 1, S: 1 / 40, sc: .62, leg: [16, 19], t: { len: 30, w: 11, top: 7, chest: 7, rump: 5 }, nk: { len: 11, w: 7, h: 7, ang: .95 }, hd: { w: 8, h: 8, l: 7, mz: [5, 5, 6] }, ear: 'deer', tl: { t: 'flag', n: 4, r: 2 }, coat: 'fawn', eye: [36, 28, 22], hp: 30, spd: 8.5, meat: [['venison', 1]] },
  rabbit: { hitS: 0.5, hitH: 0.45, name: 'Eastern cottontail', id: 'DF_WLD_031', kind: 'small', wild: 1, hop: 1, S: 1 / 90, sc: 1, leg: [6, 7], t: { len: 22, w: 13, top: 7, chest: 6, rump: 7 }, nk: { len: 2, w: 8, h: 8, ang: .5 }, hd: { w: 9, h: 9, l: 9, mz: [6, 5, 3] }, ear: 'long', tl: { t: 'puff', n: 3, r: 2.6 }, coat: 'rabbit', eye: [24, 18, 16], nose: [150, 104, 100], hp: 8, spd: 7.5, meat: [['gamemeat', 1], ['pelt', 1]] },
  squirrel: { hitS: 0.38, hitH: 0.4, name: 'Grey squirrel', id: 'DF_WLD_033', kind: 'small', wild: 1, hop: 1, climb: 1, S: 1 / 110, sc: 1, leg: [6, 6], t: { len: 20, w: 9, top: 5, chest: 5, rump: 5 }, nk: { len: 2, w: 7, h: 7, ang: .7 }, hd: { w: 8, h: 8, l: 8, mz: [5, 4, 3] }, ear: 'round', tl: { t: 'squirrel', n: 9, r: 4.6 }, coat: 'squirrel', eye: [20, 16, 14], nose: [60, 52, 50], hp: 5, spd: 6.5, meat: [['gamemeat', 1]] },
  raccoon: { hitS: 0.62, hitH: 0.55, name: 'Raccoon', id: 'DF_WLD_037', kind: 'small', wild: 1, S: 1 / 80, sc: 1, leg: [7, 7], t: { len: 26, w: 15, top: 8, chest: 7, rump: 7 }, nk: { len: 3, w: 10, h: 9, ang: .55 }, hd: { w: 12, h: 9, l: 9, mz: [5, 4, 5] }, ear: 'round', tl: { t: 'ring', n: 7, r: 2.8 }, coat: 'raccoon', eye: [20, 16, 14], nose: [30, 26, 26], hp: 25, spd: 5, meat: [['gamemeat', 2], ['pelt', 1]] },
  opossum: { hitS: 0.6, hitH: 0.5, name: 'Opossum', id: 'DF_WLD_038', kind: 'small', wild: 1, S: 1 / 80, sc: 1, leg: [6, 7], t: { len: 26, w: 12, top: 7, chest: 6, rump: 6 }, nk: { len: 3, w: 8, h: 8, ang: .45 }, hd: { w: 9, h: 8, l: 9, mz: [5, 4, 8] }, ear: 'round', tl: { t: 'rat', n: 8, r: 1.3 }, coat: 'opossum', eye: [14, 12, 12], nose: [214, 150, 150], hp: 20, spd: 3.5, meat: [['gamemeat', 2]] },
  fox: { hitS: 0.72, hitH: 0.8, name: 'Red fox', id: 'DF_WLD_021', kind: 'fox', wild: 1, S: 1 / 60, sc: 1, leg: [11, 12], t: { len: 30, w: 10, top: 6, chest: 6, rump: 4 }, nk: { len: 7, w: 7, h: 8, ang: .75 }, hd: { w: 9, h: 8, l: 8, mz: [4, 4, 8] }, ear: 'point', tl: { t: 'bushy', n: 8, r: 2.6 }, coat: 'fox', eye: [170, 116, 40], hp: 30, spd: 8.5, meat: [['gamemeat', 2], ['pelt', 1]] },
};
export const WILD_KEYS = ['buck', 'doe', 'fawn', 'rabbit', 'squirrel', 'raccoon', 'opossum', 'fox'];
export const DOG_KEYS = ['gshep', 'lab', 'husky', 'rott', 'stray'], CAT_KEYS = ['catO', 'catB', 'catG'];

// ---- coats: colour from part + local voxel position (u = 0 low .. 1 high on the torso side) ----
const D_TIP = 4, BLK = [34, 30, 28], TAN = [178, 118, 58], CREAM = [214, 194, 160], WHITE = [222, 218, 210], NOSE = [26, 24, 24], PINK = [196, 120, 120];
function coat(c, part, x, y, z, P, s) { const n = vn(x * .35, y * .35, z * .35, s), j = .9 + h3(x, y, z, s) * .16;
  const top = P.u > .62 + (n - .5) * .25; let col;
  switch (c) {
    case 'gshep': if (part === 'torso') col = top ? BLK : P.u < .2 ? mix(TAN, CREAM, .4) : TAN; else if (part === 'muzzle') col = mix([40, 33, 28], TAN, P.u < .4 ? .25 : .05); else if (part === 'head') col = y > 7 && Math.abs(x) < 2 + n * 2 ? mix(BLK, TAN, .3 + n * .2) : z > 1 && y < 5.6 + n && (P.sx ?? 1) < .85 ? mix(BLK, TAN, .2 + n * .2) : mix(TAN, [204, 150, 86], n * .6); else if (part === 'ear') col = mix(BLK, TAN, .2); else if (part === 'tail') col = P.u > .4 ? BLK : TAN; else if (part === 'neck') col = P.u > .7 ? BLK : TAN; else col = mul(TAN, .95); break;
    case 'lab': col = part === 'muzzle' && P.tip ? NOSE : mix([214, 172, 108], [232, 206, 150], P.u < .25 ? .5 : 0); break;
    case 'husky': { const G = [104, 106, 114]; if (part === 'torso' || part === 'neck') col = top || P.u > .55 ? G : WHITE; else if (part === 'head') col = y > 3 && Math.abs(x) > 1 && !(Math.abs(x) < 3 && y < 6) ? G : WHITE; else if (part === 'ear') col = G; else if (part === 'tail') col = P.u > .5 ? G : WHITE; else if (part === 'muzzle') col = P.tip ? NOSE : WHITE; else col = WHITE; break; }
    case 'rott': if (part === 'leg' && P.u < .45) col = TAN; else if (part === 'muzzle') col = P.tip ? NOSE : TAN; else if (part === 'head' && y > 3 && y < 5 && Math.abs(x) > 1 && Math.abs(x) < 4 && z > 2) col = TAN; else if (part === 'torso' && P.front && P.u < .45) col = TAN; else col = BLK; break;
    case 'stray': { const B = [128, 92, 58]; col = vn(x * .2, y * .2, z * .2, s + 4) > .62 ? CREAM : P.u < .2 ? mix(B, CREAM, .5) : B; if (part === 'muzzle' && P.tip) col = NOSE; break; }
    case 'tabbyO': case 'tabbyG': { const B = c === 'tabbyO' ? [214, 130, 58] : [138, 138, 134], D = c === 'tabbyO' ? [150, 76, 30] : [60, 60, 60];
      const st = part === 'tail' ? (z % 4 < 2) : part === 'leg' ? (y % 4 < 1) : ((z + Math.floor(n * 3)) % 5 < 2); col = P.u < .25 && part !== 'tail' ? CREAM : st && P.u > .3 ? D : B; if (part === 'muzzle') col = P.tip ? PINK : CREAM; break; }
    case 'black': col = part === 'muzzle' && P.tip ? [40, 36, 36] : [30, 28, 30]; break;
    case 'deer': case 'fawn': { const BR = mix([142, 104, 68], [124, 92, 62], n), W2 = [228, 222, 208];
      if (part === 'torso') col = P.u < .2 ? W2 : P.u < .3 ? mix(BR, W2, .4) : (c === 'fawn' && P.u > .55 && h3(Math.floor(x / 2), Math.floor(z / 3), 3, s) < .22 && Math.abs(x) > 1) ? W2 : BR;
      else if (part === 'neck') col = P.u < .3 && z > 6 ? W2 : BR; else if (part === 'muzzle') col = P.u < .45 ? (P.t > .5 ? W2 : mix(BR, W2, .3)) : P.t > .8 ? [60, 50, 44] : mul(BR, .9);
      else if (part === 'head') col = mix(BR, [150, 116, 82], .3); else if (part === 'tail') col = P.u < .55 ? W2 : BR; else if (part === 'ear') col = mix(BR, [96, 80, 66], .3); else col = P.u < .25 ? mix(BR, [110, 90, 70], .4) : BR; break; }
    case 'rabbit': { const A = mix([140, 116, 88], [112, 92, 72], n); col = part === 'tail' ? WHITE : (part === 'torso' && P.u < .25) || (part === 'muzzle' && P.u < .5) ? [214, 204, 186] : part === 'ear' ? mul(A, y > 7 ? .6 : 1) : A; if (part === 'neck') col = [150, 110, 76]; break; }
    case 'squirrel': { const G = mix([132, 128, 122], [128, 110, 90], n * .8); col = (part === 'torso' && P.u < .3) || (part === 'muzzle' && P.u < .5) ? [226, 222, 212] : part === 'tail' ? (h3(x, y, z, s) < .12 || Math.abs(x) >= 4 ? [206, 200, 190] : mix(G, [110, 100, 88], .3)) : part === 'leg' ? mix(G, [150, 120, 90], .3) : G; break; }
    case 'raccoon': { const G = mix([124, 120, 112], [104, 100, 94], n); if (part === 'tail') col = ((P.i * 7 - z) % 4 < 2) ? [36, 32, 30] : [150, 142, 128]; else if (part === 'head') col = y > 3.5 && y < 6 && Math.abs(x) > .5 ? [30, 28, 28] : y >= 6 ? mix(G, WHITE, .2) : [214, 210, 200]; else if (part === 'muzzle') col = [222, 218, 208]; else if (part === 'ear') col = [222, 218, 208]; else if (part === 'leg') col = P.u < .4 ? [50, 46, 44] : G; else col = P.u < .25 ? mix(G, [170, 164, 150], .4) : G; break; }
    case 'opossum': { const G = mix([186, 182, 174], [120, 116, 110], n * .8); col = part === 'tail' ? (P.i === 0 && z > -3 ? [50, 46, 44] : [214, 176, 166]) : part === 'head' || part === 'muzzle' ? [232, 228, 220] : part === 'ear' ? [40, 36, 36] : part === 'leg' ? (P.u < .5 ? [40, 36, 36] : G) : G; break; }
    case 'fox': { const R = mix([200, 98, 40], [176, 82, 34], n), W2 = [232, 226, 214]; if (part === 'torso') col = P.u < .22 ? W2 : R; else if (part === 'neck') col = P.u < .45 ? W2 : R; else if (part === 'muzzle') col = P.u < .5 ? W2 : R; else if (part === 'head') col = R; else if (part === 'ear') col = y > 4 ? [36, 30, 28] : R; else if (part === 'leg') col = P.u < .22 ? [44, 36, 32] : R; else if (part === 'tail') col = P.i === 2 && z < -D_TIP ? W2 : mix(R, [120, 70, 40], P.u > .7 ? .3 : 0); else col = R; break; }
    default: col = TAN; }
  return mul(col, j); }

// condition / infection overlays (Lucas's sections 27/28): dirty, injured, thin, infected, decay, fungal, skeletal, burned
function overlay(col, part, x, y, z, P, V, s) { const n = vn(x * .3, y * .3, z * .3, s + 17);
  if (V.dirty) col = mix(col, [86, 70, 50], P.u < .35 ? .45 : n * .3);
  if (V.injured && part === 'torso' && P.side && n > .72) col = [120, 20, 16];
  if (V.inf) { col = mix(col, [96, 92, 78], .3); const th = V.inf === 1 ? .7 : .55;
    if (n > th) col = n > th + .12 ? [98, 18, 16] : [150, 64, 58]; if (part === 'muzzle' && P.u < .5) col = h3(x, y, z, s) < .6 ? [110, 14, 12] : col; }
  if (V.burned) { col = n > .6 ? [24, 20, 18] : mix(col, [52, 34, 24], .75); if (n > .45 && n < .47) return [255, 110, 30, 2]; }
  if (V.frozen && P.u > .5) col = mix(col, [190, 214, 230], .6);
  if (V.skinned && (part === 'torso' || part === 'neck' || (part === 'leg' && P.u > .45))) col = n > .62 ? [222, 204, 180] : n > .45 ? [170, 52, 46] : [132, 30, 28]; // skinned carcass: raw meat with fat
  return col; }

// ---- builder ----
function Bld() { const v = new Map(); const K = (x, y, z) => x + ',' + y + ',' + z;
  return { v, set(x, y, z, c) { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (c == null) v.delete(K(x, y, z)); else v.set(K(x, y, z), c); }, has: (x, y, z) => v.has(K(Math.round(x), Math.round(y), Math.round(z))) }; }
function partMesh(b, S, fn) { if (!b.v.size) return new THREE.Group(); let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const k of b.v.keys()) { const p = k.split(',').map(Number); for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); } }
  const nx = mx[0] - mn[0] + 1, ny = mx[1] - mn[1] + 1, nz = mx[2] - mn[2] + 1;
  const g = voxGeo(nx, ny, nz, S, (x, y, z) => b.v.get((x + mn[0]) + ',' + (y + mn[1]) + ',' + (z + mn[2])) || null, -mn[0] * S - S / 2, -mn[1] * S - S / 2, -mn[2] * S - S / 2);
  const m = new THREE.Mesh(g, MATS); m.castShadow = true; m.receiveShadow = true; return m; }
const ell = (a, b) => a * a + b * b <= 1.02;

// variant: { inf: 0|1|2 (infected / advanced decay), fungal, skel, burned, crawl, dirty, injured, thin, collar: 'leather'|'red'|0, harness: 'tac'|'police'|0, bags }
export function buildAnimal(key, V = {}, seed = 1) { const D = SPECIES[key], S = D.S, s = seed * 7 + 3, cat = D.kind === 'cat' || D.kind === 'small', realCat = D.kind === 'cat', deer = D.kind === 'deer';
  const thin = V.thin || V.skel ? .82 : 1, L = D.t.len, W = D.t.w * thin;
  const col = (part, x, y, z, P) => { let c = coat(D.coat, part, x, y, z, P, s); c = overlay(c, part, x, y, z, P, V, s); return c; };
  const parts = {};
  // torso: hip joint at origin, z from -rump .. L-? ; shoulder joint at z = L - 8
  const T = Bld(), zS = L - (cat ? 6 : 8), zF = L - 2;
  const top = z => D.t.top - (z < zS * .45 ? (zS * .45 - z) * .05 : 0) + (z > zS - 3 ? 1 : 0);
  const bot = z => { const f = (z + D.t.rump) / (zF + D.t.rump); return -(f > .62 ? D.t.chest + (cat ? 0 : 1) : f > .35 ? D.t.chest * (.55 + (f - .35)) : 3.5 + f * 2) * (V.thin ? .85 : 1); };
  const wid = z => { const f = (z + D.t.rump) / (zF + D.t.rump); return (W / 2) * (f > .65 ? 1 : f > .35 ? .86 : .94); };
  for (let z = -D.t.rump; z <= zF; z++) { const yt = top(z), yb = bot(z), cy = (yt + yb) / 2, hy = (yt - yb) / 2, hw = wid(z) * (z > zF - 3 ? .85 : 1) * (z < -D.t.rump + 2 ? .8 : 1);
    for (let y = Math.floor(yb); y <= Math.ceil(yt); y++) for (let x = -Math.ceil(hw); x <= Math.ceil(hw); x++) { if (!ell(x / (hw + .4), (y - cy) / (hy + .4))) continue;
      const u = (y - yb) / Math.max(1, yt - yb), side = Math.abs(x) > hw - 1.5; let c = col('torso', x, y, z, { u, side, front: z > zF - 4 });
      if (V.skel || V.inf === 2) { const rib = z > zS - 12 && z < zS + 1 && side && u > .2 && u < .85; if (rib) { if (z % 3 === 0) c = [214, 204, 180]; else if (V.skel) { if (Math.abs(x) >= Math.ceil(hw) - 0) continue; c = [70, 14, 12]; } } }
      T.set(x, y, z, c); } }
  if (['gshep', 'husky', 'stray', 'lab'].includes(D.coat) && !V.skel) for (let z = zF - 8; z <= zF - 1; z++) for (let x = -3; x <= 3; x++) { let y = Math.floor(bot(z)) - 1; while (y < 0 && !T.has(x, y, z)) y++; if (y < 0 && h3(x, z, 5, s) < .5) T.set(x, y - 1, z, mix(col('torso', x, y, z, { u: .05, side: false, front: true }), CREAM, D.coat === 'gshep' ? .25 : .1)); }
  // equipment on the torso
  if (V.harness) { const Hc = V.harness === 'police' ? [30, 32, 36] : [82, 88, 60];
    for (let z = zS - 9; z <= zS + 2; z++) { const yt = top(z), yb = bot(z), hw = wid(z); for (let y = Math.floor(yb) - 1; y <= Math.ceil(yt) + 1; y++) for (let x = -Math.ceil(hw) - 1; x <= Math.ceil(hw) + 1; x++) { if (!T.has(x, y, z) && (T.has(x + Math.sign(x), y, z) || T.has(x - Math.sign(x), y, z) || T.has(x, y - 1, z) || T.has(x, y + 1, z)) && (z === zS + 2 || z === zS - 9 || y > yt - 1 || Math.abs(x) > hw - 1)) T.set(x, y, z, (z + y) % 5 === 0 ? mul(Hc, .7) : Hc); } }
    for (let z = zS - 6; z <= zS - 1; z++) T.set(0, top(z) + 2, z, [40, 40, 40]); T.set(0, top(zS - 6) + 1, zS - 6, [40, 40, 40]); T.set(0, top(zS - 1) + 1, zS - 1, [40, 40, 40]);
    if (V.harness === 'police') for (const sx of [-1, 1]) for (let z = zS - 7; z <= zS - 3; z++) for (let y = -1; y <= 1; y++) T.set(sx * (Math.ceil(wid(z)) + 1), y + 1, z, y === 0 ? [220, 210, 80] : [30, 32, 36]); }
  if (V.bags) for (const sx of [-1, 1]) for (let z = 2; z <= 11; z++) for (let y = -3; y <= 3; y++) { const x = sx * (Math.ceil(wid(z)) + 1 + (y < 2 ? 1 : 0)); T.set(x, y, z, y === 3 ? [70, 52, 34] : z === 2 || z === 11 ? [90, 68, 44] : [124, 98, 64]); if (y < 2) T.set(x - sx, y, z, [110, 86, 56]); }
  parts.torso = partMesh(T, S);
  // neck (along +z, raised by its pivot)
  const N = Bld(); for (let z = -4; z <= D.nk.len; z++) { const hw = D.nk.w / 2 * thin, hh = D.nk.h / 2; for (let y = -Math.ceil(hh); y <= hh; y++) for (let x = -Math.ceil(hw); x <= hw; x++) if (ell(x / (hw + .3), y / (hh + .3))) N.set(x, y, z, col('neck', x, y, z, { u: (y + hh) / (2 * hh) })); }
  if (V.collar || V.harness === 'police') { const Cc = V.collar === 'red' ? [170, 40, 34] : V.harness === 'police' ? [30, 30, 32] : [104, 62, 32]; const z = 2; const hw = D.nk.w / 2 * thin + 1, hh = D.nk.h / 2 + 1;
    for (let y = -Math.ceil(hh); y <= hh; y++) for (let x = -Math.ceil(hw); x <= hw; x++) { if (ell(x / (hw + .3), y / (hh + .3)) && !ell(x / (hw - .6), y / (hh - .6))) { N.set(x, y, z, Cc); N.set(x, y, z + 1, Cc); } }
    N.set(0, -Math.ceil(hh) - 1, z, [214, 180, 70]); N.set(0, -Math.ceil(hh) - 2, z, [214, 180, 70]); }
  parts.neck = partMesh(N, S);
  // head v2: skull centred at origin, muzzle forward (+z). Closed mouth by default, small nose on the tip, eyes with iris + highlight
  const Hd = Bld(), hw = D.hd.w / 2, hh = D.hd.h / 2, hl = D.hd.l / 2, [mw, mh, ml] = D.hd.mz, hcol = (x, y, z, P) => col('head', x, y + hh, z, P);
  for (let z = -Math.ceil(hl); z <= hl; z++) for (let y = -Math.ceil(hh); y <= hh; y++) { const cw = hw + (!cat && y < 0 && z > -hl * .3 ? .6 : 0) + (cat && y < 0 ? .4 : 0);
    for (let x = -Math.ceil(cw); x <= cw; x++) { if (!ell(x / (cw + .3), Math.hypot(y / (hh + .3), z / (hl + .5)))) continue; if (y >= hh - .5 && Math.abs(x) >= cw - 1.5) continue; Hd.set(x, y, z, hcol(x, y, z, { u: (y + hh) / (2 * hh), sx: Math.abs(x) / cw })); } }
  const umh = cat ? mh : mh - 1, mz0 = Math.floor(hl) - (cat ? 1 : 2), yb0 = Math.round(-hh + (cat ? 1 : 1.5)), zf = mz0 + ml;
  const mTop = t => yb0 + umh - 1 - (cat ? 0 : Math.round(t * 1.1));
  for (let z = mz0; z <= zf; z++) { const t = (z - mz0) / ml, w2 = mw / 2 * (1 - t * .2), yt = mTop(t);
    for (let y = yb0; y <= yt; y++) for (let x = -Math.round(w2); x <= Math.round(w2); x++) { const edge = Math.abs(x) >= Math.round(w2);
      if (edge && y === yt && t > .3) continue; if (edge && z === zf) continue;
      let c = col('muzzle', x, y, z, { u: (y - yb0) / Math.max(1, yt - yb0), t });
      if (!cat && y === yb0 && edge) c = mul(c, .45); // lip line
      Hd.set(x, y, z, c); } }
  const yt1 = mTop(1), NS = D.nose || (cat ? PINK : NOSE), nw = cat ? 1 : mw >= 7 ? 2 : 1;
  for (let x = -nw; x <= nw; x++) { Hd.set(x, yt1, zf, NS); if (!cat) Hd.set(x, yt1 - 1, zf + 1, NS); if (!cat) Hd.set(x, yt1, zf + 1, Math.abs(x) < nw ? [62, 58, 56] : NS); }
  if (!cat) { Hd.set(-nw, yt1 - 1, zf + 1, [8, 7, 7]); Hd.set(nw, yt1 - 1, zf + 1, [8, 7, 7]); Hd.set(0, yt1 - 2, zf, mul(col('muzzle', 0, 0, zf, { u: .3 }), .4)); }
  else { Hd.set(0, yt1 - 1, zf, mul(col('muzzle', 0, 0, zf, { u: .3 }), .55)); }
  if (V.inf) for (const sx of [-1, 1]) Hd.set(sx * (Math.round(mw / 2) - 1), yb0 - 1, zf - 2, [214, 204, 170]); // infected: fangs show below the lip
  // eyes: 2x2 on the face surface above the muzzle; iris, pupil, highlight, darker lid above
  const glow = V.inf || V.skel ? [230, 220, 150, 2] : V.burned ? [255, 120, 40, 2] : null, iris = D.eye, ex = Math.max(2, Math.round(hw * .45)), ey = Math.max(Math.round(hh * .15), mTop(0) + 1);
  const surf = (x, y) => { for (let z = zf + 1; z >= -hl - 1; z--) if (Hd.has(x, y, z)) return z; return null; };
  for (const sx of [-1, 1]) for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) { const x = sx * (ex + dx - (sx < 0 ? 1 : 0)), y = ey + dy, z = surf(x, y); if (z == null) continue;
    const inner = sx > 0 ? dx === 0 : dx === 1, left = x < 0 ? dx === 0 : dx === 0; let c;
    if (glow) c = dy === 1 && inner ? mul(glow, 1) : glow;
    else if (realCat) c = inner ? (dy ? mix(iris, [255, 255, 240], .5) : [16, 14, 14]) : dy ? iris : mul(iris, .7);
    else c = dy === 1 && inner ? mix(iris, [255, 250, 240], .55) : dy === 0 && inner ? [14, 12, 12] : dy === 1 ? mul(iris, .75) : mul(iris, .5);
    Hd.set(x, y, z, c);
    if (dy === 1) { const zl = surf(x, y + 1); if (zl != null && !glow) Hd.set(x, y + 1, zl, mul(hcol(x, y + 1, zl, { u: .8 }), .55)); } }
  if (deer) for (const sx of [-1, 1]) for (let dy = -1; dy <= 2; dy++) for (const dx of [-1, 2]) { const x = sx * (ex + dx - (sx < 0 ? 1 : 0)), y = ey + dy, z = surf(x, y); if (z != null && !(dx === -1 && dy > 0)) Hd.set(x, y, z, [214, 204, 186]); } // pale eye ring
  if (D.antler && !V.noAntler) { const A = [190, 168, 128], AT = [228, 216, 190]; for (const sx of [-1, 1]) { const pt = u => [sx * (1.5 + 4.5 * Math.sin(u * 1.4)), hh + 1 + 7 * u, -1 - 3 * u + 9 * u * u]; Hd.set(sx * 2, Math.ceil(hh), -1, [120, 100, 76]); Hd.set(sx * 2, Math.ceil(hh) + 1, -1, [120, 100, 76]);
    for (let u = 0; u <= 1.001; u += .04) { const [x, y, z] = pt(u); Hd.set(x, y, z, u > .9 ? AT : A); }
    for (const u0 of [.38, .62, .84]) { const [x, y, z] = pt(u0); for (let k = 1; k <= (u0 > .8 ? 3 : 5); k++) Hd.set(x, y + k, z + k * .25, k > 3 ? AT : A); } } }
  if (!cat && (D.coat === 'gshep' || D.coat === 'rott')) for (const sx of [-1, 1]) { const x = sx * (ex), z = surf(x, ey + 3); if (z != null) Hd.set(x, ey + 3, z, D.coat === 'rott' ? TAN : [196, 140, 76]); } // brow spots
  if (V.skel || V.inf === 2) for (const sx of [-1, 1]) { const z = surf(sx * (ex + 1), ey - 1); if (z != null) Hd.set(sx * (ex + 1), ey - 1, z, [214, 204, 180]); }
  if (V.fungal) { for (let i = 0; i < 7; i++) { const x = Math.round((h3(i, 2, s) - .5) * hw * 1.6), z = Math.round((h3(i, 3, s) - .5) * hl * 1.4), y = Math.ceil(hh); Hd.set(x, y + 1, z, [190, 150, 90]); Hd.set(x, y + 2, z, [210, 120, 50]); if (i % 2) Hd.set(x + 1, y + 2, z, [210, 120, 50]); } }
  parts.head = partMesh(Hd, S);
  // lower jaw (hinged under the muzzle): chin + tongue on top (only seen when the mouth opens)
  const J = Bld(), jw = Math.max(1, Math.round(mw / 2) - 1), jl = ml - 1;
  for (let z = 0; z <= jl; z++) { const w = z >= jl - 1 ? jw - 1 : jw; for (let x = -w; x <= w; x++) { const chin = col('muzzle', x, 0, z, { u: 0, t: z / jl }); J.set(x, 0, z, realCat ? (D.coat === 'black' ? chin : CREAM) : mix(chin, CREAM, D.coat === 'gshep' ? .15 : 0)); J.set(x, 1, z, Math.abs(x) < w && z > 0 && z < jl ? (V.inf ? [120, 30, 26] : [206, 112, 118]) : chin); } }
  if (!cat) for (const sx of [-1, 1]) J.set(sx * (jw - 1), 2, jl - 1, [236, 232, 218]);
  parts.jaw = partMesh(J, S); parts.jawAt = [0, yb0 - 2, mz0 + 1];
  // ears: pricked (shepherd, husky, cat), floppy (lab), folded (rottweiler, stray)
  const earIn = D.coat === 'deer' || D.coat === 'fawn' ? [226, 214, 204] : D.coat === 'rabbit' ? [206, 164, 150] : D.coat === 'raccoon' || D.coat === 'opossum' || D.coat === 'squirrel' ? mix(coat(D.coat, 'ear', 0, 0, 0, { u: 1 }, s), [200, 170, 160], .4) : cat ? PINK : D.coat === 'husky' ? [228, 222, 216] : D.coat === 'rott' || D.coat === 'black' ? [70, 52, 46] : mix(coat(D.coat, 'ear', 0, 0, 0, { u: 1 }, s), [206, 158, 138], .72);
  const ear = sx => { const E = Bld(), t = D.ear, ec = (x, y, z) => col('ear', x, y, z, { u: 1 });
    if (t === 'point' || t === 'cat' || t === 'deer' || t === 'long' || t === 'round') { const H = { cat: 6, deer: 8, long: 11, round: 3 }[t] || (D.coat === 'husky' ? 6 : D.coat === 'fox' ? 7 : 7), Wd = { cat: 5, deer: 5, long: 4, round: 4 }[t] || (D.coat === 'husky' ? 5 : 6);
      for (let y = 0; y < H; y++) { const f = y / H, w = Math.max(1, Math.round(t === 'deer' || t === 'long' ? Wd * Math.sin(Math.PI * (y + 1) / (H + 1)) + .4 : t === 'round' ? Wd * Math.sqrt(1 - f * f) + .3 : Wd * Math.pow(1 - f, .8))), x0 = -Math.floor(w / 2), x1 = x0 + w - 1;
        for (let x = x0; x <= x1; x++) { E.set(x, y, -1, ec(x, y, 0)); if (y < 2) E.set(x, y, -2, ec(x, y, 0)); E.set(x, y, 0, x > x0 && x < x1 && y > 0 && y < H - 2 ? earIn : ec(x, y, 0)); } }
      if (D.coat === 'husky') for (let y = 1; y < 3; y++) E.set(0, y, 1, D.coat === 'husky' ? [236, 232, 226] : [232, 214, 206]); }
    else if (t === 'flop') { for (let y = 1; y >= -7; y--) { const zr = y < -5 ? 1 : 2; for (let z = -zr; z <= zr - (y < -6 ? 1 : 0); z++) { E.set(sx, y, z, ec(1, y, z)); if (y > -2) E.set(0, y, z, ec(0, y, z)); if (y < 0 && y > -6 && Math.abs(z) < 2) E.set(sx * 2, y, z, mul(ec(2, y, z), .93)); } } }
    else { const R = [[0, [-1, 2]], [-1, [0, 3]], [-2, [1, 3]], [-3, [2, 3]]]; E.set(0, 1, 0, ec(0, 1, 0)); E.set(0, 1, 1, ec(0, 1, 1)); E.set(sx, 1, 0, ec(0, 1, 0));
      for (const [y, [a, b]] of R) for (let z = a; z <= b; z++) { E.set(sx, y, z, ec(1, y, z)); if (y === 0) E.set(0, y, z, ec(0, y, z)); } }
    const m = partMesh(E, S); if (t === 'point' || t === 'cat') m.rotation.z = -sx * (cat ? .22 : .16); if (t === 'deer') m.rotation.z = -sx * .85; if (t === 'long') { m.rotation.z = -sx * .12; m.rotation.x = -.25; } return m; };
  parts.earL = ear(-1); parts.earR = ear(1);
  parts.earAt = D.ear === 'flop' ? [hw - .3, hh * .5, -hl * .05] : D.ear === 'half' ? [hw - .6, hh * .65, hl * .05] : [hw * .48, hh * .72, -hl * .2];
  // legs: upper and lower (with paw); rear thighs thicker
  const leg = (rear, lower) => { const G = Bld(), len = lower ? D.leg[1] : D.leg[0], r0 = (deer ? (rear && !lower ? 3 : lower ? 1.3 : 2.2) : (rear && !lower ? 2.6 : 1.8) * (D.hop && rear && !lower ? 1.3 : 1)) * (V.skel ? .7 : 1), r1 = deer ? (lower ? .9 : 1.5) : lower ? 1.3 : 1.7;
    for (let y = 0; y > -len; y--) { const t = -y / len, r = (r0 + (r1 - r0) * t) * (lower && !cat && t > .55 && t < .85 ? .82 : 1); for (let x = -Math.ceil(r); x <= r; x++) for (let z = -Math.ceil(r); z <= r; z++) if (ell(x / (r + .3), z / (r + .3))) { let c = col('leg', x, y, z, { u: lower ? .45 * (1 - t) : .45 + .55 * (1 - t) }); if (V.skel && lower) c = [214, 204, 180]; G.set(x, y, z, c); } }
    if (lower && deer) { for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) { G.set(x, -len, z, x === 0 && z === 1 ? [30, 26, 24] : [52, 44, 38]); G.set(x, -len - 1, z, [40, 34, 30]); } G.set(0, -len + 1, -1, [70, 60, 50]); }
    else if (lower) { const zr = cat ? 2 : 3; for (let z = -1; z <= zr; z++) for (let x = -2; x <= 2; x++) { if (Math.abs(x) === 2 && z === -1) continue; const c = V.skel ? [214, 204, 180] : col('leg', x, -len, z, { u: 0 }); G.set(x, -len, z, z >= zr - 1 && Math.abs(x) === 1 ? mul(c, .7) : c); G.set(x, -len - 1, z, z >= zr && Math.abs(x) === 1 ? mul(c, .7) : c); }
      if (!cat) for (const x of [-2, 0, 2]) G.set(x, -len - 1, zr + 1, [62, 56, 50]); }
    return partMesh(G, S); };
  parts.legs = {}; for (const [k, rear] of [['FL', 0], ['FR', 0], ['RL', 1], ['RR', 1]]) { if (V.crawl && k === 'RL') { parts.legs[k] = { up: new THREE.Group(), lo: new THREE.Group(), missing: true }; continue; } parts.legs[k] = { up: leg(rear, 0), lo: leg(rear, 1) }; }
  parts.legAt = { FL: [-W / 2 + 2, 0, zS], FR: [W / 2 - 2, 0, zS], RL: [-W / 2 + 2, 0, 0], RR: [W / 2 - 2, 0, 0] };
  // tail: 3 segments along -z
  const tail = i => { const G = Bld(), t = D.tl.t, n = D.tl.n; let r = D.tl.r * (t === 'bushy' ? 1 + i * .25 : t === 'otter' ? 1.2 - i * .25 : t === 'thin' ? 1 - i * .2 : t === 'curl' ? 1.1 : t === 'cat' ? 1 - i * .12 : 1);
    if (t === 'squirrel') r = D.tl.r * (i === 0 ? .7 : 1.1); if (t === 'ring') r = D.tl.r * (1 - i * .08); if (t === 'rat') r = D.tl.r * (1 - i * .25); if (t === 'flag') r = D.tl.r * (1 - i * .3);
    if (V.skel) r *= .6; if ((t === 'stub' || t === 'puff') && i > 0) return new THREE.Group(); if (t === 'flag' && i > 1) return new THREE.Group();
    if (t === 'puff') { for (let z = 1; z >= -3; z--) for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) if (x * x + y * y + (z + 1) * (z + 1) <= r * r + .5) G.set(x, y, z, col('tail', x, y, z, { u: .5, i })); return partMesh(G, S); }
    if (t === 'flag') { for (let z = 0; z > -n; z--) for (let x = -Math.ceil(r + 1); x <= r + 1; x++) for (let y = -1; y <= 1; y++) if (Math.abs(x) <= r + 1 - Math.abs(y)) G.set(x, y, z, col('tail', x, y, z, { u: (y + 1) / 2.2, i })); return partMesh(G, S); }
    for (let z = 0; z > -n; z--) for (let x = -Math.ceil(r); x <= r; x++) for (let y = -Math.ceil(r); y <= r; y++) if (ell(x / (r + .3), y / (r + .3))) G.set(x, y, z, col('tail', x, y, z, { u: (y + r) / (2 * r), i }));
    return partMesh(G, S); };
  parts.tail = [tail(0), tail(1), tail(2)]; parts.tailAt = [0, D.t.top - 2, -D.t.rump];
  parts.neckAt = [0, D.t.top - 3, zF - 1];
  return { parts, D, V, S, zS, legLen: (D.leg[0] + D.leg[1] + 1) * S }; }

// ---- rig ----
export function makeAnimalRig(key, V, seed) { const M = buildAnimal(key, V, seed), { parts: p, S, D } = M, root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const at = (o, v) => o.position.set(v[0] * S, v[1] * S, v[2] * S);
  body.add(p.torso); const neck = new THREE.Group(); at(neck, p.neckAt); neck.add(p.neck); body.add(neck);
  const head = new THREE.Group(); head.position.set(0, 0, D.nk.len * S); head.add(p.head); neck.add(head);
  const jaw = new THREE.Group(); at(jaw, p.jawAt); jaw.add(p.jaw); head.add(jaw);
  const earL = new THREE.Group(), earR = new THREE.Group(); earL.position.set(-p.earAt[0] * S, p.earAt[1] * S, p.earAt[2] * S); earR.position.set(p.earAt[0] * S, p.earAt[1] * S, p.earAt[2] * S); earL.add(p.earL); earR.add(p.earR); head.add(earL, earR);
  const legs = {}; for (const k of ['FL', 'FR', 'RL', 'RR']) { const up = new THREE.Group(), lo = new THREE.Group(); at(up, p.legAt[k]); up.add(p.legs[k].up); lo.position.set(0, -D.leg[0] * S, 0); lo.add(p.legs[k].lo); up.add(lo); body.add(up); legs[k] = { up, lo, rear: k[0] === 'R', missing: p.legs[k].missing }; }
  const tail = []; let par = body; for (let i = 0; i < 3; i++) { const t = new THREE.Group(); if (i === 0) at(t, p.tailAt); else t.position.set(0, 0, -D.tl.n * S); t.add(p.tail[i]); par.add(t); tail.push(t); par = t; }
  root.scale.setScalar(D.sc); root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const standY = M.legLen; body.position.y = standY;
  return { root, body, neck, head, jaw, earL, earR, legs, tail, M, D, standY, ph: 0, cur: {}, t: Math.random() * 10 }; }

// ---- procedural animation: idle, walk, trot, run, sit, lie, sleep, sniff, eat, bark, attack, crawl, dead ----
const lerpA = (R, k, v, rate, dt) => { const c = R.cur[k] ?? v; const n = c + (v - c) * Math.min(1, rate * dt); R.cur[k] = n; return n; };
export function poseAnimal(R, mode, speed, dt, o = {}) { R.t += dt; const D = R.D, cat = D.kind === 'cat', inf = R.M.V.inf || R.M.V.skel; const t = R.t, sd = R.standY, Lz = R.M.zS * R.M.S;
  // gait: cycles per second from speed; phase offsets per leg
  const gait = speed > 4.5 ? 'run' : speed > 1.8 ? 'trot' : 'walk', fr = gait === 'run' ? 2.6 : gait === 'trot' ? 2.1 : 1.35;
  if (speed > .05) R.ph += dt * fr * Math.min(1.6, .55 + speed * (gait === 'run' ? .12 : .35));
  const OFF = D.hop ? { FL: 0, FR: .08, RL: .5, RR: .5 } : gait === 'run' ? { FL: 0, FR: .12, RL: .55, RR: .65 } : gait === 'trot' ? { FL: 0, RR: 0, FR: .5, RL: .5 } : { FL: 0, RL: .25, FR: .5, RR: .75 };
  const amp = gait === 'run' ? .75 : gait === 'trot' ? .5 : .35, moving = speed > .05 && !['sit', 'lie', 'sleep', 'dead'].includes(mode);
  let bodyY = sd, pitch = 0, roll = 0, neckX = -D.nk.ang, headX = D.nk.ang * .95, jaw = 0, tailY = 0, tailX = cat ? -.9 : -1.05, tailC = cat ? .55 : .22, earX = 0;
  const legT = {};
  for (const k of ['FL', 'FR', 'RL', 'RR']) { const L = R.legs[k], rear = L.rear; let u = rear ? -.35 : 0, l = rear ? .55 : 0;
    if (moving) { const p = (R.ph + OFF[k]) * Math.PI * 2, s = Math.sin(p); u += s * amp * (rear ? .9 : 1); l += Math.max(0, Math.cos(p)) * amp * (rear ? .7 : 1.2); }
    legT[k] = [u, l]; }
  if (moving) { bodyY += Math.abs(Math.sin(R.ph * Math.PI * 2 * (gait === 'run' ? 1 : 2))) * (gait === 'run' ? .05 : .015) * D.sc; if (gait === 'run') pitch = Math.sin(R.ph * Math.PI * 2) * .08; headX += Math.sin(R.ph * Math.PI * 4) * .05; }
  // tail and ears by mood: wag (happy), low (scared), high (alert)
  const mood = o.mood || 'calm';
  if (mood === 'happy') { tailY = Math.sin(t * 14) * .6; tailX = cat ? .6 : -.35; } else tailY = Math.sin(t * (cat ? 1.4 : 2)) * (cat ? .3 : .12);
  if (mood === 'scared') { tailX = -1.4; tailC = -.1; earX = .6; bodyY -= .04; headX += .25; } else if (mood === 'alert' || mood === 'angry') { tailX = cat ? .9 : -.1; tailC = .1; earX = -.2; headX -= .1; }
  if (mood === 'angry') { jaw = .25 + Math.sin(t * 9) * .05; headX += .15; }
  if (D.tl.t === 'curl') { tailX = 1.2; tailC = 1.1; } if (D.tl.t === 'stub') tailX = -.2;
  const tt = D.tl.t; if (tt === 'squirrel') { tailX = 1.25 + Math.sin(t * 2) * .08; tailC = .55; tailY = Math.sin(t * 5) * .15; } else if (tt === 'puff') { tailX = .2; tailY = 0; } else if (tt === 'flag') { tailX = mood === 'scared' || mood === 'alert' ? 1.15 : -.35; tailY *= .5; } else if (tt === 'ring') { tailX = -.95; tailC = .08; } else if (tt === 'rat') { tailX = -1.25; tailC = .18; }
  if (D.hop && moving) { bodyY += Math.abs(Math.sin(R.ph * Math.PI * 2)) * .05 * D.sc; pitch = Math.sin(R.ph * Math.PI * 2) * .15; }
  if (mode === 'sniff' || mode === 'eat') { neckX = D.kind === 'deer' ? 1.15 : -D.nk.ang + 1.25; headX = D.kind === 'deer' ? .35 : .5; if (D.kind === 'deer') pitch = .1; jaw = mode === 'eat' ? Math.max(0, Math.sin(t * 8)) * .25 : 0; headX += Math.sin(t * (mode === 'eat' ? 8 : 5)) * .05; }
  if (mode === 'bark') { jaw = Math.max(0, Math.sin(t * 16)) * .45; headX -= .15; }
  if (mode === 'attack') { jaw = .55; neckX += .25; pitch = -.1 + Math.sin(t * 12) * .08; }
  if (mode === 'idle' && !inf) { headX += Math.sin(t * .9) * .05; if (!cat && (mood === 'happy' || o.pant)) jaw = .16 + Math.sin(t * 9) * .04; } // panting only when happy / hot
  let neckY = o.look || 0;
  if (mode === 'sit') { pitch = cat ? -.75 : -.6; bodyY = Math.max(.08, sd - Math.sin(-pitch) * Lz * D.sc * .95); for (const k of ['FL', 'FR']) legT[k] = [-pitch, 0]; for (const k of ['RL', 'RR']) legT[k] = [-1.6 - pitch, 2.4]; neckX = -D.nk.ang + pitch * .6; headX = D.nk.ang * .9 - pitch * .3; tailX = -.2; }
  if (mode === 'lie' || mode === 'sleep' || mode === 'dead') { bodyY = (D.t.chest + 1) * R.M.S * D.sc * .95; pitch = 0; for (const k of ['FL', 'FR']) legT[k] = [-1.45, -.1]; for (const k of ['RL', 'RR']) legT[k] = [-1.45, 2.6]; tailX = -.3; tailY = mode === 'lie' ? tailY : .5;
    if (mode === 'sleep') { neckX = -.1; headX = .25; earX = .3; } if (mode === 'dead') { roll = 1.35; neckX = .1; headX = .1; jaw = .25; tailY = 0; for (const k of ['FL', 'FR', 'RL', 'RR']) legT[k] = [-.3, .2]; bodyY = (D.t.w / 2 + 1) * R.M.S * D.sc; } }
  if (mode === 'crawl') { bodyY = sd * .55; pitch = .12; legT.RR = [-.9, 1.6]; neckX = -.2; headX = .3; }
  if (inf && mode !== 'dead') { headX += Math.sin(t * 7.3) * .06 + (Math.sin(t * 1.7) > .92 ? .3 : 0); neckY += Math.sin(t * 2.3) * .15; roll += Math.sin(t * 3.1) * .04; } // twitching
  const RT = 10; R.body.position.y = lerpA(R, 'by', bodyY, RT, dt); R.body.rotation.x = lerpA(R, 'p', pitch, RT, dt); R.body.rotation.z = lerpA(R, 'r', roll, 6, dt);
  R.neck.rotation.x = lerpA(R, 'nx', neckX, RT, dt); R.neck.rotation.y = lerpA(R, 'ny', neckY, 5, dt); R.head.rotation.x = lerpA(R, 'hx', headX, RT, dt); R.jaw.rotation.x = lerpA(R, 'j', jaw, 20, dt);
  R.earL.rotation.x = R.earR.rotation.x = lerpA(R, 'e', earX + (Math.sin(t * .7) > .97 ? .3 : 0), 12, dt);
  for (const k of ['FL', 'FR', 'RL', 'RR']) { const L = R.legs[k]; L.up.rotation.x = lerpA(R, k + 'u', legT[k][0], moving ? 30 : RT, dt); L.lo.rotation.x = lerpA(R, k + 'l', legT[k][1], moving ? 30 : RT, dt); }
  R.tail[0].rotation.x = lerpA(R, 'tx', tailX, 8, dt); R.tail[1].rotation.x = R.tail[2].rotation.x = lerpA(R, 'tc', tailC, 8, dt);
  for (const tt of R.tail) tt.rotation.y = lerpA(R, 'ty', tailY, 14, dt) * (tt === R.tail[0] ? 1 : .6); }
