// Inventory slots: give, take, count, equip and unequip.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import '../data/items.js';
import { CHAR_DEFAULT } from '../character.js';
import { state } from '../core/state.js';
import { $ } from '../core/util.js';
import { ITEMS, itemLabel } from '../data/items.js';
import { drawHotbar } from '../ui/icons.js';
import { P } from './player.js';
import { applyChar, toast } from '../ui/hud.js';
import { sfx } from '../core/audio.js';

const slots = Array.from({ length: 27 }, () => null);
state.sel = 0;
function give(k, n = 1, quiet) { let left = n;
  for (const s of slots) if (s && s.k === k && !ITEMS[k]?.tool) { s.n += left; left = 0; break; }
  if (left) { const i = slots.findIndex(s => !s); if (i >= 0) slots[i] = { k, n: left }; else { toast('Bag full'); return false; } }
  if (!quiet) { toast(`+${n} ${itemLabel(k)}`); $('bagBd')?.classList.add('on'); } drawHotbar(); return true; }
function take(i, n = 1) { const s = slots[i]; if (!s) return; s.n -= n; if (s.n <= 0) slots[i] = null; drawHotbar(); }
const cur = () => slots[state.sel];
// equipment: P.eq[slot] = item key. Worn items override the creator look; nothing worn = your own clothes
const eqItems = () => Object.values(P.eq || {}).map(k => ITEMS[k]).filter(Boolean);
const ARMOR = () => Math.min(.5, eqItems().reduce((a, it) => a + it.ar, 0)), CARRY_EQ = () => eqItems().reduce((a, it) => a + it.carry, 0);
function lookOf() { const c = { ...structuredClone(CHAR_DEFAULT), ...(P.char || {}) }; c.extras = [...(c.extras || [])];
  for (const it of eqItems()) for (const [o, v] of Object.entries(it.look)) { if (o === 'x') { if (!c.extras.includes(v)) c.extras.push(v); } else c[o] = v; }
  if (P.eq?.back) { c.side = c.side === 2 || c.side === 3 ? 0 : c.side; }
  const lg = ['huntrifle', 'rifle', 'shotgun', 'pipegun', 'carbine', 'lever', 'sniper', 'crossbow'].filter(k => countOf(k)), sg = lg.some(k => k === 'shotgun' || k === 'pipegun'), rf = lg.some(k => !(k === 'shotgun' || k === 'pipegun')); if (lg.length) c.weapon = rf && sg ? 3 : rf ? 1 : 2;
  if (countOf('fireaxe') || countOf('hatchet') || countOf('machete')) { if (!c.side) c.side = 4; } return c; }
function equip(i) { const s = slots[i], it = s && ITEMS[s.k]; if (!it?.wear) return false; P.eq = P.eq || {}; const old = P.eq[it.slot]; take(i); P.eq[it.slot] = s.k;
  if (old) give(old, 1, true); toast(`Wearing ${it.label}`); sfx.pickup(); applyChar(); return true; }
function unequip(slot) { const k = P.eq?.[slot]; if (!k) return; if (!give(k, 1, true)) return; delete P.eq[slot]; toast(`Took off ${ITEMS[k].label}`); applyChar(); }
const countOf = k => slots.reduce((a, s) => a + (s && s.k === k ? s.n : 0), 0);
function removeItem(k, n) { for (let i = 0; i < slots.length && n > 0; i++) { const s = slots[i]; if (s && s.k === k) { const t = Math.min(n, s.n); s.n -= t; n -= t; if (!s.n) slots[i] = null; } } drawHotbar(); }

export { slots, give, take, cur, eqItems, ARMOR, CARRY_EQ, lookOf, equip, unequip, countOf, removeItem };
