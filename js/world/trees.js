// Phase B3: modular trees. Trunk (1 or 2x2, tapered by switching to branch blocks near the top), limbs that leave the trunk at
// species angles and split at their ends, leaf crowns built from noisy ellipsoid clusters around the branch tips (dense core,
// thin shell, open gaps for light), tufts on the outer surface to break the block outline. Every piece is an ordinary block,
// so a tree comes apart one block at a time. Damage states for the 1-3 years after the collapse: snapped, leaning, burned,
// fallen, standing dead. Same seed and position = same tree.
import * as Wd from '../world.js';
const { B } = Wd;

// species shape: trunk height range, limb count, limb elevation (radians from horizontal), limb length, crown cluster radius, flattening
export const SPECIES = {
  oak: { h: [7, 11], limbs: [4, 6], elev: [.25, .6], len: [3, 5.2], rad: [2.2, 3.1], flat: .72, split: .8, log: 'oak', lv: 'oak', tuft: 'oakTuft' },
  maple: { h: [8, 12], limbs: [3, 5], elev: [.6, 1], len: [2.4, 3.8], rad: [2.2, 2.8], flat: .85, split: .7, log: 'maple', lv: 'maple', tuft: 'mapleTuft' },
  hickory: { h: [10, 14], limbs: [3, 5], elev: [.8, 1.15], len: [1.8, 3], rad: [1.8, 2.4], flat: .95, split: .5, log: 'hickory', lv: 'hickory', tuft: 'hickoryTuft' },
  birch: { h: [7, 10], limbs: [2, 4], elev: [1, 1.3], len: [1.2, 2.2], rad: [1.4, 2], flat: 1.05, split: .3, log: 'birch', lv: 'birch', tuft: 'birchTuft', thin: .45 },
  willow: { h: [4, 6], limbs: [4, 5], elev: [.4, .8], len: [2.6, 3.8], rad: [1.9, 2.4], flat: .7, split: .6, log: 'willow', lv: 'willow', tuft: 'willowStrand' },
  pine: { h: [11, 17], log: 'pine' },
  dead: { h: [6, 10], limbs: [2, 4], elev: [.7, 1.2], len: [1.5, 2.6], log: 'dead' },
};
const SIZE = { young: .62, mature: 1, old: 1.3 };

export function growTree(sp, x, y, z, r, o = {}) { // y = ground block; the tree starts at y + 1
  const S = SPECIES[sp]; if (!S) return; const sc = SIZE[o.size || 'mature'], dmg = o.dmg || null;
  const LOG = B[S.log + 'Log'], LIMB = B[S.log + 'Limb'], BR = B[S.log + 'Branch'];
  const burned = dmg === 'burned', log = burned ? B.charredLog : LOG, limb = burned ? B.charredLimb : LIMB, br = burned ? B.charredBranch : BR;
  const LEAF = S.lv && B[S.lv + 'Leaves'], THIN = S.lv && (B[S.lv + 'Thin'] || LEAF), TUFT = S.tuft && B[S.tuft];
  const rng = (a) => a[0] + r() * (a[1] - a[0]);
  let h = Math.max(3, Math.round(rng(S.h) * sc));
  if (dmg === 'fallen') return fallen(); if (dmg === 'snapped') return snapped();
  const lean = dmg === 'leaning' ? [Math.cos(o.la ?? r() * 6.28) * (.22 + r() * .2), Math.sin(o.la ?? r() * 6.28) * (.22 + r() * .2)] : sp === 'willow' ? [(r() - .5) * .3, (r() - .5) * .3] : [0, 0];
  const thick = o.size === 'old' && sp !== 'birch' && sp !== 'willow' ? .62 : o.size === 'old' && sp === 'willow' ? .75 : 0; // share of the trunk that is 2x2
  const at = j => [x + Math.round(lean[0] * j), y + j, z + Math.round(lean[1] * j)];
  // trunk: full logs, 2x2 low down on old trees, thinning to an upright branch at the very top
  for (let j = 1; j <= h; j++) { const [a, b, c] = at(j), top = j >= h - (sp === 'pine' ? 2 : 0) && j > 2 && sp !== 'dead';
    put(a, b, c, top ? br : log, 0, true); if (j <= h * thick) { put(a + 1, b, c, log, 0, true); put(a, b, c + 1, log, 0, true); put(a + 1, b, c + 1, log, 0, true); } }
  if (thick || sc >= 1) roots(); // surface roots spreading from the base
  const top = at(h);
  if (sp === 'pine') return pine();
  if (sp === 'dead' || burned) return bare();
  // limbs: leave the trunk in the upper part, spread round it, split at the end; tips collect crown clusters
  const tips = [[top[0], top[1] + 1, top[2], 1]], n = Math.round(rng(S.limbs) * (sc < 1 ? .7 : 1)), a0 = r() * 6.28;
  for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.28 + (r() - .5) * .9, e = rng(S.elev), L = rng(S.len) * sc, j0 = Math.round(h * (.66 + r() * .24)), s = at(j0);
    const end = [s[0] + Math.cos(a) * Math.cos(e) * L, s[1] + Math.sin(e) * L, s[2] + Math.sin(a) * Math.cos(e) * L]; branch(s, end);
    if (r() < S.split) for (let q = 0; q < 2; q++) { const a2 = a + (q ? .7 : -.7) + (r() - .5) * .3, L2 = L * (.35 + r() * .25), e2 = e + .25; const e3 = [end[0] + Math.cos(a2) * Math.cos(e2) * L2, end[1] + Math.sin(e2) * L2, end[2] + Math.sin(a2) * Math.cos(e2) * L2]; branch(end, e3, true); tips.push([...e3, .75]); }
    else tips.push([...end, 1]); if (L > 2.6) tips.push([(s[0] + end[0]) / 2, (s[1] + end[1]) / 2 + .4, (s[2] + end[2]) / 2, .62]); }
  const R0 = rng(S.rad) * Math.sqrt(sc);
  for (const [cx, cy, cz, w] of tips) crown(cx, cy + .6, cz, R0 * w * (.85 + r() * .3), S.flat, S.thin || .22);
  if (sp === 'willow') curtains(R0);
  return;

  // ---- helpers ----
  function put(a, b, c, id, st = 0, wood = false) { if (!id) return; const v = Wd.get(a, b, c); if (v && !(Wd.isPlant(v) || (wood && Wd.DEF[v].nat === 'leaf'))) return; Wd.set(a, b, c, id); if (st) Wd.setState(a, b, c, st); }
  function limbAt(a, b, c, dx, dy, dz, thin) { // pick the limb block for the main direction: upright branch, or a limb turned along x or z
    const ax = Math.abs(dx), ay = Math.abs(dy), az = Math.abs(dz); if (ay >= ax && ay >= az) put(a, b, c, br, 0, true); else put(a, b, c, thin && r() < .15 ? br : limb, ax > az ? 1 : 0, true); }
  function branch(s, e, thin) { const dx = e[0] - s[0], dy = e[1] - s[1], dz = e[2] - s[2], L = Math.hypot(dx, dy, dz), n = Math.max(1, Math.ceil(L * 2)); let last = '';
    for (let i = 1; i <= n; i++) { const t = i / n, a = Math.round(s[0] + dx * t), b = Math.round(s[1] + dy * t), c = Math.round(s[2] + dz * t), k = a + ',' + b + ',' + c; if (k === last) continue; last = k; limbAt(a, b, c, dx, dy, dz, thin); } }
  function crown(cx, cy, cz, R, flat, hole) { const ri = Math.ceil(R + 1), ry = Math.ceil(R * flat + 1), sd = (x * 31 + z * 17 + Math.round(cx * 7 + cz * 3)) | 0;
    for (let dx = -ri; dx <= ri; dx++) for (let dy = -ry; dy <= ry; dy++) for (let dz = -ri; dz <= ri; dz++) { const a = Math.round(cx) + dx, b = Math.round(cy) + dy, c = Math.round(cz) + dz;
      const nz = Wd.hash(a * 3 + b, c * 3 - b, sd), d = Math.hypot(a - cx, (b - cy) / flat, c - cz) + (nz - .5) * 1.1; if (d > R) continue;
      const shell = d > R - 1.1; if (shell && Wd.hash(a, c * 7 + b, sd + 5) < hole) continue; // open gaps let light and sky through
      if (!shell && d < R - 2.2 && Wd.hash(c, a + b * 5, sd + 9) < .3) continue; // hollow inner crown (branches show, less to mesh)
      put(a, b, c, shell ? THIN : LEAF); }
    // tufts on top and round the outside of the crown: soft edges instead of block corners
    if (TUFT && sp !== 'willow') for (let dx = -ri; dx <= ri; dx++) for (let dz = -ri; dz <= ri; dz++) for (let dy = ry; dy >= -1; dy--) { const a = Math.round(cx) + dx, b = Math.round(cy) + dy, c = Math.round(cz) + dz, v = Wd.get(a, b, c);
      if (!v) continue; if (Wd.DEF[v].nat === 'leaf' && !Wd.isPlant(v) && !Wd.get(a, b + 1, c) && Wd.hash(a, c, b + sd) < .55) put(a, b + 1, c, TUFT); break; } }
  function curtains(R) { // willow: strands hanging from the underside of the crown, longest at the outer edge
    for (let dx = -R - 4; dx <= R + 4; dx++) for (let dz = -R - 4; dz <= R + 4; dz++) { const a = top[0] + Math.round(dx), c = top[2] + Math.round(dz); let b = top[1] + 4;
      while (b > y + 1 && !(Wd.get(a, b, c) && Wd.DEF[Wd.get(a, b, c)].nat === 'leaf')) b--; if (b <= y + 1) continue; const dist = Math.hypot(dx, dz); if (dist < 1.5 || Wd.hash(a, c, 71) < .5) continue;
      const len = Math.min(b - y - 2, Math.round(1 + dist * .45 + Wd.hash(c, a, 72) * 2)); for (let k = 1; k <= len; k++) put(a, b - k, c, TUFT); } }
  function roots() { for (let k = 0; k < 4; k++) { if (r() < .35) continue; const a = k / 4 * 6.28 + r() * .8, L = 1 + Math.round(r() * (thick ? 2 : 1)); for (let t = 1; t <= L; t++) { const cx = x + (thick ? .5 : 0) + Math.cos(a) * (t + (thick ? .5 : 0)), cz = z + (thick ? .5 : 0) + Math.sin(a) * (t + (thick ? .5 : 0));
      const ra = Math.round(cx), rc = Math.round(cz); if (!Wd.get(ra, y, rc) || Wd.get(ra, y + 1, rc) && !Wd.isPlant(Wd.get(ra, y + 1, rc))) break; put(ra, y + 1, rc, limb, Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? 1 : 0, true); } } }
  function pine() { // conical crown: needle layers every metre, wider on whorl years, drooping tips, bare lower trunk on mature trees
    const bare = Math.round(h * (sc >= 1 ? .35 : .18)), Rm = (2.4 + r() * .7) * Math.sqrt(sc), PL = B.pineLeaves, PT = B.pineTuft;
    for (let j = bare; j <= h; j++) { const t = (j - bare) / Math.max(1, h - bare), whorl = (j - bare) % 2 === 0, rr = Math.max(.6, Rm * (1 - t) * (whorl ? 1.08 : .78) + .4), [cx, cy, cz] = at(j);
      if (whorl && rr > 1.4) for (let k = 0; k < 4; k++) { const a = k * 1.571 + j; for (let q = 1; q < rr - 1.3; q++) limbAt(Math.round(cx + Math.cos(a) * q), cy, Math.round(cz + Math.sin(a) * q), Math.cos(a), 0, Math.sin(a)); }
      const ri = Math.ceil(rr); for (let dx = -ri; dx <= ri; dx++) for (let dz = -ri; dz <= ri; dz++) { if (!dx && !dz) continue; const d = Math.hypot(dx, dz) + (Wd.hash(cx + dx, cz + dz, cy) - .5) * .8; if (d > rr) continue;
        const edge = d > rr - 1, droop = edge && whorl && rr > 1.8 && Wd.hash(cx - dx, cz + dz, cy) < .5 ? -1 : 0; if (edge && Wd.hash(cx + dz, cz + dx, cy + 3) < .18) continue;
        put(cx + dx, cy + droop, cz + dz, PL); if (edge && Wd.hash(cx + dx, cz - dz, cy + 9) < .5 && !Wd.get(cx + dx, cy + droop + 1, cz + dz)) put(cx + dx, cy + droop + 1, cz + dz, PT); } }
    put(top[0], top[1] + 1, top[2], PL); put(top[0], top[1] + 2, top[2], PT); }
  function bare() { // standing dead or burned: broken top, a few bare limbs, a last few dead leaves
    for (let k = 0; k < Math.round(rng(SPECIES.dead.limbs)); k++) { const a = r() * 6.28, e = rng(SPECIES.dead.elev), L = rng(SPECIES.dead.len) * sc, s = at(Math.round(h * (.45 + r() * .45))); const end = [s[0] + Math.cos(a) * Math.cos(e) * L, s[1] + Math.sin(e) * L, s[2] + Math.sin(a) * Math.cos(e) * L]; branch(s, end, true);
      if (!burned && r() < .35) put(Math.round(end[0]), Math.round(end[1]) + 1, Math.round(end[2]), B.deadTuft); }
    if (burned) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { if (Math.hypot(dx, dz) > 2.3 || r() < .3) continue; const g = Wd.get(x + dx, y, z + dz); if (g && Wd.DEF[g].nat && Wd.DEF[g].nat !== 'rock') Wd.set(x + dx, y, z + dz, r() < .5 ? B.ash : B.scorched); const p = Wd.get(x + dx, y + 1, z + dz); if (p && Wd.isPlant(p)) Wd.set(x + dx, y + 1, z + dz, 0); } }
  function snapped() { // trunk broken a few metres up; the top lies beside it with its crown crushed into the ground
    const s = 2 + Math.floor(r() * 3); for (let j = 1; j <= s; j++) put(x, y + j, z, j === s ? BR : LOG, 0, true); const a = o.la ?? r() * 6.28, dx = Math.cos(a), dz = Math.sin(a), L = Math.max(3, h - s);
    for (let t = 1; t <= L; t++) { const a1 = Math.round(x + dx * (t + 1)), c1 = Math.round(z + dz * (t + 1)), g = ground(a1, c1); if (g < 0 || g > y + 2) break; put(a1, g + 1, c1, t < L * .7 ? LOG : LIMB, Math.abs(dx) > Math.abs(dz) ? 1 : 0, true); }
    if (LEAF) { const ex = Math.round(x + dx * (L + 2)), ez = Math.round(z + dz * (L + 2)), g = ground(ex, ez); if (g > 0) for (let q = 0; q < 14; q++) { const a1 = ex + Math.round((r() - .5) * 4), c1 = ez + Math.round((r() - .5) * 4), g1 = ground(a1, c1); if (g1 > 0) put(a1, g1 + 1, c1, r() < .6 ? B.deadLeaves : THIN); } } }
  function fallen() { // whole tree down: root plate standing up at the base, trunk along the ground, dying crown at the end
    const a = o.la ?? r() * 6.28, dx = Math.cos(a), dz = Math.sin(a), st = Math.abs(dx) > Math.abs(dz) ? 1 : 0, px = -dz, pz = dx;
    for (let u = -1; u <= 1; u++) for (let v = 0; v <= 2; v++) { if (Math.abs(u) + v > 2 && v === 2) continue; put(Math.round(x + px * u), y + 1 + v, Math.round(z + pz * u), v === 2 ? B.dirt : r() < .5 ? B.dirt : B.soilDark || B.dirt); } // root plate
    const L = Math.max(4, h); let ex = x, ez = z, eg = y;
    for (let t = 1; t <= L; t++) { const a1 = Math.round(x + dx * t), c1 = Math.round(z + dz * t), g = ground(a1, c1); if (g < 0 || g > eg + 1) break; put(a1, g + 1, c1, t < L * .75 ? LOG : LIMB, st, true); ex = a1; ez = c1; eg = g; }
    if (LEAF) for (let q = 0; q < 18; q++) { const a1 = ex + Math.round((r() - .5) * 5), c1 = ez + Math.round((r() - .5) * 5), g = ground(a1, c1); if (g > 0 && g <= eg + 1) put(a1, g + 1 + (r() < .3 ? 1 : 0), c1, r() < .55 ? B.deadLeaves : r() < .5 ? THIN : B.deadTuft); }
    for (let k = 0; k < 2; k++) { const a1 = Math.round(x + dx * (2 + k * 3) + px), c1 = Math.round(z + dz * (2 + k * 3) + pz), g = ground(a1, c1); if (g > 0) put(a1, g + 1, c1, LIMB, st ? 0 : 1, true); } } // side limbs that broke off underneath
  function ground(a, c) { for (let b = y + 4; b > y - 6; b--) { const v = Wd.get(a, b, c); if (v && Wd.DEF[v].solid && Wd.DEF[v].nat !== 'leaf' && Wd.DEF[v].nat !== 'tree') return b; } return -1; }
}
