// Crates, furniture storage, car trunks, loot window, letters, using items.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './interact.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { CAR_SCALE } from '../props.js';
import { state, hooks } from '../core/state.js';
import { $, rnd } from '../core/util.js';
import { noiseAt, startTask, task } from './tasks.js';
import { AMMO, ITEMS, addAmmo, isAmmo, itemLabel } from '../data/items.js';
import { countOf, equip, give, slots, take } from './inventory.js';
import { drawHotbar } from '../ui/icons.js';
import { P } from './player.js';
import { addXP, checkQuest, stats } from './survival.js';
import { att, drawBars, toast } from '../ui/hud.js';
import { sfx } from '../core/audio.js';
import { aim, dirV, eyeV } from './interact.js';
import { closeOv, openOv } from '../ui/overlays.js';
import { iconURL } from '../ui/bag.js';
const { GY, B } = Wd;

// ---------- containers: crates, furniture, car trunks ----------
const CONT = new Map(), unlocked = new Set();
let curCont = null;
const LOOT = { food: [['dogfood', 1, 1.2], ['catfood', 1, .8], ['treats', 1, .8], ['knife', 1, .3], ['beans', 1, 3], ['water', 1, 3], ['soda', 1, 2], ['ammo', 6, 1], ['cloth', 1, .6]], tools: [['flashlight', 1, .6], ['hammer', 1, 1.2], ['saw', 1, .8], ['shovel', 1, .7], ['wrench', 1, .9], ['lighter', 1, .4], ['dogbags', 1, .3], ['@melee', 0, 1], ['fireaxe', 1, .3], ['@work', 0, 2], ['paint', 1, 1.4], ['scrap', 2, 3], [B.planks, 4, 2], ['cloth', 2, 1], ['ammo', 8, 1.2], ['water', 1, 1], ['crowbar', 1, .5]],
  home: [['flashlight', 1, .5], ['radio', 1, .2], ['lighter', 1, .6], ['sewkit', 1, .4], ['dogfood', 1, .7], ['treats', 1, .6], ['catfood', 1, .5], ['collar', 1, .35], ['dogbags', 1, .15], ['@ammox', 0, .8], ['@melee', 0, .4], ['@clothes', 0, 1.5], ['cloth', 2, 3], ['bandage', 1, 2], ['water', 1, 2], ['beans', 1, 2], ['medkit', 1, .6], ['ammo', 6, 1.4], ['soda', 1, 1]],
  fridge: [['soda', 1, 3], ['water', 1, 2], ['beans', 1, 1], [null, 0, 3]], cabinet: [['lighter', 1, .5], ['dogfood', 1, .6], ['catfood', 1, .4], ['knife', 1, .5], ['beans', 1, 3], ['soda', 1, 1], ['water', 1, 1], ['cloth', 1, 1], [null, 0, 2]], sink: [['cloth', 2, 2], ['bandage', 1, 1], ['scrap', 1, 1], [null, 0, 2]],
  dresser: [['sewkit', 1, .6], ['@clothes', 0, 2], ['cloth', 2, 3], ['bandage', 1, 1], ['ammo', 6, .7], ['medkit', 1, .3], [null, 0, 1]], washer: [['@clothes', 0, 1.5], ['cloth', 2, 3], [null, 0, 2]], couch: [['ammo', 3, 1], ['scrap', 1, 1], [null, 0, 4]], shelf: [['beans', 1, 1], ['cloth', 1, 1], ['bandage', 1, 1], [null, 0, 2]],
  trunk: [['wrench', 1, .4], ['lighter', 1, .3], ['@melee', 0, .8], ['huntrifle', 1, .25], ['lever', 1, .2], ['crossbow', 1, .12], ['flaregun', 1, .3], ['fuel', 20, .5], ['bow', 1, .2], ['@ammox', 0, .7], ['backpack', 1, .7], ['@clothes', 0, .8], ['@work', 0, .6], ['water', 1, 2], ['scrap', 2, 2], ['cloth', 2, 1.5], [B.planks, 3, 1], ['beans', 1, 1], ['medkit', 1, .4], ['crowbar', 1, .3], [null, 0, 2]],
  police: [['flashlight', 1, 1], ['radio', 1, .5], ['harness', 1, .6], ['treats', 1, .6], ['@guns', 0, 1.2], ['@ammox', 0, 2.5], ['@gear', 0, 2.5], ['ammo', 10, 3], ['bandage', 1, 1.5], ['medkit', 1, 1], ['water', 1, 1]], burnt: [['@work', 0, .5], ['scrap', 2, 2], [null, 0, 4]],
  wardrobe: [['bat', 1, .5], ['bow', 1, .15], ['shells', 4, .4], ['@clothes', 0, 5], ['cloth', 3, 4], ['bandage', 1, .5], [null, 0, 1]], nightstand: [['revolver', 1, .35], ['@ammox', 0, .8], ['bandage', 1, 1.5], ['ammo', 6, 1], ['medkit', 1, .4], ['water', 1, .6], [null, 0, 2]], vanity: [['bandage', 1, 2], ['medkit', 1, .8], ['cloth', 1, 1], [null, 0, 2]],
  desk: [['@ammox', 0, .5], ['ammo', 4, 1], ['bandage', 1, 1], ['cloth', 1, 1], ['soda', 1, .6], [null, 0, 2]], filing: [['cloth', 1, 1], [null, 0, 3]], locker: [['shotgun', 1, 1], ['rifle', 1, .5], ['smg', 1, .7], ['carbine', 1, .6], ['sniper', 1, .15], ['rocket', 1, .08], ['@ammox', 0, 3], ['@gear', 0, 3], ['ammo', 12, 3], ['ammo', 24, 1], ['medkit', 1, 1], ['crowbar', 1, .3]],
  workbench: [['hammer', 1, 1.2], ['saw', 1, 1], ['shovel', 1, .6], ['wrench', 1, 1], ['@melee', 0, 1.2], ['fuel', 20, .8], ['flamer', 1, .1], ['@work', 0, 2.5], ['scrap', 3, 2], ['paint', 1, 2], [B.planks, 4, 1], ['crowbar', 1, .4], ['cloth', 2, 1]],
  clothes: [['tee', 1, 2], ['tank', 1, 1], ['hoodie', 1, 1.5], ['flannel', 1, 1.5], ['sweater', 1, 1.2], ['striped', 1, 1], ['jeans', 1, 1.5], ['cargo', 1, 1], ['worktrou', 1, .8], ['beanie', 1, 1], ['cap', 1, 1.2], ['scarf', 1, 1], ['bandana', 1, 1],
    ['glasses', 1, .6], ['shades', 1, .8], ['jacket', 1, .6], ['parka', 1, .4], ['puffer', 1, .5], ['raincoat', 1, .5], ['longcoat', 1, .3], ['sheepskin', 1, .3], ['trapper', 1, .4], ['cowboy', 1, .3], ['boonie', 1, .4], ['balaclava', 1, .4],
    ['furboots', 1, .3], ['rubberboots', 1, .4], ['workboots', 1, .4], ['fgloves', 1, .6], ['bikehelm', 1, .3], ['skigog', 1, .3], ['skullmask', 1, .15], ['cloth', 2, 2]],
  gear: [['helmet', 1, 1], ['riothelm', 1, 1], ['plates', 1, .6], ['combatboots', 1, 1.2], ['gasmask', 1, .8], ['kneepads', 1, 1], ['elbowpads', 1, .8], ['ammobelt', 1, .8], ['camopants', 1, .8], ['backpack', 1, .6], ['balaclava', 1, .6]],
  work: [['wgloves', 1, 2], ['resp', 1, 1.2], ['skigog', 1, .6], ['toolbelt', 1, 1.2], ['kneepads', 1, 1], ['workboots', 1, 1], ['worktrou', 1, .8], ['pouchbelt', 1, .6], ['bikehelm', 1, .4], ['rubberboots', 1, .6]],
  guns: [['pistol', 1, 2], ['revolver', 1, 1.5], ['shotgun', 1, 1.2], ['huntrifle', 1, .7], ['smg', 1, .5], ['rifle', 1, .35], ['carbine', 1, .4], ['lever', 1, .6], ['mpistol', 1, .6], ['flaregun', 1, .8], ['crossbow', 1, .4], ['sniper', 1, .12], ['rocket', 1, .04], ['minigun', 1, .02]],
  melee: [['knife', 1, 2], ['machete', 1, 1.5], ['bat', 1, 1.2], ['fireaxe', 1, .8], ['hatchet', 1, 1], ['crowbar', 1, .8]],
  ammox: [['ammo', 8, 3], ['r357', 4, 1.5], ['shells', 4, 2], ['r308', 3, 1], ['r556', 10, .7], ['arrow', 3, .8], ['bolt', 3, .6], ['flare', 1, .6], ['fuel', 30, .4], ['rocket', 1, .08]],
  dryer: [['@clothes', 0, 2], ['cloth', 2, 2], [null, 0, 2]],
  cardbox: [['cloth', 2, 2], ['@clothes', 0, 1.2], ['beans', 1, 1], ['water', 1, .8], ['paint', 1, .5], ['scrap', 1, 1], [null, 0, 2]], crate2: [['@work', 0, 1], [B.planks, 3, 2], ['scrap', 2, 2], ['beans', 1, 1], ['@ammox', 0, .5], ['fuel', 15, .3], [null, 0, 1.5]],
  tote: [['@clothes', 0, 2.5], ['cloth', 2, 2], ['bandage', 1, 1], [null, 0, 1]], mlocker: [['@clothes', 0, 1.5], ['@gear', 0, 1], ['@work', 0, 1], ['bandage', 1, 1], ['soda', 1, 1], [null, 0, 1.5]], safe: [['revolver', 1, .8], ['pistol', 1, .5], ['@ammox', 0, 2], ['ammo', 12, 1.5], ['medkit', 1, 1]],
  chest: [['@clothes', 0, 2], ['cloth', 3, 2], ['@melee', 0, .5], ['bow', 1, .2], ['arrow', 4, .4], [null, 0, 1]], freezer: [['beans', 1, .6], ['soda', 1, .6], [null, 0, 4]], dishwasher: [['knife', 1, .5], ['cloth', 1, 1], [null, 0, 3]], bookshelf: [['cloth', 1, .5], ['ammo', 6, .3], ['bandage', 1, .4], [null, 0, 3]],
  // hospital furniture
  bedcab: [['painkillers', 1, 1], ['bandage', 1, 1], ['cloth', 1, 1], ['soda', 1, .5], [null, 0, 2.5]], medcart: [['painkillers', 1, 2], ['antibiotics', 1, .8], ['bandage', 2, 2], ['syringe', 1, .5], ['saline', 1, .8], ['gloves', 1, 1.5], [null, 0, 1.5]],
  crashcart: [['syringe', 1, 1.5], ['saline', 1, 1], ['bandage', 2, 1.5], ['medkit', 1, .4], ['gloves', 1, 1], [null, 0, 1]], linencart: [['cloth', 3, 4], ['@clothes', 0, .5], [null, 0, 2]],
  nstation: [['painkillers', 1, 1], ['bandage', 1, 1], ['gloves', 1, 1], ['flashlight', 1, .3], ['soda', 1, .6], [null, 0, 2.5]], nscorner: [['painkillers', 1, 1], ['bandage', 1, 1], ['gloves', 1, 1], [null, 0, 2.5]],
  recdesk: [['soda', 1, 1], ['radio', 1, .25], ['flashlight', 1, .3], ['lighter', 1, .4], ['painkillers', 1, .5], [null, 0, 3]], vending: [['soda', 2, 3], ['beans', 1, .6], ['water', 1, 1.2], [null, 0, 1.5]],
  examtable: [['gloves', 1, 2], ['bandage', 1, 1.5], ['scalpel', 1, .3], ['splint', 1, .5], [null, 0, 2]], pharmcounter: [['painkillers', 1, 2], ['antibiotics', 1, 1], ['bandage', 1, 1], [null, 0, 2.5]],
  medshelf: [['painkillers', 2, 3], ['antibiotics', 1, 2], ['bandage', 2, 2], ['saline', 1, 1], ['syringe', 1, .6], [null, 0, 1.5]], drugcab: [['syringe', 2, 3], ['antibiotics', 2, 3], ['painkillers', 2, 2], ['medkit', 1, .6]],
  supplyshelf: [['gloves', 2, 3], ['bandage', 3, 2], ['saline', 1, 1.5], ['splint', 1, 1], ['cloth', 2, 1.5], ['resp', 1, .4], [null, 0, 1]], morguefr: [['@clothes', 0, .6], ['lighter', 1, .3], [null, 0, 5]],
  mcrate: [['@ammox', 0, 3], ['@gear', 0, 2], ['@guns', 0, .5], ['r556', 20, 1.5], ['medkit', 1, .8], ['water', 1, 1], ['beans', 1, 1]], medcrate: [['medkit', 1, 3], ['bandage', 2, 4], ['water', 1, 1], ['resp', 1, .5], ['gasmask', 1, .3]],
  dumpster: [['scrap', 2, 3], ['cloth', 2, 2], [B.planks, 3, 1.5], ['soda', 1, .8], ['beans', 1, .5], [null, 0, 2]] };
function rollLoot(kind, n) { const T = LOOT[kind]; const tw = T.reduce((a, e) => a + e[2], 0); const out = [];
  if (rnd() < .06 * att('luck')) n++; for (let i = 0; i < n; i++) { let r = rnd() * tw; for (let e of T) { r -= e[2]; if (r <= 0) { if (typeof e[0] === 'string' && e[0][0] === '@') { const T2 = LOOT[e[0].slice(1)], t2 = T2.reduce((a, x) => a + x[2], 0); let r2 = rnd() * t2; e = T2.find(x => (r2 -= x[2]) <= 0) || T2[0]; } if (e[0] !== null) { const q = isAmmo(e[0]) ? e[1] + Math.floor(rnd() * (e[0] === 'ammo' || e[0] === 'r556' ? 6 : 3)) : e[1]; const ex = out.find(o => o.k === e[0]); if (ex && !ITEMS[e[0]]?.tool) ex.n += q; else out.push({ k: e[0], n: q }); } break; } } }
  return out; }
function container(key, kind, n = 2 + Math.floor(rnd() * 2)) { let c = CONT.get(key); if (!c) { c = { items: rollLoot(kind, n) }; CONT.set(key, c); } return c; }
function openCrate(x, y, z) { const lk = Wd.lootKey(x, y, z), key = 'c' + lk; let fresh = false;
  if (Wd.loot.has(lk)) { Wd.loot.delete(lk); stats.crates++; addXP(10); fresh = true; }
  if (!CONT.has(key)) { const zone = (hooks.crateZone && hooks.crateZone(x, y, z)) || (Wd.LAZY ? 'home' : x < 40 && z < 47 ? 'food' : x < 40 && z > 50 && z < 66 ? 'tools' : 'home');
    if (fresh && stats.crates === 1) CONT.set(key, { items: [{ k: 'water', n: 1 }, { k: 'beans', n: 1 }, { k: 'cloth', n: 2 }] }); else container(key, zone);
    const c = CONT.get(key); if (fresh && stats.crates === 2 && !c.items.some(i => i.k === 'ammo')) c.items.push({ k: 'ammo', n: 8 });
    if (lk === Wd.lootKey(30, GY + 1, 54) && !c.items.some(i => i.k === 'crowbar')) c.items.push({ k: 'crowbar', n: 1 }, { k: 'saw', n: 1 }, { k: 'hammer', n: 1 }, { k: 'knife', n: 1 }); }
  openLoot(key, 'Supply crate'); }
function openLoot(key, title) { curCont = key; $('lootT').textContent = title; sfx.pickup(); drawLoot(); openOv('lootOv'); lootAt = performance.now(); }
let lootAt = 0;
const slotEl = (k, n, onTap) => { const el = document.createElement('div'); el.className = 'slot'; const sz = innerHeight < 520 ? 38 : 52; el.style.width = el.style.height = sz + 'px';
  if (k !== null) { const c = document.createElement('img'); c.src = iconURL(k); c.style.cssText = 'width:72%;height:72%'; el.appendChild(c); const sp = document.createElement('span'); sp.textContent = n; el.appendChild(sp); el.title = itemLabel(k); }
  el.onclick = () => { if (performance.now() - lootAt < 400) return; onTap && onTap(); }; return el; };
function takeFromCont(i) { const c = CONT.get(curCont), it = c.items[i]; if (!it) return; if (isAmmo(it.k)) { addAmmo(it.k, it.n); toast(`+${it.n} ${AMMO[it.k].toLowerCase()}`); c.items.splice(i, 1); }
  else if (give(it.k, it.n)) c.items.splice(i, 1); sfx.pickup(); drawBars(); drawLoot(); }
function drawLoot() { const c = CONT.get(curCont); const g = $('lootG'), b = $('lootB'); g.innerHTML = ''; b.innerHTML = '';
  if (!c.items.length) { const e = document.createElement('div'); e.className = 'empty'; e.textContent = 'Nothing left.'; g.appendChild(e); }
  c.items.forEach((it, i) => g.appendChild(slotEl(it.k, it.n, () => takeFromCont(i))));
  slots.forEach((s, i) => b.appendChild(slotEl(s ? s.k : null, s ? s.n : 0, () => { if (!s) return; if (c.items.length >= 16) { toast('No room in here'); return; } const ex = c.items.find(o => o.k === s.k && !ITEMS[s.k]?.tool); if (ex) ex.n += s.n; else c.items.push({ k: s.k, n: s.n }); slots[i] = null; drawHotbar(); drawBars(); drawLoot(); })));
  $('lootAll').disabled = !c.items.length; }
$('lootAll').onclick = () => { const c = CONT.get(curCont); for (let i = c.items.length - 1; i >= 0; i--) takeFromCont(i); };
$('lootClose').onclick = () => { closeOv('lootOv'); checkQuest(); };
// car trunks: walk up behind a car and search; some are locked and need a crowbar
const trunkPt = c => { const d = 2.45 * CAR_SCALE; return [c.x - Math.sin(c.ry) * d, c.z - Math.cos(c.ry) * d]; };
function nearTrunk() { aim(); let best = -1, bd = 1.9; Wd.cars.forEach((c, i) => { if (c.gone || c.flip || c.kind === 'bus') return; const [tx, tz] = trunkPt(c); const dx = tx - P.pos.x, dz = tz - P.pos.z, d = Math.hypot(dx, dz);
  if (d < bd && (dx * dirV.x + dz * dirV.z) / (d || 1) > .2) { bd = d; best = i; } }); return best; }
const trunkLocked = (c, i) => !unlocked.has(i) && c.kind !== 'burnt' && (c.kind === 'police' || Wd.hash(Math.round(c.x * 10), Math.round(c.z * 10), 5) < .45);
function openTrunk(i) { const c = Wd.cars[i]; if (trunkLocked(c, i)) { if (!countOf('crowbar')) { toast('The trunk is locked. A crowbar would get it open.'); sfx.click(); return; }
    const [tx, tz] = trunkPt(c); startTask({ label: 'Prying the trunk open…', dur: c.kind === 'police' ? 4.5 : 3.2, anim: 'pry', tool: 'crowbar', skill: 'str', at: new THREE.Vector3(tx, GY + 1.9, tz), done: () => { unlocked.add(i); sfx.brk(); toast('You pry the trunk open'); addXP(5); noiseAt(16); openTrunk(i); } }); return; }
  container('t' + i, c.kind === 'police' ? 'police' : c.kind === 'burnt' ? 'burnt' : c.kind === 'ambulance' || c.kind === 'ambopen' ? 'medcrate' : 'trunk'); openLoot('t' + i, c.kind === 'burnt' ? 'Burnt-out trunk' : c.kind === 'police' ? 'Police cruiser trunk' : c.kind === 'ambulance' ? 'Ambulance' : c.kind === 'van' ? 'Van' : 'Car trunk'); }
// hospital medicine: what the progress bar says and how long it takes
const MED_USE = { painkillers: ['Taking painkillers…', 1.4], antibiotics: ['Taking antibiotics…', 1.4], syringe: ['Injecting morphine…', 2], saline: ['Running the saline bag…', 6], splint: ['Splinting…', 5] };
function useItem(si = state.sel) { const s = slots[si]; if (!s) return false; const it = ITEMS[s.k]; if (!it || it.tool) return false; if (it.wear) return equip(si); if (it.mat) { toast(it.label + ': used for crafting (K)'); return true; } if (it.dog) { toast(it.label + ': open your dog\'s commands to put it on'); return true; }
  if (task) return true; const k = s.k, med = !!it.heal, MED = MED_USE[k], dur = MED ? MED[1] : k === 'medkit' ? 5 : k === 'bandage' ? 3 : it.water && !it.food ? 1.3 : 1.8;
  startTask({ label: MED ? MED[0] : med ? (k === 'medkit' ? 'Treating your wounds…' : 'Wrapping a bandage…') : it.water && !it.food ? 'Drinking…' : 'Eating…', dur, anim: med ? 'hands' : 'eat', tool: k, walk: !med, done: () => { const i = slots.findIndex(q => q && q.k === k); if (i < 0) return;
    if (it.raw && rnd() < .35) { P.water = Math.max(0, P.water - 10); P.hp = Math.max(1, P.hp - 4); toast('The raw meat turns your stomach. Cook it first (bag > craft)'); }
    if (it.food) P.food = Math.min(100, P.food + it.food); if (it.water) P.water = Math.min(100, P.water + it.water); if (it.heal) P.hp = Math.min(100, P.hp + it.heal);
    toast(`Used ${it.label}`); sfx.pickup(); take(i); } }); return true; }
// readable letters, diaries and notes lying around: look at one within reach
const lv = new THREE.Vector3();
function lookLetter() { let best = null, bd = .965; for (const l of Wd.letters) { lv.set(l.x - eyeV.x, l.y - eyeV.y, l.z - eyeV.z); const d = lv.length(); if (d > 2.3) continue;
  const c = lv.normalize().dot(dirV); if (c > bd) { bd = c; best = l; } } return best; }
function readLetter(l) { $('readT').textContent = l.title; $('readP').textContent = l.text; l.read = true; openOv('readOv'); sfx.place(); }

const openContKey = () => curCont;
export { drawLoot, openContKey, CONT, unlocked, LOOT, rollLoot, container, openCrate, openLoot, nearTrunk, trunkLocked, openTrunk, useItem, lookLetter, readLetter };
