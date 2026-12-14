// Voxel models for every inventory item that is not a gun or a block (guns live in guns.js).
// One model serves three jobs: the inventory icon (rendered here), the item lying in the world when
// dropped or placed on a table/shelf, and display pieces in homes and shops.
// Models are built in their resting pose at 1/64 m voxels: x = length, y = up, z = depth.
import * as THREE from 'three';
import { voxGeo, MATS, EXT } from './props.js';
import { GUN_MODELS, gunMesh } from './guns.js';

export const IS = 1 / 64, WI_SCALE = 1.2; // voxel size; world items drawn a little over life size so they read next to 1 m blocks
const h3 = (x, y, z, s = 0) => { let h = (x * 374761393 + y * 1103515245 + z * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
function vn(x, y, z, s) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = sm(x - xi), fy = sm(y - yi), fz = sm(z - zi); let r = 0;
  for (let k = 0; k < 8; k++) { const dx = k & 1, dy = k >> 1 & 1, dz = k >> 2 & 1; r += h3(xi + dx, yi + dy, zi + dz, s) * (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz); } return r; }
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k, a[3]];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---- palette ----
const STEEL = [150, 152, 156], DSTEEL = [88, 90, 94], EDGE = [214, 216, 218], BLK = [36, 35, 36], RUBBER = [44, 42, 40], BRASS = [196, 156, 70], COPPER = [176, 104, 62];
const WOOD = [128, 84, 46], PALE = [184, 146, 92], LEATH = [96, 62, 38], CREAM = [222, 214, 194], WHITE = [232, 230, 222], RED = [170, 44, 36], OLIVE = [92, 100, 62], FUR = [214, 200, 172];
const RUST = [[118, 60, 32], [146, 84, 44], [92, 50, 30]];
// colour functions: noise-driven wear so nothing is flat
const metal = (c, rust = .2, s = 3) => (x, y, z) => vn(x * .3, y * .3, z * .3, s) > 1 - rust * .45 ? RUST[(h3(x, y, z, s) * 3) | 0] : c;
const wood = (c, s = 5) => (x, y, z) => mul(c, ((x + Math.floor(vn(x * .15, z * .5, y, s) * 4)) % 5 === 0 || (z + y) % 4 === 0 && h3(x, y, z, s) < .2) ? .78 : 1);
const knit = c => (x, y, z) => mul(c, (x + z) % 2 ? .86 : 1.04);
const plaid = (c, c2) => (x, y, z) => { const a = (x >> 1) % 4 === 0, b = (z >> 1) % 4 === 0; return a && b ? mul(c2, .7) : a || b ? mix(c, c2, .55) : c; };
const camo = (c, s = 9) => (x, y, z) => { const n = vn(x * .22, y * .22, z * .22, s); return n > .62 ? mul(c, .62) : n < .36 ? mix(c, [120, 104, 70], .5) : c; };
const denim = c => (x, y, z) => mul(c, ((x + z) % 3 === 0 ? .88 : 1) * (vn(x * .2, y, z * .2, 4) > .7 ? 1.18 : 1));
const stripes = (c, c2, p = 4) => (x, y, z) => (z % p) < p / 2 ? c : c2;

// ---- voxel builder ----
function Bld() { const v = new Map(), K = (x, y, z) => x + ',' + y + ',' + z;
  const set = (x, y, z, c) => { x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); if (c == null) v.delete(K(x, y, z)); else v.set(K(x, y, z), typeof c === 'function' ? c(x, y, z) : c); };
  const box = (x0, y0, z0, x1, y1, z1, c) => { for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) set(x, y, z, c); };
  const disc = (r, f) => { for (let a = -Math.ceil(r); a <= Math.ceil(r); a++) for (let b = -Math.ceil(r); b <= Math.ceil(r); b++) if ((a + .5) ** 2 + (b + .5) ** 2 <= r * r + .4) f(a, b); };
  const cylY = (cx, cz, r, y0, y1, c) => { for (let y = y0; y < y1; y++) disc(typeof r === 'function' ? r(y) : r, (a, b) => set(cx + a, y, cz + b, c)); };
  const cylX = (cy, cz, r, x0, x1, c) => { for (let x = x0; x < x1; x++) disc(typeof r === 'function' ? r(x) : r, (a, b) => set(x, cy + a, cz + b, c)); };
  const cylZ = (cx, cy, r, z0, z1, c) => { for (let z = z0; z < z1; z++) disc(typeof r === 'function' ? r(z) : r, (a, b) => set(cx + a, cy + b, z, c)); };
  const dome = (cx, cz, rx, rz, y0, h, c, flat = 1) => { for (let y = 0; y < h; y++) { const f = Math.sqrt(Math.max(0, 1 - Math.min(1, (y / h) ** 2 * flat))); for (let a = -rx; a <= rx; a++) for (let b = -rz; b <= rz; b++) if ((a / (rx * f + .3)) ** 2 + (b / (rz * f + .3)) ** 2 <= 1) set(cx + a, y0 + y, cz + b, c); } };
  const has = (x, y, z) => v.has(K(x, y, z)), get = (x, y, z) => v.get(K(x, y, z));
  const paint = (pred, c) => { for (const [k, col] of v) { const [x, y, z] = k.split(',').map(Number); if (pred(x, y, z, col)) v.set(k, typeof c === 'function' ? c(x, y, z, col) : c); } };
  return { v, set, box, cylY, cylX, cylZ, dome, has, get, paint }; }

// ---- models ----
function wearModel(k, slot, base, s) { const b = Bld(), c1 = base, c2 = mul(base, .68), c3 = mul(base, 1.15);
  if (slot === 'head') {
    if (k === 'cap') { b.dome(0, 0, 7, 7, 0, 6, c1); b.box(-6, 0, 6, 6, 1, 13, c2); b.box(-1, 6, -1, 1, 7, 1, c2); b.paint((x, y) => y === 0, c2); }
    else if (k === 'beanie') { b.dome(0, 0, 7, 7, 2, 9, knit(c1)); b.cylY(0, 0, 7.6, 0, 3, knit(c2)); b.dome(0, 0, 2, 2, 10, 3, c3); }
    else if (k === 'trapper') { b.dome(0, 0, 7, 7, 1, 7, c1); b.box(-8, -4, -4, -6, 3, 4, c1); b.box(6, -4, -4, 8, 3, 4, c1); b.box(-6, 0, 6, 6, 3, 8, FUR); b.paint((x, y) => y <= -3 && Math.abs(x) >= 6, FUR); b.box(-8, -4, 0, -6, 3, 1, FUR); b.box(6, -4, 0, 8, 3, 1, FUR); }
    else if (k === 'boonie') { b.dome(0, 0, 6, 6, 1, 6, c1, .7); b.cylY(0, 0, 11, 0, 1, c1); b.paint((x, y, z) => y === 0 && x * x + z * z > 85, c2); b.cylY(0, 0, 6.6, 1, 3, c2); }
    else if (k === 'cowboy') { b.dome(0, 0, 5, 6, 1, 8, c1, .5); for (let z = -4; z <= 4; z++) b.set(0, 8, z, null); b.cylY(0, 0, 5.5, 1, 3, BLK); for (let x = -13; x <= 13; x++) for (let z = -10; z <= 10; z++) if ((x / 13) ** 2 + (z / 10) ** 2 <= 1) b.set(x, Math.abs(x) > 9 ? 1 : 0, z, Math.abs(x) > 11 ? c2 : c1); }
    else if (k === 'helmet') { b.dome(0, 0, 8, 9, 0, 8, camo(c1)); b.cylY(0, 0, 9, 0, 1, c2); b.box(-8, -4, -1, -7, 1, 1, LEATH); b.box(7, -4, -1, 8, 1, 1, LEATH); b.box(-2, 4, 7, 2, 7, 9, BLK); }
    else if (k === 'riothelm') { const N = [40, 48, 70]; b.dome(0, 0, 8, 9, 0, 9, N); b.cylY(0, 0, 9, 0, 1, mul(N, .7)); for (let y = -3; y < 6; y++) for (let x = -7; x <= 7; x++) b.set(x, y, 10 - (Math.abs(x) > 5 ? 1 : 0), [150, 176, 196, 1]); b.box(-8, 4, -9, 8, 5, -7, [210, 200, 60]); }
    else if (k === 'bikehelm') { b.dome(0, 0, 8, 9, 0, 7, c1); b.paint((x, y, z) => y > 3 && (z + 20) % 5 === 0, BLK); b.paint((x, y) => y === 0, BLK); b.box(-2, 5, -8, 2, 7, -6, [230, 220, 90]); }
    return b; }
  if (slot === 'face') {
    if (k === 'gasmask') { const R = [56, 60, 56]; for (let y = 0; y < 16; y++) for (let x = -7; x <= 7; x++) { const w = 7 - Math.max(0, (y - 11)) - Math.max(0, 3 - y); if (Math.abs(x) <= w) b.box(x, y, 0, x + 1, y + 1, 5, R); } b.cylZ(-3, 10, 2.2, 5, 6, [120, 160, 170, 1]); b.cylZ(3, 10, 2.2, 5, 6, [120, 160, 170, 1]); b.cylZ(-3, 10, 2.8, 4, 5, BLK); b.cylZ(3, 10, 2.8, 4, 5, BLK);
      b.cylZ(0, 3, 3.4, 5, 10, OLIVE); b.cylZ(0, 3, 2, 10, 11, BLK); b.box(-8, 9, 0, -7, 12, 4, BLK); b.box(7, 9, 0, 8, 12, 4, BLK); }
    else if (k === 'resp') { const W = [200, 196, 186]; b.dome(0, 0, 5, 5, 0, 6, W); b.cylX(3, 0, 2.6, -9, -5, [180, 60, 120]); b.cylX(3, 0, 2.6, 5, 9, [180, 60, 120]); b.box(-1, 0, 4, 1, 3, 6, BLK); b.box(-8, 1, -1, 8, 2, 0, BLK); }
    else if (k === 'bandmask' || k === 'bandana') { for (let z = 0; z < 13; z++) for (let x = -13 + z; x <= 13 - z; x++) b.box(x, 0, z, x + 1, 1 + (z < 3 ? 1 : 0), z + 1, (h3(x >> 1, 0, z >> 1, 7) < .12 ? WHITE : c1)); b.paint((x, y, z) => (x + z) % 7 === 0 && z > 3, mul(c1, .6)); }
    else if (k === 'balaclava') { const C = [46, 44, 44]; b.box(-7, 0, 0, 7, 3, 20, knit(C)); b.box(-5, 2, 4, 5, 3, 7, null); b.box(-5, 1, 4, 5, 2, 7, [20, 20, 20]); b.box(-2, 2, 10, 2, 3, 12, null); b.box(-7, 0, 17, 7, 4, 20, knit(mul(C, .8))); }
    else if (k === 'skullmask') { const Bn = [228, 220, 200]; for (let y = 0; y < 16; y++) for (let x = -7; x <= 7; x++) { const w = y < 5 ? 5 : 7 - Math.max(0, y - 13); if (Math.abs(x) <= w) b.box(x, y, 0, x + 1, y + 1, 3 + (Math.abs(x) < 4 ? 1 : 0), Bn); }
      b.box(-6, 8, 2, -1, 12, 5, null); b.box(1, 8, 2, 6, 12, 5, null); b.box(-6, 8, 1, -1, 12, 2, [20, 18, 16]); b.box(1, 8, 1, 6, 12, 2, [20, 18, 16]); b.box(-1, 5, 3, 1, 7, 5, [30, 26, 24]); for (let x = -4; x <= 4; x += 2) b.box(x, 1, 3, x + 1, 4, 4, [40, 34, 30]); b.paint((x, y, z, c) => c === Bn && h3(x, y, z, 9) < .1, [190, 160, 130]); }
    return b; }
  if (slot === 'eyes') { const F = k === 'skigog' ? c1 : [36, 32, 30], L = k === 'glasses' ? [190, 214, 222, 1] : k === 'skigog' ? [236, 150, 40] : [26, 26, 32];
    if (k === 'skigog') { b.box(-11, 0, 0, 11, 6, 3, F); b.box(-9, 1, 2, 9, 6, 4, L); b.box(-1, 0, 2, 1, 2, 4, F); b.box(-11, 1, -14, -10, 4, 0, BLK); b.box(10, 1, -14, 11, 4, 0, BLK); }
    else { for (const sx of [-1, 1]) { b.box(sx > 0 ? 1 : -9, 0, 0, sx > 0 ? 9 : -1, 6, 1, F); b.box(sx > 0 ? 2 : -8, 1, 0, sx > 0 ? 8 : -2, 5, 1, L); } b.box(-1, 4, 0, 1, 5, 1, F); b.box(-10, 4, -13, -9, 5, 1, F); b.box(9, 4, -13, 10, 5, 1, F); }
    return b; }
  if (slot === 'neck') { for (let i = 0; i < 4; i++) b.box(-10, i * 2, 0, 10, i * 2 + 2, 7, knit(i % 2 ? c1 : mul(c1, .9))); for (let x = -10; x < 10; x += 2) b.box(x, 0, 7, x + 1, 1, 10, c2); b.box(-10, 0, 7, 10, 2, 8, c1); return b; }
  if (slot === 'body') { // laid out flat, front up
    const long = { longcoat: 34, raincoat: 32, parka: 28, sheepskin: 28 }[k] || 22, sleeve = k === 'tank' ? 0 : k === 'tee' || k === 'striped' ? 6 : 16, W = 10;
    const pat = k === 'flannel' ? plaid(c1, [30, 30, 30]) : k === 'sweater' ? knit(c1) : k === 'striped' ? stripes(c1, WHITE) : k === 'puffer' ? ((x, y, z) => mul(c1, z % 4 === 0 ? .8 : 1)) : c1;
    b.box(-W, 0, 0, W, 2, long, pat); if (k === 'puffer') b.paint((x, y, z) => y === 1 && z % 4 !== 0, (x, y, z) => mul(c1, 1.08)); if (k === 'puffer') for (let z = 1; z < long; z += 4) b.box(-W, 2, z, W, 3, z + 3, c1);
    if (k === 'tank') { b.box(-W, 0, 0, -3, 2, 4, null); b.box(3, 0, 0, W, 2, 4, null); b.box(-W, 0, 0, -7, 2, 4, c1); b.box(7, 0, 0, W, 2, 4, c1); b.box(-3, 1, 0, 3, 2, 3, null); }
    else { if (sleeve === 6) { b.box(-W - 6, 0, 0, -W, 2, 7, pat); b.box(W, 0, 0, W + 6, 2, 7, pat); b.box(-W - 6, 0, 0, -W - 4, 2, 7, c2); b.box(W + 4, 0, 0, W + 6, 2, 7, c2); } else if (sleeve) { for (let z = 0; z < long - 2; z++) { const o = Math.min(6, 2 + (z >> 1)); b.box(-W - o, 0, z, -W - o + 5, 2, z + 1, z > long - 5 ? c2 : pat); b.box(W + o - 5, 0, z, W + o, 2, z + 1, z > long - 5 ? c2 : pat); } }
      b.box(-3, 1, 0, 3, 2, 2, [24, 22, 20]); b.box(-4, 2, 0, 4, 3, 1, c2); }
    if (/jacket|longcoat|raincoat|parka|sheepskin|puffer|flannel|hoodie/.test(k)) { b.box(0, 2, 2, 1, 3, long, k === 'hoodie' ? c2 : BLK); if (k !== 'hoodie') for (let z = 4; z < long; z += 5) b.set(-1, 2, z, k === 'flannel' || k === 'longcoat' ? [200, 190, 160] : STEEL); }
    if (k === 'jacket') { b.box(-8, 2, 5, -3, 3, 9, c2); b.box(3, 2, 5, 8, 3, 9, c2); b.box(-8, 2, 13, -3, 3, 18, c2); b.box(3, 2, 13, 8, 3, 18, c2); b.box(-6, 2, 0, 6, 4, 2, c2); }
    if (k === 'hoodie' || k === 'parka') { b.dome(0, -3, 6, 4, 2, 4, c1); if (k === 'parka') { b.paint((x, y, z) => z < 0 && (Math.abs(x) >= 5 || z <= -6), FUR); b.box(-9, 2, 8, -3, 3, 14, c2); b.box(3, 2, 8, 9, 3, 14, c2); } else { b.box(-6, 2, 12, 6, 3, 18, c2); b.box(-3, 2, 2, -2, 3, 8, WHITE); b.box(2, 2, 2, 3, 3, 8, WHITE); } }
    if (k === 'sheepskin') { b.box(-7, 2, 0, 7, 4, 4, FUR); b.box(-W - 6, 0, long - 5, -W, 3, long - 2, FUR); b.box(W, 0, long - 5, W + 6, 3, long - 2, FUR); b.box(0, 2, long - 2, 1, 3, long, FUR); }
    if (k === 'longcoat') { b.box(-10, 0, 0, 10, 3, 6, c2); b.box(-8, 2, 18, -3, 3, 22, c2); b.box(3, 2, 18, 8, 3, 22, c2); }
    if (k === 'raincoat') b.paint((x, y, z) => y === 1 && h3(x, z, 1, 3) < .25, mul(c1, 1.15));
    return b; }
  if (slot === 'vest') { const VC = { plates: OLIVE, medvest: CREAM, scraparm: [120, 118, 112], signarm: [182, 48, 40], tyrearm: [34, 33, 34], chainmail: [148, 152, 156] }[k];
    const base = k === 'chainmail' ? (x, y, z) => ((x + z) % 2 ? mul(VC, .7) : VC) : k === 'tyrearm' ? (x, y, z) => (x + (z >> 1)) % 3 === 0 ? [20, 20, 20] : VC : k === 'scraparm' ? metal(VC, .9) : k === 'plates' ? camo(VC) : VC;
    b.box(-10, 0, 0, 10, 3, 24, base); b.box(-4, 1, 0, 4, 3, 4, null); b.box(-10, 0, 0, -6, 3, 4, base); b.box(6, 0, 0, 10, 3, 4, base);
    if (k === 'plates') { b.box(-7, 3, 5, 7, 5, 17, mul(OLIVE, .85)); for (let i = 0; i < 3; i++) b.box(-8 + i * 6, 3, 18, -3 + i * 6, 6, 23, mul(OLIVE, 1.1)); b.paint((x, y, z) => y === 4 && z % 3 === 0, BLK); }
    if (k === 'medvest') { b.box(-1, 3, 8, 2, 4, 17, RED); b.box(-4, 3, 11, 5, 4, 14, RED); b.box(-9, 3, 17, -4, 5, 23, mul(CREAM, .85)); b.box(5, 3, 17, 10, 5, 23, mul(CREAM, .85)); }
    if (k === 'scraparm') { for (let i = 0; i < 6; i++) { const x0 = -9 + (h3(i, 1, 1) * 10 | 0), z0 = 3 + i * 3; b.box(x0, 3, z0, x0 + 8, 4, z0 + 5, metal([140 - i * 6, 134, 124], .7, i)); b.set(x0 + 1, 4, z0 + 1, EDGE); b.set(x0 + 6, 4, z0 + 1, EDGE); } b.box(-10, 3, 2, -8, 4, 22, LEATH); }
    if (k === 'signarm') { b.box(-8, 3, 6, 8, 4, 12, WHITE); b.box(-6, 3, 15, 6, 4, 22, [222, 182, 40]); b.box(-2, 4, 17, 2, 5, 20, BLK); for (const [x, z] of [[-9, 2], [9, 2], [-9, 22], [9, 22]]) b.set(x, 3, z, STEEL); }
    if (k === 'tyrearm') { b.box(-10, 3, 8, 10, 5, 11, [24, 24, 24]); b.box(-10, 3, 16, 10, 5, 19, [24, 24, 24]); b.box(-1, 3, 4, 1, 4, 24, LEATH); }
    if (k === 'chainmail') b.paint((x, y, z) => y === 2 && (x + z) % 4 === 0, null);
    return b; }
  if (slot === 'hands') { const G = k === 'wgloves' ? [184, 146, 92] : [52, 48, 46]; for (const ox of [-9, 2]) { b.box(ox, 0, 0, ox + 7, 2, 8, G); for (let f = 0; f < 4; f++) b.box(ox + f * 2 - (f > 1 ? 0 : 0), 0, 8, ox + f * 2 + 1, 2, 8 + (k === 'fgloves' ? 2 : [4, 6, 6, 5][f]), G);
      if (k === 'fgloves') for (let f = 0; f < 4; f++) b.box(ox + f * 2, 0, 10, ox + f * 2 + 1, 2, 12, [206, 164, 130]); b.box(ox + (ox < 0 ? 7 : -2), 0, 3, ox + (ox < 0 ? 9 : 0), 2, 7, G); b.box(ox, 0, -3, ox + 7, 2, 0, k === 'wgloves' ? [150, 110, 60] : BLK); } return b; }
  if (slot === 'legs') { const P = k === 'jeans' ? denim(c1) : k === 'camopants' ? camo(c1) : c1; b.box(-9, 0, 0, 9, 2, 6, P); b.box(-9, 0, 6, -1, 2, 36, P); b.box(1, 0, 6, 9, 2, 36, P); b.box(-9, 0, 0, 9, 2, 2, c2); b.set(0, 2, 1, STEEL);
    for (const x of [-7, -3, 3, 7]) b.set(x, 2, 1, c2); b.box(-9, 0, 34, -1, 2, 36, c2); b.box(1, 0, 34, 9, 2, 36, c2);
    if (k === 'jeans') b.paint((x, y, z) => y === 1 && (x === -9 || x === 8) && z > 6, [200, 160, 80]);
    if (k === 'cargo' || k === 'camopants') { b.box(-9, 2, 14, -4, 3, 21, mul(c1, .85)); b.box(4, 2, 14, 9, 3, 21, mul(c1, .85)); }
    if (k === 'worktrou') { b.box(-8, 2, 18, -2, 3, 25, mul(c1, .7)); b.box(2, 2, 18, 8, 3, 25, mul(c1, .7)); b.box(-9, 2, 28, -1, 3, 29, [220, 200, 60]); b.box(1, 2, 28, 9, 3, 29, [220, 200, 60]); }
    return b; }
  if (slot === 'feet') { const C = { workboots: [112, 74, 42], combatboots: [36, 34, 32], rubberboots: [190, 150, 44], furboots: [110, 80, 54] }[k];
    for (const ox of [-8, 1]) { b.box(ox, 0, 0, ox + 6, 2, 15, RUBBER); b.box(ox, 2, 2, ox + 6, 6, 15, C); b.box(ox, 6, 0, ox + 6, k === 'rubberboots' ? 18 : 14, 7, C); b.box(ox + 1, k === 'rubberboots' ? 17 : 13, 1, ox + 5, k === 'rubberboots' ? 18 : 14, 6, [20, 18, 16]);
      if (k === 'workboots' || k === 'combatboots') for (let y = 4; y < 13; y += 2) b.box(ox + 1, y, y < 7 ? 15 - (6 - y) : 7, ox + 5, y + 1, (y < 7 ? 15 - (6 - y) : 7) + 1, k === 'workboots' ? [210, 190, 150] : [70, 70, 70]);
      if (k === 'workboots') b.box(ox, 2, 12, ox + 6, 5, 15, [80, 56, 34]); if (k === 'furboots') b.box(ox - 1, 11, -1, ox + 7, 15, 8, FUR); } return b; }
  if (slot === 'knees' || slot === 'elbows') { for (const ox of [-9, 2]) { b.dome(ox + 3, 5, 3, 5, 0, 4, [44, 44, 46]); b.dome(ox + 3, 5, 2, 3, 2, 3, [80, 82, 86]); b.box(ox - 1, 0, 1, ox + 8, 1, 3, BLK); b.box(ox - 1, 0, 8, ox + 8, 1, 10, BLK); } return b; }
  if (slot === 'back') { const C = k === 'medpack' ? [200, 192, 172] : k === 'hikepack' ? [78, 92, 110] : [92, 90, 60], H = k === 'hikepack' ? 30 : 22;
    b.box(-8, 0, 0, 8, H, 9, C); b.box(-8, H - 6, -1, 8, H + 1, 10, mul(C, .85)); b.box(-6, 2, 9, 6, 12, 12, mul(C, .92)); b.box(-9, 2, 2, -8, 10, 7, mul(C, .9)); b.box(8, 2, 2, 9, 10, 7, mul(C, .9));
    b.box(-6, 2, -2, -4, H - 2, 0, BLK); b.box(4, 2, -2, 6, H - 2, 0, BLK); b.box(-1, H - 10, 10, 1, H - 6, 11, STEEL); b.box(-3, H + 1, 3, 3, H + 3, 6, BLK);
    if (k === 'medpack') { b.box(-1, 4, 12, 2, 11, 13, RED); b.box(-3, 6, 12, 4, 9, 13, RED); }
    if (k === 'hikepack') b.cylX(H + 4, 4, 4, -10, 10, (x, y, z) => x === -6 || x === 6 ? LEATH : [150, 110, 70]);
    if (k === 'backpack') b.paint((x, y, z) => z === 11 && y === 11, [200, 180, 60]); return b; }
  if (slot === 'belt') { const L = [104, 70, 40]; for (let x = -12; x <= 12; x++) for (const z of [0, 1, 2, 13, 14, 15]) b.box(x, 0, z, x + 1, 1, z + 1, L); for (let z = 0; z < 16; z++) { b.set(-13, 0, z, L); b.set(-12, 0, z, L); b.set(13, 0, z, L); b.set(12, 0, z, L); }
    b.box(-3, 0, -1, 3, 2, 4, [186, 160, 90]); b.box(-2, 1, 0, 2, 2, 3, null);
    if (k === 'toolbelt') { b.box(-11, 0, 9, -4, 5, 17, LEATH); b.box(4, 0, 9, 11, 5, 17, LEATH); b.box(6, 5, 12, 8, 6, 14, WOOD); b.box(6, 3, 14, 18, 5, 16, wood(WOOD)); b.box(16, 2, 12, 19, 6, 17, DSTEEL); }
    if (k === 'ammobelt') for (let x = -11; x <= 11; x += 2) b.box(x, 1, 13, x + 1, 2, 18, (x, y, z) => z > 16 ? COPPER : BRASS);
    if (k === 'pouchbelt') for (const x of [-11, -4, 5]) b.box(x, 0, 11, x + 6, 5, 17, OLIVE);
    return b; }
  b.box(-6, 0, -6, 6, 6, 6, c1); return b; }

function itemModel(k, hint) { const b = Bld();
  switch (k) {
    case 'hatchet': b.box(0, 0, 5, 26, 3, 8, wood(PALE)); b.box(0, -1, 4, 8, 4, 9, LEATH); for (let x = 1; x < 8; x += 2) b.box(x, -1, 4, x + 1, 4, 9, mul(LEATH, .7)); b.box(20, -1, 0, 27, 4, 12, metal(DSTEEL, .5)); b.box(19, -1, -1, 28, 4, 1, EDGE); b.box(21, -1, 11, 26, 4, 13, DSTEEL); break;
    case 'st_finish':
    case 'st_wear': { // studio wear brush: worn wooden handle, tin ferrule, grimy bristles
      b.box(0, 0, 3, 30, 3, 6, wood(PALE)); b.box(0, 0, 3, 3, 3, 6, RED); b.box(30, -1, 2, 38, 4, 7, metal(STEEL, .35)); for (let x = 31; x < 38; x += 3) b.box(x, -1, 2, x + 1, 4, 7, DSTEEL);
      for (let x = 38; x < 48; x++) for (let z = 2; z < 7; z++) if (x < 46 || h3(x, 0, z, 3) < .6) b.box(x, -1, z, x + 1, 4, z + 1, mix([70, 62, 50], [40, 46, 30], h3(x, 1, z, 4))); break; }
    case 'st_light': { // studio light placer: a work lamp bulb in a wire cage on a short handle
      b.box(4, 0, 4, 7, 14, 7, [50, 50, 52]); b.box(3, 14, 3, 8, 17, 8, BRASS); b.cylY(5, 5, 3.5, 17, 25, [255, 232, 170]); for (let y = 16; y < 27; y += 3) b.cylY(5, 5, 4.6, y, y + 1, BLK);
      for (const [x, z] of [[1, 5], [9, 5], [5, 1], [5, 9]]) b.box(x, 16, z, x + 1, 27, z + 1, BLK); b.box(1, 26, 1, 10, 27, 10, BLK); b.cylY(5, 5, 3.5, 17, 25, [255, 232, 170]); break; }
    case 'st_select': { // studio selection tool: a builder's carpenter square with an amber grip and chalk line marks
      b.box(0, 0, 0, 34, 2, 4, metal(STEEL, .3)); b.box(0, 0, 0, 4, 2, 26, metal(STEEL, .3)); for (let x = 6; x < 34; x += 4) b.box(x, 2, 0, x + 1, 3, 2, BLK); for (let z = 6; z < 26; z += 4) b.box(0, 2, z, 2, 3, z + 1, BLK);
      b.box(-1, -1, 20, 5, 3, 30, [222, 150, 52]); b.box(-1, -1, 28, 5, 3, 30, mul([222, 150, 52], .8)); b.box(30, -1, -1, 35, 3, 5, [222, 150, 52]); break; }
    case 'st_door': { // studio door placer: a little door on a hinge pin with a brass knob
      b.box(0, 0, 0, 16, 30, 3, wood([150, 112, 74])); b.box(2, 3, -1, 14, 13, 0, mul([150, 112, 74], .85)); b.box(2, 16, -1, 14, 27, 0, mul([150, 112, 74], .85)); b.box(12, 14, -2, 14, 16, 0, BRASS);
      for (const y of [3, 25]) b.box(-1, y, 0, 1, y + 3, 3, DSTEEL); break; }
    case 'st_furn': case 'st_prop': { // studio prop placer: a builder's suction lifter (two cups on a bar)
      b.box(0, 6, 4, 30, 9, 7, metal(STEEL, .2)); for (const x of [0, 22]) { b.box(x, 0, 0, x + 8, 3, 11, BLK); b.box(x + 2, 3, 3, x + 6, 6, 8, DSTEEL); } b.box(10, 9, 4, 20, 14, 7, [222, 150, 52]); break; }
    case 'st_marker': { // studio marker placer: a survey stake with a coloured flag
      b.box(0, 0, 0, 2, 40, 2, wood([196, 162, 96])); for (let y = 0; y < 3; y++) b.box(-1 + y * .5, y, -1 + y * .5, 3 - y * .5, y + 1, 3 - y * .5, STEEL); b.box(2, 28, 0, 16, 38, 1, (x, y) => (x + y) % 6 < 3 ? [220, 70, 50] : [240, 200, 60]); b.box(2, 38, 0, 4, 40, 2, BLK); break; }
    case 'st_car': { // studio vehicle placer: a car key on a ring with a paper tag
      for (let a = 0; a < 28; a++) { const t = a / 28 * Math.PI * 2; b.box(Math.round(8 + Math.cos(t) * 7), 0, Math.round(8 + Math.sin(t) * 7), Math.round(8 + Math.cos(t) * 7) + 1, 1, Math.round(8 + Math.sin(t) * 7) + 1, STEEL); }
      b.box(13, 0, 6, 21, 3, 12, BLK); b.box(21, 1, 8, 34, 2, 10, metal(STEEL, .2)); for (const x of [24, 28, 31]) b.box(x, 1, 10, x + 2, 2, 11, metal(STEEL, .2));
      b.box(0, 0, 14, 4, 1, 26, [196, 162, 96]); b.box(-6, 0, 24, 6, 1, 34, [226, 214, 182]); b.box(-4, 1, 27, 4, 2, 28, [60, 60, 70]); b.box(-4, 1, 30, 2, 2, 31, [60, 60, 70]); break; }
    case 'st_inspect': { // studio inspector: a magnifying glass with a brass rim
      for (let a = 0; a < 40; a++) { const t = a / 40 * Math.PI * 2; b.box(Math.round(12 + Math.cos(t) * 10), 0, Math.round(12 + Math.sin(t) * 10), Math.round(12 + Math.cos(t) * 10) + 2, 3, Math.round(12 + Math.sin(t) * 10) + 2, BRASS); }
      b.box(5, 1, 5, 19, 2, 19, [150, 190, 200]); b.box(21, 0, 21, 34, 3, 25, BLK); break; }
    case 'st_decal': { // studio decal sprayer: dented spray can, red cap, nozzle
      for (let y = 0; y < 26; y++) for (let a = 0; a < 16; a++) { const t = a / 16 * Math.PI * 2, x = Math.round(5 + Math.cos(t) * 4.5), z = Math.round(5 + Math.sin(t) * 4.5); b.set(x, y, z, y > 3 && y < 21 ? (y % 6 < 2 ? CREAM : [64, 92, 120]) : metal(STEEL, .4)(x, y, z)); }
      b.box(1, 26, 1, 10, 30, 10, RED); b.box(4, 30, 4, 7, 32, 7, BLK); b.box(6, 30, 5, 9, 31, 6, BLK); b.box(2, 0, 2, 9, 1, 9, DSTEEL); break; }
    case 'crowbar': { const P = (x, y, z) => vn(x * .3, z * .3, y, 7) > .68 ? STEEL : RED; b.box(4, 0, 6, 46, 2, 8, P); for (let i = 0; i < 6; i++) b.box(44 + (i > 2 ? 2 : i), 0, 6 - i * 1.2, 46 + (i > 2 ? 2 : i), 2, 8 - i * 1.2, P); b.box(46, 0, -1, 48, 2, 2, P); b.box(0, 0, 7, 5, 2, 9, P); b.box(-2, 0, 8, 1, 2, 12, P); b.box(-3, 0, 11, -1, 2, 13, STEEL); break; }
    case 'machete': b.box(0, -1, 2, 11, 3, 7, BLK); b.set(3, 3, 4, STEEL); b.set(7, 3, 4, STEEL); b.box(11, -1, 1, 12, 3, 8, DSTEEL); for (let x = 12; x < 46; x++) { const w = x > 40 ? 46 - x : 6; b.box(x, 0, 2 + (x > 40 ? 6 - w : 0), x + 1, 1, 8, metal(STEEL, .35, 11)); b.set(x, 0, 2 + (x > 40 ? 6 - w : 0), EDGE); } b.box(30, 0, 5, 33, 1, 7, [110, 24, 18]); break;
    case 'knife': b.box(0, -1, 2, 9, 3, 6, BLK); for (let x = 1; x < 9; x += 2) b.box(x, -1, 2, x + 1, 3, 6, [56, 54, 52]); b.box(9, -1, 0, 10, 3, 8, DSTEEL); for (let x = 10; x < 26; x++) { const t = x > 21 ? x - 21 : 0; b.box(x, 0, 2 + t, x + 1, 1, 7, STEEL); b.set(x, 0, 2 + t, EDGE); if (x < 17 && x % 2) b.set(x, 0, 6, DSTEEL); } break;
    case 'fireaxe': b.box(0, 0, 6, 58, 3, 9, wood([196, 162, 96])); b.box(0, -1, 5, 6, 4, 10, BLK); b.box(48, -1, 0, 57, 4, 16, RED); b.box(47, -1, 14, 58, 4, 18, EDGE); for (let z = -8; z < 0; z++) { const w = Math.max(1, 4 + (z >> 1)); b.box(52 - (w >> 1), 0, z, 52 + (w + 1 >> 1), 3, z + 1, RED); } b.paint((x, y, z, c) => c === RED && h3(x, y, z, 4) < .1, STEEL); break;
    case 'bat': b.cylX(2, 4, x => 1.4 + Math.max(0, x - 18) * .07, 0, 50, wood([200, 170, 120])); b.cylX(2, 4, 2.2, 0, 2, BLK); b.cylX(2, 4, 1.8, 2, 12, (x, y, z) => mul([60, 60, 66], x % 2 ? 1 : .8)); for (let i = 0; i < 9; i++) { const x = 32 + i * 2, a = h3(i, 2, 3) * 6.28, r = 3 + Math.max(0, x - 18) * .07; for (let d = r; d < r + 3; d++) b.set(x, 2 + Math.cos(a) * d, 4 + Math.sin(a) * d, d > r + 1 ? EDGE : STEEL); } break;
    case 'beans': b.cylY(0, 0, 4.4, 0, 10, (x, y, z) => y < 1 || y > 8 ? STEEL : y > 3 && y < 7 && z > 0 ? [230, 216, 160] : [176, 64, 44]); b.cylY(0, 0, 3.4, 10, 11, mul(STEEL, 1.1)); b.set(1, 5, 4, [120, 80, 50]); b.set(-1, 5, 4, [120, 80, 50]); break;
    case 'water': b.cylY(0, 0, 2.6, 0, 14, (x, y, z) => y > 5 && y < 9 ? [230, 236, 240] : y < 11 ? [130, 180, 214, 1] : [170, 210, 230, 1]); b.cylY(0, 0, 1.6, 14, 16, [180, 214, 230, 1]); b.cylY(0, 0, 1.6, 16, 18, [40, 90, 170]); b.box(-1, 6, 2, 1, 8, 3, [40, 90, 170]); break;
    case 'soda': b.cylY(0, 0, 2.6, 0, 8, (x, y, z) => y < 1 || y > 6 ? STEEL : (y === 3 || y === 4) && x + z > -1 ? WHITE : [180, 40, 34]); b.cylY(0, 0, 2, 8, 9, mul(STEEL, 1.1)); b.set(0, 9, 1, DSTEEL); break;
    case 'bandage': b.cylX(3, 3, 3, 0, 6, (x, y, z) => mul(CREAM, (y + z) % 3 ? 1 : .9)); b.box(0, 0, 6, 6, 1, 12, CREAM); b.box(2, 0, 9, 4, 1, 11, [176, 52, 40]); b.cylX(3, 3, 1, -1, 7, [170, 150, 120]); break;
    case 'painkillers': b.cylY(0, 0, 2.4, 0, 8, (x, y, z) => y > 1 && y < 6 && x + z > -2 ? (y === 3 ? [60, 110, 180] : WHITE) : [176, 102, 40, 1]); b.cylY(0, 0, 2.7, 8, 10, (x, y, z) => (x + z) % 2 ? WHITE : mul(WHITE, .9)); b.set(-3, 0, 0, WHITE); b.set(-4, 0, 1, [214, 196, 150]); break;
    case 'antibiotics': b.box(0, 0, 0, 11, 3, 7, (x, y, z) => z === 6 && y > 0 && y < 2 ? [60, 140, 90] : y === 2 && x < 4 ? [60, 140, 90] : WHITE); b.box(3, 3, 1, 12, 4, 6, [196, 200, 204]); for (let x = 4; x < 11; x += 2) for (let z = 2; z < 6; z += 2) b.set(x, 4, z, [236, 236, 230]); b.set(6, 4, 4, [196, 200, 204]); break;
    case 'syringe': b.cylX(2, 2, 1.6, 0, 14, (x, y, z) => x > 4 && x < 12 && y < 2.5 ? [200, 220, 236, 1] : [222, 232, 236, 1]); b.box(0, 0, -1, 1, 4, 5, WHITE); b.cylX(2, 2, .9, -6, 0, WHITE); b.box(-7, 0, 0, -6, 4, 4, WHITE); b.box(14, 1, 1, 16, 3, 3, WHITE); b.box(16, 2, 2, 23, 2.6, 2.6, STEEL); for (let x = 4; x < 13; x += 2) b.set(x, 4, 2, [60, 60, 66]); break;
    case 'saline': b.box(0, 0, 0, 11, 16, 3, (x, y, z) => y < 10 && x > 0 && x < 10 ? [196, 214, 226] : [226, 232, 234]); b.box(2, 5, 3, 9, 11, 3.6, (x, y) => y === 9 ? [40, 90, 170] : WHITE); b.box(4, 16, 1, 7, 18, 2, [226, 232, 234]); b.box(5, 17, 1, 6, 18, 2, null); b.box(3, -3, 1, 4, 0, 2, WHITE); b.box(7, -2, 1, 8, 0, 2, [60, 110, 180]); break;
    case 'splint': b.box(0, 0, 0, 26, 1, 6, (x, y, z) => (x + z) % 7 === 0 ? [200, 96, 34] : [226, 116, 44]); b.box(0, 1, 0, 26, 2, 6, [60, 64, 120]); b.box(18, 2, 0, 26, 6, 6, [226, 116, 44]); b.cylX(4, 3, 2.2, 4, 10, (x, y, z) => mul(CREAM, (y + z) % 3 ? 1 : .9)); break;
    case 'gloves': b.box(0, 0, 0, 12, 6, 7, (x, y, z) => y === 5 && x > 2 && x < 10 && z > 1 && z < 6 ? [90, 120, 190] : z === 6 && y > 1 && y < 4 ? [70, 110, 190] : WHITE); b.box(4, 6, 2, 9, 8, 5, [120, 160, 226]); b.box(5, 8, 3, 6, 10, 4, [120, 160, 226]); b.box(7, 8, 3, 8, 9, 4, [120, 160, 226]); break;
    case 'scalpel': b.box(0, 0, 1, 15, 1, 3, (x, y, z) => x > 2 && x < 11 && x % 2 ? DSTEEL : STEEL); b.box(15, 0, 1.4, 17, 1, 2.6, DSTEEL); for (let x = 17; x < 24; x++) { const w = x < 21 ? 2 : 2 - (x - 20) * .5; b.box(x, 0, 1, x + 1, .6, 1 + Math.max(.5, w), metal(STEEL, .3, 5)); b.set(x, 0, 1, EDGE); } break;
    case 'medkit': b.box(0, 0, 0, 16, 6, 11, (x, y, z) => y === 0 ? mul(CREAM, .8) : CREAM); b.box(0, 3, 0, 16, 4, 11, mul(CREAM, .85)); b.box(6, 6, 2, 10, 7, 9, RED); b.box(3, 6, 4, 13, 7, 7, RED); b.box(5, 1, -1, 11, 3, 0, BLK); b.box(6, 7, 0, 10, 8, 1, BLK); b.set(6, 6, 0, BLK); b.set(9, 6, 0, BLK); break;
    case 'ammo': b.box(0, 0, 0, 9, 5, 6, (x, y, z) => y > 2 && z === 5 ? [230, 200, 80] : [70, 80, 70]); for (let x = 1; x < 9; x += 2) for (let z = 1; z < 5; z += 2) b.box(x, 5, z, x + 1, 7, z + 1, (x, y) => y > 5 ? COPPER : BRASS); break;
    case 'r357': b.box(0, 0, 0, 8, 4, 6, [50, 80, 130]); b.box(0, 2, 5, 8, 3, 6, WHITE); for (let x = 1; x < 8; x += 2) for (let z = 1; z < 5; z += 2) b.box(x, 4, z, x + 1, 6, z + 1, (x, y) => y > 4 ? [150, 150, 154] : BRASS); break;
    case 'shells': b.box(0, 0, 0, 10, 4, 7, [150, 40, 32]); b.box(0, 2, 6, 10, 3, 7, WHITE); for (let i = 0; i < 3; i++) b.cylX(5, 2 + i * 2.5, 1.2, 1 + i, 8 + i, (x) => x < 3 + i ? BRASS : [190, 44, 36]); break;
    case 'r308': b.box(0, 0, 0, 12, 4, 6, [60, 76, 52]); b.box(0, 1, 5, 12, 3, 6, [220, 200, 120]); for (let i = 0; i < 3; i++) b.cylX(5, 1.5 + i * 2, .9, 1, 11, (x) => x > 8 ? COPPER : BRASS); break;
    case 'r556': b.box(0, 0, 0, 16, 9, 8, mul(OLIVE, .9)); b.box(-1, 7, -1, 17, 10, 9, OLIVE); b.box(5, 10, 3, 11, 11, 5, BLK); b.box(1, 3, 8, 15, 5, 9, [210, 200, 120]); b.box(16, 6, 3, 17, 9, 5, STEEL); break;
    case 'arrow': case 'bolt': { const L = k === 'arrow' ? 42 : 24; for (let i = 0; i < 3; i++) { const z = i * 3; b.box(0, 0, z, L, 1, z + 1, k === 'arrow' ? PALE : [70, 70, 70]); b.box(L, 0, z - 1, L + 3, 1, z + 2, DSTEEL); b.set(L + 3, 0, z, EDGE); b.box(0, 1, z, 6, 2, z + 1, i === 1 ? WHITE : [190, 50, 40]); b.box(0, 0, z - 1, 6, 1, z, [190, 50, 40]); } break; }
    case 'fuel': b.box(0, 0, 0, 16, 20, 7, metal([70, 96, 60], .3)); b.box(0, 20, 0, 4, 22, 7, mul([70, 96, 60], .85)); b.box(4, 20, 3, 13, 23, 4, [70, 96, 60]); b.box(4, 21, 2, 13, 22, 5, [70, 96, 60]); b.box(13, 20, 0, 16, 24, 3, DSTEEL); b.box(14, 24, 1, 15, 25, 2, BLK); b.paint((x, y, z) => (z === 0 || z === 6) && (x === 4 || x === 11) && y > 3 && y < 17, mul([70, 96, 60], .78)); break;
    case 'rocket': b.cylX(3, 3, 3, 0, 30, (x) => x < 4 ? BLK : x > 22 ? [100, 104, 70] : OLIVE); b.cylX(3, 3, x => 3 - (x - 30) * .5, 30, 36, [100, 104, 70]); b.box(0, 3, -2, 4, 4, 9, DSTEEL); b.box(0, -1, 3, 4, 8, 4, DSTEEL); b.cylX(3, 3, 3.3, 20, 21, [220, 190, 60]); break;
    case 'flare': b.cylX(2, 2, 2, 0, 14, (x) => x > 11 ? [220, 210, 190] : x < 2 ? BLK : [200, 50, 36]); b.cylX(2, 2, 2.4, 2, 3, BRASS); break;
    case 'cloth': for (let i = 0; i < 3; i++) b.box(i, i * 2, i, 18 - i, i * 2 + 2, 14 - i, plaid([196, 182, 146], [120, 60, 50])); for (let x = 2; x < 18; x += 3) b.set(x, 0, 14, [180, 164, 130]); b.box(14, 0, 11, 17, 2, 14, [120, 46, 36]); break;
    case 'paint': b.cylY(0, 0, 5.5, 0, 10, (x, y, z) => y > 3 && y < 8 && z > -2 ? [220, 210, 180] : [150, 150, 152]); b.cylY(0, 0, 4.6, 10, 11, [180, 62, 46]); b.paint((x, y, z) => y > 5 && h3(x, 1, z, 3) < .25 && x * x + z * z > 18, [180, 62, 46]); for (let a = -5; a <= 5; a++) b.set(a, 13 - Math.round(a * a / 9), 0, DSTEEL); break;
    case 'sticks': { for (let i = 0; i < 6; i++) { const z0 = -6 + i * 2 + (h3(i, 3, 1) * 2 | 0), x0 = -11 + (h3(i, 3, 2) * 4 | 0), y0 = i % 2; b.box(x0, y0, z0, x0 + 18 + (h3(i, 3, 3) * 4 | 0), y0 + 1, z0 + 1, [96 - i * 5, 74 - i * 3, 50]); if (i % 3 === 0) b.box(x0 + 8, y0, z0 + 1, x0 + 9, y0 + 1, z0 + 3, [88, 68, 46]); } break; }
    case 'scrap': { const s = 4; for (let i = 0; i < 5; i++) { const x0 = (h3(i, s, 1) * 12 | 0) - 6, z0 = (h3(i, s, 2) * 12 | 0) - 6, w = 7 + (h3(i, s, 3) * 8 | 0), d = 5 + (h3(i, s, 4) * 6 | 0); b.box(x0, i, z0, x0 + w, i + 1, z0 + d, metal([132 - i * 8, 130 - i * 6, 126], .8, i + 2)); }
      b.cylX(4, -7, 1.3, -6, 12, metal(DSTEEL, .6, 9)); b.box(-2, 2, 4, 1, 6, 6, metal(STEEL, .9, 3)); break; }
    case 'dogfood': b.cylY(0, 0, 4.6, 0, 9, (x, y, z) => y < 1 || y > 7 ? STEEL : y > 2 && y < 6 && z > 0 ? [214, 186, 120] : [60, 100, 70]); b.cylY(0, 0, 3.6, 9, 10, mul(STEEL, 1.1)); b.set(0, 4, 5, [120, 70, 40]); b.set(1, 4, 5, [120, 70, 40]); b.set(-1, 5, 5, [120, 70, 40]); break;
    case 'catfood': b.cylY(0, 0, 4, 0, 4, (x, y, z) => y === 1 || y === 2 ? (z > 0 && x > -2 ? [230, 220, 200] : [120, 60, 140]) : STEEL); b.cylY(0, 0, 3, 4, 5, mul(STEEL, 1.12)); b.set(0, 5, 0, DSTEEL); break;
    case 'treats': b.box(0, 0, 0, 12, 14, 4, (x, y, z) => y > 11 ? [200, 60, 40] : y > 4 && y < 9 && z === 3 && x > 2 && x < 10 ? [240, 220, 160] : [210, 80, 50]); b.box(1, 14, 0, 11, 15, 4, [170, 50, 34]); b.box(4, 6, 4, 8, 8, 5, [150, 100, 50]); b.set(5, 7, 5, [150, 100, 50]); break;
    case 'venison': case 'gamemeat': case 'cookedmeat': { const L = k === 'gamemeat' ? 9 : 14, W = k === 'gamemeat' ? 6 : 9, ck = k === 'cookedmeat';
      for (let x = 0; x < L; x++) for (let z = 0; z < W; z++) { const e = Math.hypot((x - L / 2 + .5) / (L / 2), (z - W / 2 + .5) / (W / 2)); if (e > 1.05) continue; const hgt = e > .8 ? 2 : 3;
        for (let y = 0; y < hgt; y++) b.set(x, y, z, ck ? (y === hgt - 1 && (x + z) % 4 === 0 ? [70, 40, 22] : [140, 82, 44]) : e > .82 && y === hgt - 1 ? [234, 222, 200] : (x * 3 + z) % 7 === 0 && y === hgt - 1 ? [190, 70, 66] : y < hgt - 1 ? [130, 30, 30] : [160, 40, 40]); }
      if (k === 'gamemeat') { b.set(L, 1, 3, [236, 228, 210]); b.set(L + 1, 1, 3, [236, 228, 210]); } break; }
    case 'hide': case 'pelt': { const pelt = k === 'pelt', L = pelt ? 16 : 22, W = pelt ? 10 : 14, c = pelt ? [150, 120, 90] : [176, 136, 96];
      for (let x = 0; x < L; x++) for (let z = 0; z < W; z++) { const e = Math.hypot((x - L / 2 + .5) / (L / 2), (z - W / 2 + .5) / (W / 2)); const leg = (x < 3 || x > L - 4) && (z < 2 || z > W - 3); if (e > 1 && !leg) continue;
        b.set(x, 0, z, pelt ? mul(c, h3(x, 0, z, 4) < .3 ? .85 : 1) : (x + z) % 5 === 0 ? [196, 160, 118] : c); if (pelt && h3(x, 1, z, 5) < .35 && e < .9) b.set(x, 1, z, mul(c, 1.08)); }
      if (!pelt) { for (let z = 0; z < W; z++) for (let x = 0; x < 4; x++) if (b.has(x, 0, z)) b.set(x, 1, z, [150, 110, 76]); } else for (let x = L; x < L + 6; x++) { b.set(x, 0, 4, [130, 104, 80]); b.set(x, 0, 5, [130, 104, 80]); b.set(x, 1, 5, x > L + 3 ? [220, 214, 200] : [140, 112, 86]); } break; }
    case 'shovel': { b.box(0, 0, 3, 44, 3, 6, (x, y, z) => x % 9 === 0 ? [112, 76, 44] : [138, 96, 56]); b.box(-6, 0, 0, -4, 3, 9, [44, 42, 40]); b.box(-4, 0, 0, 0, 3, 2, [44, 42, 40]); b.box(-4, 0, 7, 0, 3, 9, [44, 42, 40]); /* D grip */
      b.box(42, 0, 2, 47, 3, 7, [96, 98, 104]); /* socket */ for (let x = 47; x < 64; x++) { const w = x < 58 ? 8 : Math.max(1, 8 - (x - 58) * 1.4); for (let z = Math.round(4.5 - w); z < Math.round(4.5 + w); z++) b.set(x, 1, z, (x + z) % 7 === 0 ? [118, 92, 70] : x > 60 ? [170, 172, 176] : [128, 130, 136]); } break; }
    case 'saw': { for (let x = 0; x < 30; x++) { const w = Math.round(9 - x * .17); for (let z = 0; z < w; z++) b.set(x + 8, 1, z, z === 0 && x % 2 ? [120, 122, 126] : (x + z) % 9 === 0 ? [176, 178, 182] : [158, 160, 166]); }
      b.box(0, 0, -1, 9, 4, 10, (x, y, z) => (x > 2 && x < 6 && z > 2 && z < 7) ? null : (x + z) % 5 === 0 ? [104, 64, 34] : [128, 80, 44]); b.set(8, 4, 7, [196, 170, 90]); b.set(8, 4, 3, [196, 170, 90]); break; }
    case 'hammer': b.box(0, 0, 0, 22, 3, 3, (x, y, z) => x < 7 ? [40, 38, 36] : (x + y) % 6 === 0 ? [104, 66, 36] : [130, 84, 46]); b.box(20, -2, -1, 24, 5, 4, [150, 152, 158]); b.box(24, 0, 0, 27, 3, 3, [130, 132, 138]); b.box(16, 1, 0, 20, 2, 3, [150, 152, 158]); b.set(15, 1, 1, [150, 152, 158]); break;
    case 'wrench': b.box(0, 0, 0, 22, 3, 3, (x, y, z) => x < 12 ? [170, 50, 40] : [140, 142, 148]); b.box(20, 0, -2, 26, 3, 5, [140, 142, 148]); b.box(24, 0, -2, 28, 3, 0, [150, 152, 158]); b.box(23, 0, 3, 29, 3, 5, [150, 152, 158]); b.box(18, 0, 3, 21, 3, 6, [120, 122, 126]); break;
    case 'lighter': b.box(0, 0, 0, 5, 9, 3, (x, y, z) => y > 6 ? [160, 162, 168] : [190, 50, 40]); b.set(1, 9, 1, [90, 90, 94]); b.set(3, 9, 1, [70, 70, 74]); break;
    case 'flashlight': { const Bd = [46, 48, 52]; b.cylX(3, 3, 2.3, 0, 17, (x, y, z) => x % 3 === 0 && x > 2 && x < 14 ? [30, 31, 34] : Bd); b.cylX(3, 3, x => 2.4 + Math.max(0, x - 17) * .35, 17, 23, [70, 72, 78]); b.cylX(3, 3, 3.9, 23, 25, [150, 152, 158]);
      b.cylX(3, 3, 3, 25, 26, (x, y, z) => Math.hypot(y - 3, z - 3) < 1.6 ? [255, 246, 200, 1] : [236, 226, 170, 1]); b.box(12, 5, 2, 15, 6, 4, [190, 60, 40]); b.cylX(3, 3, 1.4, -2, 0, [60, 62, 66]); break; }
    case 'radio': { // hand-crank emergency radio: rubber-armoured shell, speaker grille, backlit analogue dial with a red needle, tuning and volume knobs,
      // band switch, solar panel and carry handle on top, telescopic antenna, folding crank on the right, LED torch on the left end
      const SH = [188, 86, 36], RB = [44, 44, 46], FACE = [52, 52, 55], CHR = [176, 178, 182];
      b.box(0, 1, 0, 24, 14, 9, (x, y, z) => ((x < 2 || x > 21) && (y < 3 || y > 11)) || z === 0 && (x < 2 || x > 21) ? RB : (x * 7 + y * 3 + z) % 23 === 0 ? mul(SH, .9) : SH);
      b.box(1, 0, 1, 5, 1, 8, RB); b.box(19, 0, 1, 23, 1, 8, RB);
      b.box(2, 3, 8, 22, 12, 9, FACE); // recessed front panel
      for (let x = 3; x < 11; x++) for (let y = 4; y < 11; y++) b.set(x, y, 8, (x + y) % 2 ? [26, 26, 28] : [74, 74, 78]); // speaker grille
      b.box(12, 7, 8, 21, 11, 9, (x, y) => y === 10 && x % 2 === 0 ? [70, 52, 30] : [236, 212, 150, 1]); b.box(15, 7, 8, 16, 11, 9, [200, 36, 28, 1]); // dial window and needle
      b.box(11, 6, 8, 22, 7, 9, CHR); b.box(11, 11, 8, 22, 12, 9, CHR); // chrome trim around the dial
      b.set(12, 5, 8, [90, 220, 110, 1]); b.set(13, 5, 8, [60, 60, 62]); b.set(14, 5, 8, [60, 60, 62]); // band LEDs
      b.cylZ(19, 4, 1.6, 9, 11, (x, y, z) => x === 19 && y === 5 ? [230, 230, 226] : [30, 30, 32]); b.cylZ(16, 4, 1.2, 9, 10, (x, y, z) => x === 16 && y === 5 ? [230, 230, 226] : [36, 36, 38]); // tuning + volume
      b.box(3, 14, 2, 12, 15, 7, (x) => x % 3 === 0 ? [80, 90, 120] : [28, 36, 64]); // solar panel
      b.box(14, 14, 3, 15, 17, 6, RB); b.box(21, 14, 3, 22, 17, 6, RB); b.box(14, 17, 3, 22, 18, 6, RB); // carry handle
      b.box(1, 14, 0, 23, 15, 1, (x) => x % 6 === 0 ? [140, 142, 146] : CHR); b.box(23, 14, 0, 24, 15, 1, [60, 60, 62]); // telescopic antenna folded along the top
      b.cylX(5, 4, 1.5, 24, 25, RB); b.box(24, 5, 4, 25, 6, 9, [50, 50, 52]); b.box(25, 2, 8, 26, 6, 9, [200, 60, 40]); // crank hub, arm and handle
      b.box(-1, 5, 2, 0, 11, 7, CHR); b.box(-2, 6, 3, -1, 10, 6, [250, 246, 220, 1]); // LED torch end
      b.box(3, 2, 8, 6, 3, 9, [90, 90, 94]); b.set(20, 2, 8, [170, 40, 30]); break; }
    case 'sewkit': b.box(0, 0, 0, 14, 3, 9, (x, y, z) => y === 2 && x > 1 && x < 12 && z > 1 && z < 7 ? [170, 140, 100] : [120, 86, 60]); b.box(3, 3, 2, 6, 6, 5, [180, 40, 40]); b.box(8, 3, 3, 11, 6, 6, [60, 80, 150]); for (let x = 2; x < 12; x++) b.set(x, 3, 7, [200, 200, 206]); break;
    case 'antler': { const A = [196, 176, 136], T = [232, 222, 196]; b.box(0, 0, 3, 3, 3, 6, [120, 100, 76]); for (let x = 2; x < 20; x++) { const y = Math.round(1 + x * .25), z = Math.round(4 - Math.sin(x * .2) * 2); b.set(x, y, z, x > 17 ? T : A); b.set(x, y - 1, z, A); }
      for (const x0 of [7, 11, 15]) { const y0 = Math.round(1 + x0 * .25), z0 = Math.round(4 - Math.sin(x0 * .2) * 2); for (let k = 1; k <= 5; k++) b.set(x0 + (k > 3 ? 1 : 0), y0 + k, z0, k > 3 ? T : A); } break; }
    case 'collar': for (let x = -7; x <= 7; x++) for (let z = -7; z <= 7; z++) { const d = Math.hypot(x, z); if (d > 5.6 && d < 7.6) { b.set(x, 0, z, [112, 66, 34]); b.set(x, 1, z, [112, 66, 34]); } } b.box(-1, 0, 7, 2, 2, 9, [200, 170, 80]); b.box(-1, -2, 9, 2, 1, 10, [214, 184, 70]); for (const x of [-4, 0, 4]) b.set(x, 2, -7, [200, 190, 160]); break;
    case 'harness': { const O = [82, 88, 60]; b.box(-9, 0, 0, 9, 3, 16, camo(O)); b.box(-9, 0, 4, 9, 4, 6, mul(O, .8)); b.box(-9, 0, 11, 9, 4, 13, mul(O, .8)); b.box(-3, 3, 6, 3, 4, 11, BLK); b.box(-2, 4, 7, 2, 6, 8, BLK); b.box(-2, 4, 10, 2, 6, 11, BLK); b.box(-2, 6, 7, 2, 7, 11, BLK); b.box(-12, 0, 2, -9, 2, 4, BLK); b.box(9, 0, 2, 12, 2, 4, BLK); b.box(-12, 0, 13, -9, 2, 15, BLK); b.box(9, 0, 13, 12, 2, 15, BLK); for (const x of [-7, 5]) b.box(x, 3, 1, x + 3, 4, 3, [190, 190, 120]); break; }
    case 'dogbags': { const Cb = [124, 98, 64]; b.box(-4, 0, 0, 4, 2, 12, [70, 52, 34]); for (const sx of [-1, 1]) { const x0 = sx < 0 ? -13 : 4; b.box(x0, 0, 1, x0 + 9, 6, 11, Cb); b.box(x0, 6, 1, x0 + 9, 7, 11, mul(Cb, .8)); b.box(x0 + 3, 2, 11, x0 + 6, 6, 12, [70, 52, 34]); b.set(x0 + 4, 4, 12, [200, 180, 90]); } break; }
    default: { const it = hint; if (it?.slot) return wearModel(k, it.slot, it.col || [120, 104, 80], 1); b.box(-5, 0, -5, 5, 8, 5, [150, 140, 120]); }
  }
  return b; }

// ---- mesh, world object and icon ----
function toGeo(b, k) { let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const key of b.v.keys()) { const p = key.split(',').map(Number); for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); } }
  const nx = mx[0] - mn[0] + 1, ny = mx[1] - mn[1] + 1, nz = mx[2] - mn[2] + 1, sd = k.length * 13 + k.charCodeAt(0);
  const fn = (x, y, z) => { const c = b.v.get((x + mn[0]) + ',' + (y + mn[1]) + ',' + (z + mn[2])); if (!c) return null; if (c[3] === 1 || c[3] === 2) return c; const j = .93 + h3(x, y, z, sd) * .13; return [c[0] * j, c[1] * j, c[2] * j]; };
  return voxGeo(nx, ny, nz, IS, fn, nx * IS / 2, 0, nz * IS / 2); }
const geoCache = new Map();
export const hasItemModel = k => typeof k === 'string';
// returns an Object3D resting on y = 0, centred on x/z, at real size (world code scales by WI_SCALE)
EXT.radio = () => { const o = itemObject('radio'); o.scale.setScalar(WI_SCALE); return o; };
export function itemObject(k, hint) { const g = new THREE.Group();
  if (GUN_MODELS[k]) { const m = gunMesh(k); m.rotation.z = Math.PI / 2; m.rotation.y = Math.PI / 2; g.add(m); }
  else { if (!geoCache.has(k)) geoCache.set(k, toGeo(itemModel(k, hint), k)); const m = new THREE.Mesh(geoCache.get(k), MATS); m.castShadow = true; m.receiveShadow = true; g.add(m); }
  g.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(g), c = bb.getCenter(new THREE.Vector3()); for (const ch of g.children) ch.position.sub(new THREE.Vector3(c.x, bb.min.y, c.z));
  const out = new THREE.Group(); out.add(g); out.userData.size = bb.getSize(new THREE.Vector3()); return out; }

// icon renderer: one small offscreen WebGL canvas, 3/4 view from above, soft key light, dark outline
let IR = null;
function iconRig() { if (IR) return IR; const cv = document.createElement('canvas'); cv.width = cv.height = 192;
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0, 0);
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xe8e4dc, 0x4a4640, 1.5)); const d = new THREE.DirectionalLight(0xfff4e4, 2.2); d.position.set(-2, 4, 3); sc.add(d); const d2 = new THREE.DirectionalLight(0xa8c0e0, .6); d2.position.set(3, 1, -2); sc.add(d2);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 50); const fill = new THREE.DirectionalLight(0xfff0e0, .9); fill.position.set(0, .4, 1); cam.add(fill); sc.add(cam); IR = { r, sc, cam, cv }; return IR; }
// view: 'side' for guns (muzzle right), otherwise picked from the model's shape
export function renderIcon(obj, size = 64, view) { const { r, sc, cam, cv } = iconRig(); const sz = obj.userData.size || new THREE.Vector3(1, 1, 1);
  const holder = new THREE.Group(); holder.add(obj); sc.add(holder);
  let el, az; if (view === 'side') { holder.rotation.x = -Math.PI / 2; el = .15; az = Math.PI - .2; if (sz.x > sz.y * 2.4) { holder.updateMatrix(); const d0 = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); holder.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(d0, .5)); } } // gun lies on its side: stand it back up for a profile view
  else { const flat = sz.y < Math.max(sz.x, sz.z) * .35, long = sz.x > sz.z * 2.6; el = flat ? .95 : .42; az = .5; if (long) { holder.rotation.y = az + .8; el = Math.max(el, .7); } }
  holder.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(holder, true), ctr = bb.getCenter(new THREE.Vector3());
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); cam.position.copy(ctr).addScaledVector(dir, 10); cam.up.set(0, 1, 0); cam.lookAt(ctr); cam.updateMatrixWorld(true);
  let ext = 0; const v = new THREE.Vector3(); for (let i = 0; i < 8; i++) { v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(cam.matrixWorldInverse); ext = Math.max(ext, Math.abs(v.x), Math.abs(v.y)); }
  ext *= 1.06; cam.left = -ext; cam.right = ext; cam.top = ext; cam.bottom = -ext; cam.updateProjectionMatrix();
  cam.children[0].intensity = view === 'side' ? 2.2 : .9; r.render(sc, cam); sc.remove(holder);
  const out = document.createElement('canvas'); out.width = out.height = size; const g = out.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  // outline: draw the silhouette darkened in 8 directions, then the image on top
  const sil = document.createElement('canvas'); sil.width = sil.height = size; const sg = sil.getContext('2d'); sg.drawImage(cv, 0, 0, size, size); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = 'rgba(10,9,8,.85)'; sg.fillRect(0, 0, size, size);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) g.drawImage(sil, dx, dy);
  g.drawImage(cv, 0, 0, size, size); return out; }
// base colour of a wearable from the character options it applies (same palette the character uses)
export function wearCol(look, CHAR) { const cc = look.topCol ?? look.pantsCol ?? look.hatCol ?? look.neckCol; if (cc === undefined) return [120, 104, 80];
  return look.neckCol !== undefined && look.topCol === undefined && look.hatCol === undefined && look.pantsCol === undefined ? CHAR.neckCol[cc] : CHAR.cloth[cc]; }
