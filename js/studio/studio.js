// Developer Studio: build projects on their own flat plot, with creative tools, separate from survival worlds.
// A project is saved as one location template of its whole plot (the portable format in template.js),
// so anything built here can later be cut into templates and placed in generated worlds.
import * as THREE from 'three';
import * as Wd from '../world.js';
import * as T from '../world/template.js';
import * as TW from '../world/tplworld.js';
import * as R from '../data/registry.js';
import { state, hooks } from '../core/state.js';
import { $, isTouch } from '../core/util.js';
import { renderIcon } from '../items.js';
import { furnModel } from '../props.js';
import { slots, give } from '../game/inventory.js';
import { drawHotbar } from '../ui/icons.js';
import { iconURL, openInv } from '../ui/bag.js';
import { ITEMS, isBlock, itemLabel } from '../data/items.js';
import { P } from '../game/player.js';
import { furnVisual, furnMap } from '../world/furniture.js';
import { toast } from '../ui/hud.js';
import { openOv, closeOv } from '../ui/overlays.js';
import { applyTime } from '../game/survival.js';
import { sfx } from '../core/audio.js';
import { aim, eyeV, dirV } from '../game/interact.js';
import { markDirty, scene } from '../core/render.js';
import { decorVisual, removeDecorVisual, DECAL_KINDS, decalPreview, LIGHT_MODES, LIGHT_TINTS, LIGHT_SIZES, BLOOD_SET, BLOOD_AGES } from '../world/decor.js';
import { REMAINS_KINDS, REMAINS_OUTFITS, POSES, POSE_SURF, remainsModel, boneModel } from '../world/remains.js';
import { LIGHT_KINDS, doorModel, HOSP_DOORS, HOSP_PROPS, smallProp, lightModel, READABLE, LETTER_STYLES, lettersModel, SHAFT_TONES } from '../props.js';
import { furnAt, openActions, surfHit } from '../world/furniture.js';
import { doorFaceHit } from '../world/doors.js';
import { makeZombie, zombies } from '../game/zombies.js';
import { doorMap, dKey, doorVisual, doorAt } from '../world/doors.js';
import { setBlock } from '../game/interact.js';
import { cur } from '../game/inventory.js';
import * as BT from './build.js';
import * as MK from './markers.js';
import { GAME_PROPS, PROP_GROUPS, PROP_NAME, VEHICLES, VEH_PARTS, carCells } from './catalog.js';
import { makeCar } from '../world/scenery.js';
import { treeVisual, treeSolidCells } from '../world/treemodel.js';
const { B, DEF, isPlant } = Wd;
const setRain = v => { state.rain = state.rainTgt = v; };

export const STUDIO = Wd.BOOT;
if (STUDIO) window.__bt = { ...BT, settleDebris: (...a) => settleDebris(...a), clearSettled: (...a) => clearSettled(...a) }; // test hook // the open project's boot settings, or null in normal play
export const PRESETS = [
  { k: 'room', name: 'Room', W: 32, H: 48, D: 32, GY: 16, note: '32 × 32 m · 31 m tall · 16 m below ground' },
  { k: 'building', name: 'Building', W: 64, H: 96, D: 64, GY: 32, note: '64 × 64 m · 63 m tall · 32 m below ground' },
  { k: 'large', name: 'Large', W: 128, H: 128, D: 128, GY: 32, note: '128 × 128 m · 95 m tall · 32 m below ground' },
  { k: 'huge', name: 'Huge', W: 256, H: 128, D: 256, GY: 32, note: '256 × 256 m · slow on phones' },
  // starts with the generated Riverside General Hospital shell (js/world/hospital.js) on a huge plot, ready to finish by hand
  { k: 'rgh', name: 'Riverside General', W: 256, H: 128, D: 256, GY: 32, gen: 'rgh', note: 'The hospital campus, generated · finish it by hand' }];

// ---------- storage: project list in localStorage, project data in IndexedDB (room for big builds) ----------
const LKEY = 'df_studio_projects';
export const listProjects = () => { try { return JSON.parse(localStorage.getItem(LKEY) || '[]'); } catch (_) { return []; } };
const saveList = L => { try { localStorage.setItem(LKEY, JSON.stringify(L)); } catch (_) {} };
let dbP = null;
const idb = () => dbP || (dbP = new Promise((res, rej) => { const r = indexedDB.open('deadfrontier', 1); r.onupgradeneeded = () => r.result.createObjectStore('studio'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
const tx = async (mode, f) => { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('studio', mode), s = t.objectStore('studio'), q = f(s); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); };
export const putData = (id, d) => tx('readwrite', s => s.put(d, id));
export const getData = id => tx('readonly', s => s.get(id));
export const delData = id => tx('readwrite', s => s.delete(id));
const newId = () => 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'project';

export function createProject(name, preset, ground = 'grass') { const p = PRESETS.find(q => q.k === preset) || PRESETS[1], L = listProjects();
  const pr = { id: newId(), name: name.trim().slice(0, 40) || 'Untitled', preset: p.k, W: p.W, H: p.H, D: p.D, GY: p.GY, ground, created: Date.now(), t: Date.now(), bytes: 0 }; if (p.gen) pr.gen = p.gen; L.push(pr); saveList(L); return pr; }
export function openProject(pr) { sessionStorage.setItem('df_boot', JSON.stringify({ mode: 'studio', id: pr.id, name: pr.name, W: pr.W, H: pr.H, D: pr.D, GY: pr.GY, ground: pr.ground || 'grass', gen: pr.gen || null })); location.reload(); }
export function leaveStudio(toList = true) { sessionStorage.removeItem('df_boot'); if (toList) sessionStorage.setItem('df_after', 'studio'); location.reload(); }
export async function deleteProject(id) { saveList(listProjects().filter(p => p.id !== id)); try { await delData(id); } catch (_) {} }
export async function duplicateProject(id) { const L = listProjects(), p = L.find(q => q.id === id); if (!p) return null; const d = await getData(id);
  const c = { ...p, id: newId(), name: (p.name + ' copy').slice(0, 40), created: Date.now(), t: Date.now() }; if (d) await putData(c.id, { ...d, tpl: { ...d.tpl, id: 'proj_' + slug(c.name) } }); L.push(c); saveList(L); return c; }
export function renameProject(id, name) { const L = listProjects(), p = L.find(q => q.id === id); if (p) { p.name = name.trim().slice(0, 40) || p.name; saveList(L); } }

// a project file = the whole plot as one template plus the project settings; works on every device
export async function exportProject(id) { const p = listProjects().find(q => q.id === id), d = await getData(id); if (!p) return;
  const file = { kind: 'dead-frontier-studio-project', v: 1, project: { name: p.name, preset: p.preset, W: p.W, H: p.H, D: p.D, GY: p.GY, ground: p.ground }, data: d || null };
  download(slug(p.name) + '.dfproject.json', JSON.stringify(file)); }
export function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
export async function importProjectFile(file) { const j = JSON.parse(await file.text()); if (j.kind !== 'dead-frontier-studio-project') throw new Error('That is not a Developer Studio project file');
  const q = j.project, L = listProjects(); const pr = { id: newId(), name: q.name, preset: q.preset, W: q.W, H: q.H, D: q.D, GY: q.GY, ground: q.ground, created: Date.now(), t: Date.now(), bytes: 0 };
  if (j.data) { const v = T.validate(j.data.tpl, R.known()); if (!v.ok) throw new Error(v.errs[0]); await putData(pr.id, j.data); } L.push(pr); saveList(L); return pr; }

// ---------- project list on the title screen ----------
let sel = null, delArm = null;
const fmt = t => { if (!t) return ''; const d = new Date(t); return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ', ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function openStudioList() { drawList(); $('studioOv').classList.add('show'); }
function drawList() { const L = listProjects().sort((a, b) => (b.t || 0) - (a.t || 0)), box = $('spList'); box.innerHTML = '';
  const h = document.createElement('div'); h.className = 'dSec'; h.textContent = L.length ? `Projects (${L.length})` : 'Projects'; box.appendChild(h);
  if (!L.length) { const e = document.createElement('div'); e.className = 'dEmpty'; e.style.height = 'auto'; e.innerHTML = 'No projects yet.<br>Start one on the right: a hospital, a house, a room.'; box.appendChild(e); }
  for (const p of L) { const c = document.createElement('div'); c.className = 'wcard' + (sel === p.id ? ' on' : '');
    const pre = PRESETS.find(q => q.k === p.preset); c.innerHTML = `<div class="spIc">${pre ? pre.name[0] : '?'}</div><div><b>${esc(p.name)}</b><small>${p.W} × ${p.D} m plot · edited ${fmt(p.t)}${p.bytes ? ' · ' + Math.max(1, Math.round(p.bytes / 1024)) + ' KB' : ''}</small></div><span></span>`;
    c.onclick = () => { sel = p.id; delArm = null; drawList(); }; box.appendChild(c);
    if (sel === p.id) { const a = document.createElement('div'); a.className = 'spActs';
      const b = (t, f, cls = 'alt') => { const e = document.createElement('button'); e.className = 'btn ' + cls; e.textContent = t; e.onclick = ev => { ev.stopPropagation(); f(e); }; a.appendChild(e); return e; };
      b('Open', () => openProject(p), ''); b('Rename', () => { const n = prompt('New name', p.name); if (n) { renameProject(p.id, n); drawList(); } });
      b('Duplicate', async () => { await duplicateProject(p.id); drawList(); }); b('Export file', () => exportProject(p.id));
      b(delArm === p.id ? 'Tap again to delete' : 'Delete', async e => { if (delArm !== p.id) { delArm = p.id; e.textContent = 'Tap again to delete'; return; } await deleteProject(p.id); sel = null; drawList(); });
      box.appendChild(a); } }
  const n = $('spNew'); if (!n.dataset.ok) { n.dataset.ok = 1; n.innerHTML = `<div class="dSec">New project</div><input id="spName" maxlength="40" placeholder="Riverside General Hospital" autocomplete="off">
    <div class="dSec" style="margin-top:10px">Build plot</div><div id="spPre">${PRESETS.map((q, i) => `<button data-k="${q.k}" class="${i === 1 ? 'on' : ''}"><b>${q.name}</b><small>${q.note}</small></button>`).join('')}</div>
    <div class="dSec" style="margin-top:10px">Ground</div><div id="spGround">${['grass', 'dirt', 'concrete', 'asphalt'].map((g, i) => `<button data-g="${g}" class="${i ? '' : 'on'}">${g[0].toUpperCase() + g.slice(1)}</button>`).join('')}</div>
    <button class="btn" id="spCreate" style="margin-top:12px;width:100%">Create and open</button>
    <div class="dSec" style="margin-top:14px">Import</div><label class="btn alt" style="display:flex;align-items:center;justify-content:center;width:100%">Import a project file<input type="file" id="spImport" accept=".json,application/json" hidden></label><p class="spHint">Projects are saved on this device. Export a file now and then to keep a backup or move a project to another device.</p>`;
    n.querySelectorAll('#spPre button').forEach(e => e.onclick = () => { n.querySelectorAll('#spPre button').forEach(x => x.classList.toggle('on', x === e)); });
    n.querySelectorAll('#spGround button').forEach(e => e.onclick = () => { n.querySelectorAll('#spGround button').forEach(x => x.classList.toggle('on', x === e)); });
    $('spCreate').onclick = () => { const name = $('spName').value || $('spName').placeholder, k = n.querySelector('#spPre .on').dataset.k, g = n.querySelector('#spGround .on').dataset.g; openProject(createProject(name, k, g)); };
    $('spImport').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const pr = await importProjectFile(f); sel = pr.id; drawList(); } catch (er) { alert(er.message); } e.target.value = ''; }; } }
$('studioClose').onclick = () => $('studioOv').classList.remove('show');

// ---------- inside a project ----------
let lastSave = 0, saving = false;
export async function saveProject(quiet) { if (!STUDIO || saving || state.playtest) return false; saving = true; let ok = false;
  try { const tpl = TW.capture([0, 0, 0, Wd.W - 1, Wd.H - 1, Wd.D - 1], { id: 'proj_' + slug(STUDIO.name), name: STUDIO.name, category: 'studio_project', spawns: false }); tpl.ground = Wd.GY;
    const data = { tpl, player: { x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw, pitch: P.pitch }, set: { clock: state.clock, freeze: !!state.timeFrozen, fly: !!state.fly, noclip: !!state.noclip, speed: state.flySpeed, enemies: !!state.enemies }, slots: slots.map(s => s ? [R.itemToName(s.k), s.n, slotExtra(s)] : null), t: Date.now() };
    await putData(STUDIO.id, data); const L = listProjects(), p = L.find(q => q.id === STUDIO.id); if (p) { p.t = data.t; p.bytes = JSON.stringify(tpl).length; saveList(L); }
    lastSave = performance.now(); ok = true; } catch (e) { console.warn('studio save', e); }
  saving = false; if (!quiet) toast(ok ? 'Project saved' : 'Could not save the project'); return ok; }

// a new "Riverside General" project: generate the hospital campus and stamp it into the middle of the plot, ground layer on the plot's ground.
// The first save keeps it, so from then on the project is an ordinary build that only changes by hand.
export async function stampHospital() { const H = await import('../world/hospital.js'), t = H.buildHospital(), ox = (Wd.W - t.size[0]) >> 1, oz = (Wd.D - t.size[2]) >> 1;
  const r = TW.stamp(t, ox, Wd.GY - t.ground, oz, { air: 'clear' }); if (r.warnings.length) console.warn('hospital stamp', r.warnings.slice(0, 20));
  const sp = Wd.markers.find(m => m.kind === 'player_spawn'); if (sp) { P.pos.set(sp.x, sp.y + .2, sp.z); P.yaw = sp.ry || 0; P.pitch = 0; }
  state.clock = 6 * 60; window.__rgh = { ox, oy: Wd.GY - t.ground, oz, warnings: r.warnings }; return r; }
export async function studioBoot() { state.studio = true; state.enemies = false; state.fly = false; state.noclip = false; state.flySpeed = 1; state.timeFrozen = true; state.clock = 13 * 60;
  document.body.classList.add('studio'); $('stName').textContent = STUDIO.name;
  let d = null; try { d = await getData(STUDIO.id); } catch (_) {}
  if (d && d.tpl) { const r = TW.stamp(d.tpl, 0, 0, 0, { air: 'clear' }); if (r.warnings.length) toast(r.warnings.length + ' unknown pieces were skipped'); }
  else if (STUDIO.gen === 'rgh') await stampHospital();
  for (let i = 0; i < slots.length; i++) slots[i] = null;
  if (d && d.slots) d.slots.forEach((s, i) => { if (s) { const k = R.itemFromName(s[0]); if (k !== null) slots[i] = { k, n: s[1], ...(s[2] || {}) }; } });
  else { const starter = ['brick', 'concrete', 'plaster', 'wallpaper', 'tile', 'glass', 'planks', 'window', 'doorC']; starter.forEach((n, i) => { if (B[n] !== undefined && n !== 'doorC') slots[i] = { k: B[n], n: 64 }; }); }
  if (d && d.player) { P.pos.set(d.player.x, d.player.y, d.player.z); P.yaw = d.player.yaw; P.pitch = d.player.pitch; }
  if (d && d.set) { state.clock = d.set.clock ?? state.clock; state.timeFrozen = d.set.freeze ?? true; state.fly = !!d.set.fly; state.noclip = !!d.set.noclip; state.flySpeed = d.set.speed || 1; state.enemies = !!d.set.enemies; }
  drawHotbar(); applyTime(); drawStudioBar(); setInterval(() => { if (state.playing && performance.now() - lastSave > (Wd.W > 128 ? 120000 : 60000)) saveProject(true); }, 10000);
  addEventListener('beforeunload', () => { /* best effort: the page may close before IndexedDB finishes */ });
  hooks.startGame(); toast(isTouch ? 'Developer Studio · ☰ opens the library and tools' : 'Developer Studio · B library · G fly · N noclip · ☰ tools'); }

// studio bar: name, position, quick toggles
function drawStudioBar() { $('stPlay').textContent = playtesting() ? 'Stop test' : 'Play'; $('stPlay').classList.toggle('on', playtesting()); $('stFloors').classList.toggle('on', BT.floorViewOn()); $('stFloors').textContent = BT.floorViewOn() ? 'Floors ≤' + (state.cutY - 1) : 'Floors'; $('stFly').classList.toggle('on', !!state.fly); $('stClip').classList.toggle('on', !!state.noclip); $('stBright').classList.toggle('on', !!state.bright); $('stSpd').textContent = '×' + (state.flySpeed || 1); }
state.onDoubleJump = () => toggleFly();
export function toggleFly(v = !state.fly) { state.fly = v; if (!v) state.noclip = false; P.vel.set(0, 0, 0); drawStudioBar(); toast(v ? 'Flying · Space up, C down · double jump to land' : 'Walking'); }
export function toggleBright() { state.bright = !state.bright; try { localStorage.setItem('df_st_bright', state.bright ? '1' : ''); } catch (_) {} drawStudioBar(); toast(state.bright ? 'Work light on: everything lit, any hour' : 'Work light off: real lighting'); }
export function toggleClip() { state.noclip = !state.noclip; if (state.noclip) state.fly = true; drawStudioBar(); toast(state.noclip ? 'Noclip on: fly through walls' : 'Noclip off'); }
function cycleSpeed() { const S = [1, 2, 4, 8, .5]; state.flySpeed = S[(S.indexOf(state.flySpeed || 1) + 1) % S.length]; drawStudioBar(); }
let coordT = 0;
export function studioTick(dt) { if (!state.studio) return; syncSlot(); updatePreview(); updatePropPreview(); updateCarPreview(); BT.buildTick(); BT.trackMaterial(); MK.syncMarkers();
  if (state.playtest) { if (P.hp <= 1) { stopPlaytest('You died in the playtest. Back in the studio'); } else { const res = 1; P.food = Math.max(0, P.food - dt * .085); P.water = Math.max(0, P.water - dt * .12); } } else { P.hp = 100; P.food = P.water = P.sleep = 100; P.hurtT = 0; }
  if ((coordT -= dt) <= 0) { coordT = .2; $('stPos').textContent = `${Math.floor(P.pos.x)}, ${Math.floor(P.pos.y)}, ${Math.floor(P.pos.z)}`; } }
if (STUDIO) {
  $('stFly').onclick = () => toggleFly(); $('stClip').onclick = toggleClip; $('stBright').onclick = toggleBright; $('stSpd').onclick = cycleSpeed; $('stMenu').onclick = () => openTools('library'); $('stSave').onclick = () => { if (playtesting()) { toast('Stop the playtest to save'); return; } saveProject(); };
  $('stSelB').onclick = () => { giveTool('st_select'); openTools('build'); }; $('stPlay').onclick = () => { if (playtesting()) stopPlaytest(); else startPlaytest(); }; $('stInspB').onclick = () => giveTool('st_inspect'); $('stUndo').onclick = () => BT.undo(); $('stFloors').onclick = () => { BT.toggleFloorView(P.pos.y); drawStudioBar(); };
  addEventListener('keydown', e => { if (!state.studio || !state.playing || (e.target && e.target.tagName === 'INPUT')) return;
    const ctl = e.ctrlKey || e.metaKey;
    if (ctl && e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) BT.redo(); else BT.undo(); return; } if (ctl && e.code === 'KeyY') { e.preventDefault(); BT.redo(); return; }
    if (ctl && e.code === 'KeyC') { BT.copy(); return; } if (ctl && e.code === 'KeyX') { BT.copy(true); return; } if (ctl && e.code === 'KeyV') { if (BT.startPaste()) giveTool('st_select'); return; }
    if (e.code === 'Delete' && BT.selBox()) { BT.clearSel(); return; } if (e.code === 'PageUp') { e.preventDefault(); BT.moveCut(1); drawStudioBar(); } if (e.code === 'PageDown') { e.preventDefault(); BT.moveCut(-1); drawStudioBar(); }
    if (ctl) return;
    if (e.code === 'KeyG') toggleFly(); if (e.code === 'KeyN') toggleClip(); if (e.code === 'KeyL') toggleBright(); if (e.code === 'KeyB') { if ($('stOv').classList.contains('show')) closeOv('stOv'); else openTools('library'); } });
  $('pQuit').textContent = 'Save and leave the studio'; $('pQuit').onclick = async () => { if (playtesting()) stopPlaytest(); $('pQuit').disabled = true; $('pQuit').textContent = 'Saving…'; await saveProject(true); leaveStudio(true); };
  $('saveB').onclick = () => saveProject(); $('night').style.display = 'none'; $('pMp').style.display = 'none';
  $('stClose').onclick = () => closeOv('stOv');
}

// ---------- tools panel: library (creative inventory), world settings, project ----------
let tab = 'library', cat = 'blocks', query = '';
const furnIcons = new Map();
function furnIcon(t) { if (!furnIcons.has(t)) { let u = ''; try { const m = furnModel(t, 5, 1, true); m.userData.size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); u = renderIcon(m, 64).toDataURL(); } catch (_) {} furnIcons.set(t, u); } return furnIcons.get(t); }
const HIDE_BLOCKS = new Set(['air', 'doorC', 'doorO', 'bed', 'furn', 'collide']);
function libEntries() { const q = query.trim().toLowerCase(), m = s => !q || s.toLowerCase().includes(q);
  if (cat === 'hospital') return hospEntries(m);
  if (cat === 'props') return propEntries(m);
  if (cat === 'vehicles') return vehEntries(m);
  if (cat === 'blocks') return DEF.map((d, id) => ({ id, d })).filter(({ id, d }) => !HIDE_BLOCKS.has(d.name) && m(d.label + ' ' + d.name)).map(({ id, d }) => ({ k: id, label: d.label, icon: () => iconURL(id), pick: () => pickItem(id, 64) }));
  if (cat === 'furniture') return R.furnitureTypes().filter(t => m(Wd.FNAME[t][0] + ' ' + t)).map(t => ({ k: t, label: Wd.FNAME[t][0], icon: () => furnIcon(t), pick: () => spawnFurniture(t) }));
  return Object.keys(ITEMS).filter(k => m(ITEMS[k].label + ' ' + k)).map(k => ({ k, label: ITEMS[k].label, icon: () => iconURL(k), pick: () => pickItem(k, ITEMS[k].tool ? 1 : 10) })); }
function pickItem(k, n) { if (capture) { const st = {}; for (const key of TOOL_ST[k] || []) if (state[key]) st[key] = structuredClone(state[key]); capture.push({ k, n, ...(Object.keys(st).length ? { st } : {}) }); return; } let i = state.sel; if (slots[i] && slots[i].k !== k) { const e = slots.findIndex((s, j) => j < 9 && !s); if (e >= 0) i = e; } slots[i] = { k, n }; state.sel = i; drawHotbar(); sfx.pickup(); toast(itemLabel(k) + ' in hand'); closeOv('stOv'); }
const LOCKED_NEW = new Set(['drugcab']); // pieces that arrive locked (crowbar to open in play; the inspector can unlock them)
function spawnFurniture(t) { if (capture) { capture.push({ k: 'st_furn', n: 1, furn: t }); return; } if (P.carry) { toast('Set down what you are carrying first'); return; }
  const f = { type: t, cells: [], ry: 0, x: P.pos.x, y: P.pos.y, z: P.pos.z, name: Wd.FNAME[t][0], box: !!Wd.FNAME[t][1], cond: 1, tilt: false, locked: LOCKED_NEW.has(t), idx: Wd.furniture.length };
  Wd.furniture.push(f); Wd.idOf(f, 'furn'); furnVisual(f); P.carry = f; closeOv('stOv'); toast(isTouch ? 'USE to set it down · ↻ to turn it' : 'E to set it down · R to turn it'); }
export function openTools(t) { tab = t || tab; drawTools(); openOv('stOv'); }
function drawTools() { document.querySelectorAll('#stTabs button').forEach(b => { b.classList.toggle('on', b.dataset.t === tab); b.onclick = () => { tab = b.dataset.t; drawTools(); }; });
  const body = $('stBody'); body.innerHTML = '';
  if (tab === 'library') { body.innerHTML = `<div class="stLibTop"><input id="stQ" placeholder="Search blocks, furniture, items" value="${esc(query)}" autocomplete="off"><div class="stCats">${[['hospital', 'Hospital'], ['blocks', 'Blocks'], ['furniture', 'Furniture'], ['props', 'All props'], ['vehicles', 'Vehicles'], ['items', 'Items'], ['tools', 'Wear, decals, lights']].map(([k, n]) => `<button data-c="${k}" class="${cat === k ? 'on' : ''}">${n}</button>`).join('')}</div></div><div class="stGrid" id="stGrid"></div><p class="spHint">Tap a block or item to put it in your hand (unlimited). To fill your hotbar and bag in one go, use Select several (tap pieces, then Add) or the Add all button on a section. Furniture goes straight into your hands to set down. The Hospital tab has every hospital piece: blocks, doors, furniture, props, notes, lights and decals.</p>`;
    body.querySelectorAll('.stCats button').forEach(b => b.onclick = () => { cat = b.dataset.c; drawTools(); });
    const q = $('stQ'); q.oninput = () => { query = q.value; fillGrid(); }; if (!isTouch && cat !== 'tools') setTimeout(() => q.focus(), 30); if (cat === 'tools') { drawToolsCat(); body.querySelector('.spHint').remove(); } else fillGrid(); }
  else if (tab === 'build') drawBuild(body);
  else if (tab === 'world') { const h = Math.floor(state.clock / 60), mm = Math.floor(state.clock % 60);
    body.innerHTML = `<div class="stRow"><b>Time of day</b><input type="range" id="stTime" min="0" max="1439" value="${Math.floor(state.clock)}"><span id="stTimeL">${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}</span></div>
      <div class="stRow"><b>Freeze time</b><button class="btn alt ${state.timeFrozen ? 'on' : ''}" id="stFreeze">${state.timeFrozen ? 'Frozen' : 'Running'}</button></div>
      <div class="stRow"><b>Weather</b><button class="btn alt" id="stClear">Clear</button><button class="btn alt" id="stRain">Rain</button></div>
      <div class="stRow"><b>Infected</b><button class="btn alt ${state.enemies ? 'on' : ''}" id="stEn">${state.enemies ? 'On (they will come)' : 'Off'}</button></div>
      <div class="stRow"><b>Fly</b><button class="btn alt ${state.fly ? 'on' : ''}" id="stFly2">${state.fly ? 'On' : 'Off'}</button><b>Noclip</b><button class="btn alt ${state.noclip ? 'on' : ''}" id="stClip2">${state.noclip ? 'On' : 'Off'}</button></div>
      <div class="stRow"><b>Move speed</b>${[.5, 1, 2, 4, 8].map(s => `<button class="btn alt ${state.flySpeed === s ? 'on' : ''}" data-s="${s}">×${s}</button>`).join('')}</div>
      <div class="stRow"><b>Teleport</b><input id="stTx" inputmode="numeric" placeholder="x" value="${Math.floor(P.pos.x)}"><input id="stTy" inputmode="numeric" placeholder="y" value="${Math.floor(P.pos.y)}"><input id="stTz" inputmode="numeric" placeholder="z" value="${Math.floor(P.pos.z)}"><button class="btn" id="stGo">Go</button><button class="btn alt" id="stCentre">Plot centre</button></div>
      <p class="spHint">Plot: ${Wd.W} × ${Wd.D} m, ground at y ${Wd.GY}, ${Wd.H - Wd.GY - 1} m above and ${Wd.GY} m below. You can't be hurt here, and hunger, thirst and sleep are off.</p>`;
    $('stTime').oninput = e => { state.clock = +e.target.value; applyTime(); const v = +e.target.value; $('stTimeL').textContent = String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0'); };
    $('stFreeze').onclick = () => { state.timeFrozen = !state.timeFrozen; drawTools(); }; $('stClear').onclick = () => { setRain(0); toast('Clear skies'); }; $('stRain').onclick = () => { setRain(1); toast('Rain'); };
    $('stEn').onclick = () => { state.enemies = !state.enemies; drawTools(); }; $('stFly2').onclick = () => { toggleFly(); drawTools(); }; $('stClip2').onclick = () => { toggleClip(); drawTools(); };
    body.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { state.flySpeed = +b.dataset.s; drawStudioBar(); drawTools(); });
    $('stGo').onclick = () => { const x = +$('stTx').value, y = +$('stTy').value, z = +$('stTz').value; if ([x, y, z].some(isNaN)) return; P.pos.set(Math.min(Wd.W - .5, Math.max(.5, x + .5)), Math.max(1, y), Math.min(Wd.D - .5, Math.max(.5, z + .5))); P.vel.set(0, 0, 0); closeOv('stOv'); };
    $('stCentre').onclick = () => { P.pos.set(Wd.W / 2 + .5, Wd.GY + 1, Wd.D / 2 + .5); P.vel.set(0, 0, 0); closeOv('stOv'); }; }
  else { const p = listProjects().find(q => q.id === STUDIO.id) || {};
    body.innerHTML = `<div class="stRow"><b>Project</b><span>${esc(STUDIO.name)}</span></div><div class="stRow"><b>Plot</b><span>${Wd.W} × ${Wd.D} m, ${Wd.H} m tall</span></div><div class="stRow"><b>Last saved</b><span>${p.t ? fmt(p.t) : 'not yet'}</span></div>
      <div class="stRow"><button class="btn" id="stSaveNow">Save now</button><button class="btn alt" id="stExport">Export project file</button><button class="btn alt" id="stLeave">Save and leave the studio</button></div>
      <p class="spHint">The project saves on this device every minute and when you leave. Export a file to back it up or open it on another device. Cutting out templates (a room, a floor, a building) comes with the selection tools.</p>`;
    $('stSaveNow').onclick = async () => { await saveProject(); drawTools(); }; $('stExport').onclick = async () => { await saveProject(true); exportProject(STUDIO.id); };
    $('stLeave').onclick = async () => { if (playtesting()) stopPlaytest(); await saveProject(true); leaveStudio(true); }; } }
function fillGrid() { const g = $('stGrid'); g.innerHTML = ''; const E = libEntries(); drawMultiBar(); if (!E.length) { g.innerHTML = '<div class="dEmpty">Nothing matches that search.</div>'; return; }
  for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.head) { const h = document.createElement('div'); h.className = 'stHead'; h.innerHTML = `<b>${esc(e.head)}</b>${e.note ? `<small>${esc(e.note)}</small>` : ''}`; if (e.opts) { const r = document.createElement('div'); r.className = 'stRow2'; r.innerHTML = e.opts(); h.appendChild(r); e.wire && e.wire(r); }
      const sect = []; for (let j = i + 1; j < E.length && !E[j].head; j++) sect.push(E[j]);
      if (sect.length > 1) { const b = document.createElement('button'); b.className = 'stAddAll'; b.textContent = 'Add all ' + sect.length; b.title = 'Put every piece in this section into your hotbar and bag'; b.onclick = ev => { ev.stopPropagation(); addToInv(sect); }; h.appendChild(b); }
      g.appendChild(h); continue; }
    const el = document.createElement('button'); el.className = 'stCell' + (picked.has(e) ? ' pk' : ''); el.title = e.label; el.innerHTML = `<img alt=""><span>${esc(e.label)}</span>`;
    el.onclick = () => { if (!multi) return e.pick(); if (picked.has(e)) picked.delete(e); else picked.set(e, true); el.classList.toggle('pk', picked.has(e)); drawMultiBar(); }; g.appendChild(el);
    const img = el.querySelector('img'); requestAnimationFrame(() => { const u = e.icon(); if (u) img.src = u; }); } }

// ---------- catalog: pick several pieces at once (or a whole section) and drop them into the hotbar and bag ----------
// Each library entry's pick() is run in "capture" mode: pickItem/spawnFurniture record what would go in the hand (with a copy of
// that tool's settings: which prop, which decal, which light...) instead of doing it. The slot keeps those settings and its own
// icon and name; selecting the slot puts the settings back, so every slot is its own piece.
const TOOL_ST = { st_prop: ['stProp', 'stLetters', 'stRemains'], st_decal: ['stDecal'], st_light: ['stLight'], st_door: ['stDoor'], st_marker: ['stMarker'], st_car: ['stCar', 'stVehPart'], st_wear: ['stWear'], st_finish: ['stFinish'] };
const ALL_ST = [...new Set(Object.values(TOOL_ST).flat())];
let multi = false, capture = null; const picked = new Map();
function slotExtra(s) { const o = {}; for (const k of ['st', 'furn', 'ic', 'lb']) if (s[k] !== undefined) o[k] = s[k]; return Object.keys(o).length ? o : undefined; }
function slotOf(e) { const keep = {}; for (const key of ALL_ST) if (state[key]) keep[key] = structuredClone(state[key]);
  capture = []; state.muteToast = true; try { e.pick(); } catch (_) { } state.muteToast = false; const c = capture; capture = null;
  for (const key in keep) Object.assign(state[key], keep[key]); const s = c.length ? c[c.length - 1] : null; if (!s) return null;
  s.lb = e.label; let ic = ''; try { ic = e.icon() || ''; } catch (_) { } if (ic) s.ic = ic; if (s.n > 1 && isBlock(s.k)) s.n = 64; return s; }
function addToInv(list) { let added = 0, skipped = 0, full = false; for (const e of list) { const s = slotOf(e); if (!s) { skipped++; continue; }
    if (slots.some(q => q && q.k === s.k && q.lb === s.lb)) continue; const i = slots.findIndex((q, j) => j < 27 && !q); if (i < 0) { full = true; break; } slots[i] = s; added++; }
  drawHotbar(); sfx.pickup(); picked.clear(); if ($('stGrid')) fillGrid();
  toast(full ? `Added ${added}. Hotbar and bag are full: Clear inventory makes room` : `Added ${added} to your hotbar and bag` + (skipped ? ` (${skipped} can't go in a slot)` : '')); }
function drawMultiBar() { let bar = $('stMulti'); const body = $('stBody'); if (!body) return; if (!bar) { bar = document.createElement('div'); bar.id = 'stMulti'; body.prepend(bar); }
  bar.innerHTML = `<button id="stMSel" class="${multi ? 'on' : ''}">${multi ? 'Selecting: tap pieces' : 'Select several'}</button>${multi ? `<button id="stMAdd" ${picked.size ? '' : 'disabled'}>Add ${picked.size} to inventory</button><button id="stMNone">Clear selection</button>` : ''}<button id="stMClr" title="Empty the hotbar and bag">Clear inventory</button><button id="stMBag" title="Open the bag (27 slots)">Bag</button>`;
  $('stMSel').onclick = () => { multi = !multi; if (!multi) picked.clear(); fillGrid(); };
  if (multi) { $('stMAdd').onclick = () => addToInv([...picked.keys()]); $('stMNone').onclick = () => { picked.clear(); fillGrid(); }; }
  $('stMClr').onclick = () => { for (let i = 0; i < 27; i++) slots[i] = null; drawHotbar(); toast('Hotbar and bag emptied'); };
  $('stMBag').onclick = () => { closeOv('stOv'); openInv('bag'); }; }
// selecting a slot puts its own piece back on the tool; a furniture slot spawns the piece into your hands
let lastSlot = null; function syncSlot() { const s = cur(); if (s === lastSlot) return; lastSlot = s; if (s && s.st) for (const key in s.st) if (state[key]) Object.assign(state[key], structuredClone(s.st[key])); }

// ---------- wear brush and decal sprayer (studio tools held in the hand) ----------
// Wear brush: attack paints the chosen decay level (and kinds) onto the blocks you aim at, hold to keep painting; place resets
// them to the block's own default. Decal sprayer: attack sticks the chosen decal on the floor, wall or ceiling you aim at;
// place removes the nearest decal; reload / R turns it 45 degrees; [ and ] change the size.
state.stWear = { lvl: 2, mask: 0, size: 1 }; state.stFinish = 1; state.stLight = { kind: 'panel', mode: 'flicker', rot: 0, tint: 'auto', size: 1, beam: true }; state.stCond = -1; const newCond = () => state.stCond >= 0 ? state.stCond : (q => q < .35 ? 2 : q < .75 ? 3 : 4)(Math.random()); const LCOND = [[-1, 'Mixed'], [1, 'Clean'], [2, 'Worn'], [3, 'Damaged'], [4, 'Wrecked']], COND_NAME = ['Pristine', 'Clean (repaired)', 'Worn', 'Damaged', 'Wrecked']; state.stDecal = { kind: 'blood', w: 1.2, h: 1.2, rot: 0, age: 1 };
const wearVal = () => state.stWear.lvl + state.stWear.mask * 8;
function brushCells(t) { const n = state.stWear.size, r = (n - 1) / 2, out = []; const ax = t.nx ? ['y', 'z'] : t.ny ? ['x', 'z'] : ['x', 'y'];
  for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const c = { x: t.x, y: t.y, z: t.z }; c[ax[0]] += a; c[ax[1]] += b; const id = Wd.get(c.x, c.y, c.z); if (id && !DEF[id].hidden && !DEF[id].plant) out.push(c); } return out; }
function paintWear(v) { const t = state.target; if (!t) return false; for (const c of brushCells(t)) { if (v === undefined) Wd.setWear(c.x, c.y, c.z, -1); else Wd.setWear(c.x, c.y, c.z, v); markDirty(c.x, c.z); } return true; }
let wearCD = 0, lastWearKey = '';
// where a decal would go for the current aim: on the face of the block hit, oriented to it
// a door leaf in front of the aim (open or shut): the prop goes onto the leaf itself and moves with it (doors.js)
function doorSpot() { const dh = doorFaceHit(eyeV, dirV, 9); if (!dh) return null; const h = Wd.raycast(eyeV, dirV, 9, id => id !== 0 && id !== B.collide && !DEF[id].plant && id !== B.doorC && id !== B.doorO); if (h && h.dist < dh.dist - .01) return null; return dh; }
function decalSpot() { aim(); { const D = state.stDecal, dh = doorSpot(); if (dh) return { x: dh.x, y: dh.y, z: dh.z, ry: dh.ry, rz: D.rot * Math.PI / 180, onDoor: 1, pv: dh.pv }; }
  const h = Wd.raycast(eyeV, dirV, 9, id => id !== 0 && id !== B.collide && !DEF[id].plant && id !== B.doorC && id !== B.doorO); if (!h) return null;
  const p = eyeV.clone().addScaledVector(dirV, h.dist), D = state.stDecal, rot = D.rot * Math.PI / 180;
  if (h.ny === 1) return { x: p.x, y: h.y + 1 + .012, z: p.z, ry: P.yaw + Math.PI + rot, floor: true };
  if (h.ny === -1) return { x: p.x, y: h.y - .012, z: p.z, ry: P.yaw + Math.PI + rot, ceil: true };
  const off = .015; return { x: p.x + h.nx * off, y: p.y, z: p.z + h.nz * off, ry: Math.atan2(h.nx, h.nz), rz: rot }; }
function placeDecal() { const sp = decalSpot(); if (!sp) { toast('Aim at a floor, wall or ceiling'); return; } const D = state.stDecal;
  const o = { type: 'decal', kind: D.kind, w: D.w, h: D.h, ...sp, sd: (Math.random() * 1e6) | 0 }; delete o.pv; if (o.onDoor) { const k = Math.min(1, .9 / o.w, 1.9 / o.h); o.w *= k; o.h *= k; } // shrunk to fit the leaf if (BLOOD_SET[D.kind]) o.age = D.age ?? 1; if (!o.floor) delete o.floor; if (!o.ceil) delete o.ceil; if (!o.rz) delete o.rz;
  Wd.decor.push(o); decorVisual(o); sfx.place(); }
function removeDecal() { const sp = decalSpot(); if (!sp) return; let best = null, bd = .9;
  for (const o of Wd.decor) if (o.type === 'decal') { const d = Math.hypot(o.x - sp.x, o.y - sp.y, o.z - sp.z); if (d < bd) { bd = d; best = o; } }
  if (!best) { toast('No decal here'); return; } removeDecorVisual(best); Wd.decor.splice(Wd.decor.indexOf(best), 1); sfx.click(); }
// see-through preview of the decal where it will land
let pv = null, pvSig = '';
function updatePreview() { const k = cur()?.k, on = state.studio && state.playing && k === 'st_decal' && !P.carry; const sp = on ? decalSpot() : null;
  if (!sp) { if (pv) pv.g.visible = false; return; } const D = state.stDecal, sig = [D.kind, D.w, D.h, D.age, sp.floor ? 'f' : sp.ceil ? 'c' : 'w'].join();
  const q = sp.pv || sp; if (sig !== pvSig || !pv) { if (pv) removeDecorVisual(pv); pv = { type: 'decal', kind: D.kind, w: D.w, h: D.h, age: D.age, ...sp }; delete pv.onDoor; delete pv.pv; decorVisual(pv); pvSig = sig;
    pv.g.traverse(m => { if (m.material) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = .55; } }); }
  pv.g.visible = true; pv.g.position.set(q.x, q.y, q.z); pv.g.rotation.y = q.ry; if (!sp.floor && !sp.ceil) pv.g.rotation.z = sp.rz || 0; }
// lights: ceiling fixtures snap to a half-metre grid and turn in 90 degree steps; wall units face out of the wall; work lights stand on the floor
function lightSpot() { aim(); const h = Wd.raycast(eyeV, dirV, 9, id => id !== 0 && id !== B.collide && !DEF[id].plant); if (!h) return null;
  const p = eyeV.clone().addScaledVector(dirV, h.dist), L = state.stLight, K = LIGHT_KINDS[L.kind], sn = v => Math.round(v * 2) / 2, turn = Math.round(P.yaw / (Math.PI / 2)) * Math.PI / 2 + L.rot * Math.PI / 180;
  if (K.mount === 'ceil') return h.ny === -1 ? { x: sn(p.x), y: h.y, z: sn(p.z), ry: turn } : null;
  if (K.mount === 'floor') return h.ny === 1 ? { x: p.x, y: h.y + 1, z: p.z, ry: P.yaw + Math.PI } : null;
  return !h.ny ? { x: p.x + h.nx * .01, y: Math.round(p.y * 8) / 8, z: p.z + h.nz * .01, ry: Math.atan2(h.nx, h.nz) } : null; }
function placeLight() { const L = state.stLight, K = LIGHT_KINDS[L.kind], sp = lightSpot(); if (!sp) { toast(`Aim at a ${K.mount === 'ceil' ? 'ceiling' : K.mount === 'floor' ? 'floor' : 'wall'} for the ${K.name.toLowerCase()}`); return; }
  const o = { type: 'light', kind: L.kind, mode: L.mode, ...sp, sd: (Math.random() * 1e6) | 0, cond: newCond() }; if (L.tint && L.tint !== 'auto') o.tint = L.tint; if (L.size && L.size !== 1) o.size = L.size; if (L.beam === false) o.beam = false; Wd.decor.push(o); decorVisual(o); sfx.place(); }
function removeLight() { aim(); const h = Wd.raycast(eyeV, dirV, 9); if (!h) return; const p = eyeV.clone().addScaledVector(dirV, h.dist); let best = null, bd = 1.3;
  for (const o of Wd.decor) if (o.type === 'light') { const d = Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z); if (d < bd) { bd = d; best = o; } }
  if (!best) { toast('No light here'); return; } removeDecorVisual(best); Wd.decor.splice(Wd.decor.indexOf(best), 1); sfx.click(); }
hooks.toolAttack = (k, pressed, dt) => { if (!state.studio) return false; if (k === 'st_select') { BT.selAttack(pressed); return true; } if (k === 'st_light') { if (pressed) placeLight(); return true; }
  if (k === 'st_wear') { const held = pressed || state.mouseL || state.holdAtk; if (!held) { lastWearKey = ''; return true; } const t = state.target; if (!t) return true;
    const key = t.x + ',' + t.y + ',' + t.z + ',' + wearVal() + ',' + state.stWear.size; if (key !== lastWearKey || (wearCD -= dt) <= 0) { paintWear(wearVal()); lastWearKey = key; wearCD = .25; if (pressed) sfx.click(); } return true; }
  if (k === 'st_decal') { if (pressed) placeDecal(); return true; } if (k === 'st_finish') { if (pressed) paintFinish(state.stFinish); return true; } return false; };
// wall finish roller: paints the face you aim at, the whole wall height of that spot (every finishable block above and below it, up to 4 m)
function paintFinish(f) { const t = state.target; if (!t || !(t.nx || t.nz)) { toast('Aim at the side of a wall'); return false; } const id = Wd.get(t.x, t.y, t.z); if (!id || !Wd.DEF[id].fin) { toast('This block takes no wall finish'); return false; }
  const neg = t.nx < 0 || t.nz < 0, ok = y => { const b = Wd.get(t.x, y, t.z); return b && Wd.DEF[b].fin; }; let y0 = t.y, y1 = t.y; while (y0 > t.y - 3 && ok(y0 - 1)) y0--; while (y1 < t.y + 3 && ok(y1 + 1)) y1++;
  for (let y = y0; y <= y1; y++) Wd.setState(t.x, y, t.z, Wd.withFin(Wd.getState(t.x, y, t.z), neg, f)); markDirty(t.x, t.z); sfx.click(); return true; }
hooks.toolPlace = k => { if (!state.studio) return false; if (k === 'st_select') { aim(); BT.selPlace(); return true; } if (k === 'st_light') { removeLight(); return true; } if (k === 'st_wear') { aim(); if (paintWear(undefined)) toast('Wear reset to the block default'); return true; } if (k === 'st_decal') { removeDecal(); return true; } if (k === 'st_finish') { aim(); if (paintFinish(0)) toast('Wall finish removed'); return true; } return false; };
hooks.toolRotate = () => { if (state.studio && cur()?.k === 'st_select') return BT.selRotate(); if (state.studio && cur()?.k === 'st_light') { state.stLight.rot = (state.stLight.rot + 90) % 180; toast('Light turned ' + state.stLight.rot + '°'); return true; } if (!state.studio || cur()?.k !== 'st_decal') return false; state.stDecal.rot = (state.stDecal.rot + 45) % 360; toast('Decal turned ' + state.stDecal.rot + '°'); return true; };
const sizeStep = d => { const k = cur()?.k; if (k === 'st_decal') { const D = state.stDecal, f = d > 0 ? 1.25 : .8; D.w = Math.min(8, Math.max(.2, +(D.w * f).toFixed(2))); D.h = Math.min(8, Math.max(.2, +(D.h * f).toFixed(2))); toast(`Decal ${D.w} × ${D.h} m`); }
  else if (k === 'st_wear') { const S = [1, 3, 5]; state.stWear.size = S[Math.min(2, Math.max(0, S.indexOf(state.stWear.size) + (d > 0 ? 1 : -1)))]; toast(`Brush ${state.stWear.size} × ${state.stWear.size} blocks`); } };
if (STUDIO) addEventListener('keydown', e => { if (!state.studio || !state.playing || (e.target && e.target.tagName === 'INPUT')) return; if (e.code === 'BracketRight') sizeStep(1); if (e.code === 'BracketLeft') sizeStep(-1); });
function giveTool(k) { pickItem(k, 1); }
const DECAL_LABEL = { gr_nogod: 'Graffiti: NO GOD HERE', gr_where: 'Graffiti: WHERE WERE YOU?', gr_prayed: 'Graffiti: WE PRAYED, THEY CAME', gr_risen: 'Graffiti: THE DEAD HAVE RISEN', gr_repent: 'Graffiti: REPENT, THE END IS HERE', gr_heaven: 'Graffiti: HEAVEN IS FULL', gr_john: 'Graffiti: JOHN 11:25', gr_still: 'Graffiti: STILL BELIEVE', gr_amen: 'Graffiti: AMEN?', gr_notyou: 'Graffiti: HE CANT HEAR YOU', pbay: 'Parking bay lines', pdisabled: 'Disabled parking symbol', wayRed: 'Floor line, red (Emergency)', wayBlue: 'Floor line, blue (Radiology)', wayGreen: 'Floor line, green (Wards)', xcode: 'Search marking (spray X)', gr_dead: 'Graffiti: DEAD INSIDE', gr_meds: 'Graffiti: NO MEDS LEFT', gr_roof: 'Graffiti: EVAC ROOF', gr_bitten: 'Graffiti: BITTEN KEPT HERE', gr_forgive: 'Graffiti: GOD FORGIVE US', gr_help: 'Graffiti: HELP US', ...BLOOD_SET, blood: 'Blood pool', trail: 'Blood trail', rustst: 'Rust streaks', evacmap: 'Evac map', stain: 'Ceiling stain', water: 'Water leak', torn: 'Torn wallpaper', peel: 'Peeling paint', warn: 'Warning scrawl', drawing: 'Child drawing', missing: 'Missing poster', board: 'Notice board', photos: 'Photo wall', soot: 'Soot', burn: 'Burn mark', tally: 'Tally marks', cobweb: 'Cobweb', helipad: 'Helipad H', arrow: 'Road arrow', hatch: 'Yellow hatch box', yline: 'Double yellow line', crossfloor: 'Red cross floor inlay', scuff: 'Wheel scuffs', dustprints: 'Footprints in dust', wheeltrack: 'Gurney tracks in dust', ceilring: 'Ceiling water rings', wet: 'Wet floor (shiny)', tilegap: 'Missing floor tiles', scratches: 'Scratch marks', plume: 'Smoke stain, rising', mold: 'Mold', crack: 'Crack', dirt: 'Dirt' };
function drawToolsCat() { const g = $('stGrid'); g.className = 'stTools'; const W0 = state.stWear, D = state.stDecal;
  const lvBtns = Wd.WEAR_LEVELS.map((n, i) => `<button data-lv="${i}" class="${W0.lvl === i ? 'on' : ''}">${n}</button>`).join('');
  const kinds = Wd.WEAR_KINDS.map(([k, n], i) => `<button data-kd="${1 << i}" class="${W0.mask & (1 << i) ? 'on' : ''}">${n}</button>`).join('');
  g.innerHTML = `<div class="stTSec"><b>Wear brush</b><small>Paints decay onto blocks. Hold attack to paint, place to reset. Clean = repaired.</small></div>
    <div class="stRow2">${lvBtns}</div><div class="stRow2"><span class="stLbl">Kinds</span><button data-kd="0" class="${W0.mask ? '' : 'on'}">All</button>${kinds}</div>
    <div class="stRow2"><span class="stLbl">Brush</span>${[1, 3, 5].map(n => `<button data-bs="${n}" class="${W0.size === n ? 'on' : ''}">${n} × ${n}</button>`).join('')}<button class="btn" id="stTakeWear">Take the brush</button></div>
    <div class="stTSec"><b>Wall finish roller</b><small>Paints the inside finish on the face of a wall or partition you aim at, floor to ceiling. Each side of a partition keeps its own. Attack paints, place strips it back.</small></div>
    <div class="stRow2">${Wd.FINISHES.map((F, i) => F ? `<button data-fn="${i}" class="${state.stFinish === i ? 'on' : ''}">${F[1]}</button>` : '').join('')}</div>
    <div class="stTSec"><b>Decal sprayer</b><small>Sticks decals on floors, walls and ceilings. Attack places, place removes the nearest, ${isTouch ? '⟳ reload' : 'R'} turns it${isTouch ? '' : ', [ ] resize'}.</small></div>
    <div class="stRow2"><span class="stLbl">Size</span>${[[.5, '0.5 m'], [1.2, '1.2 m'], [2, '2 m'], [3, '3 m']].map(([v, t]) => `<button data-ds="${v}" class="${D.w === v ? 'on' : ''}">${t}</button>`).join('')}<span class="stLbl">Turn</span>${[0, 45, 90, 180].map(v => `<button data-dr="${v}" class="${D.rot === v ? 'on' : ''}">${v}°</button>`).join('')}</div>
    <div class="stGrid" id="stDecals"></div>
    <div class="stTSec"><b>Settle debris</b><small>Drops glass under smashed windows, ceiling tiles under broken ceilings, leaves and dirt inside outside doors. Uses the selection, or 12 m around you.</small></div>
    <div class="stRow2"><button id="stSettle">Settle debris</button><button id="stUnsettle">Clear settled debris</button></div>
    <div class="stTSec"><b>Lights</b><small>Ceiling lights go on ceilings, wall units on walls, work lights on floors. Attack places, place removes the nearest${isTouch ? '' : ', R turns ceiling lights'}.</small></div>
    <div class="stRow2"><span class="stLbl">State</span>${LIGHT_MODES.map(m => `<button data-lm="${m}" class="${state.stLight.mode === m ? 'on' : ''}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</div>
    <div class="stRow2"><span class="stLbl">Colour</span>${Object.entries(LIGHT_TINTS).map(([k, T]) => `<button data-lt="${k}" class="${(state.stLight.tint || 'auto') === k ? 'on' : ''}">${T[0]}</button>`).join('')}</div>
    <div class="stRow2"><span class="stLbl">Reach</span>${LIGHT_SIZES.map(([v, n]) => `<button data-lz="${v}" class="${(state.stLight.size || 1) === v ? 'on' : ''}">${n}</button>`).join('')}<span class="stLbl">Beam</span><button data-lb="1" class="${state.stLight.beam !== false ? 'on' : ''}">Visible beam</button></div>
    <div class="stRow2"><span class="stLbl">New lights and props</span>${LCOND.map(([c, n]) => `<button data-lc="${c}" class="${state.stCond === c ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="stRow2">${Object.entries(LIGHT_KINDS).map(([k, K]) => `<button data-lk="${k}" class="${state.stLight.kind === k ? 'on' : ''}">${K.name}</button>`).join('')}</div>`;
  g.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { W0.lvl = +b.dataset.lv; giveTool('st_wear'); });
  g.querySelectorAll('[data-fn]').forEach(b => b.onclick = () => { state.stFinish = +b.dataset.fn; giveTool('st_finish'); drawToolsCat(); });
  g.querySelectorAll('[data-kd]').forEach(b => b.onclick = () => { const v = +b.dataset.kd; W0.mask = v ? W0.mask ^ v : 0; drawToolsCat(); });
  g.querySelectorAll('[data-bs]').forEach(b => b.onclick = () => { W0.size = +b.dataset.bs; drawToolsCat(); });
  g.querySelectorAll('[data-ds]').forEach(b => b.onclick = () => { D.w = D.h = +b.dataset.ds; drawToolsCat(); });
  g.querySelectorAll('[data-dr]').forEach(b => b.onclick = () => { D.rot = +b.dataset.dr; drawToolsCat(); });
  $('stTakeWear').onclick = () => giveTool('st_wear'); $('stSettle').onclick = () => settleDebris(); $('stUnsettle').onclick = () => clearSettled();
  g.querySelectorAll('[data-lm]').forEach(b => b.onclick = () => { state.stLight.mode = b.dataset.lm; drawToolsCat(); });
  g.querySelectorAll('[data-lc]').forEach(b => b.onclick = () => { state.stCond = +b.dataset.lc; drawToolsCat(); });
  g.querySelectorAll('[data-lt]').forEach(b => b.onclick = () => { state.stLight.tint = b.dataset.lt; drawToolsCat(); });
  g.querySelectorAll('[data-lz]').forEach(b => b.onclick = () => { state.stLight.size = +b.dataset.lz; drawToolsCat(); });
  g.querySelectorAll('[data-lb]').forEach(b => b.onclick = () => { state.stLight.beam = state.stLight.beam === false; drawToolsCat(); });
  g.querySelectorAll('[data-lk]').forEach(b => b.onclick = () => { state.stLight.kind = b.dataset.lk; giveTool('st_light'); });
  const q = query.trim().toLowerCase(), dg = $('stDecals');
  for (const k of DECAL_KINDS.filter(k => !q || k.includes(q))) { const el = document.createElement('button'); el.className = 'stCell' + (D.kind === k ? ' on' : ''); const lab = DECAL_LABEL[k] || k[0].toUpperCase() + k.slice(1);
    el.innerHTML = `<img alt="" class="dcl"><span>${esc(lab)}</span>`; el.onclick = () => { D.kind = k; giveTool('st_decal'); }; dg.appendChild(el); requestAnimationFrame(() => { el.querySelector('img').src = decalPreview(k, D.age); }); } }

// ---------- Build tab: selection operations, materials, clipboard, undo, floor view ----------
const blockOpts = sel => DEF.map((d, id) => ({ id, d })).filter(({ d }) => !HIDE_BLOCKS.has(d.name) && !d.plant).sort((a, b) => a.d.label.localeCompare(b.d.label))
  .map(({ id, d }) => `<option value="${id}" ${id === sel ? 'selected' : ''}>${esc(d.label)}</option>`).join('');
function drawBuild(body) { const S = BT.SEL, bx = BT.selBox(), [nu, nr] = BT.undoCount();
  body.innerHTML = `<div class="stTools">
    <div class="stTSec"><b>Selection</b><small>Hold the selection tool: attack marks corner A, place marks corner B (the blocks you aim at). ${isTouch ? '' : 'Ctrl+C copy, Ctrl+X cut, Ctrl+V paste, Delete clears, Ctrl+Z undo, Ctrl+Y redo.'}</small></div>
    <div class="stRow2"><button class="btn" id="bTake">Take the selection tool</button><span class="stLbl">${bx ? BT.boxSize(bx).join(' × ') + ' blocks' : 'nothing selected'}</span>${bx ? '<button id="bNone">Clear selection</button>' : ''}</div>
    <div class="stRow2"><span class="stLbl">Move box</span><button data-n="-1,0,0">x−</button><button data-n="1,0,0">x+</button><button data-n="0,-1,0">y−</button><button data-n="0,1,0">y+</button><button data-n="0,0,-1">z−</button><button data-n="0,0,1">z+</button></div>
    <div class="stTSec"><b>Materials</b><small>The last block you held becomes the main material. Rooms use all three.</small></div>
    <div class="stRow2"><span class="stLbl">Main / walls</span><select id="bMain">${blockOpts(S.mat.main)}</select><span class="stLbl">Floor</span><select id="bFloor">${blockOpts(S.mat.floor)}</select><span class="stLbl">Ceiling</span><select id="bCeil">${blockOpts(S.mat.ceil)}</select></div>
    <div class="stTSec"><b>Shape the selection</b><small>Every change can be undone.</small></div>
    <div class="stRow2"><button data-op="fill">Fill</button><button data-op="walls">Walls</button><button data-op="floor">Floor</button><button data-op="ceiling">Ceiling</button><button data-op="room">Hollow room</button><button data-op="replace">Replace aimed block</button><button data-op="clear">Clear</button></div>
    <div class="stTSec"><b>Copy and paste</b><small>Copies blocks, wear, furniture, decals, lights, doors and items. Paste shows a blue box where it will land.</small></div>
    <div class="stRow2"><button data-op="copy">Copy</button><button data-op="cut">Cut</button><button data-op="paste" ${S.clip ? '' : 'disabled'}>Paste…</button><button data-op="turn" ${S.clip ? '' : 'disabled'}>Turn 90° (${S.rot * 90}°)</button><button data-op="mirror" class="${S.mirror ? 'on' : ''}" ${S.clip ? '' : 'disabled'}>Mirror</button><button id="bAir" class="${S.keepAir ? 'on' : ''}">${S.keepAir ? 'Paste keeps what is there' : 'Paste replaces the box'}</button></div>
    <div class="stTSec"><b>Saved rooms and scenes</b><small>Save the selection as a template (blocks, wear, furniture, props, decals, lights, doors, notes and markers), then place it again anywhere, turned or mirrored. Export shares it as a file.</small></div>
    <div class="stRow2"><button id="bTplSave" ${bx ? '' : 'disabled'}>Save selection as template…</button><button id="bTplImp">Import a template file…</button></div>
    <div class="stTplList" id="bTplList">${MK.listTemplates().map(e => `<div class="stRow2" data-tid="${e.id}"><span class="stLbl">${esc(e.name)}</span><small>${e.size.join(' × ')} · ${e.stats.furniture} furniture · ${e.stats.decor} props</small><button data-ta="place">Place</button><button data-ta="ren">Rename</button><button data-ta="exp">Export</button><button data-ta="del">Delete</button></div>`).join('') || '<small>No saved templates yet.</small>'}</div>
    <div class="stTSec"><b>Undo</b></div>
    <div class="stRow2"><button data-op="undo" ${nu ? '' : 'disabled'}>Undo (${nu})</button><button data-op="redo" ${nr ? '' : 'disabled'}>Redo (${nr})</button></div>
    <div class="stTSec"><b>Floor view</b><small>Hides everything from a height up, so you can see and build inside one storey of a tall building.</small></div>
    <div class="stRow2"><button id="bFv" class="${BT.floorViewOn() ? 'on' : ''}">${BT.floorViewOn() ? 'On: hiding y ' + state.cutY + ' and up' : 'Off'}</button><button data-cut="-1" ${BT.floorViewOn() ? '' : 'disabled'}>Lower</button><button data-cut="1" ${BT.floorViewOn() ? '' : 'disabled'}>Higher</button><button data-cut="-4" ${BT.floorViewOn() ? '' : 'disabled'}>One storey down</button><button data-cut="4" ${BT.floorViewOn() ? '' : 'disabled'}>One storey up</button></div></div>`;
  const re = () => drawBuild(body); $('bTake').onclick = () => giveTool('st_select'); if ($('bNone')) $('bNone').onclick = () => { BT.selectNone(); re(); };
  body.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { BT.nudge(...b.dataset.n.split(',').map(Number)); re(); });
  $('bMain').onchange = e => { S.mat.main = +e.target.value; }; $('bFloor').onchange = e => { S.mat.floor = +e.target.value; }; $('bCeil').onchange = e => { S.mat.ceil = +e.target.value; };
  $('bAir').onclick = () => { S.keepAir = !S.keepAir; re(); };
  const OPS = { fill: BT.fill, walls: BT.walls, floor: BT.floor, ceiling: BT.ceiling, room: BT.room, clear: BT.clearSel, copy: () => BT.copy(), cut: () => BT.copy(true), turn: BT.turnClip, mirror: BT.mirrorClip, undo: BT.undo, redo: BT.redo,
    replace: () => { closeOv('stOv'); BT.replace(); }, paste: () => { if (BT.startPaste()) { giveTool('st_select'); } } };
  body.querySelectorAll('[data-op]').forEach(b => b.onclick = () => { OPS[b.dataset.op](); if (state.studio && $('stOv').classList.contains('show')) re(); });
  $('bTplSave').onclick = async () => { const b2 = BT.selBox(); if (!b2) return; const name = prompt('Name for this template', 'Patient room'); if (!name) return; try { await MK.saveTemplate(b2, name.trim(), putData); toast('Saved template "' + name.trim() + '"'); } catch (e) { toast('Could not save: ' + e.message); } re(); };
  $('bTplImp').onclick = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.onchange = async () => { const f = inp.files[0]; if (!f) return; try { await MK.importTemplate(await f.text(), putData); toast('Template imported'); } catch (e) { toast('Not a template file: ' + e.message); } re(); }; inp.click(); };
  body.querySelectorAll('[data-tid] [data-ta]').forEach(b => b.onclick = async () => { const id = b.closest('[data-tid]').dataset.tid, e = MK.listTemplates().find(q => q.id === id); if (!e) return; const a2 = b.dataset.ta;
    if (a2 === 'place') { const t = await MK.loadTemplate(id, getData); if (!t) { toast('Template data missing'); return; } S.clip = t; S.rot = 0; S.mirror = false; if (BT.startPaste()) { giveTool('st_select'); closeOv('stOv'); } return; }
    if (a2 === 'ren') { const n = prompt('Rename template', e.name); if (n) MK.renameTemplate(id, n.trim()); }
    if (a2 === 'exp') { const t = await MK.loadTemplate(id, getData); if (t) download(slug(e.name) + '.dftemplate.json', JSON.stringify(t)); }
    if (a2 === 'del') { if (b.dataset.sure) { await MK.deleteTemplate(id, delData); toast('Deleted "' + e.name + '"'); } else { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; return; } }
    re(); });
  $('bFv').onclick = () => { BT.toggleFloorView(P.pos.y); drawStudioBar(); re(); }; body.querySelectorAll('[data-cut]').forEach(b => b.onclick = () => { BT.moveCut(+b.dataset.cut); drawStudioBar(); re(); }); }

// ---------- door placer: hospital doors (and the house styles) set into 1 x 2 openings ----------
// attack places a door on the floor you aim at, facing the way you look (it opens away from you); place removes the door you aim at
state.stDoor = { style: 'ward', st: 'closed', locked: false, double: false };
const DOOR_STATES = [['closed', 'Closed'], ['open', 'Open'], ['locked', 'Locked'], ['boarded', 'Boarded'], ['hanging', 'Broken hinge']];
function doorCellsFree(x, y, z) { const f = (a, b, c) => Wd.inb(a, b, c) && (Wd.get(a, b, c) === 0 || isPlant(Wd.get(a, b, c))); return f(x, y, z) && f(x, y + 1, z); }
function placeDoor() { aim(); const h = Wd.raycast(eyeV, dirV, 9, id => id !== 0 && id !== B.collide && !DEF[id].plant); if (!h || h.ny !== 1) { toast('Aim at the floor where the door goes'); return; }
  const x = h.x, y = h.y + 1, z = h.z, D = state.stDoor, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), axis = Math.abs(fx) > Math.abs(fz) ? 'x' : 'z', sIn = Math.sign(axis === 'x' ? fx : fz) || 1;
  const cells = [[x, z]]; if (D.double) cells.push(axis === 'x' ? [x, z + 1] : [x + 1, z]); if (!cells.every(([a, c]) => doorCellsFree(a, y, c))) { toast('The door needs an empty 1 × 2 m opening' + (D.double ? ' (2 × 2 for double doors)' : '')); return; }
  const made = cells.map(([a, c], i) => { const st = D.st === 'locked' ? 'closed' : D.st, d = { x: a, y, z: c, b: i ? Math.PI : 0, sIn, style: D.style, state: st, num: 0, axis, seed: (Math.random() * 1e6) | 0 };
    if (D.st === 'locked') d.locked = true; const id = st === 'open' || st === 'hanging' ? B.doorO : B.doorC; setBlock(a, y, c, id); setBlock(a, y + 1, c, id); Wd.doors.push(d);
    doorMap.set(dKey(a, y, c), d); doorMap.set(dKey(a, y + 1, c), d); doorVisual(d); return d; });
  if (made.length === 2) { made[0].pair = made[1]; made[1].pair = made[0]; } sfx.place(); }
function removeDoor() { aim(); const h = Wd.raycast(eyeV, dirV, 9, id => id === B.doorC || id === B.doorO); const d = h && doorAt(h.x, h.y, h.z); if (!d) { toast('Aim at a door to remove it'); return; }
  for (const q of [d, d.pair].filter(Boolean)) { doorMap.delete(dKey(q.x, q.y, q.z)); doorMap.delete(dKey(q.x, q.y + 1, q.z)); setBlock(q.x, q.y, q.z, 0); setBlock(q.x, q.y + 1, q.z, 0); if (q.g) scene.remove(q.g); q.state = 'gone'; } sfx.click(); }
const prevAtk = hooks.toolAttack, prevPlace = hooks.toolPlace;
hooks.toolAttack = (k, pressed, dt) => { if (state.studio && k === 'st_furn') { if (pressed && cur()?.furn) spawnFurniture(cur().furn); return true; } if (state.studio && k === 'st_prop') { if (pressed) placeProp(); return true; } if (state.studio && k === 'st_marker') { if (pressed) placeMarker(); return true; } if (state.studio && k === 'st_inspect') { if (pressed) inspect(); return true; } if (state.studio && k === 'st_door') { if (pressed) placeDoor(); return true; } return prevAtk(k, pressed, dt); };
hooks.toolPlace = k => { if (state.studio && k === 'st_prop') { removeProp(); return true; } if (state.studio && k === 'st_marker') { aim(); const sp = markerSpot(), m = MK.rayMarker(eyeV, dirV) || (sp && MK.nearMarker(sp, 1.4)); if (m) { MK.removeMarker(m); sfx.click(); } else toast('No marker here'); return true; } if (state.studio && k === 'st_inspect') { inspect(); return true; } if (state.studio && k === 'st_door') { removeDoor(); return true; } return prevPlace(k); };

// ---------- Hospital tab: every hospital piece in one place, grouped ----------
const doorIcons = new Map();
function doorIcon(st) { if (!doorIcons.has(st)) { let u = ''; try { const m = doorModel(st, 7, 1, 0, false); m.userData.size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); u = renderIcon(m, 64).toDataURL(); } catch (_) {} doorIcons.set(st, u); } return doorIcons.get(st); }
export const HOSP = { furniture: Wd.HOSP_FURN, decor: [], lights: [], decals: [], items: [] };
HOSP.items = ['painkillers', 'antibiotics', 'syringe', 'saline', 'splint', 'gloves', 'scalpel', 'bandage', 'medkit'].map(k => ({ k, label: ITEMS[k].label, icon: () => iconURL(k), pick: () => pickItem(k, ITEMS[k].tool ? 1 : 10) })); // filled by the hospital pack files as pieces are added
const HOSP_LIGHTS = ['panel', 'tube', 'downlight', 'surgical', 'pendant', 'sconce', 'emergency', 'exit', 'beacon', 'flood', 'parklamp', 'bulb', 'worklight'], lightIcons = new Map();
const lightIcon = k => { if (!lightIcons.has(k)) { let u = ''; try { const g = lightModel(k, 11, 1); u = renderIcon(g, 64).toDataURL(); } catch (_) {} lightIcons.set(k, u); } return lightIcons.get(k); };
// preset documents for the hospital: each starts with its own text, which can be changed when placed
const DOCS = [{ label: 'Blank note', model: 'letter', title: 'Note', text: '' },
  { label: 'Patient chart', model: 'pchart', title: 'Patient chart: bed 4, Ward B', text: 'R. Alvarez, 34. Admitted 03:10. Bite wound, left forearm, from a neighbour described as "confused".\nTemp 39.8 at 06:00, 40.6 at 09:00. Pupils not reacting to light.\n11:40 Restrained after striking a nurse. Sedation had no effect.\n12:15 No pulse found. Patient still moving. Paged Dr Okafor.\n(The rest of the page is torn away.)' },
  { label: 'Staff memo', model: 'letter', title: 'STAFF MEMO: isolation and restraint', text: 'To all ward staff. Effective immediately:\nEvery patient with a bite or scratch goes straight to Ward B isolation. Do not wait for test results.\nRestraints on admission, wrists and ankles.\nDo NOT start CPR on a patient who stops breathing. Leave the room, lock it, report to the charge nurse.\nMasks and gloves at all times.\n- Administration' },
  { label: 'Evacuation order', model: 'letter', title: 'EVACUATION ORDER 7-12', text: 'By order of the County Emergency Authority this hospital is to be evacuated by 18:00.\nPatients who can walk report to the east loading dock for transport.\nPatients who cannot walk will be moved by the second convoy.\nPharmacy staff are to remove all controlled drugs.\nWards B and C are sealed. Do not open them.' },
  { label: "Doctor's last log", model: 'letter', title: "Dr Okafor's log", text: 'Day 4. The second convoy never came. Eleven of us left, and the ones we could not move.\nDay 6. Power is gone on the upper floors. The generator has fuel for three days, maybe.\nDay 7. The Ward B doors are bowing. Something is still moving in there. All of them, I think.\nDay 9. Sending Marta and the children out through the morgue tunnel tonight. I am staying with the ones on the third floor. Someone has to.' },
  { label: 'Note for a survivor', model: 'letter', title: 'For whoever comes next', text: 'If you are reading this you got in the same way I did.\nDo not go past the double doors on the second floor.\nThe antibiotics are in the locked cabinet behind the pharmacy counter. There is a crowbar in the boiler room.\nTake what you need. Leave some for the next one.' }];
const markerIcon = col => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#7a5a3a'; g.fillRect(30, 10, 4, 48); g.fillStyle = col; g.beginPath(); g.moveTo(34, 10); g.lineTo(58, 18); g.lineTo(34, 28); g.fill(); g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.ellipse(32, 56, 16, 5, 0, 0, 6.28); g.stroke(); return c.toDataURL(); };
function hospEntries(m) { const out = [], sec = (head, note, list, extra = {}) => { if (list.length) out.push({ head, note, ...extra }, ...list); };
  const blocks = DEF.map((d, id) => ({ id, d })).filter(({ d }) => d.hosp && m(d.label + ' ' + d.name)).map(({ id, d }) => ({ k: id, label: d.label, icon: () => iconURL(id), pick: () => pickItem(id, 64) }));
  sec('Blocks', 'Floors, walls, ceilings, windows and structure. They come in abandoned; paint wear 0 with the wear brush for the repaired look.', blocks);
  const D = state.stDoor; const doors = Object.entries(HOSP_DOORS).filter(([k, n]) => m(n + ' door ' + k)).map(([k, n]) => ({ k, label: n, icon: () => doorIcon(k), pick: () => { D.style = k; D.double = k === 'swing' || k === 'slide'; pickItem('st_door', 1); toast((isTouch ? 'Attack' : 'Click') + ' a floor to set the door · place removes one'); } }));
  sec('Doors', 'Doors open away from you. Pick how they are set:', doors, { opts: () => DOOR_STATES.map(([k, n]) => `<button data-ds="${k}" class="${D.st === k ? 'on' : ''}">${n}</button>`).join('') + `<button data-dd="1" class="${D.double ? 'on' : ''}">Double</button>`,
    wire: r => { r.querySelectorAll('[data-ds]').forEach(b => b.onclick = () => { D.st = b.dataset.ds; fillGrid(); }); r.querySelector('[data-dd]').onclick = () => { D.double = !D.double; fillGrid(); }; } });
  sec('Furniture', 'Goes straight into your hands to set down. R turns it.', HOSP.furniture.filter(t => m(Wd.FNAME[t][0] + ' ' + t)).map(t => ({ k: t, label: Wd.FNAME[t][0], icon: () => furnIcon(t), pick: () => spawnFurniture(t) })));
  sec('Props and wall fittings', 'Attack places it on the floor, a table or a wall (it picks the right one). Place removes the nearest prop. ' + (isTouch ? '⟳' : 'R') + ' turns it.',
    Object.entries(HOSP_PROPS).filter(([k, P2]) => !P2.set && !P2.read && m(P2.name + ' ' + k)).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: () => { state.stProp.type = k; pickItem('st_prop', 1); } })));
  const pickProp = k => () => { state.stProp.type = k; pickItem('st_prop', 1); };
  sec('Building details', 'Small fittings found in every room: corner guards, bumper rails, thresholds, sprinklers, smoke detectors, ceiling hatches. Attack places, place removes the nearest.', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'detail' && m(P2.name + ' ' + k + ' detail')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  sec('After the fall', 'Signs of how the hospital fell: quarantine sheeting, makeshift ward walls, checkpoint sandbags and sign-in table, bed restraints. Attack places, place removes the nearest.', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'collapse' && m(P2.name + ' ' + k + ' collapse quarantine checkpoint')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  sec('Personal belongings', 'What people left behind: phones, glasses, wallets, keys, family photos, handbags. Attack places, place removes the nearest.', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'personal' && m(P2.name + ' ' + k + ' personal belongings phone wallet')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  sec('Natural objects', 'Fallen trunks, branches, stumps, boulders, roots, driftwood, pinecones, stones, moss and fungi. Each one is removable on its own.', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'wild' && m(P2.name + ' ' + k + ' nature wild forest log tree rock')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  sec('Farm', 'Tractor, hay wagon, bales, troughs, feeders, gates, barn doors, plough and the rest of the farm yard.', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'farm' && m(P2.name + ' ' + k + ' farm barn yard')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  sec('Lobby and gift shop', 'Information kiosk, security arch and bag table, gift shelves, card rack, flower cooler, balloons.', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'lobby' && m(P2.name + ' ' + k + ' lobby gift shop')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  sec('Cafeteria and kitchen', 'Serving line, tray rack, commercial range, walk-in fridge door, dish machine.', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'kitchen' && m(P2.name + ' ' + k + ' kitchen cafeteria')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  sec('Maternity, rehab, labs and chapel', 'Incubator, bassinet, infant warmer, delivery bed, parallel bars, practice stairs, treadmill, fume hood, microscope, centrifuge, MRI scanner, pew, lectern, organ, altar rail, votive stand, standing cross, banners and the memorial wall.', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'dept' && m(P2.name + ' ' + k + ' maternity nursery baby rehab lab chapel')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  sec('Everyday hospital life', 'Stethoscope, coat rack, white coat on a hook, tissues, snacks, ring binders, a pulled-out drawer, a spray can.', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'life' && m(P2.name + ' ' + k + ' life office desk personal')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  sec('Roads', 'Guardrails, sandbag walls, barricades, road signs and wrecked vehicles.', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'road' && m(P2.name + ' ' + k + ' road highway sign car wreck barricade')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  sec('Nature taking over', 'Weeds through the floor, nests, leaf piles in corners, fungus on damp walls. Moss and vines are in Wear and marks.', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'nature' && m(P2.name + ' ' + k + ' nature weeds plants overgrown')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  sec('Last stand and evacuation', 'Barricades piled against doors and what got dropped in the rush out: IV bags, clipboards, masks, gloves, bags, a tipped wheelchair.', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'stand' && m(P2.name + ' ' + k + ' last stand evacuation barricade dropped')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  const setSec = (title, desc, set, words) => sec(title, desc, Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === set && m(P2.name + ' ' + k + ' ' + words)).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  setSec('Radiology', 'CT scanner, its control desk, the x-ray table and tube stand, the warning light over the door, lead aprons. Big machines block where they stand.', 'rad', 'radiology ct x-ray xray scan');
  setSec('ICU', 'Ventilators, infusion pump towers, dialysis, ceiling service pendants. The bed, monitor arm and headwall are in Furniture and Props.', 'icu', 'icu intensive care ventilator');
  setSec('Operating room', 'Anaesthesia machine, back table, Mayo stand, kick bucket, suction, spilled instruments. The table, surgical lights and scrub sink are already in Furniture, Lights and Props.', 'or', 'operating room theatre surgery or');
  { const pipes = DEF.map((d, id) => ({ id, d })).filter(({ d }) => (d.conn === 'pipe' || d.conn === 'duct') && m(d.label + ' ' + d.name + ' plant pipe duct')).map(({ id, d }) => ({ k: id, label: d.label, icon: () => iconURL(id), pick: () => pickItem(id, 64) }));
    sec('Plant room', 'Pipes and ducts join up on their own: lay them in a line and they connect, turn corners and tee off. Fittings, hangers and flanges appear where they belong. Then the machines they run between.', [...pipes, ...Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'plant' && m(P2.name + ' ' + k + ' plant room boiler')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) }))]); }
  sec('Bathroom fittings', 'Accessible bathroom pieces: grab rails, shower seat, hand shower, shower curtain. Attack places, place removes the nearest.', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'bath' && m(P2.name + ' ' + k + ' bathroom shower')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  sec('Clutter', 'Floor and table clutter: papers, medical waste, bins. Attack places, place removes the nearest.', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'clutter' && m(P2.name + ' ' + k + ' clutter')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  const RS = state.stRemains, optRow = (list, key, attr) => Object.entries(list).map(([k, n]) => `<button data-${attr}="${k}" class="${RS[key] === k ? 'on' : ''}">${typeof n === 'string' ? n : n.name}</button>`).join('');
  const remains = [...Object.entries(REMAINS_KINDS).filter(([k, n]) => m(n + ' remains body corpse skeleton ' + k)).map(([k, n]) => ({ k, label: n, icon: () => propIcon('remains', { kind: k, outfit: RS.outfit }), pick: () => { RS.kind = k; state.stProp.type = 'remains'; pickItem('st_prop', 1); toast(`${n}, ${POSES[RS.pose].name.toLowerCase()}. ${POSE_SURF[RS.pose] ? 'Aim at a ' + (RS.pose === 'chair' ? 'chair' : 'bed or gurney') + ' to put it there' : 'Attack places it'}`); } })),
    ...Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'remains' && m(P2.name + ' ' + k + ' remains body')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })),
    ...Object.entries(BONES).filter(([k, n]) => m(n + ' bones remains ' + k)).map(([k, n]) => ({ k, label: n, icon: () => propIcon(k), pick: pickProp(k) }))];
  sec('Remains', 'Pick clothing and pose here, then a body. Chair and bed poses go onto the seat or mattress you aim at. Shown or hidden by the Blood & Gore setting only when fresh.', remains, {
    opts: () => '<span class="stLbl">Clothing</span>' + optRow(REMAINS_OUTFITS, 'outfit', 'ro') + '<span class="stLbl">Pose</span>' + optRow(POSES, 'pose', 'rp'),
    wire: r => { r.querySelectorAll('[data-ro]').forEach(b => b.onclick = () => { RS.outfit = b.dataset.ro; fillGrid(); }); r.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => { RS.pose = b.dataset.rp; fillGrid(); }); } });
  const DS = state.stDecal; sec('Blood', 'Sprayed with the decal tool. Pick the age first: fresh, dark, dried and so on. The inspector changes it later.', Object.entries(BLOOD_SET).filter(([k, n]) => m(n + ' blood ' + k)).map(([k, n]) => ({ k, label: n, icon: () => decalPreview(k, DS.age ?? 1), pick: () => { DS.kind = k; pickItem('st_decal', 1); } })), {
    opts: () => BLOOD_AGES.map(([n], i) => `<button data-ba="${i}" class="${(DS.age ?? 1) === i ? 'on' : ''}">${n}</button>`).join(''), wire: r => r.querySelectorAll('[data-ba]').forEach(b => b.onclick = () => { DS.age = +b.dataset.ba; fillGrid(); }) });
  sec('Signs', 'Wall signs. The inspector changes the look or types your own text (start with < or end with > for an arrow).', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'sign' && k !== 'letters' && m(P2.name + ' sign ' + k + ' ' + P2.looks.join(' '))).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  const LS = state.stLetters; sec('Building lettering', 'Raised letters for the front of the building, the ER canopy or the lobby wall. Pick a height, then a style; attack a wall and type the words (| for a new line, + at the start for a red cross).', Object.entries(LETTER_STYLES).filter(([k, S]) => m(S[0] + ' lettering letters sign ' + k)).map(([k, S]) => ({ k: 'lt_' + k, label: S[0], icon: () => letterIcon(k), pick: () => { LS.style = k; state.stProp.type = 'letters'; state.stProp.ck = null; pickItem('st_prop', 1); toast('Attack a wall to put up the lettering'); } })), {
    opts: () => '<span class="stLbl">Letter height</span>' + [.3, .5, .8, 1.2, 2, 3].map(v => `<button data-lh="${v}" class="${LS.lh === v ? 'on' : ''}">${v} m</button>`).join(''), wire: r => r.querySelectorAll('[data-lh]').forEach(b => b.onclick = () => { LS.lh = +b.dataset.lh; fillGrid(); }) });
  sec('Outside and rooftop', 'Entrance, car park and roof pieces. Attack places, place removes the nearest.', Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'outside' && m(P2.name + ' ' + k + ' outside roof')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) })));
  sec('Floor and road markings', 'Painted with the decal sprayer: helipad, arrows, hatching, lines, the lobby floor cross. [ ] or the size buttons in Wear, decals, lights change the size.', ['helipad', 'arrow', 'hatch', 'yline', 'crossfloor', 'pbay', 'pdisabled', 'wayRed', 'wayBlue', 'wayGreen', 'vines', 'drain'].filter(k => m((DECAL_LABEL[k] || k) + ' marking paint ' + k)).map(k => ({ k: 'dc_' + k, label: DECAL_LABEL[k] || k[0].toUpperCase() + k.slice(1), icon: () => decalPreview(k), pick: () => { DS.kind = k; if (k === 'helipad' && DS.w < 3) DS.w = DS.h = 6; pickItem('st_decal', 1); } })));
  sec('Spray paint', 'Search markings and survivor graffiti, sprayed on walls with the decal sprayer.', ['xcode', 'gr_dead', 'gr_meds', 'gr_roof', 'gr_bitten', 'gr_forgive', 'gr_help', 'gr_nogod', 'gr_where', 'gr_prayed', 'gr_risen', 'gr_repent', 'gr_heaven', 'gr_john', 'gr_still', 'gr_amen', 'gr_notyou', 'warn', 'tally'].filter(k => m((DECAL_LABEL[k] || k) + ' graffiti spray paint ' + k)).map(k => ({ k: 'dc_' + k, label: DECAL_LABEL[k] || k[0].toUpperCase() + k.slice(1), icon: () => decalPreview(k), pick: () => { DS.kind = k; if (DS.w < 1.2) DS.w = DS.h = 1.4; pickItem('st_decal', 1); } })));
  sec('Wear and marks', 'Scuffs, prints, tracks and stains, sprayed with the decal sprayer. Ceiling water rings go on ceiling tiles; aim up.', ['scuff', 'dustprints', 'wheeltrack', 'ceilring', 'wet', 'tilegap', 'scratches', 'plume', 'moss', 'vines', 'stain', 'water', 'rustst', 'peel', 'torn', 'mold', 'soot', 'crack', 'cobweb', 'dirt'].filter(k => m((DECAL_LABEL[k] || k) + ' wear marks stain ' + k)).map(k => ({ k: 'dc_' + k, label: DECAL_LABEL[k] || k[0].toUpperCase() + k.slice(1), icon: () => decalPreview(k), pick: () => { DS.kind = k; if (DS.w < 1) DS.w = DS.h = 1.2; pickItem('st_decal', 1); } })));
  sec('Documents', 'Readable papers. Each one starts with its own text; you can change the title and text as you place it, and later with the inspector.', DOCS.filter(d => m(d.label + ' note document letter memo chart ' + d.title)).map(d => ({ k: 'doc_' + d.label, label: d.label, icon: () => propIcon(d.model), pick: () => { state.stProp.type = d.model; state.stProp.doc = d; pickItem('st_prop', 1); } })));
  const SM = state.stMarker, mOpt = (list, key, attr) => (Array.isArray(list) ? list.map(k => [k, k]) : Object.entries(list)).map(([k, n]) => `<button data-${attr}="${k}" class="${SM[key] === k ? 'on' : ''}">${n}</button>`).join('');
  sec('Markers', 'Studio-only posts that playtests (and later the real game) act on: you wake at the green one, infected spawn at red ones, loot drops at orange ones, purple ones are where a person will stand once people come to the game. Place removes the nearest; the inspector edits them.', Object.entries(MK.MARKER_KINDS).filter(([k, K]) => m(K.name + ' marker spawn ' + k)).map(([k, K]) => ({ k: 'mk_' + k, label: K.name, icon: () => markerIcon(K.col), pick: () => { SM.kind = k; pickItem('st_marker', 1); toast(K.name + ': attack a floor to place it'); } })), {
    opts: () => '<span class="stLbl">Infected</span>' + mOpt(MK.ZOUTFITS, 'outfit', 'mo') + mOpt(MK.ZKINDS, 'zt', 'mz') + `<span class="stLbl">How many</span>${[1, 2, 3, 5].map(n => `<button data-mn="${n}" class="${SM.n === n ? 'on' : ''}">${n}</button>`).join('')}<span class="stLbl">Loot from</span>` + mOpt(MK.LOOT_SPOTS, 'loot', 'ml'),
    wire: r => { for (const [a, k, num] of [['mo', 'outfit'], ['mz', 'zt'], ['mn', 'n', 1], ['ml', 'loot']]) r.querySelectorAll(`[data-${a}]`).forEach(b => b.onclick = () => { SM[k] = num ? +b.dataset[a] : b.dataset[a]; fillGrid(); }); } });
  sec('Lights', 'Ceiling, wall and floor lights. Pick the state (on, flicker, buzzing, dying, sparking, swinging, off), colour, reach and beam in Wear, decals, lights.', HOSP_LIGHTS.filter(k => m(LIGHT_KINDS[k].name + ' light ' + k)).map(k => ({ k: 'light_' + k, label: LIGHT_KINDS[k].name, icon: () => lightIcon(k), pick: () => { state.stLight.kind = k; pickItem('st_light', 1); } }))
    .concat(Object.entries(HOSP_PROPS).filter(([k, P2]) => P2.set === 'lightfx' && m(P2.name + ' ' + k + ' light sun beam')).map(([k, P2]) => ({ k, label: P2.name, icon: () => propIcon(k), pick: pickProp(k) }))));
  for (const g of ['decor', 'decals', 'items']) { const L = HOSP[g].filter(e => m(e.label + ' ' + e.k)); sec({ decor: 'Props and clutter', lights: 'Lights', decals: 'Decals, signs and notices', items: 'Loot items' }[g], { decor: 'Attack places on the surface you aim at, place removes the nearest.', lights: '', decals: '', items: 'Into your hand; drop them (Q) to place.' }[g], L); }
  return out; }

// place a piece of furniture directly (templates, tests and scripted scenes): cells like world put(), min corner at (x, y, z)
export function putFurn(type, x, y, z, ry = 0, o = {}) { const cells = [[x, y, z]]; if (Wd.TALL.has(type)) cells.push([x, y + 1, z]); const alongZ = Math.abs(Math.sin(ry)) > .5;
  if (Wd.LONG.has(type)) cells.push(alongZ ? [x, y, z + 1] : [x + 1, y, z]); if (Wd.SQUARE.has(type)) cells.push([x + 1, y, z], [x, y, z + 1], [x + 1, y, z + 1]);
  if (cells.some(([a, b, c]) => Wd.get(a, b, c) !== 0 && !isPlant(Wd.get(a, b, c)))) return null;
  const xs = cells.map(c => c[0]), zs = cells.map(c => c[2]); const f = { type, cells, ry, x: (Math.min(...xs) + Math.max(...xs) + 1) / 2, y, z: (Math.min(...zs) + Math.max(...zs) + 1) / 2, name: Wd.FNAME[type][0], box: !!Wd.FNAME[type][1], cond: o.cond ?? 2, tilt: false, locked: !!o.locked, sd: o.sd ?? ((Math.random() * 1e6) | 0), idx: Wd.furniture.length };
  if (o.v !== undefined) f.v = o.v; cells.forEach(([a, b, c]) => { Wd.set(a, b, c, B.furn); furnMap.set(a + ',' + b + ',' + c, f); markDirty(a, c); }); Wd.furniture.push(f); Wd.idOf(f, 'furn'); furnVisual(f); return f; }
if (STUDIO) window.__bt.putFurn = putFurn;

// ---------- prop placer (DEV5): hospital fittings and props on floors, furniture tops and walls ----------
state.stProp = { type: 'vitals', rot: 0 }; state.stLetters = { lh: 1, style: 'metal', text: 'RIVERSIDE|GENERAL HOSPITAL' };
const letterIcon = k => { const key = 'lt:' + k; if (!propIcons.has(key)) { let u = ''; try { const m = lettersModel({ text: 'ER', lh: .5, style: k }, 3, 1); u = renderIcon(m, 64).toDataURL(); } catch (_) {} propIcons.set(key, u); } return propIcons.get(key); }; state.stRemains = { kind: 'skeleton', outfit: 'patient', pose: 'back' };
const BONES = { skull: 'Skull', bones: 'Loose bones', bonepile: 'Bone pile' };
// seat and mattress heights for remains posed on furniture (metres above the floor)
const SEAT_FACE = { wheelchair: 0 }, SEAT_H = { vchair: .56, ochair: .56, wheelchair: .56, chair: .5, armchair: .45, couch: .45, booth: .48, stool: .7 }, BED_H = { hospbed: .75, gurney: .87, bed: .55, cot: .45 };
const propIcons = new Map();
function propIcon(t, o) { const key = o ? t + JSON.stringify(o) : t; if (!propIcons.has(key)) { let u = ''; try { const m = t === 'mtree' || t.startsWith('mt_') ? treeVisual({ type: t, x: 0, y: 0, z: 0, ry: 0, v: o && o.v || 0 }).levels[2].object.clone() : t === 'remains' ? remainsModel({ pose: 'back', ...o }, 11) : BONES[t] ? boneModel(t, 11) : smallProp(t, 11, 1); m.userData.size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); u = renderIcon(m, 64).toDataURL(); } catch (_) {} propIcons.set(key, u); } return propIcons.get(key); }
const META = t => HOSP_PROPS[t] || (t === 'letter' ? { name: 'Readable note', mount: 'surface' } : t === 'remains' ? { name: REMAINS_KINDS[state.stRemains.kind], mount: POSE_SURF[state.stRemains.pose] ? 'surface' : 'floor' } : BONES[t] ? { name: BONES[t], mount: 'surface' } : { name: t, mount: 'floor' });
function propSpot() { aim(); { const M0 = curMeta(); if (M0.mount === 'wall' && !M0.toFloor && state.stProp.type !== 'letters') { const dh = doorSpot(); if (dh) return { x: dh.x, y: Math.round(dh.y * 16) / 16, z: dh.z, ry: dh.ry, onDoor: 1, pv: dh.pv }; } } // signs and graffiti on a door leaf
  const h = Wd.raycast(eyeV, dirV, 9, id => id !== 0 && id !== B.collide && !DEF[id].plant && id !== B.doorC && id !== B.doorO); if (!h) return null; const p = eyeV.clone().addScaledVector(dirV, h.dist), M = curMeta(), rot = state.stProp.rot * Math.PI / 180;
  if (M.mount === 'ceil') { if (h.ny !== -1) return null; return { x: p.x, y: h.y - propBox().top, z: p.z, ry: Math.round((P.yaw + Math.PI) / (Math.PI / 12)) * (Math.PI / 12) + rot }; }
  if (M.mount === 'wall' && M.toFloor) { if (h.ny) return null; const cx = Math.floor(p.x + h.nx * .5), cz = Math.floor(p.z + h.nz * .5); let fy = Math.floor(p.y); while (fy > 1 && !(DEF[Wd.get(cx, fy - 1, cz)]?.solid)) fy--; // sits on the floor below the window
    return { x: p.x + h.nx * .004, y: fy, z: p.z + h.nz * .004, ry: Math.atan2(h.nx, h.nz) }; }
  if (M.mount === 'wall') { if (h.ny) return null; const off = M.back0 ? .004 : M.d ? M.d / 32 + .004 : propBox().back + .004; return { x: p.x + h.nx * off, y: Math.round(p.y * 16) / 16, z: p.z + h.nz * off, ry: Math.atan2(h.nx, h.nz) }; }
  const turnTo = Math.round((P.yaw + Math.PI) / (Math.PI / 12)) * (Math.PI / 12) + rot, onTop = M.mount === 'surface' || (M.mount !== 'wall' && M.mount !== 'ceil' && !M.solid && state.stProp.type !== 'remains');
  if (onTop && !(state.stProp.type === 'remains' && POSE_SURF[state.stRemains.pose])) { const s = surfHit(eyeV, dirV, h.dist + 1.8); if (s && s.t <= h.dist + 1.75) return { x: s.x, y: s.y, z: s.z, ry: turnTo }; } // desk, table, cabinet and shelf tops (their real height)
  if (h.ny !== 1) return null; let y = h.y + 1;
  if (h.id === B.furn) { if (M.mount !== 'surface') return null; const f = furnAt(h.x, h.y, h.z);
    const surf = state.stProp.type === 'remains' && POSE_SURF[state.stRemains.pose]; if (f && surf) { // sit in the chair or lie in the bed, lined up with it
      if (surf === 'seat') return { x: f.x, y: f.y + (SEAT_H[f.type] ?? .5), z: f.z, ry: f.ry + (SEAT_FACE[f.type] ?? Math.PI) + rot }; return { x: f.x, y: f.y + (BED_H[f.type] ?? .6), z: f.z, ry: f.ry - Math.PI / 2 + rot }; }
    if (f && f.g) y = new THREE.Box3().setFromObject(f.g).max.y - .02; }
  return { x: p.x, y, z: p.z, ry: Math.round((P.yaw + Math.PI) / (Math.PI / 12)) * (Math.PI / 12) + rot }; }
let ppv = null, ppvSig = '';
function updatePropPreview() { const on = state.studio && state.playing && cur()?.k === 'st_prop' && !P.carry, sp = on ? propSpot() : null;
  if (!sp) { if (ppv) ppv.g.visible = false; return; } const t = state.stProp.type, R2 = state.stRemains, sig = t === 'remains' ? [t, R2.kind, R2.outfit, R2.pose].join() : t === 'letters' ? [t, state.stLetters.text, state.stLetters.lh, state.stLetters.style].join() : t + (gameCk() || '');
  if (!ppv || ppvSig !== sig) { if (ppv) removeDecorVisual(ppv); ppv = { type: t, ...structuredClone(curMeta().ex || {}), ...(t === 'letters' ? { text: state.stLetters.text, lh: state.stLetters.lh, style: state.stLetters.style } : {}), x: sp.x, y: sp.y, z: sp.z, ry: sp.ry, sd: 11, cond: 1 }; if (t === 'remains') Object.assign(ppv, { kind: R2.kind, outfit: R2.outfit, pose: R2.pose }); decorVisual(ppv); ppvSig = sig; ppv.g.traverse(m => { if (m.material) { m.material = (Array.isArray(m.material) ? m.material : [m.material]).map(q => { q = q.clone(); q.transparent = true; q.opacity = .5; return q; }); if (m.material.length === 1) m.material = m.material[0]; } m.castShadow = false; }); }
  const q = sp.pv || sp; ppv.g.visible = true; ppv.g.position.set(q.x, q.y, q.z); ppv.g.rotation.y = q.ry; }
function placeProp() { const sp = propSpot(), t = state.stProp.type, M = curMeta(); if (!sp) { toast(`Aim at ${M.mount === 'wall' ? 'a wall' : M.mount === 'ceil' ? 'a ceiling' : M.mount === 'surface' ? 'a floor or a table top' : 'the floor'} for the ${M.name.toLowerCase()}`); return; }
  const o = { type: t, ...structuredClone(M.ex || {}), ...sp, sd: (Math.random() * 1e6) | 0, cond: HOSP_PROPS[t] ? newCond() : 2 }; delete o.pv; if (t === 'letters') { const L = state.stLetters, a = prompt('Lettering (| starts a new line, + at the start adds a red cross)', L.text); if (a === null) return; L.text = a.slice(0, 80) || L.text; Object.assign(o, { text: L.text, lh: L.lh, style: L.style }); delete o.v; }
  if (t === 'tag') { const a = prompt('What does the graffiti say?', o.text); if (a === null) return; o.text = a.slice(0, 40) || o.text; o.w = Math.max(1.2, Math.min(8, o.text.length * .33)); if (o.onDoor) { const k = Math.min(1, .9 / o.w, 1.9 / (o.h || 1)); o.w *= k; o.h = (o.h || 1) * k; } } if (t === 'remains') { const R2 = state.stRemains; Object.assign(o, { kind: R2.kind, outfit: R2.outfit, pose: R2.pose }); } if (READABLE(t)) { const d = state.stProp.doc?.model === t ? state.stProp.doc : null; const title = prompt('Title', d?.title || 'Note'); if (title === null) return; const text = prompt('What does it say?', d?.text || '') ?? ''; Wd.letters.push({ x: o.x, y: o.y, z: o.z, title: title.slice(0, 80), text: text.slice(0, 2000) }); }
  Wd.decor.push(o); decorVisual(o); setSolid(o); sfx.place(); }
// big machines (HOSP_PROPS solid) fill the cells they stand in with invisible collider blocks, like parked cars, so you can't walk through a CT scanner.
// A cell counts when the machine covers at least 30 cm of it both ways. The cells are kept on the prop (o.cc) and cleared when it is removed or turned.
function solidCells(o) { const out = []; if (HOSP_PROPS[o.type]?.cellsFn === 'tree') return treeSolidCells(o); if (!HOSP_PROPS[o.type]?.solid || !o.g) return out; const bx = new THREE.Box3(), tmp = new THREE.Box3(); o.g.updateMatrixWorld(true);
  o.g.traverse(m => { if (!m.isMesh || !m.geometry || m.userData.noRay) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); tmp.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); bx.union(tmp); });
  if (bx.isEmpty()) return out; for (let x = Math.floor(bx.min.x); x <= Math.floor(bx.max.x); x++) for (let z = Math.floor(bx.min.z); z <= Math.floor(bx.max.z); z++) {
    if (Math.min(x + 1, bx.max.x) - Math.max(x, bx.min.x) < .3 || Math.min(z + 1, bx.max.z) - Math.max(z, bx.min.z) < .3) continue;
    for (let y = Math.floor(bx.min.y + .05); y < Math.ceil(bx.max.y - .15); y++) out.push([x, y, z]); } return out; }
function clearSolid(o) { const cc = o.cc || ((HOSP_PROPS[o.type]?.solid || HOSP_PROPS[o.type]?.cellsFn) && o.g ? solidCells(o) : null); if (!cc) return; for (const [x, y, z] of cc) if (Wd.get(x, y, z) === B.collide) setBlock(x, y, z, 0); delete o.cc; }
function setSolid(o) { clearSolid(o); const cc = solidCells(o).filter(([x, y, z]) => Wd.inb(x, y, z) && !Wd.get(x, y, z)); for (const [x, y, z] of cc) setBlock(x, y, z, B.collide); if (cc.length) o.cc = cc; }
// "Settle debris": drops what would have fallen where it would have landed: glass under smashed windows (both sides), ceiling tiles and plaster
// under broken ceilings, leaves and dirt blown in through doorways and broken windows that face the open sky. Works on the selection, or 12 m around you.
// Everything it adds is marked settled so it can be cleared again.
function settleArea() { const S = BT.SEL; if (S.a && S.b) return [Math.min(S.a[0], S.b[0]), Math.min(S.a[1], S.b[1]), Math.min(S.a[2], S.b[2]), Math.max(S.a[0], S.b[0]), Math.max(S.a[1], S.b[1]), Math.max(S.a[2], S.b[2])];
  const p = P.pos; return [Math.floor(p.x - 12), Math.floor(p.y - 8), Math.floor(p.z - 12), Math.floor(p.x + 12), Math.floor(p.y + 8), Math.floor(p.z + 12)]; }
function settleDebris() { const [x0, y0, z0, x1, y1, z1] = settleArea(), B2 = Wd.B, GLASS = new Set([B2.winJoinSmashed, B2.wiredGlassBroken, B2.curtainGlassBroken, B2.obsWindowBroken].filter(Boolean)), DOOR = new Set([B2.doorC, B2.doorO]);
  const solid = (x, y, z) => { const v = Wd.get(x, y, z); return v && Wd.DEF[v].solid; }, rr = () => Math.random();
  const floorBelow = (x, y, z) => { for (let k = 0; k < 7; k++) { if (solid(x, y - k - 1, z) && !solid(x, y - k, z)) return y - k; if (solid(x, y - k, z) && k > 0) return null; } return null; };
  const sky = (x, y, z) => { for (let k = y; k < Wd.H; k++) if (solid(x, k, z)) return false; return true; };
  const has = (type, x, y, z, r = .55) => Wd.decor.some(o => o.type === type && Math.abs(o.y - y) < .5 && Math.hypot(o.x - x, o.z - z) < r);
  let n = 0; const add = o => { if (has(o.type === 'decal' ? 'decal' : o.type, o.x, o.y, o.z, o.type === 'decal' ? .9 : .55) || Wd.decor.some(q => q.settled && q.type === o.type && q.kind === o.kind && Math.abs(q.y - o.y) < .5 && Math.hypot(q.x - o.x, q.z - o.z) < 1.1)) return; o.settled = 1; o.sd = (rr() * 1e6) | 0; Wd.decor.push(o); decorVisual(o); n++; };
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const id = Wd.get(x, y, z); if (!id) continue;
    if (GLASS.has(id)) { const axZ = Wd.getState(x, y, z) & 1; for (const side of [-1, 1]) { const nx = axZ ? x + side : x, nz = axZ ? z : z + side, fy = floorBelow(nx, y, nz); if (fy === null) continue;
        const along = rr() - .5, out = .15 + rr() * .55, gx = axZ ? x + .5 + side * (out - .5) + .5 * side : x + .5 + along * .8, gz = axZ ? z + .5 + along * .8 : z + .5 + side * (out - .5) + .5 * side;
        add({ type: 'glass', x: gx, y: fy, z: gz, ry: rr() * 6.28, cond: 3 }); if (rr() < .5) add({ type: 'glass', x: gx + (rr() - .5) * .6, y: fy, z: gz + (rr() - .5) * .6, ry: rr() * 6.28, cond: 3 });
        if (sky(nx, y, nz) === false && sky(axZ ? x - side : x, y, axZ ? z : z - side) && rr() < .7) add({ type: 'decal', kind: 'leaves', w: 1.4, h: 1.4, x: gx, y: fy + .012, z: gz, ry: rr() * 6.28, floor: true }); } }
    else if (id === B2.ceilBroken) { const fy = floorBelow(x, y, z); if (fy === null) continue; add({ type: 'ctiles', x: x + .3 + rr() * .4, y: fy, z: z + .3 + rr() * .4, ry: rr() * 6.28, cond: 4 }); if (rr() < .5) add({ type: 'rubble', x: x + .2 + rr() * .6, y: fy, z: z + .2 + rr() * .6, ry: rr() * 6.28, cond: 3 });
      if (rr() < .4) add({ type: 'decal', kind: 'dirt', w: 1.2, h: 1.2, x: x + .5, y: fy + .012, z: z + .5, ry: rr() * 6.28, floor: true }); if (sky(x, y + 1, z)) add({ type: 'decal', kind: 'wet', w: 1.6, h: 1.6, x: x + .5, y: fy + .011, z: z + .5, ry: rr() * 6.28, floor: true }); }
    else if (DOOR.has(id) && !DOOR.has(Wd.get(x, y - 1, z))) { for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ox = x - dx, oz = z - dz; if (solid(x + dx, y, z + dz) || solid(ox, y, oz)) continue; if (!sky(ox, y, oz) || sky(x + dx, y, z + dz)) continue;
        const fy = floorBelow(x + dx, y, z + dz); if (fy === null) continue; add({ type: 'decal', kind: 'leaves', w: 1.8, h: 1.8, x: x + .5 + dx * (.9 + rr() * .5), y: fy + .012, z: z + .5 + dz * (.9 + rr() * .5), ry: rr() * 6.28, floor: true });
        add({ type: 'decal', kind: 'dirt', w: 1.6, h: 1.6, x: x + .5 + dx * .7, y: fy + .013, z: z + .5 + dz * .7, ry: rr() * 6.28, floor: true }); if (rr() < .6) add({ type: 'litter', x: x + .5 + dx * (1.5 + rr()), y: fy, z: z + .5 + dz * (1.5 + rr()) + (rr() - .5), ry: rr() * 6.28, cond: 3 }); } } }
  // rust runs down the wall under damaged wall fittings; burn barrels blacken the ceiling above them
  for (const o of Wd.decor.slice()) { if (o.settled || o.x < x0 || o.x > x1 + 1 || o.y < y0 || o.y > y1 + 1 || o.z < z0 || o.z > z1 + 1) continue; const M = HOSP_PROPS[o.type];
    if (M && M.mount === 'wall' && M.set !== 'sign' && (o.cond ?? 2) >= 3 && rr() < .5) add({ type: 'decal', kind: 'rustst', w: .5, h: .9, x: o.x + Math.sin(o.ry || 0) * .012, y: o.y - .45, z: o.z + Math.cos(o.ry || 0) * .012, ry: o.ry || 0 });
    if (o.type === 'firetin') { for (let k = Math.floor(o.y) + 1; k < Math.floor(o.y) + 8; k++) if (solid(Math.floor(o.x), k, Math.floor(o.z))) { add({ type: 'decal', kind: 'soot', w: 2.4, h: 2.4, x: o.x, y: k - .012, z: o.z, ry: rr() * 6.28, ceil: true }); break; } } }
  toast(n ? `Settled ${n} pieces of debris` : 'Nothing to settle here (smashed windows, broken ceilings, outside doors, damaged wall fittings and burn barrels get debris)'); return n; }
function clearSettled() { const [x0, y0, z0, x1, y1, z1] = settleArea(); let n = 0; for (let i = Wd.decor.length - 1; i >= 0; i--) { const o = Wd.decor[i]; if (!o.settled || o.x < x0 || o.x > x1 + 1 || o.y < y0 || o.y > y1 + 1 || o.z < z0 || o.z > z1 + 1) continue; removeDecorVisual(o); Wd.decor.splice(i, 1); n++; } toast(`Cleared ${n} settled pieces`); return n; }
const nearDecor = (p, pred, maxD = 1.1) => { let best = null, bd = maxD; for (const o of Wd.decor) if (pred(o)) { const d = Math.hypot(o.x - p.x, (o.y - p.y) * .6, o.z - p.z); if (d < bd) { bd = d; best = o; } } return best; };
function removeDecorObj(o) { clearSolid(o); removeDecorVisual(o); Wd.decor.splice(Wd.decor.indexOf(o), 1); if (READABLE(o.type)) { const i = Wd.letters.findIndex(l => Math.hypot(l.x - o.x, l.z - o.z) < .05 && Math.abs(l.y - o.y) < .05); if (i >= 0) Wd.letters.splice(i, 1); } }
function removeProp() { aim(); const h = Wd.raycast(eyeV, dirV, 9); if (!h) return; const p = eyeV.clone().addScaledVector(dirV, h.dist), o = nearDecor(p, q => q.type !== 'decal' && q.type !== 'light' && q !== ppv);
  if (!o) { toast('No prop here'); return; } removeDecorObj(o); sfx.click(); }

// ---------- All props and Vehicles tabs: the town's own props and cars, placed with the same tools ----------
const gameCk = () => { const k = state.stProp.ck; return k && GAME_PROPS[k] && GAME_PROPS[k].type === state.stProp.type ? k : null; };
const curMeta = () => { const k = gameCk(); return k ? GAME_PROPS[k] : META(state.stProp.type); };
const boxes = new Map(); // model extents of a catalogue prop, measured once: how far its back sits behind the origin, how high its top is
function propBox() { const k = gameCk() || state.stProp.type; if (!boxes.has(k)) { const o = { type: state.stProp.type, ...structuredClone(curMeta().ex || {}), x: 0, y: 0, z: 0, ry: 0, sd: 11, cond: 1 }; let r = { back: .03, top: .1 };
    try { decorVisual(o); o.g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o.g); r = { back: Math.max(0, -b.min.z), top: Math.max(.02, b.max.y) }; removeDecorVisual(o); } catch (_) {} boxes.set(k, r); } return boxes.get(k); }
function gameIcon(k, o) { const key = 'g:' + k; if (!propIcons.has(key)) { let u = ''; try { if (o.car) { const c = { x: 0, y: 0, z: 0, ry: 0, kind: o.kind, sd: 11 }; makeCar(c); scene.remove(c.g); o.g = c.g; } else { decorVisual(o); const g = o.g; removeDecorVisual(o); o.g = g; } const m = o.g; m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.userData.size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); u = renderIcon(m, 64).toDataURL(); } catch (_) {} propIcons.set(key, u); } return propIcons.get(key); }
const MOUNT_NOTE = { wall: 'on a wall', ceil: 'under a ceiling', surface: 'on a floor or table', floor: 'on the floor' };
function propEntries(m) { const out = [];
  for (const grp of PROP_GROUPS) { const L = Object.entries(GAME_PROPS).filter(([k, e]) => e.group === grp && m(e.name + ' ' + k + ' ' + grp)).map(([k, e]) => ({ k, label: e.name, icon: () => gameIcon(k, { type: e.type, ...structuredClone(e.ex || {}), x: 0, y: 0, z: 0, ry: 0, sd: 11, cond: 1 }),
      pick: () => { state.stProp.type = e.type; state.stProp.ck = k; pickItem('st_prop', 1); toast(`${e.name}: attack places it ${MOUNT_NOTE[e.mount]}`); } }));
    if (L.length) out.push({ head: grp, note: grp === 'Street' ? 'Attack places, place removes the nearest prop, ' + (isTouch ? '⟳' : 'R') + ' turns it. The inspector changes condition.' : '' }, ...L); }
  return out; }
// cars are real vehicles: 2-block colliders, searchable trunks; parts are loose decor
state.stCar = { kind: 'sedan', rot: 0, flip: false }; state.stVehPart = { tip: false };
function vehEntries(m) { const C = state.stCar, out = [];
  const cars = Object.entries(VEHICLES).filter(([k, v]) => m(v.name + ' car vehicle ' + k)).map(([k, v]) => ({ k: 'car_' + k, label: v.name, icon: () => gameIcon('car_' + k, { car: true, kind: k }), pick: () => { C.kind = k; pickItem('st_car', 1); toast(`${v.name}: attack the ground to park it · ${isTouch ? '⟳' : 'R'} turns it · place removes a car`); } }));
  if (cars.length) out.push({ head: 'Vehicles', note: 'Full-size vehicles you can bump into and search the trunk of. Attack the ground to park, place removes the car you aim at.', opts: () => `<button data-vf="1" class="${C.flip ? 'on' : ''}">Upside down</button>`, wire: r => { r.querySelector('[data-vf]').onclick = () => { C.flip = !C.flip; fillGrid(); }; } }, ...cars);
  const parts = Object.entries(VEH_PARTS).filter(([k, n]) => m(n + ' vehicle part ' + k)).map(([k, n]) => ({ k: 'vp_' + k, label: n, icon: () => gameIcon('vp_' + k, { type: 'veh', kind: k, x: 0, y: 0, z: 0, ry: 0, sd: 11 }), pick: () => { const ck = 'veh_' + k; GAME_PROPS[ck] = { name: n, mount: 'floor', group: 'Vehicles', type: 'veh', ex: { kind: k, ...(state.stVehPart.tip && (k === 'moto' || k === 'bike') ? { tip: true } : {}) } }; boxes.delete(ck); state.stProp.type = 'veh'; state.stProp.ck = ck; pickItem('st_prop', 1); } }));
  if (parts.length) out.push({ head: 'Bikes and parts', note: 'Placed like props.', opts: () => `<button data-vt="1" class="${state.stVehPart.tip ? 'on' : ''}">Lying on its side</button>`, wire: r => { r.querySelector('[data-vt]').onclick = () => { state.stVehPart.tip = !state.stVehPart.tip; fillGrid(); }; } }, ...parts);
  return out; }
function carSpot() { aim(); const h = Wd.raycast(eyeV, dirV, 14, id => id !== 0 && id !== B.collide && !DEF[id].plant); if (!h || h.ny !== 1) return null; const p = eyeV.clone().addScaledVector(dirV, h.dist), C = state.stCar, V = VEHICLES[C.kind] || {};
  return { x: Math.round(p.x * 4) / 4, y: h.y + 1, z: Math.round(p.z * 4) / 4, ry: Math.round(P.yaw / (Math.PI / 12)) * (Math.PI / 12) + C.rot * Math.PI / 180, kind: C.kind, ...(V.len ? { len: V.len } : {}), ...(C.flip ? { flip: true } : {}) }; }
let cpv = null, cpvSig = '';
function updateCarPreview() { const on = state.studio && state.playing && cur()?.k === 'st_car' && !P.carry, sp = on ? carSpot() : null;
  if (!sp) { if (cpv && cpv.g) cpv.g.visible = false; return; } const sig = sp.kind + (sp.flip ? 'f' : '');
  if (!cpv || cpvSig !== sig) { if (cpv && cpv.g) scene.remove(cpv.g); cpv = { ...sp, sd: 11 }; makeCar(cpv); cpvSig = sig; cpv.g.traverse(q => { if (q.material) { q.material = (Array.isArray(q.material) ? q.material : [q.material]).map(x => { x = x.clone(); x.transparent = true; x.opacity = .45; return x; }); if (q.material.length === 1) q.material = q.material[0]; } q.castShadow = false; }); }
  const free = carCells(sp, Wd.GY).every(([x, y, z]) => !Wd.inb(x, y, z) || [0, B.plant].includes(Wd.get(x, y, z)));
  cpv.g.visible = true; cpv.g.position.set(sp.x, sp.y, sp.z); cpv.g.rotation.y = sp.ry; cpv.g.traverse(q => { if (q.material && q.material.color && q.material.emissive) q.material.emissive.setHex(free ? 0 : 0x551111); }); }
function placeCar() { const sp = carSpot(); if (!sp) { toast('Aim at the ground to park it'); return; }
  const cells = carCells(sp, Wd.GY); if (!cells.every(([x, y, z]) => Wd.inb(x, y, z) && [0, B.plant].includes(Wd.get(x, y, z)))) { toast('Not enough room here'); return; }
  const c = { ...sp, sd: (Math.random() * 1e6) | 0 }; Wd.cars.push(c); for (const [x, y, z] of cells) setBlock(x, y, z, B.collide); makeCar(c); sfx.place(); }
function nearCar(maxD = 4.5) { aim(); const h = Wd.raycast(eyeV, dirV, 14); if (!h) return null; const p = eyeV.clone().addScaledVector(dirV, h.dist); let best = null, bd = maxD;
  for (const c of Wd.cars) { if (c.gone || c === cpv) continue; const d = Math.hypot(c.x - p.x, c.z - p.z) + Math.abs((c.y ?? Wd.GY + 1) - p.y) * .3; if (d < bd) { bd = d; best = c; } } return best; }
function removeCar() { const c = nearCar(); if (!c) { toast('Aim at a vehicle to remove it'); return; } for (const [x, y, z] of carCells(c, Wd.GY)) if (Wd.inb(x, y, z) && Wd.get(x, y, z) === B.collide) setBlock(x, y, z, 0); if (c.g) scene.remove(c.g); c.gone = true; sfx.click(); }
{ const pa = hooks.toolAttack, pp = hooks.toolPlace, pr = hooks.toolRotate;
  hooks.toolAttack = (k, pressed, dt) => { if (state.studio && k === 'st_car') { if (pressed) placeCar(); return true; } return pa(k, pressed, dt); };
  hooks.toolPlace = k => { if (state.studio && k === 'st_car') { removeCar(); return true; } return pp(k); };
  hooks.toolRotate = () => { if (state.studio && cur()?.k === 'st_car') { state.stCar.rot = (state.stCar.rot + 15) % 360; toast('Turned ' + state.stCar.rot + '°'); return true; } return pr ? pr() : false; }; }

// ---------- inspector: aim at anything you placed to see it and change it ----------
function inspectTarget() { aim(); const h = Wd.raycast(eyeV, dirV, 9, id => id !== 0 && id !== B.collide && !DEF[id].plant); if (!h) return null; const p = eyeV.clone().addScaledVector(dirV, h.dist);
  if (h.id === B.furn) { const o = nearDecor(p, q => q !== ppv && q !== pv && q.type !== 'decal' && q.type !== 'light', .75); if (o) return { kind: 'decor', o }; // a body or prop on the furniture wins; aim lower for the furniture itself
    const f = furnAt(h.x, h.y, h.z); if (f) return { kind: 'furn', f }; }
  if (h.id === B.doorC || h.id === B.doorO) { const d = doorAt(h.x, h.y, h.z); if (d) return { kind: 'door', d }; }
  const mk = MK.rayMarker(eyeV, dirV, h.dist + .3) || MK.nearMarker(p, .5); if (mk) return { kind: 'marker', m: mk };
  const o = nearDecor(p, q => q !== ppv && q !== pv, 1.2); if (o) return { kind: 'decor', o }; return { kind: 'block', h }; }
function inspect() { const t = inspectTarget(); if (!t) { toast('Aim at something'); return; } if (t.kind === 'furn') { openActions(t.f); return; } showInsp(t); }
const DSTATES = ['closed', 'open', 'locked', 'boarded', 'hanging'];
function showInsp(t) { const el = $('stInsp'); const close = () => { el.classList.remove('show'); }; let title = '', info = '', btns = [];
  if (t.kind === 'door') { const d = t.d, cur2 = d.locked ? 'locked' : d.state; title = (HOSP_DOORS[d.style] || d.style + ' door'); info = `State: ${cur2} · at ${d.x}, ${d.y}, ${d.z}`;
    btns = [['Next state', () => { const n = DSTATES[(DSTATES.indexOf(cur2) + 1) % DSTATES.length]; d.locked = n === 'locked'; d.state = n === 'locked' ? 'closed' : n; const id = d.state === 'open' || d.state === 'hanging' ? B.doorO : B.doorC; setBlock(d.x, d.y, d.z, id); setBlock(d.x, d.y + 1, d.z, id); doorVisual(d); showInsp(t); }],
      ['Swap hinge side', () => { d.b = d.b ? 0 : Math.PI; doorVisual(d); }], ['Opens the other way', () => { d.sIn = -d.sIn; doorVisual(d); }], ['Remove', () => { for (const q of [d, d.pair].filter(Boolean)) { doorMap.delete(dKey(q.x, q.y, q.z)); doorMap.delete(dKey(q.x, q.y + 1, q.z)); setBlock(q.x, q.y, q.z, 0); setBlock(q.x, q.y + 1, q.z, 0); if (q.g) scene.remove(q.g); q.state = 'gone'; } close(); }]]; }
  else if (t.kind === 'decor') { const o = t.o, M = META(o.type), L = HOSP_PROPS[o.type]?.looks; title = o.type === 'light' ? (LIGHT_KINDS[o.kind]?.name || 'Light') : o.type === 'decal' ? 'Decal: ' + (DECAL_LABEL[o.kind] || o.kind) : o.type === 'remains' ? (REMAINS_KINDS[o.kind] || 'Remains') : o.type === 'veh' ? (VEH_PARTS[o.kind] || 'Vehicle part') : o.type === 'sign' ? (GAME_PROPS['sign' + o.kind]?.name || 'Sign') : (PROP_NAME[o.type] && !HOSP_PROPS[o.type] ? PROP_NAME[o.type] : M.name); info = `At ${o.x.toFixed(2)}, ${o.y.toFixed(2)}, ${o.z.toFixed(2)}${L ? ' · look: ' + L[((o.v ?? 0) % L.length + L.length) % L.length] : ''}${o.type === 'light' ? ' · ' + o.mode : ''}`;
    const redraw = () => { const sol = HOSP_PROPS[o.type]?.solid || HOSP_PROPS[o.type]?.cellsFn; if (sol) clearSolid(o); decorVisual(o); if (sol) setSolid(o); showInsp(t); }; btns = [['Turn 15°', () => { o.ry = (o.ry || 0) + Math.PI / 12; redraw(); }], ['Turn 90°', () => { o.ry = (o.ry || 0) + Math.PI / 2; redraw(); }]];
    if (L && L.length > 1) btns.push(['Change look', () => { o.v = ((o.v ?? -1) + 1) % L.length; delete o.text; redraw(); }]);
    if (HOSP_PROPS[o.type]?.text) btns.push(['Edit sign text', () => { const cur3 = o.text || L[((o.v ?? 0) % L.length + L.length) % L.length]; const a = prompt(o.type === 'dirsign' ? 'Directory lines, separated by |' : 'Sign text (< or > for an arrow)', cur3); if (a !== null) { o.text = a.slice(0, 400); redraw(); } }]); if (o.type !== 'decal' && o.type !== 'remains' && !BONES[o.type]) { info += ' · ' + COND_NAME[o.cond ?? 2].toLowerCase(); btns.push(['Condition', () => { o.cond = ((o.cond ?? 2) + 1) % 5; redraw(); }]); }
    if (o.type === 'letters') { info += ` · ${o.lh} m letters, ${(LETTER_STYLES[o.style] || LETTER_STYLES.metal)[0].toLowerCase()}`; btns.push(['Edit text', () => { const a = prompt('Lettering (| starts a new line, + adds a red cross)', o.text); if (a !== null && a.trim()) { o.text = a.slice(0, 80); redraw(); } }], ['Bigger', () => { o.lh = +Math.min(4, o.lh * 1.25).toFixed(2); redraw(); }], ['Smaller', () => { o.lh = +Math.max(.15, o.lh / 1.25).toFixed(2); redraw(); }], ['Style', () => { const K = Object.keys(LETTER_STYLES); o.style = K[(K.indexOf(o.style) + 1) % K.length]; redraw(); }]); }
    if (o.type === 'shaft') { info += ` · ${SHAFT_TONES[o.tone || 'auto'].toLowerCase()}, size ${o.s || 1}`; btns.push(['Tone', () => { const K2 = Object.keys(SHAFT_TONES); o.tone = K2[(K2.indexOf(o.tone || 'auto') + 1) % K2.length]; if (o.tone === 'auto') delete o.tone; redraw(); }],
      ['Bigger', () => { o.s = +Math.min(3, (o.s || 1) * 1.25).toFixed(2); redraw(); }], ['Smaller', () => { o.s = +Math.max(.4, (o.s || 1) / 1.25).toFixed(2); if (o.s === 1) delete o.s; redraw(); }]); }
    if (o.type === 'light') { info += ` · ${o.mode || 'on'}, ${(LIGHT_TINTS[o.tint || 'auto'] || LIGHT_TINTS.auto)[0].toLowerCase()}, ${(LIGHT_SIZES.find(z => z[0] === (o.size || 1)) || LIGHT_SIZES[1])[1].toLowerCase()} reach${o.beam === false ? ', no beam' : ''}`;
      btns.push(['Next state', () => { o.mode = LIGHT_MODES[(LIGHT_MODES.indexOf(o.mode || 'on') + 1) % LIGHT_MODES.length]; redraw(); }], ['Colour', () => { const K2 = Object.keys(LIGHT_TINTS); o.tint = K2[(K2.indexOf(o.tint || 'auto') + 1) % K2.length]; if (o.tint === 'auto') delete o.tint; redraw(); }],
        ['Reach', () => { const i = LIGHT_SIZES.findIndex(z => z[0] === (o.size || 1)); o.size = LIGHT_SIZES[(i + 1) % LIGHT_SIZES.length][0]; if (o.size === 1) delete o.size; redraw(); }], ['Beam', () => { if (o.beam === false) delete o.beam; else o.beam = false; redraw(); }]); }
    if (o.type === 'remains') { info += ` · ${REMAINS_OUTFITS[o.outfit] || ''}, ${(POSES[o.pose] || POSES.back).name.toLowerCase()}`; const nx = (L2, k) => { const K = Object.keys(L2); o[k] = K[(K.indexOf(o[k]) + 1) % K.length]; redraw(); };
      btns.push(['Next pose', () => nx(POSES, 'pose')], ['Clothing', () => nx(REMAINS_OUTFITS, 'outfit')], ['Skeleton / corpse', () => nx(REMAINS_KINDS, 'kind')]); }
    if (o.type === 'decal' && BLOOD_SET[o.kind]) { info += ' · ' + BLOOD_AGES[o.age ?? 1][0].toLowerCase(); btns.push(['Age', () => { o.age = ((o.age ?? 1) + 1) % BLOOD_AGES.length; redraw(); }]); }
    if (o.type === 'decal') btns.push(['Bigger', () => { o.w *= 1.2; o.h *= 1.2; redraw(); }], ['Smaller', () => { o.w /= 1.2; o.h /= 1.2; redraw(); }]);
    if (READABLE(o.type)) { const l = Wd.letters.find(q => Math.hypot(q.x - o.x, q.z - o.z) < .05 && Math.abs(q.y - o.y) < .05); if (l) { info += ` · "${l.title}"`; btns.push(['Edit text', () => { const a = prompt('Title', l.title); if (a !== null) l.title = a.slice(0, 80); const b = prompt('Text', l.text); if (b !== null) l.text = b.slice(0, 2000); showInsp(t); }]); } }
    if (o.text !== undefined && !HOSP_PROPS[o.type]) btns.push(['Edit sign text', () => { const a = prompt('Sign text', o.text); if (a !== null) { o.text = a.slice(0, 40); redraw(); } }]);
    btns.push(['Remove', () => { removeDecorObj(o); close(); }]); }
  else if (t.kind === 'marker') { const m = t.m, nx = (L2, k) => { const K = Array.isArray(L2) ? L2 : Object.keys(L2); m[k] = K[(K.indexOf(m[k]) + 1) % K.length]; showInsp(t); };
    title = MK.MARKER_KINDS[m.kind].name; info = `${MK.markerLabel(m)} · id ${m.id} · at ${m.x.toFixed(1)}, ${m.y.toFixed(1)}, ${m.z.toFixed(1)}`; btns = [['Turn 90°', () => { m.ry = (m.ry || 0) + Math.PI / 2; showInsp(t); }]];
    if (m.kind === 'infected') btns.push(['One more', () => { m.n = Math.min(12, (m.n || 1) + 1); showInsp(t); }], ['One fewer', () => { m.n = Math.max(1, (m.n || 1) - 1); showInsp(t); }], ['Clothing', () => nx(MK.ZOUTFITS, 'outfit')], ['Kind', () => nx(MK.ZKINDS, 'zt')]);
    if (m.kind === 'loot') btns.push(['Loot table', () => nx(MK.LOOT_SPOTS, 'loot')], ['More', () => { m.rolls = Math.min(8, (m.rolls || 2) + 1); showInsp(t); }], ['Less', () => { m.rolls = Math.max(1, (m.rolls || 2) - 1); showInsp(t); }]);
    if (m.kind === 'npc') btns.push(['Name', () => { const a = prompt('Name', m.name || ''); if (a !== null) { m.name = a.slice(0, 32) || 'Survivor'; showInsp(t); } }], ['Role', () => nx(MK.NPC_ROLES, 'role')], ['Faction', () => nx(MK.FACTIONS, 'fac')]);
    if (m.kind === 'story') btns.push(['Edit story id', () => { const a = prompt('Story id (letters, digits, _)', m.story || m.id); if (a !== null) { m.story = a.toLowerCase().replace(/[^a-z0-9_]+/g, '_').slice(0, 40); showInsp(t); } }]);
    btns.push(['Remove', () => { MK.removeMarker(m); close(); }]); }
  else { const id = Wd.get(t.h.x, t.h.y, t.h.z), w = Wd.getWear(t.h.x, t.h.y, t.h.z); title = DEF[id].label; info = `Block at ${t.h.x}, ${t.h.y}, ${t.h.z} · wear ${Wd.WEAR_LEVELS[(w ?? DEF[id].wl ?? 0) & 7]}${w === undefined ? ' (default)' : ''}`; btns = [['Take this block', () => { pickItem(id, 64); close(); }]]; }
  el.innerHTML = `<b>${esc(title)}</b><small>${esc(info)}</small><div class="stRow2"></div><button class="x" aria-label="Close">✕</button>`; const row = el.querySelector('.stRow2');
  for (const [n, f] of btns) { const b = document.createElement('button'); b.textContent = n; b.onclick = e => { e.stopPropagation(); f(); sfx.click(); }; row.appendChild(b); } el.querySelector('.x').onclick = close; el.classList.add('show'); }


// ---------- markers (DEV6): wake spot, infected spawns, loot spots, story points ----------
function markerSpot() { aim(); const h = Wd.raycast(eyeV, dirV, 9, id => id !== 0 && id !== B.collide && !DEF[id].plant); if (!h || h.ny !== 1) return null; const p = eyeV.clone().addScaledVector(dirV, h.dist);
  let y = h.y + 1; if (h.id === B.furn) return null; return { x: Math.round(p.x * 4) / 4, y, z: Math.round(p.z * 4) / 4, ry: Math.round((P.yaw) / (Math.PI / 2)) * (Math.PI / 2) }; }
function placeMarker() { const sp = markerSpot(); if (!sp) { toast('Aim at a floor for the marker'); return; } const m = MK.addMarker(sp); sfx.place(); toast(MK.markerLabel(m)); }
if (STUDIO) Object.assign(window.__bt, { placeMarker, MK, GAME_PROPS, carCells, saveProject, carSpot, placeCar, HOSP_PROPS });
// ---------- playtest: drop into the build as a survivor, then back exactly as it was ----------
let PT = null;
export function startPlaytest() { if (PT) return; closeOv('stOv'); toast('Saving the build first…'); saveProject(true);
  PT = { tpl: TW.capture([0, 0, 0, Wd.W - 1, Wd.H - 1, Wd.D - 1], { spawns: false }), pos: P.pos.clone(), yaw: P.yaw, pitch: P.pitch, slots: slots.map(s => s && { ...s }), set: { fly: state.fly, noclip: state.noclip, enemies: state.enemies, frozen: state.timeFrozen, clock: state.clock, cut: state.cutY } };
  state.playtest = true; state.fly = state.noclip = false; state.timeFrozen = false; BT.setFloorView(null); P.vel.set(0, 0, 0); P.hp = 100; P.food = P.water = P.sleep = 80;
  for (let i = 0; i < slots.length; i++) slots[i] = null; const kit = [['hatchet', 1], ['pistol', 1], ['bandage', 3], ['beans', 2], ['water', 2], ['flashlight', 1]]; kit.forEach(([k, n], i) => { if (ITEMS[k]) slots[i] = { k, n }; }); P.am.ammo = Math.max(P.am.ammo || 0, 36); P.mags.pistol = 12;
  const RM = MK.runMarkers(); if (RM.start) { P.pos.set(RM.start.x, RM.start.y + .05, RM.start.z); P.yaw = (RM.start.ry || 0); P.pitch = 0; } PT.markers = RM;
  state.sel = 0; drawHotbar(); document.body.classList.add('playtest'); drawStudioBar(); toast('Playtest: you can be hurt and get hungry.' + (RM.infected ? ` ${RM.infected} infected from markers.` : '') + (RM.loot ? ` ${RM.loot} loot items dropped.` : '') + (RM.skipped ? ' (Infected markers above the ground floor wait for now.)' : '') + ' Stop brings everything back as it was'); }
export function stopPlaytest(why) { if (!PT) return; const S2 = PT; PT = null; state.playtest = false; for (const z of zombies) { if (z.g && z.g.parent) z.g.parent.remove(z.g); } zombies.length = 0;
  TW.stamp(S2.tpl, 0, 0, 0, { air: 'clear' }); P.pos.copy(S2.pos); P.yaw = S2.yaw; P.pitch = S2.pitch; P.vel.set(0, 0, 0); S2.slots.forEach((s, i) => slots[i] = s); drawHotbar();
  state.fly = S2.set.fly; state.noclip = S2.set.noclip; state.enemies = S2.set.enemies; state.timeFrozen = S2.set.frozen; state.clock = S2.set.clock; applyTime(); if (S2.set.cut != null) BT.setFloorView(S2.set.cut);
  P.hp = 100; document.body.classList.remove('playtest'); drawStudioBar(); toast(why || 'Back in the studio. Everything is as you left it'); }
export const playtesting = () => !!PT; hooks.playtesting = playtesting;
try { state.bright = !!localStorage.getItem('df_st_bright'); } catch (_) {}

const prevRot = hooks.toolRotate; hooks.toolRotate = () => { if (state.studio && cur()?.k === 'st_prop') { state.stProp.rot = (state.stProp.rot + 45) % 360; toast('Turned ' + state.stProp.rot + '°'); return true; } return prevRot(); };
if (STUDIO) { window.__bt.zlist = () => zombies.filter(z => !z.dead); window.__bt.startPlaytest = startPlaytest; window.__bt.stopPlaytest = stopPlaytest; window.__bt.placeProp = placeProp; window.__bt.setSolid = setSolid; window.__bt.removeDecorObj = removeDecorObj; window.__bt.inspect = inspect; window.__bt.decorVisual = decorVisual; }
