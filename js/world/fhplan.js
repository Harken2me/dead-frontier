// Phase B5: the large foothills world plan (2 x 2 km Small, 4 x 4 km Medium). Pure code: no DOM, no three.js, no world.js, so the
// same file runs on the main thread and in the terrain worker (fhworker.js) and both always agree to the metre.
//
// Two layers, so a big map never needs whole-map arrays:
// - the macro plan (makeMacro): made once from the seed in well under a second. Analytic land shape (noise functions you can ask
//   at any point), the river line, the highway line and its height profile, limestone ridges, farms, stock ponds and the creeks
//   (traced downhill as point lists). Nothing in it is per square metre.
// - tiles (makeTile): 256 x 256 m of full detail (heights, biomes, water levels, flow) worked out only when the player gets near,
//   from the macro plan plus a 16 m margin, so every tile agrees with its neighbours along the border.
// Same shapes and rules as the 512 m test region (terrain.js, which stays as it is); spread across the bigger map.

import { planSteads, inYard } from './fhfarm.js';
import { makeRoads, FOOT } from './fhroads.js';
export { FOOT };
export const WL = 36, HMAX = 96; // river water level; world height
export const TILE = 256, MG = 16; // tile size and the margin worked out around it

// ---- seeded noise (same as terrain.js) ----
export const hash = (x, z, s = 0) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
function vn(x, z, s) { const xi = Math.floor(x), zi = Math.floor(z), fx = sm(x - xi), fz = sm(z - zi);
  const a = hash(xi, zi, s), b = hash(xi + 1, zi, s), c = hash(xi, zi + 1, s), d = hash(xi + 1, zi + 1, s); return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz; }
export const fbm = (x, z, s, oct = 4) => { let v = 0, a = .5, f = 1, t = 0; for (let o = 0; o < oct; o++) { v += vn(x * f, z * f, s + o * 101) * a; t += a; a *= .5; f *= 2.03; } return v / t; };
const ridge = (x, z, s) => 1 - Math.abs(fbm(x, z, s, 3) * 2 - 1);
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function rng(seed, ...keys) { let h = seed >>> 0; for (const k of keys) h = Math.imul(h ^ (k | 0), 2654435761) + 0x9e3779b9 >>> 0;
  return () => { h = h + 0x6D2B79F5 >>> 0; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export const BIOME = { forest: 0, pine: 1, meadow: 2, farm: 3, river: 4, bank: 5, wetland: 6, hills: 7, scrub: 8, road: 9, water: 10 };
export const BIOME_NAMES = Object.keys(BIOME);

export function makeMacro(seed, size) {
  const W = size, D = size, S = (seed % 100000) + 17, big = size / 4096, t0 = Date.now();
  const ph = [1, 3, 5, 7, 9].map(k => hash(k, k + 1, S) * 6.28);
  // the river: one long valley across the whole map, west to east, with big slow meanders and smaller bends inside them
  const A1 = 200 * big, A2 = 55 * Math.sqrt(big), riverZ = x => D * .5 + Math.sin(x / 1900 * 6.28 + ph[0]) * A1 + Math.sin(x / 700 * 6.28 + ph[1]) * A2 + Math.sin(x / 260 * 6.28 + ph[2]) * 18 + (fbm(x * .012, 0, S + 7, 3) - .5) * 30;
  const rzK = x => { const dz = (riverZ(x + 1) - riverZ(x - 1)) / 2; return 1 / Math.sqrt(1 + dz * dz); };
  const bendAt = x => (riverZ(x + 4) + riverZ(x - 4) - 2 * riverZ(x)) / 16, riflAt = x => smooth(.58, .7, fbm(x / 45, 0, S + 15, 2)) * (1 - Math.min(1, Math.abs(bendAt(x)) * 90));
  // the highway's line: north to south across the map, crossing the river once on a bridge (the whole network: fhroads.js)
  const roadX = z => W * .52 + Math.sin(z / 1400 * 6.28 + ph[3]) * 120 * big + Math.sin(z / 420 * 6.28 + ph[4]) * 30 + (fbm(0, z * .01, S + 9, 2) - .5) * 20;
  const roadK = z => { const dx = (roadX(z + 1) - roadX(z - 1)) / 2; return 1 / Math.sqrt(1 + dx * dx); };
  // lookup tables per metre (the noise in the river and road lines is the slow part), read with linear interpolation
  const RT = new Float32Array(W + 3), RK = new Float32Array(W + 3), QT = new Float32Array(D + 3), QK = new Float32Array(D + 3);
  for (let i = 0; i < W + 3; i++) { RT[i] = riverZ(i - 1); RK[i] = rzK(i - 1); } for (let i = 0; i < D + 3; i++) { QT[i] = roadX(i - 1); QK[i] = roadK(i - 1); }
  const lut = (T, n, v) => { const u = Math.max(0, Math.min(n + 1.999, v + 1)), i = Math.floor(u), f = u - i; return T[i] + (T[Math.min(n + 2, i + 1)] - T[i]) * f; };
  // distance to the river's centre line: the quick vertical estimate far away, the true nearest point within 48 m (where the river
  // runs at an angle the estimate stretches the channel). riv() leaves the distance in RV.d and the nearest centre x in RV.x.
  const RV = { d: 0, x: 0 }; const riv = (x, z) => { const out = x < -1 || x > W + 1, zc = out ? riverZ(x) : lut(RT, W, x), a = Math.abs(z - zc) * (out ? rzK(x) : lut(RK, W, x)); RV.d = a; RV.x = x; if (a >= 48 || out) return RV;
    let best = (z - zc) * (z - zc), bx = x; const x0 = Math.max(-1, Math.ceil(x - 48)), x1 = Math.min(W + 1, Math.floor(x + 48)); for (let q = x0; q <= x1; q++) { const dz = z - RT[q + 1], dx = x - q, e = dx * dx + dz * dz; if (e < best) { best = e; bx = q; } }
    RV.d = Math.sqrt(best); RV.x = bx; return RV; };
  const rivDAt = (x, z) => riv(x, z).d, hwyDAt = (x, z) => z < -1 || z > D + 1 ? Math.abs(x - roadX(z)) * roadK(z) : Math.abs(x - lut(QT, D, z)) * lut(QK, D, z);
  // limestone ridges: a few long rocky rises away from the river and the road
  const ridges = []; { const R = rng(seed >>> 0, 'ridges'), n = Math.round(12 * big * big) || 3;
    for (let k = 0; k < n * 30 && ridges.length < n; k++) { const x = 120 + R() * (W - 240), z = 120 + R() * (D - 240); if (rivDAt(x, z) < 230 || hwyDAt(x, z) < 160 || ridges.some(r => Math.hypot(r.x - x, r.z - z) < 420)) continue;
      ridges.push({ x, z, rx: 110 + R() * 90, rz: 70 + R() * 40, a: R() * 3.14 }); } }
  const ridgeAt = (x, z) => { let h = 0; for (const r of ridges) { const dx = x - r.x, dz = z - r.z; if (dx > 220 || dx < -220 || dz > 220 || dz < -220) continue; const c = Math.cos(r.a), s = Math.sin(r.a), u = (dx * c + dz * s) / r.rx, v = (-dx * s + dz * c) / r.rz, rd = Math.hypot(u, v);
    if (rd < 1) h += (1 - rd) * 18 * (.7 + ridge(x / 40, z / 40, S + 11) * .5); } return h; };
  // raw land before the local shaping: rolling hills, broad uplands and lowlands, ridges, the river valley and its channel
  const CAP = WL + 38;
  function raw(x, z, d, side, bend, rifl) { // d: distance to the river centre, side: z minus the centre at the nearest point, bend/rifl there
    let h = WL + 9 + fbm(x / 170, z / 170, S) * 16 + ridge(x / 95, z / 95, S + 3) * 8 + (fbm(x / 28, z / 28, S + 5, 2) - .5) * 1.4;
    h += (fbm(x / 1100, z / 1100, S + 201, 3) - .45) * 26 * Math.min(1, big * 1.5) + ridgeAt(x, z);
    if (h > CAP) h = CAP + (h - CAP) * .38; h = Math.min(HMAX - 12, h);
    const valley = smooth(16, 90, d), plain = WL + 2 + fbm(x / 40, z / 40, S + 13, 2) * 2.5; h = plain + (h - plain) * valley;
    if (d < 16) { const kk = Math.min(1, Math.abs(bend) * 75) * (.75 + fbm(x / 30, z / 30, S + 17, 2) * .5), inside = side * bend > 0, dd = inside ? d + kk * 4.5 : d - kk * 2.5;
      h = Math.min(h, Math.max(WL - 3 + rifl * 2.1, WL - 3 - (inside ? 0 : kk * 1.3) + 6 * Math.pow(Math.max(0, (dd - 5) / 11), 1.4))); }
    return h; }
  const BT = new Float32Array(W + 3), FT = new Float32Array(W + 3); for (let i = 0; i < W + 3; i++) { BT[i] = bendAt(i - 1); FT[i] = riflAt(i - 1); }
  const rawAt = (x, z) => { const r = riv(x, z), q = r.x; if (q < -1 || q > W + 1) return raw(x, z, r.d, z - riverZ(q), bendAt(q), riflAt(q)); return raw(x, z, r.d, z - lut(RT, W, q), lut(BT, W, q), lut(FT, W, q)); };
  const riverAt = q => q < -1 || q > W + 1 ? [riverZ(q), bendAt(q), riflAt(q)] : [lut(RT, W, q), lut(BT, W, q), lut(FT, W, q)];
  // shaping after the blur: wetland hollows, the eased map edge (all per point, so any tile or far view gets the same answer)
  const wetAt = (x, z, h, d) => { if (d < 18 || d > 88) return 0; return smooth(.49, .58, fbm(x / 45, z / 45, S + 29, 3)) * smooth(88, 54, d) * smooth(18, 24, d) * smooth(WL + 15, WL + 7, h); };
  const EH = WL + 4, EDGE = 64;
  function shape(x, z, h, d, wet) { if (wet > 0) { const lo = WL + 1.2 + fbm(x / 9, z / 9, S + 27, 2) * 1.2; h = h + (lo - h) * wet; }
    if (d >= 18) { const e = Math.min(x, z, W - 1 - x, D - 1 - z); if (e < EDGE) { const t = smooth(18, 26, d); h = EH + (h - EH) * (e < 0 ? 0 : smooth(0, EDGE, e)) * t + (h - EH) * (1 - t); } }
    return h; }
  // the road network (fhroads.js): graded profiles over the land without roads, bridges, junctions; farm lanes join after the farms
  const hq = (x, z) => { const d = rivDAt(x, z); let h = rawAt(x, z); return shape(x, z, h, d, wetAt(x, z, h, d)); };
  const tN = Date.now(), net = makeRoads({ W, D, S, seed: seed >>> 0, WL, big, hq, rivDAt, riverZ, roadX, ridges, hash, fbm, smooth, rng }), near = net.near, roadDAt = net.dist;
  const roadHAt = z => near(roadX(z), z).h;
  // farms: the flattest open ground near the highway, away from the river and the ridges, alternating sides of the valley.
  // Each is a big farm (corn, wheat, fallow strip) or a small one (corn), levelled with a soft 12 m blend into the land.
  const tF = Date.now(); const farms = []; { const n = Math.max(2, Math.round(40 * big * big)), R = rng(seed >>> 0, 'farms'), SZ = [[150, 100, 1], [100, 70, 0], [200, 130, 1], [120, 80, 0], [160, 110, 1], [90, 70, 0], [220, 140, 1], [130, 90, 0]];
    for (let f = 0; f < n; f++) { const [fw, fd, bg] = SZ[f % SZ.length], north = f % 2 === 0, reach = 140 + 260 * big + f * 30; let best = null;
      for (let k = 0; k < 400; k++) { const cz = 80 + R() * (D - 160), x = Math.round(roadX(cz) + (R() < .5 ? -1 : 1) * (fw * .5 + 30 + R() * reach) - fw / 2), z = Math.round(cz - fd / 2);
        if (x < 70 || z < 70 || x + fw > W - 70 || z + fd > D - 70) continue; if ((cz < riverZ(x + fw / 2)) !== north) continue;
        if (farms.some(F => x < F.x1 + 40 && x + fw > F.x0 - 40 && z < F.z1 + 40 && z + fd > F.z0 - 40)) continue;
        let near = 1e9, mn = 1e9, mx = -1e9; for (let dz = 0; dz <= fd; dz += 10) for (let dx = 0; dx <= fw; dx += 10) { near = Math.min(near, rivDAt(x + dx, z + dz), roadDAt(x + dx, z + dz)); } if (near < 24) continue;
        for (let dz = 0; dz <= fd; dz += 12) for (let dx = 0; dx <= fw; dx += 12) { const v = hq(x + dx, z + dz); mn = Math.min(mn, v); mx = Math.max(mx, v); }
        const r = mx - mn; if (r > 11) continue; if (!best || r < best.r) best = { r, x, z, h: Math.round((mn + mx) / 2) }; }
      if (best) farms.push({ x0: best.x, z0: best.z, x1: best.x + fw, z1: best.z + fd, h: best.h, big: !!bg }); } }
  const inFarm = (x, z) => { for (const F of farms) if (x >= F.x0 && x <= F.x1 && z >= F.z0 && z <= F.z1) return F; return null; };
  const nearFarm = (x, z, m) => { for (const F of farms) if (x > F.x0 - m && x < F.x1 + m && z > F.z0 - m && z < F.z1 + m) return F; return null; };
  net.addLanes(farms, inFarm);
  // farms levelled, then the roads cut and filled into the land: the footprint at the road's graded height, cut slopes steep (they
  // show the rock), fill slopes gentler, a ditch along both sides where the road isn't up on a fill. Bridges leave the land alone.
  // q: the road this point belongs to (fhroads near()), worked out here when not given; noRoad: the land with farms only
  function mods(x, z, h, d, q, noRoad) {
    for (const F of farms) { if (x < F.x0 - 12 || x > F.x1 + 12 || z < F.z0 - 12 || z > F.z1 + 12) continue; const e = Math.max(F.x0 - x, x - F.x1, F.z0 - z, z - F.z1, 0); h = F.h + (h - F.h) * smooth(0, 12, e); }
    if (noRoad) return h; if (!q) q = near(x, z); if (q.k < 0 || q.br) return h;
    const k = q.k, e = q.d - FOOT[k], dh = h - q.h; if (e <= 0) return q.h;
    h = q.h + dh * smooth(0, 1.5 + Math.min(18, Math.abs(dh) * (dh > 0 ? .9 : 1.5)), e);
    if (k < 2 && dh > -.6 && e < 2.6) h -= Math.max(0, 1 - Math.abs(e - 1.3) / 1.3); /* the ditch */
    return h; }
  // height without the 5 x 5 blur or creeks: what the far view, the creek tracing and the farm search use
  const hC = (x, z) => { const d = rivDAt(x, z); let h = rawAt(x, z); h = shape(x, z, h, d, wetAt(x, z, h, d)); return mods(x, z, h, d); };
  const hC0 = (x, z) => { const d = rivDAt(x, z); let h = rawAt(x, z); h = shape(x, z, h, d, wetAt(x, z, h, d)); return mods(x, z, h, d, null, true); }; /* no roads: creeks run straight through them (culverts) */
  // ---- creeks: springs high in the hills, each traced downhill to the river (or into a marsh) as a list of points ----
  const tG = Date.now(); // the creek tracing reads the land from an 8 m grid (bilinear), not the full noise at every step
  const GS = 8, GN = Math.ceil(W / GS) + 2, G = new Float32Array(GN * GN); for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) G[j * GN + i] = hC0(Math.min(W - 1, i * GS), Math.min(D - 1, j * GS));
  const hG = (x, z) => { const u = Math.max(0, Math.min(GN - 1.001, x / GS)), v = Math.max(0, Math.min(GN - 1.001, z / GS)), i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, k = j * GN + i;
    return (G[k] * (1 - fx) + G[k + 1] * fx) * (1 - fz) + (G[k + GN] * (1 - fx) + G[k + GN + 1] * fx) * fz; };
  const tC = Date.now(), fails = {}; const creeks = []; { const nMax = Math.max(3, Math.round(34 * big * big)), cand = [], taken = new Set(), tk = (x, z) => Math.floor(x / 4) * 8192 + Math.floor(z / 4);
    for (let z = 64; z < D - 64; z += 24) for (let x = 64; x < W - 64; x += 24) { const d = rivDAt(x, z); if (d < 110 || d > 1100 || roadDAt(x, z) < 30 || nearFarm(x, z, 10)) continue; if (hG(x, z) < WL + 13) continue; cand.push([x, z, hash(x, z, S + 61)]); }
    cand.sort((a, b) => a[2] - b[2]);
    const gH = (x, z) => [hG(x + 3, z) - hG(x - 3, z), hG(x, z + 3) - hG(x, z - 3)], gR = (x, z) => [rivDAt(x + 2, z) - rivDAt(x - 2, z), rivDAt(x, z + 2) - rivDAt(x, z - 2)];
    let tries = 0; for (const [sx0, sz0] of cand) { if (creeks.length >= nMax || tries > nMax * 6) break; if (creeks.some(c => Math.hypot(c.pts[0][0] - sx0, c.pts[0][1] - sz0) < 160)) continue; tries++;
      let x = sx0, z = sz0, dx = 0, dz = 0, ok = false, why = 'len', sink = false, lowH = 1e9, lowK = 0; const pts = [];
      for (let k = 0; k < 2600; k++) { const [hx, hz] = gH(x, z), [rx, rz] = gR(x, z), hl = Math.hypot(hx, hz) || 1, rl = Math.hypot(rx, rz) || 1, m = (fbm(x / 30, z / 30, S + 63, 2) - .5) * 2.4;
        let nx = dx * .55 - hx / hl * .7 - rx / rl * .55, nz = dz * .55 - hz / hl * .7 - rz / rl * .55; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; dx = nx - nz * m * .35; dz = nz + nx * m * .35; const l2 = Math.hypot(dx, dz); dx /= l2; dz /= l2;
        x += dx; z += dz; if (x < 8 || z < 8 || x >= W - 8 || z >= D - 8) { why = 'edge'; break; } const xi = Math.round(x), zi = Math.round(z);
        if (nearFarm(x, z, 8) || taken.has(tk(x, z))) { why = taken.has(tk(x, z)) ? 'creek' : 'farm'; break; } /* no fields, never into another creek; roads it crosses get a culvert */
        { const q = near(xi, zi); if (q.k >= 0 && q.br) { why = 'bridge'; break; } }
        pts.push([x, z, dx, dz]); const d = rivDAt(xi, zi); if (d < 9) { ok = true; break; }
        { const hh = hG(x, z); if (hh < lowH - .3) { lowH = hh; lowK = pts.length; } else if (pts.length - lowK > 120) { if (lowK >= 100) { pts.length = lowK; ok = true; sink = true; } break; } } /* stuck in a hollow: the creek ends in a pool there */ if (k > 80 && d >= 18 && d <= 88 && wetAt(xi, zi, hG(xi, zi), d) > .6) { ok = true; break; } }
      if (!ok || pts.length < 60) { fails[ok ? 'short' : why] = (fails[ok ? 'short' : why] || 0) + 1; continue; }
      let L = Math.round(hG(pts[0][0], pts[0][1])) - 1; const lev = pts.map(([x, z]) => { const q = near(x, z); if (q.k >= 0 && q.d < FOOT[q.k] + 2) L = Math.min(L, Math.floor(q.h) - 1); return (L = Math.max(WL, Math.min(L, Math.round(hG(x, z)) - 1))); }); /* under a road: at least a block below its surface */
      for (const [x, z] of pts) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) taken.add(tk(x + a * 4, z + b * 4));
      const C = { pts, lev }; if (sink) { const [ex, ez] = pts[pts.length - 1]; C.sink = { x: Math.round(ex), z: Math.round(ez), rx: 5, rz: 4, L: lev[lev.length - 1], sink: 1 }; } creeks.push(C); } }
  // creek points by 64 m cell, so a tile only looks at the creeks that pass near it
  const CB = 64, cbN = Math.ceil(W / CB), cBuck = new Map(); creeks.forEach((C, ci) => C.pts.forEach(([x, z], k) => { const key = Math.floor(z / CB) * cbN + Math.floor(x / CB); let a = cBuck.get(key); if (!a) cBuck.set(key, a = []); a.push(ci, k); }));
  const creekPtsIn = (x0, z0, x1, z1) => { const out = []; for (let bz = Math.max(0, Math.floor(z0 / CB)); bz <= Math.floor(z1 / CB); bz++) for (let bx = Math.max(0, Math.floor(x0 / CB)); bx <= Math.floor(x1 / CB); bx++) { const a = cBuck.get(bz * cbN + bx); if (!a) continue;
    for (let j = 0; j < a.length; j += 2) { const [x, z] = creeks[a[j]].pts[a[j + 1]]; if (x >= x0 && x < x1 && z >= z0 && z < z1) out.push(a[j], a[j + 1]); } } return out; };
  // ---- stock ponds: an oval pond dug beside each big farm, still and murky ----
  const ponds = [], cellH = makeCellH(); for (const F of farms) { if (!F.big) continue;
    for (const [px, pz] of [[F.x1 + 26, (F.z0 + F.z1) >> 1], [F.x0 - 26, (F.z0 + F.z1) >> 1], [(F.x0 + F.x1) >> 1, F.z0 - 24], [(F.x0 + F.x1) >> 1, F.z1 + 26]]) {
      if (px < 40 || pz < 40 || px >= W - 40 || pz >= D - 40) continue; if (roadDAt(px, pz) < 22 || rivDAt(px, pz) < 40) continue; let bad = false, lo = 1e9;
      if (creekPtsIn(px - 22, pz - 20, px + 22, pz + 20).length) continue;
      for (let oz = -10; oz <= 10 && !bad; oz++) for (let ox = -12; ox <= 12; ox++) { const x = px + ox, z = pz + oz; if (roadDAt(x, z) < 8 || inFarm(x, z)) { bad = true; break; } if ((ox / 12) ** 2 + (oz / 10) ** 2 <= 1) lo = Math.min(lo, Math.round(hC(x, z))); }
      if (bad) continue; ponds.push({ x: px, z: pz, rx: 9, rz: 7, L: lo }); break; } }
  for (const C of creeks) if (C.sink) ponds.push(C.sink); /* creeks that end in a hollow fill a small pool there */
  const pondE = (P, x, z) => Math.hypot((x - P.x) / P.rx, (z - P.z) / P.rz) + (fbm(x / 6, z / 6, S + 67, 2) - .5) * .25;
  // 5 x 5 blur of the raw land away from the channel, then the shaping: the height at one point without making a tile
  function makeCellH() { return (x, z) => { const d = rivDAt(x, z); let h; if (d < 17) h = rawAt(x, z); else { let a = 0; for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) a += rawAt(x + dx, z + dz); h = a / 25; }
    h = shape(x, z, h, d, wetAt(x, z, h, d)); return mods(x, z, h, d); }; }
  // where the highway crosses the river: the start is on the road 30 m north of the bridge, facing south over the valley
  let bz = D / 2; for (let k = 0; k < 40; k++) bz = riverZ(roadX(bz)); let bz0 = 1e9; { const Hn = net.H; for (let i = 0; i < Hn.n; i++) if (Hn.br[i]) bz0 = Math.min(bz0, Hn.z[i]); }
  const sz = Math.round(Math.min(bz - 30, bz0 - 16)), sx = Math.round(roadX(sz));
  const piers = net.finish(), fx = net.placeFx([sx, sz]); net.fxIndex(fx);
  const M = { W, D, S, seed: seed >>> 0, size, riverZ, rzK, bendAt, riflAt, riv, riverAt, roadX, roadK, rivDAt, roadDAt, roadHAt, net, near, piers, fx, ridges, raw, rawAt, wetAt, shape, mods, hC, cellH, farms, inFarm, nearFarm, creeks, creekPtsIn, ponds, pondE, EH, bridgeZ: bz, spawn: [sx, sz], ms: 0 };
  M.steads = planSteads(M); /* B8 farmsteads: yards, layouts, stories */
  M.ms = Date.now() - t0; M.times = { pre: tN - t0, roads: tF - tN, farms: tG - tF, grid: tC - tG, creeks: Date.now() - tC, fails }; return M; }

// ---- a tile: 256 x 256 m of full detail (plus a 16 m margin), the same steps and numbers as the 512 m test region ----
export function makeTile(M, tx, tz) {
  const { S, W: WW, D: DD } = M, x0 = tx * TILE - MG, z0 = tz * TILE - MG, N = TILE + 2 * MG, NN = N * N;
  const hgt = new Float32Array(NN), raw = new Float32Array(NN), rivD = new Float32Array(NN), roadD = new Float32Array(NN), wet = new Float32Array(NN), biome = new Uint8Array(NN);
  const wlev = new Int16Array(NN).fill(-1), wkind = new Uint8Array(NN), flow = new Float32Array(NN * 3), cbank = new Uint8Array(NN), R0 = Math.round;
  const rxn = new Float32Array(NN), rfl = new Float32Array(NN), bnd = new Float32Array(NN);
  // the road each cell belongs to (fhroads.js): kind (-1 none), side offset, centre height, distance along, direction, bridge flag, road id
  const rk = new Int8Array(NN).fill(-1), roff = new Float32Array(NN), rh = new Float32Array(NN), rs = new Float32Array(NN), rdir = new Float32Array(NN * 2), rbr = new Uint8Array(NN), rid = new Uint8Array(NN), cul = new Int16Array(NN).fill(-1);
  // raw land over the tile and 2 m more for the blur (the river at each cell from its nearest point on the centre line)
  const NR = N + 4, rawB = new Float32Array(NR * NR); for (let j = 0; j < NR; j++) for (let i = 0; i < NR; i++) { const x = x0 - 2 + i, z = z0 - 2 + j, r = M.riv(x, z), d = r.d, q = r.x, [zc, bd, rf] = M.riverAt(q);
    rawB[j * NR + i] = M.raw(x, z, d, z - zc, bd, rf); const ii = i - 2, jj = j - 2; if (ii >= 0 && jj >= 0 && ii < N && jj < N) { const k = jj * N + ii; rivD[k] = d; rxn[k] = q; rfl[k] = rf; bnd[k] = bd; } }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = x0 + i, z = z0 + j, k = j * N + i, d = rivD[k], q = M.near(x, z); roadD[k] = q.d;
    if (q.k >= 0) { rk[k] = q.k; roff[k] = q.off; rh[k] = q.h; rs[k] = q.s; rdir[k * 2] = q.dx; rdir[k * 2 + 1] = q.dz; rbr[k] = q.br; rid[k] = q.ri; }
    let h; if (d < 17) h = rawB[(j + 2) * NR + i + 2]; else { let a = 0; for (let dz = 0; dz < 5; dz++) for (let dx = 0; dx < 5; dx++) a += rawB[(j + dz) * NR + i + dx]; h = a / 25; }
    const w = M.wetAt(x, z, h, d); wet[k] = w; h = M.shape(x, z, h, d, w); hgt[k] = M.mods(x, z, h, d, q); raw[k] = hgt[k]; }
  const onRoad = k => rk[k] >= 0 && !rbr[k] && roadD[k] < FOOT[rk[k]] + .5; // a road's footprint (creeks pass under it in a culvert)
  const idx = (x, z) => { const i = x - x0, j = z - z0; return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
  // creeks: water columns within r of the path (r grows downstream), banks sloping up for 3 m beyond, never below the water beside them
  const pl = M.creekPtsIn(x0 - 8, z0 - 8, x0 + N + 8, z0 + N + 8);
  { const best = new Float32Array(NN).fill(99), lowL = new Int16Array(NN).fill(999), highL = new Int16Array(NN).fill(-999), fd = new Float32Array(NN * 2), rad = new Float32Array(NN);
    for (let q = 0; q < pl.length; q += 2) { const C = M.creeks[pl[q]], k = pl[q + 1], [x, z, dx, dz] = C.pts[k], t = k / C.pts.length, r = 1 + t * .9 + fbm(x / 20, z / 20, S + 65, 2) * .6, L = C.lev[k], slope = k > 3 ? C.lev[k - 4] - L : 0;
      for (let oz = -5; oz <= 5; oz++) for (let ox = -5; ox <= 5; ox++) { const cx = Math.round(x) + ox, cz = Math.round(z) + oz, i = idx(cx, cz); if (i < 0 || cx < 1 || cz < 1 || cx >= WW - 1 || cz >= DD - 1) continue; const d = Math.hypot(cx - x, cz - z);
        if (d > r + 3.2) continue; if (d < best[i]) { best[i] = d; rad[i] = r; fd[i * 2] = dx; fd[i * 2 + 1] = dz; flow[i * 3 + 2] = .45 + Math.min(1, slope * .5) * .6 + t * .2; }
        if (d <= r) lowL[i] = Math.min(lowL[i], L); highL[i] = Math.max(highL[i], L); } }
    for (let i = 0; i < NN; i++) { if (best[i] > 90 || rivD[i] < 10) continue; const d = best[i], r = rad[i];
      if (onRoad(i)) { if (lowL[i] < 999 && d <= r) { cul[i] = lowL[i]; flow[i * 3] = fd[i * 2]; flow[i * 3 + 1] = fd[i * 2 + 1]; } else flow[i * 3 + 2] = 0; continue; } /* the road stays; water runs through a box culvert under it */
      if (lowL[i] < 999 && d <= r) { const L = lowL[i]; wlev[i] = L; wkind[i] = 1; hgt[i] = L - (d < r * .45 && r > 1.4 ? 2 : 1); flow[i * 3] = fd[i * 2]; flow[i * 3 + 1] = fd[i * 2 + 1]; }
      else { const L = highL[i]; if (L < -900) continue; const t = Math.min(hgt[i], L + .3 + (d - r) * .9); hgt[i] = Math.max(L, t); cbank[i] = 1; flow[i * 3 + 2] = 0; } }
    // plunge pools below each fall, only where the pool is held in on every side
    for (let q = 0; q < pl.length; q += 2) { const C = M.creeks[pl[q]], k = pl[q + 1]; if (k < 1) continue; let fall = -1; for (let b = Math.max(1, k - 2); b <= k; b++) if (C.lev[b - 1] > C.lev[b]) fall = b; if (fall < 0) continue;
      const [x, z] = C.pts[k]; for (let oz = -2; oz <= 2; oz++) for (let ox = -2; ox <= 2; ox++) { const cx = Math.round(x) + ox, cz = Math.round(z) + oz, i = idx(cx, cz); if (i < 0) continue; const j = [idx(cx - 1, cz), idx(cx + 1, cz), idx(cx, cz - 1), idx(cx, cz + 1)]; if (j.some(v => v < 0)) continue;
        if (wlev[i] < 0 || wkind[i] !== 1 || rivD[i] < 10 || Math.hypot(cx - x, cz - z) > 1.6 || j.some(v => onRoad(v))) continue;
        if (j.some(v => wlev[v] >= 0 ? wlev[v] < wlev[i] - 1 : R0(hgt[v]) < wlev[i] - 1)) continue; hgt[i] = Math.min(hgt[i], wlev[i] - 2); flow[i * 3 + 2] = Math.max(flow[i * 3 + 2], 1.1); } } }
  // stock ponds
  for (const P of M.ponds) { if (P.x + 30 < x0 || P.x - 30 > x0 + N || P.z + 30 < z0 || P.z - 30 > z0 + N) continue;
    for (let oz = -11; oz <= 11; oz++) for (let ox = -13; ox <= 13; ox++) { const x = P.x + ox, z = P.z + oz, i = idx(x, z); if (i < 0) continue; const e = M.pondE(P, x, z);
      if (e < 1) { wlev[i] = P.L; wkind[i] = 2; hgt[i] = P.L - Math.max(1, Math.round((1 - e * e) * 2.4 + .2)); } else if (e < 1.45) { hgt[i] = Math.max(P.L + (e > 1.15 ? .6 : 0), hgt[i]); cbank[i] = 1; } }
    for (let oz = -24; oz <= 24; oz++) for (let ox = -26; ox <= 26; ox++) { const x = P.x + ox, z = P.z + oz, i = idx(x, z); if (i < 0) continue; const e = Math.hypot(ox / P.rx, oz / P.rz);
      if (e < 1 || e > 2.7 || M.inFarm(x, z) || roadD[i] < 8 || wlev[i] >= 0) continue; hgt[i] = Math.min(hgt[i], P.L + .6 + Math.max(0, e - 1.15) * 4.2); } }
  // swamp pools in the wetland hollows: the top cell turns to dark still water where every side holds it in
  { const pool = new Uint8Array(NN); for (let j = 2; j < N - 2; j++) for (let i = 2; i < N - 2; i++) { const k = j * N + i, x = x0 + i, z = z0 + j; if (wet[k] > .6 && wlev[k] < 0 && !cbank[k] && roadD[k] > 8 && fbm(x / 8, z / 8, S + 69, 2) > .5) pool[k] = 1; }
    for (let pass = 0, ch = 1; pass < 12 && ch; pass++) { ch = 0; for (let j = 2; j < N - 2; j++) for (let i = 2; i < N - 2; i++) { const k = j * N + i; if (!pool[k]) continue; const L = R0(hgt[k]);
      for (const q of [k - 1, k + 1, k - N, k + N]) if (!pool[q] && R0(hgt[q]) < L) { pool[k] = 0; ch = 1; break; } else if (pool[q] && R0(hgt[q]) !== L) { pool[k] = 0; ch = 1; break; } } }
    for (let k = 0; k < NN; k++) if (pool[k]) { const L = R0(hgt[k]); wlev[k] = L; wkind[k] = 3; hgt[k] = L - 1; } }
  // the river: every channel column below its level, flowing east, fastest mid-stream; riffles run fast
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (rivD[k] >= 16 || R0(hgt[k]) > WL - 1) continue; wlev[k] = WL; wkind[k] = 1;
    const q = rxn[k], dz = (M.riverAt(q + 1)[0] - M.riverAt(q - 1)[0]) / 2, l = Math.hypot(1, dz); flow[k * 3] = 1 / l; flow[k * 3 + 1] = dz / l; flow[k * 3 + 2] = (.25 + .75 * Math.max(0, 1 - (rivD[k] / 10) ** 2)) * (R0(hgt[k]) >= WL - 1 ? 1.5 : 1); }
  // biomes
  const slope = k => { const i = k % N, j = (k - i) / N; return Math.max(Math.abs(hgt[i < N - 1 ? k + 1 : k] - hgt[i > 0 ? k - 1 : k]), Math.abs(hgt[j < N - 1 ? k + N : k] - hgt[j > 0 ? k - N : k])) / 2; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, x = x0 + i, z = z0 + j; biome[k] = biomeOf(M, x, z, hgt[k], rivD[k], rk[k] < 0 || rbr[k] ? 99 : roadD[k] - FOOT[rk[k]], wlev[k] >= 0 && cul[k] < 0, cbank[k], wet[k], slope(k)); }
  return { tx, tz, x0, z0, N, hgt, rivD, roadD, wet, biome, wlev, wkind, flow, cbank, rxn, rfl, bnd, idx, slope, creekPts: pl, rk, roff, rh, rs, rdir, rbr, rid, cul }; }

export function biomeOf(M, x, z, h, d, rd, water, cbank, wet, sl) { const S = M.S; // rd: distance past the edge of a road's footprint (< 0 on it)
  if (rd < 0) return BIOME.road; if (d < 10) return BIOME.river; if (water) return BIOME.water; if (d < 16 || cbank) return BIOME.bank;
  if (M.inFarm(x, z)) return BIOME.farm; if (M.nearFarm(x, z, 9)) return BIOME.scrub; if (wet > .45) return BIOME.wetland;
  if (h > WL + 31 || sl > 1.3) return BIOME.hills; if (fbm(x / 110, z / 110, S + 25, 3) > .6 && h > WL + 10) return BIOME.pine;
  return fbm(x / 60, z / 60, S + 21, 3) > .675 ? BIOME.scrub : fbm(x / 90, z / 90, S + 23, 3) < .45 ? BIOME.meadow : BIOME.forest; }

// ---- the far view: height, colour and canopy at any point, from the macro plan only ----
const roadEdge = (M, x, z) => { const q = M.near(x, z); return q.k < 0 || q.br ? 99 : q.d - FOOT[q.k]; };
// B7: colours tuned so the far land reads like the blocks it stands in for, as seen from a distance (leaf tops, not the ground under them)
const COL = [[74, 98, 44], [46, 66, 36], [98, 106, 62], [128, 110, 76], [70, 82, 76], [96, 98, 64], [78, 90, 54], [120, 116, 100], [104, 100, 64], [74, 72, 70], [66, 80, 74]];
const FIELD = [[134, 110, 70], [158, 136, 82], [100, 110, 62]]; /* dead corn, dead wheat, the fallow strip going back to grass */
export function farSample(M, x, z, step) { const S = M.S, cx = Math.max(0, Math.min(M.W - 1, x)), cz = Math.max(0, Math.min(M.D - 1, z)), out = Math.max(Math.abs(x - cx), Math.abs(z - cz));
  let h = M.hC(cx, cz), d = M.rivDAt(cx, cz); if (out > 0) { const t = smooth(0, 400, out); h = h + (M.EH + (M.rawAt(x, z) - WL - 9) * .35 - h) * t; d = M.rivDAt(x, z); } /* past the map edge the land carries on, lower and gentler */
  const sl = step ? Math.max(Math.abs(M.hC(cx + step, cz) - h), Math.abs(M.hC(cx, cz + step) - h)) / step : 0, wet = d < 18 || d > 88 ? 0 : M.wetAt(cx, cz, h, d);
  const water = d < 9.5, b = water ? BIOME.river : biomeOf(M, cx, cz, h, d, out > 0 ? 99 : roadEdge(M, cx, cz), false, 0, wet, sl); let c = COL[b].slice(), rows = 0;
  if (b === BIOME.farm) { const F = M.inFarm(cx, cz); if (F) { const w3 = (F.x1 - F.x0) / 3, part = F.big ? (cx < F.x0 + w3 ? 0 : cx < F.x0 + 2 * w3 ? 1 : 2) : 0, edge = Math.min(cx - F.x0, F.x1 - cx, cz - F.z0, F.z1 - cz);
    c = FIELD[part].slice(); if (part === 0 && cz > F.z1 - (F.z1 - F.z0) * .22) c = [150, 132, 96]; else if (part < 2) rows = 1; if (edge < 3) { c = COL[BIOME.meadow].slice(); rows = 0; }
    if (F.stead && inYard(F.stead, cx, cz)) { c = [112, 106, 76]; rows = 0; } /* B8: the farmyard, worn grass and gravel */
    const v = .92 + hash(F.x0, F.z0, S + 7) * .16; for (let k = 0; k < 3; k++) c[k] *= v; } }
  const v = .9 + fbm(x / 23, z / 23, S + 301, 2) * .22; for (let k = 0; k < 3; k++) c[k] *= v;
  let canopy = 0; if (b === BIOME.forest || b === BIOME.pine) { canopy = (b === BIOME.pine ? 13 : 11) * smooth(.3, .48, fbm(x / 40, z / 40, S + 95, 2)) * (.75 + fbm(x / 14, z / 14, S + 97, 2) * .5); if (canopy > 1) canopy *= .8 + hash(Math.round(x / 2), Math.round(z / 2), S + 98) * .4; /* crowns: a ragged tree line on the ridges */ }
  else if (b === BIOME.wetland || b === BIOME.bank) canopy = 3 * fbm(x / 20, z / 20, S + 99, 2); else if (b === BIOME.scrub) canopy = 2;
  if (canopy > 1 && b === BIOME.forest) { const a = fbm(x / 33, z / 33, S + 93, 2); for (let k = 0; k < 3; k++) c[k] = c[k] * (1 - a * .35) + [92, 84, 44][k] * a * .35; } /* stands that are yellowing, as the near maples and hickories do */
  if (canopy > 4 && b !== BIOME.pine && fbm(x / 70, z / 70, S + 91, 2) > .7) { canopy *= .5; c = [58, 50, 42]; } /* the burned stands */
  return { h: water ? Math.max(h, WL - .12) : h, c, canopy, water, b, rows }; }
