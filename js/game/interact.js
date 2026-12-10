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
import { colorAt, toast, topCols, mapTouch } from '../ui/hud.js';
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
function setBlock(x, y, z, id, st = 0) { if (hooks.preCell) hooks.preCell(x, y, z); set(x, y, z, id); Wd.wear.delete(Wd.cellKey(x, y, z)); Wd.setState(x, y, z, st); if (hooks.cell) hooks.cell(x, y, z); markDirty(x, z); mapTouch(x, z);
  if (y === GY && id !== B.asphalt) { Wd.crack[z * W + x] = -1; Wd.ovl[z * W + x] = -1; Wd.dec[z * W + x] = -1; } }
// road overgrowth (Phase B6) lives in the road block's state: clear only those bits, keep the paint and the half height
function clearRoadOv(x, y, z) { if (hooks.preCell) hooks.preCell(x, y, z); Wd.setState(x, y, z, Wd.getState(x, y, z) & ~Wd.ROAD_OV); if (hooks.cell) hooks.cell(x, y, z); markDirty(x, z); }
function breakBlock(t) { const { x, y, z, id } = t; const d = DEF[id];
  if (id === B.furn) { const f = furnAt(x, y, z); burst(new THREE.Vector3(x + .5, y + .5, z + .5), blockColor(B.planks), 14); sfx.brk(); if (f) breakFurn(f, false); else setBlock(x, y, z, 0); return; }
  if (id === B.bed) { burst(new THREE.Vector3(x + .5, y + .5, z + .5), blockColor(B.planks), 14); sfx.brk(); removeFurnAt(x, z); give(B.planks, 3, true); give('cloth', 2); return; }
  if (id === B.doorC || id === B.doorO) { const dr = doorAt(x, y, z); burst(new THREE.Vector3(x + .5, y + .5, z + .5), blockColor(B.planks), 12); sfx.brk(); if (dr) breakDoor(dr); else setBlock(x, y, z, 0); return; }
  burst(new THREE.Vector3(x + .5, y + .5, z + .5), blockColor(id), 10); sfx.brk();
  if (isPlant(id)) { if (Wd.ovl[z * W + x] >= 0) { Wd.ovl[z * W + x] = -1; } const below = get(x, y - 1, z); if (below && DEF[below].road && (Wd.getState(x, y - 1, z) & Wd.ROAD_OV)) clearRoadOv(x, y - 1, z); setBlock(x, y, z, 0); markDirty(x, z); return; } // grass: only this one block (and the moss and grass growing on the road under it)
  if (d.road && (Wd.getState(x, y, z) & Wd.ROAD_OV) && !state.studio) { clearRoadOv(x, y, z); return; } // overgrown road: the first break scrapes off the overgrowth, the asphalt stays
  if (id === B.crate) { const key = 'c' + Wd.lootKey(x, y, z); if (Wd.loot.has(Wd.lootKey(x, y, z))) { Wd.loot.delete(Wd.lootKey(x, y, z)); stats.crates++; container(key, 'home'); } (CONT.get(key)?.items || []).forEach(it => isAmmo(it.k) ? addAmmo(it.k, it.n) : give(it.k, it.n, true)); CONT.delete(key); }
  setBlock(x, y, z, 0); if (isPlant(get(x, y + 1, z))) setBlock(x, y + 1, z, 0); if (!state.studio) fillWater(x, y, z);
  const drop = id === B.grass || id === B.dead ? B.dirt : id === B.crate ? B.planks : id === B.leaves || id === B.glass || id === B.windowLit || id === B.window ? null : id;
  if (drop && !state.studio) give(drop, 1, true); }
function placeBlock() { const s = cur(); if (s && hooks.toolPlace && hooks.toolPlace(s.k)) return true; if (!s || !isBlock(s.k) || !state.target) return false; let x = state.target.x + state.target.nx, y = state.target.y + state.target.ny, z = state.target.z + state.target.nz;
  if (isPlant(state.target.id)) { x = state.target.x; y = state.target.y; z = state.target.z; }
  const ex = get(x, y, z); if (ex && !isPlant(ex) && !Wd.isLiquid(ex)) return false; if (!Wd.inb(x, y, z)) return false; /* blocks can be set into water: they push it out of that cell */
  if (x + 1 > P.pos.x - PW && x < P.pos.x + PW && z + 1 > P.pos.z - PW && z < P.pos.z + PW && y + 1 > P.pos.y && y < P.pos.y + PH) return false;
  for (const zb of zombies) if (!zb.dead && x + 1 > zb.pos.x - .3 && x < zb.pos.x + .3 && z + 1 > zb.pos.z - .3 && z < zb.pos.z + .3 && y + 1 > zb.pos.y && y < zb.pos.y + 1.9) return false;
  const tg = state.target, hf = tg.dist !== undefined ? eyeV.y + dirV.y * tg.dist - tg.y : .25; setBlock(x, y, z, s.k, Wd.stateFor(s.k, P.yaw, [tg.nx, tg.ny, tg.nz], hf)); if (y === GY && s.k === B.asphalt) { Wd.crack[z * W + x] = -1; Wd.ovl[z * W + x] = -1; }
  if (!state.studio) take(state.sel); stats.placed++; sfx.place(); state.swing = .5; return true; }
function interact() { if (task) return; if (P.carry) { placeCarry(); return; } aim(); if (hooks.treeUse && hooks.treeUse(eyeV, dirV)) return; const an = lookAnimal(); if (an) { interactAnimal(an); return; } const ca = lookCarcass(); if (ca) { harvestCarcass(ca); return; } const wi = lookWItem(); if (wiVisible(wi)) { pickWItem(wi.w); return; } const lt = lookLetter(); if (lt) { readLetter(lt); return; } const rd = lookRadio(); if (rd) { hooks.openRadio && hooks.openRadio(rd); return; } const zb = lookBody(); if (zb && (!state.target || state.target.dist > 1.2)) { searchBody(zb); return; } const ti = nearTrunk(); if (ti >= 0 && (!state.target || state.target.dist > 1.4 || state.target.y <= GY)) { openTrunk(ti); return; } { const lw = lookWater(); if (lw && (!state.target || state.target.dist > lw.dist)) { drinkWater(lw.id); return; } } if (!state.target) return;
  if (state.target.id === B.furn) { const f = furnAt(state.target.x, state.target.y, state.target.z); if (!f) return; if (f.box && !f.locked && !CONT.has(fKey(f))) { state.actF = f; doAction('search'); } else openActions(f); return; } if (state.target.id === B.doorC || state.target.id === B.doorO) { const d = doorAt(state.target.x, state.target.y, state.target.z); if (d) toggleDoor(d); return; }
  const [nx, ny, nz] = Wd.spawns.note || [-9, -9, -9]; if (!stats.noteRead && state.target.x === Math.floor(nx) && state.target.z === Math.floor(nz)) { stats.noteRead = true; scene.remove(noteMesh); openOv('noteOv'); return; }
  if (state.target.id === B.crate) { openCrate(state.target.x, state.target.y, state.target.z); return; }
  if (state.target.id === B.bed) { const night = state.clock > 20 * 60 || state.clock < 5 * 60; if (!night && P.sleep > 60) { toast('Not tired yet'); return; }
    const wake = 6 * 60 + 30; if (state.clock > wake) state.day++; state.clock = wake; P.sleep = 100; P.food = Math.max(0, P.food - 15); P.water = Math.max(0, P.water - 20); toast('You slept until morning'); stats.sleptOnce = true; return; } }
// ---- water (Phase B4) ----
// Water runs into a cell you open beside or under it, then on into the empty cells it connects to, as long as they are no higher
// than the water's own level (the top water cell of the column it came from). Bounded, so a breach drains into a trench, not a
// cave system. No pressure or flow simulation: dig a channel from the river and it fills; wall it off and the rest stays.
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]];
// water pours in: an opened cell beside or under water fills one step at a time (about a tenth of a second per metre), running
// down first and then spreading, so a dug hole floods visibly instead of the water just appearing. Never above the source level.
const POUR_MS = 110;
function fillWater(x, y, z, max = 256) { let src = 0, lev = -1;
  for (const [a, b, c] of SIDES) { const id = get(x + a, y + b, z + c); if (!Wd.isLiquid(id)) continue; let t = y + b; while (Wd.isLiquid(get(x + a, t + 1, z + c))) t++; if (t > lev) { lev = t; src = id; } }
  if (!src || y > lev) return 0; const seen = new Set([x + ',' + y + ',' + z]); let n = 0, front = [[x, y, z]];
  const open = (cx, cy, cz) => { const e = get(cx, cy, cz); return Wd.inb(cx, cy, cz) && (!e || isPlant(e)); };
  let wait = []; /* sideways cells held back while the water is still falling */
  const step = () => { const side = [], down = [];
    for (const [cx, cy, cz] of front) { if (n >= max || !open(cx, cy, cz)) continue; setBlock(cx, cy, cz, src); n++;
      for (const [a, b, c] of [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) { const k = (cx + a) + ',' + (cy + b) + ',' + (cz + c); if (seen.has(k) || cy + b > lev || !open(cx + a, cy + b, cz + c)) continue; seen.add(k); (b < 0 ? down : side).push([cx + a, cy + b, cz + c]); } }
    if (n === 1 || (n % 6 === 0 && front.length)) sfx.splash?.();
    if (down.length) { front = down; wait = wait.concat(side); } else { front = side.concat(wait); wait = []; } /* falling water goes first, then it spreads */
    if (front.length && n < max) setTimeout(step, POUR_MS); };
  step(); return 1; }
const WATER_NAMES = ['', 'river water', 'pond water', 'swamp water'];
const lookWater = () => { if (state.underwater) return null; const h = Wd.raycast(eyeV, dirV, 3.2, id => id !== 0 && id !== B.collide); return h && Wd.isLiquid(h.id) ? h : null; };
// drinking straight from the river: it quenches, but untreated water can turn your stomach (swamp water most of all)
function drinkWater(id) { if (P.water >= 99) { toast('You are not thirsty'); return; } const k = DEF[id].liquid; P.water = Math.min(100, P.water + 14); sfx.drink(); state.swing = .4;
  if (Math.random() < [0, .22, .35, .6][k]) { P.hp = Math.max(1, P.hp - 5); P.food = Math.max(0, P.food - 4); P.hurtT = .2; toast('Your stomach turns. Untreated ' + WATER_NAMES[k] + '.'); } else toast('You drink the ' + WATER_NAMES[k] + '.'); }
// placed radios (decor 'eradio') can be tuned where they stand
const _rv = new THREE.Vector3();
function lookRadio() { let best = null, bd = .95; for (const o of Wd.decor) { if (o.type !== 'eradio') continue; _rv.set(o.x - eyeV.x, o.y + .1 - eyeV.y, o.z - eyeV.z); const d = _rv.length(); if (d > 2.3) continue; const c = _rv.normalize().dot(dirV); if (c > bd) { bd = c; best = o; } } return best; }
function promptText() { if (task) return ''; if (P.carry) return carryCells ? 'Set down the ' + P.carry.name.toLowerCase() : 'No room here'; { const tp = hooks.treePrompt && hooks.treePrompt(eyeV, dirV); if (tp) return tp; } const an = lookAnimal(); if (an) return animalPrompt(an); const ca = lookCarcass(); if (ca) return (ca.hv ? 'Keep harvesting the ' : 'Harvest the ') + ca.D.name.toLowerCase() + (blade() ? '' : ' (needs a knife)'); const wi = lookWItem(); if (wiVisible(wi)) return 'Pick up ' + wLabel(wi.w).toLowerCase(); const lt = lookLetter(); if (lt) return 'Read: ' + lt.title.toLowerCase(); if (lookRadio()) return 'Tune the radio'; const zb = lookBody(); if (zb && (!state.target || state.target.dist > 1.2)) { const c = CONT.get('z' + zb.zid); return (zb.searched ? (c && c.items.length ? 'Loot ' : 'Searched: ') : 'Search ') + zLabel(zb).toLowerCase(); } const ti = nearTrunk(); if (ti >= 0 && (!state.target || state.target.dist > 1.4 || state.target.y <= GY)) { const c = Wd.cars[ti]; return trunkLocked(c, ti) ? (countOf('crowbar') ? 'Pry the trunk open' : 'Trunk locked (crowbar)') : 'Search trunk'; }
  { const lw = lookWater(); if (lw && (!state.target || state.target.dist > lw.dist)) return 'Drink the ' + WATER_NAMES[DEF[lw.id].liquid] + ' (untreated)'; }
  if (!state.target) return ''; if (state.target.id === B.furn) { const f = furnAt(state.target.x, state.target.y, state.target.z); return !f ? '' : (f.box && f.locked ? 'Locked ' : f.box && !CONT.has('f' + f.idx) ? 'Search ' : 'Use ') + f.name.toLowerCase() + ' · ' + Wd.COND_NAMES[f.cond ?? 2]; } if (state.target.id === B.doorC || state.target.id === B.doorO) { const d = doorAt(state.target.x, state.target.y, state.target.z); return !d ? '' : d.state === 'boarded' ? 'Boarded shut' : d.state === 'hanging' ? 'Broken door' : d.state === 'open' ? 'Close door' : d.locked ? (countOf('crowbar') ? 'Locked · pry it open' : 'Locked door') : 'Open door'; }
  const [nx, , nz] = Wd.spawns.note || [-9, 0, -9]; if (!stats.noteRead && state.target.x === Math.floor(nx) && state.target.z === Math.floor(nz)) return 'Read the note';
  if (state.target.id === B.crate) return Wd.loot.has(Wd.lootKey(state.target.x, state.target.y, state.target.z)) ? 'Search crate' : 'Open crate';
  if (state.target.id === B.bed) return 'Sleep'; return ''; }

export { dirV, eyeV, sel3, aim, setBlock, breakBlock, placeBlock, interact, promptText, fillWater };
