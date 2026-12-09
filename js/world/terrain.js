// Phase B2: the foothills test region. 512 x 512 m of Appalachian / Kentucky foothill country, 1-3 years after the collapse:
// rolling hills with a limestone ridge, a river valley with banks, a wetland, mixed forest, pine woodland, meadows, a scrubby
// abandoned clearing, two farms with dead fields and one road with a bridge over the river. Same seed = same region.
// Water itself comes in B4: the channel is carved and the water level (WL) is known, so B4 only has to fill it.
import * as Wd from '../world.js';
import { rng } from './manifest.js';
import { growTree } from './trees.js';
import { treeSolidCells } from './treemodel.js';
const { B } = Wd;
// integer hash (Math.imul keeps every bit; the float multiply in world.js loses low bits and makes boxy noise at large seeds)
const hash = (x, z, s = 0) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

export const FOOT = { W: 512, D: 512, H: 96, GY: 36 }; // GY = water level of the river; land sits above it
export const WL = FOOT.GY;

// ---- seeded noise ----
const sm = t => t * t * (3 - 2 * t);
function vn(x, z, s) { const xi = Math.floor(x), zi = Math.floor(z), fx = sm(x - xi), fz = sm(z - zi);
  const a = hash(xi, zi, s), b = hash(xi + 1, zi, s), c = hash(xi, zi + 1, s), d = hash(xi + 1, zi + 1, s); return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz; }
const fbm = (x, z, s, oct = 4) => { let v = 0, a = .5, f = 1, t = 0; for (let o = 0; o < oct; o++) { v += vn(x * f, z * f, s + o * 101) * a; t += a; a *= .5; f *= 2.03; } return v / t; };
const ridge = (x, z, s) => 1 - Math.abs(fbm(x, z, s, 3) * 2 - 1);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// biome ids (kept per column for later phases: B3 trees, B5 apocalypse layer, map)
export const BIOME = { forest: 0, pine: 1, meadow: 2, farm: 3, river: 4, bank: 5, wetland: 6, hills: 7, scrub: 8, road: 9 };
export const BIOME_NAMES = Object.keys(BIOME);

export function planFoothills(seed) { // the 2D plan: heights, biome, river distance, road. Cheap, no blocks.
  const { W, D } = FOOT, S = (seed % 100000) + 17, N = W * D;
  const hgt = new Float32Array(N), biome = new Uint8Array(N), rivD = new Float32Array(N), roadD = new Float32Array(N).fill(99);
  const ph = hash(1, 2, S) * 6.28, ph2 = hash(3, 4, S) * 6.28;
  const riverZ = x => D * .52 + Math.sin(x / W * 6.28 * .7 + ph) * 62 + Math.sin(x / W * 6.28 * 1.9 + ph2) * 18 + (fbm(x * .012, 0, S + 7, 3) - .5) * 30;
  const roadX = z => W * .58 + Math.sin(z / D * 6.28 * .55 + ph2) * 46 + (fbm(0, z * .01, S + 9, 2) - .5) * 20;
  // river distance: vertical distance corrected by the local slope of the centre line
  for (let x = 0; x < W; x++) { const zc = riverZ(x), dz = (riverZ(x + 1) - riverZ(x - 1)) / 2, k = 1 / Math.sqrt(1 + dz * dz); for (let z = 0; z < D; z++) rivD[z * W + x] = Math.abs(z - zc) * k; }
  for (let z = 0; z < D; z++) { const xc = roadX(z), dx = (roadX(z + 1) - roadX(z - 1)) / 2, k = 1 / Math.sqrt(1 + dx * dx); for (let x = 0; x < W; x++) roadD[z * W + x] = Math.abs(x - xc) * k; }
  // a limestone ridge in one corner region, gentle rolling hills elsewhere
  const rx = W * (.2 + hash(5, 6, S) * .2), rz = D * (.12 + hash(7, 8, S) * .1);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const i = z * W + x;
    let h = WL + 9 + fbm(x / 170, z / 170, S) * 16 + ridge(x / 95, z / 95, S + 3) * 8 + (fbm(x / 28, z / 28, S + 5, 2) - .5) * 1.4; // small bumps kept low: coherent slopes, not a field of 1 m steps
    const rd = Math.hypot((x - rx) / 120, (z - rz) / 80); h += Math.max(0, 1 - rd) * 18 * (.7 + ridge(x / 40, z / 40, S + 11) * .5); // the ridge
    const d = rivD[i], valley = smooth(10, 75, d), plain = WL + 2 + fbm(x / 40, z / 40, S + 13, 2) * 2.5; h = plain + (h - plain) * valley; // flood plain and valley sides
    if (d < 9) h = WL - 3 + Math.pow(d / 9, 1.6) * 5.5; // the channel: 3 m deep in the middle, banks rising out of it
    hgt[i] = h; }
  // B3.2: one soft blur away from the channel, so neighbouring columns rarely differ by a whole metre
  { const t = hgt.slice(); for (let z = 2; z < D - 2; z++) for (let x = 2; x < W - 2; x++) { const i = z * W + x; if (rivD[i] < 11) continue; let a = 0; for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) a += t[i + dz * W + dx]; hgt[i] = a / 25; } }
  // wetlands: soggy hollows on the flood plain, pressed down close to the water table
  const wet = new Float32Array(N); for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const i = z * W + x, d = rivD[i]; if (d < 12 || d > 85) continue;
    const t = smooth(.49, .58, fbm(x / 45, z / 45, S + 29, 3)) * smooth(85, 50, d) * smooth(12, 18, d) * smooth(WL + 15, WL + 7, hgt[i]); if (t <= 0) continue; wet[i] = t; const lo = WL + 1.2 + fbm(x / 9, z / 9, S + 27, 2) * 1.2; hgt[i] = hgt[i] + (lo - hgt[i]) * t; }
  // map edge: the hills ease down to flood-plain height over the last 40 m so the land meets the far ground ring without a cliff
  const EH = WL + 4; for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const i = z * W + x; if (rivD[i] < 12) continue; const e = Math.min(x, z, W - 1 - x, D - 1 - z); if (e >= 40) continue; hgt[i] = EH + (hgt[i] - EH) * smooth(0, 40, e) * smooth(12, 20, rivD[i]) + (hgt[i] - EH) * (1 - smooth(12, 20, rivD[i])); }
  // farms: the flattest open ground near the road, away from the river. One big farm split into corn, wheat and fallow,
  // and a smaller field on the other side of the valley. Each field is levelled with a soft 12 m blend into the land.
  const farms = [], flat = (x, z, w, d) => { let mn = 1e9, mx = -1e9; for (let dz = 0; dz < d; dz += 6) for (let dx = 0; dx < w; dx += 6) { const v = hgt[(z + dz) * W + x + dx]; mn = Math.min(mn, v); mx = Math.max(mx, v); } return [mx - mn, Math.round((mn + mx) / 2)]; };
  for (const [fw, fd, north] of [[150, 100, true], [100, 70, false]]) { let best = null;
    for (let z = 24; z < D - fd - 24; z += 8) for (let x = 24; x < W - fw - 24; x += 8) { const cx = x + (fw >> 1), cz = z + (fd >> 1); if ((cz < riverZ(cx)) !== north) continue; let near = 1e9, far = 0;
      for (let dz = 0; dz <= fd; dz += 10) for (let dx = 0; dx <= fw; dx += 10) { const j = (z + dz) * W + x + dx; near = Math.min(near, rivD[j], roadD[j]); } if (near < 22) continue;
      const rd = roadD[cz * W + cx]; if (rd > fw * .5 + 60) continue; if (farms.some(f => x < f.x1 + 30 && x + fw > f.x0 - 30 && z < f.z1 + 30 && z + fd > f.z0 - 30)) continue;
      const [r, h] = flat(x, z, fw, fd); if (!best || r < best.r) best = { r, x, z, h }; }
    if (best) farms.push({ x0: best.x, z0: best.z, x1: best.x + fw, z1: best.z + fd, h: best.h, big: north }); }
  for (const F of farms) for (let z = F.z0 - 12; z <= F.z1 + 12; z++) for (let x = F.x0 - 12; x <= F.x1 + 12; x++) { if (x < 0 || z < 0 || x >= W || z >= D) continue; const i = z * W + x, e = Math.max(F.x0 - x, x - F.x1, F.z0 - z, z - F.z1, 0); hgt[i] = F.h + (hgt[i] - F.h) * smooth(0, 12, e); }
  const inFarm = (x, z) => farms.find(F => x >= F.x0 && x <= F.x1 && z >= F.z0 && z <= F.z1);
  // road: smoothed profile along its centre, cut and filled into the land, a bridge where it is high over the valley
  const roadH = new Float32Array(D); for (let z = 0; z < D; z++) { let s = 0, c = 0; for (let q = -24; q <= 24; q++) { const zz = Math.max(0, Math.min(D - 1, z + q)), x = Math.round(roadX(zz)); s += Math.max(WL + 5, hgt[zz * W + Math.max(0, Math.min(W - 1, x))]); c++; } roadH[z] = s / c; }
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const i = z * W + x, rd = roadD[i]; if (rd > 12) continue; const t = smooth(4, 12, rd), rh = roadH[z]; if (rivD[i] < 14 && rd < 5) continue; hgt[i] = rh + (hgt[i] - rh) * t; }
  // biomes
  const mo = (x, z) => fbm(x / 60, z / 60, S + 21, 3), fo = (x, z) => fbm(x / 90, z / 90, S + 23, 3), pi = (x, z) => fbm(x / 110, z / 110, S + 25, 3);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const i = z * W + x, h = hgt[i], d = rivD[i];
    const sl = Math.max(Math.abs(hgt[i + (x < W - 1 ? 1 : 0)] - hgt[i - (x > 0 ? 1 : 0)]), Math.abs(hgt[Math.min(N - 1, i + W)] - hgt[Math.max(0, i - W)])) / 2; let b;
    if (roadD[i] < 4.5) b = BIOME.road; else if (d < 6) b = BIOME.river; else if (d < 13) b = BIOME.bank;
    else if (inFarm(x, z)) b = BIOME.farm;
    else if (farms.some(F => x > F.x0 - 9 && x < F.x1 + 9 && z > F.z0 - 9 && z < F.z1 + 9)) b = BIOME.scrub; // overgrown field margins
    else if (wet[i] > .45) b = BIOME.wetland;
    else if (h > WL + 28 || sl > 1.35) b = BIOME.hills;
    else if (pi(x, z) > .56 && h > WL + 10) b = BIOME.pine;
    else { const f = fo(x, z); b = mo(x, z) > .675 ? BIOME.scrub : f < .42 ? BIOME.meadow : BIOME.forest; } // scrub: abandoned clearings going back to brush
    biome[i] = b; }
  return { W, D, hgt, biome, rivD, roadD, roadX, riverZ, roadH, farms, farm: farms[0] || null, seed: S, slope: (x, z) => { const i = z * W + x; return Math.max(Math.abs((hgt[i + 1] ?? hgt[i]) - (hgt[i - 1] ?? hgt[i])), Math.abs((hgt[i + W] ?? hgt[i]) - (hgt[i - W] ?? hgt[i]))) / 2; } };
}

export function biomeShares(P) { const c = new Array(BIOME_NAMES.length).fill(0); for (const b of P.biome) c[b]++; const o = {}; BIOME_NAMES.forEach((n, i) => o[n] = +(c[i] / P.biome.length * 100).toFixed(1)); return o; }

// ---- trees (simple species shapes; B3 replaces these with the modular trees) ----

export const debug = {}; // last generated map's stand and fire lookups, for tests
export function generateFoothills(m) {
  Wd.generateFlat('grass'); Wd.clearBlocks(); // resets every world list, then an empty block store
  const P = planFoothills(m.seed >>> 0), { W, D, hgt, biome, rivD, roadD } = P, r = rng(m.seed >>> 0, 77), set = Wd.set, H = FOOT.H;
  const nz = (x, z, s) => hash(x, z, P.seed + s);
  // 1 columns: bedrock, stone, soil, a surface that fits the biome; limestone shows on steep ground and in the hills
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const i = z * W + x, h = Math.max(2, Math.min(H - 10, Math.round(hgt[i]))), b = biome[i], sl = P.slope(x, z), lime = b === BIOME.hills || sl > 1.6;
    set(x, 0, z, B.bedrock); for (let y = 1; y < h - 3; y++) set(x, y, z, lime && y > h - 9 ? B.limestone : B.stone);
    const soil = b === BIOME.river || b === BIOME.bank ? B.riverMud : b === BIOME.wetland ? B.mud : lime ? B.limestone : rivD[i] < 30 && nz(x, z, 1) < .3 ? B.clay : B.dirt; for (let y = Math.max(1, h - 3); y < h; y++) set(x, y, z, soil);
    let top; const v = nz(x, z, 2);
    switch (b) {
      case BIOME.road: top = P.roadD[i] < 3.3 ? B.asphalt : B.gravel; break;
      case BIOME.river: top = v < .7 ? B.riverMud : B.pebbles; break;
      case BIOME.bank: top = rivD[i] < 7.5 ? (v < .5 ? B.wetSand : B.pebbles) : v < .4 ? B.sand : v < .7 ? B.mud : B.patchy; break;
      case BIOME.wetland: top = v < .55 ? B.mud : v < .8 ? B.moss : B.patchy; break;
      case BIOME.hills: top = sl > 1.6 ? (v < .7 ? B.limestone : B.mossRock) : v < .55 ? B.patchy : v < .8 ? B.dryDirt : B.rock; break;
      case BIOME.pine: top = v < .8 ? B.needles : B.soilDark; break;
      case BIOME.meadow: top = v < .85 ? B.meadow : B.patchy; break;
      case BIOME.scrub: top = v < .5 ? B.patchy : v < .8 ? B.dryDirt : B.dead; break;
      case BIOME.farm: top = B.tilled; break;
      default: top = fbm(x / 9, z / 9, P.seed + 31, 2) > .62 ? B.moss : v < .8 ? B.litter : B.soilDark; }
    set(x, h, z, top); }
  // 2 the bridge: a concrete deck on piers where the road crosses the channel
  for (let z = 0; z < D; z++) { const xc = Math.round(P.roadX(z)); for (let x = xc - 4; x <= xc + 4; x++) { if (x < 0 || x >= W) continue; const i = z * W + x; if (rivD[i] >= 14) continue; const y = Math.round(P.roadH[z]);
      set(x, y, z, Math.abs(x - xc) <= 3 ? B.asphalt : B.concrete); if (Math.abs(x - xc) === 4) set(x, y + 1, z, B.concrete); if (z % 8 === 0 && Math.abs(x - xc) < 4) for (let yy = Math.round(hgt[i]); yy < y; yy++) set(x, yy, z, B.concrete); } }
  // 3 farms: furrows run east-west. The big farm is corn, wheat and a fallow strip going back to grass; the small one is corn.
  // Weeds reclaim the edges and gaps where the last harvest never came. Around each field a strip of scrub (abandoned margins).
  const surf = (x, z) => Math.round(hgt[z * W + x]);
  for (const F of P.farms) { const w3 = (F.x1 - F.x0) / 3; for (let z = F.z0; z <= F.z1; z++) for (let x = F.x0; x <= F.x1; x++) { const h = Math.round(hgt[z * W + x]), edge = Math.min(x - F.x0, F.x1 - x, z - F.z0, F.z1 - z), v = nz(x, z, 3);
    const part = F.big ? (x < F.x0 + w3 ? 0 : x < F.x0 + 2 * w3 ? 1 : 2) : 0; // 0 corn, 1 wheat, 2 fallow
    if (edge < 3) { set(x, h, z, edge < 1 ? B.meadow : B.patchy); if (v < .75) set(x, h + 1, z, v < .25 ? B.weeds : v < .3 ? B.wildflowers : B.tallGrass); continue; } // grassy headland round the field
    const track = !F.big ? false : Math.abs(x - (F.x0 + Math.round(w3 * 1.5))) <= 2 && Math.abs(x - (F.x0 + Math.round(w3 * 1.5))) !== 0; // tractor tyre ruts across the field
    if (track) { set(x, h, z, nz(x, z, 7) < .5 ? B.mud : B.dryDirt); if (nz(x, z, 8) < .12) set(x, h + 1, z, B.dryGrass); continue; }
    if (part === 2) { set(x, h, z, v < .7 ? B.meadow : B.patchy); const u = nz(x, z, 6); if (u < .45) set(x, h + 1, z, B.tallGrass); else if (u < .6) set(x, h + 1, z, B.cropWeeds); else if (u < .68) set(x, h + 1, z, B.weeds); else if (u < .7) set(x, h + 1, z, B.thorns); else if (u < .705) set(x, h + 1, z, B.sapling); continue; }
    const harvested = part === 0 && z > F.z1 - (F.z1 - F.z0) * .22; // the last harvest stopped partway: stubble rows
    if (harvested) { if (v < .18) set(x, h + 1, z, v < .08 ? B.dryGrass : B.cropWeeds); continue; }
    if (z % 2 && part === 0) { if (v < .25) set(x, h + 1, z, B.cropWeeds); continue; }
    const weedy = fbm(x / 9, z / 9, P.seed + 43, 2) > .63; if (weedy) { if (v < .85) set(x, h + 1, z, v < .3 ? B.weeds : v < .5 ? B.tallGrass : v < .58 ? B.thorns : B.cropWeeds); continue; } // weed-choked patches
    const gap = fbm(x / 7, z / 7, P.seed + 41, 2) > .64; if (gap) { if (v < .5) set(x, h + 1, z, v < .25 ? B.weeds : B.cropWeeds); continue; } // rows that never came up
    set(x, h + 1, z, part === 1 ? (v < .78 ? B.deadWheat : v < .86 ? B.dryGrass : B.cropWeeds) : v < .66 ? B.deadCorn : v < .74 ? B.dryGrass : v < .9 ? B.cropWeeds : B.weeds); } // dry grass = flattened, broken stalks
    // a drainage ditch along the low side and an old post-and-rail fence along the other, half of it down
    for (let x = F.x0 - 2; x <= F.x1 + 2; x++) { const z = F.z1 + 4; if (z >= D - 1) break; const h = surf(x, z); if (Wd.get(x, h + 1, z)) Wd.set(x, h + 1, z, 0); set(x, h, z, nz(x, z, 9) < .5 ? B.mud : B.riverMud); set(x, h - 1, z, B.mud); if (nz(x, z, 10) < .35) set(x, h, z, 0) || set(x, h - 1, z, B.mud); if (nz(x, z, 11) < .3) { const t = Wd.get(x, h, z) ? h + 1 : h; set(x, t, z, B.reeds); } }
    for (let x = F.x0 - 2; x <= F.x1 + 2; x++) { const z = F.z0 - 4; if (z < 1) break; const h = surf(x, z), post = (x - F.x0) % 3 === 0, down = fbm(x / 12, 0, P.seed + 47, 1) > .6; if (Wd.get(x, h + 1, z) && !Wd.isPlant(Wd.get(x, h + 1, z))) continue;
      if (post && !(down && nz(x, z, 12) < .5)) { set(x, h + 1, z, B.deadBranch); if (nz(x, z, 13) < .8) set(x, h + 2, z, B.deadBranch); } else if (!down && nz(x, z, 14) < .85) { set(x, h + 2, z, B.deadLimb); Wd.setState(x, h + 2, z, 1); if (Wd.isPlant(Wd.get(x, h + 1, z)) === false && !Wd.get(x, h + 1, z)) set(x, h + 1, z, B.tallGrass); } else if (down && nz(x, z, 15) < .5) { set(x, h + 1, z, B.deadLimb); Wd.setState(x, h + 1, z, 1); } }
    { const z = F.z0 - 4; if (z >= 1) for (let x = F.x0 - 2; x <= F.x1 + 2; x++) { const y = surf(x, z) + 2; if (Wd.get(x, y, z) !== B.deadLimb) continue; let e = x; while (Wd.get(e + 1, y, z) === B.deadLimb) e++; // a run of rails must hang off a post at one end, else it lies in the grass
      if (Wd.get(x - 1, y, z) !== B.deadBranch && Wd.get(e + 1, y, z) !== B.deadBranch) for (let k = x; k <= e; k++) { Wd.set(k, y, z, 0); const g = surf(k, z); set(k, g + 1, z, B.deadLimb); Wd.setState(k, g + 1, z, 1); } x = e; } } }
  // 4 plants and trees per biome
  const trees = [];
  // forest condition per place: young, mature, old-growth, dense thicket, open woodland, storm-damaged, river woodland (edges come from the biome)
  const standAt = debug.standAt = (x, z) => { if (rivD[z * W + x] < 45) return 'river'; if (fbm(x / 60, z / 60, P.seed + 111, 2) > .74) return 'storm'; if (fbm(x / 50, z / 50, P.seed + 113, 2) > .7) return 'thicket';
    if (fbm(x / 55, z / 55, P.seed + 117, 2) > .72) return 'open'; const a = fbm(x / 90, z / 90, P.seed + 101, 2); return a < .4 ? 'young' : a < .58 ? 'mature' : 'old'; };
  const STAND = { young: { d: 1.25, room: .75 }, mature: { d: 1, room: 1 }, old: { d: .8, room: 1.25 }, thicket: { d: 1.4, room: .7 }, open: { d: .45, room: 1.7 }, storm: { d: .9, room: 1 }, river: { d: 1, room: 1 } };
  for (let z = 2; z < D - 2; z++) for (let x = 2; x < W - 2; x++) { const i = z * W + x, b = biome[i], h = surf(x, z), v = nz(x, z, 4), w = nz(x, z, 5); if (b === BIOME.road || b === BIOME.farm || b === BIOME.river) continue; if (Wd.get(x, h + 1, z)) continue;
    const pl = id => set(x, h + 1, z, id);
    if (b === BIOME.forest) { const st = standAt(x, z), clus = .4 + fbm(x / 14, z / 14, P.seed + 97, 2) * 1.3; if (v < .034 * STAND[st].d * clus * smooth(.3, .48, fbm(x / 40, z / 40, P.seed + 95, 2))) trees.push([x, h, z, st === 'river' ? (w < .3 ? 'willow' : w < .55 ? 'birch' : w < .8 ? 'maple' : 'oak') : w < .35 ? 'oak' : w < .6 ? 'maple' : w < .82 ? 'hickory' : w < .94 ? 'birch' : 'dead']);
      else if (st === 'thicket' && v < .3) pl(w < .4 ? B.undergrowth : w < .6 ? B.sapling : w < .8 ? B.thorns : B.shrub); else if (st === 'open' && v < .4) pl(w < .7 ? B.tallGrass : w < .85 ? B.wildflowers : B.fern); else if (v < .12) pl(w < .35 ? B.fern : w < .55 ? B.undergrowth : w < .7 ? B.shrub : w < .8 ? B.sapling : w < .88 ? B.berryBush : B.mushrooms); else if (v < .16) pl(B.tallGrass); }
    else if (b === BIOME.pine) { if (v < .03) trees.push([x, h, z, w < .9 ? 'pine' : 'dead']); else if (v < .07) pl(w < .4 ? B.fern : w < .7 ? B.dryGrass : B.deadBush); }
    else if (b === BIOME.meadow) { if (v < .5) pl(B.tallGrass); else if (v < .66) pl(B.tallGrass2); else if (v < .71) pl(B.wildflowers); else if (v < .75) pl(B.weeds); else if (v < .76) pl(B.dryShrub); else if (v < .762) trees.push([x, h, z, w < .5 ? 'oak' : 'hickory']); }
    else if (b === BIOME.scrub) { if (v < .1) pl(B.dryShrub); else if (v < .18) pl(B.thorns); else if (v < .26) pl(B.sapling); else if (v < .4) pl(B.dryGrass); else if (v < .45) pl(B.deadBush); else if (v < .46) trees.push([x, h, z, w < .5 ? 'birch' : 'dead']); }
    else if (b === BIOME.wetland) { if (v < .3) pl(B.reeds); else if (v < .4) pl(B.tallGrass); else if (v < .43) pl(B.fern); else if (v < .45) trees.push([x, h, z, w < .5 ? 'willow' : 'dead']); }
    else if (b === BIOME.bank) { if (rivD[i] > 7 && v < .35) pl(B.reeds); else if (rivD[i] > 9 && v < .5) pl(w < .5 ? B.shrub : w < .8 ? B.undergrowth : B.berryBush); else if (rivD[i] > 8 && v < .42 && w < .1) trees.push([x, h, z, 'willow']); }
    else if (b === BIOME.hills) { if (v < .14) pl(w < .5 ? B.dryGrass : B.weeds); else if (v < .16) trees.push([x, h, z, 'pine']); else if (v < .17) pl(B.thorns); } }
  // trees: keep crowns apart (bigger species need more room), pick an age, and a share of damage from the collapse years:
  // standing dead, snapped, leaning, fallen, and one burned stand where a fire went through
  const taken = new Uint8Array(W * D), room = { oak: 5, maple: 4, hickory: 4, birch: 2, willow: 5, pine: 3, dead: 3 };
  const fire = debug.fire = (x, z) => fbm(x / 70, z / 70, P.seed + 91, 2) > .7 && biome[z * W + x] !== BIOME.wetland;
  for (const [x, h, z, sp0] of trees) { const rr = rng(m.seed >>> 0, x, z), sp = sp0, inF = biome[z * W + x] === BIOME.forest, st = inF ? standAt(x, z) : 'edge', gap = Math.round((room[sp] || 3) * (STAND[st] ? STAND[st].room : .9)); let clash = false;
    for (let dz = -gap; dz <= gap && !clash; dz++) for (let dx = -gap; dx <= gap; dx++) { const a = x + dx, c = z + dz; if (a >= 0 && c >= 0 && a < W && c < D && taken[c * W + a] && dx * dx + dz * dz <= gap * gap) { clash = true; break; } }
    if (clash) continue; taken[z * W + x] = 1;
    const u = rr(), q = rr(), edge = st === 'edge' && biome[z * W + x] !== BIOME.pine, [pOld, pYoung] = { young: [.03, .7], old: [.45, .1], open: [.3, .2], thicket: [.05, .6] }[st] || (edge ? [.06, .55] : [.16, .3]);
    const size = u < pOld ? 'old' : u < pOld + pYoung ? 'young' : 'mature';
    const dmg = fire(x, z) ? (q < .75 ? 'burned' : q < .9 ? 'fallen' : null) : st === 'storm' ? (q < .14 ? 'fallen' : q < .25 ? 'snapped' : q < .36 ? 'leaning' : q < .4 ? 'rotten' : null)
      : st === 'old' ? (q < .04 ? 'snapped' : q < .07 ? 'fallen' : q < .13 ? 'rotten' : q < .15 ? 'broken' : null) : q < .03 ? 'snapped' : q < .07 ? 'leaning' : q < .09 ? 'fallen' : q < .11 ? 'rotten' : q < .12 ? 'stump' : null;
    if (Wd.get(x, h + 1, z) && Wd.isPlant(Wd.get(x, h + 1, z))) Wd.set(x, h + 1, z, 0);
    if (dmg === 'stump') { Wd.decor.push({ type: 'treestump', v: Math.floor(rr() * 3), x: x + .5, y: h + 1, z: z + .5, ry: rr() * 6.28, sd: (x * 13 + z * 7) | 0, cond: 2 }); continue; }
    // master trees (12.5 cm voxels, treegen.js): a look per size and damage; streamed and instanced by forest.js
    const dead = sp === 'dead' || dmg === 'rotten', msp = sp !== 'dead' ? sp : biome[z * W + x] === BIOME.pine || biome[z * W + x] === BIOME.hills ? 'pine' : ['oak', 'hickory', 'maple'][Math.floor(rr() * 3)];
    const look = dmg === 'burned' ? 7 : dmg === 'fallen' ? 6 : dmg === 'snapped' || dmg === 'broken' ? 5 : dead ? { young: 9, mature: 4, old: 8 }[size] : { young: 1, mature: 0, old: 2 }[size];
    Wd.decor.push({ type: 'mt_' + msp, v: look, x: x + .5, y: h + 1, z: z + .5, ry: rr() * 6.28, sd: rr() < .5 ? 0 : 1, cond: 2, forest: 1 });
    if (look !== 6) for (let k = 1; k <= (look === 5 || size === 'young' ? 2 : 3); k++) { const id = Wd.get(x, h + k, z); if (!id || Wd.isPlant(id)) Wd.set(x, h + k, z, B.collide); } /* the trunk: walk round it, not through */
    if (!dmg && sp !== 'pine') for (let k = 0; k < 4; k++) { const a = x + Math.round((rr() - .5) * 6), c = z + Math.round((rr() - .5) * 6); if (a < 1 || c < 1 || a >= W - 1 || c >= D - 1) continue; const g = surf(a, c); if (Wd.get(a, g + 1, c)) continue; const t = rr(); Wd.set(a, g + 1, c, t < .4 ? B.fern : t < .75 ? B.undergrowth : t < .9 ? B.shrub : B.sapling); } } // shade plants round the trunk
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (fire(x, z) && biome[z * W + x] === BIOME.forest && nz(x, z, 21) < .5) { const h = surf(x, z); if (Wd.get(x, h, z) === B.litter || Wd.get(x, h, z) === B.soilDark || Wd.get(x, h, z) === B.moss) { Wd.set(x, h, z, nz(x, z, 22) < .5 ? B.ash : B.scorched); const p = Wd.get(x, h + 1, z); if (p && Wd.isPlant(p)) Wd.set(x, h + 1, z, nz(x, z, 23) < .3 ? B.deadBush : 0); } } // the burned stand's floor
  // 5 natural objects (placed props: each one removable on its own)
  const deco = (type, x, z, v, ry) => Wd.decor.push({ type, v, x: x + .5, y: surf(x, z) + 1, z: z + .5, ry, sd: (x * 13 + z * 7) | 0, cond: 2 });
  for (let k = 0; k < 900; k++) { const x = 4 + Math.floor(r() * (W - 8)), z = 4 + Math.floor(r() * (D - 8)), b = biome[z * W + x], v = r(); if (Wd.get(x, surf(x, z) + 1, z)) continue;
    if (b === BIOME.forest) { if (v < .25) deco('fallenlog', x, z, Math.floor(r() * 5), r() * 6.28); else if (v < .45) deco('branch', x, z, Math.floor(r() * 3), r() * 6.28); else if (v < .55) deco('treestump', x, z, Math.floor(r() * 3), 0); else if (v < .62) deco('deadfall', x, z, 0, r() * 6.28); else if (v < .7) deco('mosspatch', x, z, 0, r() * 6.28); }
    else if (b === BIOME.pine) { if (v < .4) deco('pinecones', x, z, 0, r() * 6.28); else if (v < .55) deco('fallenlog', x, z, 1, r() * 6.28); }
    else if (b === BIOME.hills) { if (v < .5) deco('boulder', x, z, Math.floor(r() * 5), r() * 6.28); else if (v < .7) deco('stones', x, z, 1, r() * 6.28); }
    else if (b === BIOME.bank) { if (v < .4) deco('driftwood', x, z, Math.floor(r() * 2), r() * 6.28); else if (v < .6) deco('stones', x, z, 1, 0); }
    else if (b === BIOME.meadow && v < .05) deco('boulder', x, z, 0, r() * 6.28); }
  // 5b half-height ground: where the true height sits in the lower half of a block, the surface block becomes a half block, so slopes
  // climb in 0.5 m steps you walk up without jumping. Only open ground: not under trees, objects, roads, fields or the river.
  { const busy = new Set(Wd.decor.map(o => Math.floor(o.x) + ',' + Math.floor(o.z)));
    for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) { const i = z * W + x, b = biome[i]; if (b === BIOME.road || b === BIOME.farm || b === BIOME.river || rivD[i] < 9) continue;
      const h = surf(x, z); if (hgt[i] - h >= -.25 || busy.has(x + ',' + z)) continue; const top = Wd.get(x, h, z), up = Wd.get(x, h + 1, z); if (!top || (up && !Wd.isPlant(up))) continue;
      const d = Wd.DEF[top]; if (d.shape || d.conn || !(d.nat === 'soil' || d.nat === 'grass' || d.nat === 'rock')) continue; Wd.setState(x, h, z, Wd.HALF); } }
  delete Wd.spawns.note; Wd.spawns.edgeY = WL + 4; // top block of the edge ground: the far ground ring sits level with it
  // 6 start on the road just north of the bridge, facing south over the valley
  const sz = Math.round(P.riverZ(Math.round(P.roadX(0)))) - 30, sx = Math.round(P.roadX(sz)); Wd.spawns.player = [sx + .5, surf(sx, sz) + 1, sz + .5, Math.PI];
  // 7 master-tree test grove (felling): one of each species plus young/old/autumn/dead, beside the road near the start. The old
  // block trees in that patch are cleared first; each tree gets trunk colliders (treemodel treeSolidCells)
  { const SPG = [['mt_oak', 0], ['mt_maple', 0], ['mt_birch', 0], ['mt_hickory', 0], ['mt_pine', 0], ['mt_willow', 0], ['mt_oak', 1], ['mt_oak', 2], ['mt_maple', 10], ['mt_pine', 4]], R2 = rng(m.seed, 'grove'); let k = 0;
    const cand = []; for (let dz = -26; dz <= 14; dz += 10) for (let dx = -44; dx <= 44; dx += 11) { if (Math.abs(dx) < 10) continue; const x = sx + dx, z = sz + dz, i = z * W + x; if (x < 8 || z < 8 || x >= W - 8 || z >= D - 8) continue;
      if (roadD[i] < 7 || rivD[i] < 8 || biome[i] === BIOME.river || biome[i] === BIOME.farm || P.slope(x, z) > 1.1 || surf(x, z) <= WL) continue; cand.push([x, z, Math.hypot(dx, dz)]); }
    cand.sort((a, b) => a[2] - b[2]);
    for (const [x, z] of cand) { if (k >= SPG.length) break; const [type, v] = SPG[k++], y = surf(x, z) + 1;
      for (let cz = z - 7; cz <= z + 7; cz++) for (let cx = x - 7; cx <= x + 7; cx++) for (let cy = y - 3; cy < y + 30; cy++) { const id = Wd.get(cx, cy, cz); if (id && (Wd.DEF[id].nat === 'tree' || Wd.DEF[id].nat === 'leaf')) Wd.set(cx, cy, cz, 0); }
      for (let q = Wd.decor.length - 1; q >= 0; q--) if (Math.hypot(Wd.decor[q].x - x - .5, Wd.decor[q].z - z - .5) < 3) Wd.decor.splice(q, 1);
      const o = { type, v, x: x + .5, y, z: z + .5, ry: R2() * 6.28, sd: (x * 13 + z * 7) | 0, cond: 2 }; Wd.decor.push(o);
      for (const [cx, cy, cz] of treeSolidCells(o)) if (!Wd.get(cx, cy, cz) || Wd.isPlant(Wd.get(cx, cy, cz))) Wd.set(cx, cy, cz, B.collide); } }
  const mk = (x, z, n) => Wd.markers.push({ kind: 'infected', x: x + .5, y: surf(x, z) + 1, z: z + .5, n }); mk(sx + 3, sz - 25, 1); mk(sx - 30, sz - 20, 2);
  return P;
}
