// Settings page and HUD layout editor.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './craft.js';
import * as Wd from '../world.js';
import { state, hooks } from '../core/state.js';
import { $, isTouch } from '../core/util.js';
import { applyQuality, canvas, setViewDist } from '../core/render.js';
import { drawHotbar } from './icons.js';
import { P } from '../game/player.js';
import { toast } from './hud.js';
import { master } from '../core/audio.js';
import { closeOv, openOv } from './overlays.js';
import { saveGame } from '../game/save.js';
import { applyGore } from '../world/decor.js';

// ---------- settings (saved on this device) ----------
const SET_DEF = { look: 1, aimLook: .6, invertY: false, btnScale: 1, btnAlpha: 1, fov: 72, vol: .55, sfxOn: true, quest: true, minimap: true, shake: true, autoAimOff: true, gore: 3, bob: true, vignette: true, lensDirt: true, darkInside: true, view: 0, far: 0, layout: {} }; // view 0 = by device (6 chunks on touch, 8 on desktop)
const SET = (() => { try { return { ...SET_DEF, ...JSON.parse(localStorage.getItem('df_settings') || '{}') }; } catch (_) { return { ...SET_DEF }; } })();
hooks.SET = SET;
const saveSet = () => { try { localStorage.setItem('df_settings', JSON.stringify(SET)); } catch (_) {} };
const lookMul = () => SET.look * (state.aiming ? SET.aimLook : 1);
const TOUCH_IDS = [['stick', 'Joystick'], ['tRun', 'Sprint'], ['tCrouch', 'Crouch'], ['tLight', 'Flashlight'], ['tBag', 'Backpack'], ['tCraft', 'Crafting'], ['tAim', 'Aim'], ['tJump', 'Jump'], ['tAtk', 'Attack / use'], ['tRel', 'Reload'], ['tPlace', 'Place block'], ['tMelee', 'Quick melee'], ['tSwap', 'Switch weapon']];
function applySettings() { for (const [id] of TOUCH_IDS) { const el = $(id), L = SET.layout[id] || [0, 0, 1]; el.style.translate = `calc(${L[0]}px * var(--k)) calc(${L[1]}px * var(--k))`; el.style.scale = (L[2] * SET.btnScale).toFixed(3); }
  $('touch').style.opacity = SET.btnAlpha; $('quest').style.display = SET.quest && (Wd.spawns.note || state.studio) ? '' : 'none'; $('mapw').style.display = SET.minimap ? '' : 'none'; if (master) master.gain.value = SET.sfxOn ? SET.vol : 0; if (state.gore !== SET.gore) { state.gore = SET.gore; applyGore(); } }
let setTab = 'controls';
function openSettings(tab) { if (tab) setTab = tab; drawSettings(); openOv('setOv'); }
function drawSettings() { document.querySelectorAll('#setTabs button').forEach(b => b.classList.toggle('on', b.dataset.s === setTab)); const L = $('setL'); L.innerHTML = '';
  const sec = t => { const d = document.createElement('div'); d.className = 'sSec'; d.textContent = t; L.appendChild(d); };
  const row = (name, hint) => { const r = document.createElement('div'); r.className = 'srow'; r.innerHTML = `<div><b>${name}</b>${hint ? `<small>${hint}</small>` : ''}</div>`; L.appendChild(r); return r; };
  const slider = (key, name, hint, min, max, step, fmt) => { const r = row(name, hint), i = document.createElement('input'), o = document.createElement('output'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = SET[key]; o.textContent = fmt(SET[key]);
    i.oninput = () => { SET[key] = +i.value; o.textContent = fmt(SET[key]); applySettings(); saveSet(); }; r.append(i, o); };
  const toggle = (key, name, hint, fn) => { const r = row(name, hint), b = document.createElement('button'); b.className = 'tog' + (SET[key] ? ' on' : ''); b.setAttribute('aria-label', name); b.onclick = () => { SET[key] = !SET[key]; b.classList.toggle('on', SET[key]); applySettings(); saveSet(); fn && fn(); }; r.appendChild(b); };
  const buttons = (name, hint, list) => { const r = row(name, hint), d = document.createElement('div'); d.className = 'sbtn'; for (const [t, fn, c] of list) { const b = document.createElement('button'); b.textContent = t; if (c) b.className = c; b.onclick = fn; d.appendChild(b); } r.appendChild(d); };
  const pct = v => Math.round(v * 100) + '%', x = v => v.toFixed(2) + '×';
  if (setTab === 'controls') { sec('Looking around'); slider('look', 'Look sensitivity', isTouch ? 'How far the view turns when you drag' : 'Mouse speed', .2, 3, .05, x); slider('aimLook', 'Aiming sensitivity', 'Look speed while aiming down sights', .2, 1.5, .05, x); toggle('invertY', 'Invert look up/down');
    sec('Touch buttons'); slider('btnScale', 'Button size', 'Scales every on-screen button', .7, 1.4, .05, pct); slider('btnAlpha', 'Button opacity', '', .3, 1, .05, pct);
    buttons('Button layout', 'Drag any button to where your thumbs want it, and resize each one', [['Edit layout', () => startHudEdit(), 'p'], ['Reset', () => { SET.layout = {}; applySettings(); saveSet(); toast('Button layout reset'); }]]);
    toggle('autoAimOff', 'Stop aiming when switching', 'The aim toggle turns off when you change to something that is not a gun'); }
  if (setTab === 'graphics') { sec('Display'); slider('fov', 'Field of view', 'How wide you see', 60, 95, 1, v => Math.round(v) + '°'); buttons('Quality', 'Phone runs faster on weaker devices', [['High', () => { if (!state.quality) { state.quality = 1; applyQuality(); } drawSettings(); }, state.quality ? 'on' : ''], ['Phone', () => { if (state.quality) { state.quality = 0; applyQuality(); } drawSettings(); }, state.quality ? '' : 'on']]); toggle('shake', 'Camera shake', 'When you get hit or fire big guns'); buttons('View distance', 'How far the world is drawn. Shorter runs faster; fog hides the edge', [[4, 'Short'], [6, 'Medium'], [8, 'Far'], [12, 'Very far']].map(([n, l]) => [l, () => { SET.view = n; saveSet(); setViewDist(n); drawSettings(); }, (SET.view || (isTouch ? 6 : 8)) === n ? 'on' : ''])); buttons('Far terrain', 'Large maps: hills and forest drawn past the blocks, in coarser rings further out. Shorter runs faster', [[-1, 'Off'], [256, '256 m'], [512, '512 m'], [1024, '1 km']].map(([n, l]) => [l, () => { SET.far = n; saveSet(); if (hooks.setFar) hooks.setFar(n); drawSettings(); }, (SET.far || (isTouch ? 512 : 1024)) === n ? 'on' : ''])); 
    sec('Camera'); toggle('bob', 'Head bob', 'The view rises and falls as you walk'); toggle('vignette', 'Vignette', 'Darker screen edges, like a real lens'); toggle('lensDirt', 'Lens smudges', 'Faint smudges that light up when you look at something bright');
    sec('Lighting'); toggle('darkInside', 'Dark interiors', 'Deep inside buildings it gets truly dark; bring a light');
    sec('Blood & Gore'); const GL = ['Off', 'Low', 'Medium', 'Full'], GH = ['No blood, no severed limbs. Skeletons and story evidence still show.', 'A little blood, limbs drop out of sight', 'Blood and severed limbs, cleaned up sooner', 'Everything'];
    buttons('Intensity', GH[SET.gore], GL.map((t, i) => [t, () => { SET.gore = i; applySettings(); saveSet(); drawSettings(); }, SET.gore === i ? 'on' : ''])); }
  if (setTab === 'sound') { sec('Audio'); toggle('sfxOn', 'Sound', ''); slider('vol', 'Volume', '', 0, 1, .05, pct); }
  if (setTab === 'game') { sec('Screen'); toggle('quest', 'Quest tracker', 'The quest panel in the top left'); toggle('minimap', 'Minimap', ''); sec('Save'); buttons('Your game', 'It also saves by itself every 45 seconds', [['Save now', () => saveGame(true)]]); } }
document.querySelectorAll('#setTabs button').forEach(b => b.onclick = () => { setTab = b.dataset.s; drawSettings(); });
$('setOvClose').onclick = () => closeOv('setOv');
$('pQuit').onclick = async () => { $('pQuit').disabled = true; $('pQuit').textContent = 'Saving…'; await saveGame(); location.reload(); };
$('pSet').onclick = () => { $('pause').classList.remove('show'); openSettings(); };
// on-screen button layout editor: drag to move, - / + to resize
let hudEdit = false, edSel = null, edDrag = null;
function startHudEdit() { closeOv('setOv', true); hudEdit = true; state.paused = true; document.body.classList.add('editHUD'); edPick(null); }
function endHudEdit() { hudEdit = false; document.body.classList.remove('editHUD'); edPick(null); saveSet(); drawHotbar(); openSettings('controls'); }
function edPick(id) { document.querySelectorAll('.edSel').forEach(e => e.classList.remove('edSel')); edSel = id; if (id) $(id).classList.add('edSel'); $('edName').textContent = id ? TOUCH_IDS.find(t => t[0] === id)[1] : 'Tap a button'; }
const edL = id => SET.layout[id] || (SET.layout[id] = [0, 0, 1]);
$('touch').addEventListener('pointerdown', e => { if (!hudEdit) return; const el = e.target.closest('.tb,#stick'); e.stopPropagation(); e.preventDefault(); if (!el || !TOUCH_IDS.some(t => t[0] === el.id)) return; edPick(el.id); const L = edL(el.id); edDrag = { id: el.id, x: e.clientX, y: e.clientY, l0: L[0], l1: L[1], k: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--k')) || 1 }; }, true);
addEventListener('pointermove', e => { if (!hudEdit || !edDrag) return; const L = edL(edDrag.id); L[0] = Math.round(edDrag.l0 + (e.clientX - edDrag.x) / edDrag.k); L[1] = Math.round(edDrag.l1 + (e.clientY - edDrag.y) / edDrag.k); applySettings(); });
addEventListener('pointerup', () => { edDrag = null; });
$('edMinus').onclick = () => { if (!edSel) return; const L = edL(edSel); L[2] = Math.max(.6, +(L[2] - .1).toFixed(2)); applySettings(); };
$('edPlus').onclick = () => { if (!edSel) return; const L = edL(edSel); L[2] = Math.min(1.8, +(L[2] + .1).toFixed(2)); applySettings(); };
$('edResetOne').onclick = () => { if (!edSel) return; delete SET.layout[edSel]; applySettings(); };
$('edReset').onclick = () => { SET.layout = {}; applySettings(); };
$('edDone').onclick = () => endHudEdit();
applySettings();
$('respawn').onclick = () => { $('dead').classList.remove('show'); spawnPlayer(); state.paused = false; P.dead = false; if (!isTouch) { try { canvas.requestPointerLock(); } catch (_) {} } };
function spawnPlayer() { const [x, y, z, yaw] = Wd.spawns.player; P.pos.set(x, y, z); P.vel.set(0, 0, 0); P.yaw = yaw; P.pitch = -.05; P.hp = 100; P.food = Math.max(P.food, 60); P.water = Math.max(P.water, 55); }
function die() { P.dead = true; state.paused = true; if (document.pointerLockElement) document.exitPointerLock(); $('deadt').textContent = `You lasted until ${$('time').textContent} on day ${state.day}. Riverside keeps everything you built.`; $('dead').classList.add('show'); }

export { SET, lookMul, openSettings, hudEdit, startHudEdit, endHudEdit, spawnPlayer, die };
