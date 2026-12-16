// Decals, street signs, utility poles and the motel note.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './furniture.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { lightModel, LIGHT_KINDS, MATS, vehModel, smallProp, rugModel, clutterModel, signPost, candle, bedModel, awningModel, acUnit, roofUnit, drainPipe, trashBag, tyre, pallet, 
  barrel, lettersModel, lightShaft, carModel, EXT, HOSP_PROPS } from '../props.js';
import { RSIGN_KINDS, WRECK_KINDS } from './roadprops.js';
import { rnd, freeOnUpload } from '../core/util.js';
import { remainsModel, boneModel } from './remains.js';
import { treeVisual } from './treemodel.js';
import { state, hooks } from '../core/state.js';
import { scene, camera } from '../core/render.js';
import { boxM, paintMat, pxTex, signEdge, speck } from './scenery.js';
import { addBeam, setBeam, updateAtmos, emitSparks, SWAY_SET, addContact, mistVisual, addScreen } from './atmos.js';
const NO_CT = new Set(['mist', 'mood', 'pigeons', 'rats', 'wiring', 'notice', 'fungus', 'decal', 'tag', 'frame', 'light', 'shaft', 'letters', 'rug', 'clutter', 'candle', 'leak', 'hangtile']);
import { SMALL, candleL, frameTex, furn, tagTex } from './furniture.js';

// decals: flat canvas planes for blood, puddles, soot, mold, water stains, cracked mirrors
const DECAL = {};
const blob = (g, x, y, r, n = 9) => { g.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, rr = r * (.7 + rnd() * .5); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); };
// ---- blood decal set: shapes drawn white with alpha; the age setting tints them (fresh, dark, dried, weathered, diluted, infected) ----
export const BLOOD_AGES = [['Fresh', 0x922326], ['Dark', 0x59191d], ['Dried', 0x482a23], ['Weathered', 0x6b4b3d], ['Diluted', 0x986461], ['Infected', 0x393027]];
export const BLOOD_SET = { bdrops: 'Blood drops', bsplat: 'Blood splatter', bsplatL: 'Large splatter', bpool: 'Blood pool, large', bsmear: 'Blood smear', bstreak: 'Wall streaks, running', bspray: 'Arterial spray',
  bhand: 'Handprint', bhands: 'Handprints, sliding', bfinger: 'Finger drags', bfoot: 'Bare footprints', bboot: 'Boot prints', bdrag: 'Drag trail', bcrawl: 'Crawl trail', bsoak: 'Soaked patch', bdrip: 'Ceiling drip spots', bmist: 'Fine spatter', bwipe: 'Wiped-up stain', bpuddleS: 'Small puddle', btrailL: 'Trail of drops' };
function bloodDraw(kind, g, w, h) { const W2 = a => `rgba(255,255,255,${a})`; const drop = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.28); g.fill(); };
  const hand = (x, y, sc, rot, a = .85) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc); g.fillStyle = W2(a); g.beginPath(); g.ellipse(0, 6, 9, 11, 0, 0, 6.28); g.fill();
    for (const [fx, fl, fa] of [[-8, 12, -.5], [-4, 16, -.12], [1, 17, 0], [6, 15, .12], [10, 10, .5]]) { g.save(); g.translate(fx, -2); g.rotate(fa); g.fillRect(-1.8, -fl, 3.6, fl); drop(0, -fl, 1.8); g.restore(); } g.restore(); };
  const foot = (x, y, sc, rot, boot) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc); g.fillStyle = W2(.7); if (boot) { g.fillRect(-5, -12, 10, 14); g.fillRect(-5, 5, 10, 8); g.fillStyle = 'rgba(0,0,0,0)'; } else { g.beginPath(); g.ellipse(0, -2, 5, 9, 0, 0, 6.28); g.fill(); g.beginPath(); g.ellipse(0, 9, 4, 4, 0, 0, 6.28); g.fill(); for (let i = 0; i < 5; i++) drop(-4 + i * 2, -13 + Math.abs(i - 1) * .8, 1.3); } g.restore(); };
  if (kind === 'bdrops' || kind === 'btrailL') { g.fillStyle = W2(.85); const n = kind === 'btrailL' ? 26 : 14; for (let i = 0; i < n; i++) { const x = kind === 'btrailL' ? 8 + i * 4.4 + (rnd() - .5) * 6 : w / 2 + (rnd() - .5) * 70, y = kind === 'btrailL' ? h / 2 + Math.sin(i * .4) * 14 + (rnd() - .5) * 6 : h / 2 + (rnd() - .5) * 70; drop(x, y, 1.5 + rnd() * 3); if (rnd() < .4) drop(x + (rnd() - .5) * 8, y + (rnd() - .5) * 8, .8); } }
  else if (kind === 'bsplat' || kind === 'bsplatL' || kind === 'bmist') { const big = kind === 'bsplatL', mist = kind === 'bmist'; g.fillStyle = W2(.88); if (!mist) blob(g, w / 2, h / 2, big ? 26 : 16, 12);
    for (let i = 0; i < (mist ? 260 : big ? 70 : 40); i++) { const a = rnd() * 6.28, r = (mist ? 6 : big ? 24 : 14) + Math.pow(rnd(), 1.6) * (mist ? 54 : big ? 36 : 30); const x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r; g.fillStyle = W2(.5 + rnd() * .4); drop(x, y, mist ? .5 + rnd() * 1 : .8 + rnd() * 3);
      if (!mist && rnd() < .25) { g.save(); g.translate(x, y); g.rotate(a); g.fillRect(0, -1, 6 + rnd() * 10, 2); g.restore(); } } }
  else if (kind === 'bpool' || kind === 'bpuddleS') { const k = kind === 'bpool' ? 1 : .55; g.fillStyle = W2(.95); blob(g, w * .5, h * .52, 44 * k, 16); blob(g, w * .36, h * .62, 26 * k, 12); blob(g, w * .64, h * .4, 22 * k, 12); g.fillStyle = W2(.6); for (let i = 0; i < 12; i++) drop(w / 2 + (rnd() - .5) * 110 * k, h / 2 + (rnd() - .5) * 110 * k, 1 + rnd() * 2.4); }
  else if (kind === 'bsmear' || kind === 'bwipe') { for (let i = 0; i < 26; i++) { g.fillStyle = W2((kind === 'bwipe' ? .25 : .45) + rnd() * .3); const y = 30 + i * 2.6; g.beginPath(); g.ellipse(w / 2 + Math.sin(i * .3) * 10, y, 34 + rnd() * 8, 5, -.25, 0, 6.28); g.fill(); }
    if (kind === 'bwipe') { g.strokeStyle = W2(.4); g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w / 2, h / 2, 20 + i * 7, .3, 2.6); g.stroke(); } } }
  else if (kind === 'bstreak' || kind === 'bdrip') { if (kind === 'bdrip') { for (let i = 0; i < 22; i++) { g.fillStyle = W2(.5 + rnd() * .4); drop(w / 2 + (rnd() - .5) * 80, h / 2 + (rnd() - .5) * 80, 1.5 + rnd() * 4); } }
    else { g.fillStyle = W2(.9); blob(g, w / 2, 20, 22, 10); for (let i = 0; i < 9; i++) { const x = w / 2 - 22 + i * 5.5 + (rnd() - .5) * 3, len = 30 + rnd() * 80, wd = 1.5 + rnd() * 2.5; g.fillStyle = W2(.7 + rnd() * .25); g.fillRect(x - wd / 2, 20, wd, len); drop(x, 20 + len, wd * .9); } } }
  else if (kind === 'bspray') { for (let i = 0; i < 160; i++) { const t = rnd(), x = 8 + t * 112, y = 92 - Math.sin(t * 2.6) * 60 + (rnd() - .5) * (6 + t * 18); g.fillStyle = W2(.4 + rnd() * .5); drop(x, y, .6 + (1 - t) * 2.6 * rnd()); if (rnd() < .08) { g.fillRect(x - .7, y, 1.4, 6 + rnd() * 14); } } }
  else if (kind === 'bhand') { hand(w / 2, h / 2 + 6, 2, (rnd() - .5) * .5); }
  else if (kind === 'bhands') { for (let i = 0; i < 3; i++) { const x = 30 + i * 30 + (rnd() - .5) * 10, y = 40 + i * 14; hand(x, y, 1.2, (rnd() - .5) * .8, .8); g.fillStyle = W2(.4); g.fillRect(x - 9, y + 16, 18, 26 + rnd() * 20); } }
  else if (kind === 'bfinger') { g.fillStyle = W2(.75); for (let i = 0; i < 4; i++) { const x = 40 + i * 12; g.beginPath(); g.moveTo(x, 20); g.lineTo(x + 4, 20); g.lineTo(x + 8 + rnd() * 6, 112); g.lineTo(x + 5, 112); g.fill(); } }
  else if (kind === 'bfoot' || kind === 'bboot') { for (let i = 0; i < 5; i++) foot(30 + (i % 2) * 22, 112 - i * 24, 1.1, (rnd() - .5) * .2, kind === 'bboot'); }
  else if (kind === 'bdrag' || kind === 'bcrawl') { for (let y = 0; y < h; y += 2) { g.fillStyle = W2(.25 + rnd() * .5); const x = w / 2 + Math.sin(y * .03) * 10; g.fillRect(x - 14 + rnd() * 4, y, 26 - rnd() * 8, 2); }
    if (kind === 'bcrawl') for (let i = 0; i < 4; i++) hand(w / 2 + (i % 2 ? 22 : -22), 20 + i * 28, .9, (i % 2 ? .4 : -.4), .7); }
  else if (kind === 'bsoak') { const gr = g.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, w / 2); gr.addColorStop(0, W2(.85)); gr.addColorStop(.55, W2(.6)); gr.addColorStop(1, W2(0)); g.fillStyle = gr; blob(g, w / 2, h / 2, 56, 18); g.strokeStyle = W2(.8); g.lineWidth = 2.5; g.beginPath(); g.ellipse(w / 2, h / 2, 50, 44, .2, 0, 6.28); g.stroke(); } }
// worn road or floor paint: flecks rubbed away, more in the middle where wheels and feet go
const paintWear = (g, w, h, amt) => { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900 * amt; i++) { const x = rnd() * w, y = rnd() * h; g.fillStyle = `rgba(0,0,0,${.3 + rnd() * .7})`; g.fillRect(x, y, 1 + rnd() * 4, 1 + rnd() * 2); } g.globalCompositeOperation = 'source-over'; };
const nn2 = i => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };
function decalTex(kind) { if (DECAL[kind]) return DECAL[kind]; const S2 = 128; const t = pxTex(S2, S2, (g, w, h) => { g.clearRect(0, 0, w, h);
  if (BLOOD_SET[kind]) bloodDraw(kind, g, w, h);
  else if (kind === 'blood') { g.fillStyle = 'rgba(78,10,8,.85)'; blob(g, w * .5, h * .78, 18, 12); g.fillStyle = 'rgba(70,12,8,.55)'; for (let y = h * .75; y > h * .08; y -= 2) { const x = w * .5 + Math.sin(y * .05) * 6; g.fillRect(x - 7 + rnd() * 3, y, 12 - (h * .75 - y) * .05 + rnd() * 3, 3); }
    g.fillStyle = 'rgba(90,14,10,.8)'; for (let i = 0; i < 30; i++) blob(g, w * .5 + (rnd() - .5) * 70, h * .78 + (rnd() - .5) * 40, 1 + rnd() * 3, 6); }
  else if (kind === 'puddle') { g.fillStyle = 'rgba(22,26,30,.78)'; blob(g, w * .45, h * .5, 42, 14); blob(g, w * .62, h * .55, 34, 12); g.fillStyle = 'rgba(40,46,52,.5)'; blob(g, w * .6, h * .45, 18, 10); }
  else if (kind === 'soot') { const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(8,7,6,.92)'); gr.addColorStop(.6, 'rgba(14,12,10,.6)'); gr.addColorStop(1, 'rgba(20,18,16,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,.4)'; for (let i = 0; i < 40; i++) blob(g, w / 2 + (rnd() - .5) * w * .7, h / 2 + (rnd() - .5) * h * .7, 2 + rnd() * 8, 7); }
  else if (kind === 'mold') { for (let i = 0; i < 260; i++) { const a = rnd() * 6.28, r = Math.pow(rnd(), .7) * w * .45; g.fillStyle = `rgba(${20 + rnd() * 30 | 0},${34 + rnd() * 30 | 0},${18 + rnd() * 16 | 0},${.3 + rnd() * .5})`; blob(g, w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r * .8, 1 + rnd() * 4, 6); } }
  else if (kind === 'stain') { g.strokeStyle = 'rgba(96,70,36,.5)'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(w / 2, h * .25, 50 - i * 11, 24 - i * 5, 0, 0, 6.28); g.stroke(); }
    g.fillStyle = 'rgba(110,80,40,.28)'; g.beginPath(); g.ellipse(w / 2, h * .25, 48, 22, 0, 0, 6.28); g.fill(); g.fillStyle = 'rgba(96,70,36,.35)'; for (let i = 0; i < 9; i++) { const x = w * .2 + rnd() * w * .6; g.fillRect(x, h * .3, 2, h * (.2 + rnd() * .5)); } }
  else if (kind === 'oil') { g.fillStyle = 'rgba(14,12,10,.82)'; blob(g, w * .5, h * .5, 40, 16); blob(g, w * .3, h * .6, 22, 10); g.fillStyle = 'rgba(60,50,80,.25)'; blob(g, w * .55, h * .45, 18, 10); }
  else if (kind === 'board') { g.fillStyle = '#7a5a3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#b08a5a'; g.fillRect(5, 5, w - 10, h - 10);
    const P2 = [['#e8e2d0', 10, 10, 30, 38], ['#e8e2d0', 46, 12, 26, 34], ['#d8c87a', 80, 8, 34, 26], ['#e8e2d0', 82, 40, 30, 24], ['#c8d4dc', 14, 54, 40, 22], ['#e8e2d0', 60, 52, 18, 26]];
    for (const [c, x, y, pw, ph] of P2) { g.fillStyle = c; g.save(); g.translate(x + pw / 2, y + ph / 2); g.rotate((rnd() - .5) * .14); g.fillRect(-pw / 2, -ph / 2, pw, ph); g.fillStyle = '#3a3430'; for (let l = 0; l < ph / 5 - 1; l++) g.fillRect(-pw / 2 + 3, -ph / 2 + 4 + l * 5, pw * (.4 + rnd() * .45), 1.5); g.fillStyle = '#a8302a'; g.fillRect(-1.5, -ph / 2 - 1, 3, 3); g.restore(); }
    g.fillStyle = '#2a2420'; g.font = '700 9px Oswald, sans-serif'; g.fillText('WANTED', 13, 19); g.fillStyle = '#7a8a90'; g.fillRect(20, 22, 10, 12); }
  else if (kind === 'menu') { g.fillStyle = '#1c2220'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a7a5a'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); g.fillStyle = '#e8e0c8'; g.font = '700 13px Oswald, Impact, sans-serif'; g.textAlign = 'center'; g.fillText('MENU', w / 2, 16);
    g.font = '600 8px Oswald, sans-serif'; g.textAlign = 'left'; ['COFFEE ..... 1.25', 'PANCAKES ... 4.50', 'BURGER ..... 6.95', 'PIE ........ 3.00', 'MILKSHAKE .. 3.75'].forEach((t, i) => { if (rnd() < .2) return; g.fillText(t, 10, 32 + i * 11); }); g.fillStyle = '#c84a3a'; g.font = '700 9px Oswald, sans-serif'; g.fillText('CLOSED', 82, 96); }
  else if (kind === 'torn') { for (let k = 0; k < 2; k++) { const cx = w * (.35 + k * .3), cy = h * (.4 + k * .2), R = 30 - k * 10; g.fillStyle = 'rgba(206,198,178,.9)'; blob(g, cx, cy, R + 4, 16); g.fillStyle = '#968a72'; blob(g, cx, cy, R, 16);
      g.fillStyle = 'rgba(120,104,80,.5)'; for (let i = 0; i < 40; i++) g.fillRect(cx + (rnd() - .5) * R * 1.4, cy + (rnd() - .5) * R * 1.4, 2, 1);
      if (!k) { g.fillStyle = '#8a4434'; for (let by = cy - 8; by < cy + 10; by += 6) for (let bx = cx - 14 + (by / 6 % 2) * 5; bx < cx + 12; bx += 11) g.fillRect(bx, by, 9, 4); }
      g.fillStyle = 'rgba(214,204,180,.95)'; for (let i = 0; i < 3; i++) { const a = rnd() * 6.28; g.save(); g.translate(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.rotate(a); g.fillRect(-2, -6, 8, 12); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-3, -6, 1, 12); g.restore(); } } }
  else if (kind === 'peel') { for (let i = 0; i < 70; i++) { const x = rnd() * w, y = rnd() * h, s = 2 + rnd() * 7; g.fillStyle = 'rgba(70,60,50,.45)'; g.fillRect(x - 1, y - 1, s + 2, s * .7 + 2); g.fillStyle = `rgba(${190 + rnd() * 30 | 0},${180 + rnd() * 30 | 0},${160 + rnd() * 30 | 0},.95)`; g.fillRect(x, y, s, s * .7); } }
  else if (kind === 'water') { g.fillStyle = 'rgba(110,84,50,.32)'; blob(g, w * .5, 10, 50, 14); for (let i = 0; i < 14; i++) { const x = w * .15 + rnd() * w * .7, l = h * (.3 + rnd() * .65); const gr = g.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, 'rgba(100,76,44,.45)'); gr.addColorStop(1, 'rgba(100,76,44,0)'); g.fillStyle = gr; g.fillRect(x, 0, 2 + rnd() * 4, l); }
    g.strokeStyle = 'rgba(90,66,36,.45)'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(w * .5, 6, 56 - i * 14, 26 - i * 7, 0, 0, 3.14); g.stroke(); } }
  else if (kind === 'cobweb') { g.strokeStyle = 'rgba(226,226,220,.55)'; g.lineWidth = 1; const N = 7; for (let i = 0; i < N; i++) { const a = i / (N - 1) * Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * w, Math.sin(a) * h); g.stroke(); }
    for (let r2 = 12; r2 < w; r2 += 12 + rnd() * 8) { g.beginPath(); for (let i = 0; i < N; i++) { const a = i / (N - 1) * Math.PI / 2, rr = r2 * (.9 + rnd() * .2); const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? g.quadraticCurveTo(Math.cos(a - .13) * rr * .9, Math.sin(a - .13) * rr * .9, x, y) : g.moveTo(x, y); } g.stroke(); }
    g.fillStyle = 'rgba(200,200,190,.25)'; blob(g, 6, 6, 10, 8); }
  else if (kind === 'crack') { g.strokeStyle = 'rgba(30,26,22,.85)'; g.lineWidth = 2; const br = (x, y, a, l, d) => { if (d > 4 || l < 4) return; g.beginPath(); g.moveTo(x, y); let px = x, py = y; for (let i = 0; i < 5; i++) { px += Math.cos(a + (rnd() - .5) * .9) * l / 5; py += Math.sin(a + (rnd() - .5) * .9) * l / 5; g.lineTo(px, py); } g.stroke(); g.lineWidth = Math.max(.6, 2 - d * .4); br(px, py, a + (rnd() - .5) * 1.2, l * .7, d + 1); if (rnd() < .6) br(px, py, a + (rnd() < .5 ? .8 : -.8), l * .5, d + 1); };
    br(w * .5, 4, Math.PI / 2, 46, 0); g.lineWidth = 2; br(w * .5, 4, Math.PI / 2 + .6, 30, 1); }
  else if (kind === 'dirt') { for (let i = 0; i < 120; i++) { const a = rnd() * 6.28, r2 = Math.pow(rnd(), .6) * w * .45; g.fillStyle = `rgba(${70 + rnd() * 30 | 0},${54 + rnd() * 20 | 0},${36 + rnd() * 14 | 0},${.15 + rnd() * .35})`; blob(g, w / 2 + Math.cos(a) * r2, h / 2 + Math.sin(a) * r2, 2 + rnd() * 9, 7); } }
  else if (kind === 'leaves') { const LC = ['#8a5a2a', '#a86a2a', '#6a5a2a', '#7a7034', '#5a4024', '#b08a3a']; for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, r2 = Math.pow(rnd(), .7) * w * .48; g.save(); g.translate(w / 2 + Math.cos(a) * r2, h / 2 + Math.sin(a) * r2); g.rotate(rnd() * 6.28); g.fillStyle = LC[i % 6]; g.beginPath(); g.ellipse(0, 0, 4 + rnd() * 3, 2 + rnd() * 1.5, 0, 0, 6.28); g.fill(); g.fillStyle = 'rgba(40,30,16,.6)'; g.fillRect(-4, 0, 8, .8); g.restore(); } }
  else if (kind === 'papers') { for (let i = 0; i < 9; i++) { g.save(); g.translate(14 + rnd() * (w - 28), 14 + rnd() * (h - 28)); g.rotate(rnd() * 6.28); const news = i % 3 === 0, pw = news ? 36 : 22, ph = news ? 26 : 30; g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(-pw / 2 + 1, -ph / 2 + 1, pw, ph); g.fillStyle = news ? '#d8d2c0' : '#e8e2d2'; g.fillRect(-pw / 2, -ph / 2, pw, ph);
      g.fillStyle = '#4a4640'; if (news) { g.fillRect(-pw / 2 + 2, -ph / 2 + 2, pw - 4, 4); for (let c = 0; c < 3; c++) for (let l = 0; l < 6; l++) g.fillRect(-pw / 2 + 2 + c * 11, -ph / 2 + 9 + l * 2.6, 9, 1); } else for (let l = 0; l < 7; l++) g.fillRect(-pw / 2 + 3, -ph / 2 + 4 + l * 3.6, pw * (.4 + rnd() * .4), 1);
      g.fillStyle = 'rgba(120,96,60,.3)'; blob(g, (rnd() - .5) * 10, (rnd() - .5) * 10, 4, 6); g.restore(); } }
  else if (kind === 'trail') { g.fillStyle = 'rgba(70,10,8,.75)'; for (let y = 4; y < h - 4; y += 2) { const t = y / h, x = w / 2 + Math.sin(y * .06) * 8; g.globalAlpha = .9 - t * .6; g.fillRect(x - 10 + rnd() * 4, y, 16 - t * 6 + rnd() * 3, 2); if (rnd() < .2) g.fillRect(x - 14 + rnd() * 28, y, 2, 2); } g.globalAlpha = 1; g.fillStyle = 'rgba(80,12,10,.85)'; blob(g, w / 2, 10, 14, 10);
    g.fillStyle = 'rgba(60,8,6,.7)'; for (let i = 0; i < 4; i++) { g.save(); g.translate(w / 2 + (i % 2 ? 14 : -14), 30 + i * 22); g.fillRect(-3, -6, 6, 10); g.fillRect(-5, -8, 2, 4); g.fillRect(-1, -9, 2, 4); g.fillRect(3, -8, 2, 4); g.restore(); } }
  else if (kind === 'burn') { const gr = g.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(10,8,6,.95)'); gr.addColorStop(.55, 'rgba(26,18,12,.8)'); gr.addColorStop(.8, 'rgba(90,56,30,.4)'); gr.addColorStop(1, 'rgba(90,56,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,.5)'; for (let i = 0; i < 30; i++) blob(g, w / 2 + (rnd() - .5) * w * .6, h / 2 + (rnd() - .5) * h * .6, 2 + rnd() * 6, 6); g.fillStyle = 'rgba(160,150,140,.35)'; for (let i = 0; i < 40; i++) g.fillRect(w / 2 + (rnd() - .5) * 50, h / 2 + (rnd() - .5) * 50, 2, 2); }
  else if (kind === 'rustst') { for (let i = 0; i < 8; i++) { const x = w * .3 + rnd() * w * .4, l = h * (.4 + rnd() * .6); const gr = g.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, 'rgba(140,66,24,.8)'); gr.addColorStop(1, 'rgba(140,66,24,0)'); g.fillStyle = gr; g.fillRect(x, 0, 3 + rnd() * 6, l); } g.fillStyle = 'rgba(120,52,20,.8)'; blob(g, w / 2, 6, 14, 10); }
  else if (kind === 'tally') { g.strokeStyle = 'rgba(30,26,24,.85)'; g.lineWidth = 2.4; g.lineCap = 'round'; let n = 0; for (let row = 0; row < 4; row++) for (let grp = 0; grp < 5; grp++) { if (row === 3 && grp > 2) break; const x0 = 8 + grp * 23, y0 = 10 + row * 29; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x0 + i * 4 + rnd(), y0 + rnd() * 2); g.lineTo(x0 + i * 4 + rnd() * 2, y0 + 20 + rnd() * 2); g.stroke(); n++; } g.beginPath(); g.moveTo(x0 - 3, y0 + 4); g.lineTo(x0 + 17, y0 + 16); g.stroke(); } }
  else if (kind === 'drawing') { g.fillStyle = '#ece6d6'; g.fillRect(8, 14, w - 16, h - 28); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(8, h - 15, w - 16, 2); g.lineWidth = 3; g.lineCap = 'round';
    g.strokeStyle = '#c8402e'; g.strokeRect(30, 58, 40, 34); g.beginPath(); g.moveTo(26, 60); g.lineTo(50, 36); g.lineTo(74, 60); g.stroke(); g.strokeStyle = '#3a7a3a'; g.beginPath(); g.moveTo(10, 100); g.lineTo(118, 100); g.stroke();
    g.fillStyle = '#e8b830'; g.beginPath(); g.arc(102, 32, 10, 0, 6.28); g.fill(); g.strokeStyle = '#2a4a8a'; for (const [x, s] of [[86, 1], [98, .8], [108, .6]]) { g.beginPath(); g.arc(x, 72, 4 * s, 0, 6.28); g.moveTo(x, 76); g.lineTo(x, 88 * (s < 1 ? .98 : 1)); g.moveTo(x - 5 * s, 80); g.lineTo(x + 5 * s, 80); g.moveTo(x, 88); g.lineTo(x - 4, 96); g.moveTo(x, 88); g.lineTo(x + 4, 96); g.stroke(); }
    g.fillStyle = '#2a2a2a'; g.font = '700 10px Comic Sans MS, sans-serif'; g.fillText('MY FAMILY', 30, 30); }
  else if (kind === 'missing') { g.fillStyle = '#e6e0ce'; g.fillRect(14, 4, w - 28, h - 8); g.fillStyle = '#1c1a18'; g.font = '700 20px Oswald, Impact, sans-serif'; g.textAlign = 'center'; g.fillText('MISSING', w / 2, 26); g.fillStyle = '#8a8478'; g.fillRect(36, 34, 56, 48); g.fillStyle = '#5a544a'; g.beginPath(); g.arc(64, 52, 10, 0, 6.28); g.fill(); g.fillRect(50, 64, 28, 18);
    g.fillStyle = '#2a2622'; g.font = '700 10px Oswald, sans-serif'; g.fillText('JOSH  AGE 11', w / 2, 96); g.font = '600 7px Oswald, sans-serif'; g.fillText('LAST SEEN AT THE SCHOOL SHELTER', w / 2, 108); g.fillText('PLEASE CALL ... OR COME TO RM 3', w / 2, 117); g.fillStyle = '#a8302a'; g.fillRect(62, 2, 4, 4); }
  else if (kind === 'warn') { g.fillStyle = 'rgba(150,26,20,.9)'; g.font = '700 26px Impact, Oswald, sans-serif'; g.textAlign = 'center'; g.save(); g.translate(w / 2, h / 2); g.rotate(-.06); g.fillText("DON'T", 0, -18); g.fillText('OPEN', 0, 10); g.font = '700 16px Impact, Oswald, sans-serif'; g.fillText('DEAD INSIDE', 0, 34); g.restore();
    g.fillStyle = 'rgba(150,26,20,.6)'; for (let i = 0; i < 12; i++) g.fillRect(20 + rnd() * 90, 50 + rnd() * 30, 1.5, 4 + rnd() * 14); }
  else if (kind === 'vines') { const st = (x, y, a, l, d) => { if (d > 5) return; g.strokeStyle = '#3c4a24'; g.lineWidth = 2.4 - d * .3; g.beginPath(); g.moveTo(x, y); let px = x, py = y; for (let i = 0; i < 8; i++) { px += Math.cos(a) * l / 8 + (rnd() - .5) * 4; py += Math.sin(a) * l / 8; g.lineTo(px, py);
        if (rnd() < .7) { g.fillStyle = ['#4e6a2a', '#5e7a30', '#3e5622', '#6a7a34'][Math.floor(rnd() * 4)]; g.save(); g.translate(px, py); g.rotate(rnd() * 6.28); g.beginPath(); g.ellipse(4, 0, 5, 3, 0, 0, 6.28); g.fill(); g.restore(); } } g.stroke(); st(px, py, a + (rnd() - .5) * 1.2, l * .7, d + 1); if (rnd() < .5) st(px, py, a + (rnd() < .5 ? .9 : -.9), l * .5, d + 2); };
    st(w * .3, h, -Math.PI / 2, 60, 0); st(w * .7, h, -Math.PI / 2 - .2, 50, 1); }
  else if (kind === 'moss') { for (let i = 0; i < 200; i++) { const a = rnd() * 6.28, r2 = Math.pow(rnd(), .8) * w * .45; g.fillStyle = `rgba(${50 + rnd() * 40 | 0},${74 + rnd() * 40 | 0},${30 + rnd() * 20 | 0},${.4 + rnd() * .5})`; blob(g, w / 2 + Math.cos(a) * r2, h / 2 + Math.sin(a) * r2 * .8, 1.5 + rnd() * 4, 6); } }
  else if (kind === 'helipad') { g.lineWidth = 9; g.strokeStyle = '#d8b032'; g.beginPath(); g.arc(w / 2, h / 2, 54, 0, 6.28); g.stroke(); g.fillStyle = '#e4e0d4'; g.fillRect(36, 30, 12, 68); g.fillRect(80, 30, 12, 68); g.fillRect(48, 58, 32, 12); paintWear(g, w, h, .5); }
  else if (kind === 'arrow') { g.fillStyle = '#e4e0d4'; g.fillRect(54, 46, 20, 76); g.beginPath(); g.moveTo(30, 50); g.lineTo(64, 6); g.lineTo(98, 50); g.closePath(); g.fill(); paintWear(g, w, h, .45); }
  else if (kind === 'hatch') { g.strokeStyle = '#d8b032'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); g.save(); g.beginPath(); g.rect(6, 6, w - 12, h - 12); g.clip(); g.lineWidth = 7; for (let x = -h; x < w; x += 22) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); } g.restore(); paintWear(g, w, h, .5); }
  else if (kind === 'pbay') { g.fillStyle = '#e4e0d4'; g.fillRect(4, 0, 8, h); g.fillRect(w - 12, 0, 8, h); g.fillRect(4, h - 10, w - 8, 6); paintWear(g, w, h, .55); }
  else if (kind === 'pdisabled') { g.fillStyle = '#3a5a9a'; g.fillRect(20, 20, w - 40, h - 40); g.fillStyle = '#e4e0d4'; g.beginPath(); g.arc(64, 40, 8, 0, 6.28); g.fill(); g.fillRect(58, 50, 12, 28); g.fillRect(58, 72, 30, 10); g.lineWidth = 7; g.strokeStyle = '#e4e0d4'; g.beginPath(); g.arc(60, 86, 18, .3, 3.6); g.stroke(); paintWear(g, w, h, .6); }
  // hospital wayfinding: a coloured line painted along the corridor floor with chevrons pointing the way, scuffed by trolleys
  else if (kind === 'wayRed' || kind === 'wayBlue' || kind === 'wayGreen') { g.fillStyle = kind === 'wayRed' ? '#a8322a' : kind === 'wayBlue' ? '#2e5c9a' : '#3a7a4a'; g.fillRect(52, 0, 24, h);
    for (const y of [26, 90]) { g.beginPath(); g.moveTo(40, y + 18); g.lineTo(64, y); g.lineTo(88, y + 18); g.lineTo(80, y + 24); g.lineTo(64, y + 12); g.lineTo(48, y + 24); g.closePath(); g.fill(); } paintWear(g, w, h, .32); }
  // spray paint: rescue team search marking (X with date, team, hazards and the dead count in the quarters) and survivor graffiti
  else if (kind === 'xcode' || kind.startsWith('gr_')) { const col = kind === 'xcode' ? 'rgba(214,96,30,.92)' : ['rgba(170,24,20,.9)', 'rgba(26,26,26,.9)', 'rgba(214,96,30,.9)'][Math.floor(rnd() * 3)];
    const spray = (fn) => { g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineCap = 'round'; g.shadowColor = col; g.shadowBlur = 4; fn(); g.restore(); for (let i = 0; i < 40; i++) { g.fillStyle = col.replace(/[\d.]+\)$/, (.15 + rnd() * .3) + ')'); g.fillRect(rnd() * w, rnd() * h, 1, 1); } };
    const drips = (x0, x1, y) => { g.fillStyle = col; for (let i = 0; i < 8; i++) { const x = x0 + rnd() * (x1 - x0); g.fillRect(x, y, 1.6, 4 + rnd() * 18); } };
    if (kind === 'xcode') spray(() => { g.lineWidth = 6; g.beginPath(); g.moveTo(16, 16); g.lineTo(112, 112); g.moveTo(112, 16); g.lineTo(16, 112); g.stroke(); g.font = '700 17px Impact, Oswald, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const m = 1 + Math.floor(rnd() * 12), d = 1 + Math.floor(rnd() * 28); g.fillText(m + '/' + d, 64, 18); g.fillText(['RA-3', 'NG-7', 'FT-2', 'EMS'][Math.floor(rnd() * 4)], 22, 66); g.fillText(['INF', 'BIO', 'GAS', 'NONE'][Math.floor(rnd() * 4)], 107, 66); g.font = '700 24px Impact, Oswald, sans-serif'; g.fillText(String(Math.floor(rnd() * 9)), 64, 108); drips(20, 108, 80); });
    else { const T = { gr_dead: ['DEAD', 'INSIDE'], gr_meds: ['NO MEDS', 'LEFT'], gr_roof: ['EVAC', 'ROOF ↑'], gr_bitten: ['BITTEN', 'KEPT HERE'], gr_forgive: ['GOD', 'FORGIVE US'], gr_help: ['HELP', 'US'], gr_nogod: ['NO GOD', 'HERE'], gr_where: ['WHERE WERE', 'YOU?'], gr_prayed: ['WE PRAYED', 'THEY CAME'], gr_risen: ['THE DEAD', 'HAVE RISEN'], gr_repent: ['REPENT', 'THE END', 'IS HERE'], gr_heaven: ['HEAVEN', 'IS FULL'], gr_john: ['JOHN 11:25'], gr_still: ['STILL', 'BELIEVE'], gr_amen: ['AMEN?'], gr_notyou: ['HE CANT', 'HEAR YOU'] }[kind] || ['?'];
      spray(() => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.translate(w / 2, h / 2); g.rotate((rnd() - .5) * .16); T.forEach((l, i) => { g.font = `700 ${l.length > 7 ? 22 : 30}px Impact, Oswald, sans-serif`; g.fillText(l, (rnd() - .5) * 6, (i - (T.length - 1) / 2) * 34); }); }); drips(16, 112, 62); } }
  // wear marks: black rubber scuffs from gurney and wheelchair wheels, prints and wheel tracks wiped through settled dust, water rings on ceiling tiles
  else if (kind === 'scuff') { for (let i = 0; i < 16; i++) { const x0 = rnd() * w, y0 = rnd() * h, a = (rnd() - .5) * 1.2, l = 14 + rnd() * 46, c = 16 + rnd() * 30 | 0; g.strokeStyle = `rgba(${c},${c - 4},${c - 6},${.25 + rnd() * .45})`; g.lineWidth = 1 + rnd() * 2.2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + Math.cos(a) * l * .5 + (rnd() - .5) * 14, y0 + Math.sin(a) * l * .5 + (rnd() - .5) * 14, x0 + Math.cos(a) * l, y0 + Math.sin(a) * l); g.stroke(); }
    g.fillStyle = 'rgba(30,26,24,.3)'; for (let i = 0; i < 30; i++) g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1); }
  else if (kind === 'dustprints' || kind === 'wheeltrack') { const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(150,138,116,.55)'); gr.addColorStop(.7, 'rgba(150,138,116,.4)'); gr.addColorStop(1, 'rgba(150,138,116,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(170,158,134,.35)'; for (let i = 0; i < 400; i++) g.fillRect(rnd() * w, rnd() * h, 1, 1);
    g.globalCompositeOperation = 'destination-out';
    if (kind === 'dustprints') for (let i = 0; i < 6; i++) { const x = w / 2 + (i % 2 ? 9 : -9) + (rnd() - .5) * 3, y = h - 12 - i * 21; g.save(); g.translate(x, y); g.rotate((rnd() - .5) * .25); g.fillStyle = 'rgba(0,0,0,.8)'; g.beginPath(); g.ellipse(0, -3, 5, 8, 0, 0, 6.28); g.fill(); g.beginPath(); g.ellipse(0, 8, 4, 4.5, 0, 0, 6.28); g.fill();
      g.fillStyle = 'rgba(0,0,0,.4)'; for (let k = -2; k <= 2; k++) g.fillRect(-4, -8 + k * 3 + 3, 8, 1); g.restore(); }
    else { g.strokeStyle = 'rgba(0,0,0,.75)'; for (const dx of [-26, 26]) { g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2 + dx, h); g.bezierCurveTo(w / 2 + dx + 6, h * .6, w / 2 + dx - 8, h * .35, w / 2 + dx + 4, 0); g.stroke(); } }
    g.globalCompositeOperation = 'source-over'; }
  else if (kind === 'ceilring') { const cx = w / 2 + (rnd() - .5) * 14, cy = h / 2 + (rnd() - .5) * 14; g.fillStyle = 'rgba(118,88,48,.22)'; blob(g, cx, cy, 50, 14); g.fillStyle = 'rgba(96,70,36,.22)'; blob(g, cx + 4, cy + 3, 28, 12);
    for (let i = 0; i < 5; i++) { g.strokeStyle = `rgba(${86 + i * 6},${62 + i * 4},${32 + i * 2},${.55 - i * .07})`; g.lineWidth = 1.5 + rnd() * 1.5; g.beginPath(); for (let k = 0; k <= 24; k++) { const a = k / 24 * 6.28, r = (52 - i * 9) * (.85 + nn2(k + i * 31) * .3); k ? g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * .9) : g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * .9); } g.closePath(); g.stroke(); }
    g.fillStyle = 'rgba(60,46,30,.5)'; for (let i = 0; i < 18; i++) blob(g, cx + (rnd() - .5) * 26, cy + (rnd() - .5) * 26, 1 + rnd() * 3, 6); g.fillStyle = 'rgba(40,50,30,.35)'; for (let i = 0; i < 40; i++) g.fillRect(cx + (rnd() - .5) * 40, cy + (rnd() - .5) * 40, 1, 1); }
  else if (kind === 'wet') { g.fillStyle = 'rgba(26,30,34,.42)'; blob(g, w * .5, h * .5, 54, 16); g.fillStyle = 'rgba(40,46,52,.3)'; blob(g, w * .4, h * .55, 30, 12); blob(g, w * .68, h * .4, 22, 10); g.fillStyle = 'rgba(20,24,28,.35)'; for (let i = 0; i < 12; i++) blob(g, w / 2 + (rnd() - .5) * 100, h / 2 + (rnd() - .5) * 100, 2 + rnd() * 6, 7); }
  else if (kind === 'tilegap') { const T = 32; for (let tz = 0; tz < 4; tz++) for (let tx = 0; tx < 4; tx++) { const miss = (tx + tz * 3) % 5 === 1 || rnd() < .15; if (!miss) continue; const x = tx * T, y = tz * T; g.fillStyle = '#7a776e'; g.fillRect(x + 1, y + 1, T - 2, T - 2); g.fillStyle = 'rgba(60,56,48,.7)'; for (let i = 0; i < 30; i++) g.fillRect(x + rnd() * T, y + rnd() * T, 2, 2);
      g.fillStyle = 'rgba(40,34,26,.55)'; for (let i = 0; i < 8; i++) g.fillRect(x + 2 + i * 4, y + 2 + (i % 2) * 6, 2, T - 6); g.strokeStyle = 'rgba(30,28,24,.7)'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, T - 2, T - 2); } }
  else if (kind === 'scratches') { g.lineCap = 'round'; for (let k = 0; k < 4; k++) { const x0 = 18 + k * 26 + rnd() * 8, y0 = 10 + rnd() * 16; for (let f = 0; f < 4; f++) { g.strokeStyle = `rgba(${36 + rnd() * 20 | 0},${28},${24},.8)`; g.lineWidth = 1.6 + rnd(); g.beginPath(); g.moveTo(x0 + f * 5, y0); g.quadraticCurveTo(x0 + f * 5 + rnd() * 6 - 3, y0 + 40, x0 + f * 5 + rnd() * 8 - 4, y0 + 70 + rnd() * 30); g.stroke();
      g.strokeStyle = 'rgba(220,210,190,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0 + f * 5 + 1.5, y0 + 2); g.lineTo(x0 + f * 5 + 1.5, y0 + 50); g.stroke(); } if (k === 2) { g.fillStyle = 'rgba(90,20,16,.6)'; for (let i = 0; i < 6; i++) g.fillRect(x0 + rnd() * 18, y0 + 40 + rnd() * 40, 2, 3 + rnd() * 6); } } }
  else if (kind === 'plume') { for (let i = 0; i < 30; i++) { const t = i / 30, y = h - t * h, x = w / 2 + Math.sin(t * 5) * 10 * t, r = 14 + t * 46; const gr = g.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, `rgba(14,12,10,${.16 * (1 - t * .7)})`); gr.addColorStop(1, 'rgba(14,12,10,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } }
  else if (kind === 'yline') { g.fillStyle = '#d8b032'; g.fillRect(0, 50, w, 9); g.fillRect(0, 69, w, 9); paintWear(g, w, h, .5); }
  else if (kind === 'crossfloor') { g.fillStyle = '#8a3a30'; g.fillRect(0, 0, w, h); g.fillStyle = '#9a4638'; for (let i = 0; i < 80; i++) g.fillRect(rnd() * w | 0, rnd() * h | 0, 2, 2); g.fillStyle = '#d8d0bc'; g.fillRect(48, 16, 32, 96); g.fillRect(16, 48, 96, 32);
    g.strokeStyle = 'rgba(40,30,24,.35)'; g.lineWidth = 1; for (let i = 16; i < w; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } paintWear(g, w, h, .2); }
  else if (kind === 'manhole') { g.fillStyle = '#2a2826'; g.beginPath(); g.arc(w / 2, h / 2, 60, 0, 6.28); g.fill(); g.fillStyle = '#3e3a36'; g.beginPath(); g.arc(w / 2, h / 2, 54, 0, 6.28); g.fill(); g.fillStyle = '#2c2a28'; for (let y = -48; y <= 48; y += 8) for (let x = -48; x <= 48; x += 8) if (x * x + y * y < 46 * 46) g.fillRect(w / 2 + x - 3, h / 2 + y - 1, 6, 2);
    g.fillStyle = '#5a5248'; g.font = '700 12px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('SEWER', w / 2, h / 2 + 4); g.fillStyle = 'rgba(120,60,30,.35)'; for (let i = 0; i < 30; i++) blob(g, w / 2 + (rnd() - .5) * 90, h / 2 + (rnd() - .5) * 90, 2 + rnd() * 6, 6); }
  else if (kind === 'drain') { g.fillStyle = '#1e1c1a'; g.fillRect(4, 30, w - 8, h - 60); g.fillStyle = '#4a4640'; for (let x = 8; x < w - 8; x += 10) g.fillRect(x, 30, 5, h - 60); g.fillStyle = 'rgba(120,60,30,.4)'; for (let i = 0; i < 20; i++) blob(g, 4 + rnd() * (w - 8), 30 + rnd() * (h - 60), 2 + rnd() * 4, 6); g.fillStyle = 'rgba(70,56,36,.6)'; blob(g, w * .3, h * .5, 10, 8); }
  else if (kind === 'calendar') { g.fillStyle = '#ece6d6'; g.fillRect(16, 6, w - 32, h - 12); g.fillStyle = '#a8302a'; g.fillRect(16, 6, w - 32, 22); g.fillStyle = '#f0e8d8'; g.font = '700 13px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('SEPTEMBER', w / 2, 22);
    g.strokeStyle = '#8a8478'; g.lineWidth = 1; for (let c = 0; c <= 7; c++) { g.beginPath(); g.moveTo(18 + c * 13.4, 32); g.lineTo(18 + c * 13.4, 116); g.stroke(); } for (let rr = 0; rr <= 6; rr++) { g.beginPath(); g.moveTo(18, 32 + rr * 14); g.lineTo(112, 32 + rr * 14); g.stroke(); }
    g.strokeStyle = '#b8322a'; g.lineWidth = 2; for (let i = 0; i < 17; i++) { const c = (i + 3) % 7, rr = Math.floor((i + 3) / 7); const x = 18 + c * 13.4, y = 32 + rr * 14; g.beginPath(); g.moveTo(x + 2, y + 2); g.lineTo(x + 11, y + 12); g.moveTo(x + 11, y + 2); g.lineTo(x + 2, y + 12); g.stroke(); }
    g.beginPath(); g.arc(18 + 6 * 13.4 - 6.7 + 13.4 * 0, 32 + 2 * 14 + 7, 8, 0, 6.28); g.stroke(); }
  else if (kind === 'banner') { g.fillStyle = 'rgba(0,0,0,0)'; const C = ['#c84a5a', '#4a7ac8', '#e8c040', '#5aa85a']; g.strokeStyle = '#d8d0c0'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 10); g.quadraticCurveTo(w / 2, 30, w, 10); g.stroke();
    const L = 'HAPPY BIRTHDAY'; for (let i = 0; i < L.length; i++) { const x = 4 + i * 8.8, y = 10 + Math.sin(i / (L.length - 1) * Math.PI) * 14; if (L[i] === ' ' || rnd() < .08) continue; g.fillStyle = C[i % 4]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y); g.lineTo(x + 4, y + 18); g.fill(); g.fillStyle = '#f4ecd8'; g.font = '700 7px Oswald, sans-serif'; g.fillText(L[i], x + 1.6, y + 8); } }
  else if (kind === 'evacmap') { g.fillStyle = '#e4dcc4'; g.fillRect(6, 10, w - 12, h - 20); g.strokeStyle = '#8aa0b0'; g.lineWidth = 6; g.beginPath(); g.moveTo(6, 90); g.bezierCurveTo(40, 70, 70, 110, 122, 80); g.stroke(); g.strokeStyle = '#7a7468'; g.lineWidth = 2;
    for (const [a, b, c, d] of [[20, 14, 30, 110], [60, 12, 64, 112], [6, 40, 122, 46], [6, 66, 122, 62]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); } g.strokeStyle = '#c8302a'; g.lineWidth = 3; g.setLineDash([5, 3]); g.beginPath(); g.moveTo(62, 60); g.lineTo(64, 40); g.lineTo(110, 34); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#c8302a'; g.beginPath(); g.arc(110, 34, 4, 0, 6.28); g.fill(); g.font = '700 8px Oswald, sans-serif'; g.fillText('SHELTER', 84, 26); g.fillStyle = '#2a2622'; g.fillText('X = US', 56, 72); g.font = '700 9px Oswald, sans-serif'; g.fillText('EVACUATION ROUTE 7', 12, 22); }
  else if (kind === 'photos') { for (let i = 0; i < 9; i++) { g.save(); g.translate(18 + (i % 3) * 44 + rnd() * 6, 20 + Math.floor(i / 3) * 40 + rnd() * 6); g.rotate((rnd() - .5) * .4); g.fillStyle = '#ece6d6'; g.fillRect(-15, -15, 30, 30); g.fillStyle = ['#6a7a8a', '#8a7a5a', '#5a6a4a', '#7a6a70'][i % 4]; g.fillRect(-12, -12, 24, 19);
      g.fillStyle = 'rgba(40,30,24,.6)'; g.beginPath(); g.arc(-3, -4, 4, 0, 6.28); g.fill(); g.fillRect(-7, 0, 9, 7); if (i % 2) { g.beginPath(); g.arc(6, -2, 3.4, 0, 6.28); g.fill(); g.fillRect(3, 1, 7, 6); } g.fillStyle = '#a8302a'; g.fillRect(-1.5, -16, 3, 3); g.fillStyle = '#3a3430'; g.fillRect(-10, 10, 14 + rnd() * 6, 1.5); g.restore(); }
    g.strokeStyle = 'rgba(170,40,30,.7)'; g.lineWidth = 1; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(18 + rnd() * 90, 10 + rnd() * 100); g.lineTo(18 + rnd() * 90, 10 + rnd() * 100); g.stroke(); } }
  else if (kind === 'mirror') { g.fillStyle = '#5a5248'; g.fillRect(0, 0, w, h); g.fillStyle = '#7c8a8e'; g.fillRect(8, 8, w - 16, h - 16); const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(8, 8, w - 16, h - 16);
    g.strokeStyle = 'rgba(230,236,236,.85)'; g.lineWidth = 1.5; const cx = w * .42, cy = h * .38; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(cx, cy); let x = cx, y = cy; const a = i / 9 * 6.28 + rnd() * .4; for (let k = 0; k < 4; k++) { x += Math.cos(a + (rnd() - .5) * .6) * 18; y += Math.sin(a + (rnd() - .5) * .6) * 18; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = 'rgba(60,50,40,.35)'; for (let i = 0; i < 300; i++) g.fillRect(8 + rnd() * (w - 16), 8 + rnd() * (h - 16), 1, 1); } });
  return DECAL[kind] = t; }
function decalMesh(o) { const mir = o.kind === 'mirror' || o.kind === 'board' || o.kind === 'menu'; const mat = new THREE.MeshStandardMaterial({ map: decalTex(o.kind), transparent: !mir, depthWrite: false, roughness: o.kind === 'puddle' || o.kind === 'oil' ? .08 : o.kind === 'wet' ? .04 : o.kind === 'mirror' ? .2 : 1, metalness: o.kind === 'mirror' ? .5 : 0, polygonOffset: true, polygonOffsetFactor: -3 });
  if (BLOOD_SET[o.kind]) { const age = o.age ?? 1; mat.color.setHex(BLOOD_AGES[age][1]).multiplyScalar(1.15); mat.roughness = age === 0 ? .22 : age === 4 ? .5 : .9; }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), mat); m.receiveShadow = true; m.castShadow = false; m.renderOrder = 1; if (o.floor || o.ceil) { const g = new THREE.Group(); m.rotation.x = o.ceil ? Math.PI / 2 : -Math.PI / 2; g.add(m); return g; } if (o.rz) m.rotation.z = o.rz; return m; }
// blood decals follow the Blood & Gore setting (state.gore: 0 off, 1 low, 2 medium, 3 full)
const GORE_DECALS = new Set(['blood', 'trail', ...Object.keys(BLOOD_SET)]);
const isGore = o => (o.type === 'decal' && GORE_DECALS.has(o.kind)) || (o.type === 'remains' && o.kind === 'fresh');
function applyGore() { for (const o of Wd.decor) if (o.g && isGore(o)) o.g.visible = (state.gore ?? 3) > 0; }
// every decal kind the studio can place, with a canvas preview for the library
const DECAL_KINDS = [...Object.keys(BLOOD_SET), 'blood', 'trail', 'puddle', 'oil', 'soot', 'burn', 'mold', 'moss', 'stain', 'water', 'rustst', 'dirt', 'leaves', 'papers', 'crack', 'peel', 'torn', 'cobweb', 'vines',
  'tally', 'warn', 'drawing', 'missing', 'calendar', 'banner', 'evacmap', 'photos', 'board', 'menu', 'mirror', 'manhole', 'drain', 'helipad', 'arrow', 'hatch', 'yline', 'crossfloor', 'pbay', 'pdisabled', 'wayRed', 'wayBlue', 'wayGreen', 'xcode', 'gr_dead', 'gr_meds', 'gr_roof', 'gr_bitten', 'gr_forgive', 'gr_help', 'gr_nogod', 'gr_where', 'gr_prayed', 'gr_risen', 'gr_repent', 'gr_heaven', 'gr_john', 'gr_still', 'gr_amen', 'gr_notyou', 'scuff', 'dustprints', 'wheeltrack', 'ceilring', 'wet', 'tilegap', 'scratches', 'plume'];
const decalPreview = (kind, age) => { const t = decalTex(kind), im = t.image; if (!im || !im.toDataURL) return ''; if (!BLOOD_SET[kind]) return im.toDataURL();
  // blood is drawn white and tinted by age when shown, so tint the preview the same way
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#' + BLOOD_AGES[age ?? 1][1].toString(16).padStart(6, '0'); g.fillRect(0, 0, c.width, c.height); return c.toDataURL(); };
// street signs: post(s) + painted plate
function signPlate(kind) { return pxTex(128, kind === 'stop' ? 128 : 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
  if (kind === 'stop') { g.fillStyle = '#e8e2d4'; const oct = r => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 6.28; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.fill(); }; oct(62); g.fillStyle = '#9c2a22'; oct(56); g.fillStyle = '#e8e2d4'; g.font = '700 34px Oswald, Impact, sans-serif'; g.fillText('STOP', 64, 66); }
  else if (kind === 'quar') { g.fillStyle = '#d8c03a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1c1a18'; g.fillRect(3, 3, w - 6, 3); g.fillRect(3, h - 6, w - 6, 3); g.font = '700 17px Oswald, Impact, sans-serif'; g.fillText('QUARANTINE ZONE', 64, 22); g.font = '700 12px Oswald, Impact, sans-serif'; g.fillText('NO ENTRY  •  ORDER 7-12', 64, 44); }
  else { g.fillStyle = '#2f5e3e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8e2d4'; g.lineWidth = 2; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#e8e2d4'; g.font = '700 15px Oswald, Impact, sans-serif'; g.fillText('EVACUATION', 58, 22); g.fillText('ROUTE', 58, 42); g.beginPath(); g.moveTo(98, 24); g.lineTo(116, 32); g.lineTo(98, 40); g.fill(); }
  g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 500; i++) { g.fillStyle = rnd() < .5 ? 'rgba(110,60,30,.6)' : 'rgba(40,30,20,.4)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); }
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(rnd() * w, rnd() * h, 1.5, 0, 6.28); g.fill(); } }); }
function streetSign(o, sd) { const g = new THREE.Group(), k = o.kind, wide = k === 'quar', ph = k === 'stop' ? 2.5 : wide ? 3 : 2.2;
  for (const dx of wide ? [-1.1, 1.1] : [0]) { const p = signPost(ph, sd + dx * 10); p.position.x = dx; g.add(p); }
  const w = wide ? 2.8 : k === 'stop' ? .75 : 1.1, h = wide ? 1.4 : k === 'stop' ? .75 : .55, tex = signPlate(k);
  const plateFace = (flip) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial(flip ? { color: 0x6a6862, alphaMap: tex, transparent: true, alphaTest: .4, roughness: .6, metalness: .5 } : { map: tex, transparent: true, alphaTest: .4, roughness: .7, metalness: .3 })); m.castShadow = true; if (flip) { m.rotation.y = Math.PI; m.position.z = -.05; } return m; };
  const plate = new THREE.Group(); plate.add(plateFace(false), plateFace(true)); if (k !== 'stop') boxM(w + .06, h + .06, .02, signEdge, 0, 0, -.025, plate);
  plate.position.set(0, ph - h / 2 - .05, .16); plate.rotation.z = (Wd.hash(sd, 3) - .5) * .08; g.add(plate);
  for (const dx of wide ? [-1.1, 1.1] : [0]) boxM(.08, .1, .12, signEdge, dx, ph - .25, .04, g), boxM(.08, .1, .12, signEdge, dx, ph - h + .1, .04, g); g.rotation.x = (Wd.hash(sd, 4) - .5) * .06; return g; }
// ---- Phase B6 road signs: US-style highway signs gone rusty, bent and shot up, and plywood signs survivors painted ----
const RS_TEX = new Map(), RS_SIZE = { speed55: [.6, .76], speed35: [.6, .76], route: [.6, .6], curve: [.76, .76], town: [1.5, .55], bridgeice: [.76, .76], bridgeout: [.76, .76], county: [1.2, .24], hand: [1.3, .95] };
function rsTex(kind, text, sd) { const key = kind + '|' + (text || '') + '|' + (sd & 3); let t = RS_TEX.get(key); if (t) return t; const [w0, h0] = RS_SIZE[kind];
  t = pxTex(128, Math.max(16, Math.round(128 * h0 / w0 / 4) * 4), (g, w, h) => { g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; const F = (px) => `700 ${px}px Oswald, Impact, sans-serif`;
    const lines = (arr, px, col, y0, gap) => { g.fillStyle = col; g.font = F(px); arr.forEach((l, i) => g.fillText(l, w / 2, y0 + i * gap)); };
    const dia = (col, edge) => { g.fillStyle = edge; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w, h / 2); g.lineTo(w / 2, h); g.lineTo(0, h / 2); g.fill(); g.fillStyle = col; g.beginPath(); g.moveTo(w / 2, 6); g.lineTo(w - 6, h / 2); g.lineTo(w / 2, h - 6); g.lineTo(6, h / 2); g.fill(); };
    if (kind === 'speed55' || kind === 'speed35') { g.fillStyle = '#e6e2d6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1c1a18'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); lines(['SPEED', 'LIMIT'], 22, '#1c1a18', 30, 26); lines([kind.slice(5)], 52, '#1c1a18', 112, 0); }
    else if (kind === 'route') { g.fillStyle = '#1c1a18'; g.fillRect(0, 0, w, h); g.fillStyle = '#e6e2d6'; g.beginPath(); g.moveTo(14, 14); g.quadraticCurveTo(w / 2, 4, w - 14, 14); g.lineTo(w - 18, h * .62); g.quadraticCurveTo(w / 2, h - 4, 18, h * .62); g.closePath(); g.fill(); lines(['9'], 64, '#1c1a18', h * .48, 0); }
    else if (kind === 'curve') { dia('#d8b43a', '#1c1a18'); g.strokeStyle = '#1c1a18'; g.lineWidth = 10; g.beginPath(); g.moveTo(54, 100); g.quadraticCurveTo(50, 56, 82, 44); g.stroke(); g.fillStyle = '#1c1a18'; g.beginPath(); g.moveTo(76, 28); g.lineTo(98, 44); g.lineTo(76, 60); g.fill(); }
    else if (kind === 'bridgeout') { dia('#d0702c', '#1c1a18'); lines(['BRIDGE', 'OUT'], 24, '#1c1a18', 52, 28); }
    else if (kind === 'bridgeice') { g.fillStyle = '#d8b43a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1c1a18'; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10); lines(['BRIDGE', 'ICES', 'BEFORE', 'ROAD'], 22, '#1c1a18', 24, 27); }
    else if (kind === 'town') { g.fillStyle = '#2f5e3e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e6e2d6'; g.lineWidth = 2; g.strokeRect(3, 3, w - 6, h - 6); const [a, b] = (text || 'RIVERSIDE 2').split(/ (?=\d+$)/); g.textAlign = 'left'; lines([a], 18, '#e6e2d6', h / 2 + 1, 0); g.textAlign = 'right'; g.fillText(b || '', w - 10, h / 2 + 1); g.textAlign = 'center'; }
    else if (kind === 'county') { g.fillStyle = '#2f5e3e'; g.fillRect(0, 0, w, h); g.fillStyle = '#e6e2d6'; g.font = F(Math.min(20, Math.floor(200 / Math.max(6, (text || '').length)))); g.fillText((text || '').replace(' ROAD', ' RD'), w / 2, h / 2 + 1); }
    else if (kind === 'hand') { // plywood, spray paint
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = 150 + Math.sin(y * .9 + Math.sin(x * .05) * 3) * 10 + (rnd() - .5) * 18; g.fillStyle = `rgb(${v * .82},${v * .66},${v * .46})`; g.fillRect(x, y, 1, 1); }
      g.fillStyle = 'rgba(60,40,24,.5)'; g.fillRect(0, h * .5, w, 1); const L = (text || 'TURN BACK').split('|'), px = Math.min(30, Math.floor(h / L.length * .7), Math.floor(230 / Math.max(...L.map(l => l.length)))), col = (sd & 1) ? '#8a1c16' : '#161412';
      g.save(); g.translate(w / 2, h / 2); g.rotate(((sd >> 2) % 5 - 2) * .03); g.fillStyle = col; g.font = `700 ${px}px "Permanent Marker", Impact, sans-serif`; L.forEach((l, i) => g.fillText(l, (rnd() - .5) * 4, (i - (L.length - 1) / 2) * px * 1.05)); g.restore();
      g.fillStyle = col; for (let i = 0; i < 40; i++) g.fillRect(rnd() * w, rnd() * h, 1, 1 + rnd() * 3); }
    if (kind !== 'hand') { g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 420; i++) { g.fillStyle = rnd() < .5 ? 'rgba(110,60,30,.55)' : 'rgba(40,30,20,.35)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); }
      g.fillStyle = 'rgba(200,190,170,.25)'; for (let i = 0; i < 6; i++) g.fillRect(0, rnd() * h, w, 1 + rnd() * 3); /* sun-faded bands */
      g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2 + (sd % 4); i++) { g.beginPath(); g.arc(rnd() * w, rnd() * h, 1.6, 0, 6.28); g.fill(); } g.globalCompositeOperation = 'source-over'; } });
  RS_TEX.set(key, t); return t; }
const rsBack = new THREE.MeshStandardMaterial({ color: 0x6a6862, roughness: .6, metalness: .5, side: THREE.FrontSide });
function roadSign(o, sd) { const kind = o.kind || RSIGN_KINDS[((o.v ?? 0) % RSIGN_KINDS.length + RSIGN_KINDS.length) % RSIGN_KINDS.length], outer = new THREE.Group(), g = new THREE.Group(); outer.add(g);
  if (kind === 'stop' || kind === 'quar' || kind === 'evac') g.add(streetSign({ kind }, sd));
  else { const [w, h] = RS_SIZE[kind], hand = kind === 'hand', ph = hand ? 1.6 : kind === 'county' ? 2.9 : kind === 'town' ? 2.6 : 2.3, tex = rsTex(kind, o.text, sd);
    for (const dx of hand ? [-w * .38, w * .38] : kind === 'town' ? [-w * .3, w * .3] : [0]) { if (hand) boxM(.09, ph, .09, paintMat([92, 72, 50], 0), dx, ph / 2, .02, g); else { const p = signPost(ph, sd + dx * 10); p.position.x = dx; g.add(p); } }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: .4, roughness: hand ? .95 : .7, metalness: hand ? 0 : .3 })), back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), hand ? new THREE.MeshStandardMaterial({ color: 0x8a7452, roughness: 1 }) : new THREE.MeshStandardMaterial({ color: 0x6a6862, alphaMap: tex, transparent: true, alphaTest: .4, roughness: .6, metalness: .5 }));
    front.castShadow = true; back.rotation.y = Math.PI; back.position.z = -.02; const plate = new THREE.Group(); plate.add(front, back); plate.position.set(0, ph - h / 2 - (hand ? .25 : .05), hand ? .07 : .16); plate.rotation.z = (Wd.hash(sd, 3) - .5) * (hand ? .16 : .08); g.add(plate); }
  if (o.fallen) { g.rotation.x = -Math.PI / 2 + .06; g.position.y = .08; g.position.z = -.3; } else if (o.lean) g.rotation.z = o.lean * (sd & 1 ? 1 : -1); else g.rotation.x = (Wd.hash(sd, 4) - .5) * .06;
  return outer; }
// wrecked vehicles on the roads: the car models, shared per kind and look (cloned), stalled, rolled on their side, upside down or nose down
const WRECK_T = new Map(), VEHK2 = new Set(['van', 'ambulance', 'ambopen', 'suv', 'bus', 'reefer']);
function wreckVisual(o, sd) { const kind = o.kind || WRECK_KINDS[((o.v ?? 0) % WRECK_KINDS.length + WRECK_KINDS.length) % WRECK_KINDS.length], key = kind + '|' + (Math.abs(sd) % 5); let t = WRECK_T.get(key);
  if (!t) { t = VEHK2.has(kind) ? vehModel(kind, Math.abs(sd) % 5 + 3) : carModel(kind, Math.abs(sd) % 5 + 3); WRECK_T.set(key, t); }
  const m = t.clone(), outer = new THREE.Group(), inner = new THREE.Group(); inner.add(m); outer.add(inner);
  if (o.flip) { m.rotation.z = Math.PI; m.position.y = 2.35; } else if (o.tip) { inner.rotation.z = Math.PI / 2; inner.position.y = kind === 'bus' ? 1.8 : 1.4; } if (o.rx) { inner.rotation.x = o.rx; inner.position.y += 1.2; }
  return outer; }
EXT.rsign = (o, seed) => roadSign(o, seed); EXT.wreck = (o, seed) => wreckVisual(o, seed);
function buildDecor() { for (const o of Wd.decor) if (!o.forest) decorVisual(o); } /* forest trees stream in (forest.js) */
// Shared prop models (see furnTpl in furniture.js): one model per type/look/condition/text and one of DVAR seed variants; placed
// props are clones. Critters and dead screens keep their own (they hold live object references in userData).
const DCACHE = new Map(), DVAR = 5, DOWN = new Set(['pigeons', 'rats', 'deadscreen']);
const ROD_G = new THREE.BoxGeometry(.025, 1, .025), ROD_M = new THREE.MeshStandardMaterial({ color: 0x5a5c5e, roughness: .6, metalness: .4 }); ROD_G.userData.shared = true;
// a knocked-over stand or trolley drawn below its origin is raised to rest on the floor (wall and ceiling pieces are left alone)
const _rb = new THREE.Box3(), _rb2 = new THREE.Box3();
function restOnFloor(type, t) { const M = HOSP_PROPS[type]; if (!M || M.mount === 'wall' || M.mount === 'ceil') return t; t.updateMatrixWorld(true); _rb.makeEmpty();
  t.traverse(q => { if (!q.isMesh || !q.geometry || !q.geometry.boundingBox || q.userData.noRay) return; _rb2.copy(q.geometry.boundingBox).applyMatrix4(q.matrixWorld); _rb.union(_rb2); });
  if (_rb.isEmpty() || _rb.min.y > -.02) return t; const g = new THREE.Group(); t.position.y -= _rb.min.y; g.add(t); return g; }
function smallShared(o, sd) { if (DOWN.has(o.type)) return smallProp(o.type, sd, o.cond ?? 2, o.v, o.text);
  const sv = ((sd % DVAR) + DVAR) % DVAR, k = o.type + '|' + sv + '|' + (o.cond ?? 2) + '|' + (o.v ?? '') + '|' + (o.text ?? ''); let t = DCACHE.get(k);
  if (!t) { t = smallProp(o.type, sv * 7919 + 13, o.cond ?? 2, o.v, o.text); t.traverse(q => { if (q.geometry) { q.geometry.userData.shared = true; freeOnUpload(q.geometry); } }); t = restOnFloor(o.type, t); DCACHE.set(k, t); }
  return t.clone(); }
function decorVisual(o) { { if (o.g) removeDecorVisual(o); const sd = o.sd ?? ((o.x * 7 + o.z * 13) | 0); let m;
  if (o.type === 'tag') { m = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), new THREE.MeshStandardMaterial({ map: tagTex(o), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 })); m.receiveShadow = true; }
  else if (o.type === 'post') m = signPost(o.h, sd);
  else if (o.type === 'rug') { m = rugModel(o.w, o.d, sd); m.castShadow = false; }
  else if (o.type === 'clutter') { m = clutterModel(sd); m.castShadow = false; }
  else if (o.type === 'frame') { m = new THREE.Mesh(new THREE.PlaneGeometry(o.small ? .24 : .7, o.small ? .19 : .55), new THREE.MeshStandardMaterial({ map: frameTex(sd, o.photo), roughness: .9, side: o.small ? THREE.DoubleSide : THREE.FrontSide }));
    if (o.small) { const g = new THREE.Group(); m.position.y = .095; m.rotation.x = -.18; g.add(m); m = g; } else m.rotation.z = (rnd() - .5) * .12; }
  else if (o.type === 'decal') { m = decalMesh(o); }
  else if (o.type === 'veh') { m = vehModel(o.kind, sd); if (o.tip) { const g2 = new THREE.Group(); m.rotation.z = Math.PI / 2; m.position.y = o.kind === 'moto' ? .42 : o.kind === 'bike' ? .1 : 0; g2.add(m); m = g2; } }
  else if (o.type === 'sign') { m = streetSign(o, sd); }
  else if (o.type === 'rsign') { m = roadSign(o, sd); }
  else if (o.type === 'wreck') { m = wreckVisual(o, sd); }
  else if (o.type === 'light') { m = lightVisual(o, sd); }
  else if (o.type === 'letters') { m = lettersModel(o, sd, o.cond ?? 2); }
  else if (o.type === 'remains') { m = remainsModel(o, sd); }
  else if (o.type === 'skull' || o.type === 'bones' || o.type === 'bonepile') { m = boneModel(o.type, sd); m.castShadow = false; }
  else if (o.type === 'shaft') { m = lightShaft(o, sd); }
  else if (o.type === 'mtree' || o.type.startsWith('mt_')) { m = treeVisual(o, o.forest ? [0, state.forestFull ?? 22, null] : undefined); }
  else if (o.type === 'mist') { m = mistVisual(o, sd); }
  else if (SMALL.has(o.type)) { m = smallShared(o, sd); if (o.tip) m.rotation.z = Math.PI / 2; if (['rubble', 'glass', 'litter', 'clothes', 'towel', 'letter', 'planks', 'ctiles', 'drywall', 'books', 'meal', 'dishes', 'cans', 'shoes', 'wires', 'dogbowl', 'tp', 'toycar', 'cake', 'papers', 'medwaste', 'pillspill', 'gowns', 'ivbag'].includes(o.type)) m.castShadow = false; if (o.tip) { const g = new THREE.Group(); g.add(m); m = g; } }
  else if (o.type === 'candle') { m = candle(); candleL.position.set(o.x, o.y + .35, o.z); scene.add(candleL); }
  else if (o.type === 'bed') { m = bedModel(sd); furn.push({ m, cells: o.cells, y: o.y }); }
  else m = { awning: () => awningModel(o.len, o.a, o.b, sd), ac: () => acUnit(sd), roof: () => roofUnit(sd), pipe: () => drainPipe(o.h, sd), bag: () => trashBag(sd), tyre: () => tyre(sd), pallet: () => pallet(sd), barrel: () => barrel(sd) }[o.type]();
  if (SWAY_SET.has(o.type) && m.isMesh) { const g = new THREE.Group(); g.add(m); m = g; }
  if (o.hang > 0 && !m.isMesh) { for (const sx of [-.62, .62]) { const rod = new THREE.Mesh(ROD_G, ROD_M); rod.scale.y = o.hang; rod.position.set(sx, .5 + o.hang / 2, .03); m.add(rod); } } // a sign hung from the ceiling on two rods
  m.position.set(o.x, o.y, o.z); m.rotation.y = o.ry; if (isGore(o) && (state.gore ?? 3) === 0) m.visible = false; scene.add(m); o.g = m; if (o.onDoor && hooks.doorDecor) { hooks.doorDecor(o); return; } if (o.type === 'deadscreen') addScreen(o, m); if (!NO_CT.has(o.type) && !SWAY_SET.has(o.type) && o.type !== 'mtree' && !o.type.startsWith('mt_')) addContact(m, o.x, o.y, o.z); } }
function removeDecorVisual(o) { if (!o.g) return; if (o.onDoor && hooks.doorDecorOff) hooks.doorDecorOff(o); if (o.g.parent) o.g.parent.remove(o.g); if (o.g.userData.tree) { const keep = o._own && o._own.G; o.g.traverse(m => { if (m.geometry && m.geometry.userData.own && (!keep || (m.geometry !== keep.wood && m.geometry !== keep.leaf))) m.geometry.dispose(); }); for (const G of o.g.userData.shared || []) G.users--; o.g.userData.shared = []; } /* the current own slab stays for the redraw */ if (o.g.userData.pud) scene.remove(o.g.userData.pud); if (o.type === 'light') { const i = LIT.indexOf(o); if (i >= 0) LIT.splice(i, 1); } if (o.type === 'bed') { const i = furn.findIndex(f => f.m === o.g); if (i >= 0) furn.splice(i, 1); } o.g = null; }
function buildPoles() { const wood = paintMat([84, 62, 42], 0), wireM = new THREE.LineBasicMaterial({ color: 0x15110e });
  const tops = Wd.poles; for (const [x, y, z] of tops) { const g = new THREE.Group(); boxM(2.6, .18, .18, wood, 0, 0, 0, g); g.position.set(x, y, z); scene.add(g); }
  for (let i = 0; i < tops.length - 1; i++) for (const off of [-1.1, 0, 1.1]) { const a = tops[i], b = tops[i + 1], pts = [];
    for (let t = 0; t <= 1.001; t += .1) pts.push(new THREE.Vector3(a[0] + off, a[1] + .1 - Math.sin(t * Math.PI) * .8, a[2] + (b[2] - a[2]) * t));
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireM)); } }
let noteMesh = null;
function buildNote() { const [x, y, z] = Wd.spawns.note; noteMesh = new THREE.Mesh(new THREE.PlaneGeometry(.34, .44), new THREE.MeshStandardMaterial({ map: pxTex(16, 20, (g, w, h) => {
  speck(g, w, h, [226, 218, 196], 10); g.fillStyle = '#5a4a3a'; for (let r = 3; r < 18; r += 2) g.fillRect(2, r, 6 + (rnd() * 6 | 0), 1); }), emissive: 0x333022 }));
  noteMesh.rotation.x = -Math.PI / 2; noteMesh.rotation.z = .3; noteMesh.position.set(x, y, z); scene.add(noteMesh); }

// ---- placed lights: fixtures glow on their own; a small fixed pool of real point lights goes to the nearest lit ones ----
// modes: on, dim, flicker, off. The pool never changes size, so shaders never recompile when lights come and go.
const LIT = [], POOL = [], POOL_N = 4;
for (let i = 0; i < POOL_N; i++) { const l = new THREE.PointLight(0xffffff, 0, 8, 2); l.castShadow = false; scene.add(l); POOL.push(l); }
// light states: on, dim, flicker (fluorescent stutter), buzz (on, with a nervous wobble and rare drop-outs), dying (slow breathing, mostly dim),
// sparking (dark, with bursts of light and sparks), swing (hangs loose and sways, the light moving with it), off
const LIGHT_MODES = ['on', 'dim', 'flicker', 'buzz', 'dying', 'sparking', 'swing', 'off'];
// colour of the light (auto = the fitting's own); reach = how far and how bright (also the size of its beam)
const LIGHT_TINTS = { auto: ['Fitting colour', null], warm: ['Warm', 0xffc480], neutral: ['Neutral', 0xfff2e0], cool: ['Cool white', 0xdde8ff], sodium: ['Sodium orange', 0xff9a3c], green: ['Sick green', 0xc4ffcc], red: ['Red', 0xff3a24], blue: ['Blue', 0x80a4ff] };
const LIGHT_SIZES = [[.6, 'Small'], [1, 'Normal'], [1.5, 'Large'], [2.2, 'Huge']];
const tintOf = (o) => { const T = LIGHT_TINTS[o.tint]; return T && T[1] !== null ? T[1] : (LIGHT_KINDS[o.kind] || LIGHT_KINDS.panel).color; };
const LCACHE = new Map(); /* light fittings share their model too; the lamp materials are cloned per light so each can glow on its own */
const lightShared = (kind, sd, cond) => { const sv = ((sd % DVAR) + DVAR) % DVAR, k = kind + '|' + sv + '|' + cond; let t = LCACHE.get(k);
  if (!t) { t = lightModel(kind, sv * 7919 + 13, cond); t.traverse(q => { if (q.geometry) { q.geometry.userData.shared = true; freeOnUpload(q.geometry); } }); LCACHE.set(k, t); } return t.clone(); };
function lightVisual(o, sd) { const K = LIGHT_KINDS[o.kind] || LIGHT_KINDS.panel, g = lightShared(o.kind, sd, o.cond ?? 2), tint = tintOf(o); o.lampMats = []; o.tintC = new THREE.Color(tint);
  g.traverse(m => { if (m.userData.lamp) { m.material = m.material.clone(); o.lampMats.push(m.material); return; } if (Array.isArray(m.material) && m.material[2] === MATS[2]) { const lm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, emissive: tint });
    m.material = m.material.slice(); m.material[2] = lm; o.lampMats.push(lm); m.castShadow = false; } });
  o.dead = !!g.userData.dead; o.flk = 1; if (!o.dead) addBeam(o, g, tint);
  if (o.mode === 'swing' && K.mount !== 'wall') { const inner = new THREE.Group(); while (g.children.length) inner.add(g.children[0]); g.add(inner); o.swingG = inner; } else o.swingG = null;
  setLampGlow(o, (o.mode || 'on') === 'off' || o.dead ? 0 : o.mode === 'dim' ? .45 : o.mode === 'sparking' ? .03 : 1); if (!LIT.includes(o)) LIT.push(o); return g; }
function setLampGlow(o, k) { for (const m of o.lampMats || []) { m.emissiveIntensity = k * (m.emissiveMap ? 1.3 : 1.15); if (m.color && !m.map) m.color.setScalar(k > .05 ? 1 : .45); } setBeam(o, k); }
const hsh = n => { const s = Math.sin(n * 91.7 + 17.3) * 43758.5; return s - Math.floor(s); };
// brightness 0..1.5 for a light at time t, by its state
function lightLevel(o, t) { const sd = o.sd || 0;
  switch (o.mode) {
    case 'flicker': { const s = Math.sin(t * 13 + sd) + Math.sin(t * 31.7 + sd * 3) * .6, off = Math.sin(t * .7 + sd) > .55 && s > .2; return off ? .05 : s > 1.15 ? .25 : 1; }
    case 'buzz': { const w = .9 + .1 * Math.sin(t * 100 + sd) * Math.sin(t * 7.3 + sd), slot = Math.floor(t * 3 + sd), drop = hsh(slot + sd) < .06; return drop ? .15 : w; }
    case 'dying': { const slot = Math.floor(t / 2.5 + sd), outage = hsh(slot * 3 + sd) < .3; if (outage) return .02; const b = .5 + .5 * Math.sin(t * 1.3 + sd); return .08 + .42 * b * b + (Math.sin(t * 40 + sd) > .97 ? .3 : 0); }
    case 'sparking': { const cyc = t * .45 + (sd % 50), slot = Math.floor(cyc), ph = cyc - slot; if (hsh(slot + sd) < .65 && ph < .12) { const f = Math.sin(ph * 180) > 0 ? 1.5 : .1; if (!o._sp || o._sp !== slot) { o._sp = slot; o._fire = true; } return f; } return .03; }
    case 'dim': return .45; case 'off': return 0; default: return 1; } }
let lightT = 0; const SAT_TINT = { red: .5, green: .7, blue: .6 }; // coloured gels lose most of the light
function updateLights(dt, t) { lightT -= dt; const cp = camera.position;
  for (const o of LIT) { if (o.dead || !o.g) continue; if (o.kind === 'beacon' && (o.mode || 'on') !== 'off') { o.flk = .25 + .75 * Math.max(0, Math.sin(t * 4 + o.sd)) ** 2; setLampGlow(o, o.flk); continue; }
    const m = o.mode || 'on'; if (o.swingG) { const a = .22 * (.6 + .4 * Math.sin(t * .17 + o.sd)), th = Math.sin(t * 1.35 + o.sd) * a; o.swingG.rotation.set(th, 0, Math.sin(t * .9 + o.sd * 2) * a * .6); }
    if (m === 'on' || m === 'dim' || m === 'off' || m === 'swing') continue;
    const k = lightLevel(o, t); if (Math.abs(k - o.flk) > .01) { o.flk = k; setLampGlow(o, Math.min(1.2, k)); }
    if (o._fire) { o._fire = false; const K = LIGHT_KINDS[o.kind] || LIGHT_KINDS.panel; if ((o.x - cp.x) ** 2 + (o.z - cp.z) ** 2 < 900) emitSparks(o.x, o.y + (K.mount === 'ceil' ? -.15 : K.mount === 'floor' ? (K.top || 1.2) : .1), o.z, 10 + Math.floor(Math.random() * 10)); } }
  if (lightT <= 0) { lightT = .25; const on = LIT.filter(o => o.g && o.g.parent && !o.dead && (o.mode || 'on') !== 'off').map(o => [o, ((o.x - cp.x) ** 2 + (o.y - cp.y) ** 2 + (o.z - cp.z) ** 2) / (o.size || 1)]).filter(a => a[1] < 900).sort((a, b) => a[1] - b[1]);
    POOL.forEach((l, i) => { l.userData.o = on[i] ? on[i][0] : null; }); }
  for (const l of POOL) { const o = l.userData.o; if (!o || !o.g) { l.intensity = 0; continue; } const K = LIGHT_KINDS[o.kind] || LIGHT_KINDS.panel, sz = o.size || 1;
    const off = K.mount === 'ceil' ? -.35 : K.mount === 'floor' ? (K.top || 1.5) : .3; l.position.set(o.x + (K.mount === 'wall' ? Math.sin(o.ry) * off : 0), o.y + (K.mount === 'wall' ? .2 : off), o.z + (K.mount === 'wall' ? Math.cos(o.ry) * off : 0));
    if (o.swingG) { l.position.x += Math.sin(o.swingG.rotation.z) * -.5; l.position.z += Math.sin(o.swingG.rotation.x) * .5; }
    l.color.copy(o.tintC || l.color.setHex(K.color)); l.distance = K.range * sz; l.intensity = K.power * Math.sqrt(sz) * (SAT_TINT[o.tint] || 1) * (o.mode === 'dim' ? .4 : o.mode === 'swing' || (o.mode || 'on') === 'on' ? 1 : o.flk); }
  updateAtmos(dt, t, LIT); }

export { BLOOD_SET as BLOOD_DECALS, buildDecor, decorVisual, removeDecorVisual, updateLights, LIGHT_MODES, LIGHT_TINTS, LIGHT_SIZES, applyGore, DECAL_KINDS, decalPreview, buildPoles, noteMesh, buildNote };
