// Phase B6: the road network of the large foothills world. Pure code (no DOM, no three.js), used by the macro plan (fhplan.js) on the
// main thread and in the terrain worker, so both always agree.
//
// Roads are polylines sampled every 4 m, each point with a graded height (the profile) and flags:
// - the highway: the old north-south line, now graded (at most 6 % climb, cut through hills, on embankments over low ground) and
//   lifted onto a proper bridge over the river
// - the river road: a county road along the north side of the valley, crossing the highway at a crossroads
// - the old bridge road: a county road that crossed the river further west on a bridge that was blown in the collapse
// - hollow roads: county roads off the highway, winding up into the hills towards the map edge
// - farm lanes: gravel and dirt tracks from each farm to the nearest road (added after the farms are placed)
// A point query (near) finds the road a cell belongs to: distance, side, centre height, distance along the road, direction.

export const KIND = { hwy: 0, county: 1, lane: 2 };
export const RW = [3.5, 2.5, 1.5]; // half width of the paved surface (lanes: the track)
export const SH = [1.5, 1, .5]; // shoulder beyond it
export const FOOT = RW.map((w, k) => w + SH[k]); // the road's whole footprint, half width
export const GRADE = [.06, .09, .14]; // steepest climb per metre
export const STEP = 4; // metres between road points
const CB = 32, MARGIN = 44; // query buckets and how far a road reaches into them

// C: { W, D, S, seed, WL, big, hq(x,z) land without roads, rivDAt, riverZ, roadX, ridges, hash, fbm, smooth, rng }
export function makeRoads(C) {
  const { W, D, S, WL, big, hq, rivDAt, hash, fbm, rng } = C, roads = [], junctions = [];
  const DECK = WL + 8; // bridge decks: 5 m of air over the river at its normal level

  // resample a list of [x, z] to STEP spacing
  function resample(raw) { const out = [raw[0]]; let carry = 0;
    for (let i = 1; i < raw.length; i++) { const [ax, az] = raw[i - 1], [bx, bz] = raw[i], L = Math.hypot(bx - ax, bz - az); if (L < 1e-6) continue; let t = STEP - carry;
      while (t <= L) { out.push([ax + (bx - ax) * t / L, az + (bz - az) * t / L]); t += STEP; } carry = L - (t - STEP); }
    const last = raw[raw.length - 1], pl = out[out.length - 1]; if (Math.hypot(last[0] - pl[0], last[1] - pl[1]) > 1) out.push(last); return out; }
  function mkRoad(kind, raw, name) { const P = resample(raw), n = P.length, r = { kind, name, n, x: new Float32Array(n), z: new Float32Array(n), s: new Float32Array(n), h: new Float32Array(n), br: new Uint8Array(n), pin: new Float32Array(n).fill(NaN), id: roads.length };
    for (let i = 0; i < n; i++) { r.x[i] = P[i][0]; r.z[i] = P[i][1]; if (i) r.s[i] = r.s[i - 1] + Math.hypot(r.x[i] - r.x[i - 1], r.z[i] - r.z[i - 1]); }
    r.len = r.s[n - 1]; roads.push(r); return r; }
  // graded height profile: the land along the line (bridges pinned to the deck, junctions pinned to the road they join),
  // blurred, then relaxed until no step between points climbs more than the grade allows
  function profile(r, minH, blur) { const n = r.n, a = new Float32Array(n), fix = new Uint8Array(n), g = GRADE[r.kind] * STEP;
    for (let i = 0; i < n; i++) { if (!isNaN(r.pin[i])) { a[i] = r.pin[i]; fix[i] = 1; } else if (r.br[i]) { a[i] = DECK; fix[i] = 1; } else a[i] = Math.max(minH, hq(r.x[i], r.z[i])); }
    for (let pass = 0; pass < 2; pass++) { const b = a.slice(); for (let i = 0; i < n; i++) { if (fix[i]) continue; let s = 0, c = 0; for (let q = -blur; q <= blur; q++) { const j = Math.max(0, Math.min(n - 1, i + q)); s += b[j]; c++; } a[i] = s / c; } }
    for (let it = 0; it < 6000; it++) { let worst = 0; const sweep = it % 2 ? [n - 2, -1, -1] : [0, n - 1, 1];
      for (let i = sweep[0]; i !== sweep[1]; i += sweep[2]) { const d = a[i + 1] - a[i], ex = Math.abs(d) - g; if (ex <= 1e-4) continue; worst = Math.max(worst, ex); const sg = Math.sign(d);
        if (fix[i] && fix[i + 1]) continue; if (fix[i]) a[i + 1] -= sg * ex; else if (fix[i + 1]) a[i] += sg * ex; else { a[i] += sg * ex / 2; a[i + 1] -= sg * ex / 2; } }
      if (worst < .002) break; }
    r.h.set(a); }
  const markBridge = (r, wide, gapD) => { for (let i = 0; i < r.n; i++) { const d = rivDAt(r.x[i], r.z[i]); if (d < wide) r.br[i] = gapD && d < gapD ? 2 : 1; } };
  const heightOn = (r, x, z) => { let bi = 0, bd = 1e18; for (let i = 0; i < r.n; i++) { const e = (r.x[i] - x) ** 2 + (r.z[i] - z) ** 2; if (e < bd) { bd = e; bi = i; } } return [bi, Math.sqrt(bd)]; };
  // the point on road r nearest (x, z) and where along r a line from a to b crosses it
  function crossing(r, line) { for (let i = 0; i < r.n - 1; i++) for (let j = 0; j < line.length - 1; j++) { const [p, q] = [line[j], line[j + 1]];
      const ax = r.x[i], az = r.z[i], bx = r.x[i + 1], bz = r.z[i + 1], d = (bx - ax) * (q[1] - p[1]) - (bz - az) * (q[0] - p[0]); if (Math.abs(d) < 1e-9) continue;
      const t = ((p[0] - ax) * (q[1] - p[1]) - (p[1] - az) * (q[0] - p[0])) / d, u = ((p[0] - ax) * (bz - az) - (p[1] - az) * (bx - ax)) / d;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return { i, j, x: ax + (bx - ax) * t, z: az + (bz - az) * t }; } return null; }

  // ---- the highway: same line as before (roadX), graded and bridged ----
  const hw = []; for (let z = -40; z <= D + 40; z += 2) hw.push([C.roadX(z), z]);
  const H = mkRoad(KIND.hwy, hw, 'Route 9'); markBridge(H, 21, 0); profile(H, WL + 3, 6);

  // ---- the river road: along the north side of the valley, 55-85 m off the water, crossing the highway ----
  const rr = []; for (let x = -40; x <= W + 40; x += 4) { let z = C.riverZ(x) - (62 + fbm(x / 300, 0, S + 401, 2) * 30); for (let k = 0; k < 40 && rivDAt(x, z) < 50; k++) z -= 2; rr.push([x, z]); }
  for (let pass = 0; pass < 6; pass++) for (let i = 1; i < rr.length - 1; i++) { const z = (rr[i - 1][1] + rr[i][1] * 2 + rr[i + 1][1]) / 4; if (rivDAt(rr[i][0], z) >= 48) rr[i][1] = z; }
  const RR = mkRoad(KIND.county, rr, 'River Road');
  { const c = crossing(H, rr); if (c) { const [i] = heightOn(RR, c.x, c.z), h = H.h[c.i]; for (let q = -1; q <= 1; q++) if (RR.pin[i + q] !== undefined) RR.pin[i + q] = h; junctions.push({ x: c.x, z: c.z, a: H.id, b: RR.id, cross: true }); } }
  profile(RR, WL + 3.5, 4);

  // ---- the old bridge road: crosses the river well west of the highway, its bridge blown in the collapse ----
  { const R = rng(C.seed, 'oldbridge'), bx = W * (.17 + R() * .08); let line = null;
    const zr = C.riverZ(bx), north = zr - 400 * Math.max(.5, big), south = D + 40, pts = [];
    for (let z = north; z <= south; z += 4) { const x = bx + Math.sin((z - zr) / 380 * 6.28) * 22 * big + (fbm(0, z / 160, S + 409, 2) - .5) * 30; pts.push([x, z]); }
    const c = crossing(RR, pts); if (c) { line = pts.slice(c.j); line[0] = [c.x, c.z]; }
    if (line) { const O = mkRoad(KIND.county, line, 'Old Mill Road'); markBridge(O, 19, 7); const [i] = heightOn(RR, c.x, c.z); O.pin[0] = RR.h[i]; profile(O, WL + 3, 4); junctions.push({ x: c.x, z: c.z, a: RR.id, b: O.id }); O.blown = true; } }

  // ---- hollow roads: off the highway, winding up into the hills, away from the river and the ridges ----
  { const R = rng(C.seed, 'hollows'), nH = big >= 1 ? 3 : 1, spots = big >= 1 ? [.16, .38, .84] : [.2];
    for (let q = 0; q < nH; q++) { const z0 = D * spots[q], x0 = C.roadX(z0), side = (q + (R() < .5 ? 0 : 1)) % 2 ? 1 : -1; let x = x0, z = z0, th = side > 0 ? 0 : Math.PI; const th0 = th, pts = [[x, z]];
      const maxL = (700 + R() * 700) * big; for (let L = 0; L < maxL; L += 4) {
        let turn = (fbm(L / 220, q * 7, S + 411, 2) - .5) * .05; // gentle wander
        const ax = x + Math.cos(th) * 40, az = z + Math.sin(th) * 40;
        for (const g of C.ridges) { const d = Math.hypot(ax - g.x, az - g.z); if (d < g.rx + 50) { const cr = Math.cos(th) * (g.z - z) - Math.sin(th) * (g.x - x); turn += cr > 0 ? -.03 : .03; } } // steer round the limestone ridges
        if (rivDAt(ax, az) < 160) { const cr = Math.cos(th) * (C.riverZ(ax) - az); turn += cr > 0 ? -.03 : .03; } // and away from the river
        if (L > 100 && Math.abs(ax - C.roadX(az)) < 120) { const cr = -Math.sin(th) * (C.roadX(az) - ax); turn += cr > 0 ? -.03 : .03; } // never back to the highway
        th += Math.max(-.035, Math.min(.035, turn)); th = th0 + Math.max(-1, Math.min(1, th - th0)); /* keeps heading out, never loops back */
        x += Math.cos(th) * 4; z += Math.sin(th) * 4; if (x < -30 || z < -30 || x > W + 30 || z > D + 30) break; pts.push([x, z]); }
      if (pts.length < 40) continue; const Hr = mkRoad(KIND.county, pts, ['Laurel Hollow Road', 'Coal Branch Road', 'Pike Ridge Road'][q % 3]);
      const [i] = heightOn(H, x0, z0); Hr.pin[0] = H.h[i]; profile(Hr, WL + 4, 4); junctions.push({ x: x0, z: z0, a: H.id, b: Hr.id }); } }

  // ---- query buckets ----
  let buck = new Map(), pBuck = new Map(); const bkey = (i, j) => j * 4096 + i;
  function index() { buck = new Map(); pBuck = new Map();
    for (const r of roads) for (let i = 0; i < r.n - 1; i++) { const x0 = Math.min(r.x[i], r.x[i + 1]) - MARGIN, x1 = Math.max(r.x[i], r.x[i + 1]) + MARGIN, z0 = Math.min(r.z[i], r.z[i + 1]) - MARGIN, z1 = Math.max(r.z[i], r.z[i + 1]) + MARGIN;
      for (let bj = Math.floor(z0 / CB); bj <= Math.floor(z1 / CB); bj++) for (let bi = Math.floor(x0 / CB); bi <= Math.floor(x1 / CB); bi++) { const k = bkey(bi + 64, bj + 64); let a = buck.get(k); if (!a) buck.set(k, a = []); a.push(r.id, i); } }
    for (const r of roads) for (let i = 0; i < r.n; i++) { const k = bkey(Math.floor(r.x[i] / 16) + 64, Math.floor(r.z[i] / 16) + 64); let a = pBuck.get(k); if (!a) pBuck.set(k, a = []); a.push(r.id, i); } }
  index();
  // the road a point belongs to. A cell inside the paved width of a bigger road belongs to it (a lane ends at the highway, the
  // highway wins at its own junctions); otherwise the nearest road. Fills and returns NR; NR.k = -1 when no road is within reach.
  const NR = { d: 99, off: 0, k: -1, h: 0, s: 0, dx: 0, dz: 1, br: 0, ri: -1, i: 0 };
  const bd = new Float64Array(3), bt = new Float64Array(3), bseg = new Int32Array(6), bsg = new Float64Array(3);
  function near(x, z) { const a = buck.get(bkey(Math.floor(x / CB) + 64, Math.floor(z / CB) + 64)); NR.k = -1; NR.d = 99; if (!a) return NR;
    bd.fill(1e18); for (let q = 0; q < a.length; q += 2) { const r = roads[a[q]], i = a[q + 1], k = r.kind, ax = r.x[i], az = r.z[i], ex = r.x[i + 1] - ax, ez = r.z[i + 1] - az, L2 = ex * ex + ez * ez || 1;
      let t = ((x - ax) * ex + (z - az) * ez) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; const px = ax + ex * t - x, pz = az + ez * t - z, d2 = px * px + pz * pz;
      if (d2 < bd[k]) { bd[k] = d2; bt[k] = t; bseg[k * 2] = r.id; bseg[k * 2 + 1] = i; bsg[k] = ex * (z - az) - ez * (x - ax); } }
    let k = -1; for (let c = 0; c < 3; c++) if (bd[c] < 1e17 && Math.sqrt(bd[c]) < RW[c] + .25) { k = c; break; }
    if (k < 0) { let m = 1e18; for (let c = 0; c < 3; c++) if (bd[c] < m) { m = bd[c]; k = c; } } if (k < 0 || bd[k] > MARGIN * MARGIN) return NR;
    const r = roads[bseg[k * 2]], i = bseg[k * 2 + 1], t = bt[k], d = Math.sqrt(bd[k]), ex = r.x[i + 1] - r.x[i], ez = r.z[i + 1] - r.z[i], L = Math.hypot(ex, ez) || 1;
    NR.d = d; NR.off = bsg[k] < 0 ? -d : d; NR.k = k; NR.h = r.h[i] + (r.h[i + 1] - r.h[i]) * t; NR.s = r.s[i] + L * t; NR.dx = ex / L; NR.dz = ez / L; NR.ri = r.id; NR.i = t < .5 ? i : i + 1;
    const b0 = r.br[i], b1 = r.br[i + 1]; NR.br = b0 && b1 ? (t < .5 ? b0 : b1) : 0; return NR; } // a bridge runs between its first and last bridge point
  const dist = (x, z) => near(x, z).d;

  // ---- farm lanes: from the middle of a farm's side nearest a road, a gravel track out to that road ----
  function addLanes(farms, inFarm) { const R = rng(C.seed, 'lanes'), samp = []; for (const r of roads) if (r.kind < 2) for (let i = 0; i < r.n; i += 2) if (!r.br[i] && near(r.x[i], r.z[i]).ri === r.id) samp.push(r.id, i); /* not inside another road (a junction) */
    for (const F of farms) { let bestL = null; const cx = (F.x0 + F.x1) / 2, cz = (F.z0 + F.z1) / 2;
      for (const [sx, sz] of [[cx, F.z0 - 7], [cx, F.z1 + 9], [F.x0 - 7, cz], [F.x1 + 7, cz]]) { for (let q = 0; q < samp.length; q += 2) { const r = roads[samp[q]], i = samp[q + 1], L = Math.hypot(r.x[i] - sx, r.z[i] - sz); if (L > 420 || (bestL && L >= bestL.L)) continue; bestL = { L, sx, sz, r, i }; } }
      if (!bestL) continue; const { sx, sz, r, i } = bestL, tx = r.x[i], tz = r.z[i], L = bestL.L, nx = -(tz - sz) / L, nz = (tx - sx) / L, wig = (R() - .5) * Math.min(30, L * .12), pts = []; let bad = false;
      const endT = Math.max(.5, 1 - (RW[r.kind] + .5) / L); // stop at the road's edge
      for (let t = 0; t <= endT + 1e-6; t += 4 / L) { const tt = Math.min(t, endT), b = Math.sin(tt * Math.PI) * wig, x = sx + (tx - sx) * tt + nx * b, z = sz + (tz - sz) * tt + nz * b;
        if (rivDAt(x, z) < 24 || (tt > .02 && inFarm(x, z))) { bad = true; break; } pts.push([x, z]); }
      if (bad || pts.length < 4) continue; if (pts.some(([x, z], j) => j < pts.length - 3 && dist(x, z) < RW[0] + 1 && near(x, z).ri !== r.id)) continue;
      const La = mkRoad(KIND.lane, pts, 'Farm lane'); La.pin[0] = F.h; La.pin[La.n - 1] = r.h[i]; La.farm = F; profile(La, WL + 3, 2); junctions.push({ x: tx, z: tz, a: r.id, b: La.id, lane: true }); }
    index(); }

  // ---- after the lanes: bridge spans and piers, and the things left on the roads (fhcol.js builds them column by column) ----
  const PIER = 18; // metres between bridge piers
  function pointAt(r, s) { const u = Math.max(0, Math.min(r.len, s)); let i = Math.min(r.n - 2, Math.floor(u / STEP)); while (i > 0 && r.s[i] > u) i--; while (i < r.n - 2 && r.s[i + 1] < u) i++;
    const L = r.s[i + 1] - r.s[i] || 1, t = (u - r.s[i]) / L, ex = r.x[i + 1] - r.x[i], ez = r.z[i + 1] - r.z[i], el = Math.hypot(ex, ez) || 1;
    return { x: r.x[i] + ex * t, z: r.z[i] + ez * t, h: r.h[i] + (r.h[i + 1] - r.h[i]) * t, dx: ex / el, dz: ez / el, i }; }
  function finish() {
    for (const r of roads) { r.spans = []; let a = -1; for (let i = 0; i <= r.n; i++) { const b = i < r.n && r.br[i] > 0; if (b && a < 0) a = i; if (!b && a >= 0) { r.spans.push([r.s[a], r.s[i - 1]]); a = -1; } }
      r.gap = null; { let g0 = -1, g1 = -1; for (let i = 0; i < r.n; i++) if (r.br[i] === 2) { if (g0 < 0) g0 = i; g1 = i; } if (g0 >= 0) r.gap = [r.s[g0], r.s[g1]]; } }
    const piers = []; for (const r of roads) for (const [s0, s1] of r.spans) { const n = Math.max(1, Math.round((s1 - s0) / PIER)), step = (s1 - s0) / n; for (let q = 1; q < n; q++) { const p = pointAt(r, s0 + q * step); piers.push({ ri: r.id, s: s0 + q * step, ...p }); } }
    return piers; }
  // things on the roads: wrecks, the evacuation jam on the highway bridge, the checkpoint past it, a burned pile-up at the crossroads,
  // a survivor barricade up a hollow, the closed old bridge with a car that went over. Each: { t, x, z, ry, ... , L, Wd, H }
  // (L x Wd footprint in metres for its solid cells, H blocks tall; ry turns local +z onto its facing)
  function placeFx(spawn) { const fx = [], R = rng(C.seed, 'roadfx'), ang = (dx, dz) => Math.atan2(dx, dz);
    const CARS = ['sedan', 'sedan', 'pickup', 'wagon', 'sedan', 'pickup', 'suv', 'van', 'burnt', 'wagon'];
    const car = (r, s, off, o = {}) => { const p = pointAt(r, s), back = o.back ? Math.PI : 0, yaw = ang(p.dx, p.dz) + back + (o.yaw || 0); fx.push({ t: 'car', kind: o.kind || CARS[Math.floor(R() * CARS.length)], x: p.x - p.dz * off, z: p.z + p.dx * off, ry: yaw, L: o.tip ? 6.4 : 6.6, Wd: o.tip ? 2.2 : 2.6, H: o.noHit ? 0 : 2, ...o }); };
    const prop = (t, r, s, off, o = {}) => { const p = pointAt(r, s); fx.push({ t, x: p.x - p.dz * off, z: p.z + p.dx * off, ry: ang(p.dx, p.dz) + (o.yaw || 0), L: 0, Wd: 0, H: 0, ...o }); };
    // (off: + is the left side looking along the road; lanes at +-1.75 m on the highway, +-1.25 on county roads)
    // the highway bridge: the evacuation jam, southbound lane, from the far end back past the start; a hole in the deck where one went through
    const sp = H.spans[0]; if (sp) { const [s0, s1] = sp, dir = H.z[H.n - 1] > H.z[0] ? 1 : -1, sSpawn = (() => { let b = 0, bd = 1e9; for (let i = 0; i < H.n; i++) { const d = Math.hypot(H.x[i] - spawn[0], H.z[i] - spawn[1]); if (d < bd) { bd = d; b = H.s[i]; } } return b; })();
      H.hole = [s0 + (s1 - s0) * .55, s0 + (s1 - s0) * .55 + 6]; const lane = 2.05 * dir; /* off > 0 is the right-hand side going along the road (south here): the southbound lane */
      for (let s = s1 - 4, q = 0; s > s0 - 130; s -= 8 + R() * 2.5, q++) { if (s > H.hole[0] - 5 && s < H.hole[1] + 5) continue; if (Math.abs(s - sSpawn) < 6) continue;
        const k = q === 3 ? 'bus' : q === 7 ? 'police' : q === 1 ? 'van' : undefined; car(H, s, lane + (R() - .5) * .5, { kind: k, yaw: (R() - .5) * .25, cond: 3, L: k === 'bus' ? 13 : 6.6 }); }
      car(H, s0 + (s1 - s0) * .3, 2.1 * dir, { yaw: 2.6, cond: 4, kind: 'burnt' }); /* one turned round in the open lane and burned */
      // the checkpoint past the south end: barriers across one lane then the other, sandbags, the vehicles they left, cones, remains
      const c0 = s1 + 30, JB = { L: .6, Wd: 3.2, H: 1 }; prop('jersey', H, c0, 1.9, JB); prop('jersey', H, c0 + .4, -1.5, { ...JB, yaw: .12, cond: 4 }); /* across the road, a chicane */
      prop('jersey', H, c0 + 9, -1.9, JB); prop('jersey', H, c0 + 9, 1.6, { ...JB, yaw: -.3 });
      for (const [s, off] of [[c0 - 2, 5.4], [c0 + 4, -5.5], [c0 + 6, 5.4]]) prop('sandbags', H, s, off, { yaw: Math.PI / 2, L: 3, Wd: 1, H: 1 });
      car(H, c0 + 16, 5.6 * dir, { kind: 'police', yaw: .35, cond: 3 }); car(H, c0 + 20, -5.8 * dir, { kind: 'ambopen', yaw: -.2, cond: 3 });
      for (let q = 0; q < 7; q++) prop(q % 3 ? 'cone' : 'barrel', H, c0 - 6 + R() * 26, (R() - .5) * 9, { yaw: R() * 6.28, tip: R() < .3 });
      prop('rsign', H, c0 - 10, 5.6, { kind: 'quar', yaw: Math.PI }); prop('rsign', H, c0 - 14, -5.6, { kind: 'hand', text: 'TURN BACK|INFECTED', yaw: Math.PI });
      for (let q = 0; q < 3; q++) prop('remains', H, c0 + 2 + R() * 12, (R() - .5) * 8, { yaw: R() * 6.28, kind: q ? 'skeleton' : 'fresh', pose: ['back', 'side', 'face'][q] });
      prop('rsign', H, s0 - 150, 5.6, { kind: 'bridgeice', yaw: Math.PI }); prop('rsign', H, s1 + 150, -5.6, { kind: 'bridgeice', yaw: 0 }); }
    // stalled and wrecked cars along the rest of the highway and the county roads
    for (const r of roads) { if (r.kind === 2) continue; const lane = r.kind ? 1.25 : 1.75, every = r.kind ? 520 : 300;
      for (let s = 60 + R() * every; s < r.len - 40; s += every * (.5 + R())) { if (r.spans.some(([a, b]) => s > a - 160 && s < b + 160)) continue; if (junctions.some(j => (j.a === r.id || j.b === r.id) && Math.hypot(pointAt(r, s).x - j.x, pointAt(r, s).z - j.z) < 40)) continue;
        const u = R(), side = R() < .5 ? 1 : -1;
        if (u < .45) car(r, s, lane * side, { back: side < 0, yaw: (R() - .5) * .4, cond: 3 }); // stalled in its lane
        else if (u < .75) car(r, s, (FOOT[r.kind] - .6) * side, { back: side < 0, yaw: (R() - .5) * .2, cond: 3 }); // pulled onto the shoulder
        else if (u < .9) car(r, s, (FOOT[r.kind] + 2.2) * side, { yaw: side * 1.2 + (R() - .5) * .5, tip: true, cond: 4, H: 0 }); // rolled into the ditch
        else { car(r, s, lane * side, { kind: 'burnt', yaw: (R() - .5) * 1.4, cond: 4 }); car(r, s + 7, -lane * side * .4, { kind: 'burnt', yaw: 1.2 + (R() - .5), cond: 4 }); } } } // a burned-out collision
    // a burned pile-up at the crossroads of the highway and the river road
    for (const j of junctions) if (j.cross) { const p = { x: j.x, z: j.z }; const rr = roads[j.b], [i] = heightOn(rr, p.x, p.z);
      car(rr, rr.s[i] - 16, 1.2, { kind: 'burnt', yaw: .5, cond: 4 }); car(rr, rr.s[i] - 24, -.6, { kind: 'burnt', yaw: -2.2, cond: 4, flip: true, H: 2 }); prop('rsign', rr, rr.s[i] - 12, 4.4, { kind: 'stop', yaw: Math.PI, lean: .5 }); prop('rsign', rr, rr.s[i] + 12, -4.4, { kind: 'stop', yaw: 0 }); }
    // stop signs where county roads meet the highway
    for (const j of junctions) if (!j.cross && !j.lane && roads[j.a].kind === 0) { const r = roads[j.b]; prop('rsign', r, 9, -(FOOT[1] + .6), { kind: 'stop', yaw: 0 }); prop('rsign', r, 30, FOOT[1] + .6, { kind: 'county', text: r.name.toUpperCase(), yaw: Math.PI }); }
    // a survivor barricade up the first hollow road: cars pushed across, pallets, tyres, a warning
    { const r = roads.find(o => o.kind === 1 && /Hollow|Branch|Pike/.test(o.name)); if (r && r.len > 420) { const s = 260 + R() * 80;
      car(r, s, .8, { yaw: Math.PI / 2 + .15, cond: 4, kind: 'pickup' }); car(r, s + 4, -1.4, { yaw: -Math.PI / 2 + .25, cond: 4 });
      for (let q = 0; q < 6; q++) prop(['pallet', 'tyre', 'tyre', 'barrel', 'pallet', 'tyre'][q], r, s - 4 + R() * 3, (R() - .5) * 6, { yaw: R() * 6.28 });
      prop('rsign', r, s - 10, FOOT[1] + .5, { kind: 'hand', text: 'KEEP OUT|WE SHOOT', yaw: Math.PI }); prop('rsign', r, s - 40, FOOT[1] + .5, { kind: 'hand', text: 'NO FOOD|NO MEDS|GO AROUND', yaw: Math.PI, lean: .3 }); } }
    // the old bridge: barriers and signs before the gap from both ends, and a car that went over, nose down in the river
    for (const r of roads) if (r.gap) { const [g0, g1] = r.gap;
      for (const [s, back] of [[Math.max(12, g0 - 70), 0], [Math.min(r.len - 12, g1 + 70), 1]]) { prop('roadblock', r, s, 0, { L: .5, Wd: 3, H: 0 }); prop('rsign', r, s - (back ? -4 : 4), (back ? -1 : 1) * (FOOT[1] + .3), { kind: 'bridgeout', yaw: back ? 0 : Math.PI }); }
      prop('rsign', r, g0 - 2, -1, { kind: 'hand', text: 'NO BRIDGE', yaw: Math.PI, lean: .4 });
      car(r, (g0 + g1) / 2 - 3, .8, { yaw: .3, rx: .95, sink: 1, cond: 4, H: 0, noHit: true }); }
    // handmade signs along the highway and the river road
    const HAND = ['TURN BACK', 'INFECTED|AHEAD', 'NO FUEL|NO FOOD', 'GOD HAS|LEFT US', 'MARTIAL LAW|SHOOT ON SIGHT', 'LOOTERS|WILL BE SHOT', 'HELP|4 ALIVE', 'CAMP|SOUTH >', 'DONT DRINK|THE WATER'];
    for (const r of roads) { if (r.kind === 2) continue; for (let s = 200 + R() * 300; s < r.len - 60; s += 500 + R() * 700) { if (r.spans.some(([a, b]) => s > a - 60 && s < b + 60)) continue; const side = R() < .5 ? 1 : -1;
      prop('rsign', r, s, side * (FOOT[r.kind] + .4), { kind: 'hand', text: HAND[Math.floor(R() * HAND.length)], yaw: (side > 0 ? Math.PI : 0) + (R() - .5) * .6, lean: R() < .3 ? R() * .5 : 0, fallen: R() < .12 }); } }
    // regular signs: route, speed limit, evacuation route, distance to Riverside
    { const town = { x: spawn[0], z: spawn[1] }; for (const r of roads) { if (r.kind === 2) continue; let q = 0;
      for (let s = 120 + R() * 120; s < r.len - 60; s += r.kind ? 480 : 380, q++) { if (r.spans.some(([a, b]) => s > a - 40 && s < b + 40)) continue; const back = q % 2 === 1, p = pointAt(r, s), dist = Math.hypot(p.x - town.x, p.z - town.z);
        const kind = r.kind ? ['speed35', 'curve', 'speed35'][q % 3] : ['route', 'speed55', 'evac', dist > 700 ? 'town' : 'route'][q % 4];
        prop('rsign', r, s, (back ? -1 : 1) * (FOOT[r.kind] + .5), { kind, yaw: back ? 0 : Math.PI, text: kind === 'town' ? 'RIVERSIDE ' + Math.max(1, Math.round(dist / 1609)) : undefined, lean: R() < .2 ? R() * .35 : 0, fallen: R() < .06 }); } } }
    return fx; }
  let fxB = new Map();
  function fxIndex(fx) { fxB = new Map(); fx.forEach((o, n) => { o.id = n; const rad = Math.max(o.L || 0, o.Wd || 0) / 2 + 1; for (let cz = Math.floor((o.z - rad) / 16); cz <= Math.floor((o.z + rad) / 16); cz++) for (let cx = Math.floor((o.x - rad) / 16); cx <= Math.floor((o.x + rad) / 16); cx++) { const k = bkey(cx + 64, cz + 64); let a = fxB.get(k); if (!a) fxB.set(k, a = []); a.push(o); } }); }
  const fxIn = (cx, cz) => fxB.get(bkey(cx + 64, cz + 64)) || [];
  // road points whose 16 m column is this one or a neighbour: [roadId, index, ...]
  const ptsNear = (cx, cz) => { const out = []; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const l = pBuck.get(bkey(cx + a + 64, cz + b + 64)); if (l) out.push(...l); } return out; };
  return { roads, junctions, near, dist, addLanes, DECK, H, RR, finish, placeFx, fxIndex, fxIn, ptsNear, pointAt, PIER }; }
