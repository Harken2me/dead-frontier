// The infected: voxel models built per body part (head, body, arms, legs) so dismemberment keeps working.
// Looks follow Lucas's "Infected design reference" sheets: blocky heads with glowing eyes, torn clothes,
// blood and decay, plus environmental / job variants. 1 voxel = 4 cm.
import * as THREE from 'three';
import { voxGeo } from './props.js';

const h3 = (x, y, z, s = 0) => { let h = (x * 374761393 + y * 1103515245 + z * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
function vn(x, y, z, s) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = sm(x - xi), fy = sm(y - yi), fz = sm(z - zi); let r = 0;
  for (let k = 0; k < 8; k++) { const dx = k & 1, dy = k >> 1 & 1, dz = k >> 2 & 1; r += h3(xi + dx, yi + dy, zi + dz, s) * (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz); } return r; }
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const S = .04;

const glow = new THREE.MeshBasicMaterial({ vertexColors: true }); glow.color.setScalar(2.2);
export const ZMATS = [new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, metalness: .02 }),
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .15, metalness: .1, transparent: true, opacity: .78 }), glow];

// behaviour per type: hp, walk speed, damage multiplier, size, body armour, head armour, sight multiplier
export const ZTYPES = {
  walker: { label: 'Walker', hp: 70, speed: 1.35, dmg: 1, sc: 1 },
  runner: { label: 'Runner', hp: 45, speed: 3.4, dmg: 1, sc: .98 },
  crawler: { label: 'Crawler', hp: 55, speed: 1.6, dmg: .9, sc: 1 },
  brute: { label: 'Brute', hp: 300, speed: 1.15, dmg: 2.3, sc: 1.32, body: 'heavy' },
  armored: { label: 'Armored infected', body: 'heavy', hp: 150, speed: 1.25, dmg: 1.2, sc: 1.02, armor: .55, headArmor: .6 },
  bloater: { label: 'Bloater', hp: 110, speed: .9, dmg: 1, sc: 1.16, body: 'bloat' },
  screamer: { label: 'Screamer', hp: 50, speed: 1.9, dmg: .8, sc: .97, body: 'thin' },
  stalker: { label: 'Stalker', hp: 85, speed: 2.1, dmg: 1.3, sc: 1, sight: 1.5 },
  overgrown: { label: 'Overgrown', hp: 160, speed: 1.1, dmg: 1.3, sc: 1.05 },
  burned: { label: 'Burned', hp: 75, speed: 2.5, dmg: 1.3, sc: 1 },
  frozen: { label: 'Frozen', hp: 170, speed: .95, dmg: 1.1, sc: 1.02, armor: .2 },
  hazmat: { label: 'Hazmat infected', hp: 120, speed: 1.25, dmg: 1, sc: 1.02, armor: .3, headArmor: .3 },
  tank: { label: 'Tank', hp: 900, speed: 1.0, dmg: 3.4, sc: 1.42, armor: .4, headArmor: .25, body: 'tank' },
  spitter: { label: 'Spitter', hp: 60, speed: 1.5, dmg: .8, sc: .98, body: 'thin' },
  swimmer: { label: 'Swimmer', hp: 80, speed: 1.9, dmg: 1.1, sc: 1 },
  nested: { label: 'Nested', hp: 220, speed: 1.0, dmg: 1.4, sc: 1.1 },
  alpha: { label: 'Alpha', hp: 420, speed: 1.7, dmg: 2, sc: 1.22, body: 'heavy', sight: 1.4 },
  mutated: { label: 'Mutated', hp: 200, speed: 1.6, dmg: 1.8, sc: 1.08, body: 'mutant' },
  dormant: { label: 'Dormant', hp: 70, speed: 1.35, dmg: 1.1, sc: 1 },
};

// clothing sets for ordinary infected (Lucas's "body type variants" row)
const CIV = [[[92, 70, 50], [60, 74, 98]], [[96, 100, 70], [54, 50, 46]], [[130, 46, 40], [70, 80, 104]], [[110, 110, 112], [46, 50, 60]], [[150, 132, 96], [84, 66, 48]], [[70, 84, 104], [90, 80, 64]], [[160, 150, 130], [58, 70, 96]], [[60, 66, 52], [96, 84, 66]]];
export const OUTFITS = ['civilian', 'flannel', 'hoodie', 'worker', 'doctor', 'firefighter', 'soldier', 'prisoner'];
// hospital outfits (not rolled for ordinary street infected; hospital spawns and remains ask for them)
export const HOSP_OUTFITS = ['patient', 'nurse', 'surgeon', 'security'];
const BODIES = { avg: { lw: 7, lh: 20, bw: 15, bh: 18, bd: 8, aw: 5, ah: 18 }, thin: { lw: 6, lh: 20, bw: 13, bh: 18, bd: 6, aw: 4, ah: 18 },
  heavy: { lw: 8, lh: 19, bw: 18, bh: 19, bd: 10, aw: 6, ah: 18 }, tank: { lw: 9, lh: 19, bw: 21, bh: 20, bd: 12, aw: 8, ah: 19 }, emaciated: { lw: 5, lh: 20, bw: 12, bh: 18, bd: 6, aw: 4, ah: 18 }, mutant: { lw: 7, lh: 20, bw: 15, bh: 18, bd: 9, aw: 5, ah: 18, awR: 8, ahR: 25 }, bloat: { lw: 8, lh: 19, bw: 17, bh: 18, bd: 9, aw: 6, ah: 17 } };
const HW = 13, FO = 1; // head size; FO shifts the 11-voxel face layout to the centre
const FONT = { P: ['111', '101', '111', '100', '100'], O: ['111', '101', '101', '101', '111'], L: ['100', '100', '100', '100', '111'], I: ['010', '010', '010', '010', '010'], C: ['111', '100', '100', '100', '111'], E: ['111', '100', '110', '100', '111'] };

// a full look description from a type + seed
export function zLook(type, seed, opts = {}) { const r = k => h3(seed, k, 77); const T = ZTYPES[type] || ZTYPES.walker;
  let outfit = opts.outfit || (type === 'walker' || type === 'runner' || type === 'crawler' || type === 'stalker' || type === 'screamer' ? (r(1) < .55 ? 'civilian' : OUTFITS[1 + Math.floor(r(2) * 7)]) : type);
  if (type === 'stalker') outfit = 'hood'; if (type === 'screamer' && r(9) < .7) outfit = 'civilian'; if (type === 'dormant' || type === 'spitter') outfit = r(1) < .6 ? 'civilian' : OUTFITS[1 + Math.floor(r(2) * 7)]; if (type === 'swimmer') outfit = r(1) < .7 ? 'civilian' : 'flannel';
  const body = T.body || opts.body || (r(3) < .1 ? 'emaciated' : r(3) < .22 ? 'thin' : r(3) > .88 ? 'heavy' : 'avg'); const skel = opts.skel ?? (type === 'walker' && r(12) < .07);
  const heads = ['normal', 'normal', 'decayed', 'skull', 'eyeless', 'partial']; const head = opts.head || heads[Math.floor(r(4) * heads.length)];
  const civ = CIV[Math.floor(r(5) * CIV.length)];
  return { type, seed, outfit, body, head, shirt: civ[0], pants: civ[1], hair: r(6) < .6 || type === 'screamer' ? [[40, 32, 26], [70, 50, 34], [110, 84, 56], [24, 22, 22]][Math.floor(r(7) * 4)] : null, longHair: type === 'screamer' || type === 'swimmer' || r(8) < .15, tank: type === 'runner' && r(10) < .5, skel, veins: r(13) < .35 || type === 'mutated' || type === 'alpha' };
}

// colour helpers
function skinCol(L, x, y, z, s) { const t = L.type;
  if (t === 'burned') { const c = vn(x * .4, y * .4, z * .4, s); const crack = Math.abs(vn(x * .25, y * .25, z * .25, s + 3) - .5) < .045; if (crack) return [255, 120 + h3(x, y, z, s) * 60, 30, 2]; return c > .62 ? [92, 40, 26] : mul([40, 30, 26], .8 + h3(x, y, z, s) * .4); }
  if (t === 'frozen') { const c = vn(x * .3, y * .3, z * .3, s); return c > .6 ? [226, 236, 244] : mix([170, 190, 204], [120, 140, 160], h3(x, y, z, s) * .5); }
  if (L.skel) { const fl = vn(x * .3, y * .3, z * .3, s + 50); return fl > .62 ? mix([110, 58, 44], [70, 40, 32], h3(x, y, z, s)) : mul([206, 192, 160], .82 + h3(x, y, z, s) * .22); }
  let c = mix([172, 156, 140], [120, 122, 104], vn(x * .22, y * .22, z * .22, s) * .9); c = mul(c, .84 + h3(x, y, z, s) * .26);
  if (t === 'swimmer') c = mix(mix(c, [70, 86, 76], .6), [40, 60, 44], vn(x * .3, y * .3, z * .3, s + 7) > .6 ? .6 : 0);
  if (t === 'spitter') c = mix(c, [150, 160, 90], .35);
  if (t === 'nested') c = mix(c, [90, 96, 50], vn(x * .2, y * .2, z * .2, s + 4) > .4 ? .7 : .3);
  if (t === 'alpha' || t === 'mutated') c = mix(c, [130, 60, 48], .35);
  if (t === 'tank') c = mix(c, [140, 120, 100], .3);
  if (L.body === 'emaciated') c = mix(c, [150, 136, 100], .3);
  { const cx = x >> 2, cy = y >> 2, cz = z >> 2; if (h3(cx, cy, cz, s + 70) < .035) { const r = ((x & 3) - 1.5) ** 2 + ((y & 3) - 1.5) ** 2 + ((z & 3) - 1.5) ** 2; if (r > 1.2 && r < 3.6) c = [96, 18, 14]; } } // bite marks
  if (L.veins && Math.abs(vn(x * .45, y * .45, z * .45, s + 60) - .5) < .03) c = mix(c, [70, 40, 70], .7);
  const b = vn(x * .3 + 9, y * .3, z * .3, s + 1); if (b > .74) c = mix(c, [120, 30, 24], Math.min(1, (b - .74) * 6)); else if (b < .2) c = mix(c, [96, 78, 84], .5);
  if (t === 'overgrown') c = mix(c, [96, 104, 56], vn(x * .2, y * .2, z * .2, s + 4) > .5 ? .6 : .15);
  if (h3(x, y, z, s + 77) < .02) c = mul(c, .78); // grit
  if (t === 'bloater') c = mix(c, [168, 150, 110], .25);
  return c; }
function clothCol(base, x, y, z, s, o = {}) { let c = mul(base, .86 + h3(x, y, z, s) * .2 + (vn(x * .3, y * .3, z * .3, s + 2) - .5) * .25);
  if (o.plaid) { const a = ((x + z) >> 1) % 4 === 0, b = (y >> 1) % 4 === 0; if (a || b) c = mul(c, a && b ? .55 : .75); }
  if (o.camo) { const n = vn(x * .25, y * .25, z * .25, s + 6); c = n > .62 ? [60, 58, 40] : n < .35 ? [120, 108, 76] : c; }
  const bl = vn(x * .35, y * .35, z * .35, s + 8); if (bl > .76) c = mix(c, [100, 22, 18], Math.min(.9, (bl - .76) * 6)); else if (bl < .16) c = mix(c, [70, 58, 44], .45);
  return c; }
const torn = (x, y, z, s, k = .74) => vn(x * .3 + 3, y * .3, z * .3, s + 11) > k;

// ---- parts ----
const isOrd = t => t === 'walker' || t === 'runner' || t === 'crawler' || t === 'dormant' || t === 'swimmer' || t === 'spitter';
const BONE = [214, 204, 176], ICE = [220, 236, 246, 1], CAP = [[196, 120, 70], [176, 96, 60], [204, 140, 84]], STALK = [214, 196, 162];
// chunky surface: pits in the outer layer and lumps proud of it, so parts read as rough voxel sculpts, not boxes
function rough(core, x, y, z, W, H, D, s, inC, k = 1) {
  if (inC) { const surf = x === 0 || y === 0 || z === 0 || x === W - 1 || y === H - 1 || z === D - 1; const c = core(x, y, z); if (surf && c && c[3] !== 2 && c[3] !== 1 && h3(x, y, z, s + 91) < .014 * k) return null; return c; }
  const ox = x < 0 ? -x : x >= W ? x - W + 1 : 0, oy = y < 0 ? -y : y >= H ? y - H + 1 : 0, oz = z < 0 ? -z : z >= D ? z - D + 1 : 0;
  if (ox + oy + oz !== 1 || y < 0) return null; if (vn(x * .5, y * .5, z * .5, s + 93) < 1 - .14 * k) return null;
  const c = core(Math.min(W - 1, Math.max(0, x)), Math.min(H - 1, Math.max(0, y)), Math.min(D - 1, Math.max(0, z))); return c && !c[3] ? mul(c, .92) : null; }
// mushroom clusters standing on a surface at height `base`, anchors spread by hash
function shroom(x, y, z, base, W, D, s, dens, big) { for (let a = 0; a < dens; a++) { const ax = Math.floor(h3(a, 1, 2, s) * W), az = Math.floor(h3(a, 3, 4, s) * D), hgt = 1 + Math.floor(h3(a, 5, 6, s) * (big ? 4 : 2)), r = 1 + (h3(a, 7, 8, s) < (big ? .6 : .3) ? 1 : 0);
    const dy = y - base; if (dy < 0 || dy > hgt + 1) continue; const d2 = (x - ax) ** 2 + (z - az) ** 2;
    if (dy <= hgt && d2 === 0) return STALK; if (dy === hgt + 1 && d2 <= r * r + (r > 1 ? 1 : 0)) return mul(CAP[a % 3], .9 + h3(x, y, z, s) * .2); if (dy === hgt && d2 <= r * r && d2 > 0 && r > 1) return mul(CAP[a % 3], .75); } return null; }

function buildHead(L) { const s = L.seed, t = L.type, H = HW, pad = 3, top = t === 'overgrown' || t === 'nested' ? 9 : 6; const nx = H + pad * 2, ny = H + top, nz = H + pad * 2;
  const helmet = t === 'armored' || t === 'hazmat' || isOrd(t) && ['worker', 'firefighter', 'soldier'].includes(L.outfit);
  const core = (x, y, z) => { const face = z === 0, side = x === 0 || x === H - 1, fx = x - FO, fy = y - FO;
    if (helmet && (t === 'armored' || t === 'hazmat') && y > 9) return null;
    if (L.outfit === 'surgeon' && !L.skel) { if (y >= H - 3 && vn(x * .4, y * .4, z * .4, s + 21) < .8) return clothCol([84, 132, 104], x, y, z, s); if (face && fy >= 1 && fy <= 4 && fx >= 0 && fx <= 10) return clothCol([150, 196, 176], x, y, z, s); if (side && y === FO + 4 && z < 4) return [210, 214, 206]; }
    if (L.hair && t !== 'burned' && t !== 'hazmat' && !L.skel && (y >= H - 2 || (z >= H - 3 && y >= 3) || (side && y >= H - 5 && z > 2)) && !(face && y < H - 1) && vn(x * .5, y * .5, z * .5, s + 20) > (L.head === 'decayed' ? .5 : .28)) return mul(L.hair, .78 + h3(x, y, z, s) * .34);
    if (face) { const skull = L.head === 'skull' || L.skel, sock = (fx >= 1 && fx <= 4 || fx >= 6 && fx <= 9) && fy >= 5 && fy <= 7, pupil = (fx === 2 || fx === 3 || fx === 7 || fx === 8) && fy === 6;
      if (sock) { if (t === 'hazmat') return null; if (pupil && L.head !== 'eyeless' && !L.dead && !(skull && fx > 5 && !L.skel)) return fx === 2 || fx === 8 ? [255, 214, 170, 2] : [255, 244, 220, 2]; return fy === 7 && (fx === 1 || fx === 9) ? mul(skinCol(L, x, y, z, s), .5) : L.skel ? [40, 34, 28] : [28, 14, 12]; }
      if (fx === 5 && (fy === 4 || fy === 5)) return [52, 24, 20];
      const big = t === 'screamer' || t === 'alpha', mo = big ? 5 : t === 'spitter' || t === 'mutated' ? 4 : 3, my0 = 4 - mo, mx0 = big ? 1 : 2, mx1 = big ? 9 : 8;
      if (fy >= my0 && fy <= 3 && fx >= mx0 && fx <= mx1) { if ((fx === mx0 || fx === mx1) && (fy === my0 || fy === 3)) return mix(skinCol(L, x, y, z, s), [120, 24, 18], .6);
        if (fy === 3 && fx > mx0 && fx < mx1 && fx !== 5 && h3(fx, 3, 9, s) < .8) return mul([206, 192, 150], .85 + h3(fx, fy, 2, s) * .2); if (fy === my0 && (fx === 4 || fx === 6 || big && fx === 3)) return [196, 182, 140];
        return t === 'spitter' && fy <= my0 + 1 ? [170, 186, 60] : fy === my0 + 1 ? [70, 8, 8] : [30, 4, 4]; }
      if (fy < my0 && fx >= 2 && fx <= 8 && h3(fx, fy, 1, s) < .65) return t === 'spitter' ? [170, 184, 64] : [104, 16, 12];
      if ((fx === 1 || fx === 9) && fy <= 4 && h3(fx, fy, 3, s) < .5) return [96, 20, 16]; }
    if (L.skel || (L.head === 'skull' && x >= 7 && vn(x * .4, y * .4, z * .4, s + 30) > .4)) return mul(BONE, .82 + h3(x, y, z, s) * .22);
    if (L.head === 'partial' && y <= 4 && (x <= 4 || z <= 2) && h3(x, y, z, s) < .7) return h3(x, y, z, s + 1) < .5 ? [208, 196, 168] : [120, 24, 20];
    let c = skinCol(L, x, y, z, s); if (L.head === 'decayed') c = mix(c, [70, 52, 40], vn(x * .4, y * .4, z * .4, s + 40) > .45 ? .6 : .1);
    if ((t === 'overgrown' || t === 'nested') && h3(x, y, z, s + 9) < .12) return mix(CAP[0], STALK, h3(x, y, z, s));
    return c; };
  const fn = (gx, gy, gz) => { const x = gx - pad, y = gy, z = gz - pad; const inC = x >= 0 && x < H && y >= 0 && y < H && z >= 0 && z < H;
    if (helmet) { const shell = x >= -1 && x <= H && z >= -1 && z <= H && y >= 5 && y <= H;
      if (shell && (!inC || y === H - 1)) {
        if (t === 'armored') { if (z === -1 && y >= 4 && y <= 9 && x >= 0 && x < H) return [70, 84, 96, 1]; return clothCol([34, 36, 42], x, y, z, s); }
        if (t === 'hazmat') { if (z === -1 && y >= 4 && y <= 9 && x >= 1 && x < H - 1) return [26, 30, 32, 1]; return clothCol([206, 170, 40], x, y, z, s); }
        if (L.outfit === 'worker') return y === 6 && (z === -1 || z === H) ? [230, 200, 60] : [226, 186, 40];
        if (L.outfit === 'firefighter') return y === 8 ? [220, 200, 60] : y === 5 && (z === -1 || z === H) ? [30, 28, 26] : [40, 36, 32];
        if (L.outfit === 'soldier') return clothCol([92, 96, 66], x, y, z, s, { camo: 1 }); } }
    if (t === 'hazmat' && z === -1 && y >= 0 && y <= 3 && x >= 3 && x < H - 3) return x === 3 || x === H - 4 ? [200, 170, 50] : [40, 42, 44];
    if (t === 'hazmat' && (z === -1 || z === -2) && y === 1 && (x === 2 || x === H - 3)) return [210, 176, 40];
    if (t === 'stalker' && !inC && x >= -1 && x <= H && z >= 0 && z <= H && y >= 2 && y <= H) return clothCol([40, 36, 34], x, y, z, s);
    if ((t === 'overgrown' || t === 'nested') && y >= H) return shroom(x, y, z, H, H, H, s, t === 'nested' ? 7 : 4, t === 'nested');
    if (t === 'frozen' && !inC && y >= 0 && y < H && (x === -1 || x === H || z === H || z === -1 && (x < 2 || x > H - 3)) && h3(x, z, 3, s) < .35 && y > H - 3 - Math.floor(h3(x, z, 5, s) * 9)) return ICE;
    if (t === 'swimmer' && !inC && y >= 0 && y < H && (x === -1 || x === H || z === H || z === -1 && (x < 4 || x > H - 4)) && h3(x, z, 9, s) < .6 && y > H - 3 - Math.floor(h3(x, z, 4, s) * 12)) return mul([30, 40, 30], .8 + h3(x, y, z, s) * .4);
    if (!inC && L.longHair && L.hair && y >= 0 && y < H && (x === -1 || x === H || z === H) && z > 1 && y > H - 2 - Math.floor(h3(x, z, 6, s) * 12)) return mul(L.hair, .8 + h3(x, y, z, s) * .3);
    if (t === 'alpha' && !inC && y >= H && y < H + 3 && (x === 2 || x === H - 3 || x === 6) && z === 6 && y < H + (x === 6 ? 3 : 2)) return BONE;
    if (helmet && (t === 'armored' || t === 'hazmat') && !inC && y > 4) return null;
    if (z === -1 && t !== 'hazmat' && t !== 'armored') { const fx = x - FO, fy = y - FO;
      if (fy === 8 && fx >= 1 && fx <= 9 && fx !== 5 && !L.skel) return mul(skinCol(L, x, y, z, s), .78);
      if (fy === 5 && fx === 5) return mul(skinCol(L, x, y, z, s), .85);
      if (fy <= 0 && fy >= -1 && fx >= 3 && fx <= 7 && y >= 0) return fy === 0 && h3(fx, 0, 5, s) < .5 ? [100, 16, 12] : mix(skinCol(L, x, y, z, s), [110, 24, 18], .4); }
    return rough(core, x, y, z, H, H, H, s, inC, t === 'mutated' ? 2.5 : 1); };
  return voxGeo(nx, ny, nz, S, fn, (pad + H / 2) * S, 0, (pad + H / 2) * S); }

function topCol(L, x, y, z, D, s) { // shirt / jacket colour on the body or arm, null = skin shows
  const o = L.outfit, t = L.type;
  if (t === 'burned') return h3(x, y, z, s) < .35 ? clothCol([50, 40, 34], x, y, z, s) : null;
  if (t === 'frozen') return clothCol([170, 182, 196], x, y, z, s);
  if (t === 'hazmat') return clothCol([208, 172, 42], x, y, z, s);
  if (t === 'armored') return clothCol([30, 32, 38], x, y, z, s);
  if (t === 'brute' || t === 'tank') return torn(x, y, z, s, .48) ? null : clothCol([120, 110, 92], x, y, z, s);
  if (t === 'alpha') return torn(x, y, z, s, .58) ? null : clothCol([70, 56, 44], x, y, z, s);
  if (t === 'mutated') return torn(x, y, z, s, .66) ? null : clothCol([110, 96, 80], x, y, z, s);
  if (t === 'bloater') return D.part === 'body' && (z < 4 || y < 4) ? null : torn(x, y, z, s, .62) ? null : clothCol([150, 140, 120], x, y, z, s);
  if (t === 'overgrown' || t === 'nested') return clothCol(vn(x * .2, y * .2, z * .2, s) > .5 ? [80, 86, 50] : [96, 80, 56], x, y, z, s);
  if (L.skel) return torn(x, y, z, s, .5) ? null : clothCol(L.shirt, x, y, z, s);
  if (torn(x, y, z, s)) return null;
  let c;
  if (o === 'flannel') c = clothCol([140, 44, 36], x, y, z, s, { plaid: 1 });
  else if (o === 'hoodie' || o === 'hood') c = clothCol(o === 'hood' ? [44, 40, 38] : [104, 104, 108], x, y, z, s);
  else if (o === 'worker') c = clothCol([96, 84, 64], x, y, z, s);
  else if (o === 'doctor') c = clothCol([206, 204, 196], x, y, z, s);
  else if (o === 'firefighter') c = clothCol([118, 100, 66], x, y, z, s);
  else if (o === 'soldier') c = clothCol([96, 98, 68], x, y, z, s, { camo: 1 });
  else if (o === 'prisoner') c = clothCol([214, 110, 40], x, y, z, s);
  else if (o === 'patient') { c = clothCol([150, 174, 192], x, y, z, s); if ((x + y * 2) % 6 === 0 && (y + x) % 3 === 0) c = mul(c, .72); } // hospital gown, small diamond print
  else if (o === 'nurse') c = clothCol([74, 132, 142], x, y, z, s); else if (o === 'surgeon') c = clothCol([84, 132, 104], x, y, z, s);
  else if (o === 'security') { c = clothCol([46, 54, 76], x, y, z, s); if (z === 0 && y >= 12 && y <= 13 && x >= 2 && x <= 3) c = [196, 170, 80]; }
  else c = clothCol(L.shirt, x, y, z, s);
  if (t === 'swimmer') c = mix(c, [50, 70, 50], vn(x * .3, y * .3, z * .3, s + 9) > .55 ? .6 : .2);
  return c; }
function pantsCol(L, x, y, z, s) { const o = L.outfit, t = L.type;
  if (t === 'burned') return h3(x, y, z, s) < .5 ? [44, 36, 30] : null;
  if (t === 'frozen') return clothCol([120, 132, 150], x, y, z, s); if (t === 'hazmat') return clothCol([208, 172, 42], x, y, z, s); if (t === 'armored') return clothCol([32, 34, 40], x, y, z, s);
  if (t === 'overgrown' || t === 'nested') return clothCol([70, 72, 48], x, y, z, s);
  if (t === 'tank' || t === 'alpha' || t === 'brute') return clothCol([64, 58, 50], x, y, z, s);
  if (torn(x, y, z, s, L.skel ? .6 : .84)) return null;
  if (o === 'soldier') return clothCol([96, 98, 68], x, y, z, s, { camo: 1 }); if (o === 'prisoner') return clothCol([214, 110, 40], x, y, z, s);
  if (o === 'patient') return y > 13 ? clothCol([150, 174, 192], x, y, z, s) : skinCol(L, x, y, z, s); if (o === 'nurse') return clothCol([74, 132, 142], x, y, z, s); if (o === 'surgeon') return clothCol([84, 132, 104], x, y, z, s); if (o === 'security') return clothCol([30, 32, 38], x, y, z, s);
  if (o === 'firefighter') return clothCol([118, 100, 66], x, y, z, s); if (o === 'doctor') return clothCol([86, 110, 120], x, y, z, s); if (o === 'worker') return clothCol([60, 70, 90], x, y, z, s);
  return clothCol(L.pants, x, y, z, s); }
// bolted scrap plates for the tank (and any "armored scrap")
function plate(x, y, face, s) { const cx = Math.floor((x + 1) / 7), cy = Math.floor(y / 6); if (h3(cx, cy, face, s) > .6) return null; const ex = (x + 1) % 7 === 0 || y % 6 === 0;
  const base = [[110, 108, 100], [92, 84, 70], [120, 80, 50]][Math.floor(h3(cy, cx, face, s + 1) * 3)]; let c = mul(base, ex ? .62 : .9 + h3(x, y, face, s) * .2);
  if (vn(x * .4, y * .4, face, s + 3) > .66) c = [120, 64, 36]; if (((x + 1) % 7 === 1 || (x + 1) % 7 === 5) && (y % 6 === 1 || y % 6 === 4)) c = [170, 166, 156]; return c; }

function buildBody(L, B) { const s = L.seed + 100, t = L.type, W = B.bw, H = B.bh, Dp = B.bd, px = 3, pzF = 8, pzB = 3, top = 6, bot = 8;
  const nx = W + px * 2, ny = H + top + bot, nz = Dp + pzF + pzB; const bloat = t === 'bloater';
  const tankG = t === 'hazmat' || L.outfit === 'firefighter' && isOrd(t), packG = L.outfit === 'soldier' && isOrd(t);
  const coatLen = (L.outfit === 'doctor' || L.outfit === 'patient') && isOrd(t) ? 9 : L.outfit === 'firefighter' && isOrd(t) ? 5 : t === 'swimmer' ? 7 : 4;
  const core = (x, y, z) => {
    if ((t === 'screamer' || L.body === 'thin' || L.body === 'emaciated' || L.skel || t === 'mutated') && z === 0 && y >= 8 && y <= 15 && y % 2 === 0 && Math.abs(x - (W - 1) / 2) > 1 && (L.skel || L.body === 'emaciated' || torn(x, y, z, s, .5))) return mul(BONE, .8 + h3(x, y, z, s) * .2);
    if (y < 3) return pantsCol(L, x, y, z, s) || skinCol(L, x, y, z, s);
    if (y === 3 && !['hazmat', 'frozen', 'burned', 'overgrown', 'nested', 'tank'].includes(t)) return [52, 40, 30];
    if (L.tank && (x < 3 || x > W - 4) && y > H - 4) return skinCol(L, x, y, z, s);
    if (L.outfit === 'firefighter' && isOrd(t) && (y === 7 || y === 12)) return [226, 210, 60];
    if (L.outfit === 'doctor' && isOrd(t) && z === 0 && x === Math.floor(W / 2)) return [150, 150, 146];
    if (t === 'spitter' && z === 0 && Math.abs(x - (W - 1) / 2) < 3 && y > H - 10 && h3(x, 0, 2, s) < .6) return mix([170, 186, 60], [120, 140, 40], h3(x, y, 0, s));
    const c = topCol(L, x, y, z, { part: 'body' }, s); if (c) return c;
    let k = skinCol(L, x, y, z, s);
    if (z === 0 && Math.abs(x - (W - 1) / 2) < 3 && y > H - 9 && h3(x, 0, 0, s) < .55) k = mix(k, [100, 16, 12], .8);
    if (L.body === 'thin' && z === 0 && y % 3 === 0 && y > 8) k = mix(k, [210, 196, 170], .5);
    return k; };
  const fn = (gx, gy, gz) => { const x = gx - px, y = gy - bot, z = gz - pzF; const inC = x >= 0 && x < W && y >= 0 && y < H && z >= 0 && z < Dp;
    if (bloat && !inC && y >= 0 && y < H - 2 && x >= -3 && x <= W + 2 && z < Dp) { const cy = 7, cxm = (W - 1) / 2, d = ((x - cxm) / (W / 2 + 3)) ** 2 + ((y - cy) / 8) ** 2 + ((z - 2) / 12) ** 2; if (d < 1) { const boil = h3(x, y, z, s) < .1; return boil ? (h3(x, y, z, s + 1) < .5 ? [200, 176, 96] : [150, 40, 30]) : mix(skinCol(L, x, y, z, s), [180, 150, 120], .2); } }
    if ((t === 'overgrown' || t === 'nested') && y >= H) return shroom(x, y, z, H, W, Dp, s, t === 'nested' ? 9 : 5, t === 'nested');
    if ((t === 'alpha' || t === 'mutated') && y >= H && y < H + 4 && z >= 2 && z < Dp - 2 && (x < 4 || x > W - 5) && h3(x, z, 1, s) < .25 && y < H + 1 + Math.floor(h3(z, x, 2, s) * 4)) return BONE;
    if (t === 'tank' && !inC && y >= 3 && y < H && (x === -1 || x === W || z === -1 || z === Dp) && x >= -1 && x <= W && z >= -1 && z <= Dp) { const c = plate(z === -1 || z === Dp ? x : z, y, z === -1 ? 0 : z === Dp ? 1 : x < 0 ? 2 : 3, s); if (c) return c; }
    if (t === 'tank' && y === H && x >= -1 && x <= W && z >= 0 && z < Dp && (x < 5 || x > W - 6)) return plate(x, z, 4, s) || null;
    if (z >= Dp && z < Dp + 3) { if (tankG && y >= 4 && y < H - 2 && (x - (W - 1) / 2) ** 2 + (z - Dp - 1) ** 2 <= 4.5) return y === H - 3 ? [40, 40, 40] : t === 'hazmat' ? mul([150, 150, 146], .9 + h3(x, y, z, s) * .15) : mul([214, 180, 40], .9 + h3(x, y, z, s) * .15);
      if (packG && y >= 5 && y < H - 2 && x >= 2 && x < W - 2) return y === H - 3 || x === 2 || x === W - 3 ? [60, 62, 44] : clothCol([92, 96, 66], x, y, z, s, { camo: 1 }); }
    const ring = !inC && x >= -1 && x <= W && z >= -1 && z <= Dp && ((x === -1 || x === W) && z >= 0 && z < Dp || (z === -1 || z === Dp) && x >= 0 && x < W);
    if (t === 'frozen' && ring && y < H && y >= -6 && h3(x, z, 7, s) < .4 && y < 4 - Math.floor(h3(z, x, 1, s) * 10)) return ICE;
    if (ring && y >= -coatLen && y <= 3 && !['armored', 'hazmat', 'tank', 'bloater', 'frozen'].includes(t)) { const cx = Math.max(0, Math.min(W - 1, x)), cz = Math.max(0, Math.min(Dp - 1, z)); const len = coatLen > 4 ? coatLen - Math.floor(h3(x, z, 2, s) * 3) : Math.floor(h3(x, z, 2, s) * 6) - 1;
      if (y >= 3 - len && h3(x, z, 4, s) < (coatLen > 4 ? .9 : .5)) { const c = topCol(L, cx, 6, cz, { part: 'body' }, s) || (t === 'swimmer' ? [40, 64, 40] : null); if (c) return mul(c, .85); } }
    const shell = !inC && x >= -1 && x <= W && z >= -1 && z <= Dp && y >= 4 && y < H - 1;
    if (shell) { if (t === 'armored') { if (z === -1 && y >= 9 && y <= 13 && x >= 0 && x < 18) { const xm = 17 - x, li = Math.floor(xm / 3), col = xm % 3, row = 13 - y; const g = FONT['POLICE'[li]]; if (g && g[row][col] === '1') return [222, 222, 216]; return [26, 28, 32]; } if (y === 6 && z === -1 && x % 4 < 3) return [44, 46, 50]; return clothCol([24, 26, 30], x, y, z, s); }
      if (L.outfit === 'worker' && isOrd(t)) return y === 8 || y === 12 ? [220, 220, 200] : clothCol([236, 110, 30], x, y, z, s);
      if (L.outfit === 'soldier' && isOrd(t) && y > 6) return z === -1 && y === 9 && x % 5 < 3 ? [60, 62, 44] : clothCol([70, 74, 52], x, y, z, s);
      if (t === 'hazmat' && y === 6) return [40, 40, 40]; }
    return rough(core, x, y, z, W, H, Dp, s, inC, t === 'mutated' ? 3 : t === 'brute' || t === 'alpha' ? 1.6 : 1); };
  return voxGeo(nx, ny, nz, S, fn, (px + W / 2) * S, bot * S, (pzF + Dp / 2) * S); }

function buildArm(L, B, side) { const s = L.seed + (side ? 200 : 300), t = L.type, W = side && B.awR ? B.awR : B.aw, H = side && B.ahR ? B.ahR : B.ah, p = 1, zu = 4, zd = 7; const nx = W + 2 * p, ny = H + 2, nz = W + zu + zd;
  const sleeve = L.tank ? 0 : t === 'brute' || t === 'tank' ? 4 : ['hazmat', 'armored', 'frozen', 'firefighter', 'doctor', 'soldier', 'worker', 'prisoner', 'hood'].includes(isOrd(t) || t === 'stalker' || t === 'screamer' ? L.outfit : t) ? 14 : Math.floor(5 + h3(s, 1, 1) * 9);
  const core = (x, y, z) => { const fromTop = H - 1 - y;
    if (y < 3) { if (t === 'hazmat') return [40, 40, 40]; if (t === 'armored' || L.outfit === 'firefighter' && isOrd(t)) return [30, 30, 30]; if (L.skel) return BONE; const c = skinCol(L, x, y, z, s); return y === 0 ? mix(c, [80, 20, 16], .5) : c; }
    if (t === 'armored' && fromTop >= 6 && fromTop <= 9) return [24, 26, 30];
    if (fromTop < sleeve && !(sleeve < 14 && fromTop === sleeve - 1 && h3(x, z, 0, s) < .5)) { const c = topCol(L, x, y, z, { part: 'arm' }, s); if (c) return c; }
    if (L.outfit === 'firefighter' && isOrd(t) && y === 6) return [226, 210, 60];
    if (L.skel && h3(x, y, z, s) < .6) return mul(BONE, .85);
    return skinCol(L, x, y, z, s); };
  const fn = (gx, gy, gz) => { const x = gx - p, y = gy - p, z = gz - zu; const inC = x >= 0 && x < W && y >= 0 && y < H && z >= 0 && z < W; const fromTop = H - 1 - y;
    if (!inC && y >= 0 && y < H && x >= 0 && x < W) {
      if (z >= W) { const dz = z - W; // underside when the arm reaches forward: things hang here
        if (t === 'frozen' && h3(x, y >> 1, 1, s) < .3 && dz < 1 + Math.floor(h3(x, y, 2, s) * 6)) return ICE;
        if (t === 'swimmer' && h3(x, y, 3, s) < .3 && dz < 1 + Math.floor(h3(x, y, 4, s) * 5)) return [40, 62, 40];
        if (sleeve > 0 && sleeve < 14 && fromTop >= sleeve - 3 && fromTop < sleeve && h3(x, 5, y, s) < .45 && dz < 1 + Math.floor(h3(x, y, 6, s) * 4)) { const c = topCol(L, x, H - 1, W - 1, { part: 'arm' }, s); if (c) return mul(c, .85); }
        if (t === 'spitter' && y < 4 && dz < 2 && h3(x, y, 7, s) < .3) return [170, 186, 60]; }
      if (z < 0 && (t === 'overgrown' || t === 'nested') && y > 4) { const r = shroom(x, -z - 1, y, 0, W, H, s + side, t === 'nested' ? 5 : 2, false); if (r) return r; }
      if (t === 'tank' && (z === -1 || z === W) && y > 3) { const c = plate(x, y, z < 0 ? 5 : 6, s); if (c) return c; } }
    if (t === 'tank' && !inC && (x === -1 || x === W) && z >= 0 && z < W && y > 3 && y < H) { const c = plate(z, y, x < 0 ? 7 : 8, s); if (c) return c; }
    if (t === 'mutated' && side && !inC && y < 4 && y >= 0 && z >= 0 && z < W && (x === -1 || x === W) && h3(z, y, x, s) < .5) return BONE; // claws
    return rough(core, x, y, z, W, H, W, s, inC, t === 'mutated' ? 3 : 1); };
  return voxGeo(nx, ny, nz, S, fn, (p + W / 2) * S, (p + H - 1) * S, (zu + W / 2) * S); }

function buildLeg(L, B, side) { const s = L.seed + (side ? 400 : 500), t = L.type, W = B.lw, H = B.lh, p = 1; const nx = W + 2 * p, ny = H + p, nz = W + 2 * p + 1;
  const core = (x, y, z) => { if (y < 3) { if (t === 'hazmat') return [40, 40, 40]; if (t === 'burned' || t === 'frozen' && h3(x, y, z, s) < .4) return [30, 26, 24]; if (L.skel) return BONE; if (h3(s, 3, 3) < .25 && isOrd(t)) return skinCol(L, x, y, z, s); return mul([50, 42, 36], .85 + h3(x, y, z, s) * .3); }
    if (t === 'armored' && y >= 7 && y <= 9 && z === 0) return [20, 22, 26];
    if (L.outfit === 'firefighter' && isOrd(t) && y === 5) return [226, 210, 60];
    if (t === 'frozen' && y < 6 && h3(x, y, z, s) < .5) return [220, 232, 240];
    if (L.skel && h3(x, y, z, s) < .5) return mul(BONE, .85);
    return pantsCol(L, x, y, z, s) || skinCol(L, x, y, z, s); };
  const fn = (gx, gy, gz) => { const x = gx - p, y = gy - p, z = gz - p - 1; const inC = x >= 0 && x < W && y >= 0 && y < H && z >= 0 && z < W;
    if (z === -1 && y < 2 && x >= 0 && x < W) return core(x, y, 0);
    if (t === 'frozen' && !inC && y > 3 && y < H && (x === -1 || x === W) && z >= 0 && z < W && h3(z, y >> 2, x, s) < .25 && y > H - 9) return ICE;
    if (t === 'tank' && !inC && y > 3 && y < H && (z === -1 || x === -1 || x === W) && (z >= -1 && z < W) && (x >= -1 && x <= W)) { const c = plate(z === -1 ? x : z, y, 9 + (z === -1 ? 0 : x < 0 ? 1 : 2), s); if (c) return c; }
    return rough(core, x, y, z, W, H, W, s, inC, .7); };
  return voxGeo(nx, ny, nz, S, fn, (p + W / 2) * S, (p + H) * S, (p + 1 + W / 2) * S); }

// cached geometry sets: a handful of seeds per look so a horde reuses meshes
const cache = new Map();
export function zParts(L) { const key = [L.type, L.outfit, L.body, L.head, L.skel ? 1 : 0, L.seed % 6, L.dead ? 1 : 0].join('|'); if (cache.has(key)) return cache.get(key);
  const B = BODIES[L.body] || BODIES.avg, sl = B.lh * S, bt = sl + B.bh * S;
  const out = { B, legTop: sl, headY: bt, halfW: B.bw * S / 2 + B.aw * S,
    head: { geo: buildHead(L), at: [0, bt, 0] }, body: { geo: buildBody(L, B), at: [0, sl, 0] },
    aL: { geo: buildArm(L, B, 0), at: [-(B.bw + B.aw) * S / 2, bt - .06, 0] }, aR: { geo: buildArm(L, B, 1), at: [(B.bw + (B.awR || B.aw)) * S / 2, bt - .06, 0] },
    lL: { geo: buildLeg(L, B, 0), at: [-B.lw * S / 2, sl, 0] }, lR: { geo: buildLeg(L, B, 1), at: [B.lw * S / 2, sl, 0] } };
  out.J = { head: out.head.at, aL: out.aL.at, aR: out.aR.at, lL: out.lL.at, lR: out.lR.at };
  cache.set(key, out); return out; }
