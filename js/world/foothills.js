// Phase B5: the large foothills world on the main thread. Sets up the world plan, hands the block store a column builder (world.js
// setLazy), keeps a background worker (fhworker.js) building the columns ahead of the player, adds and drops each column's objects
// (trees, logs, rocks, debris) as it loads and unloads, and knows where the water flows. The far terrain is farland.js.
import * as Wd from '../world.js';
import { state, hooks } from '../core/state.js';
import { makeMacro, makeTile, TILE, WL } from './fhplan.js';
import { genColumn } from './fhcol.js';
import { decorVisual, removeDecorVisual } from './decor.js';
import { steadObjects } from './fhfarm.js';
import { furnVisual, furnMap } from './furniture.js';
import { doorVisual, doorMap, dKey } from './doors.js';
import { scene } from '../core/render.js';
import { P } from '../game/player.js';

export let M = null; let K = null, worker = null, gen = 0, inflight = 0, tickT = 0, lastReply = 0, lastM = null;
const tiles = new Map(), ready = new Map(), asked = new Set(), flows = new Map(), kept = new Set();
export const fhStats = { sync: 0, worker: 0, workerMs: 0, loads: 0, unloads: 0, decor: 0, initMs: 0, workerReady: false };
const tileMain = (tx, tz) => { const k = tx * 1000 + tz; let T = tiles.get(k); if (T) { tiles.delete(k); tiles.set(k, T); return T; } T = makeTile(M, tx, tz); tiles.set(k, T); if (tiles.size > 3) tiles.delete(tiles.keys().next().value); return T; };
const tileOf = (cx, cz) => tileMain(Math.floor(cx * 16 / TILE), Math.floor(cz * 16 / TILE));
const keyOf = o => o.type + '|' + Math.round(o.x * 4) + '|' + Math.round(o.z * 4);

function blockInfo() { const n = Wd.DEF.length, f = k => { const a = new Uint8Array(256); Wd.DEF.forEach((d, i) => { a[i] = d[k] ? 1 : 0; }); return a; };
  return { B: { ...Wd.B }, plant: f('plant'), solid: f('solid'), liquid: Uint8Array.from({ length: 256 }, (_, i) => i < n && Wd.DEF[i].liquid ? 1 : 0), terr: f('terr') }; }

export function initFoothills(m) {
  const t0 = performance.now(); Wd.resetWorld(); // every world list emptied, an empty block store
  M = makeMacro(m.seed >>> 0, Wd.W); K = blockInfo(); gen++; tiles.clear(); ready.clear(); asked.clear(); flows.clear(); kept.clear(); inflight = 0;
  Wd.setLazy({ take, onLoad, onUnload });
  Wd.setRoadAt((x, z) => { const q = M.near(x, z); return q.k >= 0 && q.k < 2 && q.d < 4 ? [q.off, q.s, Math.atan2(q.dz, q.dx), q.k] : null; }); // road paint follows the road
  Wd.setFlowAt((x, z) => { const f = flows.get(Wd.colN(x >> 4, z >> 4)); if (!f) return null; const q = ((z & 15) * 16 + (x & 15)) * 3; return f[q + 2] > 0 ? [f[q], f[q + 1], f[q + 2]] : null; });
  delete Wd.spawns.note; Wd.spawns.edgeY = M.EH; Wd.spawns.lazy = true;
  farmRecords();
  const [sx, sz] = M.spawn, T = tileOf(sx >> 4, sz >> 4), surf = (x, z) => { const T2 = tileOf(x >> 4, z >> 4); return Math.round(T2.hgt[T2.idx(x, z)]); };
  Wd.spawns.player = [sx + .5, surf(sx, sz) + 1, sz + .5, Math.PI];
  // start at the drive of the nearest farmstead (Lucas 2026-12-10: spawn near the new buildings), looking up the drive into the yard
  { let best = null, bd = 1e9; for (const S of M.steads || []) { if (!S.lane) continue; const d = Math.hypot(S.ox - sx, S.oz - sz); if (d < bd) { bd = d; best = S; } }
    if (best) { const S = best, u = .5, w = -5, x = S.ox + .5 + (u - .5) * S.U[0] + (w - .5) * S.W[0], z = S.oz + .5 + (u - .5) * S.U[1] + (w - .5) * S.W[1];
      Wd.spawns.player = [x, Math.max(surf(Math.floor(x), Math.floor(z)), S.h) + 1.2, z, Math.atan2(-S.W[0], -S.W[1])]; fhStats.spawnStead = S.i; } }
  // a car the flood rolled off the road, upside down in the river below the bridge
  { const bz = Math.round(M.bridgeZ); for (let k = 0; k < 600; k++) { const h = hash2(k), z = bz + 8 + Math.floor(h[0] * 30), x = Math.round(M.roadX(z)) + 14 + Math.floor(h[1] * 24), T2 = tileOf(x >> 4, z >> 4), i = T2.idx(x, z);
      if (T2.wlev[i] !== WL || WL - Math.round(T2.hgt[i]) < 1 || WL - Math.round(T2.hgt[i]) > 2) continue; Wd.cars.push({ x: x + .5, z: z + .5, ry: h[2] * 6.28, kind: h[0] < .5 ? 'sedan' : 'pickup', flip: true, y: Math.round(T2.hgt[i]) + .8, cond: 4 }); break; } }
  const mk = (x, z, n) => Wd.markers.push({ kind: 'infected', x: x + .5, y: surf(x, z) + 1, z: z + .5, n }); mk(sx + 3, sz - 25, 1); mk(sx - 30, sz - 20, 2);
  startWorker(m); fhStats.initMs = Math.round(performance.now() - t0); void T;
  return M; }
const hash2 = k => { let h = (Math.imul(k + 1, 2654435761) ^ (M.seed >>> 0)) >>> 0; const r = []; for (let i = 0; i < 3; i++) { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h = (h ^ (h >>> 13)) >>> 0; r.push(h / 4294967296); } return r; };

function startWorker(m) { if (worker) worker.terminate(); fhStats.workerReady = false; lastM = m; lastReply = performance.now(); asked.clear(); inflight = 0;
  try { worker = new Worker(new URL('./fhworker.js', import.meta.url), { type: 'module' }); } catch (e) { worker = null; console.warn('terrain worker unavailable, building on the main thread', e); return; }
  worker.onmessage = e => { const r = e.data; if (r.op === 'err') { console.warn('terrain worker:', r.err); return; } if (r.gen !== gen) return;
    if (r.op === 'ready') { fhStats.workerReady = true; return; }
    lastReply = performance.now(); if (r.op === 'colerr') { console.warn('terrain worker column', r.cx, r.cz, r.err); asked.delete(Wd.colN(r.cx, r.cz)); inflight = Math.max(0, inflight - 1); return; }
    if (r.op === 'col') { const c = r.c, n = Wd.colN(c.cx, c.cz); asked.delete(n); inflight = Math.max(0, inflight - 1); fhStats.worker++; fhStats.workerMs += r.ms; if (!Wd.lazyIn(c.cx, c.cz)) ready.set(n, { secs: new Map(c.secs), st: c.st, decor: c.decor, flow: c.flow }); return; }
    if (r.op === 'far' && hooks.farData) hooks.farData(r); };
  worker.postMessage({ op: 'init', gen, seed: m.seed >>> 0, size: Wd.W, K }); }
export const farRequest = (msg) => { if (worker && fhStats.workerReady) { worker.postMessage({ ...msg, op: 'far', gen }); return true; } return false; };

// the block store asks for a column: a finished one from the worker, or built here and now
function take(cx, cz) { const n = Wd.colN(cx, cz), r = ready.get(n); if (r) { ready.delete(n); return r; } fhStats.sync++; return genColumn(M, tileOf(cx, cz), K, cx, cz); }
function onLoad(cx, cz, src) { const n = Wd.colN(cx, cz); fhStats.loads++; if (src.flow) flows.set(n, src.flow); farmShow(n, true);
  const add = []; for (const o of src.decor || []) { if (kept.has(keyOf(o)) || Wd.decorGone.has(keyOf(o)) || Wd.decorGone.has(Wd.decorKeyY(o))) continue; o._col = n; Wd.decor.push(o); add.push(o); if (!o.forest) decorVisual(o); }
  src.decor = null; if (add.length) { fhStats.decor += add.length; Wd.bumpDecor(); if (hooks.treeAdded) hooks.treeAdded(add); } }
function onUnload(cx, cz) { const n = Wd.colN(cx, cz); fhStats.unloads++; flows.delete(n); farmShow(n, false); let k = 0, gone = 0; const D = Wd.decor;
  for (let i = 0; i < D.length; i++) { const o = D[i]; if (o._col === n && !(o.cut && o.cut.length) && !o.fell) { if (o.g) removeDecorVisual(o); if (o._own) { o._own.G.wood.dispose(); o._own.G.leaf.dispose(); o._own = null; } gone++; continue; }
    if (o._col === n) kept.add(keyOf(o)); /* a cut or felled tree stays, and the column won't make it again */ D[k++] = o; }
  D.length = k; if (gone) { fhStats.decor -= gone; Wd.bumpDecor(); } }

// ask the worker for the columns around a point, nearest first, a few at a time; drop finished ones that fell far behind
let lastTick = 0;
export function fhTick(px, pz, viewR) { if (!M || !worker) return; { const now = performance.now(); if (now - lastTick > 2000) lastReply = Math.max(lastReply, now); lastTick = now; } /* the main thread was busy (a long load): replies may still be queued, not a stalled worker */
  if (inflight > 0 && performance.now() - lastReply > 10000) { console.warn('terrain worker stalled, restarting it'); fhStats.restarts = (fhStats.restarts || 0) + 1; startWorker(lastM); return; } /* never leave the far view and streaming stuck */
  if (!fhStats.workerReady) return; const R = viewR + 3, ccx = Math.floor(px / 16), ccz = Math.floor(pz / 16);
  if (inflight < 3) { const list = []; for (const [dx, dz] of ring(R)) { const cx = ccx + dx, cz = ccz + dz; if (cx < 0 || cz < 0 || cx * 16 >= Wd.W || cz * 16 >= Wd.D) continue; const n = Wd.colN(cx, cz);
      if (Wd.lazyIn(cx, cz) || ready.has(n) || asked.has(n)) continue; asked.add(n); list.push([cx, cz]); if (list.length >= 6) break; }
    if (list.length) { inflight += list.length; worker.postMessage({ op: 'cols', gen, list }); } }
  if ((tickT += 1) > 120) { tickT = 0; for (const n of [...ready.keys()]) { const [cx, cz] = Wd.colXZ(n); if (Math.max(Math.abs(cx - ccx), Math.abs(cz - ccz)) > R + 4) ready.delete(n); } } }
const RING = new Map(); const ring = r => { let o = RING.get(r); if (!o) { o = []; for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) o.push([dx, dz, dx * dx + dz * dz]); o.sort((a, b) => a[2] - b[2]); RING.set(r, o); } return o; };
// a chunk can be meshed without stalling when it and its eight neighbours are built or waiting finished
export const chunkReady = (cx, cz) => { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const a = cx + dx, c = cz + dz; if (a < 0 || c < 0 || a * 16 >= Wd.W || c * 16 >= Wd.D) continue; if (!Wd.lazyIn(a, c) && !ready.has(Wd.colN(a, c))) return false; } return true; };
export const fhInfo = () => ({ ...fhStats, ready: ready.size, asked: asked.size, inflight, loaded: Wd.lazyCount(), flows: flows.size, kept: kept.size, tiles: tiles.size });

// ---- B8 farmsteads: their furniture, doors and letters are lasting records made once for the whole map (same order every load,
// so saves find them by id), with their blocks in the columns. A record's model is only made while its column is loaded. ----
const farmCol = new Map(), crateZone = new Map(); // colN -> [records]; "x,y,z" -> loot zone of a farm crate
function farmRecords() { farmCol.clear(); crateZone.clear(); const t0 = performance.now(), cn = (x, z) => Wd.colN(x >> 4, z >> 4), add = (o, x, z) => { const n = cn(x, z); let a = farmCol.get(n); if (!a) farmCol.set(n, a = []); a.push(o); };
  for (const o of steadObjects(M, Wd.B)) {
    for (const f of o.furn) { const nm = Wd.FNAME[f.type] || [f.type, 0]; Object.assign(f, { name: nm[0], box: !!nm[1], lazy: 1, sd: (f.cells[0][0] * 13 + f.cells[0][2] * 7) | 0 }); Wd.furniture.push(f); Wd.idOf(f, 'furn'); add(f, f.cells[0][0], f.cells[0][2]); }
    for (const d of o.doors) { d.lazy = 1; Wd.doors.push(d); Wd.idOf(d, 'door'); add(d, d.x, d.z); }
    for (const L of o.letters) Wd.letters.push(L);
    for (const [x, y, z, zone] of o.crates) { const k = Wd.lootKey(x, y, z); Wd.loot.add(k); crateZone.set(k, zone); } }
  fhStats.farmMs = Math.round(performance.now() - t0); fhStats.farmFurn = Wd.furniture.length; fhStats.farmDoors = Wd.doors.length; }
hooks.crateZone = (x, y, z) => crateZone.get(Wd.lootKey(x, y, z)) || null;
const isDoor = o => o.axis !== undefined;
function farmShow(n, on) { const a = farmCol.get(n); if (!a) return;
  for (const o of a) { if (isDoor(o)) { if (on) { if (o.state === 'gone') continue; if (o.state !== 'fallen') { doorMap.set(dKey(o.x, o.y, o.z), o); doorMap.set(dKey(o.x, o.y + 1, o.z), o); } doorVisual(o); } else if (o.g) { scene.remove(o.g); o.g.traverse(m => m.geometry && m.geometry.dispose()); o.g = null; } continue; }
    if (o === P.carry) continue; // being carried: its model goes with the player
    if (on) { if (o.gone) continue; furnVisual(o); o.cells.forEach(([x, y, z]) => furnMap.set(x + ',' + y + ',' + z, o)); } else if (o.g) { scene.remove(o.g); o.g.traverse(m => m.geometry && !m.geometry.userData.shared && m.geometry.dispose()); o.g = null; } } }
export const farmInfo = () => ({ cols: farmCol.size, zones: crateZone.size, shown: [...farmCol.values()].flat().filter(o => o.g && o.g.parent).length });
