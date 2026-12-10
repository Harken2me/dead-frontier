// Master tree generator: species-built trees on the same 12.5 cm occupancy grid as Lucas's master oak (treemodel.js).
// Follows the reference package's construction rules (README "How to reproduce"):
// - every limb is a swept, tapered volume along a gently curved path; children start ON their parent's centreline, so they
//   always share volume with it (no touching corners, no floating pieces)
// - foliage lobes sit around terminal branches and overlap their wood; leaves never replace wood
// - roots flare out and dip below ground; treemodel.js lifts or lowers them onto the real terrain
// - each species has its own branching rules (not a scaled or recoloured oak); size changes the structure, not just the scale
// - damage states change the built structure: dead (no leaves, broken twigs), burned, snapped (jagged stump), fallen
// Model axes: x east, y north, z up, metres; the ground is z = 0.
const VS = .125;
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hs = (...a) => { let h = 2166136261; for (const c of a.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const hsh = (x, y, z, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vn(x, y, z, s) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz); let a = 0;
  for (let k = 0; k < 8; k++) { const dx = k & 1, dy = (k >> 1) & 1, dz = k >> 2; a += hsh(xi + dx, yi + dy, zi + dz, s) * (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w); } return a; }
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => mul(a, 1 / (len(a) || 1));
const dirAE = (az, el) => [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];

// species: textures, how hard treemodel's foliage pass may carve the crown, and the branching rules below
export const MSPECIES = {
  oak: { name: 'Oak', bark: 'oakBarkM', leaf: 'oakLeafVox', top: 'oakTop', carve: 2 },
  maple: { name: 'Maple', bark: 'mapleBark', leaf: 'mapleLeafVox', autumn: 'mapleAutumnVox', top: 'oakTop', carve: 2 },
  birch: { name: 'Birch', bark: 'birchBark', leaf: 'birchLeafVox', top: 'birchTop', carve: 1 },
  hickory: { name: 'Hickory', bark: 'hickoryBark', leaf: 'hickoryLeafVox', top: 'oakTop', carve: 2 },
  pine: { name: 'Pine', bark: 'pineBark', leaf: 'pineNeedleVox', top: 'pineTop', carve: 0 },
  willow: { name: 'Willow', bark: 'willowBark', leaf: 'willowLeafVox', top: 'oakTop', carve: 0 },
  apple: { name: 'Apple (orchard)', bark: 'hickoryBark', leaf: 'oakLeafVox', top: 'oakTop', carve: 2 },
};
// studio looks for mt_<species>: [size, damage, label, bare, leaf texture override]
export const MT_LOOKS = [['mature', 'none', 'Mature'], ['young', 'none', 'Young'], ['old', 'none', 'Old'], ['mature', 'none', 'Bare (structure only)', 1], ['mature', 'dead', 'Dead, standing'], ['mature', 'snapped', 'Snapped'], ['mature', 'fallen', 'Fallen'], ['mature', 'burned', 'Burned'], ['old', 'dead', 'Old, dead'], ['young', 'dead', 'Young, dead'], ['mature', 'none', 'Autumn (maple)', 0, 'mapleAutumnVox']];
export const SIZES = ['young', 'mature', 'old'];
export const DAMAGE = ['none', 'dead', 'burned', 'snapped', 'fallen'];

// ---- skeleton builders (primitives: capsules = wood, lobes = leaf ellipsoids, strands = hanging leaf curtains) ----
function builder(R) {
  const caps = [], lobes = [], strands = [];
  // a limb: from p0 along dir, curving a little each step (bend) and pulled by trop (gravity or light); radius r0 -> r1
  function limb(p0, dir, L, r0, r1, o = {}) { const n = o.n || Math.max(2, Math.ceil(L / .7)), pts = [p0], rs = [r0], ds = []; let d = nrm(dir), p = p0; const seg = L / n, id = caps.length ? caps[caps.length - 1].id + 1 : 0;
    for (let i = 1; i <= n; i++) { const t = i / n; const j = [R() - .5, R() - .5, (R() - .5) * .6]; d = nrm(add(add(d, mul(j, o.bend ?? .18)), mul(o.trop || [0, 0, 0], seg)));
      if (o.droop) d = nrm(add(d, [0, 0, -o.droop * t * seg])); p = add(p, mul(d, seg)); pts.push(p); rs.push(r0 + (r1 - r0) * Math.pow(t, o.tp || 1)); ds.push(d); }
    for (let i = 0; i < n; i++) caps.push({ a: pts[i], b: pts[i + 1], ra: rs[i], rb: rs[i + 1], lv: o.lv || 0, id, k: i, n });
    return { pts, rs, ds, lv: o.lv || 0, id, end: pts[n], dir: d, L }; }
  // a point on a limb at fraction t (centreline), with its radius and direction
  const at = (P, t) => { const f = Math.min(P.pts.length - 1.001, t * (P.pts.length - 1)), i = Math.floor(f), u = f - i; return { p: add(mul(P.pts[i], 1 - u), mul(P.pts[i + 1], u)), r: P.rs[i] * (1 - u) + P.rs[i + 1] * u, d: P.ds[Math.min(i, P.ds.length - 1)] }; };
  const lobe = (c, r, lv = 3) => lobes.push({ c, r, lv, k: (R() * 1e6) | 0 });
  const roots = (r0, n, Lr, o = {}) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + (R() - .5) * .7, c = Math.cos(a), s = Math.sin(a), L = Lr * (.7 + R() * .6);
      const P = limb([0, 0, r0 * .9], [c, s, -.55 - R() * .3], r0 * 1.1, r0 * .62, r0 * .34, { n: 2, bend: .1, lv: 1, tp: .7 });
      const Q = limb(P.end, [c, s, -.12], L, r0 * .34, .045, { n: 4, bend: .25, trop: [0, 0, -.06], lv: 1 });
      if (o.fork && R() < o.fork) { const b = at(Q, .35 + R() * .3); limb(b.p, [c - s * (R() < .5 ? 1 : -1) * .9, s + c * .9, -.15], L * .45, b.r * .7, .04, { n: 3, lv: 2 }); } } };
  const hang = (top, L) => strands.push({ top, L });
  return { caps, lobes, strands, limb, at, lobe, roots, hang };
}

// leaves at the end of a twig: 1-3 overlapping lobes, flattened, a little above the tip
function tipLobes(B, R, P, sz, o = {}) { const n = o.n ?? (1 + (R() * 2.4 | 0)); for (let j = 0; j < n; j++) { const c = add(P.end, [(R() - .5) * sz, (R() - .5) * sz, (o.up ?? .25) * sz * R()]);
  B.lobe(c, [sz * (.6 + R() * .45), sz * (.6 + R() * .45), sz * (o.flat ?? .62) * (.75 + R() * .4)]); } }

const SPEC = {
  // spreading crown, 6-10 big limbs, strong root flare; young: few limbs, old: thick base, heavy irregular limbs, a dead stub or two
  oak(B, R, sz) { const H = { young: 7, mature: 15, old: 19 }[sz] * (.9 + R() * .2), r0 = { young: .2, mature: .62, old: .95 }[sz];
    const T = B.limb([0, 0, -.25], [(R() - .5) * .12, (R() - .5) * .12, 1], H * .72, r0, .07, { n: 8, bend: .07, trop: [0, 0, .02], tp: .55 });
    B.roots(r0, sz === 'young' ? 4 : 7, H * .14 + .6, { fork: sz === 'old' ? .8 : .45 });
    const nL = { young: 4, mature: 8, old: 9 }[sz]; let az = R() * 6.28;
    for (let i = 0; i < nL; i++) { az += 2.39996 + (R() - .5) * .5; const t = .3 + .55 * i / nL + (R() - .5) * .05, b = B.at(T, t), el = .32 + R() * .45 + t * .25;
      const L = H * (.34 - t * .14) * (.85 + R() * .3), P = B.limb(b.p, dirAE(az, el), L, b.r * (.62 + R() * .1), .07, { bend: .2, trop: [0, 0, .07], tp: .8, lv: 1 });
      if (sz === 'old' && R() < .18) continue; // an old dead stub: no crown on it
      const nS = sz === 'young' ? 2 : 4; for (let j = 0; j < nS; j++) { const c = B.at(P, .35 + j * .6 / nS + R() * .08), a2 = az + (j % 2 ? -1 : 1) * (.55 + R() * .7);
        const S = B.limb(c.p, dirAE(a2, .3 + R() * .5), L * (.32 + R() * .14), c.r * .62, .05, { bend: .25, trop: [0, 0, .1], lv: 2 });
        for (let k = 0; k < 2; k++) { const e = B.at(S, .55 + k * .35), W = B.limb(e.p, dirAE(a2 + (k ? -.8 : .8), .45 + R() * .4), .7 + R() * .5, .07, .035, { n: 2, lv: 3 }); tipLobes(B, R, W, sz === 'young' ? .7 : 1.05); }
        tipLobes(B, R, S, sz === 'young' ? .7 : 1, { n: 1 }); } }
    tipLobes(B, R, T, 1.25, { n: 3, up: .05, flat: .55 }); },
  // rounded crown from 3-4 upward co-dominant stems that fork twice more
  maple(B, R, sz) { const H = { young: 6, mature: 14, old: 17 }[sz] * (.9 + R() * .2), r0 = { young: .14, mature: .4, old: .58 }[sz];
    const T = B.limb([0, 0, -.25], [(R() - .5) * .08, (R() - .5) * .08, 1], H * .28, r0, r0 * .7, { n: 4, bend: .05, tp: .6 }); B.roots(r0, sz === 'young' ? 4 : 6, H * .12 + .5, { fork: .4 });
    const fork = (P, depth, az0) => { const n = depth === 0 ? 3 + (R() < .4 ? 1 : 0) : 2; for (let i = 0; i < n; i++) { const az = az0 + i * 6.283 / n + (R() - .5) * .8, b = B.at(P, depth === 0 ? .96 : .75 + R() * .2);
      const el = depth === 0 ? .7 + R() * .3 : .55 + R() * .4, L = H * (depth === 0 ? .32 : depth === 1 ? .22 : .14) * (.85 + R() * .3);
      const C = B.limb(b.p, dirAE(az, el), L, b.r * (depth === 0 ? .7 : .68), depth >= 2 ? .04 : .08, { bend: .18, trop: [0, 0, .05], lv: Math.min(3, depth + 1) });
      if (depth < (sz === 'young' ? 1 : 2)) fork(C, depth + 1, az); else tipLobes(B, R, C, sz === 'young' ? .9 : 1.5, { n: 2, flat: .85, up: .3 });
      if (depth >= 0) { const mm = B.at(C, .55); tipLobes(B, R, { end: mm.p }, sz === 'young' ? .8 : 1.25, { n: 1, flat: .8 }); }
      if (depth >= 0) { const s = B.at(C, .5), W = B.limb(s.p, dirAE(az + (R() < .5 ? 1 : -1) * 1.1, .2 + R() * .4), L * .5, s.r * .6, .035, { n: 2, lv: 3 }); tipLobes(B, R, W, sz === 'young' ? .7 : 1.05, { flat: .75 }); } } };
    fork(T, 0, R() * 6.28); },
  // slender, sometimes a clump of 2-3 stems; many short fine branches angled up; small airy leaf clusters; thin sparse roots
  birch(B, R, sz) { const H = { young: 5, mature: 13, old: 16 }[sz] * (.9 + R() * .2), r0 = { young: .07, mature: .17, old: .24 }[sz], stems = sz !== 'young' && R() < .45 ? 2 + (R() < .4 ? 1 : 0) : 1;
    B.roots(r0 * (stems > 1 ? 1.5 : 1), 4, H * .08 + .4);
    for (let s = 0; s < stems; s++) { const a = s * 6.283 / stems + R(), lean = stems > 1 ? .12 + R() * .08 : (R() - .5) * .06, base = stems > 1 ? [Math.cos(a) * r0 * .7, Math.sin(a) * r0 * .7, -.2] : [0, 0, -.2];
      const T = B.limb(base, [Math.cos(a) * lean, Math.sin(a) * lean, 1], H * (s ? .85 + R() * .1 : 1), r0, .03, { n: 9, bend: .06, trop: [0, 0, .01], tp: .8 });
      const nB = { young: 6, mature: 16, old: 18 }[sz]; let az = R() * 6.28;
      for (let i = 0; i < nB; i++) { az += 2.39996 + (R() - .5) * .6; const t = .32 + .62 * i / nB, b = B.at(T, t), L = H * (.2 - t * .1) * (.8 + R() * .4);
        const P = B.limb(b.p, dirAE(az, .55 + R() * .35), L, Math.max(.045, b.r * .45), .03, { bend: .25, trop: [0, 0, -.04], lv: 2 });
        tipLobes(B, R, P, .55, { n: 2, flat: .9, up: -.2 }); if (L > 1.2) { const m = B.at(P, .5); tipLobes(B, R, { end: m.p }, .45, { n: 1, flat: .9 }); } }
      tipLobes(B, R, T, .6, { n: 2 }); } },
  // straight central leader to near the top, ascending side branches that shorten upward: tall narrow crown
  hickory(B, R, sz) { const H = { young: 7, mature: 17, old: 21 }[sz] * (.9 + R() * .2), r0 = { young: .15, mature: .42, old: .6 }[sz];
    const T = B.limb([0, 0, -.25], [(R() - .5) * .05, (R() - .5) * .05, 1], H * .95, r0, .05, { n: 10, bend: .05, tp: .7 }); B.roots(r0, 5, H * .1 + .5, { fork: .3 });
    const nB = { young: 6, mature: 13, old: 15 }[sz]; let az = R() * 6.28;
    for (let i = 0; i < nB; i++) { az += 2.39996 + (R() - .5) * .5; const t = .38 + .55 * i / nB, b = B.at(T, t), L = H * (.24 * (1 - t) + .06) * (.85 + R() * .3);
      const P = B.limb(b.p, dirAE(az, .45 + R() * .3), L, b.r * .5, .05, { bend: .16, trop: [0, 0, .06], lv: 1 });
      for (let j = 0; j < 2; j++) { const c = B.at(P, .45 + j * .35), S = B.limb(c.p, dirAE(az + (j ? -.7 : .7), .5 + R() * .3), L * .38, c.r * .6, .035, { n: 2, lv: 3 }); tipLobes(B, R, S, .85, { flat: .7 }); }
      tipLobes(B, R, P, .9, { n: 1 }); }
    tipLobes(B, R, T, 1, { n: 2, flat: .9 }); },
  // central leader, whorls of 4-6 near-flat branches that shorten toward the top; lower whorls are dead bare stubs; needle pads
  pine(B, R, sz) { const H = { young: 6, mature: 17, old: 22 }[sz] * (.9 + R() * .2), r0 = { young: .12, mature: .36, old: .5 }[sz];
    const T = B.limb([0, 0, -.25], [(R() - .5) * .04, (R() - .5) * .04, 1], H, r0, .04, { n: 12, bend: .04, tp: .9 }); B.roots(r0, 5, H * .07 + .5);
    const z0 = H * (sz === 'young' ? .15 : .35); let az = R() * 6.28;
    for (let z = H * .12; z < H - .6; z += .65 + R() * .35) { const t = z / H, b = B.at(T, t), live = z > z0 * (.85 + R() * .3), n = 4 + (R() * 3 | 0);
      for (let i = 0; i < n; i++) { const a = az + i * 6.283 / n + (R() - .5) * .5, L = live ? (H * .2 * (1 - t) + .45) * (.8 + R() * .4) : .3 + R() * .5;
        const P = B.limb(b.p, dirAE(a, live ? (-.05 + R() * .2) : -.1 + R() * .3), L, Math.max(.045, b.r * .34), .035, { n: Math.max(2, Math.ceil(L / .6)), bend: .12, droop: live ? .18 : 0, lv: live ? 2 : 1 });
        if (live) for (let u = .3; u <= 1.001; u += .62 / Math.max(1, L)) { const q = B.at(P, u), w = .34 + .28 * (1 - t); B.lobe(add(q.p, [(R() - .5) * .3, (R() - .5) * .3, .06 - u * .12]), [w * (1.1 + R() * .4), w * (1.1 + R() * .4), w * (.6 + R() * .3)], 3); } }
      az += .6 + R() * .5; }
    tipLobes(B, R, T, .45, { n: 2, flat: 1.4, up: .1 }); },
  // orchard apple (Phase B8): short trunk pruned open in the middle, 4-5 low scaffold limbs reaching out and up, then left
  // unpruned for a couple of years: water sprouts shooting straight up off the scaffolds, a broad low crown
  apple(B, R, sz) { const H = { young: 3.2, mature: 5, old: 6 }[sz] * (.9 + R() * .2), r0 = { young: .07, mature: .16, old: .24 }[sz];
    const T = B.limb([0, 0, -.2], [(R() - .5) * .15, (R() - .5) * .15, 1], H * .26, r0, r0 * .8, { n: 3, bend: .08, tp: .7 }); B.roots(r0, 4, H * .12 + .4, { fork: .3 });
    const nL = sz === 'young' ? 3 : 5; let az = R() * 6.28;
    for (let i = 0; i < nL; i++) { az += 6.283 / nL + (R() - .5) * .5; const b = B.at(T, .75 + R() * .25), L = H * (.5 + R() * .15);
      const P = B.limb(b.p, dirAE(az, .45 + R() * .25), L, b.r * .62, .05, { bend: .22, trop: [0, 0, -.02], droop: .05, lv: 1 });
      const nS = sz === 'young' ? 2 : 4; for (let j = 0; j < nS; j++) { const c = B.at(P, .3 + j * .65 / nS), a2 = az + (j % 2 ? -1 : 1) * (.5 + R() * .6);
        const S = B.limb(c.p, dirAE(a2, .2 + R() * .45), L * (.35 + R() * .15), c.r * .6, .035, { bend: .28, droop: .1, lv: 2 }); tipLobes(B, R, S, sz === 'young' ? .6 : .85, { n: 2, flat: .7 });
        if (sz !== 'young' && R() < .55) { const q = B.at(P, .4 + R() * .5), W = B.limb(q.p, [(R() - .5) * .2, (R() - .5) * .2, 1], .8 + R() * .9, .03, .02, { n: 2, lv: 3 }); tipLobes(B, R, W, .45, { n: 1, up: .4 }); } }
      tipLobes(B, R, P, sz === 'young' ? .7 : 1, { n: 2, flat: .75 }); } },
  // short thick trunk, arching limbs, then long hanging curtains of leaves from every twig
  willow(B, R, sz) { const H = { young: 5.5, mature: 12, old: 14 }[sz] * (.9 + R() * .2), r0 = { young: .16, mature: .5, old: .72 }[sz];
    const T = B.limb([0, 0, -.25], [(R() - .5) * .3, (R() - .5) * .3, 1], H * .32, r0, r0 * .7, { n: 4, bend: .1, tp: .6 }); B.roots(r0, 6, H * .14 + .6, { fork: .5 });
    const nL = { young: 3, mature: 5, old: 6 }[sz]; let az = R() * 6.28;
    for (let i = 0; i < nL; i++) { az += 6.283 / nL + (R() - .5) * .6; const b = B.at(T, .8 + R() * .2), L = H * .46 * (.85 + R() * .3);
      const P = B.limb(b.p, dirAE(az, .85 + R() * .3), L, b.r * .62, .07, { bend: .15, trop: [0, 0, .02], droop: .06, lv: 1 });
      for (let j = 0; j < 4; j++) { const c = B.at(P, .4 + j * .17), a2 = az + (R() - .5) * 1.6, S = B.limb(c.p, dirAE(a2, .3 + R() * .3), L * .45, c.r * .6, .035, { bend: .2, droop: .35, lv: 3 });
        tipLobes(B, R, S, .7, { n: 2, flat: .7 }); const nS = 5 + (R() * 4 | 0);
        /* hanging curtains start on the twig's own centreline, so each strand touches its wood */ for (let k = 0; k < nS; k++) { const q = B.at(S, (k + .5) / nS); B.hang(q.p, Math.min(q.p[2] - .9, 2.4 + R() * 3)); } } } },
};

// ---- damage states, applied to the skeleton before it is rasterised ----
function damage(B, R, dmg, sz) { if (dmg === 'none') return;
  B.lobes.length = 0; B.strands.length = 0; // no living leaves on any damaged tree (1-3 years after: dropped, rotted or burned)
  const keep = dmg === 'burned' ? .45 : .7; const cut = new Map(); // per limb: how much of it is left
  B.caps.splice(0, B.caps.length, ...B.caps.filter(c => { if (c.lv >= 3) return false; if (c.lv === 2) { if (!cut.has(c.id)) cut.set(c.id, keep * (.4 + R() * .6)); return c.k < Math.max(1, Math.round(c.n * cut.get(c.id))); } return true; }));
  if (dmg === 'burned') for (const c of B.caps) if (c.lv === 1 && c.k > c.n * .7) c.drop = true;
  B.caps.splice(0, B.caps.length, ...B.caps.filter(c => !c.drop)); }

// ---- rasterise onto the 12.5 cm grid ----
function raster(B, o) { let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; const ext = (p, r) => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r); hi[i] = Math.max(hi[i], p[i] + r); } };
  for (const c of B.caps) { ext(c.a, c.ra); ext(c.b, c.rb); } for (const l of B.lobes) ext(l.c, Math.max(...l.r) * 1.2); for (const s of B.strands) { ext(s.top, .2); ext([s.top[0], s.top[1], s.top[2] - s.L], .2); }
  const off = lo.map(v => Math.floor(v / VS) - 1), nx = Math.ceil(hi[0] / VS) - off[0] + 2, ny = Math.ceil(hi[1] / VS) - off[1] + 2, nz = Math.ceil(hi[2] / VS) - off[2] + 2, g = new Uint8Array(nx * ny * nz);
  const idx = (x, y, z) => (z * ny + y) * nx + x, cell = (v, i) => Math.floor(v / VS) - off[i];
  for (const c of B.caps) { const r = Math.max(c.ra, c.rb, .11), d = [c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]], dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-9;
    const x0 = cell(Math.min(c.a[0], c.b[0]) - r, 0), x1 = cell(Math.max(c.a[0], c.b[0]) + r, 0), y0 = cell(Math.min(c.a[1], c.b[1]) - r, 1), y1 = cell(Math.max(c.a[1], c.b[1]) + r, 1), z0 = cell(Math.min(c.a[2], c.b[2]) - r, 2), z1 = cell(Math.max(c.a[2], c.b[2]) + r, 2);
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const q = [(x + off[0] + .5) * VS - c.a[0], (y + off[1] + .5) * VS - c.a[1], (z + off[2] + .5) * VS - c.a[2]];
      let t = (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / dd; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = q[0] - d[0] * t, ey = q[1] - d[1] * t, ez = q[2] - d[2] * t, rr = Math.max(c.ra + (c.rb - c.ra) * t, .11);
      // bark ridges: thick wood gets a slightly lumpy outline (a few cm), so trunks are not perfect cylinders
      const lump = rr > .3 ? (vn(x / 3, y / 3, z / 9, 77) - .5) * .12 : 0; if (ex * ex + ey * ey + ez * ez <= (rr + lump) * (rr + lump)) g[idx(x, y, z)] = 1; } }
  for (const l of B.lobes) { const [rx, ry, rz] = l.r, m = Math.max(rx, ry, rz) * 1.15; const x0 = cell(l.c[0] - m, 0), x1 = cell(l.c[0] + m, 0), y0 = cell(l.c[1] - m, 1), y1 = cell(l.c[1] + m, 1), z0 = cell(l.c[2] - m, 2), z1 = cell(l.c[2] + m, 2);
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = idx(x, y, z); if (g[i]) continue; const px = (x + off[0] + .5) * VS, py = (y + off[1] + .5) * VS, pz = (z + off[2] + .5) * VS;
      const d = ((px - l.c[0]) / rx) ** 2 + ((py - l.c[1]) / ry) ** 2 + ((pz - l.c[2]) / rz) ** 2; if (d < .78 + .4 * vn(px * 2.4, py * 2.4, pz * 2.4, l.k & 1023)) g[i] = 2; } }
  for (const s of B.strands) { const x = cell(s.top[0], 0), y = cell(s.top[1], 1), zt = cell(s.top[2], 2), n = Math.round(s.L / VS); for (let k = 0; k <= n; k++) { const z = zt - k; if (z < 0) break; const i = idx(x, y, z); if (!g[i]) g[i] = 2; else if (g[i] === 1 && k > 2) break; } }
  return { g, nx, ny, nz, vs: VS, off }; }

// all wood one piece: any stray bit (a twig whose cells only met diagonally) is joined to the main wood by the shortest straight cell path
function joinWood(T) { const { g, nx, ny, nz } = T, lab = new Int32Array(g.length), sizes = [0]; let n = 0;
  for (let i = 0; i < g.length; i++) { if (!(g[i] === 1 || g[i] === 3) || lab[i]) continue; n++; let c = 0; const st = [i]; lab[i] = n;
    while (st.length) { const j = st.pop(); c++; const x = j % nx, y = ((j / nx) | 0) % ny, z = (j / (nx * ny)) | 0;
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const a = x + dx, b = y + dy, e = z + dz; if (a < 0 || b < 0 || e < 0 || a >= nx || b >= ny || e >= nz) continue; const k = (e * ny + b) * nx + a; if (!lab[k] && (g[k] === 1 || g[k] === 3)) { lab[k] = n; st.push(k); } } }
    sizes.push(c); }
  if (n <= 1) return 0; let main = 1; for (let k = 2; k <= n; k++) if (sizes[k] > sizes[main]) main = k; const M = []; for (let i = 0; i < g.length; i++) if (lab[i] === main) M.push(i); let joined = 0;
  const done = new Set([main]); for (let i = 0; i < g.length; i++) { const L = lab[i]; if (!L || done.has(L)) continue; done.add(L);
    if (sizes[L] < 3) { for (let j = i; j < g.length; j++) if (lab[j] === L) g[j] = 0; continue; } // a crumb: drop it
    const x = i % nx, y = ((i / nx) | 0) % ny, z = (i / (nx * ny)) | 0; let best = -1, bd = 1e9; for (const m of M) { const d = Math.abs(m % nx - x) + Math.abs(((m / nx) | 0) % ny - y) + Math.abs(((m / (nx * ny)) | 0) - z); if (d < bd) { bd = d; best = m; } }
    let p = [x, y, z]; const q = [best % nx, ((best / nx) | 0) % ny, (best / (nx * ny)) | 0]; for (let ax = 0; ax < 3; ax++) while (p[ax] !== q[ax]) { p[ax] += Math.sign(q[ax] - p[ax]); g[(p[2] * ny + p[1]) * nx + p[0]] = 1; } joined++; }
  return joined; }

// snapped: cut the wood at a jagged break, keep only what still stands on the roots; the break face is bare splintered wood (material 3)
function snap(T, R, h) { const { g, nx, ny, nz, off } = T; for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = (z * ny + y) * nx + x; if (!g[i]) continue;
    const wz = (z + off[2]) * VS, jag = h + (hsh(x >> 1, y >> 1, 0, 9) - .5) * .7 + (hsh(x, y, 1, 9) < .15 ? .5 : 0); if (wz > jag) g[i] = 0; else if (wz > jag - VS * 1.5 && g[i] === 1) g[i] = 3; }
  // keep only the stump that is connected to the root plate
  const lab = new Uint8Array(g.length), st = []; for (let i = 0; i < g.length; i++) { const z = (i / (nx * ny)) | 0; if (g[i] && (z + off[2]) * VS < .1) { lab[i] = 1; st.push(i); } }
  while (st.length) { const j = st.pop(), x = j % nx, y = ((j / nx) | 0) % ny, z = (j / (nx * ny)) | 0; for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const a = x + dx, b = y + dy, e = z + dz; if (a < 0 || b < 0 || e < 0 || a >= nx || b >= ny || e >= nz) continue; const k = (e * ny + b) * nx + a; if (g[k] && !lab[k]) { lab[k] = 1; st.push(k); } } }
  for (let i = 0; i < g.length; i++) if (g[i] && !lab[i]) g[i] = 0; }

// fallen: the whole connected tree turned over onto the ground (top toward +y), root plate standing up, trunk resting on the ground
function fell(B, r0) { const rot = p => [p[0], p[2], -p[1] + r0 * .75]; for (const c of B.caps) { c.a = rot(c.a); c.b = rot(c.b); } }

const GEN = new Map();
// key: species|size|damage|seed. Returns the occupancy grid plus the materials it should be drawn with.
export function genTree(sp, size = 'mature', dmg = 'none', seed = 0) { const key = [sp, size, dmg, seed].join('|'); if (GEN.has(key)) return GEN.get(key);
  const S = MSPECIES[sp] || MSPECIES.oak, R = rng(hs(sp, size, seed)), B = builder(R), t0 = performance.now();
  SPEC[sp in SPEC ? sp : 'oak'](B, R, size); const r0 = B.caps[0] ? B.caps[0].ra : .3;
  const RD = rng(hs(sp, size, seed, dmg)); damage(B, RD, dmg, size); if (dmg === 'fallen') fell(B, r0);
  const T = raster(B); let joined = joinWood(T); if (dmg === 'snapped') snap(T, RD, (size === 'young' ? 1.2 : 2.2) + RD() * (size === 'young' ? 1 : 2.8));
  const bark = dmg === 'burned' ? 'charred' : dmg === 'dead' || dmg === 'fallen' ? (sp === 'birch' ? 'birchBark' : 'deadBark') : S.bark;
  const out = { T, bark, leaf: S.leaf, top: dmg === 'burned' ? 'charred' : S.top, carve: S.carve, joined, ms: Math.round(performance.now() - t0) }; GEN.set(key, out); return out; }
