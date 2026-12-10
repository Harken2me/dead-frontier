// Tree felling for master trees (treemodel.js / treegen.js). Lucas 2026-12-09: "realistic tree felling".
// - every axe or saw stroke removes real 12.5 cm wood cells where it lands: the notch and back cut are visible in the trunk
// - the tree goes when the cut leaves too little holding wood (the hinge breaks): it falls toward the notch, pulled by its lean
//   and crown weight, after a creaking warning; it rotates down around the hinge, lands, snaps twigs and leaves off, and hurts
//   what it lands on (people, infected, animals) and crushes plants, fences and glass under it
// - the stump stays, with growth rings on the cut face; the fallen trunk is bucked into logs (saw or axe), then the branch and
//   leaf pile is cleared for sticks
// - state per tree (id from its position): the cut cells and the stage (standing / fallen / bucked / cleared); saved with the
//   world and sent to the other players, who replay the same cuts (the fall is worked out the same way on every machine)
// - a limb cut through on its own simply drops off
import * as THREE from 'three';
import * as Wd from '../world.js';
import { state, hooks } from '../core/state.js';
import { scene, matTO, matTC } from '../core/render.js';
import { sfx } from '../core/audio.js';
import { prepareTree, buildTreeGeo, coarseTree, treeModelOf, isW, treeModelReady, liveReady, meshGridSoon } from '../world/treemodel.js';
import { decorVisual, removeDecorVisual } from '../world/decor.js';
import { P } from './player.js';
import { zombies, hurtZombie } from './zombies.js';
import { animals, hurtAnimal } from './creatures.js';
import { burst } from './combat.js';
import { give } from './inventory.js';
import { haveAny, startTask, noiseAt } from './tasks.js';
import { toast, STR } from '../ui/hud.js';
import { setBlock } from './interact.js';
import { addXP } from './survival.js';

const isTree = o => o && (o.type === 'mtree' || (o.type && o.type.startsWith('mt_')));
export const treeId = o => o.id || (o.id = 'tree_' + Math.round(o.x * 2) + '_' + Math.round(o.y * 2) + '_' + Math.round(o.z * 2));
const trees = () => Wd.decor.filter(isTree);
// cutting power per tool: radius of wood taken per stroke (m), seconds between strokes; saws cut a thin level kerf
const TOOLS = { fireaxe: { r: .125, cd: .85, kind: 'axe' }, hatchet: { r: .1, cd: .6, kind: 'axe' }, machete: { r: .07, cd: .5, kind: 'axe' }, knife: { r: .045, cd: .35, kind: 'axe' }, saw: { r: .09, cd: .3, kind: 'saw' } };
// a tree goes once 50-75% of its trunk is cut through (each tree its own share: some hold on longer); cuts within a
// 37 cm band count together, so a notch and a back cut a little above it add up like on a real stump
const BAND = 3, needCut = o => { const id = treeId(o); let h = 7; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return .5 + .25 * hh(h >>> 0, 3); };
function weakLevel(o) { const T = live(o), B0 = base(o).T, z0 = -T.off[2]; let weakest = 1, wz = -1; const levels = new Set(); for (const i of o.cut || []) levels.add(xyz(T, i)[2]);
  const starts = new Set(); for (const z of levels) for (let k = 0; k < BAND; k++) starts.add(z - k);
  for (const z of starts) { if (z < z0 - 1 || (z - z0) * T.vs > 3 || z < 0) continue; let a = 0, b = 0, best = -1, bestCut = -1; const per = new Array(BAND).fill(0);
    const [x0, x1, y0, y1] = trunkBox(T); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i0 = ix(T, x, y, z); if (!isW(B0.g[i0]) || !trunkCell(o, x, y, z)) continue; b++; let cut = false;
      for (let k = 0; k < BAND && z + k < T.nz; k++) { const i = ix(T, x, y, z + k); if (isW(B0.g[i]) && !isW(T.g[i])) { cut = true; per[k]++; } } if (!cut) a++; }
    for (let k = 0; k < BAND; k++) if (per[k] > bestCut) { bestCut = per[k]; best = z + k; }
    if (b > 4 && a / b < weakest) { weakest = a / b; wz = best; } }
  return { weakest, wz }; }
const G = 9.8;

// ---- live occupancy (the tree's own copy once it has been cut) ----
function base(o) { const { name } = treeModelOf(o), PR = prepareTree(name); return PR; }
function live(o) { if (o._L) return o._L; const T = base(o).T; occ(T); o._L = { ...T, g: T.g.slice() }; for (const i of o.cut || []) if (isW(o._L.g[i])) o._L.g[i] = 0; return o._L; }
const ix = (T, x, y, z) => (z * T.ny + y) * T.nx + x;
const xyz = (T, i) => [i % T.nx, ((i / T.nx) | 0) % T.ny, (i / (T.nx * T.ny)) | 0];
// model metres <-> game coordinates (same mapping as treemodel: model x east, y north, z up; ry turns the tree)
function toGame(o, wx, wy, wz, out = new THREE.Vector3()) { const c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0); return out.set(o.x + wx * c - wy * s, o.y + wz, o.z - wx * s - wy * c); }
function toModel(o, X, Y, Z) { const c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0), dx = X - o.x, dz = Z - o.z; return [dx * c - dz * s, -dx * s - dz * c, Y - o.y]; }
const cellOf = (T, m) => [Math.floor(m[0] / T.vs) - T.off[0], Math.floor(m[1] / T.vs) - T.off[1], Math.floor(m[2] / T.vs) - T.off[2]];
const inG = (T, c) => c[0] >= 0 && c[1] >= 0 && c[2] >= 0 && c[0] < T.nx && c[1] < T.ny && c[2] < T.nz;

// first wood cell along a ray (standing part only)
function rayTree(eye, dir, maxD) { let best = null;
  for (const o of trees()) { if (o.fell && o.fell.stage) { /* fallen: the stump can still be hit */ } if (Math.hypot(o.x - eye.x, o.z - eye.z) > maxD + 2) continue; if (!o._L && !treeModelReady(o)) continue; const T = o._L || base(o).T; /* looking only: no private copy of the grid until a stroke lands */
    for (let t = .05; t <= maxD; t += .04) { const m = toModel(o, eye.x + dir.x * t, eye.y + dir.y * t, eye.z + dir.z * t), c = cellOf(T, m); if (!inG(T, c)) continue; const i = ix(T, ...c);
      if (isW(T.g[i])) { if (!best || t < best.t) best = { o, t, i, m, c }; break; } } }
  return best; }

// ---- cutting ----
function cutAt(o, m, tool, dir) { const T = live(o), TL = TOOLS[tool], r = TL.r, c0 = cellOf(T, m), R = Math.ceil(r / T.vs) + 1, out = [];
  const md = toModel(o, o.x + dir.x, o.y + dir.y, o.z + dir.z), into = [md[0], md[1]]; // stroke direction in model space (horizontal part)
  const il = Math.hypot(into[0], into[1]) || 1; into[0] /= il; into[1] /= il;
  for (let dz = -R; dz <= R; dz++) for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const c = [c0[0] + dx, c0[1] + dy, c0[2] + dz]; if (!inG(T, c)) continue; const i = ix(T, ...c); if (!isW(T.g[i])) continue;
    const px = dx * T.vs, py = dy * T.vs, pz = dz * T.vs; let ok;
    if (TL.kind === 'saw') ok = Math.abs(pz) <= T.vs * .5 && Math.hypot(px, py) <= r * 1.6; // a level kerf, one cell high
    else { const along = px * into[0] + py * into[1], across = -px * into[1] + py * into[0], vz = pz > 0 ? pz * 1.5 : pz * .9; ok = (across / (r * 1.8)) ** 2 + (along / r) ** 2 + (vz / r) ** 2 <= 1 && along > -r * .5; } // a wedge bite: wide across the trunk, shallow, flat-ish top
    if (ok) out.push(i); }
  return out; }
// apply cut cells (also used to replay other players' cuts and saved cuts)
function applyCut(o, cells, local) { const T = live(o); let n = 0; o.cut = o.cut || []; for (const i of cells) if (isW(T.g[i])) { T.g[i] = 0; o.cut.push(i); n++; }
  if (!n) return 0; o._cutZ = o._cutZ ?? xyz(T, cells[0])[2];
  let t0 = performance.now(); const res = settle(o, local); pt('settle', t0); t0 = performance.now(); if (!res) refresh(o); pt('refresh', t0); return n; }

// after a cut: does anything still connect to the roots? if the weakest level is nearly cut through, the hinge breaks
function settle(o, local) { if (o.fell) return false; const T = live(o), B0 = base(o).T, { g, nx, ny, nz } = T;
  // weakest level near the cuts (only trunk/limb levels that were actually cut)
  let t1 = performance.now(); const { weakest, wz } = weakLevel(o), need = needCut(o); pt('weak', t1);
  if (wz >= 0 && 1 - weakest >= need) { fell(o, wz, local); return true; }
  if (wz >= 0 && local && !o._warn && 1 - weakest >= need - .12) { o._warn = 1; sfx.creak && sfx.creak(); toast('The trunk creaks: one or two more cuts'); }
  // a limb cut through on its own: whatever no longer reaches the roots drops off
  t1 = performance.now(); const reach = grounded(T); pt('ground', t1); let lost = 0, cx = 0, cy = 0, cz = 0; for (const i of occ(T)) if (isW(g[i]) && !reach[i]) { const [x, y, z] = xyz(T, i); cx += x; cy += y; cz += z; lost++; g[i] = 0; o.cut.push(i); }
  if (lost) { for (const i of occ(T)) if (g[i] === 2 && !touchesWood(T, i)) g[i] = 0; const p = toGame(o, (cx / lost + T.off[0]) * T.vs, (cy / lost + T.off[1]) * T.vs, (cz / lost + T.off[2]) * T.vs);
    burst(p, 0x6a5238, Math.min(24, 6 + lost / 20)); sfx.thud && sfx.thud(); if (local) give('sticks', Math.max(1, Math.round(lost / 150)), true); }
  return false; }
// the cell box that holds the trunk footprint (r < 1.4 m), so the per-stroke checks skip the crown's width
const trunkBox = T => T._tb || (T._tb = [Math.max(0, Math.floor(-1.4 / T.vs - T.off[0]) - 1), Math.min(T.nx, Math.ceil(1.4 / T.vs - T.off[0]) + 1), Math.max(0, Math.floor(-1.4 / T.vs - T.off[1]) - 1), Math.min(T.ny, Math.ceil(1.4 / T.vs - T.off[1]) + 1)]);
// cells within the trunk's own footprint at that height (so a cut limb does not count as the trunk's cross-section)
function trunkCell(o, x, y, z) { const T = live(o), r = Math.hypot((x + T.off[0] + .5) * T.vs, (y + T.off[1] + .5) * T.vs); return r < 1.4; }
// every cell the model had (cuts only ever remove cells, so the loops below look at these and not the whole box)
function occ(T) { if (T._occ) return T._occ; let n = 0; for (let i = 0; i < T.g.length; i++) if (T.g[i]) n++; const a = new Int32Array(n); n = 0; for (let i = 0; i < T.g.length; i++) if (T.g[i]) a[n++] = i; return (T._occ = a); }
let SEEN = new Uint8Array(0); /* reused between strokes (a fresh 2 MB array each stroke costs more than clearing it) */
function grounded(T) { const { g, nx, ny, nz } = T; if (SEEN.length < g.length) SEEN = new Uint8Array(g.length); else SEEN.fill(0, 0, g.length); const seen = SEEN.length === g.length ? SEEN : SEEN.subarray(0, g.length), st = [], zl = (Math.max(0, -T.off[2] + 2) + 1) * nx * ny;
  for (const i of occ(T)) { if (i >= zl) break; if (isW(g[i])) { seen[i] = 1; st.push(i); } }
  while (st.length) { const j = st.pop(), [x, y, z] = xyz(T, j); for (const [dx, dy, dz] of N6) { const a = x + dx, b = y + dy, c = z + dz; if (a < 0 || b < 0 || c < 0 || a >= nx || b >= ny || c >= nz) continue; const k = ix(T, a, b, c); if (!seen[k] && isW(g[k])) { seen[k] = 1; st.push(k); } } }
  return seen; }
const N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
function touchesWood(T, i) { const [x, y, z] = xyz(T, i); for (const [dx, dy, dz] of N6) { const c = [x + dx, y + dy, z + dz]; if (inG(T, c) && isW(T.g[ix(T, ...c)])) return true; } return false; }

// ---- the fall ----
// split into stump (still on the roots) and the falling top; direction = toward the notch, plus lean and crown weight
function plan(o, wz) { const T = live(o), B0 = base(o).T, { g, nx, ny } = T, tb = trunkBox(T);
  let ccx = 0, ccy = 0, cn = 0, nx2 = 0, ny2 = 0, nn = 0; for (let y = tb[2]; y < tb[3]; y++) for (let x = tb[0]; x < tb[1]; x++) { for (const z of [wz - 1, wz, wz + 1]) { if (z < 0 || z >= T.nz) continue; const i = ix(T, x, y, z); if (!isW(B0.g[i]) || !trunkCell(o, x, y, z)) continue; ccx += x; ccy += y; cn++; if (!isW(g[i])) { nx2 += x; ny2 += y; nn++; } } }
  ccx /= cn || 1; ccy /= cn || 1;
  // the notch side: every trunk cell cut so far, measured from the trunk centre at its own height (the side that lost most wood)
  const cen = new Map(), centre = z => { if (!cen.has(z)) { let a = 0, b = 0, n = 0; for (let y = tb[2]; y < tb[3]; y++) for (let x = tb[0]; x < tb[1]; x++) { const i = ix(T, x, y, z); if (isW(B0.g[i]) && trunkCell(o, x, y, z)) { a += x; b += y; n++; } } cen.set(z, n ? [a / n, b / n] : null); } return cen.get(z); };
  let sx = 0, sy = 0; for (const i of o.cut) { const [x, y, z] = xyz(T, i); if (Math.abs(z - wz) > 6 || !trunkCell(o, x, y, z)) continue; const c = centre(z); if (!c) continue; sx += x - c[0]; sy += y - c[1]; }
  // the tree tips over its hinge toward the notch: the side the first strokes bit into
  let fx = 0, fy = 0; { const lim = Math.max(12, Math.floor(o.cut.length / 4)); let k = 0; for (const i of o.cut) { if (k >= lim) break; const [x, y, z] = xyz(T, i); if (Math.abs(z - wz) > 6 || !trunkCell(o, x, y, z)) continue; const c = centre(z); if (!c) continue; k++; fx += x - c[0]; fy += y - c[1]; } } /* the first strokes: the notch */
  const first = Math.hypot(fx, fy) > .3 ? [fx, fy] : Math.hypot(sx, sy) > .5 ? [sx, sy] : [1, 0];
  const notch = first;
  // the hinge (whatever wood is left in the weakest level) breaks
  for (let y = tb[2]; y < tb[3]; y++) for (let x = tb[0]; x < tb[1]; x++) { const i = ix(T, x, y, wz); if (isW(g[i]) && trunkCell(o, x, y, wz)) { g[i] = 0; o.cut.push(i); } }
  const reach = grounded(T), top = new Uint8Array(g.length); let mx = 0, my = 0, mz = 0, mn = 0;
  for (const i of occ(T)) if (g[i] && (isW(g[i]) ? !reach[i] : !touchesStump(T, reach, i))) { top[i] = g[i]; const [x, y, z] = xyz(T, i); if (isW(g[i])) { mx += x; my += y; mz += z; mn++; } }
  const com = [mx / (mn || 1) - ccx, my / (mn || 1) - ccy], nl = Math.hypot(...notch) || 1, cl = Math.hypot(...com) || 1;
  let d = [notch[0] / nl + com[0] / cl * .45 * Math.min(1, cl / 8), notch[1] / nl + com[1] / cl * .45 * Math.min(1, cl / 8)]; const dl = Math.hypot(...d) || 1; d = [d[0] / dl, d[1] / dl];
  const hinge = [(ccx + T.off[0] + .5) * T.vs + d[0] * .15, (ccy + T.off[1] + .5) * T.vs + d[1] * .15, (wz + T.off[2] + .5) * T.vs];
  let L = 0; for (const i of occ(T)) if (top[i] && isW(top[i])) { const [x, y, z] = xyz(T, i); L = Math.max(L, (z - wz) * T.vs); }
  // the stump's cut face: growth rings centred on the trunk
  let rr = 0; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = ix(T, x, y, wz - 1); if (wz > 0 && isW(g[i]) && reach[i] && trunkCell(o, x, y, wz - 1)) { g[i] = 3; rr = Math.max(rr, Math.hypot(x - ccx, y - ccy) * T.vs); } }
  o._ring = [(ccx + T.off[0] + .5) * T.vs, (ccy + T.off[1] + .5) * T.vs, rr + T.vs * .7];
  for (const i of occ(T)) if (top[i]) g[i] = 0; // the stump keeps only what is still rooted
  for (const i of occ(T)) if (g[i] === 2 && !touchesWood(T, i)) g[i] = 0;
  return { top, d, hinge, L: Math.max(2, L), mass: mn, notch: notch.map(v => +(v / nl).toFixed(2)), com: com.map(v => +v.toFixed(1)) }; }
function touchesStump(T, reach, i) { const [x, y, z] = xyz(T, i); for (const [dx, dy, dz] of N6) { const c = [x + dx, y + dy, z + dz]; if (!inG(T, c)) continue; const k = ix(T, ...c); if (isW(T.g[k]) && reach[k]) return true; } return false; }

// twigs and leaves that break off when the crown hits the ground (chosen by cell hash, so every machine breaks the same ones)
const hh = (i, s) => { let h = Math.imul(i ^ 0x9e3779b9, 2654435761) ^ s; h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
function shatter(T, top) { let n = 0; for (const i of occ(T)) { if (top[i] === 2 && hh(i, 7) < .38) { top[i] = 0; n++; } }
  // thin wood (few wood neighbours) snaps here and there; then nothing may float
  for (const i of occ(T)) if (isW(top[i]) && hh(i, 9) < .25) { let w = 0; const [x, y, z] = xyz(T, i); for (const [dx, dy, dz] of N6) { const c = [x + dx, y + dy, z + dz]; if (inG(T, c) && isW(top[ix(T, ...c)])) w++; } if (w <= 2) { top[i] = 0; n++; } }
  // keep the biggest wood piece (the trunk with its limbs) and the leaves touching it
  const lab = new Int32Array(top.length); let best = 0, bestN = 0, k = 0; for (const i of occ(T)) { if (!isW(top[i]) || lab[i]) continue; k++; let c = 0; const st = [i]; lab[i] = k;
    while (st.length) { const j = st.pop(); c++; const [x, y, z] = xyz(T, j); for (const [dx, dy, dz] of N6) { const cc = [x + dx, y + dy, z + dz]; if (!inG(T, cc)) continue; const q = ix(T, ...cc); if (!lab[q] && isW(top[q])) { lab[q] = k; st.push(q); } } }
    if (c > bestN) { bestN = c; best = k; } }
  for (const i of occ(T)) if (isW(top[i]) && lab[i] !== best) { top[i] = 0; n++; }
  for (const i of occ(T)) if (top[i] === 2) { const [x, y, z] = xyz(T, i); let ok = false; for (const [dx, dy, dz] of N6) { const c = [x + dx, y + dy, z + dz]; if (inG(T, c) && isW(top[ix(T, ...c)])) { ok = true; break; } } if (!ok) { top[i] = 0; } }
  return n; }
// bucked: the thick trunk wood is cut into logs; the limbs and leaves stay as a pile
function thick(T, top, i) { const [x, y, z] = xyz(T, i); let w = 0; for (let c = -2; c <= 2; c++) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const q = [x + a, y + b, z + c]; if (inG(T, q) && isW(top[ix(T, ...q)])) w++; } return w >= 70; }

function fell(o, wz, local) { const t0 = performance.now(), T = live(o), F = plan(o, wz); pt('plan', t0); o.fell = { wz, d: F.d, stage: 1 }; o._F = { ...F, ang: 0, w: 0, wait: local === 'load' ? 0 : 1.3, done: local === 'load' }; if (local !== 'load') FALL.add(o);
  // the trunk's collision cells go (the stump is short enough to step around; it keeps cells only below the cut)
  clearCollide(o, wz);
  if (local === 'load') { refresh(o, true); topMesh(o, true); finishFall(o, true); return; }
  o._swap = true; liveReady(o); topMesh(o); /* the standing tree stays until both the stump and the top meshes are ready (built off the main thread) */
  sfx.creak && sfx.creak(); toast('Timber! It’s going'); noiseAt && noiseAt(30); }
function clearCollide(o, wz) { const cutY = o.y + (wz + live(o).off[2]) * live(o).vs; for (const k of (o._cc || [])) { const [x, y, z] = k; if (y + 1 > cutY && Wd.get(x, y, z) === Wd.B.collide) setBlock(x, y, z, 0); } }
function landAngle(o, F) { // how far it turns before the trunk lies on the ground ahead (sampled under the falling trunk)
  const hg = toGame(o, ...F.hinge), dg = toGame(o, F.hinge[0] + F.d[0], F.hinge[1] + F.d[1], F.hinge[2]).sub(hg); dg.y = 0; dg.normalize(); let best = Math.PI / 2;
  for (const t of [2, 4, 6, 8, 11, 14]) { if (t > F.L) break; const X = hg.x + dg.x * t, Z = hg.z + dg.z * t; let gy = null; for (let y = Math.floor(hg.y) + 3; y > Math.floor(hg.y) - 10; y--) { const id = Wd.get(Math.floor(X), y, Math.floor(Z)); if (id && Wd.DEF[id].solid && !Wd.DEF[id].plant && id !== Wd.B.collide && Wd.DEF[id].nat !== 'leaf') { gy = y + 1; break; } }
    if (gy === null) continue; const a = Math.atan2(t, hg.y - gy + .35); best = Math.min(best + .4, Math.max(.6, a)); }
  return Math.min(Math.PI * .62, best); }

function topMesh(o, now) { const F = o._F, T = live(o), req = o._topReq = (o._topReq || 0) + 1;
  if (o.fell && o.fell.stage >= 3) { dropTop(o); return; } const top = F.top.slice(); if (o.fell.stage >= 2) for (const i of occ(T)) if (isW(top[i]) && F.thickSet && F.thickSet.has(i)) top[i] = 0;
  const TT = { ...T, g: top }, put = Gm => { if (req !== o._topReq) { Gm.wood.dispose(); Gm.leaf.dispose(); return; } if (o._swap) { o._topG = Gm; return; } showTop(o, Gm); };
  if (now) { const PR = prepareTree(treeModelOf(o).name); put(buildTreeGeo(TT, { e: PR.e, ax: PR.ax, ...PR.mat })); } else meshGridSoon(o, TT, put); }
function dropTop(o) { if (o._top) { scene.remove(o._top); o._top.traverse(m => m.geometry && m !== o._top && m.geometry.dispose()); o._top = null; o._pivot = null; } }
function showTop(o, Gm) { const F = o._F; dropTop(o);
  const pivot = new THREE.Group(), inner = new THREE.Group(), mw = new THREE.Mesh(Gm.wood, matTO), ml = new THREE.Mesh(Gm.leaf, matTC); mw.castShadow = mw.receiveShadow = ml.receiveShadow = true;
  inner.add(mw, ml); inner.position.set(-F.hinge[0], -F.hinge[2], F.hinge[1]); pivot.add(inner);
  const outer = new THREE.Group(); outer.position.copy(toGame(o, ...F.hinge)); outer.rotation.y = o.ry || 0; outer.add(pivot);
  // fall axis: horizontal, across the fall direction (model space, turned with the tree)
  const dm = new THREE.Vector3(F.d[0], 0, -F.d[1]).normalize(); pivot.userData.axis = new THREE.Vector3(0, 1, 0).cross(dm).normalize(); pivot.userData.dm = dm;
  scene.add(outer); o._top = outer; o._pivot = pivot; setAngle(o, F.ang); }
function setAngle(o, a) { if (o._pivot) o._pivot.quaternion.setFromAxisAngle(o._pivot.userData.axis, a); }

function finishFall(o, quiet) { const F = o._F, T = live(o); F.done = true; F.ang = F.ang || landAngle(o, F); if (!quiet) F.ang = landAngle(o, F);
  if (!F.shattered) { shatter(T, F.top); F.shattered = true; } F.thickSet = new Set(); for (const i of occ(T)) if (isW(F.top[i]) && thick(T, F.top, i)) F.thickSet.add(i);
  o.fell.stage = Math.max(o.fell.stage, 1); topMesh(o); setAngle(o, F.ang);
  if (quiet) return;
  // landing: hurt what is under it, crush light blocks, dust and leaves fly
  const hg = toGame(o, ...F.hinge), dg = new THREE.Vector3(F.d[0], 0, -F.d[1]).applyAxisAngle(new THREE.Vector3(0, 1, 0), o.ry || 0).normalize(), half = 1.3;
  const under = p => { const v = new THREE.Vector3(p.x - hg.x, 0, p.z - hg.z), t = v.dot(dg); if (t < 1 || t > F.L) return 0; const side = Math.abs(v.x * dg.z - v.z * dg.x); return side < half * (t > F.L * .55 ? 2.2 : 1) ? (t > F.L * .55 ? .5 : 1) : 0; };
  const big = Math.min(1, F.mass / 6000);
  let hit = under(P.pos); if (hit && !P.dead) { P.hp -= Math.round((25 + 75 * big) * hit); P.hurtT = .6; toast('The tree came down on you'); }
  for (const z of zombies) { const h2 = !z.dead && under(z.pos); if (h2) hurtZombie(z, Math.round((120 + 300 * big) * h2), dg, 'body', 1); }
  for (const a of animals) { const h2 = !a.dead && under(a.pos); if (h2) hurtAnimal(a, Math.round((80 + 200 * big) * h2), dg); }
  for (let t = 1.5; t <= F.L; t += .5) { const X = Math.floor(hg.x + dg.x * t), Z = Math.floor(hg.z + dg.z * t); for (let y = Math.floor(hg.y) - 6; y < Math.floor(hg.y) + 3; y++) { const id = Wd.get(X, y, Z), D = Wd.DEF[id]; if (!id) continue;
    if (Wd.isPlant(id) || /fence|rail|glass|window|leaves|Tuft|ivy/i.test(D.name)) { setBlock(X, y, Z, 0); if (Wd.isPlant(Wd.get(X, y + 1, Z))) setBlock(X, y + 1, Z, 0); } } }
  for (let t = 2; t <= F.L; t += 2.5) burst(new THREE.Vector3(hg.x + dg.x * t, hg.y + .3, hg.z + dg.z * t), t > F.L * .5 ? 0x5a6a34 : 0x8a7a5a, 10, 4);
  sfx.thud && sfx.thud(); sfx.brk && sfx.brk(); if (hooks.shake) hooks.shake(.6 * big + .2); }

// per frame: the falling trunk speeds up like a toppling pole (with a little bounce at the end)
const FALL = new Set(); /* trees in the middle of falling */
function tick(dt) { for (const o of REDRAW) if (liveReady(o)) refresh(o);
  for (const o of FALL) if (o._swap && o._topG && liveReady(o)) { o._swap = false; refresh(o); showTop(o, o._topG); o._topG = null; }
  for (const o of FALL) { const F = o._F; if (!F || F.done || !Wd.decor.includes(o)) { FALL.delete(o); continue; } if (o._swap) continue; /* meshes still on their way */ if (F.wait > 0) { F.wait -= dt; F.ang = .02 * (1 - F.wait / 1.3); setAngle(o, F.ang); continue; }
  if (!o._top && !o._topReq) topMesh(o); const end = F.end ?? (F.end = landAngle(o, F)); F.w += (3 * G / (2 * F.L)) * Math.sin(F.ang + .05) * dt; F.ang += F.w * dt;
  if (F.ang >= end) { F.ang = end; F.bounce = (F.bounce || 0) + 1; if (F.bounce === 1) { F.w = -F.w * .18; if (Math.abs(F.w) < .05) finishFall(o); else { sfx.thud && sfx.thud(); } } else finishFall(o); }
  setAngle(o, F.ang); } }

// ---- visuals ----
const REDRAW = new Set(); /* cut trees waiting for their upper mesh from the worker */
function refresh(o, now) { if (!now && !liveReady(o)) { REDRAW.add(o); return; } REDRAW.delete(o); if (o.g) removeDecorVisual(o); decorVisual(o); }

// ---- the axe and the saw ----
export const fellPerf = {}; const pt = (k, t0) => { fellPerf[k] = Math.round((fellPerf[k] || 0) + performance.now() - t0); };
hooks.treeHit = (k, dt, pressed, eye, dir) => { const T0 = TOOLS[k]; let t0 = performance.now(); const h = rayTree(eye, dir, 2.6); pt('ray', t0); if (!h) return false; const tg = state.target;
  if (tg && tg.id !== Wd.B.collide && tg.dist < h.t) return false;
  if (!T0) { if (pressed) toast(k ? 'That won’t cut wood: use an axe, hatchet or saw' : 'You need an axe, hatchet or saw to cut a tree'); return true; }
  if (state.atkCD > 0) return true; const str = STR ? STR() : 1; state.atkCD = T0.cd / Math.max(.6, str); state.swing = 1;
  T0.kind === 'saw' ? (sfx.saw ? sfx.saw() : sfx.chop()) : sfx.chop();
  t0 = performance.now(); const cells = cutAt(h.o, h.m, k, dir); pt('cutAt', t0); if (!cells.length) return true; const hp = eye.clone().addScaledVector(dir, h.t); burst(hp, T0.kind === 'saw' ? 0xc8a878 : 0x9a7a52, T0.kind === 'saw' ? 3 : 6, 2);
  const n = applyCut(h.o, cells, true); if (n && hooks.treeNet) hooks.treeNet({ k: 'cut', id: treeId(h.o), c: cells }); return true; };

// bucking and clearing (E on the fallen tree)
function lookFallen(eye, dir) { let best = null, bd = 1e9; for (const o of trees()) { const F = o._F; if (!F || !F.done || !o.fell || o.fell.stage >= 3) continue; const hg = toGame(o, ...F.hinge), dg = new THREE.Vector3(F.d[0], 0, -F.d[1]).applyAxisAngle(new THREE.Vector3(0, 1, 0), o.ry || 0).normalize();
  for (let t = .5; t < F.L; t += .5) { const p = hg.clone().addScaledVector(dg, t * Math.sin(F.ang)); p.y = hg.y + t * Math.cos(F.ang); const v = p.clone().sub(eye), d = v.length(); if (d > 3.2) continue; const c = v.normalize().dot(dir); if (c > .82 && d < bd) { bd = d; best = o; } } }
  return best; }
hooks.treePrompt = (eye, dir) => { const o = lookFallen(eye, dir); if (!o) return ''; return o.fell.stage === 1 ? (haveAny(['saw', 'fireaxe', 'hatchet']) ? 'Buck the trunk into logs' : 'Buck the trunk (saw or axe)') : 'Clear the branches'; };
hooks.treeUse = (eye, dir) => { const o = lookFallen(eye, dir); if (!o) return false; const F = o._F, at = toGame(o, ...F.hinge);
  if (o.fell.stage === 1) { const tool = haveAny(['saw', 'fireaxe', 'hatchet']); if (!tool) { toast('You need a saw or an axe to buck the trunk'); return true; }
    const logs = Math.max(1, Math.min(14, Math.round(F.thickSet.size * .00195 / .35))), dur = 4 + logs * (tool === 'saw' ? 1.6 : 2.1);
    startTask({ label: 'Bucking the trunk into logs…', dur, anim: tool === 'saw' ? 'saw' : 'work', tool, skill: 'str', walk: false, at, col: 0x8a6a44, done: () => { if (o.fell.stage !== 1) return; give(Wd.B.log, logs, true); setStage(o, 2, true); addXP(4 + logs); toast(`Bucked it into ${logs} log${logs > 1 ? 's' : ''}`); } }); return true; }
  const blade = haveAny(['machete', 'fireaxe', 'hatchet', 'saw', 'knife']); let twigs = 0; for (const v of F.top) if (v) twigs++;
  startTask({ label: 'Clearing the branches…', dur: blade ? 5 : 9, anim: blade ? 'cut' : 'hands', tool: blade || null, skill: 'agi', at, col: 0x5a6a34, done: () => { if (o.fell.stage !== 2) return; give('sticks', Math.max(2, Math.min(12, Math.round(twigs / 900))), true); setStage(o, 3, true); addXP(3); toast('Cleared the branches'); } }); return true; };
function setStage(o, st, local) { o.fell.stage = st; topMesh(o); if (o._F) setAngle(o, o._F.ang); if (local && hooks.treeNet) hooks.treeNet({ k: 'stage', id: treeId(o), st }); }

// ---- logs already lying in the world (Lucas 2026-12-10: "cut up logs on the ground too") ----
// fallen-log props and storm-fallen trees: E with a saw or an axe cuts them into logs (and the fallen tree's crown into sticks);
// the object is gone for good after (Wd.decorGone, saved with the trees, sent to the other players)
const LOGN = [3, 3, 3, 2, 2, 2]; /* fallenlog looks: oak, pine, birch, hollow, rotting, burned */
const isLog = o => o && (o.type === 'fallenlog' || (isTree(o) && o.v === 6 && !o.fell && !(o.cut && o.cut.length)));
function logAxis(o) { const c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0);
  if (o.type === 'fallenlog') return { a: [o.x - c * 2.5, o.z + s * 2.5], d: [c, -s], L: 5, y: o.y + .3 }; /* centred, along its local x */
  return { a: [o.x, o.z], d: [-s, -c], L: 12, y: o.y + .5 }; } /* fallen tree: root plate at its spot, trunk along its local -z */
function lookLog(eye, dir) { let best = null, bd = 1e9; const v = new THREE.Vector3();
  for (const o of Wd.decor) { if (!isLog(o)) continue; const A = logAxis(o); if (Math.hypot(o.x - eye.x, o.z - eye.z) > A.L + 4) continue;
    for (let t = 0; t <= A.L; t += .5) { v.set(A.a[0] + A.d[0] * t - eye.x, A.y - eye.y, A.a[1] + A.d[1] * t - eye.z); const d = v.length(); if (d > 3.2) continue; if (v.normalize().dot(dir) > .82 && d < bd) { bd = d; best = o; } } }
  return best; }
function dropGone() { let gone = 0; for (let q = Wd.decor.length - 1; q >= 0; q--) { const o = Wd.decor[q]; if (!Wd.decorGone.has(Wd.decorKey(o))) continue; removeDecorVisual(o); if (o._own) { o._own.G.wood.dispose(); o._own.G.leaf.dispose(); o._own = null; } Wd.decor.splice(q, 1); gone++; } if (gone) Wd.bumpDecor(); }
function cutUpLog(o) { Wd.decorGone.add(Wd.decorKey(o)); dropGone(); if (hooks.treeNet) hooks.treeNet({ k: 'gone', key: Wd.decorKey(o) }); }
const _tp = hooks.treePrompt, _tu = hooks.treeUse;
hooks.treePrompt = (eye, dir) => { const t = _tp(eye, dir); if (t) return t; const o = lookLog(eye, dir); if (!o) return ''; const what = o.type === 'fallenlog' ? 'the log' : 'the fallen tree';
  return haveAny(['saw', 'fireaxe', 'hatchet']) ? 'Cut up ' + what : 'Cut up ' + what + ' (saw or axe)'; };
hooks.treeUse = (eye, dir) => { if (_tu(eye, dir)) return true; const o = lookLog(eye, dir); if (!o) return false;
  const tool = haveAny(['saw', 'fireaxe', 'hatchet']), tree = o.type !== 'fallenlog'; if (!tool) { toast('You need a saw or an axe to cut it up'); return true; }
  const logs = tree ? 6 : LOGN[o.v | 0] ?? 2, sticks = tree ? 5 : 1, dur = 3 + logs * (tool === 'saw' ? 1.6 : 2.1), at = new THREE.Vector3(o.x, o.y + .3, o.z);
  startTask({ label: tree ? 'Cutting up the fallen tree…' : 'Cutting up the log…', dur, anim: tool === 'saw' ? 'saw' : 'work', tool, skill: 'str', walk: false, at, col: 0x8a6a44,
    done: () => { if (!Wd.decor.includes(o)) return; give(Wd.B.log, logs, true); give('sticks', sticks, true); cutUpLog(o); addXP(3 + logs); toast(`Cut it into ${logs} log${logs > 1 ? 's' : ''}`); } }); return true; };

// ---- roots and stumps (Lucas 2026-12-10): the ground a tree's roots grow through can't be dug while they're there. Fell the tree,
// cut the stump down flush (saw or axe), then dig the roots out with a shovel: the stump and roots are gone and the ground is free.
// Old stumps already in the world (treestump props) only need the shovel.
const STUMP_TOOLS = ['saw', 'fireaxe', 'hatchet'];
function rootR(o) { if (o.type === 'treestump') return 1.3; if (!treeModelReady(o)) return 2.2; const T = base(o).T; if (T._rootR) return T._rootR; let r = 1;
  for (const i of occ(T)) { if (!isW(T.g[i])) continue; const [x, y, z] = xyz(T, i), wz = (z + T.off[2] + .5) * T.vs; if (wz > .4) continue; const d = Math.hypot((x + T.off[0] + .5) * T.vs, (y + T.off[1] + .5) * T.vs); if (d > r) r = d; }
  return (T._rootR = Math.min(3, r + .2)); }
const rooted = o => o && (o.type === 'treestump' || (isTree(o) && o.v !== 6)); /* a storm-fallen tree's root plate is up out of the ground */
hooks.rootBlock = (x, y, z) => { for (const o of Wd.decor) { if (!rooted(o)) continue; const gy = Math.floor(o.y) - 1; if (y > gy || y < gy - 1) continue; const dx = x + .5 - o.x, dz = z + .5 - o.z; if (dx * dx + dz * dz > 25) continue;
    if (Math.hypot(dx, dz) > rootR(o)) continue;
    if (o.type === 'treestump') return 'Roots hold this ground: dig the old stump out with a shovel first';
    if (!o.fell) return 'Tree roots hold this ground: fell the tree first'; if (!o.stump) return 'Roots hold this ground: cut the stump down, then dig the roots out with a shovel'; return 'Roots hold this ground: dig them out with a shovel'; }
  return ''; };
function flushStump(o) { const T = live(o); for (const i of occ(T)) { if (!isW(T.g[i])) continue; const [x, y, z] = xyz(T, i), wz = (z + T.off[2] + .5) * T.vs; if (wz < .15 || wz > 2.6) continue;
    if (Math.hypot((x + T.off[0] + .5) * T.vs, (y + T.off[1] + .5) * T.vs) > 1.4) continue; T.g[i] = 0; } refresh(o); }
function lookStump(eye, dir) { let best = null, bd = 1e9; const v = new THREE.Vector3();
  for (const o of Wd.decor) { if (!(o.type === 'treestump' || (isTree(o) && o.fell))) continue; if (Math.abs(o.x - eye.x) > 4 || Math.abs(o.z - eye.z) > 4) continue;
    v.set(o.x - eye.x, o.y + .35 - eye.y, o.z - eye.z); const d = v.length(); if (d > 3.4) continue; if (v.normalize().dot(dir) > .86 && d < bd) { bd = d; best = o; } }
  return best; }
function setStump(o, local) { o.stump = 1; flushStump(o); if (local && hooks.treeNet) hooks.treeNet({ k: 'stump', id: treeId(o) }); }
const _tp2 = hooks.treePrompt, _tu2 = hooks.treeUse;
hooks.treePrompt = (eye, dir) => { const t = _tp2(eye, dir); if (t) return t; const o = lookStump(eye, dir); if (!o) return '';
  if (o.type !== 'treestump' && !o.stump) return haveAny(STUMP_TOOLS) ? 'Cut the stump down' : 'Cut the stump down (saw or axe)';
  return haveAny(['shovel']) ? 'Dig out the stump and roots' : 'Dig out the roots (shovel)'; };
hooks.treeUse = (eye, dir) => { if (_tu2(eye, dir)) return true; const o = lookStump(eye, dir); if (!o) return false; const at = new THREE.Vector3(o.x, o.y + .2, o.z);
  if (o.type !== 'treestump' && !o.stump) { const tool = haveAny(STUMP_TOOLS); if (!tool) { toast('You need a saw or an axe to cut the stump down'); return true; }
    startTask({ label: 'Cutting the stump down…', dur: tool === 'saw' ? 7 : 9, anim: tool === 'saw' ? 'saw' : 'work', tool, skill: 'str', walk: false, at, col: 0x8a6a44,
      done: () => { if (o.stump || !Wd.decor.includes(o)) return; setStump(o, true); give(Wd.B.log, 1, true); addXP(3); toast('Cut the stump down. Dig the roots out with a shovel'); } }); return true; }
  if (!haveAny(['shovel'])) { toast('You need a shovel to dig out the roots'); return true; }
  startTask({ label: 'Digging out the roots…', dur: o.type === 'treestump' ? 10 : 14, anim: 'work', tool: 'shovel', skill: 'str', walk: false, at, col: 0x6a5438,
    done: () => { if (!Wd.decor.includes(o)) return; give('sticks', 3, true); cutUpLog(o); addXP(5); toast('Dug out the stump and roots'); } }); return true; };

// ---- persistence and multiplayer ----
// save: { id: [cut cells (base 36, comma separated), stage] }; load replays the cuts, so the fall comes out the same
// B5 big maps: a cut tree whose column isn't built yet waits in pendTr until its column loads (hooks.treeAdded), and is saved as it was
const pendTr = new Map();
hooks.treeAdded = list => { if (!pendTr.size) return; for (const o of list) { if (!isTree(o)) continue; const id = treeId(o), p = pendTr.get(id); if (!p) continue; pendTr.delete(id); const [c, st, wz, sp] = p; replay(o, c ? c.split(',').map(v => parseInt(v, 36)) : [], st, wz ?? -1, sp); } };
hooks.treeSave = () => { const out = {}; for (const [id, p] of pendTr) out[id] = p; if (Wd.decorGone.size) out._gone = [...Wd.decorGone]; for (const o of trees()) if (o.cut && o.cut.length) out[treeId(o)] = [o.cut.map(i => i.toString(36)).join(','), o.fell ? o.fell.stage : 0, o.fell ? o.fell.wz : -1, o.stump ? 1 : 0]; return Object.keys(out).length ? out : undefined; };
hooks.treeLoad = tr => { pendTr.clear(); for (const o of trees()) { dropTop(o); o._swap = false; o._topG = null; o._topReq = 0; delete o._L; delete o._F; delete o.fell; delete o.cut; delete o._ring; delete o.stump; } Wd.decorGone.clear(); if (!tr) return; if (tr._gone) { for (const k of tr._gone) Wd.decorGone.add(k); dropGone(); }
  const byId = new Map(trees().map(o => [treeId(o), o])); for (const [id, [c, st, wz, sp]] of Object.entries(tr)) { if (id === '_gone') continue; const o = byId.get(id); if (!o) { pendTr.set(id, [c, st, wz, sp]); continue; } replay(o, c ? c.split(',').map(v => parseInt(v, 36)) : [], st, wz ?? -1, sp); } };
function replay(o, cells, st, wz, sp) { const T = live(o); o.cut = []; o._cc = o._cc || collideCells(o);
  // replay in order: the fall happens at the same cut as it did live
  for (const i of cells) { if (o.fell) break; if (isW(T.g[i])) { T.g[i] = 0; o.cut.push(i); } }
  if (!o.fell && wz >= 0) fell(o, wz, 'load'); else if (!o.fell) { const r = settleSilent(o); if (!r) refresh(o); }
  if (o.fell) { if (st >= 2) { o.fell.stage = st; topMesh(o); setAngle(o, o._F.ang); } if (sp) { o.stump = 1; flushStump(o); } } }
function settleSilent(o) { const { weakest, wz } = weakLevel(o); if (wz >= 0 && 1 - weakest >= needCut(o)) { fell(o, wz, 'load'); return true; } return false; }
function collideCells(o) { const out = []; const T = base(o).T; const c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0), seen = new Set();
  for (let z = 0; z < T.nz; z++) { const wz = (z + T.off[2] + .5) * T.vs; if (wz < 0 || wz > 4) continue; for (let y = 0; y < T.ny; y++) for (let x = 0; x < T.nx; x++) { if (!isW(T.g[ix(T, x, y, z)])) continue; const wx = (x + T.off[0] + .5) * T.vs, wy = (y + T.off[1] + .5) * T.vs;
    const X = Math.floor(o.x + wx * c - wy * s), Z = Math.floor(o.z - wx * s - wy * c), Y = Math.floor(o.y + wz), k = X + ',' + Y + ',' + Z; if (!seen.has(k) && Wd.get(X, Y, Z) === Wd.B.collide) { seen.add(k); out.push([X, Y, Z]); } } }
  return out; }
// another player's stroke or stage change
hooks.treeEvent = ev => { if (ev.k === 'gone') { Wd.decorGone.add(ev.key); dropGone(); return; } const o = trees().find(q => treeId(q) === ev.id); if (!o) return; o._cc = o._cc || collideCells(o);
  if (ev.k === 'cut') { applyCut(o, ev.c, false); burst(toGame(o, ...((() => { const T = live(o), [x, y, z] = xyz(T, ev.c[0]); return [(x + T.off[0]) * T.vs, (y + T.off[1]) * T.vs, (z + T.off[2]) * T.vs]; })())), 0x9a7a52, 5, 2); sfx.chop(); }
  else if (ev.k === 'stump' && o.fell && !o.stump) setStump(o, false);
  else if (ev.k === 'stage' && o.fell && o._F && o._F.done && ev.st > o.fell.stage) setStage(o, ev.st, false); };
hooks.treeTick = tick;
// the first stroke on a tree: note its colliders then
const _hit = hooks.treeHit; hooks.treeHit = (k, dt, pressed, eye, dir) => { const h = rayTree(eye, dir, 2.6); if (h) h.o._cc = h.o._cc || collideCells(h.o); return _hit(k, dt, pressed, eye, dir); };
export { rayTree, applyCut, lookFallen };
