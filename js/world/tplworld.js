// Bridge between location templates (pure data, template.js) and the live world:
// capture a box of the world as a template, clear a box, and stamp a template at any position, rotation and mirror.
import * as THREE from 'three';
import * as Wd from '../world.js';
import * as T from './template.js';
import * as R from '../data/registry.js';
import { scene, markDirty } from '../core/render.js';
import { doorVisual, doorMap, dKey } from './doors.js';
import { furnVisual, furnMap } from './furniture.js';
import { decorVisual, removeDecorVisual } from './decor.js';
import { signVisual, makeCar } from './scenery.js';
import { WITEMS, addWItem } from '../game/worlditems.js';
const { B, DEF, GY } = Wd;
const PI = Math.PI;
// runtime-only fields that never go into a template (meshes, animation state, live indexes)
const skip = new Set(['g', 'm', 'idx', 'gone', 'ang', 'tgt', 'pair', 'read', 'uid', 'lampMats', 'tintC', 'beamM', 'swingG', 'flk', '_sp', '_fire', '_fy', '_dt', 'haloM', '_fl', '_away', '_cr', 'cc', '_bb', '_bbg', '_back']);
const AUTO_ID = /^(?:.*\/)?(?:door|furn)_-?\d+_-?\d+_-?\d+(?:_\d+)?$/; // position-made ids (A4) are not kept in templates; authored ids are
const copyRec = (o, ox, oy, oz, extra) => { const q = {}; for (const k in o) if (!skip.has(k) && !(k === 'id' && typeof o.id === 'string' && AUTO_ID.test(o.id)) && !(extra && extra.has(k)) && typeof o[k] !== 'function' && !(o[k] instanceof THREE.Object3D)) q[k] = o[k] && typeof o[k] === 'object' ? JSON.parse(JSON.stringify(o[k])) : o[k];
  if ('x' in q) q.x = +(q.x - ox).toFixed(6); if ('y' in q && typeof q.y === 'number') q.y = +(q.y - oy).toFixed(6); if ('z' in q) q.z = +(q.z - oz).toFixed(6); return q; };
const ITEM_SKIP = new Set(['h']); // live world items cache their model height in h
const inBox = (b, x, y, z) => x >= b[0] && x < b[3] + 1 && y >= b[1] && y < b[4] + 1 && z >= b[2] && z < b[5] + 1;
const cellIn = (b, x, y, z) => x >= b[0] && x <= b[3] && y >= b[1] && y <= b[4] && z >= b[2] && z <= b[5];

// box = [x0, y0, z0, x1, y1, z1], inclusive block coordinates
export function capture(box, meta = {}) {
  const [x0, y0, z0, x1, y1, z1] = box, SX = x1 - x0 + 1, SY = y1 - y0 + 1, SZ = z1 - z0 + 1, t = T.blank(meta);
  t.size = [SX, SY, SZ]; t.ground = GY >= y0 && GY <= y1 ? GY - y0 : null;
  const pal = new Map([['air', 0]]), arr = new Uint16Array(SX * SY * SZ);
  for (let y = 0; y < SY; y++) for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) { const n = DEF[Wd.get(x + x0, y + y0, z + z0)].name; let i = pal.get(n); if (i === undefined) { i = pal.size; pal.set(n, i); } arr[(y * SZ + z) * SX + x] = i; }
  t.palette = [...pal.keys()]; t.blocks = T.encodeBlocks(arr);
  if (t.ground !== null) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const i = z * Wd.W + x, c = Wd.crack[i], o = Wd.ovl[i], d = Wd.dec[i]; if (c >= 0 || o >= 0 || d >= 0) t.groundLayers.push([x - x0, z - z0, c, o, d]); }
  const doors = Wd.doors.filter(d => d.state !== 'gone' && cellIn(box, d.x, d.y, d.z) && cellIn(box, d.x, d.y + 1, d.z));
  t.doors = doors.map(d => { const q = copyRec(d, x0, y0, z0); q.b = d.b ? 1 : 0; if (d.pair && doors.includes(d.pair)) q.pair = doors.indexOf(d.pair); return q; });
  t.furniture = Wd.furniture.filter(f => !f.gone && f.cells.length && f.cells.every(([x, y, z]) => cellIn(box, x, y, z))).map(f => { const q = copyRec(f, x0, y0, z0); delete q.name; delete q.box;
    q.sd = f.sd ?? f.idx * 37 + 5; q.cells = f.cells.map(([x, y, z]) => [x - x0, y - y0, z - z0]); return q; });
  t.decor = Wd.decor.filter(o => inBox(box, o.x, o.y, o.z)).map(o => { const q = copyRec(o, x0, y0, z0); q.sd = o.sd ?? ((o.x * 7 + o.z * 13) | 0); if (o.cells) q.cells = o.cells.map(([x, z]) => [x - x0, z - z0]); return q; });
  t.signs = Wd.signs.filter(s => inBox(box, s.x, s.y, s.z)).map(s => copyRec(s, x0, y0, z0));
  t.cars = Wd.cars.filter(c => !c.gone && inBox(box, c.x, c.y ?? GY + 1, c.z)).map(c => { const q = copyRec(c, x0, y0, z0); q.y = (c.y ?? GY + 1) - y0; q.sd = c.sd ?? ((c.x * 31 + c.z * 17) | 0); return q; });
  t.items = WITEMS.filter(w => inBox(box, w.x, w.y, w.z)).map(w => { const q = copyRec(w, x0, y0, z0, ITEM_SKIP); q.k = R.itemToName(w.k); return q; });
  t.letters = Wd.letters.filter(l => inBox(box, l.x, l.y, l.z)).map(l => copyRec(l, x0, y0, z0));
  for (const k of Wd.loot) { const [x, y, z] = k.split(',').map(Number); if (cellIn(box, x, y, z)) t.crates.push([x - x0, y - y0, z - z0]); }
  for (const [i, v] of Wd.bst) { const x = i % Wd.W, z = Math.floor(i / Wd.W) % Wd.D, y = Math.floor(i / (Wd.W * Wd.D)); if (cellIn(box, x, y, z)) t.states.push([x - x0, y - y0, z - z0, v]); }
  for (const [i, v] of Wd.wear) { const x = i % Wd.W, z = Math.floor(i / Wd.W) % Wd.D, y = Math.floor(i / (Wd.W * Wd.D)); if (cellIn(box, x, y, z)) t.wear.push([x - x0, y - y0, z - z0, v]); }
  const sp = meta.spawns === false ? {} : Wd.spawns; if (sp.player && inBox(box, sp.player[0], sp.player[1], sp.player[2])) t.markers.push({ id: 'player_spawn', kind: 'player_spawn', x: sp.player[0] - x0, y: sp.player[1] - y0, z: sp.player[2] - z0, ry: sp.player[3] || 0 });
  if (sp.note && inBox(box, sp.note[0], sp.note[1], sp.note[2])) t.markers.push({ id: 'start_note', kind: 'quest', x: sp.note[0] - x0, y: sp.note[1] - y0, z: sp.note[2] - z0, ry: 0 });
  for (const m of Wd.markers) if (inBox(box, m.x, m.y, m.z)) t.markers.push(copyRec(m, x0, y0, z0));
  return t;
}

const dirtyBox = (x0, z0, x1, z1) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) markDirty(x, z); };

// remove everything inside the box: blocks, and the objects that sit in it
export function clearBox(box, opt = {}) {
  const [x0, y0, z0, x1, y1, z1] = box;
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { Wd.set(x, y, z, 0); Wd.setWear(x, y, z, -1); Wd.setState(x, y, z, 0); }
  if (GY >= y0 && GY <= y1) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (Wd.inb(x, GY, z)) { const i = z * Wd.W + x; Wd.crack[i] = Wd.ovl[i] = Wd.dec[i] = -1; }
  for (const d of Wd.doors) if (d.state !== 'gone' && cellIn(box, d.x, d.y, d.z)) { doorMap.delete(dKey(d.x, d.y, d.z)); doorMap.delete(dKey(d.x, d.y + 1, d.z)); if (d.g) scene.remove(d.g); d.state = 'gone'; }
  for (const f of Wd.furniture) if (!f.gone && f.cells.some(([x, y, z]) => cellIn(box, x, y, z))) { if (f.g) scene.remove(f.g); f.cells.forEach(([x, y, z]) => { furnMap.delete(x + ',' + y + ',' + z); if (Wd.get(x, y, z) === B.furn) Wd.set(x, y, z, 0); }); f.gone = true; }
  for (let i = Wd.decor.length - 1; i >= 0; i--) { const o = Wd.decor[i]; if (inBox(box, o.x, o.y, o.z)) { removeDecorVisual(o); Wd.decor.splice(i, 1); } }
  for (let i = Wd.signs.length - 1; i >= 0; i--) { const s = Wd.signs[i]; if (inBox(box, s.x, s.y, s.z)) { if (s.g) scene.remove(s.g); Wd.signs.splice(i, 1); } }
  for (const c of Wd.cars) if (!c.gone && inBox(box, c.x, c.y ?? GY + 1, c.z)) { if (c.g) scene.remove(c.g); c.gone = true; }
  for (let i = WITEMS.length - 1; i >= 0; i--) { const w = WITEMS[i]; if (inBox(box, w.x, w.y, w.z)) { scene.remove(w.g); WITEMS.splice(i, 1); } }
  for (let i = Wd.letters.length - 1; i >= 0; i--) { const l = Wd.letters[i]; if (inBox(box, l.x, l.y, l.z)) Wd.letters.splice(i, 1); }
  for (const k of [...Wd.loot]) { const [x, y, z] = k.split(',').map(Number); if (cellIn(box, x, y, z)) Wd.loot.delete(k); }
  for (let i = Wd.markers.length - 1; i >= 0; i--) if (inBox(box, Wd.markers[i].x, Wd.markers[i].y, Wd.markers[i].z)) Wd.markers.splice(i, 1);
  if (!opt.quiet) dirtyBox(x0, z0, x1, z1);
}

// stamp template t with its min corner at world block (ox, oy, oz). opt: rot (0-3), mirror, lib (child lookup), air ('clear' or 'keep'),
// prefix (instance id put in front of object ids). Returns { box, warnings, markers, added }.
export function stamp(t0, ox, oy, oz, opt = {}) {
  const t = T.transform(T.flatten(t0, opt.lib || (() => null)), opt.rot || 0, !!opt.mirror), [SX, SY, SZ] = t.size, box = [ox, oy, oz, ox + SX - 1, oy + SY - 1, oz + SZ - 1];
  const warnings = [], pre = opt.prefix ? opt.prefix + '/' : '', tid = q => q.id ? pre + q.id : undefined;
  if ((opt.air || 'clear') === 'clear') clearBox(box, { quiet: true });
  const ids = t.palette.map(n => { if (n === 'void') return -2; const id = R.blockId(n); if (id < 0) warnings.push(`unknown block "${n}" left as air`); return id < 0 ? 0 : id; });
  const keepAir = opt.air === 'keep', arr = T.decodeBlocks(t.blocks, SX * SY * SZ);
  for (let y = 0; y < SY; y++) for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) { const v = ids[arr[(y * SZ + z) * SX + x]]; if (v === -2 || (keepAir && v === 0)) continue; Wd.set(x + ox, y + oy, z + oz, v); }
  if (t.ground !== null && t.ground + oy === GY) for (const [x, z, c, o, d] of t.groundLayers) if (Wd.inb(x + ox, GY, z + oz)) { const i = (z + oz) * Wd.W + x + ox; Wd.crack[i] = c; Wd.ovl[i] = o; Wd.dec[i] = d; }
  const added = { doors: [], furniture: [], decor: [], signs: [], cars: [], items: [], letters: [] };
  const mv = q => { q.x += ox; if (typeof q.y === 'number') q.y += oy; q.z += oz; return q; };
  for (const d of t.doors) { const n = mv({ ...d }); n.b = d.b ? PI : 0; if (d.id) n.id = tid(d); else delete n.id; delete n.pair; if (n.seed === undefined) n.seed = n.x * 131 + n.z * 7 + n.y; Wd.doors.push(n); added.doors.push(n); }
  t.doors.forEach((d, i) => { if (d.pair !== undefined) { added.doors[i].pair = added.doors[d.pair]; } });
  for (const f of t.furniture) { if (!Wd.FNAME[f.type]) { warnings.push(`unknown furniture "${f.type}" skipped`); continue; }
    const n = mv({ ...f, cells: f.cells.map(([x, y, z]) => [x + ox, y + oy, z + oz]) }); if (f.id) n.id = tid(f); n.name = Wd.FNAME[f.type][0]; n.box = !!Wd.FNAME[f.type][1]; n.idx = Wd.furniture.length; Wd.furniture.push(n); added.furniture.push(n); }
  for (const o of t.decor) { const n = mv({ ...o }); if (o.cells) n.cells = o.cells.map(([x, z]) => [x + ox, z + oz]); Wd.decor.push(n); added.decor.push(n); }
  for (const s of t.signs) { const n = mv({ ...s }); Wd.signs.push(n); added.signs.push(n); }
  for (const c of t.cars) { const n = mv({ ...c }); Wd.cars.push(n); added.cars.push(n); }
  for (const w of t.items) { const k = R.itemFromName(w.k); if (k === null) { warnings.push(`unknown item "${w.k}" skipped`); continue; } added.items.push({ k, n: w.n, x: w.x + ox, y: w.y + oy, z: w.z + oz, ry: w.ry }); }
  for (const l of t.letters) { const n = mv({ ...l }); if (l.id) n.id = tid(l); Wd.letters.push(n); added.letters.push(n); }
  for (const [x, y, z] of t.crates) Wd.loot.add(Wd.lootKey(x + ox, y + oy, z + oz));
  for (const [x, y, z, v] of t.wear || []) Wd.setWear(x + ox, y + oy, z + oz, v);
  for (const [x, y, z, v] of t.states || []) Wd.setState(x + ox, y + oy, z + oz, v);
  const used = new Set(Wd.markers.map(q => q.id)); // a pasted copy gets fresh ids so every marker id stays unique
  const markers = t.markers.map(m => { const n = mv({ ...m }); let id = tid(m) || n.kind; const base = id; for (let k = 2; used.has(id); k++) id = base + '_' + k; n.id = id; used.add(id); return n; }); Wd.markers.push(...markers);
  if (opt.visuals !== false) showAdded(added, box);
  return { box, warnings, markers, added };
}

// build meshes for freshly stamped objects and remesh the chunks the box touches
export function showAdded(added, box) {
  for (const d of added.doors) { if (d.state !== 'fallen') { doorMap.set(dKey(d.x, d.y, d.z), d); doorMap.set(dKey(d.x, d.y + 1, d.z), d); } doorVisual(d); }
  for (const f of added.furniture) { furnVisual(f); f.cells.forEach(([x, y, z]) => furnMap.set(x + ',' + y + ',' + z, f)); }
  added.decor.forEach(decorVisual); added.signs.forEach(signVisual); added.cars.forEach(makeCar);
  added.items = added.items.map(w => addWItem(w.k, w.n, w.x, w.y, w.z, w.ry));
  if (box) dirtyBox(box[0], box[2], box[3], box[5]);
}
