// Backpack screen: tool belt, bag, item details, drag and drop.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './overlays.js';
import { GUN_MODELS } from '../guns.js';
import { renderIcon } from '../items.js';
import { hooks } from '../core/state.js';
import './radio.js';
import { state } from '../core/state.js';
import { $, isTouch } from '../core/util.js';
import { flash } from '../core/render.js';
import { AMMO, GUNS, ITEMS, MELEE, RECIPES, SLOTS, isAmmo, isBlock, itemLabel, itemWeight } from '../data/items.js';
import { ARMOR, CARRY_EQ, eqItems, equip, lookOf, slots, unequip } from '../game/inventory.js';
import { drawHotbar, icon, itemObj } from './icons.js';
import { P } from '../game/player.js';
import { openQuests } from '../game/survival.js';
import { CARRY, toast } from './hud.js';
import { sfx } from '../core/audio.js';
import { useItem } from '../game/containers.js';
import { dropItem } from '../game/worlditems.js';
import { toggleLight } from './input.js';
import { bodyShot, closeOv, openOv } from './overlays.js';
import { openCraft } from './craft.js';

// ---------- backpack: tool belt (slots 0-8 = hotbar) + bag (9-26), item details and actions; crafting is its own screen ----------
const BELT = 9, iconURLs = new Map();
const iconURL = k => { if (!iconURLs.has(k)) { let u = ''; try { u = icon(k).toDataURL(); } catch (_) {} iconURLs.set(k, u); } return iconURLs.get(k); };
const bigIcons = new Map();
function bigIconURL(k) { if (!bigIcons.has(k)) { let u = ''; try { u = renderIcon(itemObj(k), 160, GUN_MODELS[k] ? 'side' : undefined).toDataURL(); } catch (_) { u = iconURL(k); } bigIcons.set(k, u); } return bigIcons.get(k); }
const TOOLSET = new Set(['shovel', 'saw', 'hammer', 'wrench', 'lighter', 'sewkit', 'crowbar', 'flashlight', 'radio']);
const CATS = { weapon: ['Weapon', '#d9693a'], tool: ['Tool', '#d8b04a'], food: ['Food', '#7fb069'], drink: ['Drink', '#5fa8c8'], med: ['Medical', '#e05a5a'], wear: ['Clothing', '#a98be0'], armour: ['Armour', '#8f9bb0'], mat: ['Material', '#b08a5c'], block: ['Building', '#9a8f7c'], pet: ['Pet gear', '#c88a5a'], ammo: ['Ammo', '#c8a050'] };
function catOf(k) { if (isBlock(k)) return 'block'; if (isAmmo(k)) return 'ammo'; const it = ITEMS[k] || {}; if (TOOLSET.has(k)) return 'tool'; if (it.gun || MELEE[k]) return 'weapon'; if (it.wear) return it.ar >= .05 ? 'armour' : 'wear'; if (it.heal) return 'med'; if (it.food) return 'food'; if (it.water) return 'drink'; if (it.dog) return 'pet'; if (it.mat) return 'mat'; return 'mat'; }
const FILTERS = [['all', 'All'], ['weapon', 'Weapons'], ['tool', 'Tools'], ['eat', 'Food & meds'], ['wear', 'Clothing'], ['mat', 'Materials']];
const inFilter = (k, f) => f === 'all' || (f === 'eat' ? ['food', 'drink', 'med'].includes(catOf(k)) : f === 'wear' ? ['wear', 'armour', 'pet'].includes(catOf(k)) : f === 'mat' ? ['mat', 'block'].includes(catOf(k)) : catOf(k) === f);
const DESC = {
  painkillers: 'A bottle of hospital painkillers. Takes the edge off: heals a little, quickly.', antibiotics: 'A blister pack of antibiotics from a hospital pharmacy. Heals a little.', syringe: 'A single dose of morphine. Heals a lot in two seconds.',
  saline: 'A litre bag of saline. Slow to run, but it heals and rehydrates you.', splint: 'A padded splint and wrap. Five seconds to put on, heals well. Craft one from a plank and a bandage.', gloves: 'A box of surgical gloves. Used to make first aid kits from hospital supplies.', scalpel: 'A surgical scalpel. Very fast, light and quiet, but it does little damage.',
  hatchet: 'A short wood axe. Chops trees and wooden blocks fast and hits hard up close.', pistol: 'A dependable 9mm sidearm. Loud: every infected nearby will hear it.', crowbar: 'Steel pry bar. Opens locked doors, car trunks, lockers and safes, and pulls boards off windows.',
  machete: 'Long blade that cuts through limbs and brush.', knife: 'Combat knife. Fast to swing, and the tool you need to skin and butcher animals or cut arrows.', fireaxe: 'Heavy two-handed axe. Slow, but the hardest-hitting melee weapon and best at chopping.', bat: 'A baseball bat with nails driven through it.',
  shovel: 'A steel spade. Digs dirt, grass, sand and gravel fast, and digs the roots of a cut-down stump out of the ground.', saw: 'A hand saw. Cuts logs into planks, saws antlers off deer and is needed for crossbows.', hammer: 'Claw hammer. Repairs and takes apart wooden furniture, pulls boards and builds barricades and crates.', wrench: 'Pipe wrench. Repairs and takes apart metal things and is needed for guns and armour.',
  lighter: 'A refillable lighter. Lets you light a small fire to cook raw meat.', sewkit: 'Needles, thread and patches. Repairs fabric and stitches knee pads.', radio: 'A hand-crank emergency radio with AM, FM, shortwave and weather bands. Hold the crank to charge it. Somebody out there is still talking.', flashlight: 'A heavy torch that throws a strong beam. Press F (or the torch button) to switch it on. Infected notice the light.',
  beans: 'A can of beans. Filling, and it never goes off.', water: 'Clean bottled water.', soda: 'Flat, warm and sugary. Better than nothing.', bandage: 'A clean bandage. Stops bleeding and patches small wounds.', medkit: 'A first aid kit. Treats serious wounds.',
  dogfood: 'Dry dog food. Feed a stray three times and it may stay with you.', treats: 'Dog treats. Good for earning a dog\'s trust.', catfood: 'A tin of cat food.',
  venison: 'Raw deer meat. Cook it first or it may make you sick.', gamemeat: 'Raw meat from small game. Cook it first.', cookedmeat: 'Meat cooked over a small fire. Very filling.',
  hide: 'A deer hide. Cut and sew it into knee pads.', pelt: 'A small fur pelt. Cut it into rags.', antler: 'A deer antler. Keep it as a trophy or for crafting later.',
  collar: 'A leather collar for your dog.', harness: 'A tactical harness that protects your dog.', dogbags: 'Saddlebags so your dog can carry supplies.',
  cloth: 'Torn rags. Used for bandages, masks and patching gear.', paint: 'A can of paint. Paint walls and furniture, or make road-sign armour.', scrap: 'Bent metal and bolts. The base of most crafted weapons and armour.',
};
const TOOL_USE = { shovel: 'Dig soil fast · dig out tree stumps and their roots (cut the stump down first)', radio: 'Listen for broadcasts · save stations to the presets · keeps playing while you walk', crowbar: 'Pry locked doors, trunks, lockers and safes · pull boards', hammer: 'Repair and dismantle wood · pull boards · barricades, crates, bats, armour', wrench: 'Repair and dismantle metal · pipe shotgun, flamethrower, chainmail', saw: 'Logs to planks · antlers off deer · crossbow', knife: 'Skin and butcher animals · arrows and bolts · cut pelts and hide', machete: 'Arrows and bolts · cut pelts · dismantle fabric', hatchet: 'Logs to planks · dismantle wood', fireaxe: 'Logs to planks · dismantle wood', lighter: 'Cook meat on a small fire', sewkit: 'Repair fabric · knee pads', flashlight: 'Light in the dark (F)' };
const weightNow = () => slots.reduce((a, s) => a + (s ? itemWeight(s.k) * s.n : 0), 0) + eqItems().reduce((a, it) => a + it.weight * .5, 0);
const stackable = k => !ITEMS[k]?.tool && !ITEMS[k]?.wear;
state.invSel = -1; let invWorn = null, invFilter = 'all', invMove = -1; state.invTab = 'bag';
const bagOpen = () => $('inv').classList.contains('show');
function moveSlot(a, b) { if (a === b || a < 0 || b < 0) return; const A = slots[a], Bs = slots[b];
  if (A && Bs && A.k === Bs.k && stackable(A.k)) { Bs.n += A.n; slots[a] = null; } else { slots[a] = Bs; slots[b] = A; }
  state.invSel = slots[b] ? b : -1; sfx.click(); drawHotbar(); drawBag(); }
const firstFree = (from, to) => { for (let i = from; i < to; i++) if (!slots[i]) return i; return -1; };
function toBelt(i) { const f = firstFree(0, BELT); if (f >= 0) { moveSlot(i, f); toast(`${itemLabel(slots[f].k)} is on your tool belt (${f + 1})`); return; } invMove = i; toast('Tool belt is full: tap a belt slot to swap'); drawBag(); }
function toBag(i) { const f = firstFree(BELT, slots.length); if (f < 0) { toast('Your bag is full'); return; } moveSlot(i, f); }
function splitStack(i) { const s = slots[i]; if (!s || s.n < 2) return; const f = firstFree(BELT, slots.length) >= 0 ? firstFree(BELT, slots.length) : firstFree(0, BELT); if (f < 0) { toast('No free slot to split into'); return; } const h = Math.floor(s.n / 2); s.n -= h; slots[f] = { k: s.k, n: h }; state.invSel = f; drawHotbar(); drawBag(); }
function sortBag() { const order = ['weapon', 'tool', 'ammo', 'med', 'food', 'drink', 'armour', 'wear', 'pet', 'mat', 'block'];
  const items = slots.slice(BELT).filter(Boolean); const merged = []; for (const s of items) { const m = stackable(s.k) && merged.find(q => q.k === s.k); if (m) m.n += s.n; else merged.push({ ...s }); }
  merged.sort((a, b) => order.indexOf(catOf(a.k)) - order.indexOf(catOf(b.k)) || itemLabel(a.k).localeCompare(itemLabel(b.k)));
  for (let i = BELT; i < slots.length; i++) slots[i] = merged[i - BELT] || null; state.invSel = -1; sfx.click(); drawHotbar(); drawBag(); }
function openInv(tab) { if (tab) state.invTab = tab; if (state.invTab === 'quest') state.invTab = 'bag'; if (state.invTab === 'craft') { openCraft(); return; } closeOv('craftOv', true); closeOv('questOv', true); $('bagBd').classList.remove('on'); invMove = -1; if (state.invSel >= 0 && !slots[state.invSel]) state.invSel = -1; drawBag(); openOv('inv'); }
function closeInv() { invMove = -1; closeOv('inv'); }
// slot elements are built once and only refreshed
const slotEls = [];
function bagSlotEl(i) { if (slotEls[i]) return slotEls[i]; const el = document.createElement('div'); el.className = 'is'; el.dataset.i = i; el.innerHTML = '<img alt=""><span class="n"></span><span class="k"></span><i class="c"></i>';
  if (i < BELT) el.querySelector('.k').textContent = i + 1; dragable(el, () => i); slotEls[i] = el; return el; }
function paintSlot(i) { const el = bagSlotEl(i), s = slots[i], img = el.querySelector('img'), k = s ? s.k : null;
  const ik = k == null ? null : k + (s.ic ? '|' + s.lb : ''); /* studio slots carry their own piece icon and name */
  if (el._k !== ik) { el._k = ik; img.src = k != null ? s.ic || iconURL(k) : ''; img.style.display = k != null ? '' : 'none'; el.querySelector('.c').style.background = k != null ? CATS[catOf(k)][1] : 'none'; el.title = k != null ? s.lb || itemLabel(k) : ''; }
  el.querySelector('.n').textContent = s && (s.n > 1 || stackable(k)) ? s.n : '';
  el.classList.toggle('hand', i === state.sel && i < BELT); el.classList.toggle('on', i === state.invSel); el.classList.toggle('dim', !!s && !inFilter(k, invFilter)); el.classList.toggle('tgt', invMove >= 0 && i !== invMove); }
function drawBag() { const bg = $('beltG'), gg = $('bagG'); if (!bg.children.length) { for (let i = 0; i < BELT; i++) bg.appendChild(bagSlotEl(i)); for (let i = BELT; i < slots.length; i++) gg.appendChild(bagSlotEl(i)); }
  for (let i = 0; i < slots.length; i++) paintSlot(i);
  const w = weightNow(), cap = CARRY(); $('bagWt').textContent = `${w.toFixed(1)} / ${cap.toFixed(0)} kg`; $('bagWb').style.width = Math.min(100, w / cap * 100) + '%'; $('bagW').classList.toggle('heavy', w > cap * .85);
  const f = $('bagF'); if (!f.children.length) for (const [k, l] of FILTERS) { const b = document.createElement('button'); b.textContent = l; b.dataset.f = k; b.onclick = () => { invFilter = k; drawBag(); }; f.appendChild(b); }
  [...f.children].forEach(b => b.classList.toggle('on', b.dataset.f === invFilter));
  const am = Object.entries(P.am || {}).filter(([, n]) => n > 0); $('ammoS').innerHTML = am.length ? am.map(([k, n]) => `<span title="${AMMO[k]}"><img src="${iconURL(k)}" alt="">${n} <em>${AMMO[k]}</em></span>`).join('') : '<span><em>No loose ammo</em></span>';
  document.querySelectorAll('.bagTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === state.invTab)); $('inv').classList.toggle('wearTab', state.invTab === 'wear');
  $('invw').textContent = invMove >= 0 ? 'Tap the slot to move it to. Tap the same item again to cancel.' : isTouch ? 'Tap an item to see what it is and what you can do with it. Drag an item onto another slot to move it.' : 'Click an item for details and actions. Drag to move. With an item selected, press 1-9 to put it on that tool belt slot.';
  if (state.invTab === 'wear') drawWear(); drawDetail(); }
function tapSlot(i) { if (performance.now() - state.invAt < 250) return; if (invMove >= 0) { if (i === invMove) { invMove = -1; drawBag(); return; } const m = invMove; invMove = -1; moveSlot(m, i); return; }
  invWorn = null; state.invSel = slots[i] ? (state.invSel === i ? -1 : i) : -1; if (slots[i]) sfx.click(); drawBag(); }
state.invAt = 0;
// drag and drop between slots (mouse and touch). A short tap selects instead.
let drag = null;
function dragable(el, idx) {
  el.addEventListener('pointerdown', e => { if (e.button > 0) return; const i = idx(); drag = { i, x: e.clientX, y: e.clientY, on: false, el }; el.setPointerCapture?.(e.pointerId); });
  el.addEventListener('pointermove', e => { if (!drag || drag.el !== el) return; const d = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
    if (!drag.on && d > 9 && slots[drag.i]) { drag.on = true; const g = $('dragG'); g.innerHTML = `<img src="${iconURL(slots[drag.i].k)}">`; g.style.display = 'block'; el.style.opacity = .35; }
    if (drag.on) { const g = $('dragG'); g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px'; const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('.is'); slotEls.forEach(s => s.classList.toggle('over', s === t)); } });
  const end = e => { if (!drag || drag.el !== el) return; const d = drag; drag = null; el.style.opacity = ''; $('dragG').style.display = 'none'; slotEls.forEach(s => s.classList.remove('over'));
    if (!d.on) { if (e.type === 'pointerup') tapSlot(d.i); return; } const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('.is'); if (t && t.dataset.i != null) moveSlot(d.i, +t.dataset.i);
 };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); }
function statRows(k) { const it = ITEMS[k] || {}, r = [], n = slots[state.invSel]?.n || 1, wt = itemWeight(k), bar = (v, m) => `<span class="sbar"><i style="width:${Math.min(100, v / m * 100)}%"></i></span>`;
  r.push(['Weight', `${wt < .1 ? wt.toFixed(2) : wt.toFixed(1)} kg${n > 1 && !invWorn ? ` · ${(wt * n).toFixed(1)} total` : ''}`]);
  if (it.food) r.push(['Food', `+${it.food}${bar(it.food, 40)}`]); if (it.water) r.push(['Water', `+${it.water}${bar(it.water, 40)}`]); if (it.heal) r.push(['Heals', `+${it.heal}${bar(it.heal, 60)}`]); if (it.raw) r.push(['Raw', 'May make you sick']);
  const g = GUNS[k]; if (g) { r.push(['Damage', `${g.pel ? g.pel + ' × ' : ''}${g.dmg}${bar(g.dmg * (g.pel || 1), 140)}`], ['Headshot', g.hd], ['Magazine', `${g.mag} · ${g.mode}`], ['Ammo', `${AMMO[g.am]} (${P.am[g.am] || 0})`], ['Range', g.rng + ' m'], ['Noise', g.noise < 10 ? 'Silent' : g.noise + ' m']); }
  const m = MELEE[k]; if (m && !g) r.push(['Damage', `${m.dmg}${bar(m.dmg, 50)}`], ['Swing', `${(1 / m.cd).toFixed(1)}/s`], ['Chopping', m.wood < .45 ? 'Excellent' : m.wood < .65 ? 'Good' : 'Poor']);
  if (it.wear) { r.push(['Slot', SLOTS.find(s => s[0] === it.slot)?.[1] || it.slot]); if (it.ar) r.push(['Armour', `${Math.round(it.ar * 100)}%${bar(it.ar, .35)}`]); if (it.carry) r.push(['Carry', `+${it.carry} kg`]); }
  return r.map(([a, b]) => `<div class="st"><span>${a}</span><b>${b}</b></div>`).join(''); }
function usedIn(k) { const rs = RECIPES.filter(r => r.need.some(([q]) => q === k) || (r.tools || []).some(a => a.includes(k))); return rs.map(r => r.label || itemLabel(r.out)); }
function actButton(label, fn, cls = '', key = '') { const b = document.createElement('button'); b.className = cls; b.innerHTML = label + (key && !isTouch ? ` <kbd>${key}</kbd>` : ''); b.onclick = fn; return b; }
function drawDetail() { const d = $('bagD'); const i = state.invSel, s = invWorn ? { k: invWorn[1], n: 1 } : slots[i];
  if (!s) { d.innerHTML = `<div class="dEmpty"><div><svg viewBox="0 0 26 26" fill="none" stroke="#e8dcc4" stroke-width="1.5" stroke-linejoin="round"><path d="M10 5V3.5h6V5"/><path d="M6 12a7 7 0 0 1 14 0v10a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 6 22z"/><path d="M6 12.5h14M9 16.5h8v5H9zM13 12.5v2.5"/></svg>${state.invTab === 'wear' ? 'Tap something you are wearing to see it.' : 'Tap an item to see what it is<br>and what you can do with it.'}</div></div>`; return; }
  const k = s.k, it = ITEMS[k] || {}, cat = CATS[catOf(k)], uses = TOOL_USE[k], used = usedIn(k);
  const desc = DESC[k] || (isBlock(k) ? 'A building block. Hold it on your tool belt and place it in the world.' : it.gun ? `${GUNS[k].mode} fire. Uses ${AMMO[GUNS[k].am].toLowerCase()}.` : it.wear ? `Worn on your ${(SLOTS.find(q => q[0] === it.slot)?.[1] || '').toLowerCase()}.${it.ar ? ' Stops some of the damage you take.' : ''}${it.carry ? ' Lets you carry more.' : ''}` : '');
  const where = invWorn ? 'Wearing' : i < BELT ? (i === state.sel ? 'In your hand' : 'Tool belt ' + (i + 1)) : 'In your bag';
  d.innerHTML = `<div class="dTop"><div class="dIc"><img src="${bigIconURL(k)}" alt=""></div><div><div class="dName">${itemLabel(k)}${s.n > 1 ? ` <span style="color:#a99d88;font-size:.7em">×${s.n}</span>` : ''}</div><div class="tags"><span class="tag c" style="background:${cat[1]}">${cat[0]}</span><span class="tag">${where}</span>${k === 'flashlight' && flash.intensity ? '<span class="tag" style="color:#f6d29a">On</span>' : ''}</div></div></div>
    <p class="dDesc">${desc}</p><div class="stats">${statRows(k)}</div>${uses ? `<div class="dUse"><b>Use:</b> ${uses}</div>` : ''}${used.length ? `<div class="dUse"><b>Crafting:</b> ${used.slice(0, 5).join(', ')}${used.length > 5 ? '…' : ''}</div>` : ''}<div class="acts"></div>`;
  const A = d.querySelector('.acts');
  if (invWorn) { A.appendChild(actButton('Take off', () => { unequip(invWorn[0]); invWorn = null; drawBag(); }, 'p w')); return; }
  if (it.heal || it.food || it.water) A.appendChild(actButton(it.heal ? 'Use' : it.water && !it.food ? 'Drink' : 'Eat', () => { closeInv(); useItem(i); }, 'p', 'E'));
  if (it.wear) A.appendChild(actButton('Wear', () => { equip(i); state.invSel = -1; drawBag(); }, 'p', 'E'));
  if (k === 'radio') A.appendChild(actButton('Tune the radio', () => { closeInv(); hooks.openRadio && hooks.openRadio('hand'); }, 'p', 'E'));
  if (k === 'flashlight') A.appendChild(actButton(flash.intensity ? 'Switch off' : 'Switch on', () => { toggleLight(); drawBag(); }, 'p', 'F'));
  if (i < BELT) { if (i !== state.sel) A.appendChild(actButton('Hold in hand', () => { state.sel = i; drawHotbar(); drawBag(); }, A.children.length ? '' : 'p', String(i + 1))); A.appendChild(actButton('Move to bag', () => toBag(i))); }
  else A.appendChild(actButton('Put on tool belt', () => toBelt(i), A.children.length ? '' : 'p', '1-9'));
  A.appendChild(actButton(invMove === i ? 'Cancel move' : 'Move…', () => { invMove = invMove === i ? -1 : i; drawBag(); }));
  if (s.n > 1 && stackable(k)) A.appendChild(actButton('Split stack', () => splitStack(i)));
  if (used.length && !it.tool) A.appendChild(actButton('Crafting', () => { state.crFocus = k; openCraft(); }));
  A.appendChild(actButton(s.n > 1 ? 'Drop one' : 'Drop', () => dropAt(i, false), 'r', 'Q')); if (s.n > 1) A.appendChild(actButton('Drop all', () => dropAt(i, true), 'r'));
  if (it.dog) { const p = document.createElement('div'); p.className = 'dUse w'; p.style.gridColumn = '1/3'; p.textContent = 'Put it on your dog from its command menu (E on your dog).'; A.appendChild(p); }
  if (A.children.length % 2) A.lastElementChild.classList.add('w'); }
function dropAt(i, all) { if (!slots[i]) return; closeInv(); dropItem(all, i); state.invSel = slots[i] ? i : -1; }
function drawWear() { const el = $('wear'); el.innerHTML = ''; const sm = innerHeight < 520;
  const key = JSON.stringify([P.eq, P.char?.name, P.char?.skin, P.char?.hair]); if (key !== state.wearShotKey || !state.wearShot) { state.wearShot = bodyShot(lookOf(), sm ? 112 : 200, sm ? 176 : 320); state.wearShotKey = key; } state.wearShot.className = 'wfig'; el.appendChild(state.wearShot);
  const gl = document.createElement('div'); gl.className = 'wslots';
  for (const [sl, name] of SLOTS) { const k = P.eq?.[sl], b = document.createElement('button'); b.className = 'wsl' + (k ? ' on' : '') + (invWorn?.[0] === sl ? ' sel' : '');
    b.innerHTML = (k ? `<img src="${iconURL(k)}" alt="">` : '<i></i>') + `<span><b>${name}</b>${k ? ITEMS[k].label : 'own clothes'}</span>`;
    b.onclick = () => { if (!k) return; state.invSel = -1; invWorn = invWorn?.[0] === sl ? null : [sl, k]; drawBag(); }; gl.appendChild(b); }
  const sum = document.createElement('div'); sum.className = 'dUse'; sum.style.gridColumn = '1/3'; sum.style.margin = '4px 0 0'; sum.innerHTML = `<b>Armour</b> ${Math.round(ARMOR() * 100)}% · <b>Carry</b> +${CARRY_EQ()} kg`; gl.appendChild(sum); el.appendChild(gl); }
$('invClose').onclick = () => closeInv();
$('bagSort').onclick = () => sortBag();
document.querySelectorAll('.bagTabs button').forEach(b => b.onclick = () => { const t = b.dataset.t; state.invSel = t === 'wear' ? -1 : state.invSel; invWorn = null; if (t === 'quest') { openQuests(); return; } closeOv('questOv', true);
  if (t === 'craft') { closeOv('inv', true); state.invTab = 'craft'; openCraft(); } else { state.invTab = t; if (!bagOpen()) { closeOv('craftOv', true); openInv(); } else drawBag(); } });

export { iconURL, bigIconURL, CATS, catOf, DESC, bagOpen, moveSlot, openInv, closeInv, drawBag, tapSlot, actButton, dropAt };
