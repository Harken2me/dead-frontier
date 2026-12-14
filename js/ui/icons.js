// Item icons, hotbar, attack button icons and prompt icons.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import '../game/inventory.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { CHAR } from '../character.js';
import { gunIcon, GUN_MODELS } from '../guns.js';
import { itemObject, renderIcon, wearCol } from '../items.js';
import { state } from '../core/state.js';
import { $, isTouch } from '../core/util.js';
import { flash } from '../core/render.js';
import { ITEMS, isBlock, isGun, itemLabel } from '../data/items.js';
import { countOf, cur, slots } from '../game/inventory.js';
import { updateVM } from '../core/viewmodel.js';
import { drawBars } from './hud.js';
import { setAimLock } from '../game/combat.js';
import { bagOpen, drawBag, iconURL } from './bag.js';
import { SET } from './settings.js';
const { DEF } = Wd;

// ---------- icons (pixel art, drawn here) ----------
state.LAYERS = undefined; state.LNAMES = undefined;
// every inventory icon is rendered from the same voxel model the item uses in the world (items.js)
const itemHint = k => { const it = ITEMS[k]; return it?.wear ? { slot: it.slot, col: wearCol(it.look, CHAR) } : null; };
const blockMatCache = new Map();
function blockMats(k) { if (blockMatCache.has(k)) return blockMatCache.get(k); const d = DEF[k], nm = n => n && n.endsWith('*') ? n.slice(0, -1) + '1' : n;
  const mk = n => { const L = state.LAYERS[state.LNAMES[nm(n)]]; const c = document.createElement('canvas'); c.width = c.height = 64; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(L), 64, 64), 0, 0);
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, transparent: !!d.cutout, alphaTest: .5, side: d.plant ? THREE.DoubleSide : THREE.FrontSide }); };
  const side = mk(d.plant ? 'plant0' : d.side || d.all), top = mk(d.plant ? 'plant0' : d.top || d.all); const m = d.plant ? [side] : [side, side, top, top, side, side]; blockMatCache.set(k, m); return m; }
const layerMatCache = new Map();
function layerMat(n, d) { const key = n + (d.cutout ? '|c' : ''); if (layerMatCache.has(key)) return layerMatCache.get(key); const L = state.LAYERS[state.LNAMES[n]]; const c = document.createElement('canvas'); c.width = c.height = 64;
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(L), 64, 64), 0, 0); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  const mt = new THREE.MeshStandardMaterial({ map: t }); layerMatCache.set(key, mt); return mt; }
function blockObj(k) { const d = DEF[k], g = new THREE.Group(), m = blockMats(k);
  if (d.plant) { for (const r of [Math.PI / 4, -Math.PI / 4]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m[0]); p.position.y = .5; p.rotation.y = r; g.add(p); } }
  else if (d.shape) { for (const [x0, y0, z0, x1, y1, z1, ln] of (d.conn ? Wd.connBoxes(k, d.conn === 'part' ? 3 | 16 | 32 : d.conn === 'pipe' || d.conn === 'duct' ? 3 | (d.conn === 'pipe' ? 128 : 0) : 0, true) : Wd.shapeBoxes(k, 0, true))) { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, Math.min(1, y1) - y0, z1 - z0), ln ? layerMat(ln, d) : m);
    b.position.set((x0 + x1) / 2 - .5, (y0 + Math.min(1, y1)) / 2, (z0 + z1) / 2 - .5); b.castShadow = b.receiveShadow = true; g.add(b); } if (d.shape !== 'ceil') g.rotation.y = Math.PI; }
  else { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m); b.position.y = .5; b.castShadow = b.receiveShadow = true; g.add(b); }
  g.userData.size = new THREE.Vector3(1, 1, 1); return g; }
const itemObj = k => isBlock(k) ? blockObj(k) : itemObject(k, itemHint(k));
function iconFor(k) { try { return renderIcon(itemObj(k), 64, GUN_MODELS[k] ? 'side' : undefined); } catch (e) { console.warn('icon', k, e); } return oldIcon(k); }
function oldIcon(k) { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const P = (col, pts) => { g.fillStyle = col; for (const [x, y, w = 1, h = 1] of pts) g.fillRect(x * 2, y * 2, w * 2, h * 2); };
  if (isBlock(k)) { const d = DEF[k]; const nm = n => n && n.endsWith('*') ? n.slice(0, -1) + '1' : n; const top = state.LAYERS[state.LNAMES[nm(d.top || d.all || d.side)]], side = state.LAYERS[state.LNAMES[nm(d.side || d.all)]];
    if (d.plant) { const pl = state.LAYERS[state.LNAMES.plant0]; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const i = ((y * 2) * 64 + x * 2) * 4; if (pl[i + 3] > 0) { g.fillStyle = `rgb(${pl[i]},${pl[i + 1]},${pl[i + 2]})`; g.fillRect(x, y, 1, 1); } } return c; }
    const px = (L, u, v, sh) => { const i = ((Math.floor(v * 63)) * 64 + Math.floor(u * 63)) * 4; return `rgba(${L[i] * sh},${L[i + 1] * sh},${L[i + 2] * sh},${L[i + 3] / 255})`; };
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { // isometric cube
      const X = x - 16, Y = y - 8; const u = (X / 14 + Y / 7) / 2 + .5, v = (Y / 7 - X / 14) / 2 + .5;
      if (u >= 0 && u <= 1 && v >= 0 && v <= 1 && y < 16) { g.fillStyle = px(top, u, v, 1); g.fillRect(x, y, 1, 1); continue; }
      if (x < 16 && x >= 2) { const vy = (y - 8 - (x - 2) * .5) / 15; if (vy >= 0 && vy <= 1 && y >= 8) { g.fillStyle = px(side, (x - 2) / 14, vy, .72); g.fillRect(x, y, 1, 1); } }
      if (x >= 16 && x < 30) { const vy = (y - 15 + (x - 16) * .5) / 15; if (vy >= 0 && vy <= 1) { g.fillStyle = px(side, (x - 16) / 14, vy, .52); g.fillRect(x, y, 1, 1); } } }
    return c; }
  if (k === 'paint') { P('#8a8c8e', [[4, 4, 8, 10]]); P('#6a6c6e', [[4, 4, 8, 1], [4, 13, 8, 1]]); P('#b84a3a', [[4, 7, 8, 4]]); P('#2a2a2c', [[6, 2, 4, 1], [5, 3, 1, 1], [10, 3, 1, 1]]); P('#d85a48', [[11, 5, 1, 2]]); }
  if (k === 'hatchet') { P('#6b4a2e', [[7, 4, 2, 11]]); P('#8a8f96', [[4, 2, 5, 4]]); P('#b9bec4', [[4, 2, 1, 4]]); P('#4a3220', [[7, 13, 2, 2]]); }
  if (k === 'pistol') { P('#2b2b2e', [[2, 5, 12, 3], [9, 8, 3, 6]]); P('#4a4a50', [[2, 5, 12, 1]]); P('#1a1a1c', [[8, 8, 1, 2]]); }
  if (k === 'revolver') { P('#9a9ca2', [[1, 5, 8, 2], [8, 4, 4, 4]]); P('#c0c2c8', [[1, 5, 8, 1]]); P('#6a4228', [[10, 8, 3, 5], [11, 12, 3, 2]]); P('#2a2a2c', [[8, 8, 2, 2]]); }
  if (k === 'smg') { P('#222224', [[1, 5, 12, 3], [6, 8, 2, 6], [10, 8, 2, 4]]); P('#3a3a3e', [[1, 5, 12, 1]]); P('#6a6c70', [[12, 6, 3, 1], [14, 6, 1, 3]]); }
  if (k === 'shotgun') { P('#2a2a2c', [[0, 5, 10, 1], [0, 6, 8, 1]]); P('#7a4a28', [[3, 6, 4, 2], [10, 5, 6, 3], [12, 8, 4, 2]]); P('#3a3a3e', [[8, 5, 3, 3]]); }
  if (k === 'pipegun') { P('#8a5a34', [[0, 6, 10, 2]]); P('#b0a080', [[9, 5, 7, 4]]); P('#2a2a2a', [[10, 5, 1, 4], [13, 5, 1, 4]]); P('#6a6c70', [[8, 5, 2, 4]]); }
  if (k === 'huntrifle') { P('#2a2a2c', [[0, 7, 8, 1], [4, 3, 6, 2]]); P('#7a4a28', [[5, 7, 6, 2], [10, 7, 6, 3], [12, 10, 4, 1]]); P('#1a1a1c', [[3, 3, 1, 2], [10, 3, 1, 2], [7, 5, 1, 2]]); }
  if (k === 'rifle') { P('#1e1e20', [[0, 6, 4, 1], [7, 5, 4, 3], [8, 8, 2, 5], [11, 8, 2, 3]]); P('#9a8462', [[3, 5, 5, 3], [11, 5, 5, 3], [14, 8, 2, 2]]); P('#2a2a2e', [[8, 3, 3, 2]]); P('#c04020', [[8, 3, 1, 1]]); }
  if (k === 'bow') { P('#6a4228', [[4, 1, 2, 2], [5, 3, 2, 3], [6, 6, 2, 4], [5, 10, 2, 3], [4, 13, 2, 2]]); P('#d8c8a0', [[3, 2, 1, 12]]); P('#a07848', [[2, 8, 13, 1]]); P('#8a8e92', [[14, 7, 2, 3]]); }
  if (k === 'machete') { P('#1e1e20', [[11, 11, 3, 3], [12, 13, 3, 2]]); P('#b8bcc2', [[3, 3, 2, 2], [4, 4, 2, 2], [5, 5, 2, 2], [6, 6, 2, 2], [7, 7, 2, 2], [8, 8, 2, 2], [9, 9, 2, 2]]); P('#8a2a20', [[5, 5, 1, 1], [8, 9, 1, 1]]); }
  if (k === 'knife') { P('#1e1e20', [[9, 9, 3, 3], [11, 11, 2, 2]]); P('#c0c4ca', [[4, 4, 2, 2], [5, 5, 2, 2], [6, 6, 2, 2], [7, 7, 2, 2]]); P('#5a5e62', [[8, 8, 2, 1], [8, 8, 1, 2]]); }
  if (k === 'fireaxe') { P('#8a5a34', [[3, 3, 1, 1], [4, 4, 1, 1], [5, 5, 1, 1], [6, 6, 1, 1], [7, 7, 1, 1], [8, 8, 1, 1], [9, 9, 1, 1], [10, 10, 1, 1], [11, 11, 1, 1], [12, 12, 1, 1], [13, 13, 1, 1]]); P('#a83224', [[1, 4, 4, 5], [3, 1, 4, 3]]); P('#c8ccd0', [[1, 7, 1, 3]]); P('#2a2a2a', [[12, 13, 2, 2]]); }
  if (k === 'bat') { P('#b89a66', [[2, 2, 4, 4], [5, 5, 3, 3], [7, 7, 2, 2], [9, 9, 2, 2], [11, 11, 1, 1], [12, 12, 1, 1]]); P('#2a2a2a', [[12, 12, 3, 3]]); P('#9aa0a6', [[1, 3, 1, 1], [3, 1, 1, 1], [6, 2, 1, 1], [2, 6, 1, 1], [7, 4, 1, 1]]); P('#4a4a4a', [[4, 4, 1, 1], [6, 6, 1, 1]]); }
  if (k === 'shells') { P('#b02a22', [[3, 5, 3, 7], [7, 5, 3, 7], [11, 5, 3, 7]]); P('#c8a040', [[3, 11, 3, 2], [7, 11, 3, 2], [11, 11, 3, 2]]); }
  if (k === 'r357' || k === 'r308' || k === 'r556') { const l = k === 'r308' ? 10 : k === 'r556' ? 8 : 5; P('#c8a040', [[4, 13 - l, 2, l], [7, 13 - l, 2, l], [10, 13 - l, 2, l]]); P('#8a6a3a', [[4, 13 - l - 2, 2, 2], [7, 13 - l - 2, 2, 2], [10, 13 - l - 2, 2, 2]]); }
  if (k === 'arrow') { P('#a07848', [[2, 13, 1, 1], [3, 12, 1, 1], [4, 11, 1, 1], [5, 10, 1, 1], [6, 9, 1, 1], [7, 8, 1, 1], [8, 7, 1, 1], [9, 6, 1, 1], [10, 5, 1, 1], [11, 4, 1, 1]]); P('#8a8e92', [[12, 2, 2, 2], [11, 3, 1, 1]]); P('#c03a2a', [[1, 13, 2, 2], [2, 12, 1, 1]]); }
  if (k === 'beans') { P('#9a9a9a', [[4, 3, 8, 1], [4, 12, 8, 1]]); P('#b8442e', [[4, 4, 8, 8]]); P('#e8d8a0', [[5, 6, 6, 4]]); P('#7a7a7a', [[4, 3, 1, 10]]); }
  if (k === 'water') { P('#bfe0f0', [[6, 4, 4, 10]]); P('#6aa8d0', [[6, 8, 4, 6]]); P('#2a5a9a', [[6, 2, 4, 2]]); P('#ffffff', [[7, 5, 1, 7]]); }
  if (k === 'crowbar') { P('#7a1e18', [[10, 2, 2, 2], [11, 4, 1, 1]]); P('#5a5e62', [[5, 4, 1, 1], [6, 5, 1, 1], [7, 6, 1, 1], [8, 7, 1, 1], [9, 8, 1, 1], [10, 9, 1, 1], [11, 10, 1, 1], [12, 11, 1, 1], [12, 12, 2, 1]]); P('#8a8e92', [[4, 3, 2, 2], [10, 4, 2, 1]]); }
  if (k === 'ammo') { P('#b08a3a', [[4, 6, 2, 6], [7, 6, 2, 6], [10, 6, 2, 6]]); P('#d8c070', [[4, 4, 2, 2], [7, 4, 2, 2], [10, 4, 2, 2]]); P('#6a5020', [[4, 12, 8, 1]]); }
  if (k === 'medkit') { P('#d8d2c4', [[3, 4, 10, 9]]); P('#b0a890', [[3, 12, 10, 1]]); P('#c83a2a', [[7, 5, 2, 7], [5, 7, 6, 3]]); P('#6a6458', [[6, 3, 4, 1]]); }
  if (k === 'soda') { P('#a8a8a8', [[5, 3, 6, 1], [5, 13, 6, 1]]); P('#b83228', [[5, 4, 6, 9]]); P('#f0e8d8', [[6, 7, 4, 2]]); P('#7a1e18', [[10, 4, 1, 9]]); }
  if (k === 'cloth') { P('#cbbd9a', [[3, 5, 10, 7]]); P('#a8986e', [[3, 8, 10, 1], [6, 5, 1, 7]]); P('#7a5a4a', [[11, 10, 2, 2]]); }
  if (k === 'scrap') { P('#8a8e92', [[3, 8, 5, 4], [8, 5, 5, 3]]); P('#6a4a32', [[4, 10, 2, 1], [10, 6, 2, 1]]); P('#b8bcc0', [[3, 8, 5, 1], [8, 5, 5, 1]]); P('#5a5e62', [[7, 11, 6, 2]]); }
  if (GUN_MODELS[k]) return gunIcon(k);
  if (k === 'bolt') { P('#8a5a34', [[3, 12, 1, 1], [4, 11, 1, 1], [5, 10, 1, 1], [6, 9, 1, 1], [7, 8, 1, 1], [8, 7, 1, 1], [9, 6, 1, 1], [10, 5, 1, 1]]); P('#b8bcc2', [[11, 3, 2, 2]]); P('#c03a2a', [[2, 12, 2, 2]]); P('#8a5a34', [[6, 13, 1, 1], [7, 12, 1, 1], [8, 11, 1, 1], [9, 10, 1, 1], [10, 9, 1, 1], [11, 8, 1, 1], [12, 7, 1, 1]]); P('#b8bcc2', [[13, 5, 2, 2]]); }
  if (k === 'fuel') { P('#5a6a3a', [[3, 4, 10, 11]]); P('#4a5830', [[4, 6, 2, 7], [10, 6, 2, 7], [6, 8, 4, 1]]); P('#7a8a4a', [[3, 4, 10, 1]]); P('#b83a2a', [[10, 2, 2, 2]]); P('#2a2a2a', [[5, 2, 4, 2]]); }
  if (k === 'rocket') { P('#5a6a3a', [[3, 6, 8, 4]]); P('#4a5830', [[11, 7, 2, 2], [13, 7, 1, 2]]); P('#8a8e92', [[1, 5, 2, 6]]); P('#c8a040', [[3, 6, 1, 4]]); }
  if (k === 'flare') { P('#c83a2a', [[4, 3, 8, 9]]); P('#f0e8d8', [[4, 6, 8, 2]]); P('#c8a040', [[4, 12, 8, 2]]); P('#2a2a2a', [[4, 2, 8, 1]]); }
  const wi = ITEMS[k]; if (wi?.wear) { const L = wi.look, rgb = a => `rgb(${a[0]},${a[1]},${a[2]})`, dk = a => rgb(a.map(v => v * .65)); const cc = L.topCol ?? L.pantsCol ?? L.hatCol ?? L.neckCol; const base = cc !== undefined ? (L.neckCol !== undefined && L.topCol === undefined && L.hatCol === undefined && L.pantsCol === undefined ? CHAR.neckCol[cc] : CHAR.cloth[cc]) : [120, 104, 80]; const c1 = rgb(base), c2 = dk(base);
    const sl = wi.slot;
    if (sl === 'head') { if (/helm/.test(k)) { P(k === 'riothelm' ? '#2a3448' : c1, [[4, 4, 8, 6], [3, 8, 10, 2]]); P(k === 'riothelm' ? '#8aa0b0' : c2, [[4, 9, 8, 2]]); } else if (k === 'cowboy' || k === 'boonie') { P(c1, [[5, 4, 6, 5], [2, 9, 12, 2]]); P(c2, [[5, 8, 6, 1]]); } else { P(c1, [[4, 5, 8, 6]]); P(c2, [[4, 10, 8, 2]]); if (k === 'cap') P(c2, [[10, 9, 4, 2]]); } }
    else if (sl === 'face') { const m = k === 'skullmask' ? '#e8e0cc' : k === 'gasmask' ? '#3a3e3a' : k === 'bandmask' ? '#8c2824' : '#4a4844'; P(m, [[4, 4, 8, 9]]); if (k === 'gasmask' || k === 'resp') P('#1e2020', [[5, 10, 6, 3]]); P(k === 'skullmask' ? '#1a1a1a' : '#9ab8c0', [[5, 6, 2, 2], [9, 6, 2, 2]]); }
    else if (sl === 'eyes') { P('#2a2826', [[2, 7, 12, 1]]); P(k === 'glasses' ? '#b8d0d8' : k === 'skigog' ? '#e0a030' : '#1a1a1e', [[3, 7, 4, 3], [9, 7, 4, 3]]); }
    else if (sl === 'neck') { P(c1, [[3, 5, 10, 4], [9, 9, 3, 5]]); P(c2, [[3, 8, 10, 1]]); }
    else if (sl === 'body') { P(c1, [[4, 4, 8, 10], [1, 4, 3, 7], [12, 4, 3, 7]]); P(c2, [[7, 4, 2, 2], [4, 13, 8, 1]]); if (k === 'longcoat' || k === 'raincoat') P(c1, [[4, 14, 8, 1]]); }
    else if (sl === 'vest') { const vc = { plates: '#4a5038', medvest: '#d0c8b4', scraparm: '#7a7c78', signarm: '#c83a2a', tyrearm: '#26262a', chainmail: '#9a9ea2' }[k]; P(vc, [[3, 3, 10, 11]]); P('#1e1e1e', [[6, 3, 4, 2]]); if (k === 'signarm') P('#f0e8d8', [[3, 6, 10, 1], [3, 10, 10, 1]]); if (k === 'medvest') P('#c83a2a', [[7, 7, 2, 4], [6, 8, 4, 2]]); if (k === 'chainmail' || k === 'tyrearm') P('#5a5e62', [[4, 6, 1, 1], [7, 6, 1, 1], [10, 6, 1, 1], [5, 9, 1, 1], [8, 9, 1, 1], [11, 9, 1, 1]]); }
    else if (sl === 'hands') { P(k === 'wgloves' ? '#b89058' : '#3a3634', [[3, 6, 7, 7], [10, 7, 2, 4]]); P(k === 'wgloves' ? '#8a6a3a' : '#d8a884', [[3, 4, 7, 2]]); }
    else if (sl === 'legs') { P(c1, [[4, 2, 8, 4], [4, 6, 3, 9], [9, 6, 3, 9]]); P(c2, [[4, 2, 8, 1]]); }
    else if (sl === 'feet') { const bc = k === 'rubberboots' ? '#c8a030' : k === 'combatboots' ? '#2a2826' : '#6a4a2e'; P(bc, [[4, 3, 5, 9], [4, 11, 9, 3]]); if (k === 'furboots') P('#d8ccb0', [[3, 3, 7, 2]]); P('#1a1614', [[4, 14, 9, 1]]); }
    else if (sl === 'knees' || sl === 'elbows') { P('#2e2e30', [[4, 4, 8, 8]]); P('#4a4a4e', [[5, 5, 6, 6]]); P('#1a1a1c', [[4, 7, 8, 1]]); }
    else if (sl === 'back') { P(k === 'medpack' ? '#c8c0aa' : '#5a5a3a', [[4, 3, 8, 11]]); P('#3a3a26', [[5, 8, 6, 4]]); if (k === 'medpack') P('#c83a2a', [[7, 4, 2, 3], [6, 5, 4, 1]]); if (k === 'hikepack') P('#7a6a50', [[3, 2, 10, 2]]); }
    else if (sl === 'belt') { P('#4a3220', [[1, 7, 14, 3]]); P('#b8a060', [[7, 7, 2, 3]]); if (k === 'ammobelt') P('#c8a040', [[3, 5, 1, 2], [5, 5, 1, 2], [10, 5, 1, 2], [12, 5, 1, 2]]); else P('#5a4a30', [[2, 10, 3, 3], [11, 10, 3, 3]]); }
    return c; }
  if (k === 'bandage') { P('#ece4d4', [[3, 5, 10, 6]]); P('#c83a2a', [[7, 6, 2, 4], [6, 7, 4, 2]]); }
  return c; }
const iconCache = new Map();
const icon = k => { if (!iconCache.has(k)) iconCache.set(k, iconFor(k)); return iconCache.get(k); };
const hbEls = [];
function drawHotbar() { const hb = $('hotbar');
  for (let i = 0; i < 9; i++) { let el = hbEls[i]; if (!el) { el = hbEls[i] = document.createElement('div'); el.innerHTML = (isTouch ? '' : `<em>${i + 1}</em>`) + '<img alt="" style="width:72%;height:72%"><span></span>'; el.onpointerdown = e => { e.stopPropagation(); state.sel = i; drawHotbar(); }; hb.appendChild(el); }
    const s = slots[i], img = el.querySelector('img'), sp = el.querySelector('span'), k = s ? s.k : null; el.className = 'slot' + (i === state.sel ? ' sel' : ''); el.title = s ? s.lb || itemLabel(k) : ''; const ik = k == null ? null : k + (s.ic ? '|' + s.lb : ''); // studio slots carry their own piece icon
    if (el._k !== ik) { el._k = ik; img.src = k != null ? s.ic || iconURL(k) : ''; img.style.visibility = k != null ? '' : 'hidden'; }
    sp.textContent = s && (s.n > 1 || !ITEMS[k]?.tool) ? s.n : ''; }
  const fl = countOf('flashlight') > 0; $('tLight').style.display = fl ? '' : 'none'; if (!fl && flash.intensity) { flash.intensity = 0; $('tLight').classList.remove('lit'); }
  if (state.aimK !== (cur()?.k ?? null)) { state.aimK = cur()?.k ?? null; if (state.aimLock && !isGun(state.aimK) && SET.autoAimOff) setAimLock(false); } $('ammo').style.display = isGun(cur()?.k) ? 'flex' : 'none'; drawBars(); drawAtkIcon(); updateVM(); if (bagOpen()) drawBag(); }
const ATK_IC2 = { gun: '<path d="M2 9h20v4h-9l-1 3h-3l-1 5H5l1-5H4l-2-3z" fill="#fff"/>', bow: '<path d="M7 3c8 4 8 16 0 20" stroke="#fff" stroke-width="2.4" fill="none"/><path d="M7 3v20M4 13h18l-3-3M22 13l-3 3" stroke="#fff" stroke-width="1.6" fill="none"/>', blade: '<path d="M19 3l3 2-13 13-3-2z" fill="#fff"/><path d="M7 17l-3 4 2 1 3-4" stroke="#fff" stroke-width="2"/>' };
const ATK_IC = { pistol: '<path d="M4 9h17v4H12l-1 7H7l1-7H4z" fill="#fff"/><path d="M21 10h2v2h-2z" fill="#fff"/>', hatchet: '<path d="M15 4l-9 17" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M12 3c4-1 8 1 10 5l-6 3z" fill="#fff"/>', none: '<path d="M8 21v-9l2-6h2v6l1-7h2l0 7 1-6h2l-1 8 2-3h2l-3 10z" fill="#fff"/>' };
state.aimLock = false; state.useHere = false; state.aimK = null;
const PI_W = 'stroke="#f2e6d2" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"';
function promptIcon(t) { t = t.toLowerCase(); if (/door|pry/.test(t)) return `<g ${PI_W}><path d="M6 23V3h12v20M4 23h18"/><path d="M8 5h8v16H8z"/><circle cx="14" cy="13.5" r="1" fill="#f2e6d2"/></g>`;
  if (/search|crate|trunk|loot|open/.test(t)) return `<g ${PI_W}><path d="M3 9h20v13H3zM3 9l3-5h14l3 5M10 13h6"/></g>`; if (/read|note/.test(t)) return `<g ${PI_W}><path d="M6 3h10l4 4v16H6zM9 10h8M9 14h8M9 18h5"/></g>`;
  if (/harvest|skin/.test(t)) return `<g ${PI_W}><path d="M4 21l11-11 3 3L7 24zM15 10l5-6 2 2-6 5"/></g>`; if (/sleep/.test(t)) return `<g ${PI_W}><path d="M3 20V8M3 15h20v5M7 15v-3h7v3M23 20v-5"/></g>`;
  if (/sit|set down/.test(t)) return `<g ${PI_W}><path d="M7 3v12h12v8M7 23v-8"/></g>`; return HAND_IC; }
const HAND_IC = '<path d="M9 13V5.6a1.5 1.5 0 0 1 3 0V12M12 11.5V4.2a1.5 1.5 0 0 1 3 0v7.3M15 11.5V5.4a1.5 1.5 0 0 1 3 0v8M9 13.2l-1.6-2.1a1.6 1.6 0 0 0-2.6 1.9l3.4 5.6c1.3 2.2 3.1 3.4 5.7 3.4h.6a5 5 0 0 0 5-5v-3.6a1.5 1.5 0 0 0-3-.1" stroke="#fff" stroke-width="1.7" fill="rgba(255,255,255,.18)" stroke-linecap="round" stroke-linejoin="round"/>';
function drawAtkIcon() { const k = cur()?.k; $('tAtk').classList.toggle('use', state.useHere); if (state.useHere) { $('atkIc').innerHTML = HAND_IC; $('tAtk').setAttribute('aria-label', 'Use'); return; } $('tAtk').setAttribute('aria-label', 'Attack or break'); $('atkIc').innerHTML = ATK_IC[k] || (k === 'bow' ? ATK_IC2.bow : isGun(k) ? ATK_IC2.gun : k === 'machete' || k === 'knife' ? ATK_IC2.blade : k === 'fireaxe' ? ATK_IC.hatchet : k === 'bat' ? ATK_IC2.blade : ATK_IC.none); }

export { itemObj, iconFor, icon, drawHotbar, promptIcon, drawAtkIcon };
