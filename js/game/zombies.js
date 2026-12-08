// Infected: spawning, body parts, dismemberment, looting bodies.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './player.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { zLook, zParts, ZMATS, ZTYPES } from '../infected.js';
import { state, hooks } from '../core/state.js';
import { $, rnd } from '../core/util.js';
import { scene } from '../core/render.js';
import { boxM, paintMat } from '../world/scenery.js';
import { ARMOR } from './inventory.js';
import { P, hits } from './player.js';
import { addXP, stats } from './survival.js';
import { toast } from '../ui/hud.js';
import { sfx } from '../core/audio.js';
import { dirV, eyeV } from './interact.js';
import { CONT, LOOT, openLoot, rollLoot } from './containers.js';
import { blood, bloodBurst, burst } from './combat.js';
const { GY, solid } = Wd;

// ---------- infected ----------
const zombies = [];
function zTex(shirt, pants) { return {
  skin: paintMat([108, 122, 92], 0), shirt: paintMat(shirt, .5), pants: paintMat(pants, .2),
  eye: new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xffb36a, emissiveIntensity: 2.2 }), blood: new THREE.MeshStandardMaterial({ color: 0x4a0d0a, roughness: .6 }) }; }
const ZM = [zTex([70, 84, 104], [54, 50, 46]), zTex([130, 120, 100], [40, 44, 60]), zTex([110, 50, 40], [70, 64, 50]), zTex([60, 70, 50], [52, 48, 44])];
const zBlood = new THREE.MeshStandardMaterial({ color: 0x4a0d0a, roughness: .6 }), zStump = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: .9 });
// stance per type: [torso lean (negative = hunched forward), arm angle (1.35 = reaching forward)]
const ZPOSE = { walker: [-.14, 1.35], runner: [-.32, 1.05], crawler: [0, 1.9], brute: [-.2, .55], tank: [-.12, .35], alpha: [-.22, .5], bloater: [-.04, .9], mutated: [-.26, .8], screamer: [.04, 1.2], stalker: [-.3, .9], spitter: [-.18, 1.1], armored: [-.08, 1.3], hazmat: [-.1, 1.3], frozen: [-.06, 1.2], burned: [-.24, 1.4], overgrown: [-.12, 1.1], nested: [-.1, .9], swimmer: [-.2, 1.2], dormant: [-.14, 1.35] };
// which infected turns up where: Lucas's variant sheet; police near the station, more runners and stalkers at night
function pickZType(x, z) { const nearPolice = x > 52 && x < 76 && z > 8 && z < 32;
  const W = [['walker', 46], ['runner', 7 + night * 8], ['crawler', 5], ['brute', 1.6], ['armored', nearPolice ? 24 : 1.2], ['bloater', 3], ['screamer', 1.8], ['stalker', 1.5 + night * 4], ['overgrown', 3], ['burned', 2.5], ['frozen', 1.4], ['hazmat', 1.6], ['tank', .25], ['spitter', 1.6], ['swimmer', .8], ['nested', .7], ['alpha', .35], ['mutated', 1], ['dormant', 3.5]];
  let r = rnd() * W.reduce((a, w) => a + w[1], 0); for (const [k, w] of W) if ((r -= w) <= 0) return k; return 'walker'; }
// ---- looting infected: bodies stay a few minutes and carry what they had on them when they turned ----
let zidN = 0;
const CORPSE_T = 240, CORPSE_MAX = 18;
const ZLOOT = { civilian: [['lighter', 1, .3], ['beans', 1, 1], ['soda', 1, 1], ['water', 1, .8], ['bandage', 1, 1], ['cloth', 1, 1.5], ['ammo', 4, .4], ['@clothes', 0, .6], ['knife', 1, .15]],
  flannel: [['cloth', 1, 1.5], ['beans', 1, 1], ['water', 1, 1], ['@work', 0, .6], ['hatchet', 1, .12], ['shells', 2, .4], ['r308', 2, .2]],
  hoodie: [['soda', 1, 1.2], ['cloth', 1, 1], ['bandage', 1, .8], ['ammo', 4, .4], ['@clothes', 0, .6], ['knife', 1, .2]],
  worker: [['flashlight', 1, .15], ['hammer', 1, .3], ['wrench', 1, .2], ['scrap', 2, 2], ['@work', 0, 1.2], ['paint', 1, .4], ['cloth', 1, 1], ['crowbar', 1, .15], ['water', 1, .8]],
  doctor: [['bandage', 2, 2.5], ['medkit', 1, .8], ['painkillers', 1, 1], ['syringe', 1, .4], ['scalpel', 1, .2], ['cloth', 2, 1], ['resp', 1, .3], ['water', 1, .6]],
  patient: [['painkillers', 1, .6], ['cloth', 1, 1], [null, 0, 3]], nurse: [['bandage', 2, 2], ['painkillers', 1, 1.2], ['gloves', 1, 1.2], ['syringe', 1, .3], ['soda', 1, .6]],
  surgeon: [['gloves', 1, 2], ['scalpel', 1, .6], ['syringe', 1, .4], ['bandage', 1, 1]], security: [['flashlight', 1, .8], ['ammo', 6, 1], ['bat', 1, .15], ['soda', 1, 1], ['bandage', 1, .6]],
  firefighter: [['fireaxe', 1, .2], ['water', 1, 1.5], ['bandage', 1, 1], ['resp', 1, .5], ['gasmask', 1, .2], ['cloth', 1, 1]],
  soldier: [['r556', 12, 2], ['ammo', 8, 1], ['@gear', 0, 1], ['medkit', 1, .5], ['beans', 1, 1], ['water', 1, 1], ['pistol', 1, .2], ['bandage', 1, 1]],
  prisoner: [['cloth', 1, 2], ['knife', 1, .5], ['scrap', 1, 1], ['soda', 1, .6]],
  police: [['ammo', 10, 2.5], ['r357', 4, .8], ['pistol', 1, .4], ['bandage', 1, 1], ['@gear', 0, .8], ['shells', 3, .6]],
  hazmat: [['gasmask', 1, .6], ['resp', 1, 1], ['medkit', 1, .6], ['bandage', 2, 1.2], ['water', 1, 1]] };
function zLootKind(z) { if (z.type === 'armored') return 'police'; if (z.type === 'hazmat') return 'hazmat'; return ZLOOT[z.L?.outfit] ? z.L.outfit : 'civilian'; }
function rollBody(z) { const key = 'z' + z.zid; if (CONT.has(key)) return; if (!LOOT.z_civilian) for (const k in ZLOOT) LOOT['z_' + k] = ZLOOT[k]; let n = rnd() < .3 ? 0 : 1 + (rnd() < .35 ? 1 : 0) + (z.T.hp >= 200 ? 1 : 0); if (z.type === 'bloater' || z.L?.skel) n = rnd() < .5 ? 0 : 1;
  const items = n ? rollLoot('z_' + zLootKind(z), n) : []; CONT.set(key, { items, body: true }); }
const zLabel = z => { const k = zLootKind(z), o = { police: 'police officer', hazmat: 'hazmat worker', soldier: 'soldier', doctor: 'doctor', patient: 'patient', nurse: 'nurse', surgeon: 'surgeon', security: 'security guard', firefighter: 'firefighter', worker: 'worker', prisoner: 'prisoner' }[k]; return o ? 'Infected ' + o : z.T.label; };
const zv = new THREE.Vector3();
function lookBody() { let best = null, bd = .9; for (const z of zombies) { if (!z.dead || z.dead < .6) continue; zv.set(z.pos.x - eyeV.x, z.pos.y + .2 - eyeV.y, z.pos.z - eyeV.z); const d = zv.length(); if (d > 2.6) continue; const dot = zv.normalize().dot(dirV); if (dot > bd) { bd = dot; best = z; } } return best; }
function searchBody(z) { rollBody(z); z.searched = true; openLoot('z' + z.zid, zLabel(z)); }
function makeZombie(x, z, type, o = {}) { if (type === true) type = 'runner'; else if (!type || !ZTYPES[type]) type = pickZType(x, z);
  const seed = o.seed ?? Math.floor(rnd() * 1e6), T = ZTYPES[type], L = zLook(type, seed, o.outfit ? { outfit: o.outfit } : {}), D = zParts(L), g = new THREE.Group(), rig = new THREE.Group(), parts = {}; g.add(rig);
  for (const k of ['lL', 'lR', 'body', 'aL', 'aR', 'head']) { const piv = new THREE.Group(), up = k === 'head' || k[0] === 'a'; const a = D[k].at, b = D.body.at; if (up) piv.position.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]); else piv.position.set(...a);
    const m = new THREE.Mesh(D[k].geo, ZMATS); m.castShadow = m.receiveShadow = true; piv.add(m); (up ? parts.body : rig).add(piv); parts[k] = piv; }
  const PO = ZPOSE[type] || ZPOSE.walker; parts.aL.rotation.x = parts.aR.rotation.x = PO[1]; g.scale.setScalar(T.sc); g.position.set(x, o.y ?? GY + 1, z); scene.add(g);
  const k = Math.sqrt(T.hp / 70);
  const zz = { g, rig, m: { blood: zBlood }, parts, T, type, L, seed, of: o.outfit, zid: o.zid ?? ++zidN, J: D.J, D, sc: T.sc, php: { head: 60 * k, aL: 30 * k, aR: 30 * k, lL: 45 * k, lR: 45 * k }, lost: {}, pos: g.position, vel: new THREE.Vector3(), ground: false, hp: T.hp, lean: PO[0] * (.8 + rnd() * .4), armA: PO[1], speed: T.speed * (.9 + rnd() * .2), state: type === 'dormant' ? 'dormant' : 'wander', t: rnd() * 5, atk: 0, dir: rnd() * 6.28, dead: 0, alert: 0, groan: 2 + rnd() * 8, scr: 0 };
  zombies.push(zz);
  if (type === 'crawler') { zz.crawl = true; zz.speed = 1.05; rig.rotation.x = -1.32; rig.position.y = .22; }
  else if (o.puppet) { zz.remote = true; for (const pt of o.lost || []) loseLimb(zz, pt); }
  else if ((type === 'walker' || type === 'runner') && rnd() < .14) { const v = rnd(); for (const pt of v < .28 ? ['aL'] : v < .56 ? ['aR'] : v < .74 ? ['aL', 'aR'] : v < .92 ? ['lL'] : ['lL', 'lR', 'aL']) loseLimb(zz, pt); }
  if (rnd() < .3 && !['brute', 'tank', 'alpha', 'crawler'].includes(type)) { zz.armL = rnd() < .5 ? .25 : PO[1]; zz.armR = zz.armL < .5 ? PO[1] + .2 : .3; } else { zz.armL = PO[1] + (rnd() - .5) * .5; zz.armR = PO[1] + (rnd() - .5) * .5; } zz.tilt = (rnd() - .5) * .5;
  if (type === 'stalker') { const kn = new THREE.Group(); boxM(.04, .1, .05, zBlood, 0, -.02, 0, kn); boxM(.015, .26, .06, new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: .7, roughness: .3 }), 0, -.2, -.01, kn); kn.position.set(0, -D.B.ah * .04 + .04, 0); parts.aR.add(kn); }
  if (type === 'dormant') { rig.rotation.x = -1.5; rig.position.y = .18; g.rotation.y = rnd() * 6.28; }
  if (o.puppet) { if (o.arm) [zz.armL, zz.armR, zz.tilt, zz.lean] = o.arm; zz.netP = zz.pos.clone(); zz.netYaw = g.rotation.y; } else if (hooks.zNew) hooks.zNew(zz);
  return zz; }
function loseLimb(z, part) { const piv = z.parts[part]; if (!piv || z.lost[part]) return; z.lost[part] = 1; const par = piv.parent, pp = piv.position; par.remove(piv); z.parts[part] = new THREE.Group(); boxM(.2, .05, .2, zBlood, pp.x, pp.y - .03, pp.z, par);
  if (part[0] === 'l' && !z.crawl) { z.crawl = true; z.speed *= .32; z.rig.rotation.x = -1.32; z.rig.position.y = .22; } }
function scream(z, dist) { const al = z.type === 'alpha'; if (hooks.fx) hooks.fx({ k: 'scream', x: z.pos.x, z: z.pos.z, al: al ? 1 : 0 }); z.scr = al ? 40 : 25; z.stun = 1.4; z.scrT = 1.4; al ? sfx.roar(Math.max(.2, 1 - dist / 60)) : sfx.scream(Math.max(.15, 1 - dist / 60)); if (dist < 45) toast(al ? 'An alpha roars. The horde rallies to it' : 'A screamer shrieks. More are coming');
  for (const o of zombies) if (!o.dead && o.pos.distanceTo(z.pos) < (al ? 35 : 55)) { if (o.state === 'dormant') { o.alert = 3; continue; } o.state = 'chase'; o.alert = 14; }
  for (let i = 0; i < (al ? 1 : 2); i++) { const s = zSpawnSpot(24); if (s) { const n = makeZombie(s[0], s[1]); n.state = 'chase'; n.alert = 20; } } }
const spits = [], spitM = new THREE.MeshStandardMaterial({ color: 0x9ab030, emissive: 0x4a6010, emissiveIntensity: .8 });
function spit(z, tp = P.pos) { const o = z.pos.clone().add(new THREE.Vector3(0, 1.6 * z.sc, 0)), tgt = tp.clone().add(new THREE.Vector3(0, 1.3, 0)), d = tgt.clone().sub(o), t = Math.max(.4, d.length() / 13);
  const v = new THREE.Vector3(d.x / t, d.y / t + 4.5 * t, d.z / t); spawnSpit(o, v); if (hooks.fx) hooks.fx({ k: 'spit', o: o.toArray(), v: v.toArray() }); }
function spawnSpit(o, v) { const m = new THREE.Mesh(new THREE.BoxGeometry(.14, .14, .14), spitM); m.position.copy(o); scene.add(m); spits.push({ m, v: v.clone(), life: 3 }); if (o.distanceTo(P.pos) < 30) sfx.spit(); }
function updateSpit(dt) { for (let i = spits.length - 1; i >= 0; i--) { const s = spits[i]; s.life -= dt; s.v.y -= 9 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += dt * 9;
  const p = s.m.position, hitP = p.distanceTo(P.pos.clone().setY(P.pos.y + 1)) < .75, hitB = solid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
  if (hitP || hitB || s.life <= 0) { burst(p.clone(), 0x9ab030, 12, 2.5); scene.remove(s.m); spits.splice(i, 1); if (hitP && !P.dead) { P.hp -= 11 * (1 - ARMOR() * .5); P.hurtT = .3; sfx.hurt(); toast('Acid! It burns'); } } } }
function spores(c, dist, r, dmg) { burst(c, 0x9a8a50, 24, 2.5); burst(c, 0xc07848, 8, 1.5); if (dist < r) { const mask = P.eq?.face === 'gasmask' || P.eq?.face === 'resp'; if (mask) toast('Spores. Your mask keeps them out'); else { P.hp -= dmg; P.hurtT = .3; toast('Spores! A mask would keep them out'); } } }
function zSpawnSpot(minDist) { for (let i = 0; i < 40; i++) { const x = 30 + rnd() * 40, z = 4 + rnd() * 150;
  if (Math.hypot(x - P.pos.x, z - P.pos.z) < minDist) continue; if (!hits(x - .3, GY + 1, z - .3, x + .3, GY + 2.8, z + .3)) return [x, z]; } return null; }
function rayBox(o, d, min, max) { let t0 = 0, t1 = 1e9; for (const a of ['x', 'y', 'z']) { const inv = 1 / d[a]; let ta = (min[a] - o[a]) * inv, tb = (max[a] - o[a]) * inv; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null; } return t0; }
const _mn = new THREE.Vector3(), _mx = new THREE.Vector3();
const _hp = new THREE.Vector3();
function zPart(z, pt) { // which body part a world-space hit point is on (zombie faces local -z)
  const yaw = z.g.rotation.y, dx = (pt.x - z.pos.x) / z.sc, dz = (pt.z - z.pos.z) / z.sc, lx = dx * Math.cos(yaw) - dz * Math.sin(yaw), lz = dx * Math.sin(yaw) + dz * Math.cos(yaw), ly = (pt.y - z.pos.y) / z.sc, bw = z.D.B.bw * .02;
  const L = z.lost; let p;
  if (z.crawl) { const f = -lz; p = f > 1.35 ? 'head' : f > .55 && Math.abs(lx) > .25 ? (lx < 0 ? 'aL' : 'aR') : 'body'; }
  else if (ly > z.D.headY - .02) p = 'head'; else if (ly < z.D.legTop) p = lx < 0 ? 'lL' : 'lR'; else if (Math.abs(lx) > bw - .01 || (lz < -.2 && ly > z.D.headY - .3)) p = lx < 0 ? 'aL' : 'aR'; else p = 'body';
  if (p !== 'body' && L[p]) p = 'body'; return p; }
function rayZombie(o, d, maxD) { let best = null; for (const z of zombies) { if (z.dead) continue; const p = z.pos; let t;
  const c = z.sc; if (z.crawl) { const fx = -Math.sin(z.g.rotation.y), fz = -Math.cos(z.g.rotation.y), cx = p.x + fx * .9 * c, cz = p.z + fz * .9 * c; _mn.set(cx - .6 * c, p.y, cz - .6 * c); _mx.set(cx + .6 * c, p.y + .75 * c, cz + .6 * c); t = rayBox(o, d, _mn, _mx); }
  else { const hw = (z.D.halfW + .03) * c; _mn.set(p.x - hw, p.y, p.z - hw); _mx.set(p.x + hw, p.y + (z.D.headY + .46) * c, p.z + hw); t = rayBox(o, d, _mn, _mx); }
  if (t !== null && t < maxD && (!best || t < best.t)) { _hp.copy(d).multiplyScalar(t + .02).add(o); const part = zPart(z, _hp); best = { z, t, part, head: part === 'head' }; } } return best; }
const gibs = [];
const JOINT = { head: [0, 1.5, 0], aL: [-.4, 1.42, 0], aR: [.4, 1.42, 0], lL: [-.14, .78, 0], lR: [.14, .78, 0] };
function sever(z, part, dirv, quiet) { const piv = z.parts[part]; if (!piv || z.lost[part]) return; z.lost[part] = 1; const par = piv.parent, pp = piv.position.clone(); scene.attach(piv); z.parts[part] = new THREE.Group();
  // Blood & Gore setting: off and low drop the limb out of sight (no flying parts); medium keeps fewer, shorter-lived parts
  const gore = state.gore ?? 3; if (gore < 2) scene.remove(piv); else gibs.push({ m: piv, v: new THREE.Vector3(dirv.x * 3 + (rnd() - .5) * 2, 2.5 + rnd() * 2, dirv.z * 3 + (rnd() - .5) * 2), r: new THREE.Vector3((rnd() - .5) * 9, (rnd() - .5) * 6, (rnd() - .5) * 9), life: gore === 2 ? 10 : 30, rest: false });
  boxM(part[0] === 'h' ? .3 : .22, .06, part[0] === 'h' ? .3 : .22, gore ? z.m.blood : zStump, pp.x, pp.y + (part[0] === 'l' ? -.03 : 0), pp.z, par);
  const wp = pp.clone(); par.localToWorld(wp); bloodBurst(wp, 0x5a0f0c, 22, 4); bloodBurst(wp, 0x3a0807, 10, 2);
  while (gibs.length > (gore === 2 ? 15 : 40)) { const o = gibs.shift(); scene.remove(o.m); }
  const legs = (z.lost.lL ? 1 : 0) + (z.lost.lR ? 1 : 0); if (legs && !z.crawl) { z.crawl = true; z.speed *= .32; z.rig.rotation.x = -1.32; z.rig.position.y = .22; }
  if (!quiet) toast(part === 'head' ? 'Decapitated' : part[0] === 'a' ? 'Arm severed' : 'Leg severed'); }
function updateGibs(dt) { for (let i = gibs.length - 1; i >= 0; i--) { const g = gibs[i]; g.life -= dt; if (g.life <= 0) { scene.remove(g.m); gibs.splice(i, 1); continue; } if (g.rest) continue;
  g.v.y -= 22 * dt; g.m.position.addScaledVector(g.v, dt); g.m.rotation.x += g.r.x * dt; g.m.rotation.y += g.r.y * dt; g.m.rotation.z += g.r.z * dt;
  const fx = Math.floor(g.m.position.x), fz = Math.floor(g.m.position.z); let gy = GY + 1; for (let y = Math.floor(g.m.position.y); y >= 0; y--) if (solid(fx, y, fz)) { gy = y + 1; break; }
  if (g.m.position.y < gy + .12) { g.m.position.y = gy + .12; if (Math.abs(g.v.y) < 2) { g.rest = true; g.m.rotation.x = Math.PI / 2 * Math.sign(g.m.rotation.x || 1); g.m.rotation.z = 0; } else { g.v.y *= -.3; g.v.x *= .5; g.v.z *= .5; } } } }
state.hitT = 0;
function hitMark(kill) { const h = $('hitm'); h.classList.toggle('k', kill); h.style.opacity = 1; state.hitT = kill ? .35 : .18; }
function zDeath(z) { const c = z.pos.clone().add(new THREE.Vector3(0, 1.1 * z.sc, 0)), d = z.pos.distanceTo(P.pos);
  if (z.type === 'bloater') { burst(c, 0x8a8a3a, 30, 6); bloodBurst(c, 0x5a0f0c, 20, 5); sfx.pop(); if (d < 3.6) { P.hp -= 32 * (1 - d / 3.6) * (1 - ARMOR()); P.hurtT = .4; toast('The bloater burst'); } if (!state.netGuest) for (const o of zombies) if (o !== z && !o.dead && o.pos.distanceTo(z.pos) < 3) hurtZombie(o, 45, dirV, 'body'); z.g.scale.multiplyScalar(.75); }
  if (z.type === 'overgrown' || z.type === 'nested') spores(c, d, 3.4, z.type === 'nested' ? 14 : 10);
  if (z.type === 'nested' && !state.netGuest && rnd() < .5) { const n = makeZombie(z.pos.x + .8, z.pos.z + .4, 'overgrown'); n.state = 'chase'; n.alert = 8; toast('Something crawls out of the nest'); }
  if (z.type === 'tank') { bloodBurst(c, 0x5a0f0c, 40, 5); burst(c, 0x6a6a66, 14, 4); } }
function hurtZombie(z, dmg, dirv, part = 'body', sharp = 1, by = null) {
  if (z.remote) { if (hooks.zHit) hooks.zHit(z, dmg, dirv, part, sharp); z.stun = .35; hitMark(false); blood(z.pos.clone().add(new THREE.Vector3(0, 1.3, 0))); sfx.hit(); return; }
  dmg *= 1 - (part === 'head' ? z.T.headArmor || 0 : z.T.armor || 0); if (part !== 'body' && z.php[part] !== undefined && !z.lost[part]) { z.php[part] -= dmg * sharp; if (z.php[part] <= 0) { sever(z, part, dirv); if (part === 'head') dmg = 999; } } z.hp -= part === 'body' || part === 'head' ? dmg : dmg * .6; z.stun = .35; if (!by) hitMark(z.hp <= 0); z.state = 'chase'; z.alert = 8; z.vel.x += dirv.x * 3; z.vel.z += dirv.z * 3; blood(z.pos.clone().add(new THREE.Vector3(0, 1.3, 0)));
  sfx.hit(); if (z.hp <= 0 && !z.dead) { z.dead = .001; const xp = Math.round(25 * Math.sqrt(z.T.hp / 70)); if (by && hooks.zKill) hooks.zKill(by, xp); else { addXP(xp); stats.kills++; } zDeath(z); } }

// ---- multiplayer: on a joined player's game the infected are puppets of the host's (zPuppets moves them, zApply takes the host's state) ----
function zPuppets(dt) { for (let i = zombies.length - 1; i >= 0; i--) { const z = zombies[i];
  if (z.netP) { if (z.netP.distanceTo(z.pos) > 6) z.pos.copy(z.netP); else z.pos.lerp(z.netP, Math.min(1, dt * 8)); let d = z.netYaw - z.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); z.g.rotation.y += d * Math.min(1, dt * 8); }
  if (z.dead) { z.dead += dt; z.g.rotation.x = Math.max(-Math.PI / 2, -z.dead * 4); if (z.deadY === undefined) z.deadY = z.pos.y; z.g.position.y = z.deadY + .15; continue; }
  if (z.netRig) { z.rig.rotation.x = z.netRig[0]; z.rig.position.y = z.netRig[1]; }
  const sp = z.lastP ? Math.min(8, z.lastP.distanceTo(z.pos) / Math.max(dt, 1e-3)) : 0; (z.lastP || (z.lastP = new THREE.Vector3())).copy(z.pos); z.t2 = (z.t2 || 0) + dt * sp * 3.2;
  if (z.stun > 0) z.stun -= dt; z.scrT = (z.scrT || 0) - dt;
  z.parts.body.rotation.x = z.crawl ? 0 : z.lean + (z.stun > 0 ? z.stun : 0) * .55 + (z.scrT > 0 ? .35 : 0); z.parts.head.rotation.x = z.crawl ? -.6 : -z.lean * .6 - (z.scrT > 0 ? .4 : 0);
  if (z.crawl) { z.parts.aL.rotation.x = 1.9 + Math.sin(z.t2 * 1.4) * .45; z.parts.aR.rotation.x = 1.9 - Math.sin(z.t2 * 1.4) * .45; z.parts.lL.rotation.x = .15; z.parts.lR.rotation.x = -.1; }
  else { z.parts.lL.rotation.x = Math.sin(z.t2) * .55; z.parts.lR.rotation.x = -Math.sin(z.t2) * .55; const scr = z.scrT > 0, sw = z.armA < .9 ? .5 : .12, f = sw > .2 ? 1 : .5; z.parts.aL.rotation.x = (scr ? 2.6 : z.armL) + Math.sin(z.t2 * f) * sw; z.parts.aR.rotation.x = (scr ? 2.6 : z.type === 'mutated' ? z.armR * .4 : z.armR) - Math.sin(z.t2 * f) * sw; }
  z.parts.head.rotation.z = z.type === 'mutated' ? .35 : z.tilt || 0;
  const dist = z.pos.distanceTo(P.pos); z.groan -= dt; if (z.groan <= 0) { z.groan = 5 + rnd() * 9; if (dist < 22 && z.type !== 'stalker') sfx.groan(1 - dist / 22); } } }
const LIMBS = ['head', 'aL', 'aR', 'lL', 'lR'];
function zState(z) { let f = (z.dead ? 1 : 0) | (z.crawl ? 2 : 0) | (z.stun > 0 ? 4 : 0) | (z.scrT > 0 ? 8 : 0); LIMBS.forEach((p, i) => { if (z.lost[p]) f |= 1 << (4 + i); });
  return [z.zid, Math.round(z.pos.x * 100), Math.round(z.pos.y * 100), Math.round(z.pos.z * 100), Math.round(z.g.rotation.y * 100), f, Math.round(z.rig.rotation.x * 100), Math.round(z.rig.position.y * 100)]; }
function zSpawnInfo(z) { return { zid: z.zid, type: z.type, seed: z.seed, of: z.of, x: z.pos.x, y: z.pos.y, z: z.pos.z, lost: LIMBS.filter(p => z.lost[p]), arm: [z.armL, z.armR, z.tilt, z.lean] }; }
function zApply(r) { const z = zombies.find(q => q.zid === r[0]); if (!z) return false;
  z.netP.set(r[1] / 100, r[2] / 100, r[3] / 100); z.netYaw = r[4] / 100; const f = r[5]; z.netRig = [r[6] / 100, r[7] / 100];
  if (f & 4) z.stun = Math.max(z.stun || 0, .2); if (f & 8) z.scrT = .3; if (f & 2) z.crawl = true;
  LIMBS.forEach((p, i) => { if ((f >> (4 + i)) & 1 && !z.lost[p]) sever(z, p, new THREE.Vector3(), true); });
  if ((f & 1) && !z.dead) { z.dead = .001; zDeath(z); } return true; }
function zRemove(zid) { const i = zombies.findIndex(q => q.zid === zid); if (i < 0) return; scene.remove(zombies[i].g); CONT.delete('z' + zid); zombies.splice(i, 1); }
function zClear() { for (const z of zombies) scene.remove(z.g); zombies.length = 0; for (const s of spits) scene.remove(s.m); spits.length = 0; }

export { zPuppets, zState, zSpawnInfo, zApply, zRemove, zClear, spawnSpit, sever, hitMark, zombies, CORPSE_T, CORPSE_MAX, zLabel, lookBody, searchBody, makeZombie, scream, spits, spit, updateSpit, spores, zSpawnSpot, rayBox, _mn, 
  _mx, rayZombie, gibs, updateGibs, zDeath, hurtZombie };
