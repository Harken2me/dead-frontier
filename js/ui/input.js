// Keyboard, mouse and touch controls.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import '../game/combat.js';
import { state, hooks } from '../core/state.js';
import { $, clamp, isTouch } from '../core/util.js';
import { canvas, flash } from '../core/render.js';
import { task } from '../game/tasks.js';
import { rotateCarry } from '../world/furniture.js';
import { AMMO, GUNS, ITEMS, MELEE, RECIPES, isGun } from '../data/items.js';
import { countOf, cur, equip, slots } from '../game/inventory.js';
import { drawHotbar } from './icons.js';
import { P, keys, stick } from '../game/player.js';
import { hurtZombie, rayZombie } from '../game/zombies.js';
import { openQuests } from '../game/survival.js';
import { STR, drawBars, magOf, toast } from './hud.js';
import { initAudio, sfx } from '../core/audio.js';
import { aim, dirV, eyeV, interact, placeBlock } from '../game/interact.js';
import { useItem } from '../game/containers.js';
import { dropItem } from '../game/worlditems.js';
import { hurtAnimal, rayAnimal } from '../game/creatures.js';
import { attack, setAimLock } from '../game/combat.js';
import { closeOv, setPause } from './overlays.js';
import { bagOpen, closeInv, drawBag, dropAt, moveSlot, openInv } from './bag.js';
import { crSel, craftNow, openCraft } from './craft.js';
import { SET, endHudEdit, hudEdit, lookMul, openSettings } from './settings.js';
import { saveGame } from '../game/save.js';

// ---------- input ----------
addEventListener('keydown', e => { if (e.target && e.target.tagName === 'INPUT') { if (e.code === 'Enter') $('actL').querySelector('[data-first]')?.click(); return; } keys[e.code] = true; if (!state.playing) return;
  if ($('actOv').classList.contains('show')) { if (e.code === 'KeyE' || e.code === 'Enter') $('actL').querySelector('[data-first]')?.click(); if (e.code === 'Escape' || e.code === 'KeyQ') { closeOv('actOv'); state.actF = null; } const n = /^Digit([1-9])$/.exec(e.code); if (n) $('actL').children[+n[1] - 1]?.click(); return; }
  if ($('setOv').classList.contains('show')) { if (e.code === 'Escape') closeOv('setOv'); return; } if (hudEdit) { if (e.code === 'Escape' || e.code === 'Enter') endHudEdit(); return; }
  if ($('questOv').classList.contains('show')) { if (e.code === 'Escape' || e.code === 'KeyJ') closeOv('questOv'); else if (e.code === 'Tab') { e.preventDefault(); openInv('bag'); } else if (e.code === 'KeyK') openCraft(); return; }
  if (bagOpen() || $('craftOv').classList.contains('show')) { const n = /^Digit([1-9])$/.exec(e.code); if (n && bagOpen() && state.invSel >= 0) { moveSlot(state.invSel, +n[1] - 1); return; }
    if (e.code === 'Escape' || e.code === 'Tab' && bagOpen() || e.code === 'KeyK' && !bagOpen()) { e.preventDefault(); closeInv(); closeOv('craftOv'); return; } if (e.code === 'Tab') { e.preventDefault(); state.invTab = 'bag'; openInv(); return; } if (e.code === 'KeyK') { openCraft(); return; }
    if (bagOpen() && state.invSel >= 0 && e.code === 'KeyQ') { dropAt(state.invSel, e.shiftKey); return; } if (bagOpen() && state.invSel >= 0 && e.code === 'KeyE') { const it = ITEMS[slots[state.invSel].k]; if (it?.wear) { equip(state.invSel); state.invSel = -1; drawBag(); } else if (it && (it.food || it.water || it.heal)) { const i = state.invSel; closeInv(); useItem(i); } return; }
    if (e.code === 'Enter' && !bagOpen()) { const r = RECIPES[crSel]; if (r) craftNow(r); } return; }
  if (e.code === 'Escape') return; if (/^Digit[1-9]$/.test(e.code)) { state.sel = +e.code.slice(5) - 1; drawHotbar(); }
  if (e.code === 'KeyC' && !state.fly) setCrouch(!state.crouch); if (e.code === 'KeyV') quickMelee(); if (e.code === 'KeyX') swapWeapon(); if (e.code === 'KeyJ') openJournal(); if (e.code === 'KeyE') interact(); if (e.code === 'KeyR') reload(); if (e.code === 'KeyF') toggleLight(); if (e.code === 'Tab') { e.preventDefault(); openInv(state.invTab === 'craft' ? 'bag' : state.invTab); } if (e.code === 'KeyK') openCraft();
  if (e.code === 'KeyQ') dropItem(e.shiftKey); });
addEventListener('keyup', e => { keys[e.code] = false; });
// Developer Studio: two quick jumps turn flying on or off (keyboard Space or the touch jump button)
let lastJump = 0;
function jumpTap() { if (!state.studio || state.playtest || !state.playing) return; const t = performance.now(); if (t - lastJump < 350) { lastJump = 0; state.onDoubleJump?.(); } else lastJump = t; }
addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat) jumpTap(); });
addEventListener('wheel', e => { if (!state.playing || state.paused) return; state.sel = (state.sel + (e.deltaY > 0 ? 1 : 8)) % 9; drawHotbar(); });
canvas.addEventListener('mousedown', e => { if (isTouch || !state.playing) return; if (!document.pointerLockElement) { try { const r = canvas.requestPointerLock(); r && r.catch && r.catch(() => {}); } catch (_) {} return; }
  if (e.button === 0) { state.mouseL = true; attack(0, true); } if (e.button === 2) { if (isGun(cur()?.k)) state.aiming = true; else if (!useItem()) placeBlock(); } });
addEventListener('mouseup', e => { if (e.button === 0) state.mouseL = false; if (e.button === 2) state.aiming = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (document.pointerLockElement === canvas && !state.paused) { const m = .0023 * lookMul(); P.yaw -= e.movementX * m; P.pitch = clamp(P.pitch - e.movementY * m * (SET.invertY ? -1 : 1), -1.55, 1.55); } });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state.playing && !state.paused && !isTouch && !document.querySelector('.ov.show')) setPause(true); });
function reload() { if (P.carry) { rotateCarry(); return; } if (hooks.toolRotate && hooks.toolRotate()) return; const k = cur()?.k, G = GUNS[k]; if (!G) return; const need = G.mag - magOf(k), have = P.am[G.am] || 0; if (!need || !have) { if (!have) toast('No ' + AMMO[G.am].toLowerCase()); return; } const n = Math.min(need, have); P.am[G.am] -= n; P.mags[k] += n; state.recoil = -1; state.atkCD = Math.max(state.atkCD, G.rl); sfx.reload(); drawBars(); }
function setCrouch(v) { state.crouch = v; $('tCrouch').classList.toggle('lit', v); if (v) state.sprintT = false; }
function swapWeapon() { const k = cur()?.k, gun = isGun(k); let i = slots.findIndex((s, j) => j < 9 && j !== state.sel && s && ITEMS[s.k]?.tool && isGun(s.k) !== gun);
  if (i < 0) i = slots.findIndex((s, j) => j < 9 && ITEMS[s?.k]?.tool && j !== state.sel); if (i < 0) { toast('No other weapon on the hotbar'); return; } state.sel = i; drawHotbar(); sfx.click(); }
function quickMelee() { if (state.atkCD > 0 || task) return; aim(); const hz = rayZombie(eyeV, dirV, 2.4); state.swing = 1; state.atkCD = .5; sfx.chop();
  const M = MELEE[cur()?.k] || { dmg: 14, sh: .5 }; const ha = rayAnimal(eyeV, dirV, 2.4), hpl = hooks.rayPlayer ? hooks.rayPlayer(eyeV, dirV, 2.4) : null; if (hpl && (!hz || hpl.t < hz.t) && (!ha || hpl.t < ha.t)) hooks.hitPlayer(hpl.peer, Math.round(STR() * M.dmg * .6), dirV, false); else if (ha && (!hz || ha.t < hz.t)) hurtAnimal(ha.a, Math.round(STR() * M.dmg), dirV); else if (hz) hurtZombie(hz.z, Math.round(STR() * M.dmg), dirV, hz.part, M.sh); }
function openJournal() { openQuests(); }
function toggleLight() { if (!flash.intensity && !countOf('flashlight')) { toast('You need a flashlight'); sfx.click(); return; } flash.intensity = flash.intensity ? 0 : 38; $('tLight').classList.toggle('lit', !!flash.intensity); sfx.click(); }
// touch: joystick, look-drag, buttons
const lookTouch = { id: null, x: 0, y: 0 };
const stickEl = $('stick'), knob = $('knob');
let stickId = null;
stickEl.addEventListener('pointerdown', e => { stickId = e.pointerId; stickEl.setPointerCapture(e.pointerId); moveStick(e); });
stickEl.addEventListener('pointermove', e => { if (e.pointerId === stickId) moveStick(e); });
const endStick = e => { if (e.pointerId !== stickId) return; stickId = null; stick.x = stick.y = 0; knob.style.transform = ''; };
stickEl.addEventListener('pointerup', endStick);
stickEl.addEventListener('pointercancel', endStick);
function moveStick(e) { const r = stickEl.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  stick.x = x; stick.y = y; knob.style.transform = `translate(${x * 44}px,${y * 44}px)`; state.sprintT = state.sprintT && l > .6; }
canvas.addEventListener('pointerdown', e => { if (!isTouch || e.pointerType === 'mouse') return; if (lookTouch.id === null) { lookTouch.id = e.pointerId; lookTouch.x = e.clientX; lookTouch.y = e.clientY; lookTouch.sx = e.clientX; lookTouch.sy = e.clientY; lookTouch.t = performance.now(); } });
canvas.addEventListener('pointermove', e => { if (e.pointerId !== lookTouch.id || state.paused) return; const m = .0058 * lookMul(); P.yaw -= (e.clientX - lookTouch.x) * m; P.pitch = clamp(P.pitch - (e.clientY - lookTouch.y) * m * (SET.invertY ? -1 : 1), -1.55, 1.55); lookTouch.x = e.clientX; lookTouch.y = e.clientY; });
const endLook = e => { if (e.pointerId !== lookTouch.id) return; lookTouch.id = null; };
canvas.addEventListener('pointerup', endLook);
canvas.addEventListener('pointercancel', endLook);
const tbtn = (id, down, up) => { const el = $(id); el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); initAudio(); down(); el.classList.add('on'); });
  const u = e => { el.classList.remove('on'); up && up(); }; el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u); el.addEventListener('pointerleave', u); };
tbtn('tAtk', () => { if (state.useHere) { state.holdAtk = false; interact(); return; } state.holdAtk = true; attack(0, true); }, () => { state.holdAtk = false; });
tbtn('tPlace', () => { aim(); if (!useItem()) placeBlock(); });
tbtn('tJump', () => { keys.Space = true; jumpTap(); }, () => { keys.Space = false; });
tbtn('tAim', () => { setAimLock(!state.aimLock); });
tbtn('tMelee', () => quickMelee());
tbtn('tSwap', () => swapWeapon());
tbtn('tCrouch', () => { if (state.fly) keys.KeyC = true; else if (state.swimming) state.diveHold = true; /* in deep water: hold to dive, let go to float back up */ else setCrouch(!state.crouch); }, () => { keys.KeyC = false; state.diveHold = false; });
tbtn('tNote', () => openJournal());
tbtn('hPrev', () => { state.sel = (state.sel + 8) % 9; drawHotbar(); });
tbtn('hNext', () => { state.sel = (state.sel + 1) % 9; drawHotbar(); });
tbtn('zin', () => { state.mapS = Math.max(.35, state.mapS / 1.5); });
tbtn('zout', () => { state.mapS = Math.min(2.5, state.mapS * 1.5); });
tbtn('tRel', () => reload());
tbtn('tRun', () => { state.sprintT = !state.sprintT; });
tbtn('tBag', () => openInv());
tbtn('tCraft', () => openCraft());
$('setB2').onclick = () => openSettings();
$('mapw').addEventListener('pointerdown', e => { e.stopPropagation(); state.mapS = state.mapS > 1.2 ? .45 : state.mapS < .6 ? .75 : 1.6; sfx.click(); });
tbtn('tLight', () => toggleLight());
$('pauseB').onclick = () => setPause(true);
$('saveB').onclick = () => saveGame(true);

export { reload, toggleLight };
