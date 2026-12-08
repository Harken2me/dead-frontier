// Studio markers (DEV6) and saved templates (DEV7).
// Markers are named points stored in Wd.markers (kept by templates and project saves): where the player wakes, where infected
// spawn (outfit, type, how many), loot spots (which loot table, how many rolls) and story points (an id for quests later).
// They show as coloured posts with a label in the studio only. Playtest uses them: you start at the wake marker, infected
// spawn at theirs and loot spots drop their items on the floor.
// Templates: any selection saved under a name (IndexedDB, list in localStorage), placed again with the paste tool, exported as a file.
import * as THREE from 'three';
import * as Wd from '../world.js';
import * as T from '../world/template.js';
import * as TW from '../world/tplworld.js';
import { state } from '../core/state.js';
import { scene } from '../core/render.js';
import { LOOT, rollLoot } from '../game/containers.js';
import { makeZombie } from '../game/zombies.js';
import { addWItem } from '../game/worlditems.js';
import { REMAINS_OUTFITS } from '../world/remains.js';

export const MARKER_KINDS = { player_spawn: { name: 'Player wakes here', col: '#5cc46a' }, infected: { name: 'Infected spawn', col: '#d8483a' }, loot: { name: 'Loot spot', col: '#e8a83a' }, story: { name: 'Story point', col: '#5a9ae8' }, npc: { name: 'Person (NPC) spot', col: '#b07ae8' } };
// NPC spots: who stands here when people come to the game (no NPC system yet, so playtests skip them). Name, role and faction travel with templates.
export const NPC_ROLES = { survivor: 'Survivor', trader: 'Trader', medic: 'Medic', guard: 'Guard', quest: 'Quest giver', raider: 'Raider', hermit: 'Hermit' };
export const FACTIONS = { none: 'No faction', restoration: 'Restoration Authority', free: 'Free Territories', iron: 'Iron Union', shepherds: 'Shepherds', banner: 'Black Banner', ark: 'Ark Initiative', forgotten: 'The Forgotten' };
export const ZOUTFITS = { patient: 'Patient', nurse: 'Nurse', surgeon: 'Surgeon', doctor: 'Doctor', security: 'Security guard', civilian: 'Civilian' };
export const ZKINDS = { walker: 'Walker', runner: 'Runner', crawler: 'Crawler' };
// loot tables a loot spot can roll from (the hospital ones first)
export const LOOT_SPOTS = ['medshelf', 'drugcab', 'medcart', 'crashcart', 'supplyshelf', 'nstation', 'pharmcounter', 'bedcab', 'medcrate', 'home', 'food', 'tools', 'police'];
state.stMarker = { kind: 'infected', outfit: 'patient', zt: 'walker', n: 2, loot: 'medshelf', rolls: 2 };

export const markerLabel = m => m.kind === 'infected' ? `Infected ×${m.n || 1} · ${ZOUTFITS[m.outfit] || m.outfit} ${ZKINDS[m.zt] ? '· ' + ZKINDS[m.zt].toLowerCase() : ''}` : m.kind === 'loot' ? `Loot · ${m.loot} ×${m.rolls || 2}` : m.kind === 'story' ? `Story · ${m.story || m.id}` : m.kind === 'npc' ? `${m.name || 'Person'} · ${(NPC_ROLES[m.role] || 'Survivor').toLowerCase()}${m.fac && m.fac !== 'none' ? ' · ' + FACTIONS[m.fac] : ''}` : MARKER_KINDS[m.kind]?.name || m.kind;
let uid = 0; export function markerId(kind) { const used = new Set(Wd.markers.map(m => m.id)); let id; do id = kind + '_' + (++uid); while (used.has(id)); return id; }

// ---- visuals: post + base ring + label sprite (studio only, hidden in playtest) ----
const VIS = new Map();
function labelTex(text, col) { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 48; const c = cv.getContext('2d'); c.font = '600 22px Oswald, sans-serif';
  const w = Math.min(248, c.measureText(text).width + 22); c.fillStyle = 'rgba(16,12,10,.82)'; c.beginPath(); c.roundRect((256 - w) / 2, 4, w, 40, 8); c.fill(); c.strokeStyle = col; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#f2e6d2'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 128, 25, 236); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }
function build(m) { const K = MARKER_KINDS[m.kind] || MARKER_KINDS.story, col = new THREE.Color(K.col), g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .55, depthWrite: false });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.5, 8), mat); post.position.y = .75; g.add(post);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.28, .36, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .03; g.add(ring);
  const head = new THREE.Mesh(m.kind === 'player_spawn' ? new THREE.ConeGeometry(.14, .3, 12) : new THREE.OctahedronGeometry(.13), mat); head.position.y = 1.6; if (m.kind === 'player_spawn') { head.rotation.x = -Math.PI / 2; head.position.set(0, .3, -.34); } g.add(head); // spawn: arrow shows the way you face
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(markerLabel(m), K.col), depthTest: false, transparent: true })); sp.scale.set(1.6, .3, 1); sp.position.y = 1.95; sp.renderOrder = 5; g.add(sp);
  g.position.set(m.x, m.y, m.z); g.rotation.y = m.ry || 0; g.userData.sig = sigOf(m); scene.add(g); return g; }
const sigOf = m => [m.kind, m.x, m.y, m.z, m.ry, m.n, m.outfit, m.zt, m.loot, m.rolls, m.story, m.name, m.role, m.fac].join();
const disposeG = g => { scene.remove(g); g.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); };
export function syncMarkers() { const show = !!state.studio && !state.playtest, live = new Set(Wd.markers);
  for (const [m, g] of VIS) if (!live.has(m) || !show || g.userData.sig !== sigOf(m)) { disposeG(g); VIS.delete(m); }
  if (show) for (const m of Wd.markers) if (!VIS.has(m) && MARKER_KINDS[m.kind]) VIS.set(m, build(m)); }
export function nearMarker(p, maxD = 1.2) { let best = null, bd = maxD; for (const m of Wd.markers) { if (!MARKER_KINDS[m.kind]) continue; const d = Math.hypot(m.x - p.x, (m.y - p.y) * .5, m.z - p.z); if (d < bd) { bd = d; best = m; } } return best; }
// the marker post the view ray passes closest to (posts are 1.6 m tall, picked within 35 cm of their axis)
export function rayMarker(eye, dir, maxT = 9) { let best = null, bt = maxT; const hl = dir.x * dir.x + dir.z * dir.z; if (hl < 1e-6) return null;
  for (const m of Wd.markers) { if (!MARKER_KINDS[m.kind]) continue; const t = ((m.x - eye.x) * dir.x + (m.z - eye.z) * dir.z) / hl; if (t <= 0 || t > bt) continue;
    const px = eye.x + dir.x * t - m.x, pz = eye.z + dir.z * t - m.z, py = eye.y + dir.y * t; if (px * px + pz * pz < .35 * .35 && py > m.y - .2 && py < m.y + 2.1) { bt = t; best = m; } } return best; }
export function addMarker(sp) { const S = state.stMarker, m = { id: markerId(S.kind), kind: S.kind, x: sp.x, y: sp.y, z: sp.z, ry: sp.ry || 0 };
  if (S.kind === 'player_spawn') for (let i = Wd.markers.length - 1; i >= 0; i--) if (Wd.markers[i].kind === 'player_spawn') Wd.markers.splice(i, 1); // only one wake spot
  if (S.kind === 'infected') Object.assign(m, { outfit: S.outfit, zt: S.zt, n: S.n }); if (S.kind === 'loot') Object.assign(m, { loot: S.loot, rolls: S.rolls }); if (S.kind === 'npc') Object.assign(m, { name: 'Survivor', role: 'survivor', fac: 'none' });
  Wd.markers.push(m); return m; }
export function removeMarker(m) { const i = Wd.markers.indexOf(m); if (i >= 0) Wd.markers.splice(i, 1); }

// ---- playtest: act the markers out ----
export function runMarkers() { const out = { start: null, infected: 0, loot: 0, skipped: 0 };
  for (const m of Wd.markers) {
    if (m.kind === 'player_spawn') out.start = m;
    else if (m.kind === 'infected') { // any floor: they find the stairs to reach you
      for (let i = 0; i < (m.n || 1); i++) { const a = i * 2.4, r = i ? .7 : 0; makeZombie(m.x + Math.cos(a) * r, m.z + Math.sin(a) * r, ZKINDS[m.zt] ? m.zt : 'walker', { outfit: m.outfit, y: m.y }); out.infected++; } }
    else if (m.kind === 'loot' && LOOT[m.loot]) { for (const it of rollLoot(m.loot, m.rolls || 2)) { if (!it || !it.k) continue; addWItem(it.k, it.n || 1, m.x + (Math.random() - .5) * .5, m.y + .02, m.z + (Math.random() - .5) * .5, Math.random() * 6.28); out.loot++; } } }
  return out; }

// ---- saved templates ----
const TKEY = 'df_studio_templates';
export const listTemplates = () => { try { return JSON.parse(localStorage.getItem(TKEY) || '[]'); } catch (_) { return []; } };
const saveTList = L => localStorage.setItem(TKEY, JSON.stringify(L));
const tslug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'room';
export async function saveTemplate(box, name, putData) { const id = tslug(name) + '_' + Date.now().toString(36), t = TW.capture(box, { spawns: false, id, name: name.slice(0, 40), category: 'hospital' });
  await putData('tpl_' + id, t); const L = listTemplates(); L.unshift({ id, name: t.name, size: t.size, t: Date.now(), stats: T.stats(t) }); saveTList(L); return { id, t }; }
export async function loadTemplate(id, getData) { return getData('tpl_' + id); }
export async function deleteTemplate(id, delData) { await delData('tpl_' + id); saveTList(listTemplates().filter(e => e.id !== id)); }
export function renameTemplate(id, name) { const L = listTemplates(), e = L.find(q => q.id === id); if (e) { e.name = name.slice(0, 40); saveTList(L); } }
export async function importTemplate(text, putData) { const t = JSON.parse(text); const v = T.validate(t); if (v.errors && v.errors.length) throw new Error(v.errors[0]); if (v.errs && v.errs.length) throw new Error(v.errs[0]);
  const id = tslug(t.name || t.id) + '_' + Date.now().toString(36); t.id = id; await putData('tpl_' + id, t); const L = listTemplates(); L.unshift({ id, name: (t.name || id).slice(0, 40), size: t.size, t: Date.now(), stats: T.stats(t) }); saveTList(L); return id; }
export { REMAINS_OUTFITS };
