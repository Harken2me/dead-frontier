// Overlay open/close, pause menu.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './input.js';
import * as THREE from 'three';
import { characterModel } from '../character.js';
import { state } from '../core/state.js';
import { $, isTouch } from '../core/util.js';
import { applyQuality, canvas } from '../core/render.js';
import { checkQuest } from '../game/survival.js';
import { ensurePrev, prevModel, prevR, prevScene } from './creator.js';
import { bagOpen } from './bag.js';
import { saveGame } from '../game/save.js';

// ---------- overlays ----------
function openOv(id) { if (id === 'inv' && !bagOpen()) state.invAt = performance.now(); $(id).classList.add('show'); state.paused = true; if (document.pointerLockElement) document.exitPointerLock(); }
function closeOv(id, keep) { $(id).classList.remove('show'); if (keep || !state.playing) return; state.paused = false; if (!isTouch) { try { const r = canvas.requestPointerLock(); r && r.catch && r.catch(() => {}); } catch (_) {} } }
function setPause(p) { if (p) { $('pause').querySelector('h2').textContent = state.curWorld ? 'Paused · ' + state.curWorld.name : 'Paused'; openOv('pause'); saveGame(); } else closeOv('pause'); }
$('resume').onclick = () => setPause(false);
$('noteClose').onclick = () => { closeOv('noteOv'); checkQuest(); };
$('readClose').onclick = () => closeOv('readOv');
$('actClose').onclick = () => { closeOv('actOv'); state.actF = null; };
$('night').onclick = () => { state.clock = 21 * 60; setPause(false); };
$('qual').onclick = () => { state.quality = 1 - state.quality; applyQuality(); };
function bodyShot(c, w, h) { try { ensurePrev(); const cv = $('cprev'), pr = prevR.getPixelRatio(), w0 = cv.width, h0 = cv.height; prevR.setPixelRatio(1); prevR.setSize(w, h, false);
  const m = characterModel(c, 7); m.rotation.y = .4; const vis = prevModel ? prevModel.visible : false; if (prevModel) prevModel.visible = false; prevScene.add(m); const cam = new THREE.PerspectiveCamera(24, w / h, .1, 20); cam.position.set(0, 1.05, 4.6); cam.lookAt(0, .96, 0);
  prevScene.background = new THREE.Color(0x2a2018); prevR.render(prevScene, cam); prevScene.background = null; const out = document.createElement('canvas'); out.width = w; out.height = h; out.getContext('2d').drawImage(cv, 0, 0, w, h, 0, 0, w, h);
  prevScene.remove(m); m.geometry.dispose(); if (prevModel) prevModel.visible = vis; prevR.setPixelRatio(pr); prevR.setSize(w0 / pr, h0 / pr, false); return out; } catch (e) { console.warn(e); return document.createElement('canvas'); } }
state.wearShotKey = ''; state.wearShot = null;

export { openOv, closeOv, setPause, bodyShot };
