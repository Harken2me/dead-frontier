// HUD bars, toasts, portrait, attributes and minimap.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import '../game/survival.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { characterModel, CHAR, CHAR_DEFAULT } from '../character.js';
import { state } from '../core/state.js';
import { $ } from '../core/util.js';
import { GUNS, itemWeight } from '../data/items.js';
import { CARRY_EQ, cur, eqItems, lookOf, slots } from '../game/inventory.js';
import { P } from '../game/player.js';
import { zombies } from '../game/zombies.js';
import { skinM, sleeve } from '../core/viewmodel.js';
import { ensurePrev, prevModel, prevR, prevScene } from './creator.js';
const { W, H, D, GY, B, get } = Wd;

// ---------- HUD bits ----------
const BARS = [['hp', '#e0443a', '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M9 16S2 11 2 6.5A3.5 3.5 0 0 1 9 4a3.5 3.5 0 0 1 7 2.5C16 11 9 16 9 16z" fill="#e0443a"/></svg>'],
  ['food', '#e3a33b', '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M5 2v6M3 2v4a2 2 0 0 0 4 0V2M5 8v8M13 2c-2 1-2 5-2 7h2v7" stroke="#e3a33b" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>'],
  ['water', '#4ea6e6', '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M9 2s5 6 5 9a5 5 0 0 1-10 0c0-3 5-9 5-9z" fill="#4ea6e6"/></svg>'],
  ['sleep', '#a98be0', '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M10.5 1L3.5 10h5l-1.5 7 7-9.5h-5z" fill="#a98be0"/></svg>'],
  ['wt', '#e8c04b', '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M7 3.5V2.5h4v1M3.5 9a5.5 5.5 0 0 1 11 0v6.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z" stroke="#e8c04b" stroke-width="1.5" fill="#e8c04b40"/><path d="M6 12h6v3H6z" fill="#e8c04b"/></svg>']];
$('bars').innerHTML = BARS.map(([k, c, ic]) => `<div class="bar">${ic}<div><span class="t" id="b_${k}"></span><div class="m"><i id="m_${k}" style="background:${c}"></i></div></div></div>`).join('');
function drawBars() { const w = slots.reduce((a, s) => a + (s ? itemWeight(s.k) * s.n : 0), 0) + eqItems().reduce((a, it) => a + it.weight * .5, 0);
  for (const [k, v, max] of [['hp', P.hp, 100], ['food', P.food, 100], ['water', P.water, 100], ['sleep', P.sleep, 100]]) { $('b_' + k).textContent = `${Math.ceil(v)} / ${max}`; $('m_' + k).style.width = v + '%'; }
  $('b_wt').textContent = `${w.toFixed(1)} / ${CARRY().toFixed(1)} kg`; $('m_wt').style.width = Math.min(100, w / CARRY() * 100) + '%'; const g = GUNS[cur()?.k]; if (g) { $('am').textContent = magOf(cur().k); $('ar').textContent = '/ ' + (P.am[g.am] || 0); $('amode').textContent = g.mode; } }
const magOf = k => { if (P.mags[k] === undefined) P.mags[k] = Math.ceil(GUNS[k].mag / 2); return P.mags[k]; };
function toast(t) { if (state.muteToast) return; const el = document.createElement('div'); el.className = 'toast'; el.textContent = t; $('toasts').appendChild(el); setTimeout(() => el.remove(), 2600); if ($('toasts').children.length > 5) $('toasts').firstChild.remove(); }
const cs = $('cstrip'), PXD = 2.4;
(() => { let h = ''; for (let a = -360; a <= 720; a += 15) { const n = ((a % 360) + 360) % 360, L = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[n];
  h += L ? `<span class="tk" style="left:${(a + 360) * PXD}px">${L}</span>` : `<i class="mk" style="left:${(a + 360) * PXD}px"></i>`; } cs.innerHTML = h + '<i class="q" id="cq"></i>'; })();
const face = $('face').getContext('2d');
const rgb = (c, k = 1) => `rgb(${c[0] * k | 0},${c[1] * k | 0},${c[2] * k | 0})`;
function drawFace(g, raw) { const o = { ...CHAR_DEFAULT, ...raw }, f = (c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); }; const sk = CHAR.skin[o.skin] || CHAR.skin[2], hc = CHAR.hairCol[o.hairCol] || CHAR.hairCol[1], tp = CHAR.cloth[o.topCol] || CHAR.cloth[0], ey = CHAR.eyes[o.eyes] || CHAR.eyes[0], hat = CHAR.cloth[o.hatCol ?? 3], nk = CHAR.neckCol[o.neckCol ?? 0];
  f('#2a2018', 0, 0, 16, 16); f(rgb(tp), 1, 14, 14, 2); if (o.top === 2 || o.top === 4) f(rgb(CHAR.cloth[o.under ?? 8]), 6, 14, 4, 2); f(rgb(sk), 2, 3, 12, 11); f(rgb(sk, .85), 6, 13, 4, 2);
  if (o.hair >= 1) { f(rgb(hc), 2, 2, 12, o.hair === 1 ? 2 : 3); f(rgb(hc), 2, 3, 1, o.hair >= 2 ? 5 : 2); if (o.hair !== 9) f(rgb(hc), 13, 3, 1, o.hair >= 2 ? 5 : 2); } if (o.hair === 3 || o.hair === 8) { f(rgb(hc), 3, 1, 2, 1); f(rgb(hc), 8, 1, 3, 1); f(rgb(hc), 1, 3, 1, 3); f(rgb(hc), 14, 3, 1, 3); } if (o.hair === 4) { f(rgb(hc), 1, 4, 2, 10); f(rgb(hc), 13, 4, 2, 10); }
  f(rgb(hc, .9), 4, 6, 3, 1); f(rgb(hc, .9), 9, 6, 3, 1); f('#e8e4dc', 4, 8, 3, 2); f('#e8e4dc', 9, 8, 3, 2); f(rgb(ey, .7), 5, 8, 2, 2); f(rgb(ey, .7), 10, 8, 2, 2); if (o.face === 1) { f(rgb(sk, .78), 4, 10, 3, 1); f(rgb(sk, .78), 9, 10, 3, 1); }
  f(rgb(sk, .8), 7, 9, 2, 2); f('#7a3e38', 6, 12, 4, 1); if (o.face === 3) f('#a85a52', 12, 6, 1, 5); if (o.face === 4) { g.globalAlpha = .5; for (const [x, y] of [[4, 10], [6, 11], [10, 10], [11, 11], [5, 11]]) f('#8c5032', x, y); g.globalAlpha = 1; }
  if (o.beard === 1) { g.globalAlpha = .45; f(rgb(hc), 3, 11, 10, 3); g.globalAlpha = 1; } if (o.beard === 2) { f(rgb(hc), 3, 11, 10, 3); f(rgb(hc), 5, 13, 6, 1); f('#7a3e38', 6, 12, 4, 1); } if (o.beard === 3) f(rgb(hc), 6, 13, 4, 2); if (o.beard === 4) f(rgb(hc), 5, 11, 6, 1);
  if (o.neck) f(rgb(o.neck === 1 ? nk : nk, .95), 2, 14, 12, 2); if ((o.extras || []).includes('collar')) f('#d6c8ac', 1, 14, 14, 2);
  if (o.hat === 1) { f(rgb(hat), 2, 0, 12, 5); f(rgb(hat, 1.12), 2, 4, 12, 1); } if (o.hat === 2) { f(rgb(hat), 2, 1, 12, 3); f(rgb(hat, .8), 1, 4, 14, 1); }
  if (o.hat === 3 || o.hat === 5) { f(rgb(hat), 4, 0, 8, 3); f(rgb(hat, .6), 4, 2, 8, 1); f(rgb(hat, 1.05), 0, 3, 16, 1); }
  if (o.hat === 4) { f('#8a8a86', 3, 2, 4, 3); f('#8a8a86', 9, 2, 4, 3); f('#607a7c', 4, 3, 2, 1); f('#607a7c', 10, 3, 2, 1); } if (o.hat === 5) { f('#8a8a86', 4, 4, 3, 2); f('#8a8a86', 9, 4, 3, 2); } }
const ATTRS = [['strength', 'S', 'Strength', 'Harder melee hits, carry more'], ['understanding', 'U', 'Understanding', 'Learn faster (more XP)'], ['resilience', 'R', 'Resilience', 'Hunger and thirst drain slower'], ['vigilance', 'V', 'Vigilance', 'Infected notice you later'],
  ['influence', 'I', 'Influence', 'How survivors treat you (companions, trade)'], ['vitality', 'V', 'Vitality', 'Take less damage, heal faster'], ['agility', 'A', 'Agility', 'Move faster'], ['luck', 'L', 'Luck', 'Find extra loot more often']];
const att = k => ((P.char && P.char.attr && P.char.attr[k]) ?? 3) - 3, STR = () => 1 + .07 * att('strength'), CARRY = () => 50 + 4 * att('strength') + CARRY_EQ();
const BGS = [['mechanic', 'Mechanic', 'Fixed cars on Route 9.', 'Crowbar, 4 scrap metal'], ['nurse', 'Nurse', 'Worked nights at County General.', 'First aid kit, 3 bandages'], ['deputy', 'Deputy', 'Wore a badge, once.', '24 pistol rounds'],
  ['carpenter', 'Carpenter', 'Built half the porches in town.', '16 planks, a paint can'], ['farmer', 'Farmer', 'Grew corn out past the river.', '3 canned beans, 3 water'], ['drifter', 'Drifter', 'Never stayed anywhere long.', '2 extra SURVIVAL points']];
const KIT = { mechanic: [['crowbar', 1], ['wrench', 1], ['scrap', 4]], nurse: [['medkit', 1], ['bandage', 3], ['sewkit', 1]], deputy: [['ammo', 24], ['flashlight', 1]], carpenter: [[null, 16], ['paint', 1], ['hammer', 1], ['saw', 1]], farmer: [['beans', 3], ['water', 3], ['knife', 1], ['lighter', 1]], drifter: [['lighter', 1], ['flashlight', 1]] };
const newChar = () => ({ ...structuredClone(CHAR_DEFAULT), bg: 'mechanic', attr: Object.fromEntries(ATTRS.map(a => [a[0], 3])) });
function portrait(c) { try { ensurePrev(); const cv = $('cprev'), pr = prevR.getPixelRatio(), w0 = cv.width, h0 = cv.height; prevR.setPixelRatio(1); prevR.setSize(96, 96, false);
  const m = characterModel(c, 7); m.rotation.y = .3; const vis = prevModel ? prevModel.visible : false; if (prevModel) prevModel.visible = false; prevScene.add(m); const cam = new THREE.PerspectiveCamera(20, 1, .1, 20); cam.position.set(0, 1.71, 1.45); cam.lookAt(0, 1.69, 0);
  prevScene.background = new THREE.Color(0x2a2018); prevR.render(prevScene, cam); prevScene.background = null; const fc = $('face'); fc.width = fc.height = 96; fc.getContext('2d').drawImage(cv, 0, 0, 96, 96, 0, 0, 96, 96);
  prevScene.remove(m); m.geometry.dispose(); if (prevModel) prevModel.visible = vis; prevR.setPixelRatio(pr); prevR.setSize(w0 / pr, h0 / pr, false); } catch (e) { console.warn(e); } }
function applyChar() { if (!P.char) return; const c = P.char = { ...structuredClone(CHAR_DEFAULT), ...P.char }; $('face').width = $('face').height = 16; const L = lookOf(); drawFace(face, L); portrait(L); $('pname').textContent = c.name || 'Survivor'; skinM.color.setRGB(...CHAR.skin[c.skin].map(v => (v / 255) ** 2.2)); sleeve.color.setRGB(...CHAR.cloth[L.topCol].map(v => (v / 255) ** 2.2)); if (skinM.map) { skinM.map = null; sleeve.map = null; skinM.needsUpdate = sleeve.needsUpdate = true; } drawBars && drawBars(); }
state.mapS = .75;
state.colCol = undefined;
const mapC = $('map').getContext('2d'), mapImg = mapC.createImageData(64, 64);
function colorAt(x, z) { for (let y = H - 1; y > 0; y--) { const id = get(x, y, z); if (id && id !== B.collide && id !== B.doorO) { const c = state.colCol[id]; const k = y > GY + 1 ? 1.15 : 1; return [c[0] * k, c[1] * k, c[2] * k]; } } return [0, 0, 0]; }
let topCols;
// B5 big maps: no whole-map colour table, just the 16 m columns around you, worked out when the map first needs them
const mapCols = new Map(); const lazyTop = (x, z) => { const n = (x >> 4) * 65536 + (z >> 4); let a = mapCols.get(n); if (!a) { if (mapCols.size > 400) mapCols.clear(); a = new Float32Array(768); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) a.set(colorAt((x & ~15) + i, (z & ~15) + j), (j * 16 + i) * 3); mapCols.set(n, a); } return [a, ((z & 15) * 16 + (x & 15)) * 3]; };
function computeTops() { if (Wd.LAZY) { topCols = null; mapCols.clear(); return; } topCols = new Float32Array(W * D * 3); for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) topCols.set(colorAt(x, z), (z * W + x) * 3); }
function mapTouch(x, z) { if (topCols) topCols.set(colorAt(x, z), (z * W + x) * 3); else mapCols.delete((x >> 4) * 65536 + (z >> 4)); }
function drawMap() { const s = Math.sin(P.yaw), c = Math.cos(P.yaw), d = mapImg.data;
  for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const u = (i - 32) * state.mapS, v = (j - 32) * state.mapS; const x = Math.floor(P.pos.x + u * c + v * s), z = Math.floor(P.pos.z - u * s + v * c); const o = (j * 64 + i) * 4;
    if (x < 0 || z < 0 || x >= W || z >= D) { d[o] = 60; d[o + 1] = 58; d[o + 2] = 38; } else if (topCols) { const k = (z * W + x) * 3; d[o] = topCols[k]; d[o + 1] = topCols[k + 1]; d[o + 2] = topCols[k + 2]; } else { const [a, k] = lazyTop(x, z); d[o] = a[k]; d[o + 1] = a[k + 1]; d[o + 2] = a[k + 2]; } d[o + 3] = 255; }
  for (const z of zombies) { if (z.dead) continue; const dx = z.pos.x - P.pos.x, dz = z.pos.z - P.pos.z; const u = (dx * c - dz * s) / state.mapS + 32, v = (dx * s + dz * c) / state.mapS + 32;
    if (u > 1 && v > 1 && u < 62 && v < 62) for (let q = -1; q <= 1; q++) for (let w = -1; w <= 1; w++) { const o = ((Math.floor(v) + q) * 64 + Math.floor(u) + w) * 4; d[o] = 230; d[o + 1] = 40; d[o + 2] = 30; } }
  mapC.putImageData(mapImg, 0, 0); }

export { drawBars, magOf, toast, cs, PXD, rgb, ATTRS, att, STR, CARRY, BGS, KIT, newChar, applyChar, colorAt, topCols, computeTops, drawMap, mapTouch };
