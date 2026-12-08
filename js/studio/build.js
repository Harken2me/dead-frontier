// Developer Studio build tools (DEV4): box selection, fill, replace, walls, floor, ceiling, hollow room,
// copy, cut, paste (turn and mirror), undo and redo, and the floor view that hides everything above a chosen height.
// Every bulk change snapshots the box first with the template capture, so undo restores blocks, wear, block states,
// furniture, decor, lights, doors and items exactly. Single blocks placed or broken by hand are undoable too.
import * as THREE from 'three';
import * as Wd from '../world.js';
import * as TW from '../world/tplworld.js';
import { state, hooks } from '../core/state.js';
import { scene, markDirty, renderer } from '../core/render.js';
import { aim, eyeV, dirV } from '../game/interact.js';
import { cur } from '../game/inventory.js';
import { isBlock } from '../data/items.js';
import { toast } from '../ui/hud.js';
import { sfx } from '../core/audio.js';
const { B, DEF } = Wd;

export const SEL = state.stSel = { a: null, b: null, mode: 'select', rot: 0, mirror: false, keepAir: false, clip: null,
  mat: { main: B.plaster, floor: B.tile, ceil: B.ceilTile } };
const OBJ_BLOCKS = new Set([B.furn, B.doorC, B.doorO, B.bed, B.collide]);
export const selBox = () => { const { a, b } = SEL; if (!a || !b) return null; return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])]; };
export const boxSize = bx => [bx[3] - bx[0] + 1, bx[4] - bx[1] + 1, bx[5] - bx[2] + 1];
const clampBox = bx => [Math.max(0, bx[0]), Math.max(0, bx[1]), Math.max(0, bx[2]), Math.min(Wd.W - 1, bx[3]), Math.min(Wd.H - 1, bx[4]), Math.min(Wd.D - 1, bx[5])];
const vol = bx => { const s = boxSize(bx); return s[0] * s[1] * s[2]; };
const MAX_VOL = 1500000;

// ---------- aiming: the block you look at, or a point in the air in front of you when nothing is in reach ----------
export function aimCell(face = false) { aim(); const h = Wd.raycast(eyeV, dirV, 24, id => id !== 0 && id !== B.collide && !DEF[id].plant);
  if (h) return face ? [h.x + h.nx, h.y + h.ny, h.z + h.nz] : [h.x, h.y, h.z];
  const p = eyeV.clone().addScaledVector(dirV, 5); return [Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)]; }

// ---------- selection visuals: amber box (see-through), corner A marked ----------
const lineMat = new THREE.LineBasicMaterial({ color: 0xffb648, depthTest: false, transparent: true, opacity: .95 });
const fillMat = new THREE.MeshBasicMaterial({ color: 0xffb648, transparent: true, opacity: .08, depthWrite: false });
const pasteLine = new THREE.LineBasicMaterial({ color: 0x7fd4ff, depthTest: false, transparent: true, opacity: .95 });
const pasteFill = new THREE.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: .1, depthWrite: false });
const unitEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), unitBox = new THREE.BoxGeometry(1, 1, 1);
function boxGroup(lm, fm) { const g = new THREE.Group(), l = new THREE.LineSegments(unitEdges, lm), f = new THREE.Mesh(unitBox, fm); l.renderOrder = 9; g.add(l, f); g.visible = false; scene.add(g); return g; }
const selG = boxGroup(lineMat, fillMat), pasteG = boxGroup(pasteLine, pasteFill);
const cornerG = new THREE.LineSegments(unitEdges, new THREE.LineBasicMaterial({ color: 0xff6a3a, depthTest: false })); cornerG.renderOrder = 10; cornerG.visible = false; scene.add(cornerG);
const fit = (g, bx) => { const s = boxSize(bx); g.scale.set(s[0] + .04, s[1] + .04, s[2] + .04); g.position.set(bx[0] + s[0] / 2, bx[1] + s[1] / 2, bx[2] + s[2] / 2); };
let pasteAt = null;
export function buildTick() { const k = cur()?.k, holding = state.studio && state.playing && k === 'st_select';
  const bx = selBox(); selG.visible = !!bx && state.studio; if (bx) fit(selG, bx);
  cornerG.visible = !!SEL.a && !SEL.b && holding; if (cornerG.visible) { cornerG.position.set(SEL.a[0] + .5, SEL.a[1] + .5, SEL.a[2] + .5); cornerG.scale.setScalar(1.06); }
  pasteG.visible = false; pasteAt = null;
  if (holding && SEL.mode === 'paste' && SEL.clip) { const c = aimCell(true), s = clipSize(); pasteAt = c; fit(pasteG, [c[0], c[1], c[2], c[0] + s[0] - 1, c[1] + s[1] - 1, c[2] + s[2] - 1]); pasteG.visible = true; }
  if (holding && (hudT -= 1 / 30) <= 0) { hudT = .25; selHud(); } else if (!holding && hudEl && hudEl.style.display !== 'none') hudEl.style.display = 'none'; }
let hudT = 0, hudEl = null;
function selHud() { hudEl = hudEl || document.getElementById('stSelHud'); if (!hudEl) return; hudEl.style.display = 'block'; const bx = selBox();
  hudEl.textContent = SEL.mode === 'paste' ? `Paste ${clipSize().join(' × ')} · turned ${SEL.rot * 90}°${SEL.mirror ? ' · mirrored' : ''} · attack pastes, place cancels`
    : bx ? `Selection ${boxSize(bx).join(' × ')} (${vol(bx)} blocks) · attack = corner A, place = corner B` : SEL.a ? 'Corner A set · place sets corner B' : 'Attack sets corner A · place sets corner B'; }
const clipSize = () => { const s = SEL.clip.size; return SEL.rot % 2 ? [s[2], s[1], s[0]] : [s[0], s[1], s[2]]; };

// ---------- undo / redo ----------
const UNDO = [], REDO = [], MAX_UNDO = 40;
// grow a box so furniture that pokes out of it is captured whole (clearBox removes any piece it touches)
function grow(bx) { let [x0, y0, z0, x1, y1, z1] = bx; const inB = (x, y, z) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1;
  for (const f of Wd.furniture) if (!f.gone && f.cells.some(([x, y, z]) => inB(x, y, z))) for (const [x, y, z] of f.cells) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z); x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z); }
  for (const d of Wd.doors) if (d.state !== 'gone' && (inB(d.x, d.y, d.z) || inB(d.x, d.y + 1, d.z))) { y0 = Math.min(y0, d.y); y1 = Math.max(y1, d.y + 1); }
  return clampBox([x0, y0, z0, x1, y1, z1]); }
const snap = bx => ({ kind: 'box', box: bx, tpl: TW.capture(bx, { spawns: false }) });
function restore(s) { TW.stamp(s.tpl, s.box[0], s.box[1], s.box[2], { air: 'clear' }); }
function pushUndo(e) { UNDO.push(e); if (UNDO.length > MAX_UNDO) UNDO.shift(); REDO.length = 0; }
// run a bulk change on a box with an undo snapshot taken first
function withUndo(bx0, label, fn) { const bx = grow(clampBox(bx0)); if (vol(bx) > MAX_VOL) { toast('That box is too big to change at once'); return false; }
  const before = snap(bx); bulk = true; try { fn(); } finally { bulk = false; } before.label = label; pushUndo(before); remesh(bx); return true; }
let bulk = false, cellGroup = null;
// single blocks placed or broken by hand: recorded cell by cell, grouped per action
hooks.preCell = (x, y, z) => { if (!state.studio || bulk || undoing) return; const now = performance.now();
  if (!cellGroup || now - cellGroup.t > 120) { cellGroup = { kind: 'cells', cells: [], t: now, label: 'block edit' }; pushUndo(cellGroup); }
  if (OBJ_BLOCKS.has(Wd.get(x, y, z)) || cellGroup.cells.some(c => c[0] === x && c[1] === y && c[2] === z)) return;
  cellGroup.cells.push([x, y, z, Wd.get(x, y, z), Wd.getState(x, y, z), Wd.getWear(x, y, z)]); cellGroup.t = now; };
let undoing = false;
function swapCells(e) { const now = e.cells.map(([x, y, z]) => [x, y, z, Wd.get(x, y, z), Wd.getState(x, y, z), Wd.getWear(x, y, z)]);
  for (const [x, y, z, id, st, w] of e.cells) { if (OBJ_BLOCKS.has(Wd.get(x, y, z))) continue; Wd.set(x, y, z, id); Wd.setState(x, y, z, st); Wd.setWear(x, y, z, w); markDirty(x, z); if (hooks.cell) hooks.cell(x, y, z); }
  return { ...e, cells: now }; }
function step(from, to, word) { const e = from.pop(); if (!e) { toast(word === 'Undo' ? 'Nothing to undo' : 'Nothing to redo'); return; } undoing = true; cellGroup = null;
  try { if (e.kind === 'cells') to.push(swapCells(e)); else { const cur2 = snap(e.box); cur2.label = e.label; restore(e); to.push(cur2); } } finally { undoing = false; }
  sfx.click(); toast(`${word}: ${e.label}`); }
export const undo = () => step(UNDO, REDO, 'Undo'), redo = () => step(REDO, UNDO, 'Redo');
export const undoCount = () => [UNDO.length, REDO.length];
function remesh(bx) { for (let z = bx[2]; z <= bx[5]; z += 4) for (let x = bx[0]; x <= bx[3]; x += 4) markDirty(x, z); markDirty(bx[3], bx[5]); markDirty(bx[0], bx[5]); markDirty(bx[3], bx[2]);
  for (let z = bx[2]; z <= bx[5]; z++) { markDirty(bx[0], z); markDirty(bx[3], z); } for (let x = bx[0]; x <= bx[3]; x++) { markDirty(x, bx[2]); markDirty(x, bx[5]); } }

// ---------- operations ----------
const needSel = () => { const bx = selBox(); if (!bx) toast('Select a box first: hold the selection tool, attack for corner A, place for corner B'); return bx; };
const setCell = (x, y, z, id) => { const o = Wd.get(x, y, z); if (OBJ_BLOCKS.has(o)) return; Wd.set(x, y, z, id); Wd.setState(x, y, z, 0); Wd.setWear(x, y, z, -1); };
const name = id => DEF[id].label.toLowerCase();
export function fill(id = SEL.mat.main) { const bx = needSel(); if (!bx) return; withUndo(bx, 'fill', () => { for (let y = bx[1]; y <= bx[4]; y++) for (let z = bx[2]; z <= bx[5]; z++) for (let x = bx[0]; x <= bx[3]; x++) setCell(x, y, z, id); }); sfx.place(); toast(`Filled ${vol(bx)} blocks with ${name(id)}`); }
export function replace(from, to = SEL.mat.main) { const bx = needSel(); if (!bx) return; if (from === undefined) { const c = aimCell(); from = Wd.get(...c); }
  if (from === to) { toast('That is already ' + name(to)); return; } let n = 0;
  withUndo(bx, 'replace', () => { for (let y = bx[1]; y <= bx[4]; y++) for (let z = bx[2]; z <= bx[5]; z++) for (let x = bx[0]; x <= bx[3]; x++) if (Wd.get(x, y, z) === from) { setCell(x, y, z, to); n++; } });
  sfx.place(); toast(`Replaced ${n} ${name(from)} with ${name(to)}`); }
export function clearSel() { const bx = needSel(); if (!bx) return; withUndo(bx, 'clear', () => TW.clearBox(bx)); sfx.click(); toast(`Cleared ${vol(bx)} blocks and everything in them`); }
// walls: the outer ring of the box on every layer; floor / ceiling: its bottom / top layer; room: all of them, inside emptied
function shell(bx, o) { const [x0, y0, z0, x1, y1, z1] = bx;
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const edge = x === x0 || x === x1 || z === z0 || z === z1;
    // walls run the full height (a thin ceiling tile at the edge would leave a gap under it); the ceiling fills the inside
    if (o.floor && y === y0) setCell(x, y, z, SEL.mat.floor); else if (o.walls && edge) setCell(x, y, z, SEL.mat.main); else if (o.ceil && y === y1) setCell(x, y, z, SEL.mat.ceil);
    else if (o.hollow && !edge && y > y0 && y < y1) setCell(x, y, z, 0); } }
export function walls() { const bx = needSel(); if (!bx) return; withUndo(bx, 'walls', () => shell(bx, { walls: true })); sfx.place(); toast('Walls of ' + name(SEL.mat.main)); }
export function floor() { const bx = needSel(); if (!bx) return; withUndo(bx, 'floor', () => shell(bx, { floor: true })); sfx.place(); toast('Floor of ' + name(SEL.mat.floor)); }
export function ceiling() { const bx = needSel(); if (!bx) return; withUndo(bx, 'ceiling', () => shell(bx, { ceil: true })); sfx.place(); toast('Ceiling of ' + name(SEL.mat.ceil)); }
export function room() { const bx = needSel(); if (!bx) return; const s = boxSize(bx); if (s[0] < 3 || s[2] < 3 || s[1] < 3) { toast('A room needs a box at least 3 × 3 × 3'); return; }
  withUndo(bx, 'room', () => shell(bx, { walls: true, floor: true, ceil: true, hollow: true })); sfx.place(); toast(`Room ${s[0] - 2} × ${s[2] - 2} m inside, ${s[1] - 2} m tall`); }
export function copy(cut = false) { const bx = needSel(); if (!bx) return; if (vol(bx) > MAX_VOL) { toast('That box is too big to copy'); return; }
  SEL.clip = TW.capture(bx, { spawns: false }); SEL.rot = 0; SEL.mirror = false; if (cut) withUndo(bx, 'cut', () => TW.clearBox(bx));
  sfx.click(); toast(`${cut ? 'Cut' : 'Copied'} ${boxSize(bx).join(' × ')}. Choose Paste to place it`); }
export function startPaste() { if (!SEL.clip) { toast('Copy something first'); return false; } SEL.mode = 'paste'; toast('Paste: aim where it goes. Attack pastes, R turns it, place cancels'); return true; }
export function pasteHere() { if (!SEL.clip || !pasteAt) return; const s = clipSize(), [x, y, z] = pasteAt, bx = [x, y, z, x + s[0] - 1, y + s[1] - 1, z + s[2] - 1];
  if (bx[3] >= Wd.W || bx[4] >= Wd.H || bx[5] >= Wd.D || x < 0 || y < 0 || z < 0) { toast('It does not fit on the plot there'); return; }
  withUndo(bx, 'paste', () => TW.stamp(SEL.clip, x, y, z, { rot: SEL.rot, mirror: SEL.mirror, air: SEL.keepAir ? 'keep' : 'clear' })); SEL.a = [x, y, z]; SEL.b = [bx[3], bx[4], bx[5]]; sfx.place(); toast('Pasted'); }
export const turnClip = () => { SEL.rot = (SEL.rot + 1) % 4; sfx.click(); toast(`Turned ${SEL.rot * 90}°`); };
export const mirrorClip = () => { SEL.mirror = !SEL.mirror; sfx.click(); toast(SEL.mirror ? 'Mirrored' : 'Not mirrored'); };
// move the selection box itself one block (arrows in the panel)
export function nudge(dx, dy, dz) { if (!SEL.a || !SEL.b) return; for (const c of [SEL.a, SEL.b]) { c[0] += dx; c[1] += dy; c[2] += dz; } }
export function selectNone() { SEL.a = SEL.b = null; SEL.mode = 'select'; }

// ---------- the tool in the hand ----------
export function selAttack(pressed) { if (!pressed) return; if (SEL.mode === 'paste') { pasteHere(); return; } SEL.a = aimCell(); if (SEL.b && vol(selBox()) > MAX_VOL) SEL.b = null; sfx.click(); }
export function selPlace() { if (SEL.mode === 'paste') { SEL.mode = 'select'; toast('Paste cancelled'); return; } if (!SEL.a) { SEL.a = aimCell(); sfx.click(); return; } SEL.b = aimCell(); sfx.click(); }
export function selRotate() { if (SEL.mode === 'paste') { turnClip(); return true; } return false; }
// the block last held in the hand becomes the fill material
let lastHeld = null;
export function trackMaterial() { const k = cur()?.k; if (isBlock(k) && k !== lastHeld && !OBJ_BLOCKS.has(k)) { lastHeld = k; SEL.mat.main = k; } }

// ---------- floor view: hide everything above a height (clipping plane), aim ignores hidden blocks ----------
const cutPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
export function setFloorView(y) { if (y === null || y === undefined) { state.cutY = null; Wd.setCut(Infinity); renderer.clippingPlanes = []; return; }
  y = Math.max(1, Math.min(Wd.H, Math.round(y))); state.cutY = y; Wd.setCut(y); cutPlane.constant = y - .001; renderer.clippingPlanes = [cutPlane];
  scene.traverse(o => { const m = o.material; if (m && !Array.isArray(m) && !m.clipShadows && m.isMeshStandardMaterial) { m.clipShadows = true; m.needsUpdate = true; } }); }
export const floorViewOn = () => state.cutY !== null && state.cutY !== undefined;
// default cut: 3 blocks above your feet, so walls of the floor you stand on show and the ceiling and floors above are hidden
export function toggleFloorView(feetY) { if (floorViewOn()) { setFloorView(null); toast('Floor view off'); } else { setFloorView(Math.floor(feetY) + 3); toast(`Floor view: hiding everything from y ${state.cutY} up · PgUp / PgDn move it`); } }
export function moveCut(d) { if (!floorViewOn()) return; setFloorView(state.cutY + d); toast(`Floor view at y ${state.cutY}`); }
