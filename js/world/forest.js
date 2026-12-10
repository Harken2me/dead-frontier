// Forest streaming for the master trees placed by world generation (decor with o.forest = 1). A whole map holds thousands of
// them, so they are never all built at once:
// - near the player each tree is its own object (full detail close up, 25 cm cells further out, roots on the terrain);
//   cut or felled trees always stay their own object
// - further out, one instanced mesh per model and detail level draws every copy in one go (25 cm cells, then 50 cm cells)
// - models and their meshes are made off the main thread (treeworker.js), nearest first, so walking into a new stand never
//   stalls the game; until a tree's near geometry is ready it keeps showing its far copy
// - full-detail geometry and model grids no near tree uses are dropped again (phones have little memory)
import * as THREE from 'three';
import * as Wd from '../world.js';
import { state } from '../core/state.js';
import { scene, matTOI as matTO, matTCI as matTC, chunkStats } from '../core/render.js';
import { decorVisual, removeDecorVisual } from './decor.js';
import { treeModelOf, nearReady, farGeo, dropFullGeo } from './treemodel.js';

const MID = 80; // beyond this the 50 cm level
let pend = 0, pendNear = 0, list = null, src = null, t = 0, lastX = 1e9, lastZ = 1e9, dropT = 0;
const inst = new Map(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S1 = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3();
const near = () => state.quality ? 40 : 28;
export const forestNear = near;

function trees() { if (src !== Wd.decor || !list || list._n !== Wd.decor.length || list._r !== Wd.decorRev) { src = Wd.decor; list = Wd.decor.filter(o => o.forest); list._n = Wd.decor.length; list._r = Wd.decorRev; } return list; }
function pool(key, G, cap) { let I = inst.get(key); if (I && I.cap >= cap) return I; if (I) { scene.remove(I.w, I.l); I.w.dispose(); I.l.dispose(); }
  const c = Math.max(16, Math.ceil(cap * 1.5)), w = new THREE.InstancedMesh(G.wood, matTO, c), l = new THREE.InstancedMesh(G.leaf, matTC, c), f = +key.split(':').pop();
  for (const m of [w, l]) { m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); } w.castShadow = l.castShadow = f <= 2;
  I = { w, l, cap: c }; inst.set(key, I); return I; }

export const forestPerf = { max: 0, slow: 0, n: 0 };
export function forestTick(dt, px, pz) { const t0 = performance.now(); tickIn(dt, px, pz); const ms = performance.now() - t0; forestPerf.n++; if (ms > forestPerf.max) forestPerf.max = ms; if (ms > 8) forestPerf.slow++; }
function tickIn(dt, px, pz) { const L = trees(); if (!L.length) { if (inst.size) clearForest(); return; }
  if ((t += dt) < .25 && Math.hypot(px - lastX, pz - lastZ) < 4) return; t = 0; lastX = px; lastZ = pz;
  const N = near(), far = Math.max(N + 10, chunkStats().viewR * 16 - 6), groups = new Map(), keep = new Set(); let made = 0; pend = 0; pendNear = 0;
  for (const o of L) { const d = Math.hypot(o.x - px, o.z - pz), own = o._L || o.fell;
    if (own || d < N) { if (!o.g && (own || made < (state.worldLoading ? 8 : 2)) && nearReady(o)) { decorVisual(o); made++; } if (!o.g) { pend++; pendNear++; } }
    else if (o.g && d > N + 6) { removeDecorVisual(o); if (o._own) { o._own.G.wood.dispose(); o._own.G.leaf.dispose(); o._own = null; } }
    if (o.g) { keep.add(treeModelOf(o).name); continue; } if (d > far) continue;
    const r = farGeo(o, d < MID ? 2 : 4); if (!r) { pend++; if (d < MID) pendNear++; continue; } let gr = groups.get(r.key); if (!gr) groups.set(r.key, gr = { G: r.G, list: [] }); gr.list.push(o); }
  for (const [key, I] of inst) if (!groups.has(key)) I.w.count = I.l.count = 0;
  for (const [key, gr] of groups) { const I = pool(key, gr.G, gr.list.length); let k = 0;
    for (const o of gr.list) { Q.setFromAxisAngle(Y, o.ry || 0); M4.compose(V.set(o.x, o.y, o.z), Q, S1); I.w.setMatrixAt(k, M4); I.l.setMatrixAt(k, M4); k++; }
    I.w.count = I.l.count = k; I.w.instanceMatrix.needsUpdate = I.l.instanceMatrix.needsUpdate = true; }
  if (pend) lastX = 1e9; /* keep checking while pieces are on their way */
  if ((dropT += 1) > 40) { dropT = 0; for (const o of Wd.decor) if (o.g && (o.type === 'mtree' || o.type.startsWith('mt_'))) keep.add(treeModelOf(o).name); dropFullGeo(keep); } }
export function clearForest() { for (const I of inst.values()) { scene.remove(I.w, I.l); I.w.dispose(); I.l.dispose(); } inst.clear(); list = null; src = null; lastX = 1e9; }
export const forestStats = () => { let drawn = 0, own = 0; for (const I of inst.values()) drawn += I.w.count; for (const o of trees()) if (o.g) own++; return { trees: trees().length, instanced: drawn, own, pools: inst.size, pending: pend, pendingNear: pendNear, ticks: forestPerf.n }; };
