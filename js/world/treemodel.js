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
import { MT_LOOKS } from './treegen.js';
import { TREE_MODELS, prepCore, buildArrays, coarse, isW, validate, rootReach } from './treecore.js';
export { validate };

export { TREE_MODELS };
const cache = new Map(); // model -> decoded + prepared grids; key -> geometry

// which model a placed tree uses: 'mtree' = the fixed reference oak; 'mt_<species>' = generated, the look picks size and damage
export { MT_LOOKS };
export function treeModelOf(o) { if (!o.type || !o.type.startsWith('mt_')) return { name: o.model || 'oak_master', bare: o.v === 1 };
  const L = MT_LOOKS[o.v | 0] || MT_LOOKS[0]; return { name: ['gen', o.type.slice(3), L[0], L[1], ((o.sd | 0) % 4 + 4) % 4].join('|'), bare: !!L[3], leaf: L[4] }; }
const dropArr = function () { this.array = null; }; /* once on the GPU the vertex arrays are not needed in memory any more */
function toGeo(A) { const gg = new THREE.BufferGeometry(); if (!A.n) return gg; const n = A.n, at = (k, a, s) => gg.setAttribute(k, new THREE.BufferAttribute(a, s));
  at('position', A.p, 3); at('normal', A.nr, 3); at('color', A.c, 3); at('aUv', A.uv, 2); at('aL', A.l, 1); at('aE', A.e, 1);
  for (const k of ['aO', 'aD']) at(k, new Float32Array(n).fill(-1), 1); for (const k of ['aS', 'aW']) at(k, new Float32Array(n), 1);
  gg.setIndex(new THREE.BufferAttribute(A.i, 1)); gg.computeBoundingSphere(); for (const k in gg.attributes) gg.attributes[k].onUpload(dropArr); gg.index.onUpload(dropArr); return gg; }
const own = G => { G.wood.userData.own = G.leaf.userData.own = true; return G; }; /* this tree's own geometry: freed with its object */
function prepare(name) { let P = cache.get(name); if (!P) { P = prepCore(name); cache.set(name, P); } return P; }
function buildGeo(T, opt) { if (opt.zr && opt.zr[1] + 1 < T.nz) { const nz = opt.zr[1] + 1, n = nz * T.nx * T.ny; T = { ...T, g: T.g.subarray(0, n), nz }; if (opt.e) opt = { ...opt, e: opt.e.subarray(0, n) }; if (opt.ax) opt = { ...opt, ax: opt.ax.subarray(0, n) }; }
  const A = buildArrays(T, { ...opt, Lr: Wd.layerNames() }); return { wood: toGeo(A.wood), leaf: toGeo(A.leaf) }; }
// ---- off the main thread (forest streaming) ----
let WK = null, wid = 0; const waits = new Map(), busy = new Set();
function worker() { if (WK !== null) return WK; try { WK = new Worker(new URL('./treeworker.js', import.meta.url), { type: 'module' }); WK.onmessage = e => { const r = e.data, f = waits.get(r.id); waits.delete(r.id); if (f) f(r); }; WK.onerror = () => { WK = false; }; } catch (_) { WK = false; } return WK; }
function ask(msg, cb, tr) { const w = worker(); if (!w) return false; const id = ++wid; waits.set(id, cb); w.postMessage({ ...msg, id }, tr || []); return true; }
const lsplit = P => Math.max(0, Math.min(P.T.nz, Math.ceil(1.3 / P.T.vs) - P.T.off[2])); // the low slab where roots follow the ground
const keyOf = o => { const { name, bare, leaf } = treeModelOf(o); return { name, bare, leaf, key: name + (bare ? ':bare' : '') + (leaf ? ':' + leaf : '') }; };
const gk = (key, f, zr) => key + ':' + f + (zr ? ':' + zr.join('-') : '');
function meshSoon(o, f, zr) { const { name, bare, leaf, key } = keyOf(o), k = gk(key, f, zr); if (cache.has(k)) return cache.get(k); if (busy.has(k)) return null; busy.add(k);
  const fail = () => { busy.delete(k); if (!cache.has(k)) { const P = prepare(name); cache.set(k, buildGeo(f === 1 ? P.T : coarse(P.T, f), { e: f === 1 ? P.e : null, ax: f === 1 ? P.ax : null, noLeaf: bare, ...P.mat, ...(leaf ? { leaf } : {}), zr })); } };
  if (!ask({ op: 'mesh', name, f, zr, noLeaf: bare, leaf, Lr: { ...Wd.layerNames() } }, r => { busy.delete(k); if (r.err) { console.warn('tree mesh', r.err); fail(); return; } cache.set(k, { wood: toGeo(r.A.wood), leaf: toGeo(r.A.leaf) }); })) fail();
  return null; }
// a cut tree: its own mesh covers the ground up to a little above the highest cut; above that the model's shared mesh is used
// (the split is rounded to 1 m steps so trees share it). A felled stump is all its own (the top is gone).
function liveSplit(o, P) { const T = o._L; if (o.fell) return T.nz; let z = 0; for (const i of o.cut || []) z = Math.max(z, Math.floor(i / (T.nx * T.ny))); return Math.min(T.nz, Math.max(lsplit(P), Math.ceil((z + 3) / 8) * 8)); }
// can a cut tree be redrawn without meshing its upper part here? asks the worker for it if not
export function liveReady(o) { const P = cache.get(treeModelOf(o).name); if (!P || !o._L) return true; const zt = liveSplit(o, P), up = zt >= o._L.nz || !!meshSoon(o, 1, [zt, 1e9]); return ownSoon(o) && up; }
// a tree's own low slab (roots on uneven ground, or the cut part of a cut tree), meshed by the worker. o._own = { sig, G }
function ownSig(o, P) { const live = o._L, zt = live ? liveSplit(o, P) : lsplit(P); return [zt, live ? (o.cut || []).length : -1, o.fell ? o.fell.wz : -1, o._ring ? 1 : 0, o.x, o.z, o.y, o.ry].join(','); }
function ownJob(o) { const { name, bare, leaf } = keyOf(o), P = cache.get(name); if (!P) return null; const live = o._L, lift = rootLift(o); if (!live && !lift) return { none: true };
  const zt = live ? liveSplit(o, P) : lsplit(P), top = live && o.fell ? Math.min(live.nz - 1, o.fell.wz + 2) : Math.min(P.T.nz - 1, zt), zr = [0, top < zt ? top + 1 : zt];
  return { name, bare, leaf, P, live, lift, zr, sig: ownSig(o, P) }; }
const ownSync = (o, J) => { o._ownBusy = null; o._own = { sig: J.sig, G: own(buildGeo(J.live || J.P.T, { e: J.P.e, ax: J.P.ax, noLeaf: J.bare, ...J.P.mat, ...(J.leaf ? { leaf: J.leaf } : {}), zr: J.zr, lift: J.lift, ring: o._ring })) }; };
function ownSoon(o) { const J = ownJob(o); if (!J) return false; if (J.none) return true; if (o._own && o._own.sig === J.sig) return true; if (o._ownBusy === J.sig) return false;
  const n = Math.min(J.P.T.g.length, (J.zr[1] + 1) * J.P.T.nx * J.P.T.ny), g = J.live ? J.live.g.slice(0, n) : null; o._ownBusy = J.sig;
  if (!ask({ op: 'own', name: J.name, g, nz: g ? J.zr[1] + 1 : 0, zr: J.zr, noLeaf: J.bare, leaf: J.leaf, Lr: { ...Wd.layerNames() }, lift: J.lift, ring: o._ring }, r => { if (o._ownBusy !== J.sig) return; o._ownBusy = null; if (r.err) { console.warn('tree own', r.err); return; } o._own = { sig: J.sig, G: own({ wood: toGeo(r.A.wood), leaf: toGeo(r.A.leaf) }) }; }, g ? [g.buffer] : [])) ownSync(o, J);
  return !!(o._own && o._own.sig === J.sig); }
// any grid of a tree's model (the falling top of a felled tree), meshed by the worker; cb gets { wood, leaf } (own geometry)
export function meshGridSoon(o, T, cb) { const { name, bare, leaf } = keyOf(o), P = prepare(name), g = T.g.slice(), mk = G => cb(own(G));
  if (!ask({ op: 'own', name, g, nz: T.nz, zr: [0, T.nz - 1], noLeaf: bare, leaf, Lr: { ...Wd.layerNames() } }, r => { if (r.err) { console.warn('tree grid', r.err); mk(buildGeo(T, { e: P.e, ax: P.ax, ...P.mat })); return; } mk({ wood: toGeo(r.A.wood), leaf: toGeo(r.A.leaf) }); }, [g.buffer])) mk(buildGeo(T, { e: P.e, ax: P.ax, ...P.mat })); }
// the own slab now, built here if the worker has not delivered it
function ownNow(o) { const J = ownJob(o); if (!(o._own && o._own.sig === J.sig)) ownSync(o, J); return o._own.G; }
// is this tree ready to be built as its own object near the player? asks for whatever is missing (model first, then geometry)
export function nearReady(o) { const { name, key } = keyOf(o); const P = cache.get(name);
  if (!P) { if (!busy.has(name)) { busy.add(name); if (!ask({ op: 'prep', name }, r => { busy.delete(name); if (r.err) { console.warn('tree prep', r.err); prepare(name); return; } cache.set(name, r.P); })) { busy.delete(name); prepare(name); } } return false; }
  const zc = lsplit(P), a = meshSoon(o, 1, [zc, 1e9]), b = meshSoon(o, 1, [0, zc]), c = meshSoon(o, 2), d = ownSoon(o); return !!(a && b && c && d); }
// the far geometry of a placed tree's model at detail f, or null while it is being made
export function farGeo(o, f) { const g = meshSoon(o, f); return g && { key: gk(keyOf(o).key, f), G: g }; }
export { prepare as prepareTree, buildGeo as buildTreeGeo, coarse as coarseTree, isW, rootLift };
export const treeReport = name => prepare(typeof name === 'string' ? name : treeModelOf(name).name).report;

// roots follow the ground: wood cells low down and away from the trunk move with the terrain height under them (smoothly from the
// flare outwards), so on a slope the uphill roots don't vanish into the hill and the downhill roots don't hang in the air
function rootLift(o) { if (o._lift !== undefined) return o._lift; return (o._lift = liftGrid(o)); }
function liftGrid(o) { const g0 = o.y; /* heights are relative to the trunk foot (on a slope it sits on the low side, a step below the middle) */
  let flat = true; for (let a = 0; a < 8 && flat; a++) for (const r of [2, 3.5]) if (Math.abs(groundAt(o.x + Math.cos(a * .785) * r, o.z + Math.sin(a * .785) * r, o.y) - g0) > .01) { flat = false; break; }
  if (flat) return null; const P = prepare(treeModelOf(o).name), R = P.rootR ?? (P.rootR = rootReach(P.T)), st = .25, n = Math.ceil(2 * R / st), x0 = -n * st / 2, h = new Float32Array(n * n), c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0), memo = new Map();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const wx = x0 + (i + .5) * st, wy = x0 + (j + .5) * st; if (Math.hypot(wx, wy) > R + st) continue; const X = o.x + wx * c - wy * s, Z = o.z - wx * s - wy * c, k = Math.floor(X * 4) + ',' + Math.floor(Z * 4);
    let v = memo.get(k); if (v === undefined) { v = groundAt(X, Z, o.y) - g0; memo.set(k, v); } h[j * n + i] = v; }
  return { x0, st, n, h }; }
// the ground under a root: the first solid block going down that has solid ground under it too, so a porch roof, a slab, a fence rail
// or a log over the roots is not taken for the ground (that lifted root faces metres up into thin lines; Lucas 2026-12-10)
const ground = id => id && id !== Wd.B.collide && Wd.DEF[id].solid && !Wd.DEF[id].plant && Wd.DEF[id].nat !== 'leaf' && Wd.DEF[id].nat !== 'tree';
function groundAt(x, z, y0) { const X = Math.floor(x), Z = Math.floor(z); for (let y = Math.floor(y0) + 2; y > Math.floor(y0) - 6; y--) { if (ground(Wd.get(X, y, Z)) && ground(Wd.get(X, y - 1, Z))) return Math.max(y0 - 2.5, Math.min(y0 + 2, y + (Wd.halfAt(X, y, Z) ? .5 : 1))); } return y0; }

// the placed tree: LOD group (full detail near, 25 cm and 50 cm occupancy further out). Geometry is shared by every copy on flat ground.
export function treeVisual(o, dists) { const { name, bare, leaf } = treeModelOf(o), P = prepare(name), lift = rootLift(o), key = name + (bare ? ':bare' : '') + (leaf ? ':' + leaf : ''), live = o._L; /* felling: this tree's own cut occupancy */
  const shared = [], opt = f => ({ e: f === 1 ? P.e : null, ax: f === 1 ? P.ax : null, noLeaf: bare, ...P.mat, ...(leaf ? { leaf } : {}) });
  const lvl = (f, dist) => { let parts;
    if (live) { if (f !== 1) return null; /* a cut tree is always near: full detail only */
      const zt = liveSplit(o, P), up = zt < live.nz && (cache.get(gk(key, 1, [zt, 1e9])) || sharedGeo(key, P, 1, opt(1), [zt, 1e9]));
      parts = [ownNow(o)]; if (up) parts.unshift(up); }
    else if (f === 1) { /* the low slab (where roots follow the terrain) is this tree's own on uneven ground; the rest is shared */
      const zc = lsplit(P); const low = lift ? ownNow(o) : sharedGeo(key, P, 1, opt(1), [0, zc]);
      parts = [sharedGeo(key, P, 1, opt(1), [zc, 1e9]), low]; }
    else parts = [sharedGeo(key, P, f, opt(f))];
    for (const G of parts) if (!G.wood.userData.own) { G.users = (G.users || 0) + 1; shared.push(G); }
    const grp = new THREE.Group(); for (const G of parts) { const mw = new THREE.Mesh(G.wood, matO), ml = new THREE.Mesh(G.leaf, matC); mw.castShadow = mw.receiveShadow = true; ml.receiveShadow = true; ml.castShadow = f <= 2; grp.add(mw, ml); } return [grp, dist]; };
  const D = dists || [0, 38, 90], lod = new THREE.LOD(); lod.userData.shared = shared; for (const [f, d] of [[1, D[0]], [2, D[1]], [4, D[2]]]) if (d !== null && d !== undefined) { const L = lvl(f, d); if (L) lod.addLevel(...L); } lod.userData.tree = name; return lod; }
// geometry shared by every copy of a model at one detail level (f = 1 full, 2 = 25 cm, 4 = 50 cm); zr limits it to a height range
function sharedGeo(key, P, f, opt, zr) { const k = key + ':' + f + (zr ? ':' + zr.join('-') : ''); let G = cache.get(k); if (!G) { G = buildGeo(f === 1 ? P.T : coarse(P.T, f), { ...opt, zr }); cache.set(k, G); } return G; }
export const treeModelReady = o => cache.has(treeModelOf(o).name);
// drop the full-detail geometry of models no near tree uses any more (keeps memory down as you walk through the forest)
const seen = new Map(); /* model name -> last time a near tree used it */
export function dropFullGeo(keep) { const now = performance.now(); for (const n of keep) seen.set(n, now); keep = new Set([...seen].filter(([, t]) => now - t < 60000).map(([n]) => n)); for (const [k, G] of cache) { if (G.T) { if (!keep.has(k) && !/^(oak_master)$/.test(k)) cache.delete(k); continue; } if (!G.wood) continue; const parts = k.split(':'), lv = parts.slice(1).find(v => /^[124]$/.test(v)); if (lv !== '1' || keep.has(parts[0]) || G.users > 0) continue; G.wood.dispose(); G.leaf.dispose(); cache.delete(k); } }
// 1 m cells the trunk and the thick limb bases really fill (for walking into the tree); the crown stays walk-through
export function treeSolidCells(o) { const { T } = prepare(treeModelOf(o).name), { g, nx, ny, nz, vs, off } = T, per = Math.round(1 / vs), cnt = new Map(), c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0);
  for (let z = 0; z < nz; z++) { const wz = (z + off[2] + .5) * vs; if (wz < 0 || wz > 4) continue; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { if (!isW(g[(z * ny + y) * nx + x])) continue;
    const wx = (x + off[0] + .5) * vs, wy = (y + off[1] + .5) * vs, X = Math.floor(o.x + wx * c - wy * s), Z = Math.floor(o.z - wx * s - wy * c), Y = Math.floor(o.y + wz), k = X + ',' + Y + ',' + Z; cnt.set(k, (cnt.get(k) || 0) + 1); } }
  const out = []; for (const [k, n] of cnt) if (n >= per * per * per * .12) out.push(k.split(',').map(Number)); return out; }
