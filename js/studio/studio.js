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
import { iconURL } from '../ui/bag.js';
import { ITEMS, isBlock, itemLabel } from '../data/items.js';
import { P } from '../game/player.js';
import { furnVisual } from '../world/furniture.js';
import { toast } from '../ui/hud.js';
import { openOv, closeOv } from '../ui/overlays.js';
import { applyTime } from '../game/survival.js';
import { sfx } from '../core/audio.js';
const { B, DEF } = Wd;
const setRain = v => { state.rain = state.rainTgt = v; };

export const STUDIO = Wd.BOOT; // the open project's boot settings, or null in normal play
export const PRESETS = [
  { k: 'room', name: 'Room', W: 32, H: 48, D: 32, GY: 16, note: '32 × 32 m · 31 m tall · 16 m below ground' },
  { k: 'building', name: 'Building', W: 64, H: 96, D: 64, GY: 32, note: '64 × 64 m · 63 m tall · 32 m below ground' },
  { k: 'large', name: 'Large', W: 128, H: 128, D: 128, GY: 32, note: '128 × 128 m · 95 m tall · 32 m below ground' },
  { k: 'huge', name: 'Huge', W: 256, H: 128, D: 256, GY: 32, note: '256 × 256 m · slow on phones' }];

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
  const pr = { id: newId(), name: name.trim().slice(0, 40) || 'Untitled', preset: p.k, W: p.W, H: p.H, D: p.D, GY: p.GY, ground, created: Date.now(), t: Date.now(), bytes: 0 }; L.push(pr); saveList(L); return pr; }
export function openProject(pr) { sessionStorage.setItem('df_boot', JSON.stringify({ mode: 'studio', id: pr.id, name: pr.name, W: pr.W, H: pr.H, D: pr.D, GY: pr.GY, ground: pr.ground || 'grass' })); location.reload(); }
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
export async function saveProject(quiet) { if (!STUDIO || saving) return false; saving = true; let ok = false;
  try { const tpl = TW.capture([0, 0, 0, Wd.W - 1, Wd.H - 1, Wd.D - 1], { id: 'proj_' + slug(STUDIO.name), name: STUDIO.name, category: 'studio_project', spawns: false }); tpl.ground = Wd.GY;
    const data = { tpl, player: { x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw, pitch: P.pitch }, set: { clock: state.clock, freeze: !!state.timeFrozen, fly: !!state.fly, noclip: !!state.noclip, speed: state.flySpeed, enemies: !!state.enemies }, slots: slots.map(s => s ? [R.itemToName(s.k), s.n] : null), t: Date.now() };
    await putData(STUDIO.id, data); const L = listProjects(), p = L.find(q => q.id === STUDIO.id); if (p) { p.t = data.t; p.bytes = JSON.stringify(tpl).length; saveList(L); }
    lastSave = performance.now(); ok = true; } catch (e) { console.warn('studio save', e); }
  saving = false; if (!quiet) toast(ok ? 'Project saved' : 'Could not save the project'); return ok; }

export async function studioBoot() { state.studio = true; state.enemies = false; state.fly = false; state.noclip = false; state.flySpeed = 1; state.timeFrozen = true; state.clock = 13 * 60;
  document.body.classList.add('studio'); $('stName').textContent = STUDIO.name;
  let d = null; try { d = await getData(STUDIO.id); } catch (_) {}
  if (d && d.tpl) { const r = TW.stamp(d.tpl, 0, 0, 0, { air: 'clear' }); if (r.warnings.length) toast(r.warnings.length + ' unknown pieces were skipped'); }
  for (let i = 0; i < slots.length; i++) slots[i] = null;
  if (d && d.slots) d.slots.forEach((s, i) => { if (s) { const k = R.itemFromName(s[0]); if (k !== null) slots[i] = { k, n: s[1] }; } });
  else { const starter = ['brick', 'concrete', 'plaster', 'wallpaper', 'tile', 'glass', 'planks', 'window', 'doorC']; starter.forEach((n, i) => { if (B[n] !== undefined && n !== 'doorC') slots[i] = { k: B[n], n: 64 }; }); }
  if (d && d.player) { P.pos.set(d.player.x, d.player.y, d.player.z); P.yaw = d.player.yaw; P.pitch = d.player.pitch; }
  if (d && d.set) { state.clock = d.set.clock ?? state.clock; state.timeFrozen = d.set.freeze ?? true; state.fly = !!d.set.fly; state.noclip = !!d.set.noclip; state.flySpeed = d.set.speed || 1; state.enemies = !!d.set.enemies; }
  drawHotbar(); applyTime(); drawStudioBar(); setInterval(() => { if (state.playing && performance.now() - lastSave > (Wd.W > 128 ? 120000 : 60000)) saveProject(true); }, 10000);
  addEventListener('beforeunload', () => { /* best effort: the page may close before IndexedDB finishes */ });
  hooks.startGame(); toast(isTouch ? 'Developer Studio · ☰ opens the library and tools' : 'Developer Studio · B library · G fly · N noclip · ☰ tools'); }

// studio bar: name, position, quick toggles
function drawStudioBar() { $('stFly').classList.toggle('on', !!state.fly); $('stClip').classList.toggle('on', !!state.noclip); $('stSpd').textContent = '×' + (state.flySpeed || 1); }
export function toggleFly(v = !state.fly) { state.fly = v; if (!v) state.noclip = false; P.vel.set(0, 0, 0); drawStudioBar(); toast(v ? 'Flying · Space up, C down' : 'Walking'); }
export function toggleClip() { state.noclip = !state.noclip; if (state.noclip) state.fly = true; drawStudioBar(); toast(state.noclip ? 'Noclip on: fly through walls' : 'Noclip off'); }
function cycleSpeed() { const S = [1, 2, 4, 8, .5]; state.flySpeed = S[(S.indexOf(state.flySpeed || 1) + 1) % S.length]; drawStudioBar(); }
let coordT = 0;
export function studioTick(dt) { if (!state.studio) return; P.hp = 100; P.food = P.water = P.sleep = 100; P.hurtT = 0;
  if ((coordT -= dt) <= 0) { coordT = .2; $('stPos').textContent = `${Math.floor(P.pos.x)}, ${Math.floor(P.pos.y)}, ${Math.floor(P.pos.z)}`; } }
if (STUDIO) {
  $('stFly').onclick = () => toggleFly(); $('stClip').onclick = toggleClip; $('stSpd').onclick = cycleSpeed; $('stMenu').onclick = () => openTools('library'); $('stSave').onclick = () => saveProject();
  addEventListener('keydown', e => { if (!state.studio || !state.playing || (e.target && e.target.tagName === 'INPUT')) return;
    if (e.code === 'KeyG') toggleFly(); if (e.code === 'KeyN') toggleClip(); if (e.code === 'KeyB') { if ($('stOv').classList.contains('show')) closeOv('stOv'); else openTools('library'); } });
  $('pQuit').textContent = 'Save and leave the studio'; $('pQuit').onclick = async () => { $('pQuit').disabled = true; $('pQuit').textContent = 'Saving…'; await saveProject(true); leaveStudio(true); };
  $('saveB').onclick = () => saveProject(); $('night').style.display = 'none'; $('pMp').style.display = 'none';
  $('stClose').onclick = () => closeOv('stOv');
}

// ---------- tools panel: library (creative inventory), world settings, project ----------
let tab = 'library', cat = 'blocks', query = '';
const furnIcons = new Map();
function furnIcon(t) { if (!furnIcons.has(t)) { let u = ''; try { const m = furnModel(t, 5, 1, true); m.userData.size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); u = renderIcon(m, 64).toDataURL(); } catch (_) {} furnIcons.set(t, u); } return furnIcons.get(t); }
const HIDE_BLOCKS = new Set(['air', 'doorC', 'doorO', 'bed', 'furn', 'collide']);
function libEntries() { const q = query.trim().toLowerCase(), m = s => !q || s.toLowerCase().includes(q);
  if (cat === 'blocks') return DEF.map((d, id) => ({ id, d })).filter(({ id, d }) => !HIDE_BLOCKS.has(d.name) && m(d.label + ' ' + d.name)).map(({ id, d }) => ({ k: id, label: d.label, icon: () => iconURL(id), pick: () => pickItem(id, 64) }));
  if (cat === 'furniture') return R.furnitureTypes().filter(t => m(Wd.FNAME[t][0] + ' ' + t)).map(t => ({ k: t, label: Wd.FNAME[t][0], icon: () => furnIcon(t), pick: () => spawnFurniture(t) }));
  return Object.keys(ITEMS).filter(k => m(ITEMS[k].label + ' ' + k)).map(k => ({ k, label: ITEMS[k].label, icon: () => iconURL(k), pick: () => pickItem(k, ITEMS[k].tool ? 1 : 10) })); }
function pickItem(k, n) { let i = state.sel; if (slots[i] && slots[i].k !== k) { const e = slots.findIndex((s, j) => j < 9 && !s); if (e >= 0) i = e; } slots[i] = { k, n }; state.sel = i; drawHotbar(); sfx.pickup(); toast(itemLabel(k) + ' in hand'); closeOv('stOv'); }
function spawnFurniture(t) { if (P.carry) { toast('Set down what you are carrying first'); return; }
  const f = { type: t, cells: [], ry: 0, x: P.pos.x, y: P.pos.y, z: P.pos.z, name: Wd.FNAME[t][0], box: !!Wd.FNAME[t][1], cond: 1, tilt: false, locked: false, idx: Wd.furniture.length };
  Wd.furniture.push(f); furnVisual(f); P.carry = f; closeOv('stOv'); toast(isTouch ? 'USE to set it down · ↻ to turn it' : 'E to set it down · R to turn it'); }
export function openTools(t) { tab = t || tab; drawTools(); openOv('stOv'); }
function drawTools() { document.querySelectorAll('#stTabs button').forEach(b => { b.classList.toggle('on', b.dataset.t === tab); b.onclick = () => { tab = b.dataset.t; drawTools(); }; });
  const body = $('stBody'); body.innerHTML = '';
  if (tab === 'library') { body.innerHTML = `<div class="stLibTop"><input id="stQ" placeholder="Search blocks, furniture, items" value="${esc(query)}" autocomplete="off"><div class="stCats">${[['blocks', 'Blocks'], ['furniture', 'Furniture'], ['items', 'Items']].map(([k, n]) => `<button data-c="${k}" class="${cat === k ? 'on' : ''}">${n}</button>`).join('')}</div></div><div class="stGrid" id="stGrid"></div><p class="spHint">Tap a block or item to put it in your hand (unlimited). Furniture goes straight into your hands to set down. Props, signs and lights come with the object tools.</p>`;
    body.querySelectorAll('.stCats button').forEach(b => b.onclick = () => { cat = b.dataset.c; drawTools(); });
    const q = $('stQ'); q.oninput = () => { query = q.value; fillGrid(); }; if (!isTouch) setTimeout(() => q.focus(), 30); fillGrid(); }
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
    $('stLeave').onclick = async () => { await saveProject(true); leaveStudio(true); }; } }
function fillGrid() { const g = $('stGrid'); g.innerHTML = ''; const E = libEntries(); if (!E.length) { g.innerHTML = '<div class="dEmpty">Nothing matches that search.</div>'; return; }
  for (const e of E) { const el = document.createElement('button'); el.className = 'stCell'; el.title = e.label; el.innerHTML = `<img alt=""><span>${esc(e.label)}</span>`; el.onclick = e.pick; g.appendChild(el);
    const img = el.querySelector('img'); requestAnimationFrame(() => { const u = e.icon(); if (u) img.src = u; }); } }
