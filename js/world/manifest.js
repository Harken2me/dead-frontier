// Phase A5: the world manifest. Written once when a world is created and kept in its save.
// It says which generator made the world, which version of it, the seed, the size and the content toggles,
// so a world is always rebuilt the same way and a generator change can never silently reshape an old world.
// Engine-neutral on purpose: plain JSON, no positions of story places (those come from the world plan, Phase C).
import * as Wd from '../world.js';

export const MANIFEST_V = 1;

// Versioned generators. Bump v whenever a generator's output changes for the same seed.
// Classic Riverside keeps the version number the save format already used (GEN_V 11).
export const GENERATORS = {
  classic_riverside: { v: 11, label: 'Classic Riverside', run: () => Wd.generate() },
  flat: { v: 1, label: 'Flat plot', run: m => Wd.generateFlat(m.ground || 'grass') },
  // Phase A7: Riverside built from its template (js/data/riverside_dev.js) instead of code. Same town as Classic Riverside v11.
  riverside_dev: { v: 1, label: 'Riverside (dev template)', run: async () => { const [{ default: t }, TW] = await Promise.all([import('../data/riverside_dev.js'), import('./tplworld.js')]);
    Wd.generateFlat('grass'); const r = TW.stamp(t, 0, 0, 0, { visuals: false }); Wd.witems.push(...r.added.items); placeFromMarkers(); } },
  // Phase B2: 512 x 512 m Appalachian foothills test region (hills, river, all biomes, one road, one farm). No town life yet. v2 (B4): water.
  // Phase B5: the large foothills world, 2 x 2 km (small) or 4 x 4 km (medium, default). Built column by column as you move (foothills.js).
  foothills: { v: 1, label: 'Foothills', life: false, lazy: true, sizes: ['medium', 'small'], run: async m => { const F = await import('./foothills.js'); F.initFoothills(m); } },
  foothills_test: { v: 3, label: 'Foothills test region (512 m)', life: false, run: async m => { const T = await import('./terrain.js'); T.generateFoothills(m); } },
};
export const genVersion = gen => GENERATORS[gen]?.v ?? 0;

// World sizes from the approved plan (metres per side). Only the classic map exists so far; sizes are stored for Phase B+.
export const SIZES = { classic: 128, small: 2048, medium: 4096, large: 8192 };
export const DEFAULT_TOGGLES = { story: true, side: true, factions: true, events: true, scenario: 'default' };

export const newSeed = () => (Math.random() * 4294967296) >>> 0;

export function newManifest({ gen = 'classic_riverside', seed = newSeed(), size = gen === 'classic_riverside' ? 'classic' : 'medium', toggles = {}, ground } = {}) {
  const m = { mv: MANIFEST_V, gen, gv: genVersion(gen), seed: seed >>> 0, size, toggles: { ...DEFAULT_TOGGLES, ...toggles }, created: Date.now(), regs: regSummary() };
  if (ground) m.ground = ground; return m; }

// Saves from before A5 have no manifest: they are Classic Riverside at whatever version the save recorded.
export const classicManifest = s => ({ mv: MANIFEST_V, gen: 'classic_riverside', gv: s?.gv ?? genVersion('classic_riverside'), seed: 0, size: 'classic', toggles: { ...DEFAULT_TOGGLES }, created: s?.t || 0, regs: null, legacy: true });

// What the save's block/item numbering depends on. Block numbers are already mapped by name on load (save field bp);
// this is a quick fingerprint so tools can tell when a registry changed under a world.
export function regSummary() { const names = Wd.DEF.map(d => d.name); return { blocks: names.length, bh: fnv(names.join('|')) }; }

// ok: the save's world can be rebuilt as it was. outdated: the generator changed since (the town starts fresh, gear kept).
export function checkManifest(m) {
  if (!m || typeof m !== 'object') return { ok: false, why: 'missing' };
  if (!GENERATORS[m.gen]) return { ok: false, why: 'unknown generator ' + m.gen };
  if ((m.mv || 0) > MANIFEST_V) return { ok: false, why: 'made by a newer version of the game' };
  if (m.gv !== genVersion(m.gen)) return { ok: false, outdated: true, why: `generator ${m.gen} v${m.gv} -> v${genVersion(m.gen)}` };
  return { ok: true }; }

export async function runGenerator(m) { const g = GENERATORS[m.gen] || GENERATORS.classic_riverside; Wd.setSeed(m.seed >>> 0); await g.run(m); }
// markers that stand for world things: the start spot, the note, telephone pole tops (they stay out of the marker list)
function placeFromMarkers() { const keep = [];
  for (const q of Wd.markers) { if (q.kind === 'player_spawn') Wd.spawns.player = [q.x, q.y, q.z, q.ry || 0]; else if (q.id === 'start_note') Wd.spawns.note = [q.x, q.y, q.z]; else if (q.kind === 'pole') Wd.poles.push([q.x, q.y, q.z]); else keep.push(q); }
  Wd.markers.length = 0; Wd.markers.push(...keep); }

// Seeded random numbers for generators: the same seed and keys always give the same sequence, on every device.
export function rng(seed, ...keys) { let h = seed >>> 0; for (const k of keys) h = Math.imul(h ^ (k | 0), 2654435761) + 0x9e3779b9 >>> 0;
  return () => { h = h + 0x6D2B79F5 >>> 0; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function fnv(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }

// Fingerprint of the generated world (blocks + doors + furniture), for "same seed gives the same world" checks.
export function worldHash() { for (const n of [...Wd.unloaded.keys()]) Wd.loadColumn(...Wd.colXZ(n)); let h = 2166136261; const mix = v => { h = Math.imul(h ^ (v & 0xffff), 16777619); h = Math.imul(h ^ (v >>> 16), 16777619); };
  for (const k of [...Wd.sections.keys()].sort((a, b) => a - b)) { const arr = Wd.sections.get(k); for (let i = 0; i < arr.length; i++) if (arr[i]) { mix(k % 4294967296); mix(Math.floor(k / 4294967296)); mix(i); mix(arr[i]); } }
  return [(h >>> 0).toString(36), fnv(JSON.stringify(Wd.doors.map(d => [d.id, d.state]))), fnv(JSON.stringify(Wd.furniture.map(f => [f.id, f.type, f.ry, f.cond])))].join('.'); }
