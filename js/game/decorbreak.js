// Breaking decorations (Lucas 2026-12-16: "make it to where decorational objects are breakable").
// Hold attack on a prop (a monitor, a sign, a lamp, a vase of flowers, a wall clock...) and it breaks: a burst of bits, a crunch,
// and it is gone for good. In a game world the prop's key goes into Wd.decorGone (saved with the trees and sent to the other
// players, like cut-up logs); in the studio it simply leaves the project, like the prop remover.
// Paint and stains (decals, graffiti), bodies, trees, logs, street furniture and readable notes can't be broken this way.
import * as THREE from 'three';
import * as Wd from '../world.js';
import { state, hooks } from '../core/state.js';
import { sfx } from '../core/audio.js';
import { removeDecorVisual } from '../world/decor.js';
import { HOSP_PROPS, READABLE } from '../props.js';
import { burst } from './combat.js';
import { setBlock } from './interact.js';
import { give } from './inventory.js';
import { noiseAt } from './tasks.js';

const NO_BREAK = new Set(['decal', 'tag', 'letters', 'mist', 'mood', 'pigeons', 'rats', 'shaft', 'leak', 'fallenlog', 'remains', 'skull', 'bones', 'bonepile', 'wreck', 'veh', 'sign', 'rsign', 'post', 'awning', 'roof', 'ac', 'pipe', 'bed', 'rug', 'clutter', 'candle', 'hangtile', 'mtree', 'grave', 'memorial', 'busstop', 'hydrant', 'bollard', 'jersey', 'grail', 'meter', 'ebox', 'rolldoor', 'swing', 'slide', 'tramp', 'clothesline', 'stump', 'treestump', 'boulder', 'rockpile']);
const GLASSY = /light|lamp|monitor|screen|tv|mirror|frame|xray|clock|bottle|jar|vase|flowers|glass|kiosk|cooler|exit/i;
const inScene = g => { while (g.parent) g = g.parent; return g.isScene; }; // a sign on a door that was broken goes with the door
export const breakable = o => o && o.g && !o.forest && (!o.onDoor || inScene(o.g)) && !NO_BREAK.has(o.type) && !o.type.startsWith('mt_') && !READABLE(o.type) && !(HOSP_PROPS[o.type] && HOSP_PROPS[o.type].nobreak);

// world box of a prop from its meshes' bounding boxes (computed when uploaded, so this still works after the CPU copies are dropped)
const _b = new THREE.Box3();
export function boxOf(o) { if (o._bbg === o.g && o._bb && !o.onDoor) return o._bb; const bb = new THREE.Box3(); o.g.updateMatrixWorld(true);
  o.g.traverse(m => { if (!m.isMesh || !m.geometry || m.userData.noRay) return; const mat = Array.isArray(m.material) ? m.material[0] : m.material; if (mat && (mat.blending === THREE.AdditiveBlending || (mat.transparent && mat.opacity < .3))) return;
    if (!m.geometry.boundingBox) { if (!m.geometry.attributes.position || !m.geometry.attributes.position.array) return; m.geometry.computeBoundingBox(); } _b.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); bb.union(_b); });
  o._bb = bb; o._bbg = o.g; return bb; }
const _ray = new THREE.Ray(), _hit = new THREE.Vector3(), _c = new THREE.Vector3(), _s = new THREE.Vector3();
// the nearest breakable prop along the aim, within reach
export function lookDecor(eye, dir, reach = 2.6) { _ray.set(eye, dir); let best = null, bt = reach;
  for (const o of Wd.decor) { if (Math.abs(o.x - eye.x) > reach + 2 || Math.abs(o.z - eye.z) > reach + 2 || Math.abs(o.y - eye.y) > reach + 2.5 || !breakable(o)) continue;
    const bb = boxOf(o); if (bb.isEmpty()) continue; bb.getSize(_s); if (Math.max(_s.x, _s.y, _s.z) < .1) { bb.getCenter(_c); bb.expandByVector(_s.set(.05, .05, .05)); } // tiny things get a little extra so they can be hit
    if (!_ray.intersectBox(bb, _hit)) continue; const t = _hit.distanceTo(eye); if (t < bt) { bt = t; best = o; } }
  return best ? { o: best, t: bt } : null; }
// how long a prop takes to break with bare hands (seconds): small things go at once, a filing-cabinet-sized machine takes a while
export function decorHard(o) { const s = boxOf(o).getSize(_s), big = Math.max(s.x, s.y, s.z), vol = s.x * s.y * s.z; let h = .15 + big * .35 + Math.min(1.5, vol * 1.2); if (HOSP_PROPS[o.type]?.solid) h *= 1.6; return Math.min(3.5, h); }
// break it: bits fly, big machines free the cells they blocked, and the prop is gone (kept gone in saves)
export function breakDecor(o) { const bb = boxOf(o), c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3()), big = Math.max(s.x, s.y, s.z);
  burst(c, 0x8c877e, Math.round(6 + Math.min(14, big * 10))); if (GLASSY.test(o.type) || (o.type === 'light')) burst(c, 0x9ab0b8, 8); sfx.brk();
  if (HOSP_PROPS[o.type]?.solid || o.cc) { const cc = o.cc || []; if (!cc.length) for (let x = Math.floor(bb.min.x + .05); x <= Math.floor(bb.max.x - .05); x++) for (let z = Math.floor(bb.min.z + .05); z <= Math.floor(bb.max.z - .05); z++) for (let y = Math.floor(bb.min.y + .05); y <= Math.floor(bb.max.y - .05); y++) cc.push([x, y, z]);
    for (const [x, y, z] of cc) if (Wd.get(x, y, z) === Wd.B.collide) setBlock(x, y, z, 0); delete o.cc; }
  if (!state.studio && big > .6 && Math.random() < .35) give('scrap', 1); if (!state.studio && big > .4) noiseAt(8, 3);
  const key = Wd.decorKeyY(o); removeDecorVisual(o); const i = Wd.decor.indexOf(o); if (i >= 0) Wd.decor.splice(i, 1);
  if (!state.studio) { Wd.decorGone.add(key); if (hooks.treeNet) hooks.treeNet({ k: 'gone', key }); } Wd.bumpDecor(); if (hooks.decorBroken) hooks.decorBroken(o); }
// smashing a desk, table or cabinet breaks what stood on it (and it stays that way in saves)
hooks.furnBroken = f => { const cells = new Set((f.cells || []).map(c => c.join())); if (!cells.size) return;
  for (const o of Wd.decor.slice()) { if (o.y < f.y + .15 || o.y > f.y + 2.2 || !breakable(o)) continue; const M = HOSP_PROPS[o.type]; if (M && (M.mount === 'wall' || M.mount === 'ceil')) continue;
    if (cells.has([Math.floor(o.x), Math.floor(o.y - .05), Math.floor(o.z)].join())) breakDecor(o); } };
