// Name registry: every block, furniture piece, decor prop and item has a stable text name.
// Saves and templates store names (or a name palette), never raw block numbers, so adding or reordering
// content can't corrupt old worlds or exported templates. Renamed content gets an ALIAS entry, never a reuse.
import * as Wd from '../world.js';
import { ITEMS } from './items.js';
import { SMALL } from '../world/furniture.js';
const { B, DEF } = Wd;

// old name -> current name. Add a line here whenever something is renamed.
export const ALIAS = {};

export const blockNames = () => DEF.map(d => d.name);
export function blockId(name) { const n = ALIAS[name] || name; return n in B ? B[n] : -1; }
export const blockName = id => DEF[id]?.name;
export const furnitureTypes = () => Object.keys(Wd.FNAME);
// decor props that can be placed on their own (special builders + the small prop set)
const DECOR_SPECIAL = ['tag', 'post', 'rug', 'clutter', 'frame', 'decal', 'veh', 'sign', 'candle', 'bed', 'awning', 'ac', 'roof', 'pipe', 'bag', 'tyre', 'pallet', 'barrel'];
export const decorTypes = () => [...new Set([...DECOR_SPECIAL, ...SMALL])];
export const itemKeys = () => Object.keys(ITEMS);
// inventory and world items use block ids for blocks; templates and saves write them as "block:<name>"
export const itemToName = k => typeof k === 'number' ? 'block:' + blockName(k) : k;
export function itemFromName(s) { if (typeof s === 'string' && s.startsWith('block:')) { const id = blockId(s.slice(6)); return id < 0 ? null : id; } const k = ALIAS[s] || s; return ITEMS[k] ? k : null; }
export function known() { return { blocks: new Set([...blockNames(), 'void']), furniture: new Set(furnitureTypes()) }; }
// map a saved palette (list of block names in the saved order) to today's ids; unknown names become air
export function paletteMap(names) { return names.map(n => { const id = blockId(n); return id < 0 ? 0 : id; }); }
