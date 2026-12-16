// Particles, guns, melee, fire, flares, rockets and explosions.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './creatures.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { state, hooks } from '../core/state.js';
import { $, rnd } from '../core/util.js';
import { U, muzzle, scene } from '../core/render.js';
import { task } from './tasks.js';
import { placeCarry } from '../world/furniture.js';
import { AMMO, GUNS, meleeOf } from '../data/items.js';
import { ARMOR, cur } from './inventory.js';
import { P } from './player.js';
import { hurtZombie, rayZombie, zDeath, zombies } from './zombies.js';
import { addXP, stats } from './survival.js';
import { STR, drawBars, magOf, toast } from '../ui/hud.js';
import { sfx } from '../core/audio.js';
import { aim, breakBlock, dirV, eyeV, setBlock } from './interact.js';
import { lookDecor, decorHard, breakDecor } from './decorbreak.js';
import { animals, hurtAnimal, rayAnimal, sv } from './creatures.js';
import { reload } from '../ui/input.js';
const { B, DEF, get, solid, isPlant } = Wd;

// ---------- particles ----------
const parts = [];
const pGeo = new THREE.BoxGeometry(.08, .08, .08);
function burst(pos, color, n, speed = 3) { const m = new THREE.MeshStandardMaterial({ color, roughness: 1 });
  for (let i = 0; i < n; i++) { const p = new THREE.Mesh(pGeo, m); p.position.copy(pos); scene.add(p); parts.push({ m: p, v: new THREE.Vector3((rnd() - .5) * speed, rnd() * speed, (rnd() - .5) * speed), life: .6 + rnd() * .5 }); } }
// blood bursts follow the Blood & Gore setting (state.gore: 0 off, 1 low, 2 medium, 3 full)
const goreN = n => { const g = state.gore ?? 3; return g === 0 ? 0 : g === 1 ? Math.ceil(n * .35) : g === 2 ? Math.ceil(n * .7) : n; };
const bloodBurst = (p, color, n, speed) => { const k = goreN(n); if (k) burst(p, color, k, speed); };
const blood = p => bloodBurst(p, 0x5a0f0c, 8, 2.5);
function blockColor(id) { const d = DEF[id]; const n = d.top || d.all || d.side || 'dirt'; const L = state.LAYERS[state.LNAMES[n.endsWith('*') ? n.slice(0, -1) + '1' : n]]; let r = 0, g = 0, b = 0, c = 0;
  for (let i = 0; i < L.length; i += 64) if (L[i + 3] > 0) { r += L[i]; g += L[i + 1]; b += L[i + 2]; c++; } return c ? new THREE.Color(r / c / 255, g / c / 255, b / c / 255).convertSRGBToLinear() : new THREE.Color(.3, .3, .3); }
// ---- fire, flares, rockets, explosions ----
let flameOn = false;
const shots = [], flareL = new THREE.PointLight(0xff5030, 0, 26, 1.6);
scene.add(flareL);
let flareAt = null, flareT = 0;
function flameTick() { flameOn = true; if (rnd() < .5) sfx.flame(); const o = eyeV.clone().addScaledVector(dirV, .8).add(new THREE.Vector3(0, -.15, 0));
  for (let i = 0; i < 2; i++) { const d = 1.5 + rnd() * 5.5, p = o.clone().addScaledVector(dirV, d); p.x += (rnd() - .5) * d * .25; p.y += (rnd() - .5) * d * .2; p.z += (rnd() - .5) * d * .25; burst(p, rnd() < .5 ? 0xff8a20 : 0xffc040, 1, 1.2); }
  muzzle.intensity = 5; for (const z of zombies) { if (z.dead) continue; const v = z.pos.clone().add(new THREE.Vector3(0, 1, 0)).sub(eyeV), d = v.length(); if (d > 7.5) continue; if (v.normalize().dot(dirV) < .86) continue; z.burn = Math.max(z.burn || 0, 5); hurtZombie(z, 4, dirV, 'body', 0); }
  for (const a of animals) { if (a.dead) continue; const v = a.pos.clone().setY(a.pos.y + .4).sub(eyeV), d = v.length(); if (d > 7.5 || v.normalize().dot(dirV) < .86) continue; a.burn = Math.max(a.burn || 0, 4); hurtAnimal(a, 3, null); } }
function launch(kind) { const m = new THREE.Mesh(new THREE.BoxGeometry(kind === 'rocket' ? .12 : .08, kind === 'rocket' ? .12 : .08, kind === 'rocket' ? .5 : .15), new THREE.MeshStandardMaterial(kind === 'rocket' ? { color: 0x5a6a3a } : { color: 0xff5030, emissive: 0xff3010, emissiveIntensity: 3 }));
  const o = eyeV.clone().addScaledVector(dirV, .9).add(new THREE.Vector3(0, -.1, 0)); m.position.copy(o); m.lookAt(o.clone().add(dirV)); scene.add(m); shots.push({ kind, m, v: dirV.clone().multiplyScalar(kind === 'rocket' ? 34 : 24), life: kind === 'rocket' ? 5 : 4 }); }
function updateShots(dt) { for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.life -= dt; if (s.kind === 'flare') s.v.y -= 7 * dt; const step = s.v.clone().multiplyScalar(dt), p = s.m.position;
    if (s.kind === 'rocket' && rnd() < .8) burst(p.clone(), 0x9a9690, 1, .6); let hit = null;
    for (const z of zombies) if (!z.dead && z.pos.distanceTo(p) < 1.6 * z.sc && p.y > z.pos.y && p.y < z.pos.y + 2 * z.sc) { hit = z; break; }
    p.add(step); const blk = solid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
    if (hit || blk || s.life <= 0) { scene.remove(s.m); shots.splice(i, 1);
      if (s.kind === 'rocket') explode(p.clone().addScaledVector(step, -1), 4.2, 170);
      else { if (hit) { hurtZombie(hit, 20, s.v.clone().normalize(), 'body', 1); hit.burn = 6; } flareAt = p.clone().addScaledVector(step, -1); flareT = 25; burst(flareAt, 0xff6030, 10, 2); } } }
  if (flareT > 0) { flareT -= dt; flareL.position.copy(flareAt).add(new THREE.Vector3(0, .4, 0)); flareL.intensity = (flareT > 2 ? 9 : flareT * 4.5) * (.85 + Math.sin(U.uTime.value * 23) * .15); if (rnd() < dt * 20) burst(flareAt.clone(), rnd() < .5 ? 0xff5030 : 0xffa060, 1, 1.4); } else flareL.intensity = 0; }
function explode(c, r, dmg, remote = false) { if (!remote && hooks.fx) hooks.fx({ k: 'boom', c: c.toArray(), r, dmg }); sfx.blast(); burst(c, 0xffa030, 30, 7); burst(c, 0x3a3634, 30, 5); burst(c, 0xff6020, 14, 4); muzzle.intensity = 12;
  const pd = c.distanceTo(P.pos.clone().setY(P.pos.y + 1)); if (pd < 16) P.hurtT = Math.max(P.hurtT, .5 * (1 - pd / 16)); if (pd < r && (!remote || (hooks.pvpOn && hooks.pvpOn()))) { P.hp -= 70 * (1 - pd / r) * (1 - ARMOR()); toast('Caught in the blast'); if (remote && hooks.lastHitBy) hooks.lastHitBy(remote); }
  if (remote) return;
  for (const z of zombies) { if (z.dead) continue; const d = z.pos.clone().add(new THREE.Vector3(0, 1, 0)).distanceTo(c); if (d < 70) { z.state = 'chase'; z.alert = 8; } if (d > r) continue; const f = 1 - d / r, dir = z.pos.clone().sub(c).setY(0).normalize();
    hurtZombie(z, dmg * f * .6, dir, ['aL', 'aR', 'lL', 'lR', 'head'][Math.floor(rnd() * 5)], 2.2); if (!z.dead) hurtZombie(z, dmg * f * .5, dir, 'body', 1); z.vel.addScaledVector(dir, 8 * f); }
  for (const a of animals) { if (a.dead) continue; const d = a.pos.distanceTo(c); if (d < 60 && a.hostile) a.alert = 8; if (d < r) hurtAnimal(a, dmg * (1 - d / r), a.pos.clone().sub(c).setY(0).normalize()); }
  for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) { if (x * x + y * y + z * z > 2.6) continue; const bx = Math.floor(c.x) + x, by = Math.floor(c.y) + y, bz = Math.floor(c.z) + z; if (by <= 2) continue; const id = get(bx, by, bz);
    if (!id || [B.furn, B.doorC, B.doorO, B.collide, B.crate].includes(id) || (DEF[id].hard ?? 1) >= 999 || rnd() < .25) continue; setBlock(bx, by, bz, 0); } }
function updateBurn(z, dt) { if (!(z.burn > 0)) return; z.burn -= dt; if (z.type === 'burned') { z.burn = 0; return; } z.hp -= 11 * dt; if (rnd() < dt * 14) burst(z.pos.clone().add(new THREE.Vector3((rnd() - .5) * .5, .6 + rnd() * 1.2 * z.sc, (rnd() - .5) * .5)), rnd() < .5 ? 0xff7a20 : 0xffc040, 1, 1.2);
  if (z.hp <= 0 && !z.dead) { z.dead = .001; addXP(Math.round(25 * Math.sqrt(z.T.hp / 70))); stats.kills++; zDeath(z); } }
let spinT = 0;
function fire(k, G) { if (G.flame && magOf(k) > 0) { P.mags[k]--; state.atkCD = G.rt; aim(); flameTick(); if (rnd() < .3) drawBars(); if (!magOf(k)) toast('Out of fuel'); return; }
  if (G.proj && magOf(k) > 0) { P.mags[k]--; state.atkCD = G.rt; state.recoil = 1.6; aim(); launch(G.proj); if (G.proj === 'rocket') { sfx.boom(); muzzle.intensity = 10; } else sfx.shot(); if (G.noise > 5) for (const z of zombies) if (!z.dead && z.pos.distanceTo(P.pos) < G.noise * .6) { z.state = 'chase'; z.alert = 6; } drawBars(); return; }
  if (magOf(k) <= 0) { sfx.click(); state.atkCD = .3; if (P.am[G.am]) reload(); else toast('Out of ' + AMMO[G.am].toLowerCase()); return; }
  P.mags[k]--; state.atkCD = G.rt; state.recoil = G.bow ? .6 : G.pel ? 1.6 : G.scope && !G.auto ? 1.8 : 1; if (!G.bow) muzzle.intensity = G.pel ? 9 : 6; (G.bow ? sfx.bow : G.pel ? sfx.boom : G.auto ? sfx.burst : sfx.shot)(); aim();
  if (G.noise > 5) { if (hooks.noise) hooks.noise(P.pos, G.noise); for (const z of zombies) if (!z.dead && z.pos.distanceTo(P.pos) < G.noise) { z.state = 'chase'; z.alert = 10; } for (const a of animals) { const d = a.pos.distanceTo(P.pos); if (a.hostile && d < G.noise) a.alert = 10; else if (a.D.wild && !a.dead && d < G.noise * 1.3 && a.ws !== 'tree' && a.ws !== 'play') { a.ws = a.D.climb ? 'calm' : 'flee'; a.fleeFrom = P.pos.clone(); a.fleeT = 6 + rnd() * 3; a.calmT = 8; } } }
  const mv = Math.hypot(P.vel.x, P.vel.z) > 1 ? 1.7 : 1, spr = G.sp * (state.aiming ? .35 : 1) * mv * (state.crouch ? .7 : 1);
  for (let i = 0; i < (G.pel || 1); i++) { sv.copy(dirV); sv.x += (rnd() - .5) * 2 * spr; sv.y += (rnd() - .5) * 2 * spr; sv.z += (rnd() - .5) * 2 * spr; sv.normalize();
    const hz = rayZombie(eyeV, sv, G.rng), hb = Wd.raycast(eyeV, sv, G.rng, id => id !== 0 && id !== B.collide && !isPlant(id) && id !== B.doorO);
    const ha = rayAnimal(eyeV, sv, G.rng), hpl = hooks.rayPlayer ? hooks.rayPlayer(eyeV, sv, G.rng) : null;
    if (hpl && (!hb || hpl.t < hb.dist) && (!hz || hpl.t < hz.t) && (!ha || hpl.t < ha.t)) { const fall = G.pel ? Math.max(.35, 1 - hpl.t / G.rng) : 1; hooks.hitPlayer(hpl.peer, Math.round((hpl.head ? G.hd : G.dmg) * fall * .5), sv, hpl.head); }
    else if (ha && (!hb || ha.t < hb.dist) && (!hz || ha.t < hz.t)) { hurtAnimal(ha.a, G.dmg * (G.pel ? Math.max(.35, 1 - ha.t / G.rng) : 1), sv); if (G.bow && rnd() < .55) P.am[G.am] = (P.am[G.am] || 0) + 1; }
    else if (hz && (!hb || hz.t < hb.dist)) { const fall = G.pel ? Math.max(.35, 1 - hz.t / G.rng) : 1; hurtZombie(hz.z, Math.round((hz.head ? G.hd : G.dmg) * fall), sv, hz.part, hz.head && !G.pel ? .5 : G.sh); if (G.bow && rnd() < .55) P.am[G.am] = (P.am[G.am] || 0) + 1; }
    else if (hb) { const p = eyeV.clone().addScaledVector(sv, hb.dist); burst(p, blockColor(hb.id), G.pel ? 2 : 5, 2); if (hb.id === B.glass || hb.id === B.window || hb.id === B.windowLit) { setBlock(hb.x, hb.y, hb.z, 0); burst(p, 0x9ab0b8, 8); } } }
  if (G.bow && P.am[G.am] > 0 && !P.mags[k]) { P.am[G.am]--; P.mags[k] = 1; state.atkCD = G.rt + G.rl; }
  drawBars(); }
// a plain solid cube: a prop can't be inside it, so it must be in front of the hit face; partitions, doors, furniture and shaped blocks are thinner than their cell
const fullCube = id => { const d = DEF[id]; return !!d && d.solid && !d.shape && !d.conn && id !== B.furn && id !== B.doorC && id !== B.doorO && id !== B.bed; };
function attack(dt, pressed) { if (task) return; if (P.carry) { if (pressed) placeCarry(); return; } const s = cur(), k = s?.k; if (hooks.toolAttack && hooks.toolAttack(k, pressed, dt)) return;
  const G = GUNS[k]; if (G) { const held = state.mouseL || state.holdAtk; if (G.spin) { spinT = held && magOf(k) > 0 ? Math.min(1, spinT + dt * 1.5) : Math.max(0, spinT - dt * .8); if (held && spinT < .6) { if (rnd() < dt * 8) sfx.click(); return; } } if ((pressed || (G.auto && held)) && state.atkCD <= 0) fire(k, G); if (G.flame && !held) flameOn = false; return; }
  if (!state.mouseL && !state.holdAtk) { state.breakT = 0; return; }
  aim(); const hz = rayZombie(eyeV, dirV, 2.6), ha = rayAnimal(eyeV, dirV, 2.6);
  const M = meleeOf(k); const hpl = hooks.rayPlayer ? hooks.rayPlayer(eyeV, dirV, 2.6) : null;
  if (hpl && (!state.target || hpl.t < state.target.dist) && (!hz || hpl.t < hz.t) && (!ha || hpl.t < ha.t)) { if (state.atkCD <= 0) { state.atkCD = M.cd; state.swing = 1; sfx.chop(); hooks.hitPlayer(hpl.peer, Math.round(STR() * M.dmg * .6), dirV, false); } state.breakT = 0; return; }
  if (ha && (!state.target || ha.t < state.target.dist) && (!hz || ha.t < hz.t)) { if (state.atkCD <= 0) { state.atkCD = M.cd; state.swing = 1; sfx.chop(); hurtAnimal(ha.a, Math.round(STR() * M.dmg), dirV); } state.breakT = 0; return; }
  if (hz && (!state.target || hz.t < state.target.dist)) { if (state.atkCD <= 0) { state.atkCD = M.cd; state.swing = 1; sfx.chop(); hurtZombie(hz.z, Math.round(STR() * M.dmg), dirV, hz.part, M.sh); } state.breakT = 0; return; }
  if (hooks.treeHit && hooks.treeHit(k, dt, pressed, eyeV, dirV)) { state.breakT = 0; return; } /* master trees: chop or saw (felling.js) */
  { const hd = lookDecor(eyeV, dirV, 2.6); if (hd && (!state.target || hd.t < state.target.dist + (fullCube(state.target.id) ? .02 : 1.75))) { /* a prop in front of the block: break the prop (decorbreak.js) */
    const key = 'd:' + Wd.decorKeyY(hd.o); if (key !== state.breakKey) { state.breakKey = key; state.breakT = 0; } state.breakT += dt / (state.studio ? .12 : Math.max(.05, decorHard(hd.o) * M.other));
    if (state.swing <= 0) { state.swing = 1; sfx.chop(); } if (state.breakT >= 1) { breakDecor(hd.o); state.breakT = 0; state.breakKey = ''; } return; } }
  if (!state.target) { state.breakT = 0; return; } const id = state.target.id, d = DEF[id]; if (d.hard >= 999) { state.breakT = 0; return; }
  const key = state.target.x + ',' + state.target.y + ',' + state.target.z; if (key !== state.breakKey) { state.breakKey = key; state.breakT = 0; state.rootMsg = hooks.rootBlock ? hooks.rootBlock(state.target.x, state.target.y, state.target.z) : ''; }
  if (state.rootMsg) { state.breakT = 0; if (pressed || !state.rootT || performance.now() - state.rootT > 2500) { state.rootT = performance.now(); toast(state.rootMsg); } return; } /* tree roots hold this ground (felling.js) */
  const wood = [B.planks, B.boards, B.log, B.crate, B.shelf, B.door, B.doorC, B.doorO, B.bed, B.furn, B.leaves, B.siding, B.sidingBlue, B.trim].includes(id);
  const soil = d.nat === 'soil' || d.nat === 'grass' || /dirt|mud|sand|gravel|grass|soil/i.test(d.name), mult = k === 'shovel' && soil ? .3 : wood ? M.wood : M.other, ovr = d.road && (Wd.getState(state.target.x, state.target.y, state.target.z) & Wd.ROAD_OV); state.breakT += dt / (state.studio ? .12 : Math.max(.05, (ovr ? .35 : d.hard) * mult)); /* overgrowth on a road comes off quickly */
  if (state.swing <= 0) { state.swing = 1; sfx.chop(); }
  if (state.breakT >= 1) { breakBlock(state.target); state.breakT = 0; state.breakKey = ''; } }
state.holdAtk = false; state.crouch = false; state.aiming = false; state.eyeH = 1.6;
// touch: the aim button is a toggle; it stays aimed until tapped again (or you switch to something that is not a gun)
function setAimLock(on) { state.aimLock = !!on; state.aiming = state.aimLock; state.aimK = cur()?.k ?? null; $('tAim').classList.toggle('lit', state.aimLock); }

export { parts, burst, blood, bloodBurst, blockColor, shots, flareAt, flareT, updateShots, explode, updateBurn, fire, attack, setAimLock };
