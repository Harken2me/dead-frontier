// Multiplayer: hosting and joining, the player list, other players' bodies, and keeping the world in step.
// How it works:
// - The host's world is the real one. Joining players get a copy of it (sent in pieces), then every change anyone makes
//   (blocks, doors, furniture, containers, items on the ground, searched crates) is sent to everyone as absolute state.
// - Changes are found by comparing against the last state every quarter second, so new features that use these
//   systems are shared without extra code. A brand-new kind of world object needs adding to collect()/applyDiff().
// - Messages are numbered per sender; a gap is asked for again, and messages are applied in order.
// - The host keeps each guest's character and gear in the world's save, so they get them back next time they join.
// - Infected and animals run only on the host; joined players see puppets moved by the host's stream (zs/as) and send their hits to the host.
// - PvP: hits on other players go straight to them; the host decides whether PvP is on.
import './transport.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { state, hooks } from '../core/state.js';
import { GENERATORS } from '../world/manifest.js';
import { $, isTouch } from '../core/util.js';
import { scene, markDirty, flash } from '../core/render.js';
import { characterModel, CHAR_DEFAULT } from '../character.js';
import { openTransport, netAvailable } from './transport.js';
import { P } from '../game/player.js';
import { cur, lookOf, ARMOR } from '../game/inventory.js';
import { zombies, makeZombie, zState, zSpawnInfo, zApply, zRemove, zClear, spawnSpit, spores, hurtZombie, hitMark, rayBox } from '../game/zombies.js';
import { animals, aState, aApply, aLook, hurtAnimal, carcassVisual } from '../game/creatures.js';
import { explode, blood } from '../game/combat.js';
import { addXP, stats } from '../game/survival.js';
import { sfx } from '../core/audio.js';
import { att } from '../ui/hud.js';
import { itemObj } from '../ui/icons.js';
import { toast, colorAt, topCols, computeTops } from '../ui/hud.js';
import { CONT, unlocked, drawLoot, openContKey } from '../game/containers.js';
import { WITEMS, addWItem } from '../game/worlditems.js';
import { furnMap, furnVisual, centerOf } from '../world/furniture.js';
import { doorMap, dKey, doorVisual, openAng } from '../world/doors.js';
import { GEN_V, snapshot, applySave, saveGame } from '../game/save.js';
import { openOv, closeOv } from '../ui/overlays.js';
import { openCreator } from '../ui/creator.js';
const { W, set, get, B } = Wd;

const NET_V = 1, MAX_GUESTS = 3, CHUNK = 1800;
const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 6 }, () => CODE_CH[Math.floor(Math.random() * CODE_CH.length)]).join('');
let devId = ''; try { devId = localStorage.getItem('df_dev') || ''; if (!devId) { devId = Math.random().toString(36).slice(2, 12); localStorage.setItem('df_dev', devId); } } catch (_) { devId = Math.random().toString(36).slice(2, 12); }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const myName = () => (P.char && P.char.name) || 'Survivor';

// ---- session ----
const N = {
  t: null, role: null, code: '', hostPeer: null, hostName: '', synced: false, auto: false,
  players: new Map(), // peer -> { peer, key, name, ok, pending, av }
  rec: {}, // host: saved guests, key -> their character/gear record
  banned: new Set(), welcome: null, queue: [], pvp: false, zsT: 0, asT: 0, zqT: 0, lastHit: null, wasDead: false, joinTimer: 0, helloT: 0, meT: 0, tmT: 0, presT: 0, diffT: 0,
};
const inSession = () => !!N.t;

// ---- reliable, ordered messages on top of the transport ----
let seq = 0; const hist = new Map(); // seq -> message (last 600)
const rx = new Map(); // sender peer -> { exp, buf: Map, gapT, asked }
const outQ = []; let outT = 0;
function rawSend(o) { if (N.t) N.t.send(o); }
function rsend(o) { o.s = ++seq; hist.set(o.s, o); if (hist.size > 600) hist.delete(hist.keys().next().value); outQ.push(o); }
function sendBig(o, to) { const j = JSON.stringify(o); if (j.length <= CHUNK) { if (to) o.to = to; rsend(o); return; }
  const id = Math.random().toString(36).slice(2, 8), n = Math.ceil(j.length / CHUNK);
  for (let i = 0; i < n; i++) rsend({ t: 'ck', id, i, n, d: j.slice(i * CHUNK, (i + 1) * CHUNK), ...(to ? { to } : {}) }); }
function pumpOut(dt) { outT += dt * 18; if (outT > 6) outT = 6; while (outQ.length && outT >= 1) { outT--; rawSend(outQ.shift()); } } // ~18 messages a second, under the room budget
const chunks = new Map(); // sender:id -> { n, got, parts }
function onRaw(peer, by, o) {
  if (!o || typeof o !== 'object') return;
  if (o.t === 'nk') { if (o.to === N.t.me) for (let s = o.a; s <= o.b; s++) { const m = hist.get(s); if (m) rawSend(m); } return; }
  if (o.s === undefined) { handle(peer, by, o); return; }
  let r = rx.get(peer); if (!r) { r = { exp: o.s, buf: new Map(), gapT: 0, asked: 0 }; rx.set(peer, r); }
  if (o.s < r.exp) return; r.buf.set(o.s, o); drain(peer, by, r);
}
function drain(peer, by, r) { while (r.buf.has(r.exp)) { const m = r.buf.get(r.exp); r.buf.delete(r.exp); r.exp++; r.gapT = 0; deliver(peer, by, m); } }
function checkGaps(dt) { for (const [peer, r] of rx) { if (!r.buf.size) continue; r.gapT += dt;
  if (r.gapT > .6 && performance.now() - r.asked > 900) { r.asked = performance.now(); rawSend({ t: 'nk', to: peer, a: r.exp, b: Math.min(...r.buf.keys()) - 1 }); }
  if (r.gapT > 8) { r.exp = Math.min(...r.buf.keys()); drain(peer, null, r); } } } // give up on a lost message after 8 s
function deliver(peer, by, o) {
  if (o.to && o.to !== N.t.me) return;
  if (o.t === 'ck') { const k = peer + ':' + o.id; let c = chunks.get(k); if (!c) { c = { n: o.n, got: 0, parts: [] }; chunks.set(k, c); }
    if (c.parts[o.i] === undefined) { c.parts[o.i] = o.d; c.got++; }
    if (c.got === c.n) { chunks.delete(k); let full; try { full = JSON.parse(c.parts.join('')); } catch (_) { return; } handle(peer, by, full); }
    else if (o.i === 0 && c.n > 3 && N.role === 'guest' && !N.synced) setStatus(`Receiving the world… 0%`);
    else if (N.role === 'guest' && !N.synced && c.n > 3) setStatus(`Receiving the world… ${Math.round(c.got / c.n * 100)}%`);
    return; }
  handle(peer, by, o);
}

// ---- messages ----
function handle(peer, by, o) {
  const pl = N.players.get(peer);
  if (N.role === 'host') {
    if (o.t === 'hello') return onHello(peer, by, o);
    if (!pl || !pl.ok) return;
    if (o.t === 'd') applyDiff(o);
    else if (o.t === 'me') { N.rec[pl.key] = o.rec; }
    else if (o.t === 'zh') { const z = zombies.find(q => q.zid === o.zid && !q.dead); if (z) { if (o.burn) z.burn = Math.max(z.burn || 0, o.burn); hurtZombie(z, o.dmg, new THREE.Vector3(o.d[0], 0, o.d[1]), o.part, o.sharp, peer); } }
    else if (o.t === 'ah') { const a = animals[o.i]; if (a) hurtAnimal(a, o.dmg, o.d ? new THREE.Vector3(o.d[0], 0, o.d[1]) : null, peer); }
    else if (o.t === 'ahv') { const a = animals[o.i]; if (a && (o.hv | (a.hv || 0)) !== (a.hv || 0)) { a.hv = (a.hv || 0) | o.hv; a.netApplying = true; try { carcassVisual(a); } finally { a.netApplying = false; } if (o.rem) a.remainsT = o.rem; } }
    else if (o.t === 'zq') { for (const id of o.ids || []) { const z = zombies.find(q => q.zid === id); if (z) rsend({ t: 'zn', ...zSpawnInfo(z), dead: z.dead ? 1 : 0 }); } }
    else if (o.t === 'nz') { const p = new THREE.Vector3(...o.p); for (const z of zombies) if (!z.dead && z.pos.distanceTo(p) < o.r) { z.state = 'chase'; z.alert = 10; } }
    else if (shared(peer, o)) {}
    else if (o.t === 'bye') dropPlayer(peer, `${pl.name} left`);
    return;
  }
  if (N.role === 'guest') {
    if (o.t === 'deny' && o.why === 'switch' && GENERATORS[o.gen]) { const code = N.code; setJoinMsg('Loading the host\'s map…'); try { N.t.close(); } catch (_) {} N.t = null; N.role = null; // A8: rebuild with the host's map, then ask again
      try { sessionStorage.setItem('df_boot_gen', o.gen); sessionStorage.setItem('df_after', 'join:' + code); } catch (_) {} setTimeout(() => location.reload(), 300); return; }
    if (o.t === 'deny') { leave(o.why || 'The host said no.'); return; }
    if (o.t === 'welcome') { onWelcome(peer, o); return; }
    if (peer !== N.hostPeer && !(pl && pl.ok)) return;
    if (o.t === 'kick') { leave('The host removed you from the game.'); return; }
    if (o.t === 'end') { leave('The host ended the session.'); return; }
    if (o.t === 'roster' && peer === N.hostPeer) { if (N.synced && !!o.pvp !== N.pvp) toast(o.pvp ? 'The host turned PvP on: players can hurt each other' : 'The host turned PvP off'); N.pvp = !!o.pvp; setRoster(o.list); return; }
    if (o.t === 'tm' && peer === N.hostPeer) { if (!N.synced) return; state.clock = o.c; state.day = o.d; state.rainTgt = o.r; return; }
    if (!N.synced) { if (['d', 'zn', 'zr', 'av'].includes(o.t)) N.queue.push([peer, o]); return; }
    if (o.t === 'd') applyDiff(o);
    else if (peer === N.hostPeer && guestFromHost(o)) {}
    else shared(peer, o);
  }
}

// ---- hosting ----
async function startHost() {
  if (inSession()) return; if (!state.curWorld) { toast('Load one of your worlds first'); return; }
  setStatus('Opening the game to friends…');
  for (let tries = 0; tries < 4; tries++) { N.code = newCode();
    try { N.t = await openTransport(N.code, true); break; } catch (e) { if (e.message !== 'code-taken' || tries === 3) { setStatus(''); toast('Could not start: ' + e.message); drawMp(); return; } } }
  N.role = 'host'; N.synced = true; wire(); baseline(); setStatus(''); drawMp(); updateBadge();
  toast(`Hosting. Invite code ${N.code}`);
}
function onHello(peer, by, o) {
  if (N.players.get(peer)?.ok) return; // a repeat hello
  const key = (by || '') + ':' + (o.dev || '');
  // Phase A8: the guest must be able to build the host's world: same generator at the same version. A guest on another map
  // is told which one, reloads with it and asks again by itself; an older game without generator versions only joins Classic
  const hm = state.manifest || { gen: 'classic_riverside', gv: GEN_V }, badV = 'Your game version is different from the host\'s. Both of you reload the page and try again.';
  if (o.v !== NET_V) { rawSend({ t: 'deny', to: peer, why: badV }); return; }
  if (o.gvs ? o.gvs[hm.gen] !== hm.gv : (o.gv !== GEN_V || hm.gen !== 'classic_riverside')) { rawSend({ t: 'deny', to: peer, why: badV }); return; }
  if (o.gen && o.gen !== hm.gen) { rawSend({ t: 'deny', to: peer, why: 'switch', gen: hm.gen }); return; }
  if (N.banned.has(key)) { rawSend({ t: 'deny', to: peer, why: 'The host removed you from this session.' }); return; }
  if ([...N.players.values()].filter(p => p.ok).length >= MAX_GUESTS) { rawSend({ t: 'deny', to: peer, why: 'The game is full (4 players).' }); return; }
  const p = N.players.get(peer) || { peer, key, name: String(o.name || 'Survivor').slice(0, 24), ok: false, pending: true, look: null }; N.players.set(peer, p);
  if (N.auto) return accept(peer);
  if (!p.asked) { p.asked = true; sfxBell(); toast(`${p.name} wants to join`); } drawMp(); drawReq();
}
function accept(peer) { const p = N.players.get(peer); if (!p) return; p.ok = true; p.pending = false; drawReq();
  const snap = snapshot(); delete snap.mp; snap.wiu = WITEMS.map(w => w.uid);
  sendBig({ t: 'welcome', host: myName(), hp: [P.pos.x, P.pos.y, P.pos.z], snap, rec: N.rec[p.key] || null }, peer);
  for (const z of zombies) rsend({ t: 'zn', ...zSpawnInfo(z), dead: z.dead ? 1 : 0 }); for (const a of animals) if (a.gear && Object.keys(a.gear).length || a.name || a.hv) rsend({ t: 'av', i: a.id, V: a.V, gear: a.gear, name: a.name });
  sendRoster(); if (presMap.has(peer)) onPresence(peer, {}); toast(`${p.name} is joining`); drawMp(); updateBadge(); }
function decline(peer) { const p = N.players.get(peer); if (!p) return; rawSend({ t: 'deny', to: peer, why: 'The host said no this time.' }); N.players.delete(peer); drawReq(); drawMp(); }
function kick(peer) { const p = N.players.get(peer); if (!p) return; N.banned.add(p.key); rsend({ t: 'kick', to: peer }); dropPlayer(peer, `Removed ${p.name}`); }
function dropPlayer(peer, msg) { presMap.delete(peer); const p = N.players.get(peer); if (!p) return; if (p.av) scene.remove(p.av.g); N.players.delete(peer); rx.delete(peer); if (p.ok && msg) toast(msg); if (N.role === 'host') sendRoster(); drawReq(); drawMp(); updateBadge(); }
function sendRoster() { rsend({ t: 'roster', pvp: N.pvp ? 1 : 0, list: [[N.t.me, myName()], ...[...N.players.values()].filter(p => p.ok).map(p => [p.peer, p.name])] }); }
async function endSession(msg) { if (!N.t) return; if (N.role === 'host') { rawSend({ t: 'end' }); await new Promise(r => setTimeout(r, 400)); }
  for (const p of N.players.values()) if (p.av) scene.remove(p.av.g); N.players.clear(); const t = N.t; N.t = null; N.role = null; rx.clear(); outQ.length = 0; await t.close(); if (msg) toast(msg); drawMp(); drawReq(); updateBadge(); }

// ---- joining ----
async function joinGame(code) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 6) { setJoinMsg('Codes are 6 letters and numbers.'); return; }
  if (inSession()) return; setJoinMsg('Connecting…'); $('wJoinGo').disabled = true;
  try { N.t = await openTransport(code, false); } catch (e) { setJoinMsg(e.message); $('wJoinGo').disabled = false; return; }
  N.role = 'guest'; N.code = code; N.synced = false; wire(); setJoinMsg('Asking the host to let you in…'); N.joinTimer = 0; N.helloT = 99;
}
function sayHello() { const gvs = {}; for (const k in GENERATORS) gvs[k] = GENERATORS[k].v; rawSend({ t: 'hello', v: NET_V, gv: GEN_V, gen: state.manifest?.gen || 'classic_riverside', gvs, name: myName(), dev: devId }); }
function onWelcome(peer, o) { if (N.welcome || N.synced) return; N.hostPeer = peer; N.hostName = o.host; N.welcome = o; setJoinMsg('');
  if (o.rec && o.rec.ch) { P.char = o.rec.ch; finishJoin(); return; }
  closeOv('worldsOv', true); state.pendingJoin = true; openCreator(); toast(`Make your survivor for ${o.host}'s world`); }
function finishJoin() {
  const o = N.welcome, mine = snapshot(), r = o.rec; state.pendingJoin = false;
  const s = { ...o.snap };
  if (r) Object.assign(s, { p: r.p, slots: r.slots, eq: r.eq, ch: r.ch, sel: r.sel || 0, stats: r.stats || mine.stats, qd: r.qd || mine.qd, light: false });
  else { const [hx, hy, hz] = o.hp; Object.assign(s, { p: { ...mine.p, x: hx + .8, y: hy, z: hz + .8, yaw: P.yaw }, slots: mine.slots, eq: mine.eq, ch: P.char, sel: mine.sel, stats: mine.stats, qd: mine.qd, light: false }); }
  const clock = s.clock, day = s.day;
  state.netGuest = true; zClear(); N.applying = true; try { applySave(s); } finally { N.applying = false; }
  for (const a of animals) { a.remote = true; a.netP = a.pos.clone(); a.netYaw = a.R.root.rotation.y; }
  if (o.snap.wiu) WITEMS.forEach((w, i) => { if (o.snap.wiu[i]) w.uid = o.snap.wiu[i]; });
  if (!r && get(Math.floor(P.pos.x), Math.floor(P.pos.y), Math.floor(P.pos.z)) && Wd.solid(Math.floor(P.pos.x), Math.floor(P.pos.y), Math.floor(P.pos.z))) P.pos.set(o.hp[0], o.hp[1], o.hp[2]);
  state.clock = clock; state.day = day; state.curWorld = null; N.synced = true; N.welcome = null;
  baseline(); for (const [qp, d] of N.queue) handle(qp, null, d); N.queue.length = 0;
  closeOv('worldsOv', true); hooks.startGame(); sendMe(); if (presMap.has(N.hostPeer)) onPresence(N.hostPeer, {}); drawMp(); updateBadge();
  $('pQuit').textContent = 'Leave game'; $('pQuit').onclick = () => leave();
  toast(`Joined ${N.hostName}'s world`);
}
function myRecord() { const s = snapshot(); return { p: s.p, slots: s.slots, eq: s.eq, ch: s.ch, sel: s.sel, stats: s.stats, qd: s.qd }; }
function sendMe() { if (N.role === 'guest' && N.synced) sendBig({ t: 'me', rec: myRecord() }, N.hostPeer); }
async function leave(msg) {
  if (N.role === 'guest' && N.synced) { sendMe(); rsend({ t: 'bye' }); const t0 = performance.now(); while (outQ.length && performance.now() - t0 < 2500) { pumpOut(.1); await new Promise(r => setTimeout(r, 60)); } }
  try { sessionStorage.setItem('df_netmsg', msg || 'You left the game.'); } catch (_) {}
  if (N.t) { const t = N.t; N.t = null; await t.close(); }
  location.reload();
}
function setRoster(list) { const keep = new Set(list.map(l => l[0]));
  for (const [peer, name] of list) { if (peer === N.t.me) continue; const p = N.players.get(peer) || { peer, name, ok: true }; p.name = name; p.ok = true; N.players.set(peer, p); if (presMap.has(peer) && !p.av) onPresence(peer, {}); }
  for (const peer of [...N.players.keys()]) if (!keep.has(peer)) dropPlayer(peer, ''); drawMp(); updateBadge(); }

// ---- wiring the transport ----
function wire() { const t = N.t;
  t.onMsg((peer, by, o) => { try { onRaw(peer, by, o); } catch (e) { console.error('net', e); } });
  t.onPresence((peer, pr) => { try { onPresence(peer, pr); } catch (e) { console.error('net', e); } });
  t.onLeft(peer => { if (N.role === 'guest' && peer === N.hostPeer) { leave('The host left the game.'); return; } const p = N.players.get(peer); if (p) dropPlayer(peer, p.ok ? `${p.name} left` : ''); });
  lastPres = {}; lastLook = '';
}
window.addEventListener('df-net-denied', () => { if (N.role === 'guest') leave('You can see this page but can\'t send moves to it. The page owner needs to give you Contributor access.'); });

// ---- other players' bodies ----
function nameTag(name) { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.font = '600 30px system-ui, sans-serif'; g.textAlign = 'center';
  const w = Math.min(250, g.measureText(name).width + 28); g.fillStyle = 'rgba(16,14,12,.62)'; g.beginPath(); g.roundRect((256 - w) / 2, 10, w, 44, 12); g.fill(); g.fillStyle = '#f2e6d2'; g.fillText(name, 128, 43);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); sp.scale.set(1.1, .275, 1); sp.position.y = 2.15; sp.renderOrder = 10; return sp; }
function makeAvatar(p) { const g = new THREE.Group(), body = new THREE.Group(); g.add(body); const tag = nameTag(p.name); g.add(tag); scene.add(g);
  return { g, body, tag, tagName: p.name, look: '', model: null, held: '', hand: null, tgt: new THREE.Vector3(), yaw: 0, tyaw: 0, have: false, walk: 0 }; }
function setLook(av, lookJ) { if (av.look === lookJ) return; av.look = lookJ; let o = {}; try { o = JSON.parse(lookJ); } catch (_) {}
  if (av.model) { av.body.remove(av.model); av.model.geometry && av.model.geometry.dispose(); } const m = characterModel({ ...CHAR_DEFAULT, ...o }, 7); m.castShadow = true; m.rotation.y = Math.PI; av.body.add(m); av.model = m; }
function setHeld(av, k) { if (av.held === k) return; av.held = k; if (av.hand) { av.body.remove(av.hand); av.hand = null; } if (k === '' || k === null || k === undefined) return;
  try { const o = itemObj(k); const box = new THREE.Box3().setFromObject(o), s = box.getSize(new THREE.Vector3()), mx = Math.max(s.x, s.y, s.z) || 1; o.scale.multiplyScalar(Math.min(1, .55 / mx)); const h = new THREE.Group(); h.add(o); h.position.set(-.3, .95, -.28); h.rotation.y = Math.PI / 2; av.body.add(h); av.hand = h; } catch (_) {} }
const presMap = new Map(); // last full presence of every peer, kept until they're allowed in
function onPresence(peer, pr) { if (!pr) return; presMap.set(peer, { ...(presMap.get(peer) || {}), ...pr }); pr = presMap.get(peer); let p = N.players.get(peer);
  if (N.role === 'guest' && peer === N.hostPeer && !p) { p = { peer, name: N.hostName || 'Host', ok: true, host: true }; N.players.set(peer, p); }
  if (!p || !p.ok) return;
  if (!p.av) p.av = makeAvatar(p); const av = p.av;
  if (pr.n && pr.n !== av.tagName) { av.g.remove(av.tag); av.tag = nameTag(pr.n); av.tagName = pr.n; av.g.add(av.tag); p.name = pr.n; }
  if (pr.lk) setLook(av, pr.lk); setHeld(av, pr.h ?? '');
  if (Array.isArray(pr.p)) { av.tgt.set(pr.p[0], pr.p[1], pr.p[2]); av.tyaw = pr.p[3]; if (!av.have) { av.g.position.copy(av.tgt); av.yaw = av.tyaw; av.have = true; } }
  av.crouch = !!pr.c; av.light = !!pr.l; av.dead = !!pr.dead; av.g.visible = !pr.dead; }
function updateAvatars(dt) { for (const p of N.players.values()) { const av = p.av; if (!av || !av.have) continue; const before = av.g.position.clone();
  av.g.position.lerp(av.tgt, Math.min(1, dt * 10)); let d = av.tyaw - av.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); av.yaw += d * Math.min(1, dt * 10); av.g.rotation.y = av.yaw;
  const sp = before.distanceTo(av.g.position) / Math.max(dt, 1e-3); av.walk += dt * Math.min(sp, 6) * 2.2; av.body.position.y = sp > .3 ? Math.abs(Math.sin(av.walk)) * .05 : 0; av.body.rotation.z = sp > .3 ? Math.sin(av.walk) * .04 : 0;
  av.body.scale.y = av.crouch ? .8 : 1; } }
let lastPres = {}, lastLook = '';
function sendPresence() { if (!N.t || (N.role === 'guest' && !N.synced)) return; const k = cur()?.k;
  const pr = { n: myName(), p: [+P.pos.x.toFixed(2), +P.pos.y.toFixed(2), +P.pos.z.toFixed(2), +P.yaw.toFixed(3)], h: k ?? '', c: state.crouch ? 1 : 0, l: flash.intensity ? 1 : 0, dead: P.dead ? 1 : 0 };
  let lk = ''; try { lk = JSON.stringify(lookOf()); } catch (_) { lk = JSON.stringify(P.char || {}); } if (lk !== lastLook) { pr.lk = lk; lastLook = lk; }
  const patch = {}; for (const key in pr) if (JSON.stringify(pr[key]) !== JSON.stringify(lastPres[key])) patch[key] = pr[key]; if (!Object.keys(patch).length) return; Object.assign(lastPres, patch); N.t.presence(patch); }

// ---- world changes ----
const dirtyCells = new Set();
hooks.cell = (x, y, z) => { if (N.t && N.synced && !N.applying) dirtyCells.add(x + ',' + y + ',' + z); };
const doorSig = d => d.state + '|' + (d.locked ? 1 : 0);
const furnRec = f => [f.cond ?? 2, f.clean ? 1 : 0, f.ry, f.cells, (f === P.carry || f.netCarry) ? 1 : 0, f.tilt ? 1 : 0, f.paint ?? -1, f.locked ? 1 : 0, f.gone ? 1 : 0];
const contSig = c => JSON.stringify(c.items.map(i => [i.k, i.n]));
const wiRec = w => [w.uid, w.k, w.n, +w.x.toFixed(3), +w.y.toFixed(3), +w.z.toFixed(3), +(w.ry || 0).toFixed(3)];
const BL = { door: {}, furn: {}, cont: new Map(), wi: new Map(), loot: '', unl: '' };
const setSig = s => [...s].sort().join(',');
function baseline() { BL.door = {}; BL.furn = {}; Wd.doors.forEach(d => { BL.door[Wd.idOf(d, 'door')] = doorSig(d); }); Wd.furniture.forEach(f => { BL.furn[Wd.idOf(f, 'furn')] = JSON.stringify(furnRec(f)); }); BL.cont = new Map(); for (const [k, c] of CONT) if (k[0] !== 'z') BL.cont.set(k, contSig(c));
  BL.wi = new Map(WITEMS.map(w => [w.uid, JSON.stringify(wiRec(w))])); BL.loot = setSig(Wd.loot); BL.unl = setSig(unlocked); dirtyCells.clear(); }
function collect() { const o = { t: 'd' }; let any = false;
  if (dirtyCells.size) { const vx = []; for (const key of dirtyCells) { const [x, y, z] = key.split(',').map(Number), ci = z * W + x; vx.push(x, y, z, get(x, y, z), Wd.ovl[ci], Wd.crack[ci], Wd.dec[ci], Wd.getWear(x, y, z) ?? -1, Wd.getState(x, y, z)); } dirtyCells.clear(); o.vx = vx; any = true; }
  const dr = []; Wd.doors.forEach(d => { const i = Wd.idOf(d, 'door'), s = doorSig(d); if (s !== BL.door[i]) { BL.door[i] = s; dr.push([i, d.state, d.locked ? 1 : 0]); } }); /* by id (A4), never list position */ if (dr.length) { o.dr = dr; any = true; }
  const fu = []; Wd.furniture.forEach(f => { const i = Wd.idOf(f, 'furn'), r = furnRec(f), s = JSON.stringify(r); if (s !== BL.furn[i]) { BL.furn[i] = s; fu.push([i, ...r]); } }); if (fu.length) { o.fu = fu; any = true; }
  const ct = []; for (const [k, c] of CONT) { if (k[0] === 'z') continue; const s = contSig(c); if (s !== BL.cont.get(k)) { BL.cont.set(k, s); ct.push([k, c.items.map(i => [i.k, i.n])]); } } if (ct.length) { o.ct = ct; any = true; }
  const wa = [], seen = new Set(); for (const w of WITEMS) { seen.add(w.uid); const r = wiRec(w), s = JSON.stringify(r); if (s !== BL.wi.get(w.uid)) { BL.wi.set(w.uid, s); wa.push(r); } }
  const wr = []; for (const uid of [...BL.wi.keys()]) if (!seen.has(uid)) { BL.wi.delete(uid); wr.push(uid); } if (wa.length) { o.wa = wa; any = true; } if (wr.length) { o.wr = wr; any = true; }
  const ls = setSig(Wd.loot); if (ls !== BL.loot) { BL.loot = ls; o.lo = [...Wd.loot]; any = true; } const us = setSig(unlocked); if (us !== BL.unl) { BL.unl = us; o.un = [...unlocked]; any = true; }
  if (any) sendBig(o); }
function applyDiff(o) { N.applying = true; try {
  if (o.vx) { const v = o.vx; const cols = new Set(); for (let i = 0; i < v.length; i += 9) { const [x, y, z, id, ov, cr, dc, wr, bs] = v.slice(i, i + 9), ci = z * W + x; set(x, y, z, id); Wd.setWear(x, y, z, wr); Wd.setState(x, y, z, bs); Wd.ovl[ci] = ov; Wd.crack[ci] = cr; Wd.dec[ci] = dc; markDirty(x, z); cols.add(ci); }
    if (topCols) for (const ci of cols) { const x = ci % W, z = (ci - x) / W; topCols.set(colorAt(x, z), ci * 3); } }
  if (o.dr) for (const [i, st, lk] of o.dr) { const d = typeof i === 'string' ? Wd.findId(i) : Wd.doors[i]; if (!d) continue; d.locked = !!lk;
    if (st !== d.state) { if (st === 'gone') { doorMap.delete(dKey(d.x, d.y, d.z)); doorMap.delete(dKey(d.x, d.y + 1, d.z)); if (d.g) scene.remove(d.g); d.state = 'gone'; }
      else if ((st === 'open' || st === 'closed') && (d.state === 'open' || d.state === 'closed')) { d.state = st; d.tgt = st === 'open' ? openAng(d) : 0; }
      else { d.state = st; doorVisual(d); } }
    BL.door[i] = doorSig(d); }
  if (o.fu) for (const [i, cd, cl, ry, cells, car, tl, pt, lk, gone] of o.fu) { const f = typeof i === 'string' ? Wd.findId(i) : Wd.furniture[i]; if (!f || f === P.carry) continue;
    f.cells.forEach(([x, y, z]) => { if (furnMap.get(x + ',' + y + ',' + z) === f) furnMap.delete(x + ',' + y + ',' + z); });
    Object.assign(f, { cond: cd, clean: !!cl, ry, tilt: !!tl, paint: pt, locked: !!lk, cells }); [f.x, f.y, f.z] = centerOf(f, cells);
    if (gone) { f.gone = true; if (f.g) scene.remove(f.g); } else if (car) { f.netCarry = 1; if (f.g) scene.remove(f.g); } else { f.netCarry = 0; f.gone = false; cells.forEach(([x, y, z]) => furnMap.set(x + ',' + y + ',' + z, f)); furnVisual(f); }
    BL.furn[i] = JSON.stringify(furnRec(f)); }
  if (o.ct) { const open = openContKey(); for (const [k, items] of o.ct) { const it = items.map(([k2, n]) => ({ k: k2, n })); const c = CONT.get(k); if (c) { c.items.length = 0; c.items.push(...it); } else CONT.set(k, { items: it }); BL.cont.set(k, contSig(CONT.get(k))); if (open === k && $('lootOv').classList.contains('show')) drawLoot(); } }
  if (o.wr) for (const uid of o.wr) { const i = WITEMS.findIndex(w => w.uid === uid); if (i >= 0) { scene.remove(WITEMS[i].g); WITEMS.splice(i, 1); } BL.wi.delete(uid); }
  if (o.wa) for (const [uid, k, n, x, y, z, ry] of o.wa) { const i = WITEMS.findIndex(w => w.uid === uid); if (i >= 0) { scene.remove(WITEMS[i].g); WITEMS.splice(i, 1); } const w = addWItem(k, n, x, y, z, ry); w.uid = uid; BL.wi.set(uid, JSON.stringify(wiRec(w))); }
  if (o.lo) { for (const k of o.lo) Wd.loot.add(k); BL.loot = setSig(Wd.loot); }
  if (o.un) { for (const k of o.un) unlocked.add(k); BL.unl = setSig(unlocked); }
} finally { N.applying = false; } }


// ---- infected, animals, combat ----
const isHost = () => N.role === 'host' && !!N.t;
const guestsIn = () => isHost() && [...N.players.values()].some(p => p.ok);
// messages only the host sends to joined players
function guestFromHost(o) {
  if (o.t === 'zs') { const miss = []; const a = o.a; for (let i = 0; i < a.length; i += 8) if (!zApply(a.slice(i, i + 8))) miss.push(a[i]);
    if (miss.length && performance.now() - N.zqT > 1000) { N.zqT = performance.now(); rawSend({ t: 'zq', to: N.hostPeer, ids: miss.slice(0, 40) }); } return true; }
  if (o.t === 'zn') { if (!zombies.some(q => q.zid === o.zid)) { const z = makeZombie(o.x, o.z, o.type, { puppet: true, y: o.y, seed: o.seed, zid: o.zid, lost: o.lost, arm: o.arm, outfit: o.of }); if (o.dead) z.dead = 5; } return true; }
  if (o.t === 'zr') { zRemove(o.zid); return true; }
  if (o.t === 'as') { for (const r of o.a) aApply(r); return true; }
  if (o.t === 'av') { const a = animals[o.i]; if (a) aLook(a, o.V, o.gear, o.name); return true; }
  if (o.t === 'zk' || o.t === 'ak') { addXP(o.xp); if (o.t === 'zk') stats.kills++; hitMark(true); return true; }
  if (o.t === 'hu') { if (P.dead) return true; P.hp -= o.dmg * (1 - .05 * att('vitality')) * (1 - ARMOR()); P.hurtT = Math.max(P.hurtT, o.h || .3); P.vel.x += o.kx || 0; P.vel.z += o.kz || 0; sfx.hurt(); return true; }
  return false; }
// messages any player may send: effects, PvP hits, the kill feed
function shared(peer, o) {
  if (o.t === 'tr') { if (hooks.treeEvent) hooks.treeEvent(o); return true; } /* someone cut a tree or bucked it */
  if (o.t === 'fx') { const d = k => new THREE.Vector3(...k);
    if (o.k === 'boom') explode(d(o.c), o.r, o.dmg, peer);
    else if (o.k === 'spit') spawnSpit(d(o.o), d(o.v));
    else if (o.k === 'spores') { const c = d(o.c); spores(c, c.distanceTo(P.pos), o.r, o.dmg); }
    else if (o.k === 'scream') { const dist = Math.hypot(o.x - P.pos.x, o.z - P.pos.z); o.al ? sfx.roar(Math.max(.2, 1 - dist / 60)) : sfx.scream(Math.max(.15, 1 - dist / 60)); if (dist < 45) toast(o.al ? 'An alpha roars. The horde rallies to it' : 'A screamer shrieks. More are coming'); }
    return true; }
  if (o.t === 'pv') { if (!N.pvp || P.dead) return true; P.hp -= o.dmg * (1 - .05 * att('vitality')) * (1 - ARMOR()); P.hurtT = .35; P.vel.x += (o.d?.[0] || 0) * 3; P.vel.z += (o.d?.[1] || 0) * 3; sfx.hurt(); N.lastHit = { name: o.by || 'Someone', t: performance.now() }; return true; }
  if (o.t === 'feed') { toast(String(o.text || '').slice(0, 80)); return true; }
  return false; }
function remoteTargets() { const out = []; for (const p of N.players.values()) { const av = p.av; if (!p.ok || !av || !av.have || av.dead) continue; out.push({ p: av.tgt, peer: p.peer, crouch: av.crouch, light: av.light }); } return out; }
const _rmn = new THREE.Vector3(), _rmx = new THREE.Vector3();
function rayPlayer(o, d, maxD) { let best = null; for (const p of N.players.values()) { const av = p.av; if (!p.ok || !av || !av.have || av.dead) continue; const q = av.g.position, h = av.crouch ? 1.5 : 1.85;
  _rmn.set(q.x - .35, q.y, q.z - .35); _rmx.set(q.x + .35, q.y + h, q.z + .35); const t = rayBox(o, d, _rmn, _rmx); if (t !== null && t < maxD && (!best || t < best.t)) best = { peer: p.peer, t, head: o.y + d.y * t > q.y + h - .35 }; } return best; }
let pvpWarnT = 0;
function hitPlayer(peer, dmg, dir, head) { const p = N.players.get(peer); if (!p) return;
  if (!N.pvp) { if (performance.now() - pvpWarnT > 4000) { pvpWarnT = performance.now(); toast('PvP is off. The host can turn it on in Multiplayer'); } return; }
  rsend({ t: 'pv', to: peer, dmg, d: [dir.x, dir.z], by: myName(), head: head ? 1 : 0 }); hitMark(false); if (p.av) blood(p.av.g.position.clone().setY(p.av.g.position.y + 1.3)); sfx.hit(); }
hooks.remoteTargets = () => isHost() ? remoteTargets() : [];
hooks.hurtRemote = (peer, dmg, kx, kz, h) => { if (isHost()) rsend({ t: 'hu', to: peer, dmg, kx, kz, h }); };
hooks.zNew = z => { if (guestsIn()) rsend({ t: 'zn', ...zSpawnInfo(z) }); };
hooks.zGone = z => { if (guestsIn()) rsend({ t: 'zr', zid: z.zid }); };
hooks.zHit = (z, dmg, dir, part, sharp) => { if (N.role === 'guest' && N.synced) rsend({ t: 'zh', to: N.hostPeer, zid: z.zid, dmg, d: [dir?.x || 0, dir?.z || 0], part, sharp, burn: z.burn || 0 }); };
hooks.zKill = (by, xp) => rsend({ t: 'zk', to: by, xp });
hooks.aHit = (a, dmg, dir) => { if (N.role === 'guest' && N.synced) rsend({ t: 'ah', to: N.hostPeer, i: a.id, dmg, d: dir ? [dir.x, dir.z] : null }); };
hooks.aKill = (by, xp) => rsend({ t: 'ak', to: by, xp });
hooks.aHarv = a => { if (N.role === 'guest' && N.synced) rsend({ t: 'ahv', to: N.hostPeer, i: a.id, hv: a.hv || 0, rem: a.remainsT || 0 }); };
hooks.aVis = a => { if (guestsIn() && !a.netApplying) rsend({ t: 'av', i: a.id, V: a.V, gear: a.gear, name: a.name }); };
hooks.noise = (p, r) => { if (N.role === 'guest' && N.synced) rawSend({ t: 'nz', to: N.hostPeer, p: [p.x, p.y, p.z], r }); };
hooks.treeNet = ev => { if (N.t && (N.role === 'host' || N.synced)) rsend({ t: 'tr', ...ev }); };
hooks.fx = o => { if (N.t && (N.role === 'host' || N.synced)) rsend({ t: 'fx', ...o }); };
hooks.pvpOn = () => !!N.t && N.pvp;
hooks.lastHitBy = peer => { const p = N.players.get(peer); N.lastHit = { name: p ? p.name : 'Someone', t: performance.now() }; };
hooks.rayPlayer = (o, d, maxD) => N.t && (N.role === 'host' || N.synced) ? rayPlayer(o, d, maxD) : null;
hooks.hitPlayer = hitPlayer;
hooks.simAlways = () => !!N.t && (N.role === 'host' || N.synced);
function streams(dt) {
  if (guestsIn()) {
    if ((N.zsT += dt) > .15) { N.zsT = 0; const a = []; for (const z of zombies) a.push(...zState(z)); rawSend({ t: 'zs', a }); }
    if ((N.asT += dt) > .2) { N.asT = 0; rawSend({ t: 'as', a: animals.map((x, i) => aState(x, i)) }); } }
  if (P.dead && !N.wasDead) { N.wasDead = true; const lh = N.lastHit && performance.now() - N.lastHit.t < 8000 ? N.lastHit : null; const text = lh ? `${lh.name} killed ${myName()}` : `${myName()} died`; rsend({ t: 'feed', text }); }
  if (!P.dead) N.wasDead = false; }
// ---- per frame ----
hooks.tick = dt => { if (N.t) updateAvatars(Math.min(dt, .25)); };
// network work runs on a real-time timer, not the frame loop, so a slow or hidden page still keeps everyone in step
let lastNet = performance.now();
setInterval(() => { const now = performance.now(), dt = Math.min((now - lastNet) / 1000, 1.5); lastNet = now; try { netTick(dt); } catch (e) { console.error('net', e); } }, 50);
function netTick(dt) { if (!N.t) return;
  if (N.role === 'guest' && !N.synced) { N.joinTimer += dt; if ((N.helloT += dt) > 2 && !N.welcome) { N.helloT = 0; sayHello(); }
    if (N.joinTimer > 30 && !N.welcome && !N.hostPeer) { setJoinMsg('No answer. Check the code, and that your friend is hosting right now.'); const t = N.t; N.t = null; N.role = null; t.close(); $('wJoinGo').disabled = false; } }
  if (N.synced) { if ((N.diffT += dt) > .25) { N.diffT = 0; collect(); } if ((N.presT += dt) > .1) { N.presT = 0; sendPresence(); } }
  if (N.role === 'host' && (N.tmT += dt) > 2) { N.tmT = 0; rawSend({ t: 'tm', c: state.clock, d: state.day, r: state.rainTgt ?? 0 }); }
  if (N.role === 'guest' && N.synced && (N.meT += dt) > 15) { N.meT = 0; sendMe(); }
  if (N.role === 'host' || N.synced) streams(dt);
  checkGaps(dt); pumpOut(dt); }
hooks.netSave = () => Object.keys(N.rec).length ? N.rec : undefined;
hooks.netLoad = mp => { if (N.role !== 'guest') N.rec = mp && typeof mp === 'object' ? mp : {}; };
hooks.joinReady = () => finishJoin();

// ---- screens ----
const bell = () => {}; const sfxBell = bell;
function setStatus(t) { const el = $('mpStatus'); if (el) el.textContent = t; }
function setJoinMsg(t) { const el = $('wJoinMsg'); if (el) el.textContent = t; }
function updateBadge() { const b = $('mpBadge'); if (!b) return; const n = [...N.players.values()].filter(p => p.ok).length + 1;
  b.style.display = N.t && (N.role === 'host' || N.synced) ? '' : 'none'; b.textContent = N.role === 'host' ? `Hosting · ${N.code} · ${n} player${n > 1 ? 's' : ''}` : `In ${N.hostName}'s world · ${n} players`; }
function drawReq() { const el = $('mpReq'); if (!el) return; const p = [...N.players.values()].find(q => q.pending); if (!p || N.role !== 'host') { el.classList.remove('show'); return; }
  el.innerHTML = `<b>${esc(p.name)}</b> wants to join<div><button class="btn" id="mpReqY">Let in</button><button class="btn alt" id="mpReqN">Not now</button></div>${isTouch ? '' : '<small>Press Esc to use the mouse</small>'}`; el.classList.add('show');
  $('mpReqY').onclick = () => accept(p.peer); $('mpReqN').onclick = () => decline(p.peer); }
async function drawMp() { const el = $('mpBody'); if (!el) return; const kind = await netAvailable(); let h = '';
  if (!N.t) {
    if (!kind) h = `<p>Multiplayer doesn't work on this page. Play the copy hosted on GitHub to play with friends.</p>`;
    else h = `<p>Let up to 3 friends into <b>${esc(state.curWorld?.name || 'this world')}</b>. You get a 6-character code to send them; they open the game, press Play, and enter it under "Join a friend".</p>
      <p class="mpNote">Your world stays yours: it saves on your device, including what your friends build. Infected and animals run on your device and everyone sees the same ones, so keep the game open while friends play.</p>
      <label class="mpTog"><input type="checkbox" id="mpAuto" ${N.auto ? 'checked' : ''}> Let people in without asking me</label>
      <label class="mpTog"><input type="checkbox" id="mpPvp" ${N.pvp ? 'checked' : ''}> PvP: players can hurt each other</label>
      <button class="btn" id="mpHost">Host this world</button>`;
  } else if (N.role === 'host') {
    h = `<div class="mpCode"><span>Invite code</span><b id="mpCodeT">${esc(N.code)}</b><button class="btn alt" id="mpCopy">Copy</button></div>
      <label class="mpTog"><input type="checkbox" id="mpAuto" ${N.auto ? 'checked' : ''}> Let people in without asking me</label>
      <label class="mpTog"><input type="checkbox" id="mpPvp" ${N.pvp ? 'checked' : ''}> PvP: players can hurt each other</label>
      <div class="mpList"><div class="mpRow"><span>${esc(myName())} <i>you, host</i></span></div>${[...N.players.values()].map(p => `<div class="mpRow"><span>${esc(p.name)} <i>${p.ok ? 'playing' : 'wants to join'}</i></span>${p.ok ? `<button class="btn alt" data-kick="${esc(p.peer)}">Remove</button>` : `<button class="btn" data-acc="${esc(p.peer)}">Let in</button><button class="btn alt" data-dec="${esc(p.peer)}">Not now</button>`}</div>`).join('')}</div>
      <button class="btn alt" id="mpEnd">Stop hosting</button>`;
  } else {
    h = `<p>${N.synced ? `You're in <b>${esc(N.hostName)}</b>'s world. Your survivor and gear are kept in their save for next time. PvP is <b>${N.pvp ? 'on' : 'off'}</b>.` : 'Joining…'}</p>
      <div class="mpList"><div class="mpRow"><span>${esc(N.hostName)} <i>host</i></span></div><div class="mpRow"><span>${esc(myName())} <i>you</i></span></div>${[...N.players.values()].filter(p => p.peer !== N.hostPeer && p.ok).map(p => `<div class="mpRow"><span>${esc(p.name)}</span></div>`).join('')}</div>
      <button class="btn alt" id="mpLeave">Leave game</button>`;
  }
  el.innerHTML = h + '<p class="mpNote" id="mpStatus"></p>';
  const q = id => $(id); if (q('mpHost')) q('mpHost').onclick = () => { q('mpHost').disabled = true; startHost(); };
  if (q('mpAuto')) q('mpAuto').onchange = e => { N.auto = e.target.checked; if (N.auto) for (const p of [...N.players.values()]) if (p.pending) accept(p.peer); };
  if (q('mpPvp')) q('mpPvp').onchange = e => { N.pvp = e.target.checked; if (isHost()) { sendRoster(); toast(N.pvp ? 'PvP on' : 'PvP off'); } };
  if (q('mpCopy')) q('mpCopy').onclick = () => { navigator.clipboard?.writeText(N.code).then(() => toast('Code copied'), () => toast('Code: ' + N.code)); };
  if (q('mpEnd')) q('mpEnd').onclick = () => endSession('Stopped hosting');
  if (q('mpLeave')) q('mpLeave').onclick = () => leave();
  el.querySelectorAll('[data-kick]').forEach(b => b.onclick = () => kick(b.dataset.kick)); el.querySelectorAll('[data-acc]').forEach(b => b.onclick = () => accept(b.dataset.acc)); el.querySelectorAll('[data-dec]').forEach(b => b.onclick = () => decline(b.dataset.dec)); }
function openMp() { drawMp(); closeOv('pause', true); openOv('mpOv'); }

function netBoot() {
  $('pMp').onclick = () => openMp(); $('mpClose').onclick = () => { closeOv('mpOv'); };
  $('wJoinGo').onclick = () => joinGame($('wJoinCode').value);
  $('wJoinCode').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') joinGame($('wJoinCode').value); };
  $('wJoinCode').oninput = () => { const v = $('wJoinCode'); v.value = v.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); setJoinMsg(''); };
  netAvailable().then(k => { if (!k) { $('wJoin').style.display = 'none'; $('pMp').style.display = 'none'; } });
  let m = null; try { m = sessionStorage.getItem('df_netmsg'); sessionStorage.removeItem('df_netmsg'); } catch (_) {} if (m) setTimeout(() => toast(m), 1500);
  window.addEventListener('beforeunload', () => { if (N.role === 'host' && N.t) rawSend({ t: 'end' }); if (N.role === 'guest' && N.synced) { sendMe(); pumpOut(1); } });
  window.__net = { N, startHost, hitPlayer, rayPlayer, rsendForTest: o => rsend(o), joinGame, accept, kick, endSession, leave, collect, get code() { return N.code; } };
}

export { netBoot, startHost, joinGame, inSession };
