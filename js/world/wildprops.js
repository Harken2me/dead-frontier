// Phase B1.1: natural objects for the wilderness (fallen logs, branches, stumps, boulders, roots, driftwood, pinecones, stones, moss, deadfall).
// Voxel models like the other props; every piece is a separate placed object, so it can be removed or collected on its own.
// wildModel(type, seed, look, voxMesh, h3) -> THREE.Mesh, centred on its footprint, resting on y = 0.
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const WILD_LOOKS = {
  fallenlog: ['Oak', 'Pine', 'Birch', 'Hollow', 'Rotting', 'Burned'], branch: ['Short', 'Long', 'Forked'], treestump: ['Cut', 'Broken', 'Rotten', 'Burned'],
  boulder: ['Small', 'Medium', 'Large', 'Mossy', 'Limestone ledge'], roots: ['Exposed roots', 'Washed-out bank roots'], driftwood: ['Bleached log', 'Tangle'],
  pinecones: null, stones: ['Few', 'Scatter'], mosspatch: ['Round', 'Long'], deadfall: ['Small pile', 'Big pile'], shelffungi: ['Pale brackets', 'Orange (chicken of the woods)', 'Turkey tail']
};
const BARK = { oak: [96, 86, 74], pine: [126, 78, 54], birch: [204, 200, 188], dead: [128, 120, 108], burn: [30, 28, 28] };
// distance from p to segment a-b (3D) and t along it
function seg(px, py, pz, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L2 = dx * dx + dy * dy + dz * dz || 1; let t = ((px - a[0]) * dx + (py - a[1]) * dy + (pz - a[2]) * dz) / L2; t = Math.max(0, Math.min(1, t));
  const x = a[0] + dx * t - px, y = a[1] + dy * t - py, z = a[2] + dz * t - pz; return [Math.sqrt(x * x + y * y + z * z), t]; }
// a set of tubes: [a, b, r0, r1, kind]; returns hit {d, r, t, tube} for the closest tube containing p
function inTubes(T, x, y, z) { let best = null; for (const tb of T) { const [d, t] = seg(x, y, z, tb[0], tb[1]), rr = tb[2] + (tb[3] - tb[2]) * t; if (d <= rr && (!best || d / rr < best.f)) best = { d, r: rr, t, tb, f: d / rr }; } return best; }
export function wildModel(type, seed, lk, voxMesh, h3) {
  const r = k => h3(seed, k, 61), n = (x, y, z, k = 0) => h3(x, y, z, seed + k);
  if (type === 'fallenlog') { // 3.5-5 m trunk lying on the ground, settled into it, broken branch stubs, ends showing wood
    const S = 1 / 12, L = Math.round((3.5 + r(1) * 1.5) / S), R = Math.round((.2 + r(2) * .12) / S), nx = L + 2, ny = R * 2 + 3, nz = R * 2 + 8, cz = nz / 2, cy = R - 1; // sunk 1 voxel
    const sp = ['oak', 'pine', 'birch', 'oak', 'dead', 'burn'][lk], bark = BARK[sp], hollow = lk === 3, rot = lk === 4 || lk === 3, burn = lk === 5;
    const stubs = [[Math.round(L * .3), 1], [Math.round(L * .55), -1], [Math.round(L * .78), 1]].map(([x0, s]) => [[x0, cy + R * .5, cz + s * R * .6], [x0 + 4, cy + R + 3, cz + s * (R + 4)], 1.6, 1]);
    const m = voxMesh(nx, ny, nz, S, (x, y, z) => { const dx = x - 1, dy = y + .5 - cy, dz = z + .5 - cz, rr = Math.sqrt(dy * dy + dz * dz), taper = R * (1 - dx / L * .25);
      if (dx >= 0 && dx < L && rr <= taper) { if (hollow && rr < taper - 2.2 && dx > 2) return null; if (rot && n(x >> 1, y >> 1, z >> 1, 5) < .12 && rr > taper - 1.5) return null; // rotted gaps in the bark
        const end = dx < 1 || dx >= L - 1; if (end) { const ring = Math.abs(Math.sin(rr * 1.4)) > .8; return burn ? [26, 24, 24] : ring ? [140, 108, 74] : [176, 140, 96]; }
        const outer = rr > taper - 1.2; if (!outer) return [150, 120, 84]; if (burn) return n(x, y, z) < .2 ? [70, 68, 66] : mul(bark, .8 + n(x, y, z) * .4);
        let c = mul(bark, .82 + n(x, y >> 1, z, 1) * .3); if (sp === 'birch' && n(x >> 1, y, z, 2) < .14) c = [50, 46, 42];
        if (dy > R * .5 && n(x >> 1, 0, z >> 1, 3) < (rot ? .7 : .25)) c = mix(c, [64, 88, 40], .75); // moss on the top side
        if (rot && n(x, y, z, 4) < .15) c = mix(c, [110, 90, 62], .6); return c; }
      const h = inTubes(stubs, x, y + .5, z + .5); if (h && !burn) return mul(bark, .9); if (h && burn) return [24, 22, 22];
      if (rot && (lk === 4) && y === cy + R && n(x >> 2, 9, z >> 2, 6) < .08 && dx > 0 && dx < L) return [204, 178, 128]; // bracket fungi on the top
      return null; }, nx * S / 2, 0, nz * S / 2); return m; }
  if (type === 'branch' || type === 'deadfall') { // fallen branches: tapering tubes with twigs, a few clinging dead leaves
    const S = 1 / 16, big = type === 'deadfall', cnt = big ? (lk ? 9 : 5) : 1, nx = big ? 40 : (lk === 1 ? 40 : 24), nz = big ? 32 : 14, ny = big ? (lk ? 12 : 8) : 5, T = [];
    for (let b = 0; b < cnt; b++) { const a = big ? r(b) * 6.28 : (r(3) - .5) * .3, len = big ? 14 + r(b + 20) * 18 : nx - 4, cx = nx / 2, cz = nz / 2, y0 = big ? 1 + r(b + 40) * (ny - 4) : 1;
      const p0 = [cx - Math.cos(a) * len / 2, y0, cz - Math.sin(a) * len / 2], p1 = [cx + Math.cos(a) * len / 2, y0 + (big ? (r(b + 60) - .5) * 3 : .4), cz + Math.sin(a) * len / 2]; T.push([p0, p1, big ? 1.6 : (lk === 1 ? 1.9 : 1.4), .6]);
      for (let t = 0; t < 3; t++) { const f = .3 + t * .22, bp = [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f, p0[2] + (p1[2] - p0[2]) * f], ta = a + (t % 2 ? 1 : -1) * (.5 + r(b * 7 + t) * .6), tl = 4 + r(b * 9 + t) * 6;
        T.push([bp, [bp[0] + Math.cos(ta) * tl, bp[1] + (big ? .5 : 0), bp[2] + Math.sin(ta) * tl], .8, .5]); } }
    if (type === 'branch' && lk === 2) { const p = T[0][0], q = T[0][1]; T.push([[(p[0] + q[0]) / 2, 1, (p[2] + q[2]) / 2], [q[0] - 2, 1.5, q[2] + 6], 1.2, .6]); } // fork
    return voxMesh(nx, ny, nz, S, (x, y, z) => { const h = inTubes(T, x + .5, y + .5, z + .5); if (!h) return null; if (h.f < .5 && h.r > 1.2) return [150, 124, 90];
      if (n(x, y, z, 7) < .04) return n(x, y, z, 8) < .5 ? [150, 96, 44] : [120, 92, 50]; return mul([96, 80, 62], .8 + n(x, y, z, 9) * .35); }, nx * S / 2, 0, nz * S / 2); }
  if (type === 'treestump') { // cut, snapped, rotten or burned stump with a root flare
    const S = 1 / 16, R = 5 + Math.round(r(1) * 2), H = lk === 1 ? 14 + Math.round(r(2) * 6) : 8 + Math.round(r(3) * 4), nx = R * 2 + 10, nz = nx, ny = H + 8, c = nx / 2, burn = lk === 3, rot = lk === 2;
    const roots = Array.from({ length: 5 }, (_, i) => { const a = i / 5 * 6.28 + r(10 + i); return [[c + Math.cos(a) * R * .6, 1.5, c + Math.sin(a) * R * .6], [c + Math.cos(a) * (R + 4), .5, c + Math.sin(a) * (R + 4)], 2, .8]; });
    return voxMesh(nx, ny, nz, S, (x, y, z) => { const dx = x + .5 - c, dz = z + .5 - c, rr = Math.hypot(dx, dz), flare = R + Math.max(0, 3 - y) * .9;
      let top = H; if (lk === 1) top = H - 6 + Math.round(n(x, 0, z, 3) * 10 - Math.abs(dx) * .4); if (rot) top = H - Math.round(n(x >> 1, 0, z >> 1, 4) * 4);
      if (rr <= flare && y < top) { if (rot && rr < R - 2 && y > 2 && n(x, y, z, 5) < .5) return null; const surf = y === top - 1;
        if (surf && rr < R - 1) { if (burn) return [24, 22, 22]; if (lk === 0) return Math.abs(Math.sin(rr * 1.5)) > .82 ? [138, 104, 70] : [178, 142, 98]; return [150, 120, 84]; }
        if (rr < flare - 1.2 && !surf) return [150, 120, 84]; if (burn) return n(x, y, z) < .2 ? [70, 66, 64] : [30, 28, 28];
        let col = mul(BARK.oak, .8 + n(x, y >> 1, z, 1) * .35); if (rot || n(x >> 1, y, z >> 1, 6) < .2) col = mix(col, [64, 88, 40], y < 4 ? .7 : .3); return col; }
      if (rot && y > 2 && y < top && Math.abs(rr - flare - .5) < .6 && n(x >> 1, y, z >> 1, 8) < .1) return [206, 180, 130]; // fungus brackets
      const h = inTubes(roots, x + .5, y + .5, z + .5); if (h) return burn ? [32, 30, 30] : mul(BARK.oak, .85); return null; }, nx * S / 2, 0, nz * S / 2); }
  if (type === 'boulder') { // lumpy, half-buried stones; limestone ledge is a layered slab
    const S = 1 / 12, size = [.5, 1, 1.8, 1.1, 2.2][lk], nx = Math.round(size / S) + 4, nz = Math.round(size * (.7 + r(1) * .4) / S) + 4, ny = lk === 4 ? Math.round(.6 / S) : Math.round(size * .7 / S) + 2, cx = nx / 2, cz = nz / 2;
    return voxMesh(nx, ny, nz, S, (x, y, z) => { const u = (x + .5 - cx) / (nx / 2 - 1.5), w = (z + .5 - cz) / (nz / 2 - 1.5);
      if (lk === 4) { const edge = Math.max(Math.abs(u), Math.abs(w)) + n(x >> 1, y, z >> 1, 2) * .35; if (edge > 1) return null; const bed = Math.floor(y / 3), lip = y % 3 === 0; if (edge > 1 - bed * .08 - .05) return null;
        let c = mix([150, 144, 128], [176, 170, 154], n(x >> 1, bed, z >> 1, 3)); if (lip) c = mul(c, .78); if (y === ny - 1 && n(x >> 2, 0, z >> 2, 4) < .35) c = mix(c, [76, 96, 44], .7); return c; }
      const v = (y + .5) / (ny * .9), d = u * u + w * w + (v - .15) * (v - .15) * 2.2 + (n(x >> 1, y >> 1, z >> 1, 5) - .5) * .5; if (d > 1 || y < 0) return null;
      let c = mul([104, 100, 94], .82 + n(x, y, z, 6) * .3 + v * .12); if (n(x, y, z, 7) < .05) c = [150, 146, 138];
      if (lk === 3 && v > .35 && n(x >> 1, y >> 1, z >> 1, 8) < .75) c = mix(c, [64, 92, 40], .8); else if (v > .55 && n(x >> 2, 0, z >> 2, 9) < .25) c = mix(c, [150, 156, 124], .4); // moss or lichen on top
      if (y < 2) c = mix(c, [70, 58, 44], .45); return c; }, nx * S / 2, 0, nz * S / 2); }
  if (type === 'roots') { // roots snaking over and into the ground (bank roots: hanging down a cut bank)
    const S = 1 / 16, nx = 40, nz = 40, ny = lk ? 18 : 6, c = 20, T = [];
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + r(i); let p = [c + (lk ? 0 : Math.cos(a) * 3), lk ? 16 : 3, c + (lk ? (i - 3) * 4 : Math.sin(a) * 3)];
      for (let s2 = 0; s2 < 3; s2++) { const q = lk ? [p[0] + 3 + r(i * 5 + s2) * 4, Math.max(.5, p[1] - 4 - r(i + s2) * 3), p[2] + (r(i * 3 + s2) - .5) * 4] : [p[0] + Math.cos(a) * 6, Math.max(.5, p[1] - 1.2), p[2] + Math.sin(a) * 6 + (r(i * 3 + s2) - .5) * 3];
        T.push([p, q, 2.2 - s2 * .5, 1.7 - s2 * .5]); p = q; } }
    return voxMesh(nx, ny, nz, S, (x, y, z) => { const h = inTubes(T, x + .5, y + .5, z + .5); if (!h) return null; let col = mul([92, 76, 58], .8 + n(x, y, z) * .35); if (y < 2) col = mix(col, [64, 52, 40], .5); return col; }, nx * S / 2, 0, nz * S / 2); }
  if (type === 'driftwood') { // river-washed wood: bleached silver-grey, smooth, branches snapped short
    const S = 1 / 16, nx = 52, nz = 24, ny = lk ? 10 : 8, T = [];
    if (lk === 0) { T.push([[4, 3, 12], [48, 3.5, 13], 3.2, 2.2], [[18, 3, 12], [24, 5, 4], 1.2, .8], [[34, 3.4, 13], [40, 4, 21], 1.2, .7], [[48, 3.5, 13], [51, 3, 9], 2, 1]); }
    else for (let i = 0; i < 8; i++) { const a = r(i) * 3.14, l = 10 + r(i + 9) * 22, x0 = 26 - Math.cos(a) * l / 2, z0 = 12 - Math.sin(a) * l / 2; T.push([[x0, 1 + r(i + 20) * 6, z0], [x0 + Math.cos(a) * l, 1 + r(i + 30) * 6, z0 + Math.sin(a) * l], 1.3, .7]); }
    return voxMesh(nx, ny, nz, S, (x, y, z) => { const h = inTubes(T, x + .5, y + .5, z + .5); if (!h) return null; const g = .84 + n(x >> 1, y, z, 3) * .22; return mul(n(x, y, z, 4) < .1 ? [120, 112, 100] : [168, 162, 150], g); }, nx * S / 2, 0, nz * S / 2); }
  if (type === 'pinecones') { const S = 1 / 32, nx = 32, nz = 32, ny = 4, P = Array.from({ length: 5 }, (_, i) => [4 + r(i) * 24, 4 + r(i + 9) * 24, r(i + 17) < .5]);
    return voxMesh(nx, ny, nz, S, (x, y, z) => { for (const [px, pz, rot] of P) { const dx = (x + .5 - px) / (rot ? 3.6 : 1.8), dz = (z + .5 - pz) / (rot ? 1.8 : 3.6), dy = (y + .5 - 1.6) / 1.6; if (dx * dx + dz * dz + dy * dy <= 1) return (x + y + z) % 2 ? [110, 74, 46] : [84, 56, 36]; } return null; }, nx * S / 2, 0, nz * S / 2); }
  if (type === 'stones') { const S = 1 / 32, nx = 40, nz = 40, ny = 6, P = Array.from({ length: lk ? 12 : 5 }, (_, i) => [4 + r(i) * 32, 4 + r(i + 9) * 32, 1.5 + r(i + 17) * 3, r(i + 31)]);
    return voxMesh(nx, ny, nz, S, (x, y, z) => { for (const [px, pz, rad, tn] of P) { const d = ((x + .5 - px) / rad) ** 2 + ((z + .5 - pz) / (rad * .8)) ** 2 + ((y + .2) / (rad * .7)) ** 2; if (d <= 1) return mul(mix([110, 106, 100], [150, 138, 112], tn), .85 + n(x, y, z) * .3); } return null; }, nx * S / 2, 0, nz * S / 2); }
  if (type === 'mosspatch') { const S = 1 / 16, nx = lk ? 36 : 22, nz = 22, ny = 2;
    return voxMesh(nx, ny, nz, S, (x, y, z) => { const u = (x + .5 - nx / 2) / (nx / 2), w = (z + .5 - nz / 2) / (nz / 2), d = u * u + w * w + (n(x >> 1, 0, z >> 1, 2) - .5) * .7; if (d > 1) return null; if (y === 1 && (d > .55 || n(x, 1, z, 3) < .4)) return null;
      return mul(n(x, y, z, 4) < .1 ? [116, 132, 58] : [60, 84, 34], .85 + n(x, y, z, 5) * .3); }, nx * S / 2, 0, nz * S / 2); }
  if (type === 'shelffungi') { // brackets stepping up a trunk or log side; mount on a wall face
    const S = 1 / 32, nx = 18, ny = 22, nz = 8, C = [[[206, 186, 150], [186, 160, 120]], [[226, 134, 40], [240, 186, 70]], [[120, 110, 100], [170, 160, 140]]][lk];
    const shelves = [[3, 4, 7], [8, 9, 6], [4, 14, 5], [10, 18, 4]]; return voxMesh(nx, ny, nz, S, (x, y, z) => { for (const [x0, y0, w] of shelves) { if (y !== y0 && y !== y0 + 1) continue; const t = (x - x0) / w; if (t < 0 || t > 1) continue; const d = Math.round(Math.sin(t * Math.PI) * w * .7) + 1; if (z >= d) continue;
      return lk === 2 ? (Math.floor(z) % 2 ? C[0] : C[1]) : (y === y0 + 1 ? C[1] : C[0]); } return null; }, nx * S / 2, 0, 0); }
  return null;
}
