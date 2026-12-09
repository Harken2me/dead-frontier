// Phase B3 / B3.1: modular trees built from ordinary blocks, so a tree comes apart one block at a time.
// A tree grows like one: a tapering trunk with a flared, rooted base, limbs that fork two or three times, and leaf clusters
// on the branch tips (the foliage follows the branches, not the other way round). Every wood step is face-connected, and a
// connectivity pass walks each tree from its base and removes anything that is not attached. Damage states for the
// 1-3 years after the collapse: snapped, leaning, burned, fallen (uprooted, root plate up), rotten log, stumps, standing dead.
// Same seed and position = same tree.
import * as Wd from '../world.js';
const { B } = Wd;

// trunk: height range and the share of it that is bare trunk before the crown; limbs: count, elevation (radians), length,
// fork depth, fork spread, length decay; leaf cluster radius and flattening; lean = how lopsided the crown may grow
export const SPECIES = {
  oak: { h: [5, 7], crown: .45, limbs: [3, 5], elev: [.2, .55], len: [3, 4.6], depth: 2, spread: .7, decay: .6, leafR: [1.7, 2.3], flat: .72, lean: .35, log: 'oak', lv: 'oak', tuft: 'oakTuft' },
  maple: { h: [6, 8], crown: .55, limbs: [2, 3], elev: [.75, 1.05], len: [2.6, 3.4], depth: 3, spread: .55, decay: .66, leafR: [1.5, 2], flat: .9, lean: .2, leader: true, log: 'maple', lv: 'maple', tuft: 'mapleTuft' },
  hickory: { h: [9, 12], crown: .62, limbs: [3, 5], elev: [.55, .95], len: [1.6, 2.6], depth: 1, spread: .6, decay: .6, leafR: [1.4, 1.9], flat: 1, lean: .15, leader: true, log: 'hickory', lv: 'hickory', tuft: 'hickoryTuft' },
  birch: { h: [6, 9], crown: .5, limbs: [2, 4], elev: [.85, 1.2], len: [1.2, 2], depth: 1, spread: .5, decay: .6, leafR: [1.1, 1.5], flat: 1.1, lean: .25, leader: true, thin: .45, slim: true, log: 'birch', lv: 'birch', tuft: 'birchTuft' },
  willow: { h: [3, 5], crown: .3, limbs: [4, 6], elev: [.75, 1.1], len: [2.4, 3.4], depth: 1, spread: .8, decay: .7, leafR: [1.5, 2], flat: .75, lean: .3, log: 'willow', lv: 'willow', tuft: 'willowStrand' },
  pine: { h: [11, 16], log: 'pine' },
  dead: { h: [6, 10], log: 'dead' },
};
const SIZE = { young: .62, mature: 1, old: 1.32 };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const N18 = []; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const n = Math.abs(dx) + Math.abs(dy) + Math.abs(dz); if (n === 1 || n === 2) N18.push([dx, dy, dz]); }
const dirOf = (az, el) => [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)];

export function growTree(sp, x, y, z, r, o = {}) { // y = ground block; the tree starts at y + 1. Returns { cells, removed }
  const S = SPECIES[sp]; if (!S) return null; const sc = SIZE[o.size || 'mature'], dmg = o.dmg || null;
  const burned = dmg === 'burned', LOG = burned ? B.charredLog : B[S.log + 'Log'], LIMB = burned ? B.charredLimb : B[S.log + 'Limb'], BR = burned ? B.charredBranch : B[S.log + 'Branch'], ROOT = burned ? B.charredRoot : B[S.log + 'Root'];
  let LEAF = S.lv && B[S.lv + 'Leaves'], THIN = S.lv && (B[S.lv + 'Thin'] || LEAF); const TUFT = S.tuft && B[S.tuft];
  const mapleMix = sp === 'maple' ? r() : 1; if (mapleMix < .3) { LEAF = B.mapleGreen; THIN = B.mapleGreenThin; } else if (mapleMix < .45) { LEAF = B.mapleAutumn; THIN = B.mapleAutumnThin; } // some maples still green, some fully turned
  const rng = a => a[0] + r() * (a[1] - a[0]), placed = new Map(), seeds = [];
  const h = Math.max(3, Math.round(rng(S.h) * sc)), leanDir = r() * 6.28, lop = [Math.cos(leanDir) * (S.lean || 0), 0, Math.sin(leanDir) * (S.lean || 0)]; // lopsided crowns lean toward their light
  seeds.push([x, y + 1, z]);
  if (dmg === 'fallen') fallen(); else if (dmg === 'snapped') snapped(); else if (dmg === 'stump' || dmg === 'broken') stump(dmg === 'broken'); else if (dmg === 'rotten') rotten();
  else if (sp === 'pine') pine(); else if (sp === 'dead') deadTree(); else if (burned) burnedTree();
  else if (S.slim && sc >= 1 && r() < .45) { const n = 2 + (r() < .4 ? 1 : 0); for (let k = 0; k < n; k++) { const a = k / n * 6.28 + r(), bx = x + Math.round(Math.cos(a) * 1.6), bz = z + Math.round(Math.sin(a) * 1.6); /* stems 2-3 m apart, so they never touch */ seeds.push([bx, y + 1, bz]); deciduous(bx, bz, .8 + r() * .2, [Math.cos(a) * .18, 0, Math.sin(a) * .18]); } } // birch clump
  else deciduous(x, z, 1, dmg === 'leaning' ? [Math.cos(o.la ?? leanDir) * (.25 + r() * .15), 0, Math.sin(o.la ?? leanDir) * (.25 + r() * .15)] : sp === 'willow' ? [lop[0] * .5, 0, lop[2] * .5] : [0, 0, 0]);
  const removed = connect(); return { cells: placed.size, removed };

  // ---- placing ----
  function put(a, b, c, id, st = 0, wood = false) { if (!id) return false; const v = Wd.get(a, b, c); if (v && !(Wd.isPlant(v) || (wood && Wd.DEF[v].nat === 'leaf'))) return false; Wd.set(a, b, c, id); Wd.setState(a, b, c, st); placed.set(a + ',' + b + ',' + c, id); return true; }
  function isWood(id) { return !!id && !Wd.DEF[id].plant && (Wd.DEF[id].nat === 'tree' || Wd.DEF[id].nat === 'burn'); }
  function woodAt(a, b, c, axis, kind, lv = 1) { // axis 0 x, 1 y, 2 z of the step; kind 'log' full trunk block (bark all round, state 8), 'limb' at thickness level lv
    if (kind === 'log') return put(a, b, c, LOG, (axis === 0 ? 1 : axis === 2 ? 2 : 0) | 8, true);
    return axis === 1 ? put(a, b, c, BR, lv << 3, true) : put(a, b, c, LIMB, (axis === 0 ? 1 : 0) | lv << 3, true); }
  function cut(a, b, c) { const v = Wd.get(a, b, c); if (v && Wd.DEF[v].top && !Wd.DEF[v].shape) Wd.setState(a, b, c, Wd.getState(a, b, c) & 7); } // this log end was cut or snapped: show the rings
  // a face-connected path of wood from p to q: whenever the rounded line moves on two axes at once, step one axis at a time
  function seg(p, q, kind, lv0 = 1, lv1 = lv0) { let cur = p.map(Math.round); const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], n = Math.max(1, Math.ceil(Math.hypot(...d) * 2)), out = [];
    const order = [0, 1, 2].sort((a, b) => Math.abs(d[b]) - Math.abs(d[a]));
    for (let i = 1; i <= n; i++) { const t = i / n, nx = [Math.round(p[0] + d[0] * t), Math.round(p[1] + d[1] * t), Math.round(p[2] + d[2] * t)];
      let mv = order.filter(ax => cur[ax] !== nx[ax]);
      const ci = Wd.get(cur[0], cur[1], cur[2]); if (kind === 'limb' && mv.length >= 2 && ci && Wd.DEF[ci].conn) { /* the first step off a trunk is always square */ if (mv.length === 3) { const ax = mv[2]; cur = cur.slice(); cur[ax] = nx[ax]; woodAt(cur[0], cur[1], cur[2], ax, kind, t < .5 ? lv0 : lv1); out.push(cur); }
        cur = cur.slice(); cur[mv[0]] = nx[mv[0]]; cur[mv[1]] = nx[mv[1]]; woodAt(cur[0], cur[1], cur[2], mv.includes(1) ? 1 : mv.includes(0) ? 0 : 2, kind, t < .5 ? lv0 : lv1); out.push(cur); continue; } // a slanting limb steps diagonally (drawn as a fine slant)
      for (const ax of order) while (cur[ax] !== nx[ax]) { cur = cur.slice(); cur[ax] += Math.sign(nx[ax] - cur[ax]); woodAt(cur[0], cur[1], cur[2], ax, kind, t < .5 ? lv0 : lv1); out.push(cur); } }
    if (kind === 'limb') for (let i = 1; i + 1 < out.length; i++) { const A = out[i - 1], Bc = out[i], C = out[i + 1], da = Math.abs(A[0] - C[0]) + Math.abs(A[1] - C[1]) + Math.abs(A[2] - C[2]);
      const ia = Wd.get(A[0], A[1], A[2]), kb = Bc.join(','); if (da !== 2 || Math.max(Math.abs(A[0] - C[0]), Math.abs(A[1] - C[1]), Math.abs(A[2] - C[2])) !== 1 || !ia || !Wd.DEF[ia].conn || !placed.has(kb) || !Wd.DEF[placed.get(kb)].conn) continue;
      Wd.set(Bc[0], Bc[1], Bc[2], 0); Wd.setState(Bc[0], Bc[1], Bc[2], 0); placed.delete(kb); i++; } // cut the inside corner of each L so the limb runs on the slant
    return out; }
  function trunk(bx, bz, top, lean, thick) { // cells of the trunk, base to top; 2x2 low down on old trees, thin branch blocks at the very top
    let last = [bx, y + 1, bz]; woodAt(bx, y + 1, bz, 1, S.slim ? 'limb' : 'log', 0); /* birch: slim trunks, not 1 m logs */ const cells = [last];
    for (let j = 2; j <= top; j++) { const q = [bx + lean[0] * j, y + j, bz + lean[2] * j]; for (const c of seg(last, q, S.slim || (j > top - 2 && top > 4 && !thick) ? 'limb' : 'log', S.slim ? (j > top * .6 ? 1 : 0) : j === top ? 1 : 0)) cells.push(c); last = q.map(Math.round); }
    if (thick) for (const [a, b, c] of cells) if (b - y <= cells.length * thick) { put(a + 1, b, c, LOG, 8, true); put(a, b, c + 1, LOG, 8, true); put(a + 1, b, c + 1, LOG, 8, true); }
    return cells; }
  function roots(bx, bz, n, wide) { // surface roots: thick at the flared base, thinning to tips, some forking; low and half sunk into the soil
    const run = (ox, oz, a, L, lv0) => { let lx = null, lz = null, out = null;
      for (let t = 1; t <= L; t++) { const cx = Math.round(ox + Math.cos(a) * t), cz = Math.round(oz + Math.sin(a) * t); if (cx === lx && cz === lz) continue;
        const g = Wd.get(cx, y, cz), above = Wd.get(cx, y + 1, cz); if (!g || !Wd.DEF[g].solid) break; if (isWood(above)) { lx = cx; lz = cz; continue; } if (above && !Wd.isPlant(above)) break;
        const lv = Math.min(3, lv0 + Math.floor((t - 1) / Math.max(1, L / 2.5))), st = (Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? 1 : 0) | lv << 3;
        if (lx !== null && lx !== cx && lz !== cz) put(cx, y + 1, lz, ROOT, st); // keep the root face-connected round a diagonal
        put(cx, y + 1, cz, ROOT, st); lx = cx; lz = cz; if (t === 2) out = [cx, cz, lv]; } return out; };
    for (let k = 0; k < n; k++) { const a = k / n * 6.28 + r() * .7, ox = bx + (wide ? .5 : 0), oz = bz + (wide ? .5 : 0), L = 1 + Math.round(r() * (wide ? 3 : 2)) + (wide ? 1 : 0);
      const mid = run(ox, oz, a, L, wide ? 0 : 1); if (mid && wide && r() < .6) run(mid[0], mid[1], a + (r() < .5 ? .9 : -.9), 1 + Math.round(r() * 2), Math.min(3, mid[2] + 1)); } } // a side root forks off
  function cluster(c, R, flat, hole) { // a leaf cluster round a branch tip: noisy ellipsoid, dense core, thin shell with gaps, tufts on top
    const ri = Math.ceil(R + 1), ry = Math.ceil(R * flat + 1), sd = (Math.round(c[0] * 7 + c[2] * 3 + c[1] * 11)) | 0, cx = Math.round(c[0]), cy = Math.round(c[1]), cz = Math.round(c[2]), gr = mapleMix >= .45 && mapleMix < 1 && r() < .45, Lf = gr ? B.mapleGreen : LEAF, Th = gr ? B.mapleGreenThin : THIN; // turning maples: some clusters still green
    for (let dx = -ri; dx <= ri; dx++) for (let dy = -ry; dy <= ry; dy++) for (let dz = -ri; dz <= ri; dz++) { const a = cx + dx, b = cy + dy, cc = cz + dz;
      const d = Math.hypot(a - c[0], (b - c[1]) / flat, cc - c[2]) + (Wd.hash(a * 3 + b, cc * 3 - b, sd) - .5) * 1; if (d > R) continue;
      const shell = d > R - 1; if (shell && Wd.hash(a, cc * 7 + b, sd + 5) < hole) continue; put(a, b, cc, shell ? Th : Lf); }
    if (TUFT && sp !== 'willow') for (let dx = -ri; dx <= ri; dx++) for (let dz = -ri; dz <= ri; dz++) for (let b = cy + ry; b >= cy - 1; b--) { const a = cx + dx, cc = cz + dz, v = Wd.get(a, b, cc);
      if (!v) continue; if (Wd.DEF[v].nat === 'leaf' && !Wd.isPlant(v) && !Wd.get(a, b + 1, cc) && Wd.hash(a, cc, b + sd) < .5) put(a, b + 1, cc, TUFT); break; } }
  function limb(p, dir, L, depth, maxD, bare = false) { // grows a limb and forks it, thinner at each fork; leaves sit on the tips (and along long limbs)
    const lv = Math.min(3, depth + (o.size === 'old' && !S.slim ? 0 : sc < 1 || S.slim ? 2 : 1)), q = add(p, norm(add(dir, lop, .35)), L); seg(p, q, 'limb', lv, Math.min(3, lv + 1));
    if (bare && depth >= maxD) { if (r() < .3) put(Math.round(q[0]), Math.round(q[1]) + 1, Math.round(q[2]), B.deadTuft); return; } // dead wood: bare forks, a few dry leaves clinging on
    if (depth >= maxD) { cluster(add(q, [0, .5, 0]), rng(S.leafR) * Math.sqrt(sc) * (depth ? 1 : 1.15), S.flat, S.thin || .22); if (L > 2.4) cluster([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + .8, (p[2] + q[2]) / 2], rng(S.leafR) * .7, S.flat, .3); return; }
    const kids = 2 + (r() < .35 ? 1 : 0); for (let k = 0; k < kids; k++) { const az = Math.atan2(dir[2], dir[0]) + (k - (kids - 1) / 2) * (S.spread || .7) * 1.6 + (r() - .5) * .4, el = Math.asin(Math.max(-1, Math.min(1, dir[1]))) + .15 + (r() - .5) * .3;
      if (bare && r() < .3) { seg(q, add(q, dirOf(az, el), .9), 'limb', 3); continue; } limb(q, dirOf(az, Math.min(1.35, el)), L * (S.decay || .62) * (.85 + r() * .3), depth + 1, maxD, bare); } } // dead limbs: some forks snapped off short
  function deciduous(bx, bz, k, lean) { // trunk, then limbs from the crown base; maple, hickory and birch keep a leader up the middle
    const top = Math.max(3, Math.round(h * k)), thick = o.size === 'old' && !S.slim ? .55 : 0, cells = trunk(bx, bz, top, lean, thick), maxD = Math.max(0, S.depth - (sc < 1 ? 1 : 0));
    if (sc >= 1 && k === 1) roots(bx, bz, thick ? 6 : 4, !!thick);
    const n = Math.max(2, Math.round(rng(S.limbs) * (sc < 1 ? .75 : 1))), a0 = r() * 6.28, c0 = Math.floor(cells.length * S.crown);
    for (let i = 0; i < n; i++) { const at = cells[Math.min(cells.length - 1, c0 + Math.floor(r() * (cells.length - c0)))], az = a0 + i / n * 6.28 + (r() - .5) * .8;
      limb(at, dirOf(az, rng(S.elev)), rng(S.len) * sc * k, 0, maxD); }
    const tp = cells[cells.length - 1]; if (S.leader) limb(tp, [lop[0] * .3, 1, lop[2] * .3], 1.5 + r() * 1.5 * sc, Math.max(0, maxD - 1), maxD); else cluster(add(tp, [0, 1, 0]), rng(S.leafR) * Math.sqrt(sc), S.flat, S.thin || .22);
    if (sp === 'willow') curtains(tp); }
  function curtains(tp) { // willow: fuller curtains of different lengths hanging from the underside of the crown
    const R = 7; for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) { const a = tp[0] + dx, c = tp[2] + dz, dist = Math.hypot(dx, dz); if (dist < 1.5 || Wd.hash(a, c, 71) < .3) continue;
      let b = tp[1] + 5; while (b > y + 1 && !(Wd.get(a, b, c) && Wd.DEF[Wd.get(a, b, c)].nat === 'leaf' && !Wd.isPlant(Wd.get(a, b, c)))) b--; if (b <= y + 2) continue;
      const len = Math.min(b - y - 2, Math.round(1 + dist * .45 + Wd.hash(c, a, 72) * 3)); for (let k = 1; k <= len; k++) put(a, b - k, c, k === 1 && Wd.hash(a, c, 73) < .6 ? B.willowLeaves : B.willowStrand); } }
  function pine() { // tapered trunk, irregular tiers of drooping limbs with needle clusters on them, a narrow spire on top
    const top = h, cells = trunk(x, z, top, [0, 0, 0], o.size === 'old' ? .3 : 0), bare = Math.round(cells.length * (sc >= 1 ? .32 : .15)), Rm = (2.2 + r() * .8) * Math.sqrt(sc), PL = B.pineLeaves, PT = B.pineTuft;
    if (sc >= 1) roots(x, z, 4, o.size === 'old');
    for (let j = bare; j < cells.length - 1; j += 1 + (r() < .55 ? 1 : 0)) { const t = (j - bare) / Math.max(1, cells.length - bare), rr = Math.max(.9, Rm * (1 - t) * (.8 + r() * .4)) + .3, c = cells[j], n = 3 + Math.floor(r() * 3), a0 = r() * 6.28;
      for (let k = 0; k < n; k++) { if (r() < .15) continue; const az = a0 + k / n * 6.28 + (r() - .5) * .9, L = rr * (.6 + r() * .7), q = add(c, dirOf(az, -.12 - r() * .1), L), low = j < bare + 2 && r() < .55; if (L > 1.2 || low) seg(c, q, 'limb', 2, 3);
        if (low) continue; const dn = .3 + r() * .2; pad(q, Math.max(.9, rr * dn)); if (L > 2 && r() < .8) pad(add(c, dirOf(az, 0), L * .55), rr * dn * .8); } } // lowest whorls: bare dead branches, shaded out
    const tp = cells[cells.length - 1]; pad(tp, 1.1); put(tp[0], tp[1] + 1, tp[2], PL); put(tp[0], tp[1] + 2, tp[2], PT);
    function pad(p, R) { const cx = Math.round(p[0]), cy = Math.round(p[1]), cz = Math.round(p[2]), ri = Math.ceil(R);
      for (let dx = -ri; dx <= ri; dx++) for (let dz = -ri; dz <= ri; dz++) for (let dy = 0; dy <= 1; dy++) { const d = Math.hypot(dx, dz) + dy * .9 + (Wd.hash(cx + dx, cz + dz, cy + dy) - .5) * .7; if (d > R + .3) continue;
        if (put(cx + dx, cy + dy, cz + dz, PL) && !Wd.get(cx + dx, cy + dy + 1, cz + dz) && Wd.hash(cx - dx, cz + dz, cy) < .55) put(cx + dx, cy + dy + 1, cz + dz, PT); } } }
  function deadTree() { // standing dead hardwood: patchy bark with grey dead wood showing, tapering forks snapped off short, a splintered top
    const kind = ['oak', 'maple', 'hickory'][Math.floor(r() * 3)], cells = trunk(x, z, h, [0, 0, 0], o.size === 'old' ? .3 : 0);
    for (const [a, b, c] of cells) if (r() < .55 && Wd.get(a, b, c) === LOG) { Wd.set(a, b, c, B[kind + 'Log']); placed.set(a + ',' + b + ',' + c, B[kind + 'Log']); } // bark left on in patches
    if (sc >= 1) roots(x, z, 3, o.size === 'old');
    const tp = cells[cells.length - 1]; if (r() < .7) seg(tp, add(tp, dirOf(r() * 6.28, 1.15), 1 + r() * 1.5), 'limb', 2, 3); // splintered leader
    const n = 2 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const at = cells[Math.floor(cells.length * (.4 + r() * .5))], az = r() * 6.28;
      if (r() < .3) { seg(at, add(at, dirOf(az, .2 + r() * .4), 1), 'limb', 1); continue; } // a broken stub
      limb(at, dirOf(az, .35 + r() * .6), (1.6 + r() * 1.8) * sc, 0, r() < .5 ? 1 : 2, true); }
    if (r() < .6) { const a = r() * 6.28, ax = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)); for (let t = 2; t < 4; t++) { const cx = Math.round(x + Math.cos(a) * t), cz = Math.round(z + Math.sin(a) * t), g = ground(cx, cz); if (g > 0 && put(cx, g + 1, cz, B.deadLimb, (ax ? 1 : 0) | 16)) seeds.push([cx, g + 1, cz]); } } } // a fallen piece of the crown
  function burnedTree() { const cells = trunk(x, z, Math.max(4, Math.round(h * .85)), [0, 0, 0], o.size === 'old' ? .4 : 0);
    for (let i = 0; i < 2 + Math.floor(r() * 3); i++) { const at = cells[Math.floor(cells.length * (.4 + r() * .5))]; seg(at, add(at, dirOf(r() * 6.28, .5 + r() * .6), 1 + r() * 1.5), 'limb', 1, 3); }
    roots(x, z, 3, false); scorch(2.3); }
  function scorch(R) { for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) { if (Math.hypot(dx, dz) > R || r() < .3) continue; const g = Wd.get(x + dx, y, z + dz); if (g && Wd.DEF[g].nat && Wd.DEF[g].nat !== 'rock') Wd.set(x + dx, y, z + dz, r() < .5 ? B.ash : B.scorched); const p = Wd.get(x + dx, y + 1, z + dz); if (p && Wd.isPlant(p)) Wd.set(x + dx, y + 1, z + dz, 0); } }
  function stump(brokenTop) { // cut stump shows its rings; a broken one ends in splinters
    const top = 1 + (brokenTop ? 1 + Math.floor(r() * 2) : 0); trunk(x, z, top, [0, 0, 0], 0); roots(x, z, 3, false); cut(x, y + top, z);
    if (brokenTop) put(x, y + top + 1, z, BR, 1 << 3); }
  function lying(a, L, kind, brokenStart = false) { // a trunk lying on the ground along direction a, following the slope, face-connected; returns the last cell
    const dx = Math.cos(a), dz = Math.sin(a), ax = Math.abs(dx) > Math.abs(dz) ? 0 : 2; let last = null;
    for (let t = 1; t <= L; t++) { const cx = Math.round(x + dx * t), cz = Math.round(z + dz * t), g = ground(cx, cz); if (g < 0 || (last && Math.abs(g + 1 - last[1]) > 1)) break; const kd = kind(t / L);
      if (last && last[0] !== cx && last[2] !== cz) woodAt(cx, last[1], last[2], ax, kd); if (last && g + 1 !== last[1]) woodAt(cx, Math.max(g + 1, last[1]), cz, ax, kd);
      woodAt(cx, g + 1, cz, ax, kd, 2); if (!last) { seeds.push([cx, g + 1, cz]); if (brokenStart) cut(cx, g + 1, cz); } last = [cx, g + 1, cz]; }
    return last; }
  function fallen() { // uprooted: root plate standing up with roots sticking out, disturbed soil, trunk along the ground, crown dying at the end
    const a = o.la ?? r() * 6.28, dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
    for (let u = -1; u <= 1; u++) for (let v = 0; v <= 2; v++) { if (Math.abs(u) === 1 && v === 2) continue; const cx = Math.round(x + px * u), cz = Math.round(z + pz * u); if (put(cx, y + 1 + v, cz, v === 2 || r() < .4 ? B.dirt : B.mud)) seeds.push([cx, y + 1 + v, cz]); } // root plate
    for (const [u, v] of [[-2, 1], [2, 1], [0, 4]]) { const cx = Math.round(x + px * u), cz = Math.round(z + pz * u); put(cx, y + v, cz, ROOT, Math.abs(px) > .7 ? 1 : 0); } // roots out of the plate
    for (let u = -1; u <= 1; u++) { const cx = Math.round(x - dx + px * u), cz = Math.round(z - dz + pz * u), g = Wd.get(cx, y, cz); if (g && Wd.DEF[g].nat && Wd.DEF[g].nat !== 'rock') Wd.set(cx, y, cz, r() < .5 ? B.mud : B.dryDirt); } // disturbed soil
    const end = lying(a, Math.max(4, h + 2), t => t < .75 ? 'log' : 'limb');
    if (end && LEAF) for (let q = 0; q < 16; q++) { const cx = end[0] + Math.round((r() - .5) * 5), cz = end[2] + Math.round((r() - .5) * 5), g = ground(cx, cz); if (g > 0 && Math.abs(g + 1 - end[1]) <= 1) put(cx, g + 1, cz, r() < .5 ? B.deadLeaves : r() < .5 ? THIN : B.deadTuft); } }
  function snapped() { // trunk broken a few metres up (splintered top), the rest lying beside it
    const s = 2 + Math.floor(r() * 3); trunk(x, z, s, [0, 0, 0], 0); cut(x, y + s, z); put(x, y + s + 1, z, BR, 1 << 3); roots(x, z, 3, false);
    const a = o.la ?? r() * 6.28; x += Math.round(Math.cos(a + 1.57) * 1.4); z += Math.round(Math.sin(a + 1.57) * 1.4); // the top fell beside the stump
    const end = lying(a, Math.max(3, h - s), t => t < .7 ? 'log' : 'limb', true);
    if (end && LEAF) for (let q = 0; q < 12; q++) { const cx = end[0] + Math.round((r() - .5) * 4), cz = end[2] + Math.round((r() - .5) * 4), g = ground(cx, cz); if (g > 0 && Math.abs(g + 1 - end[1]) <= 1) put(cx, g + 1, cz, r() < .6 ? B.deadLeaves : THIN); } }
  function rotten() { // an old log rotting on the floor: bark gone in places, a hollow gap, moss and mushrooms on it
    const a = o.la ?? r() * 6.28; seeds.length = 0; let k = 0; const e = lying(a, 3 + Math.floor(r() * 4), () => (k++ === 2 && r() < .6) ? 'limb' : 'log', true); if (e) cut(...e); // rotten ends show their rings
    for (const key of [...placed.keys()]) { const [a1, b1, c1] = key.split(',').map(Number); if (Wd.get(a1, b1, c1) === LOG && r() < .5) { Wd.set(a1, b1, c1, B.deadLog); placed.set(key, B.deadLog); } if (!Wd.get(a1, b1 + 1, c1) && r() < .3) put(a1, b1 + 1, c1, r() < .5 ? B.mushrooms : B.fern); } }
  function ground(a, c) { for (let b = y + 4; b > y - 6; b--) { const v = Wd.get(a, b, c); if (v && Wd.DEF[v].solid && Wd.DEF[v].nat !== 'leaf' && !isWood(v)) return b; } return -1; }
  // connectivity: walk from the base through wood (leaves and tufts may hang off wood or other leaves, wood only grows from wood);
  // anything this tree placed that the walk does not reach is removed, so no floating trunks, limbs or leaf clumps
  function connect() { const seen = new Set(), q = [], solid = id => isWood(id) || id === B.dirt || id === B.mud;
    for (const [a, b, c] of seeds) { const k = a + ',' + b + ',' + c; if (placed.has(k) && !seen.has(k)) { seen.add(k); q.push([a, b, c]); } }
    while (q.length) { const [a, b, c] = q.pop(), here = placed.get(a + ',' + b + ',' + c);
      for (const [dx, dy, dz] of N18) { const k = (a + dx) + ',' + (b + dy) + ',' + (c + dz); if (seen.has(k) || !placed.has(k)) continue; const nb = placed.get(k), diag = (dx !== 0) + (dy !== 0) + (dz !== 0) > 1;
        if (diag && !(Wd.DEF[nb].conn && Wd.DEF[here].conn)) continue; // slanted links only between limb pieces
        if (solid(nb) && !solid(here)) continue; seen.add(k); q.push([a + dx, b + dy, c + dz]); } }
    let n = 0; for (const [k, id] of placed) { if (seen.has(k)) continue; const [a, b, c] = k.split(',').map(Number); if (Wd.get(a, b, c) === id) { Wd.set(a, b, c, 0); Wd.setState(a, b, c, 0); n++; } }
    return n; }
}
