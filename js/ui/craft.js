// Crafting screen.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './bag.js';
import { state } from '../core/state.js';
import { $ } from '../core/util.js';
import { haveAny, startTask, task } from '../game/tasks.js';
import { AMMO, GUNS, ITEMS, MELEE, RECIPES, SLOTS, addAmmo, isAmmo, isBlock, itemLabel } from '../data/items.js';
import { countOf, give, removeItem } from '../game/inventory.js';
import { addXP } from '../game/survival.js';
import { att, toast } from './hud.js';
import { sfx } from '../core/audio.js';
import { closeOv, openOv } from './overlays.js';
import { CATS, DESC, actButton, bigIconURL, catOf, iconURL } from './bag.js';

// ---- crafting screen ----
const RCATS = [['med', 'Medical'], ['food', 'Food'], ['weapon', 'Weapons and ammo'], ['gear', 'Clothing and armour'], ['build', 'Building'], ['mat', 'Materials']];
const rcat = r => isBlock(r.out) ? 'build' : isAmmo(r.out) || GUNS[r.out] || MELEE[r.out] ? 'weapon' : ITEMS[r.out]?.wear ? 'gear' : ITEMS[r.out]?.heal ? 'med' : ITEMS[r.out]?.food ? 'food' : 'mat';
const canCraft = r => r.need.every(([k, n]) => countOf(k) >= n) && (r.tools || []).every(alt => haveAny(alt));
let crSel = 0, crOnly = false; state.crFocus = null;
function openCraft() { state.invTab = 'craft'; closeOv('inv', true); closeOv('questOv', true); drawCraft(); openOv('craftOv'); }
function drawCraft() { const L = $('crList'); L.innerHTML = '';
  const F = $('crF'); F.innerHTML = ''; for (const [v, l] of [[false, 'All recipes'], [true, 'Can make now']]) { const b = document.createElement('button'); b.textContent = l; b.className = crOnly === v ? 'on' : ''; b.onclick = () => { crOnly = v; state.crFocus = null; drawCraft(); }; F.appendChild(b); }
  if (state.crFocus != null) { const b = document.createElement('button'); b.className = 'on'; b.textContent = 'Uses ' + itemLabel(state.crFocus).toLowerCase() + ' ✕'; b.onclick = () => { state.crFocus = null; drawCraft(); }; F.appendChild(b); }
  document.querySelectorAll('.bagTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === 'craft'));
  const vis = RECIPES.map((r, i) => [r, i]).filter(([r]) => (!crOnly || canCraft(r)) && (state.crFocus == null || r.need.some(([q]) => q === state.crFocus) || (r.tools || []).some(a => a.includes(state.crFocus))));
  if (!vis.some(([, i]) => i === crSel) && vis.length) crSel = vis[0][1];
  for (const [c, name] of RCATS) { const rs = vis.filter(([r]) => rcat(r) === c); if (!rs.length) continue; const h = document.createElement('div'); h.className = 'crG'; h.textContent = name; L.appendChild(h);
    for (const [r, i] of rs) { const ok = canCraft(r), b = document.createElement('button'); b.className = 'cr' + (ok ? ' ok' : ' no') + (i === crSel ? ' on' : '');
      const miss = r.need.filter(([k, n]) => countOf(k) < n).length + (r.tools || []).filter(a => !haveAny(a)).length;
      b.innerHTML = `<img src="${iconURL(r.out)}" alt=""><span class="t"><b>${r.label || itemLabel(r.out)}${r.n > 1 ? ' ×' + r.n : ''}</b><small>${ok ? 'Ready to make' : miss + ' missing'}</small></span><i class="dot"></i>`;
      b.onclick = () => { crSel = i; drawCraft(); }; L.appendChild(b); } }
  if (!vis.length) L.innerHTML = '<div class="dEmpty">Nothing you can make right now. Find more materials and tools.</div>';
  drawRecipe(vis.length ? RECIPES[crSel] : null); }
function drawRecipe(r) { const d = $('crD'); if (!r) { d.innerHTML = ''; return; } const nm = r.label || itemLabel(r.out), cat = CATS[isAmmo(r.out) ? 'ammo' : catOf(r.out)], ok = canCraft(r);
  const desc = isAmmo(r.out) ? `Adds ${r.n} ${AMMO[r.out].toLowerCase()} to your ammo.` : DESC[r.out] || (isBlock(r.out) ? 'A building block you can place in the world.' : ITEMS[r.out]?.wear ? `Worn on your ${(SLOTS.find(q => q[0] === ITEMS[r.out].slot)?.[1] || '').toLowerCase()}.` : '');
  const sec = Math.max(1, (r.t || 2.5) * (1 - .04 * att('agility')));
  d.innerHTML = `<div class="dTop"><div class="dIc"><img src="${bigIconURL(r.out)}" alt=""></div><div><div class="dName">${nm}${r.n > 1 ? ` <span style="color:#a99d88;font-size:.7em">×${r.n}</span>` : ''}</div><div class="tags"><span class="tag c" style="background:${cat[1]}">${cat[0]}</span><span class="tag">${sec.toFixed(1)} s</span></div></div></div><p class="dDesc">${desc}</p>
    <div class="dSec">Materials</div><div class="req">${r.need.map(([k, n]) => { const h = countOf(k); return `<div class="rq ${h >= n ? 'ok' : 'no'}"><img src="${iconURL(k)}" alt=""><span>${itemLabel(k)}</span><b>${h} / ${n}</b></div>`; }).join('')}</div>
    ${r.tools ? `<div class="dSec">Tools (kept)</div><div class="req">${r.tools.map(alt => { const h = haveAny(alt); return `<div class="rq ${h ? 'ok' : 'no'}"><img src="${iconURL(h || alt[0])}" alt=""><span>${alt.map(q => itemLabel(q)).join(' or ')}</span><b>${h ? 'Have' : 'Need'}</b></div>`; }).join('')}</div>` : ''}<div class="acts"></div>`;
  const b = actButton(ok ? 'Craft' : 'Missing items', () => craftNow(r), 'p w', 'Enter'); b.disabled = !ok; d.querySelector('.acts').appendChild(b); }
function craftNow(r) { if (!canCraft(r)) return; if (task) { toast('Finish what you are doing first'); return; } const nm = r.label || itemLabel(r.out); closeOv('craftOv');
  startTask({ label: (r.anim === 'light' ? 'Cooking' : 'Crafting') + ': ' + nm.toLowerCase() + '…', dur: r.t || 2.5, anim: r.anim || (r.tools ? 'work' : 'hands'), tool: r.tools ? haveAny(r.tools[0]) : (isBlock(r.need[0][0]) ? null : r.need[0][0]), skill: 'agi', done: () => { if (!r.need.every(([k, n]) => countOf(k) >= n)) { toast('Missing materials'); return; } r.need.forEach(([k, n]) => removeItem(k, n)); if (isAmmo(r.out)) { addAmmo(r.out, r.n); toast(`+${r.n} ${AMMO[r.out].toLowerCase()}`); } else { give(r.out, r.n); toast(`Made ${nm.toLowerCase()}`); } sfx.place(); addXP(2); } }); }
$('craftClose').onclick = () => closeOv('craftOv');

export { crSel, openCraft, drawCraft, craftNow };
