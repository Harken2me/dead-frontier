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

// ---------- doors: real 1 x 2 openings with a voxel leaf that swings on its hinge ----------
const doorMap = new Map();
const dKey = (x, y, z) => x + ',' + y + ',' + z;
const doorAt = (x, y, z) => doorMap.get(dKey(x, y, z));
const openAng = d => (d.b === 0 ? d.sIn : -d.sIn) * (d.axis === 'z' ? -1 : 1) * Math.PI / 2;
const dBase = d => (d.axis === 'z' ? Math.PI / 2 : 0) + d.b;
function doorVisual(d) { if (d.g) { scene.remove(d.g); d.g.traverse(o => o.geometry && o.geometry.dispose()); }
  const outLocal = d.axis === 'z' ? (d.sIn * Math.round(Math.cos(d.b)) > 0 ? 1 : -1) : (-d.sIn * Math.round(Math.cos(d.b)) > 0 ? 1 : -1); const m = doorModel(d.style, d.seed, outLocal, d.num, d.state === 'boarded'); const g = new THREE.Group(); g.add(m);
  if (d.state === 'fallen' && d.axis === 'z') { g.position.set(d.x, d.y + 3 / 16 + .01, d.z + .5 + d.sIn * .1); g.rotation.y = Math.PI / 2; m.rotation.z = (d.sIn < 0 ? 1 : -1) * Math.PI / 2; }
  else if (d.state === 'fallen') { g.position.set(d.x + .5 + d.sIn * .1, d.y + 3 / 16 + .01, d.z); m.rotation.z = (d.sIn < 0 ? 1 : -1) * Math.PI / 2; g.rotation.y = (Wd.hash(d.x, d.z) - .5) * .5; }
  else { if (d.axis === 'z') g.position.set(d.x + (d.b ? 1 : 0), d.y, d.z + .5); else g.position.set(d.x + .5, d.y, d.z + (d.b ? 1 : 0)); d.ang = d.state === 'open' ? openAng(d) * (.75 + Wd.hash(d.z, d.x, 4) * .3) : d.state === 'hanging' ? openAng(d) * .45 : 0; d.tgt = d.ang;
    if (d.state === 'hanging' && d.style !== 'slide') { m.rotation.x = .13; m.position.y = .13; } setLeaf(d, g); }
  scene.add(g); d.g = g; }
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

export { openAng, doorMap, dKey, doorAt, doorVisual, buildDoors, toggleDoor, breakDoor, updateDoors };
