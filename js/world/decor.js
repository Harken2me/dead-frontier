// Decals, street signs, utility poles and the motel note.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './furniture.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { lightModel, LIGHT_KINDS, MATS, vehModel, smallProp, rugModel, clutterModel, signPost, candle, bedModel, awningModel, acUnit, roofUnit, drainPipe, trashBag, tyre, pallet, 
  barrel } from '../props.js';
import { rnd } from '../core/util.js';
import { state } from '../core/state.js';
import { scene, camera } from '../core/render.js';
import { boxM, paintMat, pxTex, signEdge, speck } from './scenery.js';
import { SMALL, candleL, frameTex, furn, tagTex } from './furniture.js';

// decals: flat canvas planes for blood, puddles, soot, mold, water stains, cracked mirrors
const DECAL = {};
const blob = (g, x, y, r, n = 9) => { g.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, rr = r * (.7 + rnd() * .5); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); };
function decalTex(kind) { if (DECAL[kind]) return DECAL[kind]; const S2 = 128; const t = pxTex(S2, S2, (g, w, h) => { g.clearRect(0, 0, w, h);
  if (kind === 'blood') { g.fillStyle = 'rgba(78,10,8,.85)'; blob(g, w * .5, h * .78, 18, 12); g.fillStyle = 'rgba(70,12,8,.55)'; for (let y = h * .75; y > h * .08; y -= 2) { const x = w * .5 + Math.sin(y * .05) * 6; g.fillRect(x - 7 + rnd() * 3, y, 12 - (h * .75 - y) * .05 + rnd() * 3, 3); }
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
function decalMesh(o) { const mir = o.kind === 'mirror' || o.kind === 'board' || o.kind === 'menu'; const mat = new THREE.MeshStandardMaterial({ map: decalTex(o.kind), transparent: !mir, depthWrite: false, roughness: o.kind === 'puddle' || o.kind === 'oil' ? .08 : o.kind === 'mirror' ? .2 : 1, metalness: o.kind === 'mirror' ? .5 : 0, polygonOffset: true, polygonOffsetFactor: -3 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), mat); m.receiveShadow = true; m.castShadow = false; m.renderOrder = 1; if (o.floor || o.ceil) { const g = new THREE.Group(); m.rotation.x = o.ceil ? Math.PI / 2 : -Math.PI / 2; g.add(m); return g; } if (o.rz) m.rotation.z = o.rz; return m; }
// blood decals follow the Blood & Gore setting (state.gore: 0 off, 1 low, 2 medium, 3 full)
const GORE_DECALS = new Set(['blood', 'trail']);
const isGore = o => o.type === 'decal' && GORE_DECALS.has(o.kind);
function applyGore() { for (const o of Wd.decor) if (o.g && isGore(o)) o.g.visible = (state.gore ?? 3) > 0; }
// every decal kind the studio can place, with a canvas preview for the library
const DECAL_KINDS = ['blood', 'trail', 'puddle', 'oil', 'soot', 'burn', 'mold', 'moss', 'stain', 'water', 'rustst', 'dirt', 'leaves', 'papers', 'crack', 'peel', 'torn', 'cobweb', 'vines',
  'tally', 'warn', 'drawing', 'missing', 'calendar', 'banner', 'evacmap', 'photos', 'board', 'menu', 'mirror', 'manhole', 'drain'];
const decalPreview = kind => { const t = decalTex(kind); return t.image && t.image.toDataURL ? t.image.toDataURL() : ''; };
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
function buildDecor() { for (const o of Wd.decor) decorVisual(o); }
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
  else if (o.type === 'light') { m = lightVisual(o, sd); }
  else if (SMALL.has(o.type)) { m = smallProp(o.type, sd, o.cond ?? 2, o.v); if (o.tip) m.rotation.z = Math.PI / 2; if (['rubble', 'glass', 'litter', 'clothes', 'towel', 'letter', 'planks', 'ctiles', 'drywall', 'books', 'meal', 'dishes', 'cans', 'shoes', 'wires', 'dogbowl', 'tp', 'toycar', 'cake'].includes(o.type)) m.castShadow = false; if (o.tip) { const g = new THREE.Group(); g.add(m); m = g; } }
  else if (o.type === 'candle') { m = candle(); candleL.position.set(o.x, o.y + .35, o.z); scene.add(candleL); }
  else if (o.type === 'bed') { m = bedModel(sd); furn.push({ m, cells: o.cells, y: o.y }); }
  else m = { awning: () => awningModel(o.len, o.a, o.b, sd), ac: () => acUnit(sd), roof: () => roofUnit(sd), pipe: () => drainPipe(o.h, sd), bag: () => trashBag(sd), tyre: () => tyre(sd), pallet: () => pallet(sd), barrel: () => barrel(sd) }[o.type]();
  m.position.set(o.x, o.y, o.z); m.rotation.y = o.ry; if (isGore(o) && (state.gore ?? 3) === 0) m.visible = false; scene.add(m); o.g = m; } }
function removeDecorVisual(o) { if (!o.g) return; scene.remove(o.g); if (o.type === 'light') { const i = LIT.indexOf(o); if (i >= 0) LIT.splice(i, 1); } if (o.type === 'bed') { const i = furn.findIndex(f => f.m === o.g); if (i >= 0) furn.splice(i, 1); } o.g = null; }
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
const LIGHT_MODES = ['on', 'dim', 'flicker', 'off'];
function lightVisual(o, sd) { const K = LIGHT_KINDS[o.kind] || LIGHT_KINDS.panel, g = lightModel(o.kind, sd, o.cond ?? 2); o.lampMats = [];
  g.traverse(m => { if (m.userData.lamp) { o.lampMats.push(m.material); return; } if (Array.isArray(m.material) && m.material[2] === MATS[2]) { const lm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, emissive: K.color });
    m.material = m.material.slice(); m.material[2] = lm; o.lampMats.push(lm); m.castShadow = false; } });
  o.flk = 1; setLampGlow(o, (o.mode || 'on') === 'off' ? 0 : o.mode === 'dim' ? .45 : 1); if (!LIT.includes(o)) LIT.push(o); return g; }
function setLampGlow(o, k) { for (const m of o.lampMats || []) { m.emissiveIntensity = k * (m.emissiveMap ? 1.3 : 1.15); if (m.color && !m.map) m.color.setScalar(k > .05 ? 1 : .45); } }
let lightT = 0;
function updateLights(dt, t) { lightT -= dt; const cp = camera.position;
  for (const o of LIT) { if (o.kind === 'beacon' && o.g && (o.mode || 'on') !== 'off') { o.flk = .25 + .75 * Math.max(0, Math.sin(t * 4 + o.sd)) ** 2; setLampGlow(o, o.flk); continue; } if (o.mode !== 'flicker' || !o.g) continue; // fluorescent flicker: mostly on, stutters and drop-outs
    const s = Math.sin(t * 13 + o.sd) + Math.sin(t * 31.7 + o.sd * 3) * .6, off = Math.sin(t * .7 + o.sd) > .55 && s > .2; o.flk = off ? .05 : s > 1.15 ? .25 : 1; setLampGlow(o, o.flk); }
  if (lightT <= 0) { lightT = .25; const on = LIT.filter(o => o.g && o.g.parent && (o.mode || 'on') !== 'off').map(o => [o, (o.x - cp.x) ** 2 + (o.y - cp.y) ** 2 + (o.z - cp.z) ** 2]).filter(a => a[1] < 900).sort((a, b) => a[1] - b[1]);
    POOL.forEach((l, i) => { l.userData.o = on[i] ? on[i][0] : null; }); }
  for (const l of POOL) { const o = l.userData.o; if (!o || !o.g) { l.intensity = 0; continue; } const K = LIGHT_KINDS[o.kind] || LIGHT_KINDS.panel;
    const off = K.mount === 'ceil' ? -.35 : K.mount === 'floor' ? 1.5 : .3; l.position.set(o.x + (K.mount === 'wall' ? Math.sin(o.ry) * off : 0), o.y + (K.mount === 'wall' ? .2 : off), o.z + (K.mount === 'wall' ? Math.cos(o.ry) * off : 0));
    l.color.setHex(K.color); l.distance = K.range; l.intensity = K.power * (o.mode === 'dim' ? .4 : o.mode === 'flicker' || o.kind === 'beacon' ? o.flk : 1); } }

export { buildDecor, decorVisual, removeDecorVisual, updateLights, LIGHT_MODES, applyGore, DECAL_KINDS, decalPreview, buildPoles, noteMesh, buildNote };
