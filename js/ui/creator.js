// Character creator.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './hud.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { characterModel, CHAR, CHAR_DEFAULT, PRESETS } from '../character.js';
import { state } from '../core/state.js';
import { $ } from '../core/util.js';
import { isAmmo } from '../data/items.js';
import { give } from '../game/inventory.js';
import { P } from '../game/player.js';
import { ATTRS, BGS, KIT, drawBars, newChar, rgb } from './hud.js';
import { closeOv, openOv } from './overlays.js';
const { B } = Wd;

// ---- character creator (after New Game) ----
let cc = null, ccTab = 'presets', thumbs = null, prevR = null, prevScene, prevCam, prevModel = null, prevYaw = .5, prevRaf = 0, prevDrag = null;
const PTS = () => 6 + (cc.bg === 'drifter' ? 2 : 0), spent = () => Object.values(cc.attr).reduce((a, b) => a + b, 0) - 24;
function giveKit() { (KIT[cc.bg] || []).forEach(([k, n]) => { if (isAmmo(k)) P.am[k] = (P.am[k] || 0) + n; else give(k === null ? B.planks : k, n, true); }); drawBars(); }
function buildPreview() { if (prevModel) { prevScene.remove(prevModel); prevModel.geometry.dispose(); } prevModel = characterModel(cc, 7); prevModel.castShadow = true; prevScene.add(prevModel); }
function ensurePrev() {
  if (!prevR) { const cv = $('cprev'); prevR = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); prevR.setPixelRatio(Math.min(devicePixelRatio, 2)); prevR.outputColorSpace = THREE.SRGBColorSpace; prevR.toneMapping = THREE.ACESFilmicToneMapping; prevR.shadowMap.enabled = true;
    prevScene = new THREE.Scene(); prevCam = new THREE.PerspectiveCamera(30, 1, .1, 50); prevScene.add(new THREE.HemisphereLight(0xffe2c0, 0x3a2a1e, 1.75)); const dl = new THREE.DirectionalLight(0xffc890, 2.4); dl.position.set(2, 4, 3); dl.castShadow = true; prevScene.add(dl);
    const rim = new THREE.DirectionalLight(0x88a0ff, 1.1); rim.position.set(-3, 2, -3); prevScene.add(rim); const gnd = new THREE.Mesh(new THREE.CircleGeometry(.8, 32), new THREE.MeshStandardMaterial({ color: 0x3a2e24, roughness: 1 })); gnd.rotation.x = -Math.PI / 2; gnd.receiveShadow = true; prevScene.add(gnd);
    cv.addEventListener('pointerdown', e => { prevDrag = e.clientX; cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', e => { if (prevDrag === null) return; prevYaw += (e.clientX - prevDrag) * .012; prevDrag = e.clientX; }); cv.addEventListener('pointerup', () => { prevDrag = null; }); }
}
function openCreator() { cc = newChar(); ccTab = 'presets'; $('cname').value = cc.name; openOv('charOv'); $('charOv').style.zIndex = 9; ensurePrev();
  buildPreview(); drawCC(); const loop = () => { if (!$('charOv').classList.contains('show')) return; const cv = $('cprev'), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * prevR.getPixelRatio())) prevR.setSize(w, h, false);
    prevCam.aspect = w / h; const close = ccTab === 'look'; const dist = (close ? 2.6 : 4.7) / Math.min(1, prevCam.aspect * 1.4); prevCam.position.set(0, close ? 1.66 : 1.12, dist); prevCam.lookAt(0, close ? 1.55 : 1.0, 0); prevCam.updateProjectionMatrix(); if (prevDrag === null) prevYaw += .004; prevModel.rotation.y = prevYaw; prevR.render(prevScene, prevCam); prevRaf = requestAnimationFrame(loop); }; loop(); }
function closeCreator() { closeOv('charOv'); cancelAnimationFrame(prevRaf); }
function drawCC() { const b = $('ccBody'); b.innerHTML = ''; document.querySelectorAll('.ccTabs button').forEach(t => t.classList.toggle('on', t.dataset.t === ccTab));
  const row = (label, el) => { const r = document.createElement('div'); r.className = 'crow'; r.innerHTML = `<b>${label}</b>`; r.appendChild(el); b.appendChild(r); };
  const picker = (key, list) => { const d = document.createElement('div'); d.className = 'pick'; const L = document.createElement('button'), R = document.createElement('button'), sp = document.createElement('span'); L.textContent = '‹'; R.textContent = '›'; sp.textContent = list[cc[key]];
    L.onclick = () => { cc[key] = (cc[key] + list.length - 1) % list.length; buildPreview(); drawCC(); }; R.onclick = () => { cc[key] = (cc[key] + 1) % list.length; buildPreview(); drawCC(); }; d.append(L, sp, R); return d; };
  const swatch = (key, cols) => { const d = document.createElement('div'); d.className = 'sw'; cols.forEach((c, i) => { const e = document.createElement('i'); e.style.background = rgb(c); if (cc[key] === i) e.className = 'on'; e.onclick = () => { cc[key] = i; buildPreview(); drawCC(); }; d.appendChild(e); }); return d; };
  const chips = (list) => { const d = document.createElement('div'); d.className = 'chips'; for (const [k, nm] of list) { const e = document.createElement('button'); e.textContent = nm; const on = cc.extras.includes(k); if (on) e.className = 'on'; e.onclick = () => { cc.extras = on ? cc.extras.filter(x => x !== k) : [...cc.extras, k]; buildPreview(); drawCC(); }; d.appendChild(e); } return d; };
  if (ccTab === 'presets') { const g = document.createElement('div'); g.className = 'prs'; const th = presetThumbs(); PRESETS.forEach(([nm, tag, opts], i) => { const e = document.createElement('button'); e.className = 'prc' + (cc.preset === i ? ' on' : ''); e.innerHTML = `<img src="${th[i]}" alt=""><b>${nm}</b><span>${tag}</span>`;
      e.onclick = () => { const keep = { name: cc.name, attr: cc.attr }; Object.assign(cc, structuredClone(CHAR_DEFAULT), structuredClone(opts), keep, { preset: i }); if (cc.name === 'Survivor' || PRESETS.some(p => p[0] === cc.name)) { cc.name = nm; $('cname').value = nm; } while (spent() > PTS()) { const t = Object.keys(cc.attr).sort((a, c) => cc.attr[c] - cc.attr[a])[0]; cc.attr[t]--; } buildPreview(); drawCC(); }; g.appendChild(e); });
    b.appendChild(g); const n = document.createElement('p'); n.className = 'ccNote'; n.textContent = 'Pick a survivor to start from, then change anything in the other tabs.'; b.appendChild(n); }
  if (ccTab === 'look') { row('Body', picker('body', CHAR.body)); row('Skin', swatch('skin', CHAR.skin)); row('Face', picker('face', CHAR.face)); row('Eyes', swatch('eyes', CHAR.eyes)); row('Hair', picker('hair', CHAR.hair)); row('Hair colour', swatch('hairCol', CHAR.hairCol)); row('Beard', picker('beard', CHAR.beard)); row('Hat', picker('hat', CHAR.hat)); if ([1, 2, 3, 5, 6, 9].includes(cc.hat)) row('Hat colour', swatch('hatCol', CHAR.cloth)); row('Face gear', picker('mask', CHAR.mask)); }
  if (ccTab === 'clothes') { row('Top', picker('top', CHAR.top)); row('Top colour', swatch('topCol', CHAR.cloth)); row('Pattern', picker('topPat', CHAR.topPat)); if (cc.top === 2 || cc.top === 4) row('Shirt under', swatch('under', CHAR.cloth)); row('Trousers', picker('pants', CHAR.pants)); row('Trouser colour', swatch('pantsCol', CHAR.cloth)); row('Neck', picker('neck', CHAR.neck)); if (cc.neck) row('Neck colour', swatch('neckCol', CHAR.neckCol)); row('Gloves', picker('gloves', CHAR.gloves)); }
  if (ccTab === 'gear') { row('On the back', picker('back', CHAR.back)); row('Long gun', picker('weapon', CHAR.weapon)); row('At the side', picker('side', CHAR.side)); row('Belt', picker('belt', CHAR.belt)); row('Extras', chips(CHAR.extras)); row('Wear', picker('wear', CHAR.wear)); row('Pose', picker('pose', CHAR.pose));
    const n = document.createElement('p'); n.className = 'ccNote'; n.textContent = 'Gear here is just how you look. Your real starting items come from your background.'; b.appendChild(n); }
  if (ccTab === 'attr') { const left = PTS() - spent(); const h = document.createElement('div'); h.className = 'pts'; h.innerHTML = `Points left <b>${left}</b> · each starts at 3, from 1 to 8`; b.appendChild(h);
    for (const [k, L, nm, ds] of ATTRS) { const r = document.createElement('div'); r.className = 'att'; r.innerHTML = `<div class="L">${L}</div><div class="d"><b>${nm}</b><span>${ds}</span></div>`; const pk = document.createElement('div'); pk.className = 'pick';
      const m = document.createElement('button'), p2 = document.createElement('button'), v = document.createElement('span'); m.textContent = '−'; p2.textContent = '+'; v.textContent = cc.attr[k];
      m.onclick = () => { if (cc.attr[k] > 1) { cc.attr[k]--; drawCC(); } }; p2.onclick = () => { if (cc.attr[k] < 8 && PTS() - spent() > 0) { cc.attr[k]++; drawCC(); } }; pk.append(m, v, p2); r.appendChild(pk); b.appendChild(r); } }
  if (ccTab === 'bg') { const g = document.createElement('div'); g.className = 'bgs'; for (const [k, nm, ds, kit] of BGS) { const e = document.createElement('button'); e.className = 'bgc' + (cc.bg === k ? ' on' : ''); e.innerHTML = `<b>${nm}</b><span>${ds}</span><em>${kit}</em>`;
      e.onclick = () => { cc.bg = k; while (spent() > PTS()) { const top = Object.keys(cc.attr).sort((a, c) => cc.attr[c] - cc.attr[a])[0]; cc.attr[top]--; } drawCC(); }; g.appendChild(e); } b.appendChild(g); }
  $('ccGo').textContent = ccTab === 'attr' && PTS() - spent() > 0 ? `Begin (${PTS() - spent()} pts unspent)` : 'Begin'; }
function randomChar() { const R = n => Math.floor(Math.random() * n), L = k => R(CHAR[k].length); Object.assign(cc, { body: R(2), skin: L('skin'), face: L('face'), eyes: L('eyes'), hair: L('hair'), hairCol: L('hairCol'), beard: L('beard'), hat: Math.random() < .5 ? 0 : L('hat'), mask: Math.random() < .85 ? 0 : L('mask'), topPat: Math.random() < .6 ? 0 : L('topPat'), hatCol: L('cloth'), neck: L('neck'), neckCol: L('neckCol'), top: L('top'), topCol: L('cloth'), under: L('cloth'), pants: L('pants'), pantsCol: L('cloth'), gloves: L('gloves'), back: L('back'), weapon: Math.random() < .6 ? 0 : L('weapon'), side: L('side'), belt: L('belt'), extras: CHAR.extras.filter(() => Math.random() < .15).map(e => e[0]), wear: L('wear'), preset: -1 }); if (cc.body === 1) cc.beard = 0; buildPreview(); drawCC(); }
function presetThumbs() { if (thumbs) return thumbs; const cv = $('cprev'), w0 = cv.width, h0 = cv.height, pr = prevR.getPixelRatio(); prevR.setPixelRatio(1); prevR.setSize(96, 128, false); const cam = new THREE.PerspectiveCamera(24, 96 / 128, .1, 50); cam.position.set(0, 1.72, 3.3); cam.lookAt(0, 1.5, 0);
  const oc = document.createElement('canvas'); oc.width = 96; oc.height = 128; const og = oc.getContext('2d'); if (prevModel) prevModel.visible = false;
  thumbs = PRESETS.map(([, , opts]) => { const m = characterModel(opts, 7); m.rotation.y = .35; prevScene.add(m); prevR.render(prevScene, cam); og.clearRect(0, 0, 96, 128); og.drawImage(cv, 0, 0, 96, 128, 0, 0, 96, 128); prevScene.remove(m); m.geometry.dispose(); return oc.toDataURL(); });
  if (prevModel) prevModel.visible = true; prevR.setPixelRatio(pr); prevR.setSize(w0 / pr, h0 / pr, false); return thumbs; }
document.querySelectorAll('.ccTabs button').forEach(t => t.onclick = () => { ccTab = t.dataset.t; drawCC(); });
$('ccRand').onclick = randomChar;
$('ccBack').onclick = () => { closeCreator(); if (state.pendingWorld && !state.playing) { state.pendingWorld = null; window.openWorlds?.(true); } };
$('cname').oninput = e => { cc.name = e.target.value.trim() || 'Survivor'; };

export { cc, prevR, prevScene, prevModel, giveKit, ensurePrev, openCreator, closeCreator };
