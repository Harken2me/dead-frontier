// Main loop: per-frame update and render.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import '../ui/settings.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { updateLights } from '../world/decor.js';
import { ZTYPES } from '../infected.js';
import { state, hooks } from '../core/state.js';
import { $, clamp, isTouch, lerp, rnd } from '../core/util.js';
import { forestTick } from '../world/forest.js';
import { U, camera, chunkStats, dirty, flash, muzzle, rebuild, scene, sky, sun, streamChunks, waterU } from '../core/render.js';
import { siren } from '../world/scenery.js';
import { toggleDoor, updateDoors } from '../world/doors.js';
import { endTask, startTask, task, taskVM, updateTask } from './tasks.js';
import { candleL, doAction, standUp, updateCarry } from '../world/furniture.js';
import { GUNS } from '../data/items.js';
import { ARMOR, cur, equip, give, lookOf, slots, unequip } from './inventory.js';
import { drawAtkIcon, drawHotbar, iconFor, promptIcon } from '../ui/icons.js';
import { EYE, P, PH, PW, keys, moveBody, stick } from './player.js';
import { CORPSE_MAX, CORPSE_T, gibs, hurtZombie, lookBody, makeZombie, rayZombie, scream, searchBody, spit, spits, spores, updateGibs, updateSpit, 
  zSpawnSpot, zombies, zPuppets, zLabel } from './zombies.js';
import { arm, holder, vm } from '../core/viewmodel.js';
import { applyTime, checkQuest, stats, updateWeather } from './survival.js';
import { PXD, att, cs, drawBars, drawMap } from '../ui/hud.js';
import { sfx } from '../core/audio.js';
import { aim, dirV, eyeV, interact, placeBlock, promptText, sel3 } from './interact.js';
import { CONT, nearTrunk, openTrunk, rollLoot, useItem } from './containers.js';
import { WITEMS, dropItem, lookWItem, pickWItem, placeSpot, settleWItems } from './worlditems.js';
import { adoptMenu, animals, dogMenu, harvestCarcass, hurtAnimal, interactAnimal, lookAnimal, lookCarcass, spawnAnimal, updateAnimals } from './creatures.js';
import { attack, burst, explode, fire, flareAt, flareT, parts, shots, updateBurn, updateShots } from './combat.js';
import { reload } from '../ui/input.js';
import { findPath } from './zpath.js';
import { drawBag, openInv, tapSlot } from '../ui/bag.js';
import { drawCraft, openCraft } from '../ui/craft.js';
import { SET, die, openSettings, spawnPlayer, startHudEdit } from '../ui/settings.js';
import { saveGame, snapshot } from './save.js';
const { GY, B, solid, isPlant } = Wd;

// ---------- main loop ----------
const clk = new THREE.Clock();
let mapT = 0, stepT = 0, hudT = 0, sirenT = 0;
const fwd = new THREE.Vector3(), right = new THREE.Vector3();
// every player infected can go after: this player (unless dead) and, when hosting, the others (positions from the network)
function playerTargets() { const T = []; if (!P.dead) T.push({ p: P.pos, crouch: state.crouch, light: !!flash.intensity }); if (hooks.remoteTargets) for (const r of hooks.remoteTargets()) T.push(r); return T; }
function nearestTarget(T, pos) { let best = null, bd = 1e9; for (const t of T) { const d = Math.hypot(t.p.x - pos.x, t.p.z - pos.z); if (d < bd) { bd = d; best = t; } } return best; }
// another floor: follow a path to the stairs (recomputed every 1.5 s or when the target moves floor); the next cell not yet reached is the waypoint
function zWaypoint(z, tp, dt) { z.pathT = (z.pathT || 0) - dt; const gy = Math.floor(tp.y + .05);
  if (!z.path || z.pathT <= 0 || z.pathGy !== gy) { z.pathT = 1.5 + rnd() * .5; z.pathGy = gy; z.path = findPath(Math.floor(z.pos.x), Math.floor(z.pos.y + .05), Math.floor(z.pos.z), Math.floor(tp.x), gy, Math.floor(tp.z)); }
  const P2 = z.path; if (!P2) return null; while (P2.length && Math.hypot(P2[0][0] + .5 - z.pos.x, P2[0][2] + .5 - z.pos.z) < .45 && Math.abs(P2[0][1] - z.pos.y) < 1.2) P2.shift();
  return P2[0] || null; }
// infected, animals, projectiles: run every frame; in multiplayer they keep running while this player is paused or dead
function worldSim(dt, night) {
  if (hooks.treeTick) hooks.treeTick(dt); /* falling trees (felling.js) */
  if (state.netGuest) { zPuppets(dt); updateSpit(dt); updateShots(dt); updateAnimals(dt); return; }
  const TG = playerTargets();
  // infected
  const want = 7 + Math.round(night * 5), alive = zombies.filter(z => !z.dead).length;
  if ((!state.studio || state.enemies) && alive < want && rnd() < dt * .4) { const s = zSpawnSpot(30); if (s) makeZombie(s[0], s[1]); }
  const alphas = zombies.filter(z => z.type === 'alpha' && !z.dead); updateSpit(dt); updateShots(dt);
  for (let i = zombies.length - 1; i >= 0; i--) { const z = zombies[i];
    if (z.dead) { z.dead += dt; z.g.rotation.x = Math.max(-Math.PI / 2, -z.dead * 4); if (z.deadY === undefined) z.deadY = z.pos.y; z.g.position.y = z.deadY + .15; if (z.dead > CORPSE_T || (z.dead > 20 && zombies.filter(q => q.dead).length > CORPSE_MAX)) { scene.remove(z.g); CONT.delete('z' + z.zid); if (hooks.zGone) hooks.zGone(z); zombies.splice(i, 1); } continue; }
    const tg = nearestTarget(TG, z.pos), tp = tg ? tg.p : P.pos, dx = tp.x - z.pos.x, dz = tp.z - z.pos.z, dist = tg ? Math.hypot(dx, dz) || .01 : 1e9;
    updateBurn(z, dt); if (z.dead) continue;
    if (z.state === 'dormant') { if (dist < 4.5 || z.alert > 0) { z.state = 'rise'; z.riseT = 0; sfx.groan(.8); } else continue; }
    if (z.state === 'rise') { z.riseT += dt; const k = Math.min(1, z.riseT / 1.1); z.rig.rotation.x = -1.5 * (1 - k); z.rig.position.y = .18 * (1 - k); if (k < 1) continue; z.state = 'chase'; z.alert = 6; }
    const ab = alphas.some(a => a !== z && a.pos.distanceTo(z.pos) < 16); if (ab && z.state !== 'chase' && alphas.some(a => a.state === 'chase')) { z.state = 'chase'; z.alert = 6; }
    const sight = (15 + night * 6 - (tg?.light ? -6 : 0)) * (tg?.crouch ? .55 : 1) * (1 - .05 * att('vigilance')) * (z.T.sight || 1); const was = z.state; if (dist < sight || z.alert > 0) z.state = 'chase'; else if (dist > 40) z.state = 'wander'; z.alert -= dt;
    if ((z.type === 'screamer' || z.type === 'alpha') && z.state === 'chase' && was !== 'chase' && z.scr <= 0 && !z.lost.head) scream(z, dist); z.scr -= dt;
    if (z.type === 'spitter' && z.state === 'chase' && dist > 3.5 && dist < 18 && (z.spit = (z.spit ?? 1.5) - dt) <= 0 && !z.lost.head) { z.spit = 3.2 + rnd(); z.stun = .45; spit(z, tp); }
    if (z.type === 'nested' && z.state === 'chase' && (z.puff = (z.puff ?? 6) - dt) <= 0) { z.puff = 11 + rnd() * 4; const sc = z.pos.clone().add(new THREE.Vector3(0, 1.4 * z.sc, 0)); spores(sc, sc.distanceTo(P.pos), 4.5, 6); if (hooks.fx) hooks.fx({ k: 'spores', c: sc.toArray(), r: 4.5, dmg: 6 }); }
    if (z.type === 'mutated') { z.burstT = (z.burstT ?? 2) - dt; if (z.burstT <= 0) z.burstT = 2 + rnd() * 4; }
    let vx = 0, vz = 0;
    if (z.state === 'chase') { let sp = z.speed * (dist < 6 ? 1.15 : 1); if (z.type === 'stalker' && !z.crawl) { const low = dist > 7; sp = low ? 1 : 4.2; z.rig.position.y = low ? -.14 : 0; z.rig.rotation.x = low ? -.25 : 0; }
      if (ab) sp *= 1.35; if (z.type === 'mutated' && z.burstT < 1.2) sp *= 2.4;
      vx = dx / dist * sp; vz = dz / dist * sp;
      if (Math.abs(tp.y - z.pos.y) > 1.6 && dist < 40) { const wp = zWaypoint(z, tp, dt); if (wp) { const wx = wp[0] + .5 - z.pos.x, wz = wp[2] + .5 - z.pos.z, wd = Math.hypot(wx, wz) || .01; vx = wx / wd * sp; vz = wz / wd * sp; } } else z.path = null; if (z.type === 'burned') { const w = Math.sin(U.uTime.value * 3.1 + i * 1.7) * 1.4; vx += -dz / dist * w; vz += dx / dist * w; }
      if (dist < (z.crawl ? 2.1 : 1.25) && Math.abs(tp.y - z.pos.y) < 1.5) { vx = vz = 0; z.atk -= dt; if (z.atk <= 0) { z.atk = 1.1; const arms = 2 - (z.lost.aL ? 1 : 0) - (z.lost.aR ? 1 : 0), base = (9 + Math.floor(rnd() * 5)) * z.T.dmg * (arms === 2 ? 1 : arms === 1 ? .7 : .45) * (z.crawl ? .6 : 1); const kb = z.type === 'tank' ? 15 : z.type === 'brute' || z.type === 'alpha' ? 9 : 4;
        if (tg.peer) { if (hooks.hurtRemote) hooks.hurtRemote(tg.peer, base, dx / dist * kb, dz / dist * kb, z.type === 'tank' ? .6 : .3); } else { P.hp -= base * (1 - .05 * att('vitality')) * (1 - ARMOR()); P.hurtT = .3; sfx.hurt(); if (z.type === 'tank') P.hurtT = .6; P.vel.x += dx / dist * kb; P.vel.z += dz / dist * kb; } } } }
    else if (flareT > 0 && z.pos.distanceTo(flareAt) < 30 && z.pos.distanceTo(flareAt) > 1.5) { const fx = flareAt.x - z.pos.x, fz = flareAt.z - z.pos.z, fd = Math.hypot(fx, fz); vx = fx / fd * z.speed; vz = fz / fd * z.speed; }
    else { z.t -= dt; if (z.t <= 0) { z.t = 2 + rnd() * 4; z.dir = rnd() * 6.28; z.idle = rnd() < .4; } if (!z.idle) { vx = Math.cos(z.dir) * .6; vz = Math.sin(z.dir) * .6; } }
    if (z.stun > 0) { z.stun -= dt; vx *= .1; vz *= .1; } if (liq(z.pos.x, z.pos.y + .9, z.pos.z)) { vx *= .5; vz *= .5; } /* infected wade slowly and walk the river bed, they don't swim */ z.parts.body.rotation.x = z.crawl ? 0 : z.lean + (z.stun > 0 ? z.stun : 0) * .55 + (z.scrT > 0 ? .35 : 0); z.parts.head.rotation.x = z.crawl ? -.6 : -z.lean * .6 - (z.scrT > 0 ? .4 : 0);
    z.vel.x = lerp(z.vel.x, vx, clamp(dt * 6, 0, 1)); z.vel.z = lerp(z.vel.z, vz, clamp(dt * 6, 0, 1)); z.vel.y -= 26 * dt;
    const [zbx, zbz] = moveBody(z, .3, 1.8, dt); if ((zbx || zbz) && z.ground) { const fy = Math.floor(z.pos.y); const ax = Math.floor(z.pos.x + Math.sign(vx) * .6), az = Math.floor(z.pos.z + Math.sign(vz) * .6);
      if (!solid(ax, fy + 1, az) && !solid(ax, fy + 2, az)) z.vel.y = 7.6; else if (z.state === 'wander') z.dir += 2; }
    const sp = Math.hypot(z.vel.x, z.vel.z); if (sp > .1) z.g.rotation.y = Math.atan2(-z.vel.x, -z.vel.z); z.t2 = (z.t2 || 0) + dt * sp * 3.2;
    if (z.crawl) { z.parts.aL.rotation.x = 1.9 + Math.sin(z.t2 * 1.4) * .45; z.parts.aR.rotation.x = 1.9 - Math.sin(z.t2 * 1.4) * .45; z.parts.lL.rotation.x = .15; z.parts.lR.rotation.x = -.1; } else { z.parts.lL.rotation.x = Math.sin(z.t2) * .55; z.parts.lR.rotation.x = -Math.sin(z.t2) * .55; const scr = z.scrT > 0, sw = z.armA < .9 ? .5 : .12, f = sw > .2 ? 1 : .5; z.parts.aL.rotation.x = (scr ? 2.6 : z.armL) + Math.sin(z.t2 * f) * sw; z.parts.aR.rotation.x = (scr ? 2.6 : z.type === 'mutated' ? z.armR * .4 : z.armR) - Math.sin(z.t2 * f) * sw; } z.scrT = (z.scrT || 0) - dt; z.parts.head.rotation.z = (z.type === 'mutated' ? .35 : z.tilt || 0) + Math.sin(U.uTime.value + i) * .1;
    z.groan -= dt; if (z.groan <= 0) { z.groan = 5 + rnd() * 9; if (dist < 22 && z.type !== 'stalker') sfx.groan(1 - dist / 22); } }
  updateAnimals(dt); }
// standing in or holding a ladder cell (feet or chest height)
const onLadder = () => { const x = Math.floor(P.pos.x), z = Math.floor(P.pos.z); for (const dy of [.1, 1.1]) { const id = Wd.get(x, Math.floor(P.pos.y + dy), z); if (id && Wd.DEF[id].climb) return true; } return false; };
// ---- water (Phase B4): wading slows you, deep water means swimming (Space / jump up, crouch dives), and swimming into a bank
// climbs out. Head under = murky fog and a green-brown tint. No breath limit or drowning yet (planned for later).
const HIT_WATER = id => id !== 0 && id !== Wd.B.collide;
const liq = (x, y, z) => Wd.isLiquid(Wd.get(Math.floor(x), Math.floor(y), Math.floor(z)));
function waterState() { const x = P.pos.x, y = P.pos.y, z = P.pos.z, feet = liq(x, y + .15, z); if (!feet) return null;
  let cy = Math.floor(y + .15); while (liq(x, cy + 1, z)) cy++; return { feet, waist: liq(x, y + .9, z), chest: liq(x, y + 1.25, z), surf: cy + Wd.WATER_TOP }; }
const uwTint = document.createElement('div'); uwTint.id = 'uwTint'; uwTint.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:3;opacity:0;transition:opacity .15s;background:radial-gradient(ellipse at 50% 40%, rgba(60,74,44,.28), rgba(18,26,14,.72))';
document.body.appendChild(uwTint); let wasUnder = false, wasWet = false, wadeT = 0;
function update(dt) {
  if (hooks.tick) hooks.tick(dt);
  U.uTime.value += dt; const night = applyTime(); updateWeather(dt); updateGibs(dt); settleWItems(dt); updateLights(dt, U.uTime.value);
  // time flows faster at night
  if (!state.timeFrozen) state.clock += dt * (state.clock > 20.5 * 60 || state.clock < 5.5 * 60 ? 2 : .5); if (state.clock >= 1440) { state.clock -= 1440; state.day++; }
  if (state.paused || P.dead) { if (hooks.simAlways && hooks.simAlways()) worldSim(dt, night); return; }
  // movement
  let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x, mz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0) + stick.y; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; } if (P.sit && (ml > .3 || keys.Space)) standUp(); if (P.sit) { mx = mz = 0; P.sleep = Math.min(100, P.sleep + dt * .25); }
  const tired = P.sleep < 10 ? .7 : 1, sprint = (keys.ShiftLeft || keys.ShiftRight || state.sprintT) && (mz < -.3 || state.fly); const speed = state.fly ? (sprint ? 16 : 8) * (state.flySpeed || 1) : (state.crouch ? 2.1 : sprint ? 6.4 : 4.1) * tired * (1 + .03 * att('agility')) * (state.studio ? state.flySpeed || 1 : 1); state.eyeH = lerp(state.eyeH, P.sit ? P.sit.eye : state.crouch ? 1.15 : EYE, clamp(dt * 10, 0, 1));
  const AG = GUNS[cur()?.k], sc = state.aiming && AG?.scope; camera.fov = lerp(camera.fov, state.aiming ? (AG ? AG.fov : 46) : SET.fov, clamp(dt * 12, 0, 1)); $('scope').classList.toggle('on', !!(sc && camera.fov < AG.fov + 6)); vm.visible = !(sc && camera.fov < AG.fov + 10); camera.updateProjectionMatrix();
  fwd.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); right.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
  const wS = state.fly || P.sit ? null : waterState(), swim = !!(wS && wS.chest), spd = !wS ? speed : swim ? (sprint ? 3.1 : 2.3) * tired : wS.waist ? speed * .6 : speed * .82; /* wading and swimming */
  const tx = (right.x * mx - fwd.x * mz) * spd, tz = (right.z * mx - fwd.z * mz) * spd; const acc = swim ? 5 : P.ground ? 14 : 4;
  let bx = 0, bz = 0;
  if (state.fly) { // Developer Studio flight: Space up, C down, no gravity; noclip passes through blocks but stays on the plot
    const vy = ((keys.Space ? 1 : 0) - (keys.KeyC || keys.ControlLeft ? 1 : 0)) * speed * .8; P.vel.x = lerp(P.vel.x, tx, clamp(10 * dt, 0, 1)); P.vel.z = lerp(P.vel.z, tz, clamp(10 * dt, 0, 1)); P.vel.y = lerp(P.vel.y, vy, clamp(10 * dt, 0, 1));
    if (state.noclip) { P.pos.addScaledVector(P.vel, dt); P.pos.x = clamp(P.pos.x, .3, Wd.W - .3); P.pos.z = clamp(P.pos.z, .3, Wd.D - .3); P.pos.y = clamp(P.pos.y, .5, Wd.H + 20); P.ground = false; }
    else { [bx, bz] = moveBody(P, PW, PH, dt); P.ground = false; } }
  else {
  P.vel.x = lerp(P.vel.x, tx, clamp(acc * dt, 0, 1)); P.vel.z = lerp(P.vel.z, tz, clamp(acc * dt, 0, 1));
  const lad = onLadder(); if (lad) { // ladders: forward or jump climbs, back or crouch goes down, letting go holds on
    const up = mz < -.3 || keys.Space, down = mz > .3 || state.crouch; P.vel.y = up ? 3.2 : down ? -3.2 : 0; if (up || down) { stepT -= dt; if (stepT <= 0) { sfx.step(); stepT = .38; } } P.ground = false; }
  else if (swim) { if (P.climbT > 0) { P.climbT -= dt; P.vel.y = 4.8; } else { const want = keys.Space ? clamp((wS.surf - (P.pos.y + 1.3)) * 4, -.6, 2.8) : state.crouch || state.diveHold ? -2.6 : -.85; /* treading water takes effort: hold jump to rise and stay up, let go and you slowly sink */ P.vel.y = lerp(P.vel.y, want, clamp(dt * 5, 0, 1)); } P.ground = false; }
  else { P.vel.y -= (wS && wS.waist ? 18 : 26) * dt; if (keys.Space && P.ground) { P.vel.y = wS && wS.waist ? 7.8 : 8.4; P.ground = false; } }
  [bx, bz] = P.sit ? [0, 0] : moveBody(P, PW, PH, dt);
  if (swim && (bx || bz) && ml > .3 && !(P.climbT > 0)) { const ax = Math.floor(P.pos.x + Math.sign(tx) * .6), az = Math.floor(P.pos.z + Math.sign(tz) * .6), sy = Math.floor(wS.surf); /* swim into a bank: haul yourself out */
    if (solid(ax, sy, az) && !solid(ax, sy + 1, az) && !solid(ax, sy + 2, az) || !solid(ax, sy + 1, az) && solid(ax, sy - 1, az) && !solid(ax, sy + 2, az)) P.climbT = .34; }
  if (!swim) P.climbT = 0; state.swimming = swim;
  if (wS && !swim && P.ground && (bx || bz) && ml > .3) { const ax = Math.floor(P.pos.x + Math.sign(tx) * .6), az = Math.floor(P.pos.z + Math.sign(tz) * .6), fy = Math.floor(P.pos.y); /* wading up a bank: step out without a jump */
    if (solid(ax, fy, az) && !solid(ax, fy + 1, az) && !solid(ax, fy + 2, az) && !solid(Math.floor(P.pos.x), fy + 2, Math.floor(P.pos.z))) P.vel.y = 8.2; } } if (P.sit) { P.vel.set(0, 0, 0); P.pos.copy(P.sit.seat); P.ground = true; }
  if (isTouch && !state.fly && P.ground && (bx || bz) && ml > .3) { const ax = Math.floor(P.pos.x + Math.sign(tx) * .6), az = Math.floor(P.pos.z + Math.sign(tz) * .6), fy = Math.floor(P.pos.y);
    if (!solid(ax, fy + 1, az) && !solid(ax, fy + 2, az) && !solid(Math.floor(P.pos.x), fy + 2, Math.floor(P.pos.z))) P.vel.y = 8.4; } // auto-jump on phones
  if (P.pos.y < -5) spawnPlayer();
  const moving = P.ground && Math.hypot(P.vel.x, P.vel.z) > 1; if (moving) { state.bobT += dt * (sprint ? 12 : 8.5); stepT -= dt; if (stepT <= 0) { if (wS) sfx.wade(wS.waist ? 1 : .5); else sfx.step(); stepT = sprint ? .3 : .42; } }
  if (swim && Math.hypot(P.vel.x, P.vel.z) > .8) { wadeT -= dt; if (wadeT <= 0) { sfx.swim(); wadeT = .7; } }
  if (!!wS !== wasWet) { const v = Math.abs(P.vel.y); if (v > 3 || wS) { sfx.splash(Math.min(1, v / 10)); if (v > 4) burst(new THREE.Vector3(P.pos.x, wS ? wS.surf : P.pos.y, P.pos.z), 0x8c907a, 8 + Math.min(14, v * 1.5) | 0, 2 + v * .2); } wasWet = !!wS; }
  const shk = P.hurtT > 0 && SET.shake ? P.hurtT * .25 : 0; camera.position.set(P.pos.x + (rnd() - .5) * shk, P.pos.y + (P.stepOff || 0) + state.eyeH + (moving && SET.bob !== false ? Math.sin(state.bobT) * .045 : 0) + (rnd() - .5) * shk, P.pos.z);
  if (state.hitT > 0) { state.hitT -= dt; if (state.hitT <= 0) $('hitm').style.opacity = 0; } camera.rotation.set(P.pitch, P.yaw, 0);
  { const cy = camera.position.y, under = liq(camera.position.x, cy, camera.position.z) && (!liq(camera.position.x, cy + 1, camera.position.z) ? cy - Math.floor(cy) < Wd.WATER_TOP : true); /* head under the surface */
    if (under) { const night = clamp(1 - sun.intensity / 2, 0, .85); scene.fog.color.setRGB(.11, .14, .09).multiplyScalar(1 - night); scene.fog.density = .34; }
    if (under !== wasUnder) { wasUnder = under; uwTint.style.opacity = under ? 1 : 0; waterU.uUnder.value = under ? 1 : 0; } state.underwater = under; }
  // survival
  if (state.studio && hooks.studioTick) hooks.studioTick(dt); else { const rate = sprint ? 1.6 : 1; const res = 1 - .06 * att('resilience'); P.food = Math.max(0, P.food - dt * .085 * rate * res); P.water = Math.max(0, P.water - dt * .12 * rate * res); P.sleep = Math.max(0, P.sleep - dt * (night > .5 ? .07 : .035));
  if (P.food <= 0 || P.water <= 0) P.hp -= dt * .6; else if (P.food > 55 && P.water > 55 && P.hp < 100) P.hp = Math.min(100, P.hp + dt * .25); }
  P.hurtT = Math.max(0, P.hurtT - dt); $('hurt').style.opacity = P.hurtT > 0 ? .9 : (P.hp < 30 ? .35 : 0); if (P.hp <= 0) { die(); return; }
  // targeting
  aim(); state.target = Wd.raycast(eyeV, dirV, 5, state.studio ? HIT_WATER : undefined); /* the studio can aim at water blocks to remove them */ sel3.visible = !!state.target; if (state.target) sel3.position.set(state.target.x + .5, state.target.y + .5, state.target.z + .5);
  if (state.target && isPlant(state.target.id)) { sel3.scale.set(.9, .8, .9); sel3.position.y = state.target.y + .4; } else sel3.scale.set(1, 1, 1);
  state.atkCD -= dt; attack(dt, false);
  const ring = $('ring'); if (state.breakT > 0) { ring.style.display = 'block'; $('ringc').setAttribute('stroke-dashoffset', 119.4 * (1 - state.breakT)); } else ring.style.display = 'none';
  const pt = promptText(); const uh = !!pt && !/^(Boarded shut|Broken door|No room here)/.test(pt); if (uh !== state.useHere) { state.useHere = uh; drawAtkIcon(); } const pr = $('prompt'); if (pt) { if (pr._t !== pt + state.useHere) { pr._t = pt + state.useHere; pr.innerHTML = `<svg class="pi" viewBox="0 0 26 26">${promptIcon(pt)}</svg><div class="pt"><b>${pt}</b>${state.useHere ? `<kbd>${isTouch ? 'USE' : 'E'}</kbd>` : ''}</div>`; } pr.classList.add('show'); } else { pr.classList.remove('show'); pr._t = ''; }
  worldSim(dt, night); updateTask(dt);
  // particles
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; p.v.y -= 14 * dt; p.m.position.addScaledVector(p.v, dt); if (p.m.position.y < GY + 1.04) { p.m.position.y = GY + 1.04; p.v.multiplyScalar(.5); }
    if (p.life <= 0) { scene.remove(p.m); parts.splice(i, 1); } }
  // viewmodel
  state.swing = Math.max(0, state.swing - dt * 3.2); state.recoil = state.recoil > 0 ? Math.max(0, state.recoil - dt * 8) : Math.min(0, state.recoil + dt * 3); muzzle.intensity = Math.max(0, muzzle.intensity - dt * 60);
  const sw = Math.sin(state.swing * Math.PI); vm.position.set(moving ? Math.cos(state.bobT * .5) * .012 : 0, moving ? -Math.abs(Math.sin(state.bobT * .5)) * .018 : 0, 0);
  holder.rotation.set(-sw * 1.1 + state.recoil * .35, sw * .3, 0); holder.position.set(.3, -.27 + state.recoil * .03, -.7 + state.recoil * .05); arm.rotation.x = -sw * .8; taskVM(dt);
  updateDoors(dt); updateCarry(); candleL.intensity = 2 + Math.sin(U.uTime.value * 9) * .25 + Math.sin(U.uTime.value * 23) * .15; sirenT += dt; const on = Math.floor(sirenT * 3) % 2; for (const [r, b] of siren) { r.material.emissiveIntensity = on ? 3 : 0; b.material.emissiveIntensity = on ? 0 : 3; }
  // shadows follow the player, snapped to texels to avoid shimmer
  const sd = sun.userData.dir || new THREE.Vector3(0, 80, 0), snap = 72 / sun.shadow.mapSize.x; const cx = Math.round(P.pos.x / snap) * snap, cz = Math.round(P.pos.z / snap) * snap;
  const gy = Math.max(GY, Math.round(P.pos.y) - 2); sun.target.position.set(cx, gy, cz); sun.position.set(cx + sd.x, gy + sd.y, cz + sd.z); sky.position.copy(camera.position); // sky dome and shadow box follow the player (hills sit far above GY)
  // HUD
  hudT -= dt; if (hudT <= 0) { hudT = .15; drawBars(); if (!state.studio) checkQuest(); }
  state.autoT -= dt; if (state.autoT <= 0) { state.autoT = 45; saveGame(); }
  mapT -= dt; if (mapT <= 0) { mapT = .2; drawMap(); }
  const head = ((-P.yaw * 180 / Math.PI) % 360 + 360) % 360; const cw = $('compass').clientWidth; cs.style.transform = `translateX(${cw / 2 - (head + 360) * PXD}px)`;
  const qt = questTarget(); if (qt) { const b = ((Math.atan2(qt[0] - P.pos.x, -(qt[1] - P.pos.z)) * 180 / Math.PI) + 360) % 360; let rel = ((b - head + 540) % 360) - 180; $('cq').style.left = ((head + rel + 360) * PXD) + 'px'; $('cq').style.display = 'block'; } else $('cq').style.display = 'none';
  if (dirty.size) { for (const k of dirty) { const [a, b] = k.split(',').map(Number); rebuild(a, b); } dirty.clear(); }
  if (hooks.worldTick) hooks.worldTick(camera.position.x, camera.position.z); /* B5: big maps build their columns ahead of you on a worker, far terrain follows */
  if (Wd.LAZY) { P.pos.x = clamp(P.pos.x, .5, Wd.W - .5); P.pos.z = clamp(P.pos.z, .5, Wd.D - .5); } /* the map edge: no walking off the end of the world (yet) */
  streamChunks(camera.position.x, camera.position.z, state.quality ? 2 : 1); // Phase A3: mesh what's in view, drop what's far
  forestTick(dt, camera.position.x, camera.position.z); /* forest trees: near ones built, far ones instanced (forest.js) */
  unloadTick(dt);
}
// Phase A6: every 2 s, free the blocks of columns far from the player, the camera, every infected, animal and other player.
// Edits stay as a small diff and the column comes back the moment anything touches it, so nothing falls through.
let unlT = 0;
function unloadTick(dt) { if ((unlT += dt) < 2) return; unlT = 0; const keep = chunkStats().viewR + 2, pts = [[P.pos.x, P.pos.z], [camera.position.x, camera.position.z]];
  for (const z of zombies) if (!z.dead) pts.push([z.pos.x, z.pos.z]); for (const a of animals) if (a.pos) pts.push([a.pos.x, a.pos.z]);
  for (const r of hooks.remoteTargets ? hooks.remoteTargets() : []) if (r.p) pts.push([r.p.x, r.p.z]); Wd.unloadFar(pts, keep); }
function questTarget() { if (state.studio || !Wd.spawns.note) return null; if (!stats.noteRead) return [Wd.spawns.note[0], Wd.spawns.note[2]]; if (stats.crates < 3) { let best = null, bd = 1e9;
  for (const k of Wd.loot) { const [x, , z] = k.split(',').map(Number); const d = Math.hypot(x - P.pos.x, z - P.pos.z); if (d < bd) { bd = d; best = [x + .5, z + .5]; } } return best; } return null; }
window.__dbg = { useItem, zLabel, worlds: () => state.worldList, cur: () => state.curWorld, saveGame, openSettings, startHudEdit, SET, openInv, openCraft, tapSlot, drawBag, give, startTask, endTask, getTask: () => task && { label: task.label, t: task.t, dur: task.dur }, animals, spawnAnimal, harvestCarcass, lookCarcass, interactAnimal, lookAnimal, adoptMenu, dogMenu, hurtAnimal, WITEMS, dropItem, lookWItem, placeSpot, pickWItem, iconFor, lookBody, searchBody, CONT, shots, explode, spits, ZTYPES, GUNS, fire: () => { const k = cur()?.k; if (GUNS[k]) fire(k, GUNS[k]); }, reload, setAim(v) { state.aiming = v; }, rollLoot, equip, unequip, lookOf, ARMOR, openInv, setTab(t) { state.invTab = t; }, zombies, hurtZombie, rayZombie, makeZombie, gibs, act: id => doAction(id), carry: () => P.carry && P.carry.name, P, CONT, openTrunk, nearTrunk, cars: Wd.cars, furniture: Wd.furniture, prompt: () => promptText(), save: () => saveGame(true), snap: () => snapshot(), rain(v) { state.rain = state.rainTgt = v; }, give, craft: () => drawCraft(), doors: Wd.doors, toggleDoor, tp(x, y, z, yaw, pitch = 0) { P.pos.set(x, y, z); P.vel.set(0, 0, 0); P.yaw = yaw; P.pitch = pitch; }, set t(v) { state.clock = v; }, zombies, get target() { return state.target; }, stats, slots, set mouse(v) { state.mouseL = v; }, place: () => placeBlock(), shoot: () => attack(0, true), sel: i => { state.sel = i; drawHotbar(); }, ix: () => interact(), makeZombie };

export { clk, update };
window.__wd = { get: Wd.get, Wd, state, hooks };
