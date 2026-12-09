// Aiming, breaking and placing blocks, the USE action and its prompt.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import '../core/audio.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { state, hooks } from '../core/state.js';
import { camera, markDirty, scene } from '../core/render.js';
import { breakDoor, doorAt, toggleDoor } from '../world/doors.js';
import { task } from './tasks.js';
import { breakFurn, carryCells, doAction, fKey, furnAt, openActions, placeCarry, removeFurnAt } from '../world/furniture.js';
import { noteMesh } from '../world/decor.js';
import { addAmmo, isAmmo, isBlock } from '../data/items.js';
import { countOf, cur, give, take } from './inventory.js';
import { P, PH, PW } from './player.js';
import { lookBody, searchBody, zLabel, zombies } from './zombies.js';
import { stats } from './survival.js';
import { colorAt, toast, topCols } from '../ui/hud.js';
import { sfx } from '../core/audio.js';
import { CONT, container, lookLetter, nearTrunk, openCrate, openTrunk, readLetter, trunkLocked } from './containers.js';
import { lookWItem, pickWItem, wLabel, wiVisible } from './worlditems.js';
import { animalPrompt, blade, harvestCarcass, interactAnimal, lookAnimal, lookCarcass } from './creatures.js';
import { blockColor, burst } from './combat.js';
import { openOv } from '../ui/overlays.js';
const { W, GY, B, DEF, get, set, isPlant } = Wd;

// ---------- interaction ----------
const dirV = new THREE.Vector3(), eyeV = new THREE.Vector3();
const sel3 = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), new THREE.LineBasicMaterial({ color: 0x101010, transparent: true, opacity: .7 }));
scene.add(sel3);
state.target = null; state.breakT = 0; state.breakKey = ''; state.atkCD = 0;
function aim() { camera.getWorldDirection(dirV); eyeV.copy(camera.position); }
function setBlock(x, y, z, id, st = 0) { if (hooks.preCell) hooks.preCell(x, y, z); set(x, y, z, id); Wd.wear.delete(Wd.cellKey(x, y, z)); Wd.setState(x, y, z, st); if (hooks.cell) hooks.cell(x, y, z); markDirty(x, z); topCols && topCols.set(colorAt(x, z), (z * W + x) * 3);
  if (y === GY && id !== B.asphalt) { Wd.crack[z * W + x] = -1; Wd.ovl[z * W + x] = -1; Wd.dec[z * W + x] = -1; } }
function breakBlock(t) { const { x, y, z, id } = t; const d = DEF[id];
  if (id === B.furn) { const f = furnAt(x, y, z); burst(new THREE.Vector3(x + .5, y + .5, z + .5), blockColor(B.planks), 14); sfx.brk(); if (f) breakFurn(f, false); else setBlock(x, y, z, 0); return; }
  if (id === B.bed) { burst(new THREE.Vector3(x + .5, y + .5, z + .5), blockColor(B.planks), 14); sfx.brk(); removeFurnAt(x, z); give(B.planks, 3, true); give('cloth', 2); return; }
  if (id === B.doorC || id === B.doorO) { const dr = doorAt(x, y, z); burst(new THREE.Vector3(x + .5, y + .5, z + .5), blockColor(B.planks), 12); sfx.brk(); if (dr) breakDoor(dr); else setBlock(x, y, z, 0); return; }
  burst(new THREE.Vector3(x + .5, y + .5, z + .5), blockColor(id), 10); sfx.brk();
  if (isPlant(id)) { if (Wd.ovl[z * W + x] >= 0) { Wd.ovl[z * W + x] = -1; } setBlock(x, y, z, 0); markDirty(x, z); return; } // grass: only this one block
  if (id === B.crate) { const key = 'c' + Wd.lootKey(x, y, z); if (Wd.loot.has(Wd.lootKey(x, y, z))) { Wd.loot.delete(Wd.lootKey(x, y, z)); stats.crates++; container(key, 'home'); } (CONT.get(key)?.items || []).forEach(it => isAmmo(it.k) ? addAmmo(it.k, it.n) : give(it.k, it.n, true)); CONT.delete(key); }
  setBlock(x, y, z, 0); if (isPlant(get(x, y + 1, z))) setBlock(x, y + 1, z, 0);
  const drop = id === B.grass || id === B.dead ? B.dirt : id === B.crate ? B.planks : id === B.leaves || id === B.glass || id === B.windowLit || id === B.window ? null : id;
  if (drop && !state.studio) give(drop, 1, true); }
function placeBlock() { const s = cur(); if (s && hooks.toolPlace && hooks.toolPlace(s.k)) return true; if (!s || !isBlock(s.k) || !state.target) return false; let x = state.target.x + state.target.nx, y = state.target.y + state.target.ny, z = state.target.z + state.target.nz;
  if (isPlant(state.target.id)) { x = state.target.x; y = state.target.y; z = state.target.z; }
  const ex = get(x, y, z); if (ex && !isPlant(ex)) return false; if (!Wd.inb(x, y, z)) return false;
  if (x + 1 > P.pos.x - PW && x < P.pos.x + PW && z + 1 > P.pos.z - PW && z < P.pos.z + PW && y + 1 > P.pos.y && y < P.pos.y + PH) return false;
  for (const zb of zombies) if (!zb.dead && x + 1 > zb.pos.x - .3 && x < zb.pos.x + .3 && z + 1 > zb.pos.z - .3 && z < zb.pos.z + .3 && y + 1 > zb.pos.y && y < zb.pos.y + 1.9) return false;
  const tg = state.target, hf = tg.dist !== undefined ? eyeV.y + dirV.y * tg.dist - tg.y : .25; setBlock(x, y, z, s.k, Wd.stateFor(s.k, P.yaw, [tg.nx, tg.ny, tg.nz], hf)); if (y === GY && s.k === B.asphalt) { Wd.crack[z * W + x] = -1; Wd.ovl[z * W + x] = -1; }
  if (!state.studio) take(state.sel); stats.placed++; sfx.place(); state.swing = .5; return true; }
function interact() { if (task) return; if (P.carry) { placeCarry(); return; } aim(); if (hooks.treeUse && hooks.treeUse(eyeV, dirV)) return; const an = lookAnimal(); if (an) { interactAnimal(an); return; } const ca = lookCarcass(); if (ca) { harvestCarcass(ca); return; } const wi = lookWItem(); if (wiVisible(wi)) { pickWItem(wi.w); return; } const lt = lookLetter(); if (lt) { readLetter(lt); return; } const rd = lookRadio(); if (rd) { hooks.openRadio && hooks.openRadio(rd); return; } const zb = lookBody(); if (zb && (!state.target || state.target.dist > 1.2)) { searchBody(zb); return; } const ti = nearTrunk(); if (ti >= 0 && (!state.target || state.target.dist > 1.4 || state.target.y <= GY)) { openTrunk(ti); return; } if (!state.target) return;
  if (state.target.id === B.furn) { const f = furnAt(state.target.x, state.target.y, state.target.z); if (!f) return; if (f.box && !f.locked && !CONT.has(fKey(f))) { state.actF = f; doAction('search'); } else openActions(f); return; } if (state.target.id === B.doorC || state.target.id === B.doorO) { const d = doorAt(state.target.x, state.target.y, state.target.z); if (d) toggleDoor(d); return; }
  const [nx, ny, nz] = Wd.spawns.note || [-9, -9, -9]; if (!stats.noteRead && state.target.x === Math.floor(nx) && state.target.z === Math.floor(nz)) { stats.noteRead = true; scene.remove(noteMesh); openOv('noteOv'); return; }
  if (state.target.id === B.crate) { openCrate(state.target.x, state.target.y, state.target.z); return; }
  if (state.target.id === B.bed) { const night = state.clock > 20 * 60 || state.clock < 5 * 60; if (!night && P.sleep > 60) { toast('Not tired yet'); return; }
    const wake = 6 * 60 + 30; if (state.clock > wake) state.day++; state.clock = wake; P.sleep = 100; P.food = Math.max(0, P.food - 15); P.water = Math.max(0, P.water - 20); toast('You slept until morning'); stats.sleptOnce = true; return; } }
// placed radios (decor 'eradio') can be tuned where they stand
const _rv = new THREE.Vector3();
function lookRadio() { let best = null, bd = .95; for (const o of Wd.decor) { if (o.type !== 'eradio') continue; _rv.set(o.x - eyeV.x, o.y + .1 - eyeV.y, o.z - eyeV.z); const d = _rv.length(); if (d > 2.3) continue; const c = _rv.normalize().dot(dirV); if (c > bd) { bd = c; best = o; } } return best; }
function promptText() { if (task) return ''; if (P.carry) return carryCells ? 'Set down the ' + P.carry.name.toLowerCase() : 'No room here'; { const tp = hooks.treePrompt && hooks.treePrompt(eyeV, dirV); if (tp) return tp; } const an = lookAnimal(); if (an) return animalPrompt(an); const ca = lookCarcass(); if (ca) return (ca.hv ? 'Keep harvesting the ' : 'Harvest the ') + ca.D.name.toLowerCase() + (blade() ? '' : ' (needs a knife)'); const wi = lookWItem(); if (wiVisible(wi)) return 'Pick up ' + wLabel(wi.w).toLowerCase(); const lt = lookLetter(); if (lt) return 'Read: ' + lt.title.toLowerCase(); if (lookRadio()) return 'Tune the radio'; const zb = lookBody(); if (zb && (!state.target || state.target.dist > 1.2)) { const c = CONT.get('z' + zb.zid); return (zb.searched ? (c && c.items.length ? 'Loot ' : 'Searched: ') : 'Search ') + zLabel(zb).toLowerCase(); } const ti = nearTrunk(); if (ti >= 0 && (!state.target || state.target.dist > 1.4 || state.target.y <= GY)) { const c = Wd.cars[ti]; return trunkLocked(c, ti) ? (countOf('crowbar') ? 'Pry the trunk open' : 'Trunk locked (crowbar)') : 'Search trunk'; }
  if (!state.target) return ''; if (state.target.id === B.furn) { const f = furnAt(state.target.x, state.target.y, state.target.z); return !f ? '' : (f.box && f.locked ? 'Locked ' : f.box && !CONT.has('f' + f.idx) ? 'Search ' : 'Use ') + f.name.toLowerCase() + ' · ' + Wd.COND_NAMES[f.cond ?? 2]; } if (state.target.id === B.doorC || state.target.id === B.doorO) { const d = doorAt(state.target.x, state.target.y, state.target.z); return !d ? '' : d.state === 'boarded' ? 'Boarded shut' : d.state === 'hanging' ? 'Broken door' : d.state === 'open' ? 'Close door' : d.locked ? (countOf('crowbar') ? 'Locked · pry it open' : 'Locked door') : 'Open door'; }
  const [nx, , nz] = Wd.spawns.note || [-9, 0, -9]; if (!stats.noteRead && state.target.x === Math.floor(nx) && state.target.z === Math.floor(nz)) return 'Read the note';
  if (state.target.id === B.crate) return Wd.loot.has(Wd.lootKey(state.target.x, state.target.y, state.target.z)) ? 'Search crate' : 'Open crate';
  if (state.target.id === B.bed) return 'Sleep'; return ''; }

export { dirV, eyeV, sel3, aim, setBlock, breakBlock, placeBlock, interact, promptText };
