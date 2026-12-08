// Voxel guns in the style of Lucas's weapon sheet: worn metal, wood grain, tan polymer, tape wraps,
// rust, hanging rags, scopes with glass. Each gun is a list of parts on a side-view grid
// (z = butt -> muzzle, y = up, x = thickness), voxelised at 1/64 m. Icons are rendered from the same model.
import * as THREE from 'three';
import { voxGeo, MATS } from './props.js';

const h3 = (x, y, z, s = 0) => { let h = (x * 374761393 + y * 1103515245 + z * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
function vn(x, y, z, s) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = sm(x - xi), fy = sm(y - yi), fz = sm(z - zi); let r = 0;
  for (let k = 0; k < 8; k++) { const dx = k & 1, dy = k >> 1 & 1, dz = k >> 2 & 1; r += h3(xi + dx, yi + dy, zi + dz, s) * (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz); } return r; }
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const GS = 1 / 64;

// part helpers: B box, C cylinder along z, R hanging rags, T tape band, L limb/line voxels
const B = (z0, z1, y0, y1, hw, m, xo = 0) => ({ t: 'b', z0, z1, y0, y1, hw, m, xo });
const C = (z0, z1, yc, r, m, xo = 0) => ({ t: 'c', z0, z1, yc, r, m, xo });
const R = (z0, z1, y, len, m = 'c') => ({ t: 'r', z0, z1, y, len, m });
const T = (z0, z1, y0 = -99, y1 = 99, m = 't') => ({ t: 't', z0, z1, y0, y1, m });
const X = (z, y, x, m) => ({ t: 'x', z, y, x, m }); // single voxel
const scope = (z0, z1, yc, r = 2, m = 'k') => [B(z0 + 4, z0 + 6, yc - r - 3, yc - r + 1, 1, 'k'), B(z1 - 6, z1 - 4, yc - r - 3, yc - r + 1, 1, 'k'), C(z0, z1, yc, r, m), C(z0 - 2, z0 + 2, yc, r + 1, m), C(z1 - 3, z1 + 1, yc, r + 1.5, m), C(z1, z1 + 1, yc, r + .5, 'g'), C(z0 - 3, z0 - 2, yc, r, 'g'), B(z0 + (z1 - z0) / 2 - 1 | 0, z0 + (z1 - z0) / 2 + 2 | 0, yc + r, yc + r + 2, 1, 'k')];
const redDot = (z0, y0) => [B(z0, z0 + 6, y0, y0 + 1, 2, 'k'), B(z0, z0 + 1, y0 + 1, y0 + 5, 2, 'k'), B(z0 + 5, z0 + 6, y0 + 1, y0 + 5, 2, 'k'), B(z0, z0 + 6, y0 + 4, y0 + 5, 2, 'k'), X(z0 + 3, y0 + 3, 0, 'e')];

// anchor = [z, y] of the hand on the grip; kind = pistol | long | heavy | bow
export const GUN_MODELS = {
  pistol: { anchor: [4, 4], kind: 'pistol', parts: [B(2, 20, 9, 14, 2, 'm'), B(3, 18, 7, 9, 2, 'k'), B(1, 6, 0, 4, 2, 'k'), B(2, 7, 4, 8, 2, 'k'), B(7, 12, 5, 6, 1, 'k'), B(11, 12, 5, 7, 1, 'k'), C(19, 21, 11.5, 1, 'k'), B(18, 19, 14, 15, 1, 's'), B(3, 4, 14, 15, 1, 's'), T(1, 4, 1, 6)] },
  revolver: { anchor: [3, 4], kind: 'pistol', parts: [B(0, 5, 0, 4, 2, 'w'), B(1, 6, 4, 9, 2, 'w'), B(4, 13, 7, 14, 2, 'm'), C(8, 14, 11, 3, 's'), C(13, 25, 12, 1.5, 's'), B(13, 25, 13, 15, 1, 'm'), B(3, 5, 14, 16, 1, 'm'), B(7, 11, 5, 6, 1, 'm'), B(10, 11, 5, 7, 1, 'm'), B(24, 25, 15, 16, 1, 's')] },
  mpistol: { anchor: [10, 9], kind: 'pistol', parts: [B(2, 21, 14, 21, 3, 'k'), B(8, 13, 0, 14, 2, 'k'), C(21, 24, 17, 1, 'm'), B(0, 3, 12, 20, 1, 's'), B(0, 8, 18, 19, 1, 's'), B(13, 17, 11, 12, 1, 'k'), B(4, 8, 21, 22, 1, 'k'), T(8, 13, 3, 9), B(16, 19, 21, 23, 1, 'k')] },
  smg: { anchor: [11, 7], kind: 'long', parts: [B(8, 29, 9, 16, 3, 'k'), C(29, 35, 12.5, 1.5, 'm'), B(16, 20, -3, 9, 2, 'k'), B(9, 13, 1, 9, 2, 'k'), B(24, 27, 3, 9, 2, 'k'), B(0, 8, 11, 13, 1, 's'), B(0, 1, 7, 14, 2, 'k'), ...redDot(14, 16), T(22, 25, 9, 16), R(23, 28, 9, 5)] },
  carbine: { anchor: [14, 6], kind: 'long', parts: [B(0, 9, 9, 17, 3, 'p'), B(0, 2, 8, 17, 3, 'k'), B(8, 13, 12, 14, 2, 'k'), B(12, 27, 10, 17, 3, 'k'), B(27, 39, 11, 17, 4, 'o'), C(39, 47, 14, 1, 'k'), C(45, 48, 14, 1.5, 'k'), B(18, 23, 3, 10, 2, 'k'), B(19, 24, -2, 3, 2, 'k'), B(12, 16, 2, 10, 2, 'k'), ...redDot(17, 17), T(29, 31, 11, 17), T(34, 36, 11, 17), R(28, 37, 11, 9), X(2, 13, 3, 'n'), X(3, 13, 3, 'n'), X(4, 13, 3, 'n'), X(5, 13, 3, 'n'), X(4, 12, 3, 'n')] },
  rifle: { anchor: [15, 6], kind: 'long', parts: [B(0, 12, 9, 17, 3, 'p'), B(0, 2, 8, 17, 3, 'k'), B(4, 10, 16, 19, 2, 'p'), B(11, 15, 12, 14, 2, 'k'), B(14, 31, 10, 18, 3, 'm'), B(31, 47, 11, 18, 4, 'p'), C(47, 58, 14.5, 1, 'k'), C(56, 60, 14.5, 2, 'k'), B(21, 26, 3, 10, 2, 'k'), B(22, 27, -3, 3, 2, 'k'), B(15, 19, 2, 10, 2, 'k'), B(38, 41, 3, 11, 2, 'k'), B(45, 46, 18, 22, 1, 'k'), ...scope(19, 37, 23), T(33, 35, 11, 18), T(41, 43, 11, 18), R(32, 40, 11, 12), R(43, 46, 11, 7), X(3, 13, 3, 'n'), X(4, 13, 3, 'n'), X(5, 13, 3, 'n'), X(6, 13, 3, 'n'), X(5, 12, 3, 'n')] },
  huntrifle: { anchor: [12, 5], kind: 'long', parts: [B(0, 7, 3, 15, 3, 'w'), B(0, 1, 3, 15, 3, 'k'), B(6, 19, 7, 14, 3, 'w'), B(10, 15, 2, 8, 2, 'w'), B(18, 44, 9, 14, 3, 'w'), B(18, 29, 12, 17, 2, 'm'), B(24, 26, 15, 17, 4, 'm', 2), C(25, 26, 16, 1.5, 's', 5), C(29, 66, 14.5, 1, 'k'), B(13, 18, 6, 7, 1, 'k'), ...scope(15, 37, 21), T(40, 42, 9, 14), R(37, 45, 10, 10), B(43, 44, 9, 10, 3, 'b')] },
  sniper: { anchor: [14, 5], kind: 'long', parts: [B(0, 8, 4, 16, 3, 'o'), B(0, 1, 4, 16, 3, 'k'), B(7, 20, 8, 15, 3, 'o'), B(12, 17, 2, 9, 2, 'o'), B(20, 46, 9, 15, 3, 'o'), B(20, 31, 12, 17, 2, 'k'), B(27, 29, 15, 17, 4, 'k', 2), C(31, 72, 14.5, 1.2, 'k'), C(69, 73, 14.5, 2, 'k'), ...scope(15, 41, 22, 2.5), B(44, 46, 0, 9, 1, 'k', -2), B(44, 46, 0, 9, 1, 'k', 2), R(2, 66, 9, 14), R(4, 60, 17, 8, 'c'), T(8, 12, -99, 99, 'c'), T(22, 27, -99, 99, 'c'), T(33, 38, -99, 99, 'c'), T(48, 54, -99, 99, 'c'), T(58, 63, -99, 99, 'c')] },
  lever: { anchor: [13, 6], kind: 'long', parts: [B(0, 7, 4, 14, 3, 'w'), B(0, 1, 4, 14, 3, 'k'), B(6, 19, 8, 13, 3, 'w'), B(18, 28, 8, 15, 2, 's'), B(17, 27, 2, 3, 1, 'm'), B(17, 18, 2, 8, 1, 'm'), B(26, 27, 2, 8, 1, 'm'), B(20, 25, 5, 6, 1, 'm'), C(28, 58, 13, 1, 'k'), C(28, 52, 10, 1, 'k'), B(28, 40, 8, 12, 3, 'w'), B(39, 40, 8, 14, 3, 'b'), B(51, 52, 9, 14, 2, 'b'), B(56, 57, 14, 16, 1, 's'), B(20, 22, 15, 17, 1, 'm'), T(9, 12, 8, 13)] },
  shotgun: { anchor: [14, 5], kind: 'long', parts: [B(0, 7, 3, 14, 3, 'w'), B(0, 1, 3, 14, 3, 'k'), B(6, 19, 7, 13, 3, 'w'), B(11, 16, 2, 8, 2, 'w'), B(18, 29, 8, 15, 2, 'k'), C(29, 60, 13.5, 1.5, 'k'), C(29, 53, 10, 1.5, 'k'), B(35, 47, 7, 13, 3, 'w'), B(37, 38, 7, 13, 4, 'k'), B(41, 42, 7, 13, 4, 'k'), B(5, 13, 10, 13, 1, 'r', 3), B(5, 6, 10, 13, 1, 'b', 3), B(8, 9, 10, 13, 1, 'b', 3), B(11, 12, 10, 13, 1, 'b', 3), B(58, 59, 15, 16, 1, 's'), T(23, 26, 8, 15), T(50, 53, 12, 16)] },
  pipegun: { anchor: [11, 4], kind: 'long', parts: [B(0, 16, 6, 14, 3, 'w'), B(9, 14, 0, 7, 2, 'w'), C(14, 52, 12, 2, 'q'), C(14, 18, 12, 2.6, 't'), C(30, 34, 12, 2.6, 't'), C(44, 47, 12, 2.5, 's'), B(14, 18, 8, 10, 3, 's'), B(12, 15, 5, 6, 1, 's'), X(16, 15, 0, 's'), R(31, 34, 10, 6)] },
  flaregun: { anchor: [4, 4], kind: 'pistol', parts: [B(1, 7, 0, 9, 2, 'r'), B(2, 11, 8, 15, 2, 'r'), C(9, 23, 11.5, 3, 'r'), C(22, 23, 11.5, 2, 'k'), B(6, 10, 5, 6, 1, 'k'), C(10, 21, 4, 2, 'r'), C(10, 11, 4, 2, 'b'), C(20, 21, 4, 2, 'b'), T(13, 15), T(17, 18), B(2, 4, 15, 17, 1, 'k')] },
  crossbow: { anchor: [10, 3], kind: 'long', parts: [B(0, 8, 4, 12, 2, 'w'), B(7, 38, 7, 12, 2, 'w'), B(8, 12, 0, 8, 2, 'w'), B(20, 46, 11, 13, 1, 'm'), B(40, 43, 9, 13, 14, 'k'), B(39, 41, 9, 13, 3, 'm', 15), B(39, 41, 9, 13, 3, 'm', -16), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(i => X(39 - i, 12, 15 - i, 'n')), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(i => X(39 - i, 12, -16 + i, 'n')), B(25, 52, 13, 14, 1, 'w'), B(50, 54, 12, 15, 1, 's'), B(25, 29, 13, 16, 1, 'r'), ...redDot(14, 13), T(30, 33, 6, 13)] },
  flamer: { anchor: [10, 5], kind: 'heavy', parts: [B(0, 10, 8, 16, 3, 'w'), B(8, 12, 0, 10, 2, 'w'), C(10, 48, 14, 3, 'm'), C(14, 16, 14, 3.5, 'b'), C(28, 30, 14, 3.5, 'b'), C(48, 56, 14, 2, 'k'), C(54, 56, 14, 2.6, 'k'), X(56, 14, 0, 'f'), X(57, 14, 0, 'f'), X(56, 15, 0, 'f'), C(14, 34, 4, 4, 'r'), C(14, 15, 4, 4.4, 'k'), C(33, 34, 4, 4.4, 'k'), B(22, 26, 1, 7, 1, 'y', 4), B(36, 40, 4, 11, 2, 'w'), B(6, 8, 4, 12, 1, 'b', -3), B(6, 16, 3, 4, 1, 'b', -3), B(34, 38, 6, 8, 1, 'b', -3), T(40, 43, 11, 18)] },
  minigun: { anchor: [12, 8], kind: 'heavy', parts: [B(10, 18, 7, 19, 5, 'k'), B(18, 32, 5, 21, 6, 'o'), B(20, 30, 8, 18, 1, 'y', 6), B(20, 30, 8, 18, 1, 'y', -7), B(16, 30, 21, 22, 1, 'k'), B(16, 18, 18, 22, 1, 'k'), B(28, 30, 18, 22, 1, 'k'), B(18, 28, -5, 5, 4, 'o'), B(10, 14, 0, 9, 2, 'k'), ...[0, 1, 2, 3, 4, 5].map(i => C(32, 64, 13 + Math.sin(i * 1.047) * 3.2, 1, 'k', Math.round(Math.cos(i * 1.047) * 3.2))), C(46, 48, 13, 5, 'm'), C(60, 62, 13, 5, 'm'), C(32, 34, 13, 5, 'm'), T(22, 24, -99, 99, 'y')] },
  rocket: { anchor: [22, 2], kind: 'heavy', parts: [C(0, 58, 12, 4, 'p'), C(0, 4, 12, 5, 'k'), C(10, 12, 12, 4.6, 'r'), C(44, 47, 12, 4.6, 'r'), C(58, 60, 12, 4, 'k'), C(60, 63, 12, 3, 'o'), C(63, 66, 12, 2, 'o'), C(66, 68, 12, 1, 's'), B(20, 24, -2, 8, 2, 'k'), B(32, 36, 0, 8, 2, 'k'), B(26, 31, 16, 20, 1, 'k', 5), T(16, 20), T(50, 54), B(14, 40, 9, 10, 1, 'b', -5)] },
  bow: { anchor: [10, 22], kind: 'bow', parts: [B(9, 13, 12, 32, 2, 'w'), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => B(9 - (i * i / 22 | 0), 13 - (i * i / 22 | 0), 32 + i * 2, 34 + i * 2, 1, 'w')), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => B(9 - (i * i / 22 | 0), 13 - (i * i / 22 | 0), 10 - i * 2, 12 - i * 2, 1, 'w')), B(2, 3, -12, 56, 0.5, 'n'), B(3, 46, 21, 22, 1, 'w'), B(44, 48, 20, 23, 1, 's'), B(3, 7, 20, 24, 1, 'r'), T(9, 13, 18, 26)] },
};

// palette per material letter
function col(m, x, y, z, s, top) { const n = h3(x, y, z, s), j = .9 + n * .18;
  switch (m) {
    case 'm': { let c = mul([62, 62, 66], j); if (top) c = [110, 108, 104]; if (vn(x * .35, y * .35, z * .35, s + 3) > .7) c = mul([118, 66, 36], j); return c; }
    case 'k': { let c = mul([34, 34, 37], j); if (top && n < .4) c = [84, 82, 80]; if (vn(x * .3, y * .3, z * .3, s + 5) > .76) c = mul([100, 58, 34], j); return c; }
    case 's': return mul(top ? [176, 176, 172] : [140, 142, 146], j);
    case 'q': { const r = vn(x * .4, y * .4, z * .4, s + 7); return r > .5 ? mul([126, 70, 38], j) : r > .3 ? mul([96, 58, 40], j) : mul([90, 90, 92], j); }
    case 'w': { const g = (y + Math.floor(z * .2 + vn(z * .2, y * .5, 0, s) * 2)) % 3 === 0; return mul(g ? [92, 52, 28] : [126, 76, 40], j + (top ? .1 : 0)); }
    case 'p': return mul(top ? [176, 152, 108] : [150, 128, 90], j);
    case 'o': return mul(top ? [110, 116, 76] : [86, 92, 58], j);
    case 'r': { let c = mul([150, 42, 32], j); if (vn(x * .4, y * .4, z * .4, s + 9) > .7) c = [92, 76, 66]; return c; }
    case 'y': return ((z + y) & 7) < 4 ? [214, 176, 40] : [30, 30, 30];
    case 'g': return [70, 110, 130, 1];
    case 'e': return [255, 60, 40, 2];
    case 'f': return [120, 170, 255, 2];
    case 't': return mul((z & 1) ? [196, 178, 136] : [168, 150, 112], .92 + n * .12);
    case 'c': return mul(vn(x * .4, y * .4, z * .4, s + 11) > .5 ? [96, 100, 62] : [124, 112, 78], j);
    case 'b': return mul([186, 146, 70], j);
    case 'n': return [214, 206, 186];
  } return [255, 0, 255]; }

// rasterise parts into a voxel map
function build(key) { const D = GUN_MODELS[key], vox = new Map(), K = (x, y, z) => x + ',' + y + ',' + z; const s = key.length * 7;
  const put = (x, y, z, m) => vox.set(K(Math.floor(x), Math.floor(y), Math.floor(z)), m);
  for (const p of D.parts) {
    if (p.t === 'b') { const xa = Math.round(p.xo - p.hw), xb = Math.round(p.xo + p.hw); for (let z = p.z0; z < p.z1; z++) for (let y = p.y0; y < p.y1; y++) for (let x = xa; x < Math.max(xa + 1, xb); x++) put(x, y, z, p.m); }
    else if (p.t === 'c') { const r = p.r; for (let z = Math.floor(p.z0); z < p.z1; z++) for (let y = Math.floor(p.yc - r - 1); y <= p.yc + r; y++) for (let x = Math.floor(p.xo - r - 1); x <= p.xo + r; x++) { const dy = y + .5 - p.yc, dx = x + .5 - p.xo; if (dx * dx + dy * dy <= r * r + .3) put(x, y, z, p.m); } }
    else if (p.t === 'x') put(p.x, p.y, p.z, p.m);
  }
  for (const p of D.parts) {
    if (p.t === 't') { const add = []; for (const [k, m] of vox) { const [x, y, z] = k.split(',').map(Number); if (z < p.z0 || z >= p.z1 || y < p.y0 || y >= p.y1 || m === 'g' || m === 'e') continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!vox.has(K(x + dx, y + dy, z))) add.push([x + dx, y + dy, z]); vox.set(k, p.m); } for (const [x, y, z] of add) if (h3(x, y, z, s) < .85) put(x, y, z, p.m); }
    if (p.t === 'r') for (let z = p.z0; z < p.z1; z++) { if (h3(z, 1, 3, s) > .55) continue; const L = 2 + Math.floor(h3(z, 2, 5, s) * p.len); for (let i = 1; i <= L; i++) { put(0, p.y - i, z, p.m); if (i < L - 1 && h3(z, i, 7, s) < .5) put(-1, p.y - i, z, p.m); } }
  }
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const k of vox.keys()) { const v = k.split(',').map(Number); for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], v[i]); mx[i] = Math.max(mx[i], v[i]); } }
  return { vox, mn, mx, s, D }; }

const meshCache = new Map();
export function gunMesh(key) { if (!GUN_MODELS[key]) return null; if (meshCache.has(key)) return meshCache.get(key).clone();
  const { vox, mn, mx, s, D } = build(key), nx = mx[0] - mn[0] + 1, ny = mx[1] - mn[1] + 1, nz = mx[2] - mn[2] + 1;
  const fn = (gx, gy, gz) => { const x = gx + mn[0], y = gy + mn[1], z = mn[2] + (nz - 1 - gz); const m = vox.get(x + ',' + y + ',' + z); if (!m) return null;
    let c = col(m, x, y, z, s, !vox.has(x + ',' + (y + 1) + ',' + z)); if (!c[3] && h3(x, y, z, s + 13) < .025 && vn(x * .3, y * .3, z * .3, s + 2) > .55) c = [104, 18, 14]; return c; };
  const g = voxGeo(nx, ny, nz, GS, fn, (-mn[0]) * GS, (D.anchor[1] - mn[1]) * GS, (nz - 1 - (D.anchor[0] - mn[2])) * GS);
  const m = new THREE.Mesh(g, MATS); m.castShadow = true; meshCache.set(key, m); return m.clone(); }

// side-view pixel icon, muzzle to the right like the sheet
export function gunIcon(key, size = 32) { const { vox, mn, mx, s } = build(key); const w = mx[2] - mn[2] + 1, h = mx[1] - mn[1] + 1;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  for (let z = mn[2]; z <= mx[2]; z++) for (let y = mn[1]; y <= mx[1]; y++) { for (let x = mx[0]; x >= mn[0]; x--) { const m = vox.get(x + ',' + y + ',' + z); if (!m) continue; const top = !vox.has(x + ',' + (y + 1) + ',' + z);
    const cc = col(m, x, y, z, s, top), k = top ? 1.15 : 1; g.fillStyle = `rgb(${Math.min(255, cc[0] * k) | 0},${Math.min(255, cc[1] * k) | 0},${Math.min(255, cc[2] * k) | 0})`; g.fillRect(z - mn[2], mx[1] - y, 1, 1); break; } }
  const out = document.createElement('canvas'); out.width = out.height = size; const o = out.getContext('2d'); o.imageSmoothingEnabled = false; const k = Math.min((size - 2) / w, (size - 2) / h);
  o.drawImage(c, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k); return out; }
