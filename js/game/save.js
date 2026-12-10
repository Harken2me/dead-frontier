// Saving, loading and the worlds list.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './loop.js';
import * as Wd from '../world.js';
import { state, hooks } from '../core/state.js';
import { $, clamp } from '../core/util.js';
import { NX, NZ, camera, canvas, composer, flash, rebuild, rebuildLoaded, renderer, scene, vmCam } from '../core/render.js';
import { dKey, doorMap, doorVisual } from '../world/doors.js';
import { centerOf, furnMap, furnVisual, syncFurn, syncFurniture } from '../world/furniture.js';
import { noteMesh } from '../world/decor.js';
import { ITEMS, isBlock } from '../data/items.js';
import { countOf, give, slots } from './inventory.js';
import { drawHotbar } from '../ui/icons.js';
import { P } from './player.js';
import { addXP, drawQuest, questDone, stats } from './survival.js';
import { applyChar, computeTops, drawBars, toast } from '../ui/hud.js';
import { CONT, unlocked } from './containers.js';
import { WITEMS, addWItem, clearWItems } from './worlditems.js';
import { animalVisual, animals, carcassVisual } from './creatures.js';
import { toggleLight } from '../ui/input.js';
import { clk, update } from './loop.js';
import { paletteMap } from '../data/registry.js';
import { GENERATORS, checkManifest, classicManifest } from '../world/manifest.js';
import { writeWorld, readWorld, dropWorld } from './chunkstore.js';
const { B, get } = Wd;

// ---------- save and continue ----------
const SAVE_KEY = 'deadfrontier_save_v1', GEN_V = GENERATORS.classic_riverside.v; // = the Classic Riverside generator version (manifest.js)
let baseVox, baseOvl, baseDec, baseCrack, saveDb = null, saveUid = null, saving = false; state.autoT = 40;
let baseCols = new Set(); const fullIdb = new Set(); const CD_MAX = 1500000; // block edits bigger than this live only in IndexedDB, not in the JSON save
// the generated world is the column source for unloading (A6): a column comes back as generated + its saved edits
function takeBase() { baseOvl = Wd.ovl.slice(); baseDec = Wd.dec.slice(); baseCrack = Wd.crack.slice();
  if (Wd.LAZY) { baseVox = null; baseCols = new Set(); Wd.trackColumns(true); fullIdb.clear(); return; } /* B5: a big map's columns are their own base: the generator rebuilds them, edits are diffs */
  baseVox = Wd.copyBlocks(); baseCols = Wd.knownColumns(); Wd.setColSource((cx, cz) => { const m = new Map(); for (let sy = -8; sy <= 31; sy++) { const a = baseVox.get(Wd.secKey(cx, sy, cz)); if (a) m.set(sy, a); } return m; }); Wd.trackColumns(true); fullIdb.clear(); }
// block edits per column: { "cx,cz": [cell, block, ...] } (replaces the flat-index vd list, which only worked for a fixed-size map)
function colDiffs(list) { const out = {}; for (const n of list || Wd.knownColumns(baseCols)) { const [cx, cz] = Wd.colXZ(n), d = Wd.columnPairs(cx, cz); if (d.length) out[cx + ',' + cz] = d; } return out; }
const diff = (a, b) => { const o = []; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) o.push(i, a[i]); return o; };
function snapshot() { const sl = []; for (const s of slots) sl.push(s ? s.k : '', s ? s.n : 0);
  return { v: 3, gv: GEN_V, mf: state.manifest || undefined, bp: Wd.DEF.map(d => d.name), t: Date.now(), mp: hooks.netSave ? hooks.netSave() : undefined, rd: hooks.radioSave ? hooks.radioSave() : undefined, tr: hooks.treeSave ? hooks.treeSave() : undefined, cd: colDiffs(), od: diff(Wd.ovl, baseOvl), dd: diff(Wd.dec, baseDec), kd: diff(Wd.crack, baseCrack), wr: [...Wd.wear].flat(), bs: Wd.LAZY ? [] : [...Wd.bst].flat(), loot: [...Wd.loot], doors: Wd.doors.map(d => d.state),
    p: { x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw, pitch: P.pitch, hp: P.hp, food: P.food, water: P.water, sleep: P.sleep, am: P.am, mags: P.mags, xp: P.xp, lv: P.lv },
    slots: sl, sel: state.sel, clock: state.clock, day: state.day, stats: { ...stats }, qd: questDone.slice(), light: !!flash.intensity, cont: [...CONT].filter(([k]) => k[0] !== 'z').map(([k, c]) => JSON.stringify([k, c.items.map(i => [i.k, i.n])])), unl: [...unlocked], eq: P.eq, ch: P.char || null, fu: JSON.stringify(Wd.furniture.map(f => [f.cond ?? 2, f.clean ? 1 : 0, f.ry, f.cells, f === P.carry ? 1 : 0, f.tilt ? 1 : 0, f.paint ?? -1, f.locked ? 1 : 0, f.v ?? -1])), dl: Wd.doors.map(d => d.locked ? 1 : 0), an: JSON.stringify(animals.map(a => [+a.pos.x.toFixed(2), +a.pos.y.toFixed(2), +a.pos.z.toFixed(2), Math.round(a.hp), Math.round(a.trust), a.owned ? 1 : 0, a.name, a.cmd, a.gear, a.harvested ? 2 : a.dead ? 1 : 0, a.downed ? 1 : 0, a.fed, +a.home.x.toFixed(1), +a.home.z.toFixed(1), a.hv || 0])), wi: JSON.stringify(WITEMS.map(w => [w.k, w.n, +w.x.toFixed(3), +w.y.toFixed(3), +w.z.toFixed(3), +w.ry.toFixed(2)])) }; }
async function saveGame(manual) { if (!state.playing || P.dead || saving || !state.curWorld) return; saving = true; const s = snapshot(); let ok = false; s.wid = state.curWorld.id; s.wname = state.curWorld.name;
  Object.assign(state.curWorld, { t: s.t, day: state.day, clock: state.clock, who: P.char?.name || 'Survivor', bg: P.char?.bg || '', lv: P.lv, face: faceURL() }); const L = state.worldList.filter(w => w.id !== state.curWorld.id); L.push(state.curWorld); state.worldList = L;
  // A6: the edited columns go to IndexedDB in one transaction with the rest of the save (all or nothing). The first save of a
  // session writes every edited column and clears stale ones; after that only the columns changed since the last save
  const wid = state.curWorld.id, full = !fullIdb.has(wid), list = full ? [...Wd.knownColumns(baseCols)] : [...Wd.dirtyCols]; list.forEach(n => Wd.dirtyCols.delete(n)); let idb = false;
  try { const cols = new Map(); for (const n of list) { const [cx, cz] = Wd.colXZ(n); cols.set(cx + ',' + cz, Wd.columnPairs(cx, cz)); } const meta = { ...s, cs: 1 }; delete meta.cd; await writeWorld(wid, meta, cols, full); fullIdb.add(wid); idb = ok = true; }
  catch (_) { list.forEach(n => Wd.dirtyCols.add(n)); }
  const js = idb && JSON.stringify(s.cd).length > CD_MAX ? { ...s, cd: undefined, cs: 1 } : s;
  try { localStorage.setItem(wKey(wid), JSON.stringify(js)); ok = true; } catch (_) {} saveIndex();
  if (saveDb && saveUid) { try { await saveDb.doc(`data/users/${saveUid}/w_${state.curWorld.id}`).set(s); ok = true; } catch (_) {} }
  saving = false; if (manual) toast(ok ? 'Game saved' : 'Saving is not available here'); $('savet').textContent = ok ? 'Your game saves automatically. Last saved ' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '.' : 'Saving is not available in this view.'; }
// ---- worlds: every world is its own save (this device + cloud), listed in an index with its name ----
const WKEY = 'df_worlds', wKey = id => 'df_world_' + id;
state.worldList = []; state.curWorld = null; state.pendingWorld = null;
const faceURL = () => { try { return $('face').toDataURL('image/png'); } catch (_) { return ''; } };
function saveIndex() { const L = state.worldList.map(w => ({ ...w })); try { localStorage.setItem(WKEY, JSON.stringify(L)); } catch (_) {} if (saveDb && saveUid) saveDb.doc(`data/users/${saveUid}/worlds`).set({ list: L, t: Date.now() }).catch(() => {}); }
async function connectDb() { try { for (let i = 0; i < 30 && !(window.claude && window.claude.use); i++) await new Promise(r => setTimeout(r, 100));
    if (window.claude && window.claude.use) { const [db, u] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); const id = u ? await u.id() : null; if (db && id) { saveDb = db; saveUid = id; } } } catch (_) {} }
async function loadIndex() { let L = []; try { L = JSON.parse(localStorage.getItem(WKEY) || '[]'); } catch (_) {}
  if (saveDb && saveUid) { try { const sn = await saveDb.doc(`data/users/${saveUid}/worlds`).get(); if (sn.exists) { const d = JSON.parse(JSON.stringify(sn.data())); for (const w of d.list || []) { const m = L.find(q => q.id === w.id); if (!m) L.push(w); else if ((w.t || 0) > (m.t || 0)) Object.assign(m, w); } if (d.del) L = L.filter(w => !d.del.includes(w.id)); } } catch (_) {} }
  // the save from before worlds existed becomes a world called Riverside
  let migrated = false; try { migrated = localStorage.getItem('df_migrated') === '1'; } catch (_) {}
  if (!migrated) { const old = await findSave(); if (old && !L.some(w => w.id === 'legacy')) { const w = { id: 'legacy', name: 'Riverside', created: old.t, t: old.t, day: old.day, clock: old.clock, who: old.ch?.name || 'Survivor', bg: old.ch?.bg || '', lv: old.p?.lv || 1, face: '' };
      L.push(w); try { localStorage.setItem(wKey('legacy'), JSON.stringify(old)); } catch (_) {} if (saveDb && saveUid) saveDb.doc(`data/users/${saveUid}/w_legacy`).set(old).catch(() => {}); }
    try { localStorage.setItem('df_migrated', '1'); } catch (_) {} }
  state.worldList = L; saveIndex(); return L; }
async function loadWorldData(id) { let best = null; try { const j = localStorage.getItem(wKey(id)); if (j) best = JSON.parse(j); } catch (_) {}
  if (saveDb && saveUid) { try { const sn = await saveDb.doc(`data/users/${saveUid}/w_${id}`).get(); if (sn.exists) { const d = JSON.parse(JSON.stringify(sn.data())); if (d && d.t && (!best || d.t > best.t)) best = d; } } catch (_) {} }
  // A6: IndexedDB has the per-column save; it wins when it is at least as new (it is written first, in one transaction)
  try { const r = await readWorld(id); if (r && (!best || (r.meta.t || 0) >= (best.t || 0))) best = { ...r.meta, cd: r.cols }; else if (r && best && !best.cd && !best.vd) best.cd = r.cols; } catch (_) {}
  return best; }
async function deleteWorld(id) { dropWorld(id); state.worldList = state.worldList.filter(w => w.id !== id); try { localStorage.removeItem(wKey(id)); } catch (_) {} saveIndex();
  if (saveDb && saveUid) { try { const sn = await saveDb.doc(`data/users/${saveUid}/worlds`).get(); const d = sn.exists ? JSON.parse(JSON.stringify(sn.data())) : {}; await saveDb.doc(`data/users/${saveUid}/worlds`).set({ list: state.worldList, t: Date.now(), del: [...new Set([...(d.del || []), id])] }); } catch (_) {} try { await saveDb.doc(`data/users/${saveUid}/w_${id}`).set({ deleted: true, t: 0 }); } catch (_) {} } }
const nameTaken = (n, except) => state.worldList.some(w => w.id !== except && w.name.trim().toLowerCase() === n.trim().toLowerCase());
async function findSave() { let best = null; try { const j = localStorage.getItem(SAVE_KEY); if (j) best = JSON.parse(j); } catch (_) {}
  try { if (saveDb && saveUid) { const sn = await saveDb.doc(`data/users/${saveUid}/save`).get(); if (sn.exists) { const d = JSON.parse(JSON.stringify(sn.data())); if (!best || d.t > best.t) best = d; } } } catch (_) {}
  return best && best.v >= 1 ? best : null; }
function applySave(s) { const pairs = (arr, f) => { for (let i = 0; i < arr.length; i += 2) f(arr[i], arr[i + 1]); };
  // block numbers in the save follow the save's own name palette (bp), so new or reordered blocks never corrupt it
  const rm = s.bp ? paletteMap(s.bp) : null, fixK = k => typeof k === 'number' && rm ? rm[k] ?? 0 : k;
  // Phase A5: the manifest says which generator and version built this world; saves from before A5 are Classic Riverside
  state.manifest = s.mf && typeof s.mf === 'object' ? { ...s.mf } : classicManifest(s); const mc = checkManifest(state.manifest), same = mc.ok && s.gv === GEN_V;
  if (!same && mc.outdated) state.manifest.gv = GENERATORS[state.manifest.gen].v; // the town starts fresh on the current generator
  if (same) { if (s.cd) for (const ck in s.cd) { const [cx, cz] = ck.split(',').map(Number); Wd.applyColumn(cx, cz, s.cd[ck], rm); } else pairs(s.vd || [], (i, v) => { Wd.setCell(i, rm ? rm[v] ?? 0 : v); }); pairs(s.od, (i, v) => { Wd.ovl[i] = v; }); pairs(s.dd, (i, v) => { Wd.dec[i] = v; }); pairs(s.kd, (i, v) => { Wd.crack[i] = v; }); if (s.wr) { Wd.wear.clear(); pairs(s.wr, (i, v) => Wd.wear.set(i, v)); } if (s.bs && !Wd.LAZY) { Wd.bst.clear(); pairs(s.bs, (i, v) => Wd.bst.set(i, v)); }
    Wd.loot.clear(); s.loot.forEach(k => Wd.loot.add(k));
    (s.dl || []).forEach((v, i) => { if (Wd.doors[i]) Wd.doors[i].locked = !!v; });
    s.doors.forEach((st, i) => { const d = Wd.doors[i]; if (!d || st === d.state) return; if (st === 'gone') { doorMap.delete(dKey(d.x, d.y, d.z)); doorMap.delete(dKey(d.x, d.y + 1, d.z)); scene.remove(d.g); d.state = 'gone'; } else { d.state = st; doorVisual(d); } });
    rebuildLoaded(); computeTops(); syncFurn();
    if (s.fu) JSON.parse(s.fu).forEach(([cd, cl, ry, cells, car, tl, pt = -1, lk = 0, vv = -1], i) => { const f = Wd.furniture[i]; if (!f) return; f.locked = !!lk; if (vv >= 0 && vv !== f.v) { f.v = vv; furnVisual(f); } if (cd === (f.cond ?? 2) && !cl && ry === f.ry && JSON.stringify(cells) === JSON.stringify(f.cells) && !car && !!tl === !!f.tilt && pt === (f.paint ?? -1)) return; f.paint = pt;
      f.cells.forEach(([x, y, z]) => furnMap.delete(x + ',' + y + ',' + z)); f.cond = cd; f.clean = !!cl; f.ry = ry; f.tilt = !!tl; f.cells = cells; [f.x, f.y, f.z] = centerOf(f, cells);
      if (car) { P.carry = f; furnVisual(f); } else if (cells.every(([x, y, z]) => get(x, y, z) === B.furn)) { cells.forEach(([x, y, z]) => furnMap.set(x + ',' + y + ',' + z, f)); furnVisual(f); } });
    if (s.wi) { clearWItems(); JSON.parse(s.wi).forEach(([k0, n, x, y, z, ry]) => { const k = fixK(k0); if (ITEMS[k] || isBlock(k)) addWItem(k, n, x, y, z, ry); }); }
    syncFurniture(); }
  else toast('Riverside was updated, so the town starts fresh. You keep your gear.');
  if (s.an) JSON.parse(s.an).forEach(([x, y, z, hp, tr, ow, nm, cmd, gear, dead, down, fed, hx, hz, hv], i) => { const a = animals[i]; if (!a) return; a.pos.set(x, y, z); a.hp = hp; a.trust = tr; a.owned = !!ow; a.name = nm; a.cmd = cmd || 'follow'; a.gear = gear || {}; a.fed = fed || 0; a.downed = !!down; a.home.set(hx, 0, hz); if (a.gear.harness) a.maxHp = a.D.hp * 1.3; if (a.cmd !== 'follow') a.stayAt = a.pos.clone(); if (dead) { a.dead = 1; } if (dead === 2) { a.harvested = true; scene.remove(a.R.root); } else if (dead && hv) { a.hv = hv; carcassVisual(a); } if (Object.keys(a.gear).length) animalVisual(a); });
  if (hooks.netLoad) hooks.netLoad(s.mp); if (hooks.radioLoad) hooks.radioLoad(s.rd); if (hooks.treeLoad) hooks.treeLoad(s.tr);
  P.eq = s.eq || {}; if (s.ch) { P.char = s.ch; applyChar(); }
  const p = s.p; if (same) P.pos.set(p.x, p.y, p.z); P.yaw = p.yaw; P.pitch = p.pitch; for (const k of ['hp', 'food', 'water', 'sleep', 'xp', 'lv']) P[k] = p[k]; P.am = p.am || { ammo: p.ammo || 0 }; P.mags = p.mags || { pistol: p.mag ?? 12 };
  for (let i = 0; i < slots.length; i++) { const k = fixK(s.slots[i * 2]), n = s.slots[i * 2 + 1]; slots[i] = k === '' || !n ? null : { k, n }; } state.sel = s.sel || 0;
  state.clock = s.clock; state.day = s.day; Object.assign(stats, s.stats); s.qd.forEach((v, i) => { questDone[i] = v; }); if (stats.noteRead && noteMesh) scene.remove(noteMesh);
  CONT.clear(); (s.cont || []).forEach(j => { let [k, items] = JSON.parse(j); const fm = /^f(\d+)$/.exec(k); if (fm) { const f = Wd.furniture[+fm[1]]; if (!f) return; k = 'f:' + Wd.idOf(f, 'furn'); } // saves from before A4 keyed furniture by list position
    CONT.set(k, { items: items.map(([k2, n]) => ({ k: fixK(k2), n })) }); }); unlocked.clear(); (s.unl || []).forEach(i => unlocked.add(i));
  if ((s.v || 1) < 2 && !countOf('flashlight')) give('flashlight', 1, true); if (s.light && countOf('flashlight')) toggleLight(); drawHotbar(); drawQuest(); addXP(0); drawBars(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
function frame() { const dt = Math.min(clk.getDelta(), .05); update(dt); composer.render(); }
function setK() { const k = clamp(Math.min(innerWidth / 1182, innerHeight / 508), .55, 1.3); document.documentElement.style.setProperty('--k', k.toFixed(3)); }
// size the 3D view from the canvas's real on-screen size. Phones (iOS especially) report a stale window size while the page settles,
// which stretched the view and made the world look huge; re-check often and fix it as soon as the size changes.
let fitW = 0, fitH = 0;
function fitView(force) { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; if (!force && w === fitW && h === fitH) return; fitW = w; fitH = h; setK();
  if (!composer) return; camera.aspect = vmCam.aspect = w / h; camera.updateProjectionMatrix(); vmCam.updateProjectionMatrix(); renderer.setSize(w, h, false); composer.setSize(w, h); }
setK();
addEventListener('resize', () => fitView(true));
addEventListener('orientationchange', () => setTimeout(() => fitView(true), 300));
visualViewport && visualViewport.addEventListener('resize', () => fitView(true));
setInterval(() => fitView(false), 400);
document.addEventListener('visibilitychange', () => setTimeout(() => fitView(true), 200));

export { GEN_V, takeBase, snapshot, saveGame, WKEY, saveIndex, connectDb, loadIndex, loadWorldData, deleteWorld, nameTaken, applySave, frame, fitView };
