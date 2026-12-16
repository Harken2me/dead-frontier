// Furniture: visuals, conditions, the action menu (search, clean, repair, move, dismantle), sitting, carrying.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import '../game/tasks.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { furnModel, HOSP_VARIANTS, hospVariant, HOSP_PROPS } from '../props.js';
import { state, hooks } from '../core/state.js';
import { $, isTouch, rnd, freeOnUpload } from '../core/util.js';
import { scene } from '../core/render.js';
import { pxTex } from './scenery.js';
import { TOOLN, haveAny, noiseAt, orList, startTask } from '../game/tasks.js';
import { addAmmo, isAmmo, itemLabel } from '../data/items.js';
import { countOf, give, removeItem } from '../game/inventory.js';
import { P, PH, PW } from '../game/player.js';
import { zombies } from '../game/zombies.js';
import { addXP } from '../game/survival.js';
import { toast } from '../ui/hud.js';
import { sfx } from '../core/audio.js';
import { aim, dirV, eyeV, setBlock } from '../game/interact.js';
import { CONT, LOOT, container, openLoot } from '../game/containers.js';
import { blockColor, burst } from '../game/combat.js';
import { closeOv, openOv } from '../ui/overlays.js';
import { addContact } from './atmos.js';
const { B, DEF, get, set, isPlant } = Wd;

// ---------- run-down dressing ----------
function tagTex(o) { const w = 256, h = Math.round(256 * o.h / o.w); return pxTex(w, h, (g) => { g.clearRect(0, 0, w, h); g.fillStyle = o.col; g.strokeStyle = o.col; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (o.text === 'X') { g.lineWidth = w * .05; g.globalAlpha = .9; g.beginPath(); g.moveTo(w * .15, h * .15); g.lineTo(w * .85, h * .85); g.moveTo(w * .85, h * .15); g.lineTo(w * .15, h * .85); g.stroke();
      g.font = `700 ${h * .13}px Oswald, Impact, sans-serif`; const [t, r, b] = o.sub; g.fillText(t, w / 2, h * .2); g.fillText(r, w * .8, h / 2); g.fillText(b, w / 2, h * .8); }
    else { const fs = Math.min(h * .8, w / o.text.length * 1.6); g.font = `700 ${fs}px Oswald, Impact, sans-serif`;
      for (let i = 0; i < 4; i++) { g.globalAlpha = .35; g.fillText(o.text, w / 2 + (rnd() - .5) * 4, h / 2 + (rnd() - .5) * 4); } g.globalAlpha = .85; g.fillText(o.text, w / 2, h / 2);
      for (let i = 0; i < o.text.length * 2; i++) { const x = w / 2 + (rnd() - .5) * fs * o.text.length * .5, y = h / 2 + fs * .25; g.fillRect(x, y, 2, 4 + rnd() * h * .3); } }
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < w * h * .04; i++) g.fillRect(rnd() * w | 0, rnd() * h | 0, 1 + (rnd() * 2 | 0), 1); }); }
const FURN = [];
const furnMap = new Map();
const furnAt = (x, y, z) => furnMap.get(x + ',' + y + ',' + z);
// Shared models: every piece used to build its own voxel mesh from its seed, so a big template (the hospital: ~1,800 pieces) held
// over 500 MB of geometry and crashed phones and tablets. Pieces now share one model per type/look/condition/paint and one of
// FVAR seed variants; placed copies are clones (same geometry and materials). Shared geometry is never disposed per piece.
const FCACHE = new Map(), FVAR = 5;
export const disposeOwn = g => g.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
function furnTpl(f) { const sv = (((f.sd ?? f.idx * 37 + 5) % FVAR) + FVAR) % FVAR, k = f.type + '|' + sv + '|' + (f.cond ?? 2) + '|' + (f.clean ? 1 : 0) + '|' + (f.paint ?? -1) + '|' + (f.v ?? '');
  let t = FCACHE.get(k); if (!t) { t = furnModel(f.type, sv * 37 + 5, f.cond ?? 2, !!f.clean, f.paint >= 0 ? PAINTS[f.paint][1] : null, f.v); t.traverse(o => { if (o.geometry) { o.geometry.userData.shared = true; freeOnUpload(o.geometry); } }); FCACHE.set(k, t); }
  return t.clone(); }
// a tipped-over piece (or a model drawn below its origin) is raised so it rests on the floor instead of sinking into it
const _fb = new THREE.Box3(), _fb2 = new THREE.Box3();
function liftToFloor(g, m) { g.updateMatrixWorld(true); _fb.makeEmpty(); m.traverse(o => { if (!o.isMesh || !o.geometry || o.userData.noRay) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); _fb2.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); _fb.union(_fb2); });
  if (!_fb.isEmpty() && _fb.min.y < -.02) m.position.y -= _fb.min.y; }
// ---- furniture tops that things can stand on (Lucas 2026-12-16: decorations go on desks, tables, cabinets...) ----
// Wd.SURF has the home pieces (with shelf levels); the hospital pieces use their known work-top height, and flat-topped units
// (shelving, carts, lockers, counters) their model's top. Half sizes come from the model, so wide desks and counters work.
const TOP_H = { bedcab: [.9375], otable: [.9375], nstation: [.8125], nscorner: [.8125], optable: [.8125], medcrate: [.6], cardbox: [.5], hospbed: [.75], gurney: [.87], labbench: [.94] };
const FLAT = new Set(['supplyshelf', 'medshelf', 'recdesk', 'pharmcounter', 'medcart', 'crashcart', 'linencart', 'examtable', 'autopsy', 'morguefr', 'wardrobe', 'mlocker', 'fridge', 'vending', 'drugcab', 'chartrack', 'cot', 'locker', 'counter', 'tv']);
const SURF_C = new Map(), _sb = new THREE.Box3(), _sb2 = new THREE.Box3(), _sinv = new THREE.Matrix4(), _sm = new THREE.Matrix4();
function localBox(f) { const bb = new THREE.Box3(); if (!f.g) return bb; f.g.updateMatrixWorld(true); _sinv.copy(f.g.matrixWorld).invert();
  f.g.traverse(o => { if (!o.isMesh || !o.geometry || o.userData.noRay) return; if (!o.geometry.boundingBox) { if (!o.geometry.attributes.position?.array) return; o.geometry.computeBoundingBox(); } _sb2.copy(o.geometry.boundingBox).applyMatrix4(_sm.multiplyMatrices(_sinv, o.matrixWorld)); bb.union(_sb2); }); return bb; }
export function surfOf(f) { if (!f || f.tilt || f.gone) return null; const S = Wd.SURF[f.type]; if (S && !TOP_H[f.type]) return S; if (!TOP_H[f.type] && !FLAT.has(f.type)) return null;
  const k = f.type + '|' + (f.v ?? ''); if (SURF_C.has(k)) return SURF_C.get(k); const bb = localBox(f); if (bb.isEmpty()) return null;
  const r = { h: TOP_H[f.type] || [Math.round(bb.max.y * 32) / 32], w: Math.max(.2, Math.max(-bb.min.x, bb.max.x) - .03), d: Math.max(.15, Math.max(-bb.min.z, bb.max.z) - .03) }; SURF_C.set(k, r); return r; }
// the furniture top the aim lands on first: { t, x, y, z, on } (shelf levels count); null when the ray meets no top within maxT
export function surfHit(eye, dir, maxT = 3.2, skip = null) { let best = null; if (dir.y >= 0) return null;
  for (const f of Wd.furniture) { if (f === skip || f.gone || !f.g || Math.abs(f.x - eye.x) > maxT + 1.5 || Math.abs(f.z - eye.z) > maxT + 1.5 || Math.abs(f.y - eye.y) > 3) continue; const S = surfOf(f); if (!S) continue;
    for (const h of S.h) { const py = f.y + h; if (eye.y <= py + .05) continue; const t = (py - eye.y) / dir.y; if (t > maxT || (best && t >= best.t)) continue; const px = eye.x + dir.x * t, pz = eye.z + dir.z * t;
      const c = Math.cos(f.ry), sn = Math.sin(f.ry), lx = (px - f.x) * c - (pz - f.z) * sn, lz = (px - f.x) * sn + (pz - f.z) * c; if (Math.abs(lx) > S.w || Math.abs(lz) > S.d) continue; best = { t, x: px, y: py, z: pz, on: f }; } }
  return best; }
function furnVisual(f) { if (f.g) { scene.remove(f.g); disposeOwn(f.g); } const m = furnTpl(f); const g = new THREE.Group(); g.add(m);
  if (f.tilt) { m.rotation.x = -Math.PI / 2; m.position.set(0, .3, -.45); } liftToFloor(g, m); g.position.set(f.x, f.y, f.z); g.rotation.y = f.ry; scene.add(g); f.g = g; if (!f.tilt) addContact(g, f.x, f.y, f.z); }
export const fKey = f => 'f:' + Wd.idOf(f, 'furn'); // a furniture container's key in CONT (Phase A4: by id, was by list position)
function buildFurniture() { Wd.ensureIds(); Wd.furniture.forEach((f, i) => { f.idx = i; if (!f.lazy) furnVisual(f); /* B8 farm furniture: drawn when its column loads (foothills.js) */ f.cells.forEach(([x, y, z]) => furnMap.set(x + ',' + y + ',' + z, f)); }); }
// ---- universal interactions (asset list section 24): inspect, search, clean, repair, move, rotate, dismantle, destroy ----
const PAINTS = [['Off-white', [226, 220, 204]], ['Sage green', [120, 146, 108]], ['Navy', [60, 78, 116]], ['Barn red', [150, 56, 46]], ['Mustard', [204, 166, 72]], ['Charcoal', [70, 70, 72]]];
const MAT = { hospbed: 'metal', otable: 'metal', ivstand: 'metal', ochair: 'fabric', vchair: 'fabric', chartrack: 'metal', medcart: 'metal', crashcart: 'metal', linencart: 'fabric', wheelchair: 'metal', gurney: 'metal', barricade: 'metal', shower: 'ceramic', dryer: 'metal', mlocker: 'metal', safe: 'metal', freezer: 'metal', dishwasher: 'metal', waterheater: 'metal', tote: 'fabric', cardbox: 'fabric', desk: 'metal', filing: 'metal', locker: 'metal', stool: 'metal', booth: 'fabric', fridge: 'metal', stove: 'metal', washer: 'metal', tv: 'metal', pump: 'metal', dumpster: 'metal', toilet: 'ceramic', tub: 'ceramic', vanity: 'ceramic', couch: 'fabric', armchair: 'fabric' };
const matOf = f => MAT[f.type] || 'wood';
const FIXED = new Set(['pump']);
const MATK = { metal: 'scrap', wood: B.planks, fabric: 'cloth', ceramic: 'scrap' }, MATN = { metal: 'Metal', wood: 'Wood', fabric: 'Fabric and wood', ceramic: 'Porcelain' };
const FDESC = { shower: 'Mildew in every corner of the tray.', dryer: 'Lint trap full. Someone\'s last load is still inside.', cardbox: 'Soft cardboard, taped shut by someone in a hurry.', crate2: 'Nailed-down planks. Sturdy enough to reuse.', tote: 'Plastic storage bin, lid cracked at one corner.', mlocker: 'Dented steel locker with a name tape nobody will read again.', safe: 'Heavy, bolted to the floor. Someone trusted it with something.',
  chest: 'Old wooden chest with iron bands.', freezer: 'The smell when it opens is unforgettable.', dishwasher: 'Last load never got unloaded.', bookshelf: 'Swollen paperbacks and a few that are still readable.', waterheater: 'Tank still sloshes. Could be useful when the water comes back.', mcrate: 'Army supply crate, stencilled and latched.', medcrate: 'Red cross on white. Usually picked over first.', fridge: 'The seal is cracked and it smells awful.', stove: 'Gas line long dead.', cabinet: 'Hinges squeal.', sink: 'Dry tap, stained basin.', table: 'Wobbles on one short leg.', chair: 'Still holds a person. Probably.', couch: 'Torn cushions, foam showing.',
  tv: 'Dead screen. Good for parts.', dresser: 'Drawers stick.', washer: 'Rusted drum.', shelfunit: 'Leans to one side.', wardrobe: 'Smells of mothballs.', nightstand: 'Lamp bulb long gone.', vanity: 'Mirror cracked above it.', toilet: 'No water, no flush.', tub: 'Ring of grime at the old waterline.',
  armchair: 'Someone\'s favourite chair once.', coffeetable: 'Ring marks from a thousand mugs.', pump: 'Bolted to the island. No fuel since the collapse.', dumpster: 'Heavy steel bin, lid half open.', desk: 'Paperwork everywhere. The monitor is dead.', filing: 'Case files and old reports.', locker: 'Department issue. Built to keep people out.', booth: 'Vinyl split at the seams.', stool: 'Spins with a squeal.', workbench: 'Someone fixed things here. Tools are still around.' };
const salvage = (f, careful) => { const c = f.cond ?? 2, base = c >= 4 ? 1 : c >= 3 ? 2 : 3, n = careful ? base + (f.type === 'dumpster' || f.type === 'wardrobe' ? 1 : 0) : Math.max(1, Math.floor(base / 2)); return n; };
const repairCost = f => { const c = f.cond ?? 2; return { k: MATK[matOf(f)], n: c >= 3 ? 3 : 2 }; };
function giveSalvage(f, careful) { const mt = matOf(f), n = salvage(f, careful); give(MATK[mt], n, true); if (mt === 'fabric' && careful) give(B.planks, 1, true); if (careful && (f.type === 'wardrobe' || f.type === 'armchair' || f.type === 'couch')) give('cloth', 2, true);
  (CONT.get(fKey(f))?.items || []).forEach(it => isAmmo(it.k) ? addAmmo(it.k, it.n) : give(it.k, it.n, true)); CONT.delete(fKey(f)); return n; }
function clearFurnCells(f) { f.cells.forEach(([x, y, z]) => { furnMap.delete(x + ',' + y + ',' + z); if (get(x, y, z) === B.furn) setBlock(x, y, z, 0); }); }
function breakFurn(f, careful) { if (hooks.furnBroken) hooks.furnBroken(f, careful); scene.remove(f.g); clearFurnCells(f); f.gone = true; const n = giveSalvage(f, careful); const mk = MATK[matOf(f)];
  if (careful) toast(`Dismantled the ${f.name.toLowerCase()}: +${n} ${itemLabel(mk)}`); else { toast(`Smashed the ${f.name.toLowerCase()}: +${n} ${itemLabel(mk)}`); for (const z of zombies) if (!z.dead && z.pos.distanceTo(P.pos) < 18) { z.state = 'chase'; z.alert = 6; } } }
const DIS_TOOLS = { wood: ['hammer', 'crowbar', 'hatchet', 'fireaxe'], metal: ['wrench', 'crowbar'], ceramic: ['hammer', 'crowbar'], fabric: ['knife', 'machete', 'hatchet'] }, REP_TOOLS = { wood: ['hammer'], metal: ['wrench'], ceramic: [], fabric: ['sewkit'] };
const hasTool = f => haveAny(DIS_TOOLS[matOf(f)]);
const PRY_T = { safe: 9, locker: 5, mlocker: 4, chest: 3.5 };
function actionsFor(f) { const c = f.cond ?? 2, rc = repairCost(f), A = [];
  if (f.box) A.push(f.locked ? { id: 'search', label: 'Pry open', hint: countOf('crowbar') ? `Use your crowbar · about ${PRY_T[f.type] || 3} s, noisy` : 'Locked. Needs a crowbar', ok: !!countOf('crowbar') } : { id: 'search', label: 'Search', hint: 'See what is inside' });
  if (SEATS.has(f.type)) A.push({ id: 'sit', label: 'Sit', hint: 'Rest a while' });
  if (state.studio && HOSP_VARIANTS[f.type]) { const L = HOSP_VARIANTS[f.type], cur = hospVariant(f.type, f.sd ?? f.idx * 37 + 5, f.v); A.unshift({ id: 'look', label: 'Change look', hint: `${L[cur]} → ${L[(cur + 1) % L.length]}` }); }
  if (state.studio) A.unshift({ id: 'wear', label: 'Change condition', hint: `${Wd.COND_NAMES[c]} → ${Wd.COND_NAMES[(c + 1) % 5]}` });
  A.push({ id: 'paint', label: 'Paint', hint: countOf('paint') ? `Uses 1 paint can · ${PAINTS[((f.paint ?? -1) + 1) % PAINTS.length][0]}` : 'Needs a paint can', ok: !!countOf('paint') && matOf(f) !== 'ceramic' });
  A.push({ id: 'clean', label: 'Clean', hint: f.clean ? 'Already clean' : 'Uses 1 cloth rag', ok: !f.clean && countOf('cloth') >= 1 });
  const rt = REP_TOOLS[matOf(f)], rtool = !rt.length || haveAny(rt); A.push({ id: 'repair', label: 'Repair', hint: c === 0 ? 'Already pristine' : `${Wd.COND_NAMES[c]} → ${Wd.COND_NAMES[c - 1]} · ${rc.n} ${itemLabel(rc.k)}${rt.length ? ' + ' + orList(rt) : ''}`, ok: c > 0 && countOf(rc.k) >= rc.n && !!rtool });
  A.push({ id: 'move', label: 'Move', hint: FIXED.has(f.type) ? 'Bolted down' : 'Pick it up and place it', ok: !FIXED.has(f.type) });
  A.push({ id: 'rotate', label: 'Rotate', hint: FIXED.has(f.type) ? 'Bolted down' : 'Turn it 90°', ok: !FIXED.has(f.type) });
  A.push({ id: 'dismantle', label: 'Dismantle', hint: hasTool(f) ? `Careful salvage with your ${TOOLN[hasTool(f)]} · about ${salvage(f, true)} ${itemLabel(MATK[matOf(f)])}` : 'Needs a ' + orList(DIS_TOOLS[matOf(f)]), ok: !!hasTool(f) });
  return A; }
state.actF = null;
function openActions(f) { state.actF = f; const c = f.cond ?? 2; $('actT').textContent = f.name; $('actC').textContent = Wd.COND_NAMES[c] + (f.clean ? ' · cleaned' : '');
  $('actBar').style.width = (100 - c * 22) + '%'; $('actBar').style.background = ['#7fb069', '#b5c25a', '#e8a54b', '#d9693a', '#a8322a'][c];
  $('actI').textContent = `${MATN[matOf(f)]}. ${FDESC[f.type] || ''} Smashing it with a weapon is quicker but loud, and wastes material.`;
  const box = $('actL'); box.innerHTML = ''; actionsFor(f).forEach((a, i) => { const b = document.createElement('button'); b.className = 'act' + (a.ok === false ? ' off' : ''); b.innerHTML = `<b>${a.label}</b><span>${a.hint}</span>`; if (a.ok !== false && !box.querySelector('[data-first]')) b.dataset.first = '1';
    b.onclick = () => { if (a.ok === false) { toast(a.hint); return; } doAction(a.id); }; box.appendChild(b); }); openOv('actOv'); }
function doAction(id) { const f = state.actF; if (!f) return; closeOv('actOv'); state.actF = null; const ac = actionsFor(f).find(q => q.id === id); if (!ac || ac.ok === false) { if (ac) toast(ac.hint); return; }
  const fAt = new THREE.Vector3(f.x, f.y + .7, f.z);
  if (id === 'search' && f.locked) { startTask({ label: `Prying the ${f.name.toLowerCase()} open…`, dur: PRY_T[f.type] || 3, anim: 'pry', tool: 'crowbar', skill: 'str', at: fAt, done: () => { f.locked = false; sfx.brk(); burst(fAt, 0x8a8a84, 8); toast('Pried the ' + f.name.toLowerCase() + ' open'); noiseAt(14); container('f' + f.idx, LOOT[f.type] ? f.type : 'shelf', 1 + Math.floor(rnd() * 3)); openLoot('f' + f.idx, f.name); } }); return; }
  if (id === 'sit') { sitOn(f); return; }
  if (id === 'look') { const L = HOSP_VARIANTS[f.type]; f.v = (hospVariant(f.type, f.sd ?? f.idx * 37 + 5, f.v) + 1) % L.length; furnVisual(f); sfx.click(); toast(L[f.v]); openActions(f); return; }
  if (id === 'wear') { f.cond = ((f.cond ?? 2) + 1) % 5; furnVisual(f); sfx.click(); toast(Wd.COND_NAMES[f.cond]); openActions(f); return; }
  if (id === 'paint') { startTask({ label: 'Painting…', dur: 3.5, anim: 'hands', tool: 'paint', at: fAt, col: 0xc8c0a8, done: () => { removeItem('paint', 1); f.paint = ((f.paint ?? -1) + 1) % PAINTS.length; furnVisual(f); sfx.place(); toast(`Painted it ${PAINTS[f.paint][0].toLowerCase()}`); addXP(2); } }); return; }
  if (id === 'search') { container(fKey(f), LOOT[f.type] ? f.type : 'shelf', 1 + Math.floor(rnd() * 3)); openLoot(fKey(f), f.name); return; }
  if (id === 'clean') { startTask({ label: 'Cleaning…', dur: 2.5, anim: 'hands', tool: 'cloth', at: fAt, col: 0xb0a890, done: () => { removeItem('cloth', 1); f.clean = true; furnVisual(f); sfx.place(); toast(`Cleaned the ${f.name.toLowerCase()}`); } }); return; }
  if (id === 'repair') { const rt = REP_TOOLS[matOf(f)]; startTask({ label: 'Repairing…', dur: 4.5, anim: rt.length ? 'work' : 'hands', tool: rt.length ? haveAny(rt) : MATK[matOf(f)], skill: 'agi', at: fAt, col: 0xc8b48a, done: () => { const rc = repairCost(f); if (countOf(rc.k) < rc.n) return; removeItem(rc.k, rc.n); f.cond = Math.max(0, (f.cond ?? 2) - 1); furnVisual(f); sfx.place(); burst(new THREE.Vector3(f.x, f.y + .6, f.z), 0xc8b48a, 10); toast(`Repaired: now ${Wd.COND_NAMES[f.cond].toLowerCase()}`); addXP(5); } }); return; }
  if (id === 'rotate') { const ny = f.ry + Math.PI / 2; const [bx, by, bz] = [Math.min(...f.cells.map(c => c[0])), Math.min(...f.cells.map(c => c[1])), Math.min(...f.cells.map(c => c[2]))]; clearFurnCells(f); const cells = footprint(f.type, bx, by, bz, ny);
    if (!cellsFree(cells)) { setFurnCells(f, f.cells); toast('No room to turn it'); return; } f.ry = ny; f.tilt = false; setFurnCells(f, cells); furnVisual(f); sfx.place(); return; }
  if (id === 'move') { P.carry = f; f.home = f.cells; clearFurnCells(f); f.tilt = false; furnVisual(f); toast(isTouch ? 'USE to set it down · ↻ to turn it' : 'E to set it down · R to turn it'); return; }
  if (id === 'dismantle') { const tl = hasTool(f), big = /wardrobe|fridge|couch|bookshelf|locker|dumpster|safe|freezer|tub|shower|washer|dryer/.test(f.type); startTask({ label: `Taking the ${f.name.toLowerCase()} apart…`, dur: big ? 7 : 4.5, anim: matOf(f) === 'fabric' ? 'cut' : 'work', tool: tl, skill: 'str', at: fAt, col: matOf(f) === 'metal' ? 0x8a8a84 : 0x8a6a44, done: () => { if (f.gone) return; burst(new THREE.Vector3(f.x, f.y + .5, f.z), blockColor(B.planks), 14); sfx.brk(); breakFurn(f, true); addXP(3); } }); } }
// sitting: chairs, couches, booths, stools, toilets. Any movement stands you up.
const SEATS = new Set(['vchair', 'ochair', 'wheelchair', 'chair', 'couch', 'armchair', 'booth', 'stool', 'toilet']);
function sitOn(f) { if (f.tilt) { toast('Set it upright first (Rotate)'); return; } P.sit = { f, from: P.pos.clone(), seat: new THREE.Vector3(f.x, f.y, f.z), eye: f.type === 'stool' ? 1.35 : 1.12 }; P.vel.set(0, 0, 0); toast(isTouch ? 'Resting. Move to stand up' : 'Resting. Move to stand up'); }
function standUp() { if (!P.sit) return; P.pos.copy(P.sit.from); P.sit = null; }
// footprints follow the world rules: tall pieces take 2 cells up, long pieces 2 cells along their model x
function footprint(type, x, y, z, ry) { const cells = [[x, y, z]]; if (Wd.TALL.has(type)) cells.push([x, y + 1, z]); if (Wd.LONG.has(type)) cells.push(Math.abs(Math.sin(ry)) > .5 ? [x, y, z + 1] : [x + 1, y, z]); if (Wd.SQUARE.has(type)) cells.push([x + 1, y, z], [x, y, z + 1], [x + 1, y, z + 1]); return cells; }
function centerOf(f, cells) { const xs = cells.map(c => c[0]), zs = cells.map(c => c[2]); return [(Math.min(...xs) + Math.max(...xs) + 1) / 2, Math.min(...cells.map(c => c[1])), (Math.min(...zs) + Math.max(...zs) + 1) / 2]; }
function cellsFree(cells) { for (const [x, y, z] of cells) { const v = get(x, y, z); if ((v && !isPlant(v)) || !Wd.inb(x, y, z)) return false;
    if (x + 1 > P.pos.x - PW && x < P.pos.x + PW && z + 1 > P.pos.z - PW && z < P.pos.z + PW && y + 1 > P.pos.y && y < P.pos.y + PH) return false; }
  const [x, y, z] = cells[0]; const below = get(x, y - 1, z); return below !== 0 && DEF[below].solid; }
function setFurnCells(f, cells) { f.cells = cells; cells.forEach(([x, y, z]) => { setBlock(x, y, z, B.furn); furnMap.set(x + ',' + y + ',' + z, f); }); [f.x, f.y, f.z] = centerOf(f, cells); }
let carryCells = null;
function updateCarry() { const f = P.carry; if (!f) return; aim(); const t = Wd.raycast(eyeV, dirV, 4.5, id => id !== 0 && id !== B.collide && !isPlant(id) && id !== B.doorO);
  carryCells = null; if (t) { let x = t.x + t.nx, y = t.y + t.ny, z = t.z + t.nz; if (t.ny !== 1) { while (y > 1 && (get(x, y - 1, z) === 0 || isPlant(get(x, y - 1, z)))) y--; }
    const cells = footprint(f.type, x, y, z, f.ry); const [cx, cy, cz] = centerOf(f, cells); f.g.position.set(cx, cy, cz); f.g.rotation.y = f.ry; if (cellsFree(cells)) carryCells = cells; }
  else { f.g.position.set(eyeV.x + dirV.x * 2.2, P.pos.y, eyeV.z + dirV.z * 2.2); f.g.rotation.y = f.ry; }
  f.g.visible = carryCells ? true : Math.floor(performance.now() / 250) % 2 === 0; }
function placeCarry() { const f = P.carry; if (!carryCells) { toast('No room here'); return; } setFurnCells(f, carryCells); f.g.visible = true; furnVisual(f); P.carry = null; f.home = null; sfx.place(); }
function rotateCarry() { const f = P.carry; f.ry += Math.PI / 2; sfx.click(); }
function syncFurniture() { for (const f of Wd.furniture) if (f.g && f.g.parent && f !== P.carry && f.cells.some(([x, y, z]) => get(x, y, z) !== B.furn)) { scene.remove(f.g); f.gone = true; f.cells.forEach(([x, y, z]) => furnMap.delete(x + ',' + y + ',' + z)); } }
const furn = [];
const candleL = new THREE.PointLight(0xffa24a, 2.2, 9, 1.6);
function removeFurnAt(x, z) { for (const f of furn) if (f.m.parent && f.cells.some(([cx, cz]) => cx === x && cz === z)) { scene.remove(f.m); f.cells.forEach(([cx, cz]) => setBlock(cx, f.y, cz, 0)); return true; } return false; }
function syncFurn() { for (const f of furn) if (f.m.parent && f.cells.some(([cx, cz]) => get(cx, f.y, cz) !== B.bed)) { scene.remove(f.m); f.cells.forEach(([cx, cz]) => get(cx, f.y, cz) === B.bed && set(cx, f.y, cz, 0)); } }
function frameTex(sd, photo) { return pxTex(28, 22, (g, w, h) => { g.fillStyle = '#4a3422'; g.fillRect(0, 0, w, h); const sky = ['#8a9aa8', '#b89a78', '#7a8a7a'][sd % 3]; g.fillStyle = sky; g.fillRect(2, 2, w - 4, h - 4);
  if (photo) { g.fillStyle = '#6a7a5a'; g.fillRect(2, 14, w - 4, h - 16); const n = 2 + (Math.abs(sd) % 3); for (let i = 0; i < n; i++) { const x = 5 + i * (18 / n) + 2, tall = i < 2 ? 9 : 6, c = ['#3a3a4a', '#7a3a32', '#405a70', '#c8b090'][i % 4]; g.fillStyle = c; g.fillRect(x, h - 3 - tall + 3, 4, tall - 2); g.fillStyle = '#d8b898'; g.fillRect(x + 1, h - 3 - tall, 2, 3); }
    g.fillStyle = 'rgba(230,220,190,.18)'; g.fillRect(2, 2, w - 4, h - 4); g.fillStyle = 'rgba(40,30,20,.35)'; for (let i = 0; i < 40; i++) g.fillRect(2 + rnd() * (w - 4) | 0, 2 + rnd() * (h - 4) | 0, 1, 1); return; }
  g.fillStyle = '#5a6a44'; g.fillRect(2, 12, w - 4, h - 14); g.fillStyle = '#3a4a30'; for (let x = 3; x < w - 3; x += 3) g.fillRect(x, 9 + (x * 7 % 4), 2, 4); g.fillStyle = 'rgba(40,30,20,.35)'; for (let i = 0; i < 60; i++) g.fillRect(2 + rnd() * (w - 4) | 0, 2 + rnd() * (h - 4) | 0, 1, 1); }); }
const SMALL = new Set(['curtain', 'vitals', 'headwall', 'callcord', 'walltv', 'whiteboard', 'dflowers', 'cards', 'pbag', 'slippers', 'handrail', 'sanitizer', 'extcab', 'firealarm', 'bboard', 'roomplate', 'pcmonitor', 'keyboard', 'deskphone', 'evbox', 'toolwall', 'gascan', 'jack', 'coffee', 'rolldoor', 'kclutter', 'overhead', 'hood', 'trashcan', 'clothes', 'suitcase', 'teddy', 'towel', 'hydrant', 'bin', 'mailbox', 'bench', 'cone', 'register', 'cart', 'grave', 'letter', 'rubble', 'glass', 'litter', 'microwave', 'toaster', 'kettle', 'blender', 'dishes', 'pots', 'cans', 'bottles', 'jars', 'cereal', 'rotfood', 'meal', 'planks', 'ctiles', 'drywall', 'garbage', 'books', 'shoes', 'lamp', 'hamper', 'clock', 'wires', 'slight', 'tlight', 'busstop', 'jersey', 'grail', 'newsbox', 'phone', 'ebox', 'meter', 'bollard', 'porchchair', 'rocker', 'patiotable', 'lawnchair', 'grill', 'planter', 'flowerpot', 'rainbarrel', 'recycle', 'doghouse', 'dogbowl', 'swing', 'slide', 'tramp', 'clothesline', 'firewood', 'stump', 'propane', 'birdbath', 'gnome', 'picket', 'medcab', 'bclutter', 'towelrack', 'tp', 'ironing', 'mopbucket', 'broom', 'sleeparea', 'memorial', 'cake', 'presents', 'schoolbag', 'toycar', 'eradio']);
for (const k of Object.keys(HOSP_PROPS)) SMALL.add(k); // every hospital prop, so new ones need no second list

export { tagTex, furnMap, furnAt, furnVisual, buildFurniture, breakFurn, openActions, doAction, standUp, centerOf, carryCells, updateCarry, placeCarry, 
  rotateCarry, syncFurniture, furn, candleL, removeFurnAt, syncFurn, frameTex, SMALL };
