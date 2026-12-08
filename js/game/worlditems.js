// Items in the world: dropped, placed on furniture and display pieces.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './containers.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { WI_SCALE } from '../items.js';
import { state } from '../core/state.js';
import { rnd } from '../core/util.js';
import { scene } from '../core/render.js';
import { furnAt } from '../world/furniture.js';
import { AMMO, ITEMS, addAmmo, isAmmo, isBlock, itemLabel } from '../data/items.js';
import { give, slots, take } from './inventory.js';
import { itemObj } from '../ui/icons.js';
import { P } from './player.js';
import { drawBars, toast } from '../ui/hud.js';
import { sfx } from '../core/audio.js';
import { aim, dirV, eyeV } from './interact.js';
const { GY, B, DEF, get } = Wd;

// ---- items in the world: dropped, set on tables/counters/shelves, or laid out as displays. Same voxel models as the inventory ----
const WITEMS = [];
function witemVisual(w) { const o = itemObj(w.k), sc = isBlock(w.k) ? .25 : WI_SCALE; o.scale.setScalar(sc); o.position.set(w.x, w.y, w.z); o.rotation.y = w.ry; scene.add(o); w.g = o;
  const sz = o.userData.size; w.h = sz.y * sc; w.r = Math.max(.08, Math.hypot(sz.x, sz.z) * sc / 2); }
function addWItem(k, n, x, y, z, ry) { const w = { k, n, x, y, z, ry, uid: Math.random().toString(36).slice(2, 10) }; witemVisual(w); WITEMS.push(w); return w; }
function clearWItems() { for (const w of WITEMS) scene.remove(w.g); WITEMS.length = 0; }
function buildWItems() { clearWItems(); for (const w of Wd.witems) if (ITEMS[w.k] || isBlock(w.k)) addWItem(w.k, w.n, w.x, w.y, w.z, w.ry); }
const wv = new THREE.Vector3();
function lookWItem() { let best = null, bt = 9; for (const w of WITEMS) { wv.set(w.x - eyeV.x, w.y + w.h / 2 - eyeV.y, w.z - eyeV.z); const t = wv.dot(dirV); if (t < .1 || t > 2.8) continue;
    const r = Math.max(w.r * .8, .13), d2 = wv.lengthSq() - t * t; if (d2 > r * r) continue; if (t < bt) { bt = t; best = w; } } return best ? { w: best, t: bt } : null; }
const wiVisible = wi => wi && (!state.target || wi.t < state.target.dist + (state.target.id === B.furn ? 1.3 : .3));
const wLabel = w => itemLabel(w.k) + (w.n > 1 ? ' (' + w.n + ')' : '');
function pickWItem(w) { if (isAmmo(w.k)) { addAmmo(w.k, w.n); toast(`+${w.n} ${AMMO[w.k]}`); } else if (!give(w.k, w.n)) return; scene.remove(w.g); WITEMS.splice(WITEMS.indexOf(w), 1); sfx.pickup(); drawBars(); }
// where a dropped item comes to rest: the furniture surface you aim at (shelf levels included), the top of a block, or the floor in front of you
function restAt(x, y0, z) { const fx = Math.floor(x), fz = Math.floor(z);
  for (let y = Math.floor(y0); y >= 0; y--) { const id = get(fx, y, fz); if (id === B.furn) { const f = furnAt(fx, y, fz), S = f && Wd.SURF[f.type]; if (S) { const hs = S.h.map(h => f.y + h).filter(v => v <= y0 + .05 && v >= y - .01); if (hs.length) return Math.max(...hs); } continue; }
    if (id && DEF[id].solid) return y + 1; } return GY + 1; }
let settleT = 0;
function settleWItems(dt) { if ((settleT -= dt) > 0) return; settleT = .4; for (const w of WITEMS) { const y = restAt(w.x, w.y + .02, w.z); if (y < w.y - .01 && !WITEMS.some(o => o !== w && o.y < w.y && o.y + o.h >= w.y - .02 && Math.hypot(o.x - w.x, o.z - w.z) < o.r)) { w.y = y; w.g.position.y = y; } } }
function placeSpot() { aim(); const o = eyeV, d = dirV; let best = null;
  const maxT = state.target ? state.target.dist + (state.target.id === B.furn ? 1.2 : .05) : 3.2;
  for (const f of Wd.furniture) { const S = Wd.SURF[f.type]; if (!S || f.gone || f === P.carry || Math.abs(f.x - o.x) > 3.5 || Math.abs(f.z - o.z) > 3.5) continue;
    for (const h of S.h) { const py = f.y + h; if (o.y <= py + .05 || d.y >= 0) continue; const t = (py - o.y) / d.y; if (t > Math.min(3.2, maxT)) continue; const px = o.x + d.x * t, pz = o.z + d.z * t;
      const c = Math.cos(f.ry), sn = Math.sin(f.ry), lx = (px - f.x) * c - (pz - f.z) * sn, lz = (px - f.x) * sn + (pz - f.z) * c; if (Math.abs(lx) > S.w || Math.abs(lz) > S.d) continue; if (!best || t < best.t) best = { t, x: px, y: py, z: pz, on: f }; } }
  if (!best && state.target && state.target.ny === 1 && state.target.id !== B.furn && DEF[state.target.id].solid) { const p = o.clone().addScaledVector(d, state.target.dist); best = { x: p.x, y: state.target.y + 1, z: p.z }; }
  if (!best) { const dist = state.target ? Math.max(.6, Math.min(state.target.dist - .3, 1.4)) : 1.3, p = o.clone().addScaledVector(d, dist); best = { x: p.x, y: restAt(p.x, p.y, p.z), z: p.z }; }
  for (const w of WITEMS) if (Math.hypot(w.x - best.x, w.z - best.z) < Math.min(w.r * .6, .09) && Math.abs(w.y - best.y) < .3) best.y = Math.max(best.y, w.y + w.h);
  return best; }
function dropItem(all, si = state.sel) { const s = slots[si]; if (!s) { toast('Nothing in hand to drop'); return; } const k = s.k, n = all || ITEMS[k]?.tool ? s.n : 1, sp = placeSpot();
  take(si, n); addWItem(k, n, sp.x, sp.y, sp.z, P.yaw + (rnd() - .5) * .5); sfx.place(); toast((sp.on ? 'Placed ' : 'Dropped ') + itemLabel(k).toLowerCase() + (sp.on ? ' on the ' + sp.on.name.toLowerCase() : '')); }

export { WITEMS, addWItem, clearWItems, buildWItems, lookWItem, wiVisible, wLabel, pickWItem, restAt, settleWItems, placeSpot, dropItem };
