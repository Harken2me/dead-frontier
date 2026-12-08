// Animals: dogs, cats, wildlife, companion, harvesting.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './worlditems.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { makeAnimalRig, poseAnimal, SPECIES } from '../animals.js';
import { state, hooks } from '../core/state.js';
import { $, clamp, lerp, rnd } from '../core/util.js';
import { scene } from '../core/render.js';
import { haveAny, startTask } from './tasks.js';
import { itemLabel } from '../data/items.js';
import { ARMOR, countOf, cur, give, slots, take } from './inventory.js';
import { drawHotbar } from '../ui/icons.js';
import { P, moveBody } from './player.js';
import { _mn, _mx, hurtZombie, rayBox, spores, zombies } from './zombies.js';
import { addXP, stats } from './survival.js';
import { toast } from '../ui/hud.js';
import { sfx } from '../core/audio.js';
import { aim, dirV, eyeV } from './interact.js';
import { CONT, openLoot } from './containers.js';
import { WITEMS, addWItem } from './worlditems.js';
import { burst } from './combat.js';
import { closeOv, openOv } from '../ui/overlays.js';
const { GY, B, solid } = Wd;

// ---------- animals (Lucas's wildlife catalogue, batch 01): dogs and cats you can befriend, infected dogs ----------
const animals = [];
const bName = a => a.D.kind === 'cat' ? a.D.name.toLowerCase() : a.D.name;
const ANIM_FOOD = { dogfood: 35, treats: 18, beans: 22, venison: 30, gamemeat: 26, cookedmeat: 34 }, CAT_FOOD = { catfood: 35, beans: 18, treats: 10, gamemeat: 30, cookedmeat: 30 };
const aName = a => a.D.wild ? (a.V.inf ? 'Infected ' + a.D.name.toLowerCase() : a.D.name) : a.name || (a.V.inf ? 'Infected ' + (a.V.harness === 'police' ? 'police dog' : a.D.kind === 'cat' ? 'cat' : a.sp === 'gshep' ? 'German Shepherd' : 'dog') : (a.owned ? '' : a.D.kind === 'cat' ? 'Stray ' : 'Stray ') + a.D.name.toLowerCase());
function animalVisual(a) { const old = a.R; const R = makeAnimalRig(a.sp, { ...a.V, ...a.gear }, a.seed); if (old) { R.root.position.copy(old.root.position); R.root.rotation.y = old.root.rotation.y; scene.remove(old.root); R.cur = old.cur; } a.R = R; a.pos = R.root.position; scene.add(R.root); if (hooks.aVis) hooks.aVis(a); }
function spawnAnimal(sp, x, z, V = {}, o = {}) { const D = SPECIES[sp]; const a = { id: animals.length, sp, D, V, seed: animals.length * 13 + 5, gear: {}, vel: new THREE.Vector3(), hp: D.hp * (V.inf ? (V.skel ? .55 : .8) : 1), maxHp: D.hp, hostile: !!V.inf, trust: o.trust || 0, owned: false, name: null, cmd: 'follow', home: new THREE.Vector3(x, 0, z),
    mode: 'idle', mood: 'calm', t: rnd() * 3, atk: 0, bark: 0, warned: new Set(), found: new Set(), fed: 0, dead: 0, downed: false, petT: 0, eatT: 0, showT: 0, scan: 5 + rnd() * 10, crawl: !!V.crawl, goal: [x + .5, z + .5] };
  a.R = null; animalVisual(a); a.pos.set(x + .5, GY + 1, z + .5); a.R.root.rotation.y = rnd() * 6.28; animals.push(a); return a; }
function spawnAnimals() { for (const a of animals) scene.remove(a.R.root); animals.length = 0;
  // companions-to-be (batch 01)
  spawnAnimal('gshep', 55, 131, { dirty: 1, thin: 1 }); spawnAnimal('lab', 24, 96); spawnAnimal('husky', 62, 64); spawnAnimal('rott', 41, 60); spawnAnimal('stray', 72, 38, { dirty: 1, thin: 1 });
  spawnAnimal('catO', 40, 100); spawnAnimal('catB', 55, 45); spawnAnimal('catG', 74, 104);
  // infected dogs
  spawnAnimal('gshep', 55, 22, { inf: 1, harness: 'police' }); spawnAnimal('stray', 47, 10, { inf: 1, dirty: 1 }); spawnAnimal('stray', 30, 30, { inf: 2, skel: 1 }); spawnAnimal('gshep', 76, 78, { inf: 1, crawl: 1 });
  spawnAnimal('lab', 86, 116, { inf: 1, fungal: 1 }); spawnAnimal('stray', 20, 72, { inf: 1, burned: 1 }); spawnAnimal('rott', 84, 30, { inf: 2, thin: 1 });
  spawnWildlife(); }
// batch 02: woodland wildlife in the wooded strips either side of town (x < 22 and x > 81)
const freeAt = (x, z) => { for (let r = 0; r < 4; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) { const X = x + dx, Z = z + dz; if (!Wd.solid(X, GY + 1, Z) && !Wd.solid(X, GY + 2, Z) && Wd.solid(X, GY, Z)) return [X, Z]; } return [x, z]; };
function spawnWild(sp, x, z, V = {}, o = {}) { const [X, Z] = freeAt(x, z); const a = spawnAnimal(sp, X, Z, V); a.ws = 'calm'; if (o.herd) a.herd = o.herd; return a; }
function treesNear(x, z, r) { const out = []; for (let X = Math.max(0, x - r); X <= Math.min(Wd.W - 1, x + r); X++) for (let Z = Math.max(0, z - r); Z <= Math.min(Wd.D - 1, z + r); Z++) if (Wd.get(X, GY + 1, Z) === B.log && Wd.get(X, GY + 3, Z) === B.log) out.push([X, Z, Math.hypot(X - x, Z - z)]); return out.sort((p, q) => p[2] - q[2]); }
function spawnWildlife() { const hA = { x: 11, z: 42 }, hB = { x: 88, z: 122 };
  spawnWild('buck', 10, 40, {}, { herd: hA }); spawnWild('doe', 13, 44, {}, { herd: hA }); spawnWild('doe', 8, 46, {}, { herd: hA }); spawnWild('fawn', 12, 47, {}, { herd: hA });
  spawnWild('doe', 87, 120, {}, { herd: hB }); spawnWild('doe', 90, 124, {}, { herd: hB }); spawnWild('fawn', 89, 126, {}, { herd: hB }); spawnWild('buck', 89, 62);
  for (const [x, z] of [[6, 90], [15, 132], [88, 18], [91, 96], [12, 12], [86, 146]]) spawnWild('rabbit', x, z);
  for (const [x, z] of [[8, 60], [16, 110], [86, 40], [90, 80], [6, 150]]) { const t = treesNear(x, z, 8)[0]; spawnWild('squirrel', t ? t[0] + 1 : x, t ? t[1] : z); }
  spawnWild('raccoon', 20, 106); spawnWild('raccoon', 83, 52); spawnWild('opossum', 18, 66); spawnWild('opossum', 84, 86); spawnWild('fox', 7, 74); spawnWild('fox', 92, 36);
  spawnWild('buck', 6, 146, { inf: 1, dirty: 1 }); }
const WNOTICE = { deer: 24, small: 9, fox: 17 };
function wildTick(a, dt, dp, dxp, dzp, night) { const D = a.D, deer = D.kind === 'deer', small = D.kind === 'small'; let mode = 'idle', mood = 'calm';
  const run = Math.hypot(P.vel.x, P.vel.z) > 5, nr = (WNOTICE[D.kind] || 12) * (state.crouch ? .45 : run ? 1.3 : 1) * (night ? .75 : 1) * (a.sp === 'raccoon' || a.sp === 'opossum' ? .7 : 1);
  let th = !P.dead && dp < nr ? { p: P.pos, d: dp } : null;
  if (hooks.remoteTargets) for (const r of hooks.remoteTargets()) { const d = r.p.distanceTo(a.pos); if (d < nr && (!th || d < th.d)) th = { p: r.p, d }; }
  for (const t of threats(a.pos, nr * .8)) if (!th || t.d < th.d) th = t; for (const b of animals) if (b !== a && b.owned && !b.dead && b.D.kind === 'dog') { const d = b.pos.distanceTo(a.pos); if (d < nr * .8 && (!th || d < th.d)) th = { p: b.pos, d }; }
  if (a.sp === 'fox' || deer) for (const b of animals) if (b.sp === 'fox' && b !== a && false) th = th; // placeholder for predator/prey later
  if (th) { a.fleeFrom = th.p.clone(); a.calmT = deer ? 8 : 6; } else a.calmT = (a.calmT || 0) - dt;
  // squirrels in trees: manual position, no gravity
  if (a.ws === 'tree') { const top = GY + 1 + 3.2; a.climbY = a.calmT > 0 ? Math.min(top, (a.climbY ?? a.pos.y) + dt * 2.2) : (a.climbY ?? a.pos.y) - dt * 1.6; a.pos.set(a.tree[0], a.climbY, a.tree[1]); a.vel.set(0, 0, 0); a.R.root.rotation.order = 'YXZ'; a.R.root.rotation.x = -1.45; a.R.root.rotation.y = a.treeYaw;
    if (a.climbY <= GY + 1.02 && a.calmT <= 0) { a.ws = 'calm'; a.R.root.rotation.x = 0; a.pos.y = GY + 1; } poseAnimal(a.R, a.climbY < top - .05 ? 'run' : 'idle', a.climbY < top - .05 ? 2 : 0, dt, { mood: 'alert' }); a.modeNow = 'climb'; return null; }
  if (a.ws === 'play') { a.playT -= dt; if (a.playT <= 0 && !th) a.ws = 'calm'; steer(a, a.pos.x, a.pos.z, 0, dt); return [0, 'dead', 'calm']; }
  if (a.ws === 'calm' && th) { if (a.sp === 'opossum' && th.d < 3.5) { a.ws = 'play'; a.playT = 15 + rnd() * 10; sfx.hiss(.5); return [0, 'dead', 'calm']; }
    if (D.climb) { const t = treesNear(Math.floor(a.pos.x), Math.floor(a.pos.z), 10)[0]; if (t) { a.ws = 'totree'; a.tree = [t[0] + .5, t[1] + .5]; } else a.ws = 'flee'; }
    else if (deer || (a.sp === 'rabbit' && th.d > nr * .5 && rnd() < .6)) { a.ws = 'alert'; a.alertT = deer ? .7 + rnd() * .8 : 1 + rnd(); if (deer && th.d < nr * .45) a.alertT = .15; } else a.ws = 'flee'; a.fleeT = 4 + rnd() * 3; }
  if (a.ws === 'alert') { a.alertT -= dt; steer(a, a.pos.x, a.pos.z, 0, dt); mood = 'alert'; if (a.alertT <= 0 || (th && th.d < nr * .35)) { a.ws = 'flee'; a.fleeT = 5 + rnd() * 3; if (deer) { sfx.snort(Math.max(.2, 1 - dp / 40)); if (a.herd) for (const b of animals) if (b.herd === a.herd && !b.dead && b.ws !== 'flee') { b.ws = 'flee'; b.fleeFrom = a.fleeFrom; b.fleeT = 5 + rnd() * 3; } } else if (a.sp === 'rabbit') sfx.thud(.5); }
    const fx = a.fleeFrom ? a.fleeFrom.x - a.pos.x : dxp, fz = a.fleeFrom ? a.fleeFrom.z - a.pos.z : dzp; return [0, deer ? 'idle' : 'idle', mood, Math.atan2(fx, fz)]; }
  if (a.ws === 'totree') { const d = steer(a, a.tree[0], a.tree[1], D.spd, dt); if (d < .9) { a.ws = 'tree'; a.climbY = a.pos.y; a.treeYaw = Math.atan2(a.tree[0] - a.pos.x, a.tree[1] - a.pos.z); a.pos.x = a.tree[0] - Math.sin(a.treeYaw) * .55; a.pos.z = a.tree[1] - Math.cos(a.treeYaw) * .55; a.tree = [a.pos.x, a.pos.z]; sfx.squeak(.6); } return [Math.hypot(a.vel.x, a.vel.z), 'run', 'scared']; }
  if (a.ws === 'flee') { a.fleeT -= dt; const f = a.fleeFrom || P.pos; let fx = a.pos.x - f.x, fz = a.pos.z - f.z; const fd = Math.hypot(fx, fz) || 1; fx /= fd; fz /= fd;
    const zig = a.sp === 'rabbit' ? Math.sin(a.fleeT * 5) * .8 : deer ? Math.sin(a.fleeT * 1.3) * .3 : 0; const gx = fx - fz * zig, gz = fz + fx * zig;
    steer(a, a.pos.x + gx * 4, a.pos.z + gz * 4, D.spd * (small && a.sp !== 'rabbit' && a.sp !== 'squirrel' ? .8 : 1), dt); if (a.fleeT <= 0) { if (th) a.fleeT = 2 + rnd() * 2; else { a.ws = 'calm'; a.home.set(a.pos.x, 0, a.pos.z); if (a.herd) { a.herd.x = a.pos.x; a.herd.z = a.pos.z; } a.t = 0; } }
    return [Math.hypot(a.vel.x, a.vel.z), 'run', 'scared']; }
  // calm: graze, wander, rest. Raccoons and opossums sleep through the day, foxes yip at night
  const nocturnal = a.sp === 'raccoon' || a.sp === 'opossum'; const hx = a.herd ? a.herd.x : a.home.x, hz = a.herd ? a.herd.z : a.home.z, R0 = deer ? 9 : a.sp === 'fox' ? 10 : 5;
  if (a.t <= 0) { a.t = 3 + rnd() * (deer ? 8 : 6); const r = rnd() * R0, an = rnd() * 6.28; a.goal = [hx + Math.cos(an) * r, hz + Math.sin(an) * r];
    const restP = nocturnal && !night ? .85 : deer ? .62 : .5; a.rest = rnd() < restP ? (nocturnal && !night ? 'sleep' : deer ? (night && rnd() < .4 ? 'lie' : rnd() < .7 ? 'eat' : 'idle') : ['sniff', 'eat', 'idle', 'sit'][Math.floor(rnd() * 4)]) : null; if (a.rest === 'sit' && small) a.rest = 'idle'; }
  if (a.sp === 'fox' && night && rnd() < dt * .02 && dp < 50) sfx.yip(1 - dp / 55);
  if (a.rest) { steer(a, a.pos.x, a.pos.z, 0, dt); return [0, a.rest, mood]; }
  const d = steer(a, a.goal[0], a.goal[1], deer ? 1.3 : a.sp === 'rabbit' ? 1.6 : 1, dt); return [Math.hypot(a.vel.x, a.vel.z), d < .4 ? 'idle' : 'walk', mood]; }
function lookCarcass() { aim(); let best = null; for (const a of animals) { if (!a.dead || !a.D.wild || a.harvested || (a.V.inf && !a.hv) || ((a.hv & HV.meat) && (!a.D.meat.some(([k]) => k === 'antler') || (a.hv & HV.ant)))) continue; const s = a.D.sc, c = a.pos, hb = a.D.hit || [.4, .8];
    _mn.set(c.x - hb[0] * 1.6 * s, c.y, c.z - hb[0] * 1.6 * s); _mx.set(c.x + hb[0] * 1.6 * s, c.y + .5 * s, c.z + hb[0] * 1.6 * s); const t = rayBox(eyeV, dirV, _mn, _mx); if (t !== null && t < 3 && (!best || t < best.t)) best = { a, t }; } if (!best || (state.target && state.target.dist < best.t - .2 && Wd.solid(state.target.x, state.target.y, state.target.z))) return null; return best.a; }
// harvesting in steps (Lucas: skinning needs a knife, antlers need a saw): skin -> hide or pelt, butcher -> meat, saw -> antlers
const blade = () => haveAny(['knife']), HV = { skin: 1, meat: 2, ant: 4 };
const smallGame = a => a.D.kind === 'small' || a.D.kind === 'fox';
function carcassDrop(a, list) { const got = []; for (const [k, n] of list) { if (!give(k, n, true)) addWItem(k, n, a.pos.x, a.pos.y + .05, a.pos.z, rnd() * 6); got.push(n + ' ' + itemLabel(k).toLowerCase()); } drawHotbar(); return got.join(', '); }
function carcassVisual(a) { a.V = { ...a.V, skinned: (a.hv & HV.skin) ? 1 : 0, noAntler: (a.hv & HV.ant) ? 1 : 0, skel: (a.hv & HV.meat) ? 1 : a.V.skel, inf: (a.hv & HV.meat) ? 2 : a.V.inf }; animalVisual(a); a.R.root.rotation.order = 'XYZ'; a.R.root.rotation.x = 0; if (hooks.aHarv && !a.netApplying) hooks.aHarv(a); }
function harvestCarcass(a) { a.hv = a.hv || 0; const D = a.D, deer = D.kind === 'deer', kn = blade(), sw = haveAny(['saw']), at = a.pos.clone().setY(a.pos.y + .25), hide = D.meat.filter(([k]) => k === 'hide' || k === 'pelt'), meat = D.meat.filter(([k]) => k === 'venison' || k === 'gamemeat'), ant = D.meat.filter(([k]) => k === 'antler'), acts = [];
  const go = (label, dur, anim, tool, fn) => () => startTask({ label, dur, anim, tool, at, col: 0x6a0f0c, skill: 'agi', done: fn });
  if (smallGame(a) && !(a.hv & HV.meat)) acts.push({ label: 'Skin and clean', hint: kn ? `Knife · about ${a.sp === 'rabbit' || a.sp === 'squirrel' ? 4 : 6} s · ${D.meat.map(([k, n]) => n + ' ' + itemLabel(k).toLowerCase()).join(', ')}` : 'Needs a knife', ok: !!kn,
    fn: go(`Skinning the ${D.name.toLowerCase()}…`, a.sp === 'rabbit' || a.sp === 'squirrel' ? 4 : 6, 'cut', 'knife', () => { a.hv |= HV.skin | HV.meat; toast('Harvested: ' + carcassDrop(a, D.meat)); addXP(4); carcassVisual(a); a.remainsT = 90; }) });
  if (!smallGame(a)) {
    if (!(a.hv & HV.skin)) acts.push({ label: 'Skin', hint: kn ? `Knife · about ${D.sc < .8 ? 5 : 9} s · ${hide.map(([k, n]) => n + ' ' + itemLabel(k).toLowerCase()).join(', ') || 'hide'}` : 'Needs a knife', ok: !!kn,
      fn: go(`Skinning the ${D.name.toLowerCase()}…`, D.sc < .8 ? 5 : 9, 'cut', 'knife', () => { a.hv |= HV.skin; toast('Skinned: ' + (carcassDrop(a, hide) || 'nothing usable')); addXP(4); carcassVisual(a); }) });
    if (!(a.hv & HV.meat)) acts.push({ label: 'Butcher', hint: !(a.hv & HV.skin) ? 'Skin it first' : kn ? `Knife · about ${D.sc < .8 ? 4 : 8} s · ${meat.map(([k, n]) => n + ' ' + itemLabel(k).toLowerCase()).join(', ')}` : 'Needs a knife', ok: !!kn && !!(a.hv & HV.skin),
      fn: go(`Butchering the ${D.name.toLowerCase()}…`, D.sc < .8 ? 4 : 8, 'cut', 'knife', () => { a.hv |= HV.meat; toast('Butchered: ' + carcassDrop(a, meat)); addXP(5); carcassVisual(a); a.remainsT = 120; }) });
    if (ant.length && !(a.hv & HV.ant)) acts.push({ label: 'Saw off the antlers', hint: sw ? 'Saw · about 5 s' : 'Needs a saw', ok: !!sw,
      fn: go('Sawing off the antlers…', 5, 'saw', 'saw', () => { a.hv |= HV.ant; toast('Took: ' + carcassDrop(a, ant)); addXP(3); carcassVisual(a); }) }); }
  if (!acts.length) { toast('Nothing left worth taking'); return; }
  openMenu(D.name, deer ? 'Field dressing' : 'Small game', kn ? 'Work in steps. Each one takes time and you have to stay put, so check for infected first.' : 'You need a knife to skin or butcher it' + (ant.length ? ', and a saw for the antlers.' : '.'), acts); }
const compass = (dx, dz) => ['north', 'north-west', 'west', 'south-west', 'south', 'south-east', 'east', 'north-east'][((Math.round(Math.atan2(-dx, -dz) / (Math.PI / 4)) % 8) + 8) % 8];
function threats(from, r) { const out = []; for (const z of zombies) if (!z.dead && z.state !== 'dormant' && z.pos.distanceTo(from) < r) out.push({ z, p: z.pos, d: z.pos.distanceTo(from), key: 'z' + z.zid });
  for (const b of animals) if (b.hostile && !b.dead && b.pos.distanceTo(from) < r) out.push({ a: b, p: b.pos, d: b.pos.distanceTo(from), key: 'a' + b.id }); return out.sort((p, q) => p.d - q.d); }
function steer(a, tx, tz, speed, dt) { const dx = tx - a.pos.x, dz = tz - a.pos.z, d = Math.hypot(dx, dz); let vx = 0, vz = 0; if (d > .05) { vx = dx / d * speed; vz = dz / d * speed; }
  a.vel.x = lerp(a.vel.x, vx, clamp(dt * 6, 0, 1)); a.vel.z = lerp(a.vel.z, vz, clamp(dt * 6, 0, 1)); return d; }
function biteThreat(a, th, dt) { a.atk -= dt; if (a.atk > 0) return; a.atk = 1; a.mode = 'attack'; sfx.growl(.8); const dir = new THREE.Vector3(th.p.x - a.pos.x, 0, th.p.z - a.pos.z).normalize();
  if (th.z) { hurtZombie(th.z, 17 * (a.sp === 'rott' ? 1.3 : 1), dir, rnd() < .5 ? 'lL' : 'lR', .7); th.z.stun = Math.max(th.z.stun || 0, .35); } else hurtAnimal(th.a, 15, dir); burst(th.p.clone().setY(th.p.y + .5), 0x6a0f0c, 5, 2); }
function updateAnimals(dt) { if (state.netGuest) { aPuppets(dt); return; } const night = state.clock > 20 * 60 || state.clock < 5.5 * 60; const RT = hooks.remoteTargets ? hooks.remoteTargets() : [];
  for (const a of animals) { a.t -= dt; a.bark -= dt; a.atk -= 0; const dxp = P.pos.x - a.pos.x, dzp = P.pos.z - a.pos.z, dp = Math.hypot(dxp, dzp); let speed = 0, mode = 'idle', mood = 'calm', look = 0; a.vel.y -= 26 * dt;
    if (a.harvested) continue; if (a.remainsT > 0 && dp > 25) { a.remainsT -= dt; if (a.remainsT <= 0) { a.harvested = true; scene.remove(a.R.root); continue; } } if (a.dead) { a.dead += dt; poseAnimal(a.R, 'dead', 0, dt); { const k = Math.pow(.01, dt); a.vel.x *= k; a.vel.z *= k; } moveBody(a, .25, .6, dt); continue; }
    if (dp > 70 && !a.owned && !RT.some(r => r.p.distanceTo(a.pos) < 70)) { a.vel.x = a.vel.z = a.vel.y = 0; continue; } // far away: freeze (cheap)
    if (a.burn > 0) { a.burn -= dt; a.hp -= 9 * dt; if (rnd() < dt * 10) burst(a.pos.clone().setY(a.pos.y + .5), 0xff7a20, 1, 1); if (a.hp <= 0) killAnimal(a); }
    if (a.hostile) { // infected dog: hunts the player and companions
      const tg = []; if (!P.dead && (dp < (night ? 30 : 24) * (state.crouch ? .6 : 1) || a.alert > 0)) tg.push({ p: P.pos, d: dp, pl: true }); for (const b of animals) if (b.owned && !b.dead && !b.downed && b.pos.distanceTo(a.pos) < 14) tg.push({ p: b.pos, d: b.pos.distanceTo(a.pos), b });
      for (const r of RT) { const d = r.p.distanceTo(a.pos); if (d < (night ? 30 : 24) * (r.crouch ? .6 : 1) || a.alert > 0) tg.push({ p: r.p, d, peer: r.peer }); }
      a.alert = (a.alert || 0) - dt; tg.sort((p, q) => p.d - q.d); const t = tg[0];
      if (t) { mood = 'angry'; const sp = a.D.spd * (a.crawl ? .32 : a.V.skel ? 1.05 : .95) * (a.V.inf === 2 ? .9 : 1) * (a.D.kind === 'deer' ? .68 : 1); const d = steer(a, t.p.x, t.p.z, t.d < 1.2 ? 0 : sp, dt); speed = Math.hypot(a.vel.x, a.vel.z); mode = a.crawl ? 'crawl' : speed > .3 ? 'run' : 'attack';
        if (d < 1.35 && Math.abs(t.p.y - a.pos.y) < 1.4) { a.atk -= dt; mode = 'attack'; if (a.atk <= 0) { a.atk = .85; sfx.growl(1); if (t.pl) { P.hp -= (6 + rnd() * 4) * (a.sp === 'rott' ? 1.4 : 1) * (1 - ARMOR()); P.hurtT = .3; sfx.hurt(); } else if (t.peer) { if (hooks.hurtRemote) hooks.hurtRemote(t.peer, (6 + rnd() * 4) * (a.sp === 'rott' ? 1.4 : 1), 0, 0, .3); } else { t.b.hp -= 9; t.b.hurtT = 1; } } }
        if (a.bark <= 0 && t.d < 26) { a.bark = 2.5 + rnd() * 3; sfx.snarl(1 - t.d / 30); } }
      else { if (a.t <= 0) { a.t = 2 + rnd() * 5; a.dir = rnd() * 6.28; a.idle = rnd() < .45; } if (!a.idle) steer(a, a.pos.x + Math.cos(a.dir) * 3, a.pos.z + Math.sin(a.dir) * 3, a.crawl ? .5 : 1.1, dt); else steer(a, a.pos.x, a.pos.z, 0, dt); speed = Math.hypot(a.vel.x, a.vel.z); mode = a.crawl ? 'crawl' : speed > .2 ? 'walk' : 'sniff'; }
    } else if (a.downed) { mode = 'lie'; mood = 'scared'; steer(a, a.pos.x, a.pos.z, 0, dt); if (a.bark <= 0) { a.bark = 7; if (dp < 30) sfx.whine(1 - dp / 30); }
    } else if (a.owned && a.D.kind === 'dog') { // companion dog
      a.hp = Math.min(a.maxHp, a.hp + dt * .6); if (a.hp <= 0) { a.downed = true; toast(aName(a) + ' is badly hurt. Treat the wounds with a bandage or first aid kit'); continue; }
      const th = threats(a.pos, 24); const near = th.find(t => t.d < 9 || t.p.distanceTo(P.pos) < 8);
      for (const t of th) if (!a.warned.has(t.key) && t.d < 22) { a.warned.add(t.key); if (a.bark <= 0) { a.bark = 1.6; sfx.bark(1); } toast(`${aName(a)} growls toward the ${compass(t.p.x - P.pos.x, t.p.z - P.pos.z)}`); break; }
      if (near && a.hp > a.maxHp * .28 && a.cmd !== 'stay') { mood = 'angry'; const d = steer(a, near.p.x, near.p.z, near.d < 1.1 ? 0 : a.D.spd, dt); speed = Math.hypot(a.vel.x, a.vel.z); mode = speed > .4 ? 'run' : 'attack'; if (d < 1.4) biteThreat(a, near, dt);
        if (near.z && d < 1.6) { a.hitT = (a.hitT ?? 1.2) - dt; if (a.hitT <= 0) { a.hitT = 1.3; a.hp -= 7 * near.z.T.dmg; burst(a.pos.clone().setY(a.pos.y + .5), 0x6a0f0c, 3, 1.5); } } }
      else if (near && a.hp <= a.maxHp * .28) { mood = 'scared'; steer(a, P.pos.x, P.pos.z, a.D.spd, dt); speed = Math.hypot(a.vel.x, a.vel.z); mode = 'run'; if (a.bark <= 0) { a.bark = 4; sfx.whine(.8); } }
      else if (a.showT > 0 && a.show) { a.showT -= dt; const w = a.show; if (!WITEMS.includes(w)) a.showT = 0; const dd = Math.hypot(w.x - a.pos.x, w.z - a.pos.z); if (dd > .9) { steer(a, w.x, w.z, dd > 4 ? 4 : 1.6, dt); speed = Math.hypot(a.vel.x, a.vel.z); mode = speed > 3 ? 'run' : 'walk'; } else { steer(a, a.pos.x, a.pos.z, 0, dt); mode = 'sit'; mood = 'happy'; if (!a.showBark) { a.showBark = 1; sfx.bark(.7); toast(`${aName(a)} found ${itemLabel(w.k).toLowerCase()}`); } if (dp < 2) a.showT = 0; } }
      else if (a.cmd === 'stay' || a.cmd === 'sit' || a.cmd === 'lie') { steer(a, a.stayAt.x, a.stayAt.z, Math.hypot(a.stayAt.x - a.pos.x, a.stayAt.z - a.pos.z) > .6 ? 1.6 : 0, dt); speed = Math.hypot(a.vel.x, a.vel.z); mode = speed > .2 ? 'walk' : a.cmd === 'lie' ? 'lie' : 'sit'; look = 0; }
      else { // follow: a little behind and to the side
        const ox = dp > .1 ? -dxp / dp : Math.sin(P.yaw), oz = dp > .1 ? -dzp / dp : Math.cos(P.yaw), bx = P.pos.x + ox * 2, bz = P.pos.z + oz * 2, d = Math.hypot(bx - a.pos.x, bz - a.pos.z);
        if (dp > 45) { a.pos.set(bx, P.pos.y + .2, bz); a.vel.set(0, 0, 0); }
        const sp = dp > 9 ? a.D.spd : dp > 4.5 ? 2.4 : dp > 2.8 ? 1.2 : 0; steer(a, bx, bz, sp, dt); speed = Math.hypot(a.vel.x, a.vel.z); mode = speed > 3 ? 'run' : speed > 1.6 ? 'trot' : speed > .15 ? 'walk' : (a.idleT = (a.idleT || 0) + dt) > 12 ? 'lie' : a.idleT > 6 ? 'sit' : 'idle'; if (speed > .15) a.idleT = 0; mood = dp < 3 && a.petT > 0 ? 'happy' : 'calm';
        a.scan -= dt; if (a.scan <= 0) { a.scan = 35 + rnd() * 25; let best = null, bd = 14; for (const w of WITEMS) { if (a.found.has(w)) continue; const dd = Math.hypot(w.x - a.pos.x, w.z - a.pos.z); if (dd < bd && Math.abs(w.y - a.pos.y) < 2.2) { bd = dd; best = w; } } if (best) { a.found.add(best); a.show = best; a.showT = 14; a.showBark = 0; } } }
      a.petT -= dt;
    } else if (a.D.wild) { const r = wildTick(a, dt, dp, dxp, dzp, night); if (!r) continue; [speed, mode, mood] = r; if (r[3] != null) look = clamp(Math.atan2(Math.sin(r[3] - a.R.root.rotation.y), Math.cos(r[3] - a.R.root.rotation.y)), -1, 1);
    } else { // strays and cats
      const cat = a.D.kind === 'cat', danger = threats(a.pos, 9)[0];
      if (a.owned && cat) { a.hp = Math.min(a.maxHp, a.hp + dt * .3); }
      if (danger) { const fx = a.pos.x - danger.p.x, fz = a.pos.z - danger.p.z, fd = Math.hypot(fx, fz) || 1; steer(a, a.pos.x + fx / fd * 4, a.pos.z + fz / fd * 4, a.D.spd, dt); speed = Math.hypot(a.vel.x, a.vel.z); mode = 'run'; mood = 'scared'; }
      else if (a.eatT > 0) { a.eatT -= dt; steer(a, a.pos.x, a.pos.z, 0, dt); mode = 'eat'; mood = 'happy'; }
      else if (!a.owned && dp < 7 && a.trust < 30) { const sp = dp < 4 ? 3 : 0; if (sp) steer(a, a.pos.x - dxp / dp * 3, a.pos.z - dzp / dp * 3, sp, dt); else steer(a, a.pos.x, a.pos.z, 0, dt); speed = Math.hypot(a.vel.x, a.vel.z); mode = speed > .2 ? 'trot' : 'idle'; mood = a.sp === 'rott' && dp < 3.5 ? 'angry' : 'scared';
        if (a.bark <= 0 && !cat && dp < 5) { a.bark = 3 + rnd() * 3; (a.sp === 'rott' ? sfx.growl : sfx.bark)(.7); } if (cat && a.bark <= 0 && dp < 3) { a.bark = 4; sfx.hiss(.6); } look = Math.atan2(dxp, dzp) - a.R.root.rotation.y; }
      else if (!a.owned && dp < 9 && a.trust >= 30 && !cat) { const d = steer(a, P.pos.x, P.pos.z, dp > 2.4 ? 1.2 : 0, dt); speed = Math.hypot(a.vel.x, a.vel.z); mode = speed > .15 ? 'walk' : 'sit'; mood = a.trust > 50 ? 'happy' : 'calm'; }
      else { const R0 = cat ? 6 : 9; if (a.t <= 0) { a.t = 3 + rnd() * 7; const r = rnd() * R0, an = rnd() * 6.28; a.goal = [a.home.x + Math.cos(an) * r, a.home.z + Math.sin(an) * r]; a.rest = rnd() < (cat ? .55 : .4) ? (cat ? ['sit', 'lie', 'sleep', 'sniff'] : ['sit', 'lie', 'sniff'])[Math.floor(rnd() * (cat ? 4 : 3))] : null; }
        if (a.rest) { steer(a, a.pos.x, a.pos.z, 0, dt); mode = a.rest; } else { const d = steer(a, a.goal[0], a.goal[1], 1, dt); speed = Math.hypot(a.vel.x, a.vel.z); mode = d < .4 ? 'idle' : 'walk'; }
        if (a.owned && cat && dp < 6 && a.petT > -20) { const d = steer(a, P.pos.x, P.pos.z, dp > 1.4 ? 1.1 : 0, dt); speed = Math.hypot(a.vel.x, a.vel.z); mode = speed > .15 ? 'walk' : 'sit'; mood = 'happy'; } }
      a.petT -= dt; if (a.petT > 0) { mood = 'happy'; } if (cat && dp < 10 && rnd() < dt * (a.owned ? .08 : .03)) sfx.meow(1 - dp / 12); }
    if (a.hurtT > 0) { a.hurtT -= dt; mood = 'scared'; }
    const [bx, bz] = moveBody(a, a.D.kind === 'cat' ? .18 : a.D.kind === 'small' ? .14 : a.D.kind === 'deer' ? .34 : .28, a.D.kind === 'deer' ? 1.3 : .7, dt); if ((bx || bz) && a.ground) { const fy = Math.floor(a.pos.y); const ax = Math.floor(a.pos.x + Math.sign(a.vel.x || 1e-3) * .5), az = Math.floor(a.pos.z + Math.sign(a.vel.z || 1e-3) * .5); if (!solid(ax, fy + 1, az) && !solid(ax, fy + 2, az)) a.vel.y = 7.2; else { a.t = 0; } }
    const hs = Math.hypot(a.vel.x, a.vel.z); if (hs > .15) { const ty = Math.atan2(a.vel.x, a.vel.z); let dy = ty - a.R.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.R.root.rotation.y += dy * Math.min(1, dt * 8); }
    else if (dp < 6 && !a.D.wild && (a.owned || a.trust >= 30 || a.hostile)) { look = clamp(Math.atan2(Math.sin(Math.atan2(dxp, dzp) - a.R.root.rotation.y), Math.cos(Math.atan2(dxp, dzp) - a.R.root.rotation.y)), -.9, .9); }
    if (a.mode === 'attack' && a.atk > .6 && mode !== 'attack') mode = 'attack';
    a.modeNow = mode; a.moodNow = mood; a.lookNow = look; a.spNow = speed || hs; poseAnimal(a.R, mode, speed || hs, dt, { mood, look }); } }
function killAnimal(a, by = null) { const xp = n => { if (by && hooks.aKill) hooks.aKill(by, n); else addXP(n); }; if (a.dead) return; a.dead = .001; a.hp = 0; a.downed = false; if (a.hostile) { xp(18); if (!by) stats.kills++; if (a.V.fungal) spores(a.pos.clone().setY(a.pos.y + .5), a.pos.distanceTo(P.pos), 3.2, 6); } else if (a.D.wild) { xp(a.D.kind === 'deer' ? 12 : 4); if (a.ws === 'tree') { a.ws = 'calm'; a.R.root.rotation.x = 0; } } else { sfx.whine(.6); if (a.owned) toast(aName(a) + ' died'); } }
function hurtAnimal(a, dmg, dir, by = null) { if (a.dead) return; if (a.remote) { if (hooks.aHit) hooks.aHit(a, dmg, dir); a.hurtT = 1.2; burst(a.pos.clone().setY(a.pos.y + .45), 0x6a0f0c, 8, 2.5); sfx.hit(); return; } a.hp -= dmg; a.hurtT = 1.2; burst(a.pos.clone().setY(a.pos.y + .45), 0x6a0f0c, 8, 2.5); sfx.hit(); if (dir) { a.vel.x += dir.x * 3; a.vel.z += dir.z * 3; }
  if (a.D.wild && !a.hostile) { a.ws = a.ws === 'tree' ? 'tree' : 'flee'; a.fleeFrom = P.pos.clone(); a.fleeT = 7; a.calmT = 10; if (a.D.kind === 'deer') sfx.snort(1); else sfx.squeak(1); }
  else if (!a.hostile) { a.trust = Math.max(0, a.trust - 40); sfx.whine(.8); if (a.owned && a.hp <= 0) { a.hp = 0; a.downed = true; toast(aName(a) + ' is down. Treat the wounds before it is too late'); a.downT = 300; return; } }
  else a.alert = 8; if (a.hp <= 0) killAnimal(a, by); }
function rayAnimal(o, d, maxD) { let best = null; for (const a of animals) { if (a.dead) continue; const s = a.D.sc * (a.D.kind === 'cat' ? .55 : 1) * (a.D.hitS || 1), c = a.pos, fx = Math.sin(a.R.root.rotation.y), fz = Math.cos(a.R.root.rotation.y);
    const cx = c.x + fx * .2 * s, cz = c.z + fz * .2 * s, r = .42 * s; _mn.set(cx - r, c.y, cz - r); _mx.set(cx + r, c.y + (a.crawl ? .45 : .8) * s * (a.D.hitH || 1), cz + r); const t = rayBox(o, d, _mn, _mx); if (t !== null && t < maxD && (!best || t < best.t)) best = { a, t }; } return best; }
// interaction: feed, pet, adopt, commands
const foodIn = (tab) => { const s = cur(); if (s && tab[s.k]) return state.sel; const i = slots.findIndex(q => q && tab[q.k]); return i; };
function lookAnimal() { aim(); const h = rayAnimal(eyeV, dirV, 3.2); if (!h || h.a.hostile || h.a.D.wild) return null; if (state.target && state.target.dist < h.t - .2) return null; return h.a; }
function animalPrompt(a) { const tab = a.D.kind === 'cat' ? CAT_FOOD : ANIM_FOOD, s = cur();
  if (a.dead) return ''; if (a.downed) return `Treat ${aName(a)}'s wounds`; if (a.owned) return `${aName(a)} · ${a.D.kind === 'cat' ? 'pet or care' : 'commands'}`;
  if (s && tab[s.k]) return `Offer ${itemLabel(s.k).toLowerCase()} to the ${bName(a)}`; return a.trust >= 40 ? `Pet the ${bName(a)}` : `${aName(a)} (wary: offer food)`; }
function openMenu(title, sub, info, acts) { state.actF = null; $('actT').textContent = title; $('actC').textContent = sub; $('actBar').style.width = '0%'; $('actI').innerHTML = info; const box = $('actL'); box.innerHTML = '';
  acts.forEach(ac => { const b = document.createElement('button'); b.className = 'act' + (ac.ok === false ? ' off' : ''); b.innerHTML = `<b>${ac.label}</b><span>${ac.hint || ''}</span>`; if (ac.ok !== false && !box.querySelector('[data-first]')) b.dataset.first = '1'; b.onclick = () => { if (ac.ok === false) { toast(ac.hint); return; } if (!ac.keep) closeOv('actOv'); ac.fn(); }; box.appendChild(b); }); openOv('actOv'); }
function feedAnimal(a, i) { const s = slots[i], tab = a.D.kind === 'cat' ? CAT_FOOD : ANIM_FOOD, v = tab[s.k]; take(i); a.trust = Math.min(100, a.trust + v); a.fed++; a.eatT = 3; a.hp = Math.min(a.maxHp, a.hp + 15); sfx.pickup();
  if (!a.owned) { toast(a.trust >= 70 ? `The ${bName(a)} trusts you now` : a.trust >= 30 ? `The ${bName(a)} eats and edges closer` : `It snatches the food and backs off`); if (a.trust >= 70 && a.fed >= 2) setTimeout(() => adoptMenu(a), 900); } else toast(`${aName(a)} eats happily`); }
function adoptMenu(a) { const dog = a.D.kind === 'dog', def = dog ? (animals.some(b => b.owned && b.name === 'Scout') ? 'Buddy' : 'Scout') : 'Whiskers';
  openMenu(dog ? 'A new companion' : 'A cat chooses you', a.D.name + ' · ' + a.D.id, `This ${bName(a)} has decided to stay with you. Give ${dog ? 'it' : 'it'} a name:<br><input id="petName" maxlength="16" value="${def}" style="margin-top:8px;width:100%;font:inherit;font-size:16px;padding:6px 8px;border-radius:6px;border:1px solid #666;background:#1d1b18;color:#f2ece0">`,
    [{ label: 'Adopt', hint: dog ? 'It will follow you, warn you about infected and fight beside you' : 'It will live where you adopt it and keep you company', fn: () => { a.name = (($('petName')?.value) || def).trim().slice(0, 16) || def; a.owned = true; a.trust = Math.max(a.trust, 70); a.cmd = 'follow'; a.home.copy(a.pos); addXP(40); toast(`${a.name} is now yours`); sfx.bark?.(.6); } },
     { label: 'Not now', hint: 'It will stay around here', fn: () => {} }]); setTimeout(() => $('petName')?.focus(), 50); }
function petAnimal(a) { if (a.petT > 0) { toast(`${aName(a)} leans into your hand`); return; } a.petT = 6; a.trust = Math.min(100, a.trust + 4); if (a.D.kind === 'cat') sfx.purr(.8); else sfx.whine(.35); toast(a.D.kind === 'cat' ? `${aName(a)} purrs` : `${aName(a)} wags ${a.sp === 'rott' ? 'its whole back end' : 'its tail'}`); }
const DOG_GEAR = { collar: ['collar', 'Leather collar'], harness: ['harness', 'Tactical harness'], dogbags: ['bags', 'Saddlebags'] };
function dogMenu(a) { const tab = ANIM_FOOD, fi = foodIn(tab), acts = [];
  acts.push({ label: 'Pet', hint: 'Builds trust', fn: () => petAnimal(a) });
  acts.push(a.cmd === 'follow' ? { label: 'Stay here', hint: 'Waits at this spot and guards it', fn: () => { a.cmd = 'stay'; a.stayAt = a.pos.clone(); toast(`${aName(a)} stays`); } } : { label: 'Follow me', hint: 'Comes with you', fn: () => { a.cmd = 'follow'; toast(`${aName(a)} follows you`); sfx.bark(.5); } });
  acts.push({ label: 'Sit', hint: 'Sits and waits here', fn: () => { a.cmd = 'sit'; a.stayAt = a.pos.clone(); } }, { label: 'Lie down', hint: 'Lies down and waits here', fn: () => { a.cmd = 'lie'; a.stayAt = a.pos.clone(); } });
  acts.push({ label: 'Feed', hint: fi >= 0 ? 'Give ' + itemLabel(slots[fi].k).toLowerCase() : 'Needs dog food, treats, beans or meat', ok: fi >= 0, fn: () => feedAnimal(a, fi) });
  if (a.hp < a.maxHp * .95) { const bi = slots.findIndex(q => q && (q.k === 'bandage' || q.k === 'medkit')); acts.push({ label: 'Treat wounds', hint: bi >= 0 ? 'Use ' + itemLabel(slots[bi].k).toLowerCase() : 'Needs a bandage or first aid kit', ok: bi >= 0, fn: () => treatAnimal(a, bi) }); }
  for (const [k, [g, nm]] of Object.entries(DOG_GEAR)) { if (a.gear[g]) acts.push({ label: 'Take off ' + nm.toLowerCase(), hint: 'Back into your bag', fn: () => { if (g === 'bags' && (CONT.get('dog' + a.id)?.items.length)) { toast('Empty the saddlebags first'); return; } if (!give(k, 1, true)) return; delete a.gear[g]; animalVisual(a); toast('Took off the ' + nm.toLowerCase()); } });
    else if (countOf(k)) acts.push({ label: 'Put on ' + nm.toLowerCase(), hint: g === 'bags' ? 'Carries 8 extra item stacks' : g === 'harness' ? 'Takes 30% less damage' : 'Shows it belongs to someone', fn: () => { const i = slots.findIndex(q => q && q.k === k); take(i); a.gear[g] = g === 'collar' ? 'leather' : g === 'harness' ? 'tac' : 1; if (g === 'harness') a.maxHp = a.D.hp * 1.3; animalVisual(a); toast(`${aName(a)} wears the ${nm.toLowerCase()}`); } }); }
  if (a.gear.bags) acts.push({ label: 'Open saddlebags', hint: 'Store and take items', fn: () => { if (!CONT.has('dog' + a.id)) CONT.set('dog' + a.id, { items: [] }); openLoot('dog' + a.id, aName(a) + "'s saddlebags"); } });
  acts.push({ label: 'Rename', hint: 'Currently ' + aName(a), fn: () => renameMenu(a) });
  openMenu(aName(a), `${a.D.name} · health ${Math.round(a.hp)}/${Math.round(a.maxHp)} · trust ${Math.round(a.trust)}`, `${a.cmd === 'follow' ? 'Following you.' : a.cmd === 'stay' ? 'Staying put and guarding.' : a.cmd === 'sit' ? 'Sitting.' : 'Lying down.'} It warns you when infected are near, fights them and sniffs out loose items.`, acts); }
function catMenu(a) { const fi = foodIn(CAT_FOOD); openMenu(aName(a), `${a.D.name} · trust ${Math.round(a.trust)}`, 'Cats do their own thing. This one lives around here and comes to say hello.', [
  { label: 'Pet', hint: 'It might purr', fn: () => petAnimal(a) }, { label: 'Feed', hint: fi >= 0 ? 'Give ' + itemLabel(slots[fi].k).toLowerCase() : 'Needs cat food, beans or meat', ok: fi >= 0, fn: () => feedAnimal(a, fi) },
  { label: 'Live here', hint: 'Make this spot its home', fn: () => { a.home.copy(a.pos); toast(`${aName(a)} settles in`); } }, { label: 'Rename', hint: 'Currently ' + aName(a), fn: () => renameMenu(a) }]); }
function renameMenu(a) { openMenu('Rename', a.D.name, `<input id="petName" maxlength="16" value="${aName(a)}" style="width:100%;font:inherit;font-size:16px;padding:6px 8px;border-radius:6px;border:1px solid #666;background:#1d1b18;color:#f2ece0">`, [{ label: 'Save name', fn: () => { const v = ($('petName')?.value || '').trim().slice(0, 16); if (v) a.name = v; } }]); setTimeout(() => $('petName')?.focus(), 50); }
function treatAnimal(a, i) { const k = slots[i].k; startTask({ label: `Treating ${aName(a)}…`, dur: k === 'medkit' ? 5 : 3, anim: 'hands', tool: k, at: a.pos.clone().setY(a.pos.y + .4), col: 0xe0d8c8, done: () => { const j = slots.findIndex(q => q && q.k === k); if (j < 0) return; treatAnimalNow(a, j); } }); }
function treatAnimalNow(a, i) { const k = slots[i].k; take(i); a.hp = Math.min(a.maxHp, a.hp + (k === 'medkit' ? 70 : 30)); if (a.downed) { a.downed = false; a.hp = Math.max(a.hp, a.maxHp * .35); toast(`${aName(a)} gets back on its feet`); } else toast(`You patch up ${aName(a)}`); sfx.pickup(); }
function interactAnimal(a) { if (state.netGuest) { toast('Only the host can tame and command animals for now'); return; } const tab = a.D.kind === 'cat' ? CAT_FOOD : ANIM_FOOD, s = cur();
  if (a.downed) { const bi = slots.findIndex(q => q && (q.k === 'bandage' || q.k === 'medkit')); if (bi < 0) { toast('You need a bandage or first aid kit'); return; } treatAnimal(a, bi); return; }
  if (a.owned) { a.D.kind === 'cat' ? catMenu(a) : dogMenu(a); return; }
  if (s && tab[s.k]) { feedAnimal(a, state.sel); return; } if (a.trust >= 40) { petAnimal(a); if (a.trust >= 70 && a.fed >= 2) adoptMenu(a); return; } toast(a.D.kind === 'cat' ? 'It flattens its ears. Try holding out some food' : 'It backs away. Hold some food in your hand and offer it'); }
const sv = new THREE.Vector3();

// ---- multiplayer: on a joined player's game the animals are puppets of the host's ----
function aPuppets(dt) { for (const a of animals) { if (a.harvested) { if (a.R.root.parent) scene.remove(a.R.root); continue; }
  if (a.netP) { if (a.netP.distanceTo(a.pos) > 6) a.pos.copy(a.netP); else a.pos.lerp(a.netP, Math.min(1, dt * 8)); let d = a.netYaw - a.R.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); a.R.root.rotation.y += d * Math.min(1, dt * 8); }
  if (a.hurtT > 0) a.hurtT -= dt;
  if (a.dead) { a.dead += dt; poseAnimal(a.R, 'dead', 0, dt); continue; } poseAnimal(a.R, a.netMode || 'idle', a.netSpeed || 0, dt, { mood: a.netMood || 'calm', look: a.netLook || 0 }); } }
function aState(a, i) { return [i, Math.round(a.pos.x * 100), Math.round(a.pos.y * 100), Math.round(a.pos.z * 100), Math.round(a.R.root.rotation.y * 100), a.dead ? 'dead' : a.modeNow || 'idle', Math.round((a.spNow || 0) * 10), a.moodNow || 'calm', Math.round((a.lookNow || 0) * 100),
  (a.dead ? 1 : 0) | (a.owned ? 2 : 0) | (a.downed ? 4 : 0) | (a.harvested ? 8 : 0), a.hv || 0]; }
function aApply(r) { const a = animals[r[0]]; if (!a) return; a.remote = true; (a.netP || (a.netP = new THREE.Vector3())).set(r[1] / 100, r[2] / 100, r[3] / 100); a.netYaw = r[4] / 100; a.netMode = r[5]; a.netSpeed = r[6] / 10; a.netMood = r[7]; a.netLook = r[8] / 100;
  const f = r[9]; a.owned = !!(f & 2); a.downed = !!(f & 4); if ((f & 1) && !a.dead) { a.dead = .001; a.hp = 0; } if (!(f & 1) && a.dead) { a.dead = 0; }
  if ((r[10] || 0) !== (a.hv || 0)) { a.hv = r[10]; a.netApplying = true; try { carcassVisual(a); } finally { a.netApplying = false; } }
  if ((f & 8) && !a.harvested) { a.harvested = true; scene.remove(a.R.root); } }
function aLook(a, V, gear, name) { a.V = V || a.V; a.gear = gear || {}; a.name = name ?? a.name; a.netApplying = true; try { animalVisual(a); } finally { a.netApplying = false; } }

export { aPuppets, aState, aApply, aLook, killAnimal as killAnimalNet, animals, animalVisual, spawnAnimal, spawnAnimals, lookCarcass, blade, carcassVisual, harvestCarcass, updateAnimals, hurtAnimal, rayAnimal, 
  lookAnimal, animalPrompt, adoptMenu, dogMenu, interactAnimal, sv };
