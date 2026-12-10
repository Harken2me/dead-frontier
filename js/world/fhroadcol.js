// Phase B6: roads in one 16 x 16 m column of the large foothills world (called from fhcol.js genColumn). Pure code like fhcol.js.
// Everything is decided per cell from the plan (fhroads.js through the tile arrays) and seeded hashes, so columns agree at their edges.
//
// - surface: asphalt (plain or his crack tiles), gravel shoulders, farm lanes with two dirt ruts and grass between; graded roads step
//   in half blocks. Overgrowth is an overlay in the road block's state (his DF_ROAD_005 tiles) plus separate plant blocks on top, so
//   each block clears on its own; paint (his faded yellow line, white edge lines) also sits in the state.
// - bridges: deck, curbs and parapets, girders, piers with caps, abutments; the blown old bridge with its broken lips and the fallen
//   deck in the river; the hole in the highway bridge
// - culverts: creeks run under roads in a concrete box
// - ditches: standing water and reeds in the low parts beside the road
// - things: guardrails on the embankments and bridge approaches, signs, wrecks, the checkpoint, barricades (decor + solid cells)
import { BIOME, WL, hash, fbm, rng } from './fhplan.js';
import { RW, FOOT, KIND } from './fhroads.js';

const OV_EDGE_W = 2, OV_EDGE_E = 3; // his overlay tiles with a grass strip down the west / east side
const PAINT_Y = 16, PAINT_W = 32, ALONG_X = 128, HALF = 64;

// c: { M, T, K, X0, Z0, put, get, setSt, surf, ix, nz, decor, isPlant, inC, half }
export function roadSurface(c) {
  const { M, T, K, X0, Z0, put, setSt, ix, nz, half } = c, { B } = K, S = M.S, net = M.net;
  const jn = net.junctions.filter(j => Math.abs(j.x - X0 - 8) < 40 && Math.abs(j.z - Z0 - 8) < 40);
  for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) { const k = ix(x, z); if (T.biome[k] !== BIOME.road || T.rbr[k]) continue;
    const kk = T.rk[k], off = T.roff[k], ao = Math.abs(off), s = T.rs[k], dx = T.rdir[k * 2], dz = T.rdir[k * 2 + 1], alongX = Math.abs(dx) > Math.abs(dz);
    const hf = T.hgt[k], h = Math.round(hf), v = nz(x, z, 701), w = nz(x, z, 702);
    // how far nature has got: county roads and lanes more than the highway, damp shady stretches far more, a few swallowed whole
    const damp = fbm(x / 70, z / 70, S + 703, 2), wild = (kk === 0 ? .8 : kk === 1 ? 1.4 : 2) * (.55 + damp * 1.1), lost = kk > 0 && fbm(x / 45, z / 45, S + 705, 2) > .7;
    let top, st = hf - h < -.25 ? HALF : 0, plant = 0;
    if (kk === KIND.lane) { // two dirt ruts, grass down the middle, the verges going back to meadow
      if (ao < .5) { top = v < .7 ? B.patchy : B.meadow; if (w < .55) plant = w < .3 ? B.tallGrass : w < .45 ? B.dryGrass : B.weeds; }
      else if (ao < 1.5) { top = v < .45 ? B.dryDirt : v < .75 ? B.gravel : v < .9 ? B.mud : B.patchy; if (top === B.patchy && w < .3) plant = B.dryGrass; }
      else { top = v < .5 ? B.patchy : v < .8 ? B.meadow : B.dryDirt; if (w < .5 * wild) plant = w < .2 ? B.tallGrass : w < .35 ? B.weeds : B.dryGrass; } }
    else if (ao < RW[kk]) { // asphalt
      const cracked = fbm(x / 16, z / 16, S + 707, 2) > (kk ? .5 : .58) || v < .06 || lost; top = cracked ? B.asphaltCracked : B.asphalt;
      const edge = ao >= RW[kk] - 1, xside = Math.sign(off * -dz); let ov = -1;
      if (lost) { ov = 8 + Math.floor(w * 4); plant = nz(x, z, 709) < .45 ? [B.tallGrass, B.weeds, B.tallGrass2, B.dryGrass, B.wildflowers][Math.floor(nz(x, z, 711) * 5)] : 0; }
      else if (edge && v < .6 * wild) { ov = !alongX ? (xside < 0 ? OV_EDGE_W : OV_EDGE_E) : [1, 5, 8][Math.floor(w * 3)]; if (nz(x, z, 709) < .3 * wild) plant = [B.tallGrass, B.weeds, B.dryGrass][Math.floor(nz(x, z, 711) * 3)]; }
      else if (cracked && v < .3 * wild) { ov = [7, 1, 5, 0][Math.floor(w * 4)]; if (nz(x, z, 709) < .12 * wild) plant = nz(x, z, 711) < .6 ? B.weeds : B.dryGrass; }
      else if (v < .05 * wild) ov = [0, 1, 6][Math.floor(w * 3)];
      if (ov >= 0) st |= ov + 1;
      // paint: his worn yellow line down the middle, white edge lines on the highway; none through junctions, worn off in places
      const nearJ = jn.some(j => Math.hypot(j.x - x, j.z - z) < (kk ? 12 : 16));
      if (!nearJ && !lost && nz(x, z, 713) > (kk ? .35 : .15)) { if (ao < .5 && (kk === 0 || (s % 12 + 12) % 12 < 4)) st |= PAINT_Y; else if (kk === 0 && ao >= RW[0] - 1) st |= PAINT_W; if (alongX) st |= ALONG_X; }
      if ((st & 48) === 0) st &= ~ALONG_X; }
    else { // shoulder: gravel giving way to grass and weeds
      top = v < .45 / wild ? B.gravel : v < .7 ? B.patchy : v < .85 ? B.dryDirt : B.meadow; if (nz(x, z, 715) < .5 * wild) plant = [B.tallGrass, B.weeds, B.dryGrass, B.tallGrass, B.cropWeeds, B.thorns][Math.floor(nz(x, z, 717) * 6)]; }
    put(x, h, z, top); if (st) setSt(x, h, z, st); if (st & HALF) half.add(x + ',' + z);
    put(x, h + 1, z, plant); }
}

// bridges: every cell under a deck footprint (T.rbr) gets its share of deck, parapet, girders, pier and abutment
export function roadBridges(c) {
  const { M, T, K, X0, Z0, put, get, setSt, ix, nz, surf } = c, { B } = K, net = M.net;
  for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) { const k = ix(x, z); if (!T.rbr[k] || T.rk[k] < 0) continue; const kk = T.rk[k], ao = Math.abs(T.roff[k]); if (ao >= FOOT[kk] + .3) continue;
    const r = net.roads[T.rid[k]], s = T.rs[k], y0 = Math.round(T.rh[k]), g = surf(x, z), span = r.spans.find(([a, b]) => s >= a - 2 && s <= b + 2) || [s, s];
    const gap = r.gap && s > r.gap[0] - 1 && s < r.gap[1] + 1, lip = gap && (s - r.gap[0] < 1.5 + nz(x, z, 721) * 2.5 || r.gap[1] - s < 1.5 + nz(x, z, 723) * 2.5);
    const hole = r.hole && s > r.hole[0] && s < r.hole[1] && ao < RW[kk] - .3 && T.roff[k] * 1 > -.5; // the hole: part of one lane where a car went through
    // piers (also standing in the gap of the blown bridge)
    const n = Math.max(1, Math.round((span[1] - span[0]) / net.PIER)), step = (span[1] - span[0]) / n; let pier = false; for (let q = 1; q < n; q++) if (Math.abs(s - (span[0] + q * step)) < .9) pier = true;
    if (pier) { if (ao < 2) for (let y = g; y <= y0 - 3; y++) put(x, y, z, B.concrete); if (ao < FOOT[kk]) put(x, y0 - 2, z, B.concrete); }
    // abutments where the deck meets the embankment at each end
    const end = s - span[0] < 2.2 || span[1] - s < 2.2; if (end && ao < FOOT[kk] + .3) for (let y = g; y <= y0 - 1; y++) put(x, y, z, B.concrete);
    if (gap && !lip) { // the blown span: deck gone, slabs of it lying in the river below
      if (nz(x, z, 725) < .34 && !pier) { const t = 1 + Math.floor(nz(x, z, 727) * 3); for (let y = g + 1; y <= Math.min(g + t, WL + 1); y++) put(x, y, z, B.concrete); } continue; }
    if (hole) { if (nz(x, z, 729) < .5) put(x, y0 - 1, z, B.concrete); continue; } // the broken edge of the hole: underside left in places
    const paved = ao < RW[kk]; put(x, y0 - 1, z, B.concrete);
    if (paved) { const cr = nz(x, z, 731) < (r.gap ? .6 : .3); put(x, y0, z, cr ? B.asphaltCracked : B.asphalt);
      let st = 0; if (Math.abs(ao) < .5 && nz(x, z, 733) > .3 && !r.gap) st |= PAINT_Y; else if (kk === 0 && ao >= RW[0] - 1 && nz(x, z, 735) > .2) st |= PAINT_W;
      if (st && Math.abs(T.rdir[k * 2]) > Math.abs(T.rdir[k * 2 + 1])) st |= ALONG_X; if (nz(x, z, 737) < (r.gap ? .3 : .08)) st |= (ao >= RW[kk] - 1 ? 2 : [1, 5, 7][Math.floor(nz(x, z, 739) * 3)]) + 1; if (st) setSt(x, y0, z, st);
      if (lip && nz(x, z, 741) < .2) put(x, y0, z, 0); }
    else { put(x, y0, z, B.concrete); if (ao >= FOOT[kk] - 1 && !(lip && nz(x, z, 743) < .5) && nz(x, z, 745) > .05) put(x, y0 + 1, z, B.concrete); } // curb and parapet, chipped away here and there
    if (ao < .5 || Math.abs(ao - (RW[kk] - 1)) < .5) put(x, y0 - 2, z, B.concrete); // girders under the deck
    if (get(x, y0 + 1, z) && c.isPlant(get(x, y0 + 1, z))) put(x, y0 + 1, z, 0); }
}

// culverts: a creek that meets a road runs under it through a concrete box
export function roadCulverts(c, flowOut) {
  const { T, K, X0, Z0, put, ix, surf } = c, { B } = K;
  for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) { const k = ix(x, z), L = T.cul[k]; if (L < 0) continue; const h = surf(x, z); if (L >= h) continue;
    put(x, L - 1, z, B.gravel); put(x, L, z, B.water); for (let y = L + 1; y < h; y++) put(x, y, z, B.concrete); put(x, L - 2, z, B.concrete);
    const sp = T.flow[k * 3 + 2]; if (sp > 0) flowOut(x, z, T.flow[k * 3], T.flow[k * 3 + 1], sp); }
}

// ditches: the low strip beside a road (not on an embankment) turns to mud, with rain standing in it where the ground holds it
export function roadDitches(c, busy) {
  const { T, K, X0, Z0, put, get, ix, nz, surf, isPlant, M } = c, { B } = K, S = M.S;
  for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) { const k = ix(x, z), kk = T.rk[k]; if (kk < 0 || kk > 1 || T.rbr[k] || T.biome[k] === BIOME.road || T.wlev[k] >= 0 || busy(x, z)) continue;
    const e = T.roadD[k] - FOOT[kk]; if (e < .3 || e > 2.4) continue; const h = surf(x, z); if (h > Math.round(T.rh[k]) - 1) continue; // only below the road
    const v = nz(x, z, 751); put(x, h, z, v < .5 ? B.mud : v < .75 ? B.patchy : B.riverMud);
    const held = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => { const q = ix(x + a, z + b); return q >= 0 && Math.round(T.hgt[q]) >= h && T.wlev[q] < 0; });
    const up = get(x, h + 1, z); if (up && !isPlant(up)) continue;
    if (held && fbm(x / 9, z / 9, S + 753, 2) > .56) { put(x, h, z, B.waterStill); put(x, h - 1, z, B.mud); put(x, h + 1, z, nz(x, z, 755) < .25 ? B.duckweed : 0); continue; }
    const w = nz(x, z, 757); put(x, h + 1, z, w < .3 ? B.reeds : w < .45 ? B.cattailsDead : w < .7 ? B.tallGrass : w < .8 ? B.rushes : 0); }
}

// guardrails, signs, wrecks and the rest: decor objects (one column owns each, by its centre) and the solid cells they stand on
export function roadThings(c) {
  const { M, T, K, X0, Z0, put, get, ix, nz, surf, decor, inC, isPlant } = c, { B } = K, net = M.net, seed = M.seed;
  const topAt = (x, z) => { const X = Math.floor(x), Z = Math.floor(z), kq = ix(X, Z); let y = Math.max(surf(X, Z), kq >= 0 && T.rbr[kq] ? Math.round(T.rh[kq]) : 0) + 4; /* on a bridge: the deck */ while (y > 0) { const id = get(X, y, Z); if (id && !isPlant(id) && id !== B.collide && !K.liquid[id]) break; y--; } return y + 1 - (c.half.has(X + ',' + Z) ? .5 : 0); };
  const solid = (x, z, y, n) => { const X = Math.floor(x), Z = Math.floor(z); if (!inC(X, Z)) return; for (let q = 0; q < n; q++) { const e = get(X, y + q, Z); if (!e || isPlant(e)) put(X, y + q, Z, B.collide); } };
  const sd = (x, z) => (Math.floor(x * 7) * 13 + Math.floor(z * 7) * 7) | 0;
  // guardrails: 4 m sections on embankments, bridge approaches and the outside of bends; some bent, some flattened, some gone
  const pts = net.ptsNear(X0 >> 4, Z0 >> 4);
  for (let q = 0; q < pts.length; q += 2) { const r = net.roads[pts[q]], i = pts[q + 1]; if (r.kind === KIND.lane || i >= r.n - 1 || r.br[i] || r.br[i + 1]) continue;
    const ex = r.x[i + 1] - r.x[i], ez = r.z[i + 1] - r.z[i], el = Math.hypot(ex, ez) || 1, dx = ex / el, dz = ez / el, s = r.s[i];
    if (net.junctions.some(j => (j.a === r.id || j.b === r.id) && Math.hypot(j.x - r.x[i], j.z - r.z[i]) < 22)) continue;
    const appr = r.spans.some(([a, b]) => (s > a - 48 && s < a) || (s > b - 4 && s < b + 44));
    const turn = i > 0 ? (dx * (r.z[i] - r.z[i - 1]) - dz * (r.x[i] - r.x[i - 1])) / STEPL(r, i) : 0;
    for (const side of [1, -1]) { const o = FOOT[r.kind] - .35, mx = (r.x[i] + r.x[i + 1]) / 2 - dz * o * side, mz = (r.z[i] + r.z[i + 1]) / 2 + dx * o * side; if (!inC(Math.floor(mx), Math.floor(mz))) continue;
      const fx = mx - dz * 4 * side, fz = mz + dx * 4 * side, kf = ix(Math.floor(fx), Math.floor(fz)); if (kf < 0) continue; const drop = (r.h[i] + r.h[i + 1]) / 2 - T.hgt[kf];
      const outer = turn * side < -.02; if (!(appr || drop > 2.2 || (outer && drop > .9))) continue;
      const u = hash(Math.floor(mx), Math.floor(mz), M.S + 761); if (u < .1) continue; // missing
      const v = u < .2 ? 2 : u < .3 ? 1 : 0, y = topAt(mx, mz); decor.push({ type: 'guardrail', v, x: mx, y, z: mz, ry: Math.atan2(-dz, dx) + (side < 0 ? Math.PI : 0), sd: sd(mx, mz), cond: 3 }); /* the beam faces the road */
      if (v !== 2) for (let t = -1.8; t <= 1.8; t += .5) solid(mx + dx * t, mz + dz * t, Math.floor(y), 1); } }
  // signs, wrecks, barricades, remains (placed with the plan, fhroads.js placeFx)
  for (const o of net.fxIn(X0 >> 4, Z0 >> 4)) { const cx = Math.floor(o.x), cz = Math.floor(o.z), mine = inC(cx, cz);
    let y = mine ? topAt(o.x, o.z) : 0; if (!mine) { const k = ix(cx, cz); if (k < 0) continue; y = Math.round(T.hgt[k]) + 1; }
    if (o.H) { const cs = Math.cos(o.ry), sn = Math.sin(o.ry), hl = o.L / 2, hw = o.Wd / 2; // solid footprint: L along the facing, Wd across
      for (let a = -hl + .25; a < hl; a += .5) for (let b = -hw + .25; b < hw; b += .5) { const px = o.x + sn * a + cs * b, pz = o.z + cs * a - sn * b; if (!inC(Math.floor(px), Math.floor(pz))) continue; solid(px, pz, Math.floor(topAt(px, pz)), o.H); } }
    if (!mine) continue; const base = { x: o.x, y, z: o.z, ry: o.ry, sd: sd(o.x, o.z), cond: o.cond ?? 3, road: 1 };
    if (o.t === 'car') { decor.push({ ...base, type: 'wreck', kind: o.kind, flip: o.flip ? 1 : 0, tip: o.tip ? 1 : 0, rx: o.rx || 0, y: o.sink ? WL - .6 : y }); continue; }
    if (o.t === 'rsign') { decor.push({ ...base, type: 'rsign', kind: o.kind, text: o.text, lean: o.lean || 0, fallen: o.fallen ? 1 : 0 }); continue; }
    if (o.t === 'remains') { decor.push({ ...base, type: 'remains', kind: o.kind, pose: o.pose }); continue; }
    decor.push({ ...base, type: o.t, v: o.t === 'jersey' ? 0 : undefined, tip: o.tip ? 1 : 0 }); }
  // log jams against the bridge piers that stand in the river, on the upstream (west) side
  for (const p of M.piers) { if (!inC(Math.floor(p.x), Math.floor(p.z)) || M.rivDAt(p.x, p.z) >= 10) continue; const R = rng(seed, 'jam', Math.floor(p.x), Math.floor(p.z));
    for (let q = 0; q < 4; q++) { const t = q === 0 ? 'fallenlog' : ['branch', 'driftwood', 'branch'][Math.floor(R() * 3)]; decor.push({ type: t, v: t === 'fallenlog' ? 1 + Math.floor(R() * 3) : Math.floor(R() * 2), x: p.x - 3.2 - R() * 1.6, y: WL + .62 + R() * .2, z: p.z + (R() - .5) * 2.4, ry: Math.PI / 2 + (R() - .5) * .7, sd: (q * 31 + Math.floor(p.z)) | 0, cond: 3 }); } }
}
const STEPL = (r, i) => Math.hypot(r.x[i] - r.x[i - 1], r.z[i] - r.z[i - 1]) || 1;
