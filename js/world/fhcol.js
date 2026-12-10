// Phase B5: one 16 x 16 m column of the large foothills world, from its tile of the plan (fhplan.js). Pure code (runs in the terrain
// worker and, as a fallback, on the main thread). Everything is decided per cell from the plan and seeded hashes, never from
// "what was placed before" elsewhere, so a column comes out the same whichever order columns are made in.
// Same steps as the 512 m test region (terrain.js): ground, bridge, water, fields, plants and trees, water plants, natural objects,
// flood debris, water features, half-height ground. Returns block sections, block states and the column's objects (decor).
import { WL, HMAX, BIOME, hash, fbm, smooth, rng } from './fhplan.js';
import { roadSurface, roadBridges, roadCulverts, roadDitches, roadThings } from './fhroadcol.js';
import { inYard, steadsIn } from './fhfarm.js';

const SEC3 = 4096, SY0 = -8;
export const STATE_OFS = 1 << 22; // state entries in a column diff sit above every block cell number

const STAND = { young: { d: 1.25, room: .75 }, mature: { d: 1, room: 1 }, old: { d: .8, room: 1.25 }, thicket: { d: 1.4, room: .7 }, open: { d: .45, room: 1.7 }, storm: { d: .9, room: 1 }, river: { d: 1, room: 1 } };
const ROOM = { oak: 5, maple: 4, hickory: 4, birch: 2, willow: 5, pine: 3, dead: 3 };

// K: { B: name -> id, plant, solid, liquid, terr (Uint8Arrays by id) } from world.js
export function genColumn(M, T, K, cx, cz) {
  const { B } = K, S = M.S, seed = M.seed, X0 = cx * 16, Z0 = cz * 16, H = HMAX, secs = new Map(), st = [], decor = [];
  const nz = (x, z, s) => hash(x, z, S + s), inC = (x, z) => x >= X0 && x < X0 + 16 && z >= Z0 && z < Z0 + 16;
  const put = (x, y, z, v) => { if (!inC(x, z) || y < 0 || y >= H) return; const sy = y >> 4; let a = secs.get(sy); if (!a) { if (!v) return; secs.set(sy, a = new Uint8Array(SEC3)); } a[((y & 15) * 16 + (z - Z0)) * 16 + (x - X0)] = v; };
  const get = (x, y, z) => { if (!inC(x, z) || y < 0 || y >= H) return 0; const a = secs.get(y >> 4); return a ? a[((y & 15) * 16 + (z - Z0)) * 16 + (x - X0)] : 0; };
  const stOf = new Map(), setSt = (x, y, z, v) => { if (inC(x, z)) stOf.set((y >> 4) * SEC3 + ((y & 15) * 16 + (z - Z0)) * 16 + (x - X0), v); };
  const ix = (x, z) => T.idx(x, z), hgt = T.hgt, surf = (x, z) => { const k = ix(x, z); return Math.round(k >= 0 ? hgt[k] : M.cellH(x, z)); }, /* farm rows can reach past the tile's margin */ bio = (x, z) => T.biome[ix(x, z)];
  const isPlant = id => id > 0 && K.plant[id] === 1;
  // ---- rows of the farm ditches and fences: worked out whole (they depend on their neighbours along the row) ----
  const rowCells = new Map(); // "x,z" -> [[y, id, state], ...] writes; ditch/fence rows get no other plants
  const rowAdd = (x, z, y, id, s = 0) => { const k = x + ',' + z; let a = rowCells.get(k); if (!a) rowCells.set(k, a = []); a.push([y, id, s]); };
  for (const F of M.farms) { if (F.x1 + 3 < X0 || F.x0 - 3 > X0 + 15) continue;
    { const z = F.z1 + 4; if (z >= Z0 && z < Z0 + 16 && z < M.D - 1) { // drainage ditch along the low side; rain held in the dug-out holes
        const cell = x => { const h = surf(x, z), hole = nz(x, z, 10) < .35, reed = nz(x, z, 11) < .3; return { h, hole, reed, top: nz(x, z, 9) < .5 ? B.mud : B.riverMud }; };
        const xs = F.x0 - 2, xe = F.x1 + 2, row = []; for (let x = xs - 1; x <= xe + 1; x++) row.push(x < xs || x > xe ? null : cell(x));
        const at = (x, y, wet) => { const r = row[x - xs + 1]; if (r === undefined) return 1; if (!r) return y <= surf(x, z) ? 1 : 0; if (y < r.h - 1) return 1; if (y === r.h - 1) return 1; if (y === r.h) return r.hole ? (r.reed ? 2 : wet[x] ? 3 : 0) : 1; if (y === r.h + 1) return !r.hole && r.reed ? 2 : 0; return 0; }; // 1 solid, 2 reeds, 3 water, 0 air
        const wet = {}; for (let x = xs; x <= xe; x++) { const r = row[x - xs + 1], h = r.h; if (!r.hole || r.reed) continue;
          if ([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, c]) => { if (c) return surf(x, z + c) >= h; const v = at(x + a, h, wet); return v === 1 || v === 3 || (v === 0 && at(x + a, h - 1, wet) === 1); })) wet[x] = 1; }
        for (let x = Math.max(xs, X0); x <= Math.min(xe, X0 + 15); x++) { const r = row[x - xs + 1]; rowAdd(x, z, r.h - 1, B.mud); rowAdd(x, z, r.h, r.hole ? (r.reed ? B.reeds : wet[x] ? B.waterStill : 0) : r.top); if (!r.hole && r.reed) rowAdd(x, z, r.h + 1, B.reeds); } } }
    { const z = F.z0 - 4; if (z >= Z0 && z < Z0 + 16 && z >= 1) { // old post-and-rail fence, half of it down; rails left without a post lie in the grass
        const xs = F.x0 - 2, xe = F.x1 + 2, cells = new Map(), g = (x, y) => cells.get(x * 1024 + y) || 0, s = (x, y, v, t = 0) => cells.set(x * 1024 + y, v ? [v, t] : 0);
        const G = (x, y) => { const c = cells.get(x * 1024 + y); return c ? c[0] : 0; };
        for (let x = xs; x <= xe; x++) { const h = surf(x, z), post = (x - F.x0) % 3 === 0, down = fbm(x / 12, 0, S + 47, 1) > .6;
          if (post && !(down && nz(x, z, 12) < .5)) { s(x, h + 1, B.deadBranch); if (nz(x, z, 13) < .8) s(x, h + 2, B.deadBranch); } else if (!down && nz(x, z, 14) < .85) { s(x, h + 2, B.deadLimb, 1); s(x, h + 1, B.tallGrass); } else if (down && nz(x, z, 15) < .5) s(x, h + 1, B.deadLimb, 1); }
        for (let x = xs; x <= xe; x++) { const y = surf(x, z) + 2; if (G(x, y) !== B.deadLimb) continue; let e = x; while (e < xe && G(e + 1, y) === B.deadLimb) e++;
          if (G(x - 1, y) !== B.deadBranch && G(e + 1, y) !== B.deadBranch) for (let k = x; k <= e; k++) { s(k, y, 0); s(k, surf(k, z) + 1, B.deadLimb, 1); } x = e; }
        for (const [key, c] of cells) { const x = Math.floor(key / 1024), y = key - x * 1024; if (x < X0 || x > X0 + 15) continue; rowAdd(x, z, y, c ? c[0] : 0, c ? c[1] : 0); } } } }
  // ---- 1 ground: bedrock, stone, soil, a top that fits the biome; limestone on steep ground and in the hills ----
  for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) { const k = ix(x, z), h = Math.max(2, Math.min(H - 10, Math.round(hgt[k]))), b = T.biome[k], sl = T.slope(k), lime = b === BIOME.hills || sl > 1.6;
    put(x, 0, z, B.bedrock); for (let y = 1; y < h - 3; y++) put(x, y, z, lime && y > h - 9 ? B.limestone : B.stone);
    const soil = b === BIOME.river || b === BIOME.bank || b === BIOME.water ? B.riverMud : b === BIOME.wetland ? B.mud : lime ? B.limestone : T.rivD[k] < 30 && nz(x, z, 1) < .3 ? B.clay : B.dirt; for (let y = Math.max(1, h - 3); y < h; y++) put(x, y, z, soil);
    let top; const v = nz(x, z, 2);
    switch (b) {
      case BIOME.road: top = T.roadD[k] < 3.3 ? B.asphalt : B.gravel; break;
      case BIOME.river: top = h >= WL ? (v < .5 ? B.pebbles : v < .8 ? B.gravel : B.wetSand) : T.rfl[k] > .5 ? (v < .6 ? B.pebbles : B.gravel) : v < .7 ? B.riverMud : B.pebbles; break;
      case BIOME.water: top = T.wkind[k] === 1 ? (v < .55 ? B.pebbles : v < .85 ? B.riverMud : B.sand) : T.wkind[k] === 3 ? B.mud : v < .7 ? B.mud : B.riverMud; break;
      case BIOME.bank: top = T.rivD[k] < 11.5 ? (v < .5 ? B.wetSand : B.pebbles) : v < .4 ? B.sand : v < .7 ? B.mud : B.patchy; break;
      case BIOME.wetland: top = v < .55 ? B.mud : v < .8 ? B.moss : B.patchy; break;
      case BIOME.hills: top = sl > 1.6 ? (v < .7 ? B.limestone : B.mossRock) : v < .55 ? B.patchy : v < .8 ? B.dryDirt : B.rock; break;
      case BIOME.pine: top = v < .8 ? B.needles : B.soilDark; break;
      case BIOME.meadow: top = v < .85 ? B.meadow : B.patchy; break;
      case BIOME.scrub: top = v < .5 ? B.patchy : v < .8 ? B.dryDirt : B.dead; break;
      case BIOME.farm: top = B.tilled; break;
      default: top = fbm(x / 9, z / 9, S + 31, 2) > .62 ? B.moss : v < .8 ? B.litter : B.soilDark; }
    put(x, h, z, top); }
  // ---- 2 roads (fhroadcol.js): surfaces, overgrowth and paint, then the bridges ----
  const RC = { M, T, K, X0, Z0, put, get, setSt, surf, ix, nz, decor, isPlant, inC, half: new Set() }; roadSurface(RC); roadBridges(RC);
  // ---- 2b water: every planned water column filled from its bed up to its level (bridge piers stay dry inside) ----
  const WB = [0, B.water, B.waterStill, B.waterSwamp];
  let flow = null; for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) { const k = ix(x, z), L = T.wlev[k]; if (L < 0) continue; const id = WB[T.wkind[k]];
    for (let y = Math.max(1, Math.min(H - 10, Math.round(hgt[k]))) + 1; y <= L; y++) { const e = get(x, y, z); if (!e || isPlant(e)) put(x, y, z, id); }
    const sp = T.flow[k * 3 + 2]; if (sp > 0) { if (!flow) flow = new Float32Array(768); const q = ((z - Z0) * 16 + x - X0) * 3; flow[q] = T.flow[k * 3]; flow[q + 1] = T.flow[k * 3 + 1]; flow[q + 2] = sp; } }
  roadCulverts(RC, (x, z, fx, fz, sp) => { if (!flow) flow = new Float32Array(768); const q = ((z - Z0) * 16 + x - X0) * 3; flow[q] = fx; flow[q + 1] = fz; flow[q + 2] = sp; }); /* creeks under the roads */
  // ---- 3 fields: corn, wheat and a fallow strip going back to grass, weeds reclaiming the gaps; stubble where the harvest stopped ----
  for (const F of M.farms) { if (F.x1 < X0 || F.x0 > X0 + 15 || F.z1 < Z0 || F.z0 > Z0 + 15) continue; const w3 = (F.x1 - F.x0) / 3;
    for (let z = Math.max(F.z0, Z0); z <= Math.min(F.z1, Z0 + 15); z++) for (let x = Math.max(F.x0, X0); x <= Math.min(F.x1, X0 + 15); x++) { if (F.stead && inYard(F.stead, x, z)) continue; const h = surf(x, z), edge = Math.min(x - F.x0, F.x1 - x, z - F.z0, F.z1 - z), v = nz(x, z, 3);
      const part = F.big ? (x < F.x0 + w3 ? 0 : x < F.x0 + 2 * w3 ? 1 : 2) : 0;
      if (edge < 3) { put(x, h, z, edge < 1 ? B.meadow : B.patchy); if (v < .75) put(x, h + 1, z, v < .25 ? B.weeds : v < .3 ? B.wildflowers : B.tallGrass); continue; }
      const tc = F.x0 + Math.round(w3 * 1.5), track = F.big && Math.abs(x - tc) <= 2 && x !== tc;
      if (track) { put(x, h, z, nz(x, z, 7) < .5 ? B.mud : B.dryDirt); if (nz(x, z, 8) < .12) put(x, h + 1, z, B.dryGrass); continue; }
      if (part === 2) { put(x, h, z, v < .7 ? B.meadow : B.patchy); const u = nz(x, z, 6); if (u < .45) put(x, h + 1, z, B.tallGrass); else if (u < .6) put(x, h + 1, z, B.cropWeeds); else if (u < .68) put(x, h + 1, z, B.weeds); else if (u < .7) put(x, h + 1, z, B.thorns); else if (u < .705) put(x, h + 1, z, B.sapling); continue; }
      const harvested = part === 0 && z > F.z1 - (F.z1 - F.z0) * .22; if (harvested) { if (v < .18) put(x, h + 1, z, v < .08 ? B.dryGrass : B.cropWeeds); continue; }
      if (z % 2 && part === 0) { if (v < .25) put(x, h + 1, z, B.cropWeeds); continue; }
      if (fbm(x / 9, z / 9, S + 43, 2) > .63) { if (v < .85) put(x, h + 1, z, v < .3 ? B.weeds : v < .5 ? B.tallGrass : v < .58 ? B.thorns : B.cropWeeds); continue; }
      if (fbm(x / 7, z / 7, S + 41, 2) > .64) { if (v < .5) put(x, h + 1, z, v < .25 ? B.weeds : B.cropWeeds); continue; }
      put(x, h + 1, z, part === 1 ? (v < .78 ? B.deadWheat : v < .86 ? B.dryGrass : B.cropWeeds) : v < .66 ? B.deadCorn : v < .74 ? B.dryGrass : v < .9 ? B.cropWeeds : B.weeds); } }
  for (const [key, list] of rowCells) { const [x, z] = key.split(',').map(Number); for (const [y, id, s] of list) { put(x, y, z, id); if (s) setSt(x, y, z, s); } }
  // ---- 4 plants and trees per biome ----
  const standAt = (x, z) => { if (T.rivD[ix(x, z)] < 45) return 'river'; if (fbm(x / 60, z / 60, S + 111, 2) > .74) return 'storm'; if (fbm(x / 50, z / 50, S + 113, 2) > .7) return 'thicket';
    if (fbm(x / 55, z / 55, S + 117, 2) > .72) return 'open'; const a = fbm(x / 90, z / 90, S + 101, 2); return a < .4 ? 'young' : a < .58 ? 'mature' : 'old'; };
  const rowCell = (x, z) => M.farms.some(F => (z === F.z1 + 4 || z === F.z0 - 4) && x >= F.x0 - 2 && x <= F.x1 + 2);
  // a tree may stand here (species), from the plan alone; null if not
  const treeCand = (x, z) => { const k = ix(x, z); if (k < 0) return null; const b = T.biome[k], v = nz(x, z, 4), w = nz(x, z, 5);
    if (b === BIOME.water) { const L = T.wlev[k]; return T.wkind[k] === 3 && v > .985 && L - surf(x, z) <= 1 ? 'dead' : null; }
    if (b === BIOME.road || b === BIOME.farm || b === BIOME.river || rowCell(x, z)) return null;
    if (T.rk[k] >= 0 && T.roadD[k] < (T.rbr[k] ? 9 : [7.5, 5, 2.5][T.rk[k]])) return null; /* a cleared verge along the roads, nothing growing up through a bridge */
    if (b === BIOME.forest) { const s = standAt(x, z), clus = .4 + fbm(x / 14, z / 14, S + 97, 2) * 1.3; return v < .038 * STAND[s].d * clus * smooth(.3, .48, fbm(x / 40, z / 40, S + 95, 2)) ? (s === 'river' ? (w < .3 ? 'willow' : w < .55 ? 'birch' : w < .8 ? 'maple' : 'oak') : w < .35 ? 'oak' : w < .6 ? 'maple' : w < .82 ? 'hickory' : w < .94 ? 'birch' : 'dead') : null; }
    if (b === BIOME.pine) return v < .03 ? (w < .9 ? 'pine' : 'dead') : null;
    if (b === BIOME.meadow) return v >= .76 && v < .762 ? (w < .5 ? 'oak' : 'hickory') : null;
    if (b === BIOME.scrub) return v >= .45 && v < .46 ? (w < .5 ? 'birch' : 'dead') : null;
    if (b === BIOME.wetland) return v >= .535 && v < .55 ? (w < .5 ? 'willow' : 'dead') : null;
    if (b === BIOME.bank) { const d = T.rivD[k]; return !(d > 11 && v < .35) && !(d > 13 && v < .5) && d > 12 && v < .42 && w < .1 ? 'willow' : null; }
    if (b === BIOME.hills) return v >= .14 && v < .16 ? 'pine' : null; return null; };
  const gapOf = (x, z, sp) => { const inF = T.biome[ix(x, z)] === BIOME.forest, s = inF ? standAt(x, z) : 'edge'; return [Math.round((ROOM[sp] || 3) * (STAND[s] ? STAND[s].room : .9)), s]; };
  // crowns kept apart: a tree stands only if no other possible tree that outranks it is within its room
  const trees = []; for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) { const sp = treeCand(x, z); if (!sp) continue; const [gap, s] = gapOf(x, z, sp), pr = hash(x, z, S + 71); let clash = false;
    for (let dz = -gap; dz <= gap && !clash; dz++) for (let dx = -gap; dx <= gap; dx++) { if (!dx && !dz || dx * dx + dz * dz > gap * gap) continue; const a = x + dx, c = z + dz; if (ix(a, c) < 0) continue; if (hash(a, c, S + 71) > pr && treeCand(a, c)) { clash = true; break; } }
    if (!clash) trees.push([x, z, sp, s]); }
  const treeAt = new Set(trees.map(([x, z]) => x + ',' + z));
  const fire = (x, z) => fbm(x / 70, z / 70, S + 91, 2) > .7 && bio(x, z) !== BIOME.wetland;
  for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) { const k = ix(x, z), b = T.biome[k], h = surf(x, z), v = nz(x, z, 4), w = nz(x, z, 5);
    if (b === BIOME.road || b === BIOME.farm || b === BIOME.river || b === BIOME.water || rowCell(x, z) || treeAt.has(x + ',' + z) || get(x, h + 1, z)) continue; const pl = id => put(x, h + 1, z, id);
    if (b === BIOME.forest) { const s = standAt(x, z); if (s === 'thicket' && v < .3) pl(w < .4 ? B.undergrowth : w < .6 ? B.sapling : w < .8 ? B.thorns : B.shrub); else if (s === 'open' && v < .4) pl(w < .7 ? B.tallGrass : w < .85 ? B.wildflowers : B.fern); else if (v < .12) pl(w < .35 ? B.fern : w < .55 ? B.undergrowth : w < .7 ? B.shrub : w < .8 ? B.sapling : w < .88 ? B.berryBush : B.mushrooms); else if (v < .16) pl(B.tallGrass); }
    else if (b === BIOME.pine) { if (v >= .03 && v < .07) pl(w < .4 ? B.fern : w < .7 ? B.dryGrass : B.deadBush); }
    else if (b === BIOME.meadow) { if (v < .5) pl(B.tallGrass); else if (v < .66) pl(B.tallGrass2); else if (v < .71) pl(B.wildflowers); else if (v < .75) pl(B.weeds); else if (v < .76) pl(B.dryShrub); }
    else if (b === BIOME.scrub) { if (v < .1) pl(B.dryShrub); else if (v < .18) pl(B.thorns); else if (v < .26) pl(B.sapling); else if (v < .4) pl(B.dryGrass); else if (v < .45) pl(B.deadBush); }
    else if (b === BIOME.wetland) { if (v < .16) pl(B.sedge); else if (v < .27) pl(B.reeds); else if (v < .35) pl(B.rushes); else if (v < .41) pl(w < .6 ? B.cattailsDead : B.cattails); else if (v < .49) pl(B.tallGrass); else if (v < .52) pl(B.buttonbush); else if (v < .535) pl(B.fern); }
    else if (b === BIOME.bank) { const d = T.rivD[k]; if (d > 11 && v < .35) pl(B.reeds); else if (d > 13 && v < .5) pl(w < .5 ? B.shrub : w < .8 ? B.undergrowth : B.berryBush); }
    else if (b === BIOME.hills) { if (v < .14) pl(w < .5 ? B.dryGrass : B.weeds); else if (v >= .16 && v < .17) pl(B.thorns); } }
  // ---- 4b water plants and the marsh ring round still water ----
  { const WK = T.wkind, wl = T.wlev, dry = (x, z, r) => { for (let d = 1; d <= r; d++) for (const [a, c] of [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, -d], [d, -d], [-d, d]]) { const q = ix(x + a, z + c); if (q < 0 || wl[q] < 0) return d; } return r + 1; };
    const nearStill = (x, z) => { let r = 0; for (let c = -2; c <= 2; c++) for (let a = -2; a <= 2; a++) { const q = ix(x + a, z + c); if (q >= 0 && (WK[q] === 2 || WK[q] === 3)) r = WK[q]; } return r; };
    for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) { const k = ix(x, z), L = wl[k], v = nz(x, z, 31), w = nz(x, z, 32);
      if (L >= 0) { if (get(x, L + 1, z) || treeAt.has(x + ',' + z)) continue; const dep = L - surf(x, z), kd = WK[k], sh = dry(x, z, 3), sp = T.flow[k * 3 + 2], p = id => put(x, L + 1, z, id);
        if (kd === 2) { if (dep <= 1 && sh <= 1 && v < .6) p(w < .55 ? B.cattails : w < .8 ? B.rushes : B.cattailsDead); else if (sh >= 2 && fbm(x / 7, z / 7, S + 131, 2) > .5 && v < .75) p(B.lilyPads); else if (sh <= 2 && fbm(x / 5, z / 5, S + 133, 2) > .55 && v < .7) p(B.pondScum); }
        else if (kd === 3) { if (fbm(x / 6, z / 6, S + 135, 2) > .4 && v < .85) p(B.duckweed); else if (sh <= 1 && v < .4) p(w < .5 ? B.cattailsDead : w < .8 ? B.cattails : B.rushes); }
        else if (T.rivD[k] >= 10) { if (dep <= 1 && sh <= 1 && v < .14) p(w < .7 ? B.rushes : B.sedge); }
        else { if (dep <= 1 && sp < .5 && sh <= 2 && v < .32) p(w < .45 ? B.rushes : w < .8 ? B.cattails : B.cattailsDead); else if (sp < .36 && dep <= 2 && fbm(x / 6, z / 6, S + 137, 2) > .6 && v < .55) p(B.lilyPads); } }
      else { const ns = nearStill(x, z), b = T.biome[k]; if (!ns || b === BIOME.road || b === BIOME.farm || rowCell(x, z) || treeAt.has(x + ',' + z)) continue; const h = surf(x, z), e = get(x, h + 1, z); if (e && !isPlant(e)) continue;
        if (v < .3) put(x, h + 1, z, ns === 3 ? (w < .4 ? B.cattailsDead : w < .7 ? B.sedge : B.rushes) : (w < .5 ? B.cattails : w < .75 ? B.rushes : B.sedge)); else if (v < .36) put(x, h + 1, z, B.buttonbush); else if (v < .5 && !e) put(x, h + 1, z, B.tallGrass); } } }
  roadDitches(RC, (x, z) => treeAt.has(x + ',' + z) || rowCell(x, z));
  // ---- trees: an age, and a share of damage from the collapse years (dead, snapped, leaning, fallen, one burned stand) ----
  for (const [x, z, sp, s] of trees) { const rr = rng(seed, x, z), h = surf(x, z), k = ix(x, z), b = T.biome[k], inWater = b === BIOME.water, gy = inWater ? h : h;
    const u = rr(), q = rr(), edge = s === 'edge' && b !== BIOME.pine, [pOld, pYoung] = { young: [.03, .7], old: [.45, .1], open: [.3, .2], thicket: [.05, .6] }[s] || (edge ? [.06, .55] : [.16, .3]);
    const size = u < pOld ? 'old' : u < pOld + pYoung ? 'young' : 'mature';
    const dmg = fire(x, z) ? (q < .75 ? 'burned' : q < .9 ? 'fallen' : null) : s === 'storm' ? (q < .14 ? 'fallen' : q < .25 ? 'snapped' : q < .36 ? 'leaning' : q < .4 ? 'rotten' : null)
      : s === 'old' ? (q < .04 ? 'snapped' : q < .07 ? 'fallen' : q < .13 ? 'rotten' : q < .15 ? 'broken' : null) : q < .03 ? 'snapped' : q < .07 ? 'leaning' : q < .09 ? 'fallen' : q < .11 ? 'rotten' : q < .12 ? 'stump' : null;
    if (isPlant(get(x, gy + 1, z))) put(x, gy + 1, z, 0);
    if (dmg === 'stump') { decor.push({ type: 'treestump', v: Math.floor(rr() * 3), x: x + .5, y: gy + 1, z: z + .5, ry: rr() * 6.28, sd: (x * 13 + z * 7) | 0, cond: 2 }); continue; }
    const dead = sp === 'dead' || dmg === 'rotten', msp = sp !== 'dead' ? sp : b === BIOME.pine || b === BIOME.hills ? 'pine' : ['oak', 'hickory', 'maple'][Math.floor(rr() * 3)];
    const look = dmg === 'burned' ? 7 : dmg === 'fallen' ? 6 : dmg === 'snapped' || dmg === 'broken' ? 5 : dead ? { young: 9, mature: 4, old: 8 }[size] : { young: 1, mature: 0, old: 2 }[size];
    const foot = look === 6 ? gy : Math.max(gy - 1, Math.min(gy, ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, c]) => surf(x + a, z + c)))); /* on a slope the trunk meets the ground on its low side: no flare or roots over the drop */
    decor.push({ type: 'mt_' + msp, v: look, x: x + .5, y: foot + 1, z: z + .5, ry: rr() * 6.28, sd: rr() < .5 ? 0 : 1, cond: 2, forest: 1 });
    if (look !== 6) for (let j = 1; j <= (look === 5 || size === 'young' ? 2 : 3); j++) { const id = get(x, gy + j, z); if (!id || isPlant(id) || K.liquid[id]) { if (!K.liquid[id]) put(x, gy + j, z, B.collide); } }
    if (!dmg && sp !== 'pine') for (let j = 0; j < 4; j++) { const a = x + Math.round((rr() - .5) * 6), c = z + Math.round((rr() - .5) * 6); if (!inC(a, c)) continue; const ab = bio(a, c); if (ab === BIOME.road || ab === BIOME.farm || ab === BIOME.river || ab === BIOME.water || rowCell(a, c)) continue;
      const g = surf(a, c); if (get(a, g + 1, c)) continue; const t = rr(); put(a, g + 1, c, t < .4 ? B.fern : t < .75 ? B.undergrowth : t < .9 ? B.shrub : B.sapling); } }
  for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) if (bio(x, z) === BIOME.forest && fire(x, z) && nz(x, z, 21) < .5) { const h = surf(x, z), t = get(x, h, z); if (t === B.litter || t === B.soilDark || t === B.moss) { put(x, h, z, nz(x, z, 22) < .5 ? B.ash : B.scorched); const p = get(x, h + 1, z); if (isPlant(p)) put(x, h + 1, z, nz(x, z, 23) < .3 ? B.deadBush : 0); } }
  // ---- 5 natural objects (each one a placed prop, removable on its own) ----
  const deco = (type, x, z, v, ry, y) => decor.push({ type, v, x: x + .5, y: y ?? surf(x, z) + 1, z: z + .5, ry, sd: (x * 13 + z * 7) | 0, cond: 2 });
  const free = (x, z) => !get(x, surf(x, z) + 1, z);
  for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) { if (hash(x, z, S + 501) >= .0036 || !free(x, z)) continue; const b = bio(x, z), r = rng(seed, 'obj', x, z), v = r();
    if (b === BIOME.forest) { if (v < .25) deco('fallenlog', x, z, Math.floor(r() * 5), r() * 6.28); else if (v < .45) deco('branch', x, z, Math.floor(r() * 3), r() * 6.28); else if (v < .55) deco('treestump', x, z, Math.floor(r() * 3), 0); else if (v < .62) deco('deadfall', x, z, 0, r() * 6.28); else if (v < .7) deco('mosspatch', x, z, 0, r() * 6.28); }
    else if (b === BIOME.pine) { if (v < .4) deco('pinecones', x, z, 0, r() * 6.28); else if (v < .55) deco('fallenlog', x, z, 1, r() * 6.28); }
    else if (b === BIOME.hills) { if (v < .5) deco('boulder', x, z, Math.floor(r() * 5), r() * 6.28); else if (v < .7) deco('stones', x, z, 1, r() * 6.28); }
    else if (b === BIOME.bank) { if (v < .4) deco('driftwood', x, z, Math.floor(r() * 2), r() * 6.28); else if (v < .6) deco('stones', x, z, 1, 0); }
    else if (b === BIOME.meadow && v < .05) deco('boulder', x, z, 0, r() * 6.28); }
  // ---- 5a flood debris: a drift line along the river banks, junk stranded in the shallows, log jams against the bridge piers ----
  const pick = (r, a) => a[Math.floor(r() * a.length)], fl = (type, x, y, z, v, ry) => decor.push({ type, v, x, y, z, ry, sd: (Math.floor(x) * 13 + Math.floor(z) * 7) | 0, cond: 3 });
  for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) { const k = ix(x, z), d = T.rivD[k]; if (d > 15) continue;
    if (d >= 10.5 && d <= 14 && T.biome[k] !== BIOME.road && hash(x, z, S + 511) < .016 && free(x, z)) { const r = rng(seed, 'drift', x, z), t = pick(r, ['driftwood', 'driftwood', 'driftwood', 'branch', 'branch', 'tyre', 'bag', 'bag', 'jugs', 'litter', 'barrel']); fl(t, x + .5, surf(x, z) + 1, z + .5, t === 'driftwood' ? Math.floor(r() * 2) : t === 'branch' ? Math.floor(r() * 3) : 0, r() * 6.28); }
    else if (T.wlev[k] === WL && T.wkind[k] === 1 && WL - surf(x, z) <= 1 && T.roadD[k] >= 6 && hash(x, z, S + 513) < .015 && !get(x, surf(x, z) + 1, z)) { const r = rng(seed, 'shallow', x, z), t = pick(r, ['tyre', 'barrel', 'branch', 'driftwood', 'fallenlog', 'bag']); fl(t, x + .5, surf(x, z) + 1, z + .5, t === 'fallenlog' ? Math.floor(r() * 5) : t === 'branch' ? Math.floor(r() * 3) : t === 'driftwood' ? Math.floor(r() * 2) : 0, r() * 6.28); } }
  /* log jams against the bridge piers: fhroadcol.js roadThings */
  // ---- 5c water features: creek boulders, stepping stones and a fallen log per creek, riffle stones, cut banks, swamp logs, pond docks ----
  const dk = (type, x, y, z, v, ry) => decor.push({ type, v, x, y, z, ry, sd: (Math.floor(x) * 13 + Math.floor(z) * 7) | 0, cond: 2 });
  { const cp = T.creekPts; for (let q = 0; q < cp.length; q += 2) { const ci = cp[q], k = cp[q + 1], C = M.creeks[ci], n = C.pts.length, [x, z, dx, dz] = C.pts[k];
      if (k >= 6 && k < n - 4 && k % 2 === 0) { const r = rng(seed, 'cb', ci, k), cxx = Math.round(x + (r() - .5) * 2), czz = Math.round(z + (r() - .5) * 2); if (inC(cxx, czz) && r() <= .2) { const i = ix(cxx, czz); if (T.wlev[i] >= 0 && T.rivD[i] >= 10 && !get(cxx, T.wlev[i] + 1, czz)) dk('boulder', cxx + .5, surf(cxx, czz) + 1, czz + .5, r() < .5 ? 3 : Math.floor(r() * 3), r() * 6.28); } }
      if (n > 40 && k === Math.floor(n * .35)) { const r = rng(seed, 'stones', ci); for (let t = -4; t <= 4; t += 2) { const a = Math.round(x - dz * t), c = Math.round(z + dx * t), i = ix(a, c), id = r() < .5 ? B.rock : B.mossRock; if (i >= 0 && inC(a, c) && T.wlev[i] >= 0) put(a, T.wlev[i], c, id); } }
      if (n > 40 && k === Math.floor(n * .62) && inC(Math.floor(x), Math.floor(z))) { const r = rng(seed, 'clog', ci); dk('fallenlog', x, C.lev[k] + 1.3, z, r() < .5 ? 0 : 4, Math.atan2(dz, -dx) + Math.PI / 2); } } }
  for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) { const k = ix(x, z), d = T.rivD[k]; const r = () => hash(x, z, S + 521);
    if (d < 9 && T.wlev[k] === WL && WL - surf(x, z) === 1 && T.rfl[k] >= .4 && T.roadD[k] >= 8 && hash(x, z, S + 523) < .02 && !get(x, WL + 1, z)) { const rr = rng(seed, 'rif', x, z); dk('boulder', x + .5, surf(x, z) + 1, z + .5, Math.floor(rr() * 4), rr() * 6.28); }
    else if (d >= 9.5 && d <= 13 && T.roadD[k] >= 10) { const [zc, bd] = M.riverAt(T.rxn[k]); if ((z - zc) * bd <= 0 && Math.abs(bd) >= .003 && hash(x, z, S + 525) < .02) { const h = surf(x, z), e = get(x, h + 1, z); if (!e || isPlant(e)) { put(x, h + 1, z, 0); dk('roots', x + .5, h + 1, z + .5, 1, z < zc ? 0 : Math.PI); } } }
    else if (T.wkind[k] === 3 && !get(x, T.wlev[k] + 1, z) && hash(x, z, S + 527) < .01 && r() >= 0) { const rr = rng(seed, 'slog', x, z); dk('fallenlog', x + .5, T.wlev[k] + .55, z + .5, rr() < .5 ? 4 : 3, rr() * 6.28); } }
  M.ponds.forEach((pd, pi) => { if (pd.sink || pd.x + 20 < X0 || pd.x - 20 > X0 + 15 || pd.z + 20 < Z0 || pd.z - 20 > Z0 + 15) return; const L = pd.L, wat = (x, z) => M.pondE(pd, x, z) < 1, R = rng(seed, 'pond', pi);
    let sx = -1; for (let x = pd.x + pd.rx + 2; x > pd.x; x--) if (wat(x, pd.z)) { sx = x; break; }
    if (sx > 0) { for (let q = 0; q < 6; q++) for (const dz of [0, 1]) { const x = sx - q, z = pd.z + dz; const rot = q >= 4 && R() < .45; if (!wat(x, z)) continue; if (!rot) put(x, L, z, q === 5 && dz ? B.planks : B.boards); if (q % 2 === 0 && !(q === 4 && dz)) put(x, L + 1, z, B.deadBranch); }
      if (!get(sx + 1, L, pd.z)) put(sx + 1, L, pd.z, B.boards); }
    for (let k = 0, c = 0; k < 400 && c < 5; k++) { const x = pd.x + Math.round((R() - .5) * pd.rx * 2), z = pd.z + Math.round((R() - .5) * pd.rz * 2), ry = R(); if (!wat(x, z)) continue; const i = ix(x, z); if (i < 0 || L - surf(x, z) > 1) continue;
      const t = ['tyre', 'barrel', 'tyre', 'bag', 'jugs'][c]; c++; if (inC(x, z) && !get(x, L + 1, z)) dk(t, x + .5, surf(x, z) + 1, z + .5, 0, ry * 6.28); } });
  roadThings(RC); /* guardrails, signs, wrecks, barricades */
  // ---- 5b half-height ground: open ground whose true height sits in the lower half of its block becomes a half block ----
  { const busy = new Set(decor.map(o => Math.floor(o.x) + ',' + Math.floor(o.z)));
    for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) { const k = ix(x, z), b = T.biome[k]; if (b === BIOME.road || b === BIOME.farm || b === BIOME.river || b === BIOME.water || b === BIOME.bank || T.rivD[k] < 13) continue;
      const h = surf(x, z); if (hgt[k] - h >= -.25 || busy.has(x + ',' + z) || rowCell(x, z)) continue; const top = get(x, h, z), up = get(x, h + 1, z); if (!top || (up && !isPlant(up))) continue;
      if (!K.terr[top]) continue; setSt(x, h, z, 64); } }
  // ---- 6 farmsteads (fhfarm.js): the drive in from the lane, then every block and object of the yard and its buildings ----
  const SQ = steadsIn(M, B, cx, cz); if (SQ.length) { const clear = new Set(); for (const Q of SQ) for (const [x, z] of Q.drive) for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) clear.add((x + a) + ',' + (z + c));
    for (let q = decor.length - 1; q >= 0; q--) { const o = decor[q], x = Math.floor(o.x), z = Math.floor(o.z); if (clear.has(x + ',' + z) || SQ.some(Q => inYard(Q.S, x, z))) { if (o.type.startsWith('mt_')) for (let j = 1; j <= 3; j++) if (get(x, surf(x, z) + j, z) === B.collide) put(x, surf(x, z) + j, z, 0); decor.splice(q, 1); } } } /* nothing wild grows in the drive or the yard */
  for (const Q of SQ) { const stK = (x, y, z) => (y >> 4) * SEC3 + ((y & 15) * 16 + (z - Z0)) * 16 + (x - X0);
    for (const [x, z, top] of Q.drive) { const h = surf(x, z); for (let y = h + 1; y <= h + 3; y++) { const e = get(x, y, z); if (e && !K.liquid[e]) { put(x, y, z, 0); stOf.delete(stK(x, y, z)); } } put(x, h, z, top); stOf.delete(stK(x, h, z)); }
    const L = Q.cells; for (let q = 0; q < L.length; q += 5) { const x = L[q], y = L[q + 1], z = L[q + 2]; put(x, y, z, L[q + 3]); if (L[q + 4]) setSt(x, y, z, L[q + 4]); else stOf.delete(stK(x, y, z)); }
    for (const d of Q.decor) { if (d.gnd) { d.y = surf(Math.floor(d.x), Math.floor(d.z)) + 1; delete d.gnd; } decor.push(d); } }
  const stA = new Int32Array(stOf.size * 2); let j = 0; for (const [li, v] of stOf) { stA[j++] = li - SY0 * SEC3; stA[j++] = v; }
  return { cx, cz, secs, st: stA, decor, flow }; }
