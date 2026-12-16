// Doors: 1 x 2 openings with a voxel leaf that swings on its hinge.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './scenery.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { doorModel } from '../props.js';
import { scene } from '../core/render.js';
import { haveAny, noiseAt, startTask } from '../game/tasks.js';
import { countOf, give } from '../game/inventory.js';
import { P, PW } from '../game/player.js';
import { addXP } from '../game/survival.js';
import { toast } from '../ui/hud.js';
import { sfx } from '../core/audio.js';
import { setBlock } from '../game/interact.js';
const { B } = Wd;
import { hooks } from '../core/state.js';

// ---------- doors: real 1 x 2 openings with a voxel leaf that swings on its hinge ----------
const doorMap = new Map();
const dKey = (x, y, z) => x + ',' + y + ',' + z;
const doorAt = (x, y, z) => doorMap.get(dKey(x, y, z));
const openAng = d => (d.b === 0 ? d.sIn : -d.sIn) * (d.axis === 'z' ? -1 : 1) * Math.PI / 2;
const dBase = d => (d.axis === 'z' ? Math.PI / 2 : 0) + d.b;
function doorVisual(d) { if (d.g) { detachDoorDecor(d); scene.remove(d.g); d.g.traverse(o => o.geometry && o.geometry.dispose()); }
  const outLocal = d.axis === 'z' ? (d.sIn * Math.round(Math.cos(d.b)) > 0 ? 1 : -1) : (-d.sIn * Math.round(Math.cos(d.b)) > 0 ? 1 : -1); const m = doorModel(d.style, d.seed, outLocal, d.num, d.state === 'boarded'); const g = new THREE.Group(); g.add(m);
  if (d.state === 'fallen' && d.axis === 'z') { g.position.set(d.x, d.y + 3 / 16 + .01, d.z + .5 + d.sIn * .1); g.rotation.y = Math.PI / 2; m.rotation.z = (d.sIn < 0 ? 1 : -1) * Math.PI / 2; }
  else if (d.state === 'fallen') { g.position.set(d.x + .5 + d.sIn * .1, d.y + 3 / 16 + .01, d.z); m.rotation.z = (d.sIn < 0 ? 1 : -1) * Math.PI / 2; g.rotation.y = (Wd.hash(d.x, d.z) - .5) * .5; }
  else { if (d.axis === 'z') g.position.set(d.x + (d.b ? 1 : 0), d.y, d.z + .5); else g.position.set(d.x + .5, d.y, d.z + (d.b ? 1 : 0)); d.ang = d.state === 'open' ? openAng(d) * (.75 + Wd.hash(d.z, d.x, 4) * .3) : d.state === 'hanging' ? openAng(d) * .45 : 0; d.tgt = d.ang;
    if (d.state === 'hanging' && d.style !== 'slide') { m.rotation.x = .13; m.position.y = .13; } setLeaf(d, g); }
  scene.add(g); d.g = g; reattachDoorDecor(d); }
// sliding doors move along their track into the wall pocket instead of swinging
const setLeaf = (d, g) => { if (d.style === 'slide') { g.rotation.y = dBase(d); g.children[0].position.z = -Math.abs(d.ang) / (Math.PI / 2) * .94; } else g.rotation.y = dBase(d) + d.ang; };
function buildDoors() { for (const d of Wd.doors) { if (d.state !== 'fallen') { doorMap.set(dKey(d.x, d.y, d.z), d); doorMap.set(dKey(d.x, d.y + 1, d.z), d); } if (!d.lazy) doorVisual(d); } } /* B8 farm doors: drawn when their column loads */
function setDoorCells(d, id) { setBlock(d.x, d.y, d.z, id); setBlock(d.x, d.y + 1, d.z, id); }
function toggleDoor(d, viaPair) {
  if (d.state === 'boarded') { if (viaPair) return; const t = haveAny(['crowbar', 'hammer']); if (!t) { toast('Boarded shut. Pry the boards off with a crowbar or hammer, or smash them'); return; }
    startTask({ label: 'Prying the boards off…', dur: 4.5, anim: 'pry', tool: t, skill: 'str', at: new THREE.Vector3(d.x + .5, d.y + 1.2, d.z + .5), col: 0x8a6a44, done: () => { breakDoor(d); sfx.brk(); noiseAt(10, 4); addXP(3); } }); return; }
  if (d.state === 'hanging') { if (!viaPair) toast('The hinges are broken'); return; }
  if (d.state === 'closed' && d.locked && !viaPair) { const inside = d.axis === 'z' ? (P.pos.z - (d.z + .5)) * d.sIn > 0 : (P.pos.x - (d.x + .5)) * d.sIn > 0;
    if (inside) { d.locked = false; sfx.click(); toast('Unlocked it from this side'); return; }
    if (countOf('crowbar')) { startTask({ label: 'Prying the lock…', dur: 3, anim: 'pry', tool: 'crowbar', skill: 'str', at: new THREE.Vector3(d.x + .5, d.y + 1, d.z + .5), done: () => { d.locked = false; sfx.brk(); toast('Pried the lock'); noiseAt(14); } }); return; }
    toast('Locked. A crowbar could pry it, or come in another way'); return; }
  if (d.state === 'closed') { d.state = 'open'; d.tgt = openAng(d); setDoorCells(d, B.doorO); }
  else { const inX = P.pos.x + PW > d.x && P.pos.x - PW < d.x + 1, inZ = P.pos.z + PW > d.z && P.pos.z - PW < d.z + 1;
    if (inX && inZ) { if (!viaPair) toast('Step out of the doorway'); return; } d.state = 'closed'; d.tgt = 0; setDoorCells(d, B.doorC); }
  if (!viaPair) { sfx.place(); if (d.pair && d.pair.state !== 'fallen') toggleDoor(d.pair, true); } }
function breakDoor(d) { if (d.state === 'boarded') { d.state = 'closed'; doorVisual(d); give(B.planks, 2, true); toast('Pulled the boards off'); return; }
  doorMap.delete(dKey(d.x, d.y, d.z)); doorMap.delete(dKey(d.x, d.y + 1, d.z)); setDoorCells(d, 0); scene.remove(d.g); d.state = 'gone'; give(B.planks, 2, true); }
function updateDoors(dt) { for (const d of Wd.doors) if (d.g && d.tgt !== undefined && Math.abs(d.tgt - d.ang) > .001) { d.ang += (d.tgt - d.ang) * Math.min(1, dt * (d.style === 'slide' ? 4 : 9)); setLeaf(d, d.g); } }

// ---------- signs, stickers and graffiti on a door leaf (Lucas 2026-12-16: "on the door, not floating away from it, and it stays on it when the door is opened") ----------
// Such a prop (o.onDoor) keeps its world pose for the CLOSED door in the decor list, so templates move, turn and mirror it like any prop.
// When it is drawn, it is parented to the door's leaf mesh at the matching leaf position, pressed flat onto the leaf face, so it swings,
// slides, hangs or falls with the door, and goes when the door is broken.
const DDEC = new Map(); // cell key -> Set of door props in that cell (both door cells are used)
const leafFace = d => d.style === 'stall' ? 1 / 16 : 2 / 16; // the leaf's outer faces sit this far either side of its middle
const _cf = new THREE.Object3D();
function closedFrame(d) { if (d.axis === 'z') _cf.position.set(d.x + (d.b ? 1 : 0), d.y, d.z + .5); else _cf.position.set(d.x + .5, d.y, d.z + (d.b ? 1 : 0)); _cf.rotation.set(0, dBase(d), 0); _cf.scale.set(1, 1, 1); _cf.updateMatrix(); return _cf.matrix; }
const _iv = new THREE.Matrix4(), _p = new THREE.Vector3(), _bx = new THREE.Box3(), _bx2 = new THREE.Box3();
function backDepth(g) { _bx.makeEmpty(); g.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), m4 = new THREE.Matrix4();
  g.traverse(q => { if (!q.isMesh || !q.geometry || !q.geometry.boundingBox) return; _bx2.copy(q.geometry.boundingBox).applyMatrix4(m4.multiplyMatrices(inv, q.matrixWorld)); _bx.union(_bx2); }); return _bx.isEmpty() ? 0 : Math.max(0, -_bx.min.z); }
function placeOnLeaf(o, d) { const leaf = d.g && d.g.children[0]; if (!leaf || !o.g) return false;
  _iv.copy(closedFrame(d)).invert(); _p.set(o.x, o.y, o.z).applyMatrix4(_iv); const s = Math.sin((o.ry || 0) - dBase(d)) >= 0 ? 1 : -1; // which face it is on
  if (o._back === undefined) { const keep = o.g.parent; o.g.position.set(0, 0, 0); o.g.rotation.set(0, 0, o.g.rotation.z); o._back = o.type === 'decal' || o.type === 'tag' ? 0 : backDepth(o.g); if (keep) keep.add(o.g); }
  o.g.position.set(s * (leafFace(d) + o._back + .004), _p.y, Math.max(.02, Math.min(.98, _p.z))); o.g.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; leaf.add(o.g); return true; }
const cellOf = o => dKey(Math.floor(o.x), Math.floor(o.y), Math.floor(o.z));
function attachDoorDecor(o) { const k = cellOf(o); let S = DDEC.get(k); if (!S) DDEC.set(k, S = new Set()); S.add(o); const d = doorAt(Math.floor(o.x), Math.floor(o.y), Math.floor(o.z)); if (d && d.g && d.state !== 'gone') placeOnLeaf(o, d); }
function dropDoorDecor(o) { const S = DDEC.get(cellOf(o)); if (S) S.delete(o); }
const doorCells = d => [dKey(d.x, d.y, d.z), dKey(d.x, d.y + 1, d.z)];
function detachDoorDecor(d) { for (const k of doorCells(d)) for (const o of DDEC.get(k) || []) if (o.g && o.g.parent) o.g.parent.remove(o.g); }
function reattachDoorDecor(d) { for (const k of doorCells(d)) for (const o of DDEC.get(k) || []) if (o.g) placeOnLeaf(o, d); }
hooks.doorDecor = attachDoorDecor; hooks.doorDecorOff = dropDoorDecor;
// where the aim meets a door leaf (open or shut): the pose a prop there has on the CLOSED door, pressed onto that face
const _ro = new THREE.Vector3(), _rd = new THREE.Vector3();
function doorFaceHit(eye, dir, max = 9) { const h = Wd.raycast(eye, dir, max, id => id === B.doorC || id === B.doorO); if (!h) return null; const d = doorAt(h.x, h.y, h.z); if (!d || !d.g || d.state === 'gone' || d.state === 'fallen') return null;
  const leaf = d.g.children[0]; leaf.updateMatrixWorld(true); _iv.copy(leaf.matrixWorld).invert(); _ro.copy(eye).applyMatrix4(_iv); _rd.copy(eye).add(dir).applyMatrix4(_iv).sub(_ro).normalize();
  const f = leafFace(d); let best = null; for (const s of [1, -1]) { if (Math.abs(_rd.x) < 1e-4) continue; const t = (s * f - _ro.x) / _rd.x; if (t <= 0 || t > max) continue; const y = _ro.y + _rd.y * t, z = _ro.z + _rd.z * t;
    if (y < .05 || y > 1.98 || z < .02 || z > .98 || (best && t >= best.t)) continue; if (_rd.x * s > 0) continue; best = { t, s, y, z }; } // only the face turned toward you
  if (!best) return null; const ry = dBase(d) + (best.s > 0 ? Math.PI / 2 : -Math.PI / 2); _p.set(best.s * (f + .004), best.y, best.z).applyMatrix4(closedFrame(d));
  // nudge it into the door's own cell so it is found again when drawn
  const x = Math.min(d.x + .97, Math.max(d.x + .03, _p.x)), z = Math.min(d.z + .97, Math.max(d.z + .03, _p.z));
  const wp = eye.clone().addScaledVector(dir, best.t); // where it shows right now (the door may stand open), for the placement preview
  return { x, y: _p.y, z, ry, onDoor: 1, door: d, dist: best.t, pv: { x: wp.x, y: wp.y, z: wp.z, ry: d.g.rotation.y + (best.s > 0 ? Math.PI / 2 : -Math.PI / 2) } }; }

export { doorFaceHit, openAng, doorMap, dKey, doorAt, doorVisual, buildDoors, toggleDoor, breakDoor, updateDoors };
