// Master trees (Lucas's DF_TREE_OAK_MASTER_002 reference): a tree is one placed object built from its own 12.5 cm voxel occupancy,
// not from 1 m world blocks. That keeps a real trunk taper, limbs that grow out of their parents and roots that thin to tips,
// at the right size next to the player and the 1 m blocks (the oak is 16 m tall with a 1.6 m wide base).
// - occupancy comes from js/data/trees/<model>.js (tools/import_tree.py), wood = 1, leaf = 2, X east, Y north, Z up
// - validate(): wood must be one 6-connected piece, every leaf clump must touch wood, wood and leaves never overlap
// - foliage pass: scalloped lobes and openings on the crown surface, light and colour from how open each leaf cell is
// - mesh(): greedy faces, the game's own bark and leaf texture layers, bark grain along the limb it belongs to,
//   moss on the shaded foot of the trunk; LODs at 25 cm and 50 cm for distance; geometry shared between copies
// - roots follow the ground: root cells near the surface are lifted or lowered with the terrain under them
// - collision: 1 m cells the trunk really fills; the crown is walk-through
import * as THREE from 'three';
import * as Wd from '../world.js';
import { matTO as matO, matTC as matC } from '../core/render.js';
import * as OAK from '../data/trees/oak_master.js';
import { genTree, MT_LOOKS } from './treegen.js';

export const TREE_MODELS = { oak_master: OAK };
const cache = new Map(); // model -> decoded + prepared grids; key -> geometry

function decode(M) { const { dims: [nx, ny, nz] } = M.META, g = new Uint8Array(nx * ny * nz), b = atob(M.RUNS);
  for (let i = 0; i < b.length; i += 5) { const x = b.charCodeAt(i), y = b.charCodeAt(i + 1), z0 = b.charCodeAt(i + 2), n = b.charCodeAt(i + 3), m = b.charCodeAt(i + 4);
    for (let z = z0; z < z0 + n; z++) g[(z * ny + y) * nx + x] = m; }
  return { g, nx, ny, nz, vs: M.META.vs, off: M.META.off }; }
const N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const hsh = (x, y, z, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vnoise(x, y, z, s) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz); let a = 0;
  for (let k = 0; k < 8; k++) { const dx = k & 1, dy = (k >> 1) & 1, dz = k >> 2; a += hsh(xi + dx, yi + dy, zi + dz, s) * (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w); } return a; }

// connected pieces of material m (6 neighbours); returns component id per cell (0 = none) and the count
const isW = v => v === 1 || v === 3; // 3 = bare splintered wood at a break
function components(T, test) { const { g, nx, ny, nz } = T, lab = new Int32Array(g.length), st = []; let n = 0;
  for (let i = 0; i < g.length; i++) { if (!test(g[i]) || lab[i]) continue; n++; lab[i] = n; st.push(i);
    while (st.length) { const j = st.pop(), x = j % nx, y = ((j / nx) | 0) % ny, z = (j / (nx * ny)) | 0;
      for (const [dx, dy, dz] of N6) { const a = x + dx, b = y + dy, c = z + dz; if (a < 0 || b < 0 || c < 0 || a >= nx || b >= ny || c >= nz) continue; const k = (c * ny + b) * nx + a; if (!lab[k] && test(g[k])) { lab[k] = n; st.push(k); } } } }
  return { lab, n }; }
// keep only leaf clumps that touch wood through a face
function dropLoose(T) { const { g, nx, ny, nz } = T, { lab, n } = components(T, v => v === 2), ok = new Uint8Array(n + 1);
  for (let i = 0; i < g.length; i++) { if (g[i] !== 2) continue; const x = i % nx, y = ((i / nx) | 0) % ny, z = (i / (nx * ny)) | 0;
    for (const [dx, dy, dz] of N6) { const a = x + dx, b = y + dy, c = z + dz; if (a < 0 || b < 0 || c < 0 || a >= nx || b >= ny || c >= nz) continue; if (isW(g[(c * ny + b) * nx + a])) { ok[lab[i]] = 1; break; } } }
  let removed = 0; for (let i = 0; i < g.length; i++) if (g[i] === 2 && !ok[lab[i]]) { g[i] = 0; removed++; } return removed; }
export function validate(T) { const w = components(T, isW), all = components(T, v => v > 0); let wood = 0, leaf = 0, loose = 0;
  const { g, nx, ny, nz } = T, lw = components(T, v => v === 2), touch = new Uint8Array(lw.n + 1);
  for (let i = 0; i < g.length; i++) { if (isW(g[i])) wood++; else if (g[i] === 2) { leaf++; const x = i % nx, y = ((i / nx) | 0) % ny, z = (i / (nx * ny)) | 0;
    for (const [dx, dy, dz] of N6) { const a = x + dx, b = y + dy, c = z + dz; if (a >= 0 && b >= 0 && c >= 0 && a < nx && b < ny && c < nz && isW(g[(c * ny + b) * nx + a])) { touch[lw.lab[i]] = 1; break; } } } }
  for (let k = 1; k <= lw.n; k++) if (!touch[k]) loose++;
  return { wood, leaf, woodPieces: w.n, pieces: all.n, leafClumps: lw.n, looseClumps: loose, overlap: 0 }; } // one material per cell, so overlap is impossible by construction

// foliage: the reference crown is a dense mass; cut scalloped lobes and small openings into its surface (several cells deep where
// the noise says so), so it reads as clusters of leaves with sky between them, like the target art. Wood is never touched.
function shapeFoliage(T, passes = 3, tufts = true) { const { g, nx, ny, nz } = T; let cut = 0;
  for (let pass = 0; pass < passes; pass++) { const kill = [];
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const i = (z * ny + y) * nx + x; if (g[i] !== 2) continue;
      let open = 0; for (const [dx, dy, dz] of N6) if (!g[((z + dz) * ny + y + dy) * nx + x + dx]) open++; if (!open) continue;
      const lobes = vnoise(x / 6.5, y / 6.5, z / 5.5, 11) * .45 + vnoise(x / 3.6, y / 3.6, z / 3, 14) * .3 + vnoise(x / 2.2, y / 2.2, z / 2.2, 12) * .25; /* big lobes, 45 cm sub-clusters, small edges */ // big lobes plus small leaf-clump edges
      if (lobes < .36 + pass * .03 || (open >= 3 && hsh(x, y, z, 13) < .35)) kill.push(i); }
    for (const i of kill) g[i] = 0; cut += kill.length; }
  cut += dropLoose(T); if (!tufts) return cut;
  // leaf-cluster edges: small notches and single tufts on the open surface break the smooth outline into the pixel clusters of the
  // target art. A tuft is always grown from a leaf cell into the open air next to it, so it stays attached.
  const add = [], notch = [];
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const i = (z * ny + y) * nx + x; if (g[i] !== 2) continue;
    const free = N6.filter(([dx, dy, dz]) => !g[((z + dz) * ny + y + dy) * nx + x + dx]); if (!free.length) continue; const h = hsh(x, y, z, 21);
    const hb = hsh(x >> 1, y >> 1, z >> 1, 23); /* 25 cm leaf clusters */
    if (h < .1) { const [dx, dy, dz] = free[(hsh(x, y, z, 22) * free.length) | 0]; for (let k = 1; k <= (hb < .5 ? 2 : 1); k++) { const a = x + dx * k, b = y + dy * k, c = z + dz * k; if (a < 1 || b < 1 || c < 1 || a >= nx - 1 || b >= ny - 1 || c >= nz - 1) break; add.push((c * ny + b) * nx + a);
      /* thicken the tuft sideways so it reads as a small cluster, not a pin */ if (hb < .3) for (const [ex, ey, ez] of N6) if (ex * dx + ey * dy + ez * dz === 0 && hsh(a + ex, b + ey, c + ez, 24) < .5) add.push(((c + ez) * ny + b + ey) * nx + a + ex); } }
    else if (hb > .78 && free.length >= 2) notch.push(i); }
  for (const i of notch) g[i] = 0; for (const i of add) if (!g[i]) g[i] = 2;
  return cut + dropLoose(T); }
// how open each leaf cell is to the sky and the sides (0 deep inside the crown, 1 on the sunny outside)
function exposure(T) { const { g, nx, ny, nz } = T, e = new Float32Array(g.length), D = [[0, 0, 1], [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = (z * ny + y) * nx + x; if (!g[i]) continue; let free = 0;
    for (const [dx, dy, dz] of D) { let ok = 1; for (let s = 1; s <= 7; s++) { const a = x + dx * s, b = y + dy * s, c = z + dz * s; if (a < 0 || b < 0 || c < 0 || a >= nx || b >= ny || c >= nz) break; if (g[(c * ny + b) * nx + a] === 2 && s > 2 || isW(g[(c * ny + b) * nx + a]) && s > 1) { ok = 0; break; } } free += ok * (dz ? 1.3 : .8); }
    /* leaf clusters lit on top, shaded underneath: count leaf cells straight above (within 75 cm) */ let up = 0; if (g[i] === 2) for (let s = 1; s <= 6; s++) { if (z + s >= nz) break; const v = g[((z + s) * ny + y) * nx + x]; if (v === 2) up++; else if (!v) break; }
    e[i] = Math.min(1, free / 7) * .68 + (1 - up / 6) * .32; }
  return e; }
// bark grain: the main axis of the wood around each cell (0 east-west, 1 north-south, 2 up)
function grain(T) { const { g, nx, ny, nz } = T, ax = new Uint8Array(g.length).fill(2), R = 3;
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = (z * ny + y) * nx + x; if (!isW(g[i])) continue; let sx = 0, sy = 0, sz = 0, n = 0, mx = 0, my = 0, mz = 0;
    for (let c = -R; c <= R; c++) for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const X = x + a, Y = y + b, Z = z + c; if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz || !isW(g[(Z * ny + Y) * nx + X])) continue; n++; mx += a; my += b; mz += c; sx += a * a; sy += b * b; sz += c * c; }
    if (n < 4) continue; sx = sx / n - (mx / n) ** 2; sy = sy / n - (my / n) ** 2; sz = sz / n - (mz / n) ** 2; ax[i] = sz >= sx * .8 && sz >= sy * .8 ? 2 : sx >= sy ? 0 : 1; }
  return ax; }
// name: a fixed model ('oak_master') or a generated one 'gen|species|size|damage|seed' (treegen.js)
function prepare(name) { let P = cache.get(name); if (P) return P; let T, mat = { bark: 'oakBarkM', leaf: 'oakLeafVox', top: 'oakTop' }, carve = 3, gen = null;
  if (name.startsWith('gen|')) { const [, sp, size, dmg, sd] = name.split('|'); gen = genTree(sp, size, dmg, +sd); T = { ...gen.T, g: gen.T.g.slice() }; mat = { bark: gen.bark, leaf: gen.leaf, top: gen.top }; carve = gen.carve; }
  else T = decode(TREE_MODELS[name]);
  const before = validate(T), lobes = carve ? shapeFoliage(T, carve, true) : dropLoose(T), after = validate(T);
  P = { T, mat, e: exposure(T), ax: grain(T), report: { before, foliageCut: lobes, after, joined: gen ? gen.joined : 0, genMs: gen ? gen.ms : 0 } }; cache.set(name, P); return P; }
// which model a placed tree uses: 'mtree' = the fixed reference oak; 'mt_<species>' = generated, the look picks size and damage
export { MT_LOOKS };
export function treeModelOf(o) { if (!o.type || !o.type.startsWith('mt_')) return { name: o.model || 'oak_master', bare: o.v === 1 };
  const L = MT_LOOKS[o.v | 0] || MT_LOOKS[0]; return { name: ['gen', o.type.slice(3), L[0], L[1], ((o.sd | 0) % 4 + 4) % 4].join('|'), bare: !!L[3], leaf: L[4] }; }
export { prepare as prepareTree, buildGeo as buildTreeGeo, coarse as coarseTree, isW, rootLift };
export const treeReport = name => prepare(typeof name === 'string' ? name : treeModelOf(name).name).report;

// downsampled occupancy for distant views: a cell is wood if any wood falls in it, else leaf if enough leaves do
function coarse(T, f) { const nx = Math.ceil(T.nx / f), ny = Math.ceil(T.ny / f), nz = Math.ceil(T.nz / f), g = new Uint8Array(nx * ny * nz), cnt = new Uint16Array(g.length);
  for (let z = 0; z < T.nz; z++) for (let y = 0; y < T.ny; y++) for (let x = 0; x < T.nx; x++) { const v = T.g[(z * T.ny + y) * T.nx + x]; if (!v) continue; const j = (((z / f) | 0) * ny + ((y / f) | 0)) * nx + ((x / f) | 0); if (isW(v)) g[j] = g[j] === 1 ? 1 : v; else cnt[j]++; }
  const need = Math.max(1, (f * f * f) / 5); for (let j = 0; j < g.length; j++) if (!g[j] && cnt[j] >= need) g[j] = 2;
  return { g, nx, ny, nz, vs: T.vs * f, off: [Math.floor(T.off[0] / f), Math.floor(T.off[1] / f), Math.floor(T.off[2] / f)] }; }

// ---- meshing ----
// faces between occupied cells are hidden; equal faces in a plane merge into rectangles (same material, shade step and grain)
function buildGeo(T, opt) { const { g, nx, ny, nz, vs, off } = T, Lr = Wd.layerNames(), barkL = Lr[opt.bark || 'oakBarkM'] ?? Lr.oakBark, topL = Lr[opt.top || 'oakTop'] ?? barkL, leafL = Lr[opt.leaf || 'oakLeafVox'] ?? Lr.oakLeaves;
  const e = opt.e, ax = opt.ax, lift = opt.lift, wood = { p: [], n: [], c: [], uv: [], l: [], e: [], i: [] }, leaf = { p: [], n: [], c: [], uv: [], l: [], e: [], i: [] };
  const at = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? 0 : g[(z * ny + y) * nx + x];
  for (let d = 0; d < 3; d++) for (const s of [1, -1]) { const u = (d + 1) % 3, v = (d + 2) % 3, dimA = [nx, ny, nz];
    for (let p = 0; p < dimA[d]; p++) { const W = dimA[u], H = dimA[v], key = new Int32Array(W * H).fill(-1);
      for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { const q = [0, 0, 0]; q[d] = p; q[u] = a; q[v] = b; const m = at(q[0], q[1], q[2]); if (!m || opt.noLeaf && m === 2) continue;
        const r = [q[0], q[1], q[2]]; r[d] += s; const nb = at(r[0], r[1], r[2]); if (nb && !(opt.noLeaf && nb === 2)) continue;
        const i = (q[2] * ny + q[1]) * nx + q[0]; let shade, gr = 0;
        if (m === 2) { const ex = e ? e[i] : .7, cl = (hsh(q[0] >> 1, q[1] >> 1, q[2] >> 1, 31) - .5) * .22 + (vnoise(q[0] / 4, q[1] / 4, q[2] / 4, 32) - .5) * .3; /* leaf clusters: patchy light and dark */ shade = Math.max(0, Math.min(15, Math.round((ex * .85 + cl + (d === 2 && s > 0 ? .15 : 0)) * 15))); }
        else { gr = ax ? ax[i] : 2; const foot = q[2] + off[2] < 11 && d !== 2 && vnoise(q[0] / 3, q[1] / 3, q[2] / 4, 5) > .52 ? 1 : 0; /* moss patches round the foot of the trunk */ shade = foot * 16; }
        key[b * W + a] = m * 64 + shade + gr * 1024 + (lift && m === 1 ? 0 : 0); }
      for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { const k = key[b * W + a]; if (k < 0) continue; let w = 1, h = 1;
        while (a + w < W && key[b * W + a + w] === k) w++;
        outer: while (b + h < H) { for (let t = 0; t < w; t++) if (key[(b + h) * W + a + t] !== k) break outer; h++; }
        for (let bb = b; bb < b + h; bb++) for (let aa = a; aa < a + w; aa++) key[bb * W + aa] = -1;
        quad(k, d, s, p, u, v, a, b, w, h); } } }
  function quad(k, d, s, p, u, v, a, b, w, h) { const m = (k % 1024) >> 6, shade = k % 64, gr = k >> 10, T2 = m === 2 ? leaf : wood, base = T2.p.length / 3;
    const cs = [[a, b], [a + w, b], [a + w, b + h], [a, b + h]], nrm = [0, 0, 0]; nrm[d] = s;
    // model axes (x east, y north, z up) -> game (x, y up, -z north)
    const gn = [nrm[0], nrm[2], -nrm[1]]; let col;
    if (m === 2) { const ex = shade / 15, t = Math.max(0, ex - .55) / .45; /* deep olive inside the crown, warm yellow-green on the sunny tips */ col = [.46 + ex * .5 + t * .28, .54 + ex * .52 + t * .2, .44 + ex * .2 - t * .12]; if (d === 2 && s < 0) col = col.map(c => c * .72); }
    else { const foot = shade >= 16; col = foot ? [.95, 1.1, .74] : [1.18, 1.1, 1]; if (d === 2 && s < 0) col = col.map(c => c * .8); }
    for (const [ca, cb] of cs) { const q = [0, 0, 0]; q[d] = p + (s > 0 ? 1 : 0); q[u] = ca; q[v] = cb; const wx = (q[0] + off[0]) * vs, wy = (q[1] + off[1]) * vs, wz = (q[2] + off[2]) * vs;
      let yy = wz; if (lift && isW(m)) yy += lift(wx, wy, wz);
      T2.p.push(wx, yy, -wy); T2.n.push(gn[0], gn[1], gn[2]); T2.c.push(col[0], col[1], col[2]);
      // world-repeat texture, 1 m per tile; bark grain follows the limb: v runs along the limb axis
      let tu, tv; if (d === 2) { tu = wx; tv = wy; } else if (d === 0) { tu = wy; tv = wz; } else { tu = wx; tv = wz; }
      if (m === 3 && d === 2 && opt.ring) { const G2 = opt.ring; tu = (wx - G2[0]) / (2 * G2[2]) + .5; tv = (wy - G2[1]) / (2 * G2[2]) + .5; } /* a felled stump: growth rings centred on the trunk */
      else if (isW(m) && gr !== 2) { if (d === 2) { tu = gr === 0 ? wy : wx; tv = gr === 0 ? wx : wy; } else if (d !== gr) { tu = wz; tv = gr === 0 ? wx : wy; } }
      if (m === 2) { tu *= 2; tv *= 2; } /* leaf texture at 50 cm so single leaves show on 12.5 cm cells */ T2.uv.push(tu, tv); T2.l.push(m === 2 ? leafL : m === 3 ? topL : barkL); T2.e.push(m === 2 ? -1 : -.6); /* bark: a little light bounced from the ground and leaves, so shaded trunks stay brown */ }
    if (s > 0) T2.i.push(base, base + 1, base + 2, base, base + 2, base + 3); else T2.i.push(base, base + 2, base + 1, base, base + 3, base + 2); }
  const mk = T2 => { const gg = new THREE.BufferGeometry(); if (!T2.p.length) return gg; const n = T2.p.length / 3;
    gg.setAttribute('position', new THREE.Float32BufferAttribute(T2.p, 3)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(T2.n, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(T2.c, 3));
    gg.setAttribute('aUv', new THREE.Float32BufferAttribute(T2.uv, 2)); gg.setAttribute('aL', new THREE.Float32BufferAttribute(T2.l, 1)); gg.setAttribute('aE', new THREE.Float32BufferAttribute(T2.e, 1));
    for (const a of ['aO', 'aD']) gg.setAttribute(a, new THREE.Float32BufferAttribute(new Float32Array(n).fill(-1), 1)); for (const a of ['aS', 'aW']) gg.setAttribute(a, new THREE.Float32BufferAttribute(new Float32Array(n), 1));
    gg.setIndex(T2.i); gg.computeBoundingSphere(); return gg; };
  return { wood: mk(wood), leaf: mk(leaf) }; }

// roots follow the ground: wood cells low down and away from the trunk move with the terrain height under them (smoothly from the
// flare outwards), so on a slope the uphill roots don't vanish into the hill and the downhill roots don't hang in the air
function rootLift(o) { const g0 = groundAt(o.x, o.z, o.y); const memo = new Map();
  const f = (wx, wy, wz) => { if (wz > 1.2) return 0; const r = Math.hypot(wx, wy); if (r < .8) return 0; const c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0), X = o.x + wx * c - wy * s, Z = o.z - wx * s - wy * c;
    const k = Math.floor(X * 4) + ',' + Math.floor(Z * 4); let h = memo.get(k); if (h === undefined) { h = groundAt(X, Z, o.y) - g0; memo.set(k, h); }
    const t = Math.min(1, (r - .8) / .9), fade = 1 - Math.max(0, (wz - .5) / .7); return h * t * Math.max(0, fade); };
  let flat = true; for (let a = 0; a < 8 && flat; a++) for (const r of [2, 3.5]) if (Math.abs(groundAt(o.x + Math.cos(a * .785) * r, o.z + Math.sin(a * .785) * r, o.y) - g0) > .01) { flat = false; break; }
  return flat ? null : f; }
function groundAt(x, z, y0) { const X = Math.floor(x), Z = Math.floor(z); for (let y = Math.floor(y0) + 4; y > Math.floor(y0) - 6; y--) { const id = Wd.get(X, y, Z); if (id && id !== Wd.B.collide && Wd.DEF[id].solid && !Wd.DEF[id].plant && Wd.DEF[id].nat !== 'leaf') return y + (Wd.halfAt(X, y, Z) ? .5 : 1); } return y0; }

// the placed tree: LOD group (full detail near, 25 cm and 50 cm occupancy further out). Geometry is shared by every copy on flat ground.
export function treeVisual(o) { const { name, bare, leaf } = treeModelOf(o), P = prepare(name), lift = rootLift(o), key = name + (bare ? ':bare' : '') + (leaf ? ':' + leaf : ''), live = o._L; /* felling: this tree's own cut occupancy */
  const lvl = (f, dist) => { const k = key + ':' + f + (lift ? ':' + o.x + ',' + o.z : ''); let G = cache.get(k);
    if (live) { const T = f === 1 ? live : coarse(live, f); G = buildGeo(T, { e: f === 1 ? P.e : null, ax: f === 1 ? P.ax : null, noLeaf: bare, lift, ring: o._ring, ...P.mat, ...(leaf ? { leaf } : {}) }); }
    else if (!G) { const T = f === 1 ? P.T : coarse(P.T, f); G = buildGeo(T, { e: f === 1 ? P.e : null, ax: f === 1 ? P.ax : null, noLeaf: bare, lift, ...P.mat, ...(leaf ? { leaf } : {}) }); if (!lift) cache.set(k, G); }
    const grp = new THREE.Group(), mw = new THREE.Mesh(G.wood, matO), ml = new THREE.Mesh(G.leaf, matC); mw.castShadow = mw.receiveShadow = true; ml.receiveShadow = true; ml.castShadow = f <= 2; grp.add(mw, ml); return [grp, dist]; };
  const lod = new THREE.LOD(); for (const [m, d] of [lvl(1, 0), lvl(2, 38), lvl(4, 90)]) lod.addLevel(m, d); lod.userData.tree = name; return lod; }
// 1 m cells the trunk and the thick limb bases really fill (for walking into the tree); the crown stays walk-through
export function treeSolidCells(o) { const { T } = prepare(treeModelOf(o).name), { g, nx, ny, nz, vs, off } = T, per = Math.round(1 / vs), cnt = new Map(), c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0);
  for (let z = 0; z < nz; z++) { const wz = (z + off[2] + .5) * vs; if (wz < 0 || wz > 4) continue; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { if (!isW(g[(z * ny + y) * nx + x])) continue;
    const wx = (x + off[0] + .5) * vs, wy = (y + off[1] + .5) * vs, X = Math.floor(o.x + wx * c - wy * s), Z = Math.floor(o.z - wx * s - wy * c), Y = Math.floor(o.y + wz), k = X + ',' + Y + ',' + Z; cnt.set(k, (cnt.get(k) || 0) + 1); } }
  const out = []; for (const [k, n] of cnt) if (n >= per * per * per * .12) out.push(k.split(',').map(Number)); return out; }
