// Riverside General Hospital: the generated shell of the campus, written as one location template (dft) so the Developer
// Studio can stamp it into a plot and Lucas can finish it by hand, and so the town can place it on its hill later.
// It builds the site (roads, car parks, ambulance drive, service yard, memorial garden, the evacuation camp ground), every wing
// (1950s brick wing, glass lobby, emergency department, five-storey patient tower, surgical wing, cafeteria, service wing),
// both basements, the roof, stairs, lifts, corridors, room walls, doors, windows, department signs and room numbers.
// Only the opening ward around Room 214 is fully dressed; everything else is laid out and lightly furnished for Lucas.
// No power anywhere: every light is dead (cond 4, off), every screen dark. 1-3 years after the collapse.
//
// Local frame: x runs east, z runs south, y up. (0,0,0) is the minimum corner. G is the ground layer (the top block of the
// ground); floor level L has its slab at y = G + 4L (L -2..4 inside, 5 = main roof). Rooms are 3 m tall inside.
import * as Wd from '../world.js';
import { encodeBlocks } from './template.js';

export const RGH = { SX: 240, SY: 40, SZ: 224, G: 9 };
const { SX, SY, SZ, G } = RGH, PI = Math.PI;
export const lvY = L => G + 4 * L;

// ---- seeded random (same campus every time) ----
function rng(s) { let h = s >>> 0; return () => { h = h + 0x6D2B79F5 >>> 0; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function buildHospital(seed = 1952) {
  const R = rng(seed), chance = p => R() < p, pick = a => a[Math.floor(R() * a.length) % a.length], sd = () => (R() * 1e6) | 0;
  const palette = ['air'], pidx = new Map([['air', 0]]);
  const P = n => { if (Wd.B[n] === undefined) throw new Error('hospital: no block ' + n); let i = pidx.get(n); if (i === undefined) { i = palette.length; palette.push(n); pidx.set(n, i); } return i; };
  const grid = new Uint16Array(SX * SY * SZ), at = (x, y, z) => (y * SZ + z) * SX + x, inb = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < SX && y < SY && z < SZ;
  const states = new Map(), wear = new Map();
  const set = (x, y, z, n, st = 0) => { if (!inb(x, y, z)) return; grid[at(x, y, z)] = n ? P(n) : 0; const k = at(x, y, z); if (st) states.set(k, st); else states.delete(k); };
  const get = (x, y, z) => inb(x, y, z) ? palette[grid[at(x, y, z)]] : 'air';
  const fill = (x0, y0, z0, x1, y1, z1, n, st = 0) => { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) set(x, y, z, n, st); };
  const setWear = (x, y, z, v) => { if (inb(x, y, z)) wear.set(at(x, y, z), v); };
  const doors = [], furniture = [], decor = [], letters = [], markers = [], cars = [], crates = [];

  // ---- objects ----
  // door in a 1 x 2 opening at (x, y, z). axis: the way you walk through it ('x' or 'z'); sIn: +1/-1 the side it opens into.
  const door = (x, y, z, axis, sIn, style, state = 'closed', o = {}) => { const open = state === 'open' || state === 'hanging';
    if (state !== 'fallen') { set(x, y, z, open ? 'doorO' : 'doorC'); set(x, y + 1, z, open ? 'doorO' : 'doorC'); } else { set(x, y, z, 0); set(x, y + 1, z, 0); }
    const d = { x, y, z, axis, b: o.b || 0, sIn, style, state, num: o.num || 0, seed: sd() }; if (o.locked) d.locked = true; if (o.id) d.id = o.id; doors.push(d); return doors.length - 1; };
  // double door: two leaves side by side along the wall
  const door2 = (x, y, z, axis, sIn, style, state = 'closed', o = {}) => { const a = door(x, y, z, axis, sIn, style, state, o), b = axis === 'z' ? door(x + 1, y, z, axis, sIn, style, o.state2 || state, { ...o, b: 1 }) : door(x, y, z + 1, axis, sIn, style, o.state2 || state, { ...o, b: 1 });
    doors[a].pair = b; doors[b].pair = a; };
  const furn = (type, x, y, z, ry = 0, o = {}) => { const cells = [[x, y, z]]; if (Wd.TALL.has(type)) cells.push([x, y + 1, z]); const alongZ = Math.abs(Math.sin(ry)) > .5;
    if (Wd.LONG.has(type)) cells.push(alongZ ? [x, y, z + 1] : [x + 1, y, z]); if (Wd.SQUARE.has(type)) cells.push([x + 1, y, z], [x, y, z + 1], [x + 1, y, z + 1]);
    if (cells.some(([a, b, c]) => !inb(a, b, c) || get(a, b, c) !== 'air')) return null;
    cells.forEach(([a, b, c]) => set(a, b, c, 'furn')); const xs = cells.map(c => c[0]), zs = cells.map(c => c[2]);
    const f = { type, cells, x: (Math.min(...xs) + Math.max(...xs) + 1) / 2, y, z: (Math.min(...zs) + Math.max(...zs) + 1) / 2, ry, cond: o.cond ?? 2, locked: !!o.locked, tilt: !!o.tilt, sd: sd() };
    if (o.v !== undefined) f.v = o.v; if (o.id) f.id = o.id; furniture.push(f); return f; };
  const deco = (type, x, y, z, ry = 0, o = {}) => { const d = { type, x, y, z, ry, sd: sd(), cond: o.cond ?? 2, ...o }; decor.push(d); return d; };
  // a dead light: no power anywhere. Some fittings hang loose or lost their lens.
  const light = (kind, x, y, z, ry = 0) => decor.push({ type: 'light', kind, mode: 'off', x, y, z, ry, sd: sd(), cond: chance(.06) ? 4 : chance(.24) ? 3 : 2 }); /* most fittings stay up: a corridor of panels swinging at head height read as clutter */
  const decal = (kind, x, y, z, w, h, ry = 0, o = {}) => decor.push({ type: 'decal', kind, w, h, x, y, z, ry, sd: sd(), ...o });
  // wall prop facing out of the wall along normal (nx, nz); (x, z) is the wall face point
  const wallRy = (nx, nz) => Math.atan2(nx, nz);
  const wallProp = (type, x, y, z, nx, nz, o = {}) => deco(type, x + nx * .036, y, z + nz * .036, wallRy(nx, nz), o);
  const sign = (text, x, y, z, nx, nz) => wallProp('deptsign', x, y, z, nx, nz, { text, cond: pick([2, 2, 3]) });
  const note = (x, y, z, title, text, model = 'letter', ry = 0) => { deco(model, x, y, z, ry); letters.push({ x, y, z, title, text }); };

  // ---------------------------------------------------------------- site ----------------------------------------------------------------
  // ground: dirt, grass on top; the campus pad sits a little above the town (Riverside is to the east, down the hill)
  fill(0, 0, 0, SX - 1, G - 1, SZ - 1, 'dirt'); fill(0, 0, 0, SX - 1, 2, SZ - 1, 'stone');
  // dry grass in drifts (smooth noise on a 9 m grid), not speckled cell by cell
  const hsh = (a, b) => { let h = Math.imul(a * 374761393 + b * 668265263 + seed, 1274126177); h ^= h >>> 13; return ((Math.imul(h, 1103515245) >>> 0) % 10000) / 10000; };
  const vn = (x, z) => { const fx = x / 9, fz = z / 9, x0 = Math.floor(fx), z0 = Math.floor(fz), tx = fx - x0, tz = fz - z0, sx = tx * tx * (3 - 2 * tx), sz = tz * tz * (3 - 2 * tz);
    const a = hsh(x0, z0), b = hsh(x0 + 1, z0), c = hsh(x0, z0 + 1), d = hsh(x0 + 1, z0 + 1); return (a + (b - a) * sx) * (1 - sz) + (c + (d - c) * sx) * sz; };
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) set(x, G, z, vn(x, z) + R() * .12 > .66 ? 'dead' : 'grass');
  const pave = (x0, z0, x1, z1, n = 'asphalt') => fill(x0, G, z0, x1, G, z1, n);
  // Riverside Road along the north edge, the hospital drive loop, visitor car park, ambulance drive, service road round the back
  pave(0, 2, SX - 1, 9, 'asphalt'); pave(0, 10, SX - 1, 11, 'sidewalk');
  pave(40, 12, 98, 44); pave(92, 12, 99, 47); pave(99, 40, 128, 47); // visitor car park and the drop-off in front of the lobby
  pave(100, 44, 123, 47, 'sidewalk');
  pave(140, 12, 147, 47); pave(140, 36, 179, 47); pave(172, 12, 179, 111); // ambulance drive in, bay, out round the east side
  pave(172, 112, 205, 160, 'asphalt'); pave(124, 136, 171, 160, 'concrete'); // service yard and loading dock apron
  pave(100, 162, 205, 214); pave(172, 160, 179, 214); // staff car park, south
  pave(30, 150, 92, 212, 'gravel'); // the evacuation camp ground in the old overflow lot
  pave(180, 60, 227, 107, 'concrete'); // parking garage footprint (ground deck)
  for (let x = 40; x <= 98; x += 3) for (const z of [12, 27, 28, 44]) if (!(x >= 92 && x <= 99)) decal('pbay', x + 1.5, G + 1.01, z + (z < 20 || z === 28 ? 2.5 : -2.5), 2.6, 5, 0, { floor: true });
  for (let x = 100; x <= 205; x += 3) for (const z of [162, 187, 188, 214]) if (!(x >= 170 && x <= 180)) decal('pbay', x + 1.5, G + 1.01, z + (z < 170 || z === 188 ? 2.5 : -2.5), 2.6, 5, 0, { floor: true });
  // overgrowth: weeds pushing through the asphalt in the quiet lots, thicker at the edges; the busy drive stays cleaner
  const weeds = (x0, z0, x1, z1, p) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const edge = Math.min(x - x0, x1 - x, z - z0, z1 - z) < 2; if (get(x, G + 1, z) === 'air' && R() < (edge ? p * 3 : p)) set(x, G + 1, z, 'plant'); } };
  weeds(40, 12, 98, 44, .05); weeds(100, 162, 205, 214, .09); weeds(172, 112, 205, 160, .04); weeds(30, 150, 92, 212, .14);

  // ---------------------------------------------------------------- building helpers ----------------------------------------------------------------
  // a wing: footprint box, levels from Lb (basement, negative) to Lt-1 (top floor), roof slab at Lt.
  // skin: 'brick' (old wing: brick piers, single windows with cast stone sills and lintels, cornice), 'precast' (tower: ribbon windows,
  // precast spandrel bands), 'glass' (curtain wall), 'metal' (service wing: galvanized cladding over a concrete base).
  const winKinds = () => { const t = R(); return t < .62 ? 'winJoin' : t < .76 ? 'winJoinCracked' : t < .88 ? 'winJoinTaped' : 'winJoinSmashed'; };
  function wing(W) { const { x0, z0, x1, z1, Lb = 0, Lt, skin, floor = 'vinylFleck', open = [] } = W;
    for (let L = Lb; L <= Lt; L++) { const y0 = lvY(L), top = L === Lt;
      // slab (ground floor slab = the ground layer); the roof is gravel
      fill(x0, y0, z0, x1, y0, z1, top ? 'roofGravel' : L < 0 ? 'sealedConcrete' : (W.floors && W.floors[L]) || floor);
      if (top) { // parapet and cornice
        const par = skin === 'brick' ? 'castStone' : skin === 'metal' ? 'galvanized' : 'precastWhite';
        for (let x = x0; x <= x1; x++) { set(x, y0 + 1, z0, par); set(x, y0 + 1, z1, par); } for (let z = z0; z <= z1; z++) { set(x0, y0 + 1, z, par); set(x1, y0 + 1, z, par); }
        if (skin === 'brick') { for (let x = x0 - 1; x <= x1 + 1; x++) { set(x, y0, z0 - 1, 'castStone'); set(x, y0, z1 + 1, 'castStone'); } for (let z = z0 - 1; z <= z1 + 1; z++) { set(x0 - 1, y0, z, 'castStone'); set(x1 + 1, y0, z, 'castStone'); } }
        continue; }
      // walls round the edge, 3 m high above the slab
      const ring = (fn) => { for (let x = x0; x <= x1; x++) { fn(x, z0, 0, -1); fn(x, z1, 0, 1); } for (let z = z0 + 1; z < z1; z++) { fn(x0, z, -1, 0); fn(x1, z, 1, 0); } };
      ring((x, z, nx, nz) => { const corner = (x === x0 || x === x1) && (z === z0 || z === z1), along = nx === 0 ? x - x0 : z - z0, len = nx === 0 ? x1 - x0 : z1 - z0;
        const shut = open.some(o => o.L === L && x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1);
        for (let dy = 1; dy <= 3; dy++) { const y = y0 + dy; let n;
          if (L < 0) n = 'concrete';
          else if (skin === 'brick') { const bay = (along + 1) % 4, win = !corner && (bay === 1 || bay === 2) && along > 1 && along < len - 1;
            n = win && dy >= 2 ? winKinds() : win && dy === 1 ? 'castStone' : 'oldBrick'; }
          else if (skin === 'precast') { const pier = corner || along % 6 === 0; n = pier ? 'precastWhite' : dy === 1 ? 'precastWhite' : winKinds(); }
          else if (skin === 'glass') n = corner ? 'column' : dy === 3 ? 'spandrel' : 'curtainGlass';
          else if (skin === 'metal') n = dy === 1 || corner ? 'concrete' : (along % 9 === 4 && dy === 2 ? winKinds() : 'galvanized');
          if (shut && L >= 0) n = 'air';
          set(x, y, z, n, n === 'curtainGlass' || n === 'spandrel' || n.startsWith('winJoin') ? (nx === 0 ? 0 : 1) : 0); } // panes run along the wall: state 1 on the east/west faces
        // slab edge band
        if (L >= 0 && !(L === 0)) set(x, y0, z, skin === 'brick' ? 'oldBrick' : skin === 'metal' ? 'concrete' : skin === 'glass' ? 'column' : 'precastWhite');
        if (L === 0 && skin !== 'glass') set(x, y0, z, skin === 'brick' ? 'castStone' : 'concrete'); });
      // ground-floor plinth: a course of concrete under the precast and metal skins
    }
    // pilasters on the brick wing: a cast stone pier every 8 m standing proud of the wall, full height
    if (skin === 'brick') for (let L = 0; L < Lt; L++) { const y0 = lvY(L); for (let x = x0 + 4; x < x1 - 2; x += 8) for (let dy = 0; dy <= 3; dy++) { set(x, y0 + dy, z0 - 1, 'castStone'); set(x, y0 + dy, z1 + 1, 'castStone'); }
      for (let z = z0 + 4; z < z1 - 2; z += 8) for (let dy = 0; dy <= 3; dy++) { set(x0 - 1, y0 + dy, z, 'castStone'); set(x1 + 1, y0 + dy, z, 'castStone'); } }
    // precast tower: a projecting column on every pier line, full height, so the facade has depth
    if (skin === 'precast') for (let L = 0; L < Lt; L++) { const y0 = lvY(L); for (let x = x0; x <= x1; x += 6) for (let dy = 0; dy <= 3; dy++) { set(x, y0 + dy, z0 - 1, 'precastWhite'); set(x, y0 + dy, z1 + 1, 'precastWhite'); }
      for (let z = z0; z <= z1; z += 6) for (let dy = 0; dy <= 3; dy++) { set(x0 - 1, y0 + dy, z, 'precastWhite'); set(x1 + 1, y0 + dy, z, 'precastWhite'); } }
    // basements: dug out of the ground, concrete walls already in the ring; earth around them stays
  }
  // hollow the inside of a box (keeps walls) on one level
  const clearIn = (x0, z0, x1, z1, L) => fill(x0, lvY(L) + 1, z0, x1, lvY(L) + 3, z1, 0);
  // interior partition line (thin wall that joins at corners) from (x0,z0) to (x1,z1) on level L, full room height
  const part = (x0, z0, x1, z1, L, n = 'partCream') => { for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let dy = 1; dy <= 3; dy++) set(x, lvY(L) + dy, z, n); };
  // window panes inside: an observation window strip in a partition line (ICU fronts, nurses' stations)
  const obs = (x0, z0, x1, z1, L) => { for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) { set(x, lvY(L) + 2, z, chance(.2) ? 'obsWindowBroken' : 'obsWindow', x0 === x1 ? 1 : 0); } };
  // ceiling tiles under the slab above (some missing, some broken); 'bare' rooms keep the slab
  const ceiling = (x0, z0, x1, z1, L, miss = .04) => { const y = lvY(L) + 3; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (get(x, y, z) === 'air') set(x, y, z, R() < miss ? (R() < .5 ? 'ceilGrid' : 'ceilBroken') : 'ceilTile'); };
  // straight stair flight up one level inside a core: cells along +dz from (x, z), lane width w; rises from level L to L+1
  const flight = (x, z, dz, w, L, n = 'concreteStair') => { const y0 = lvY(L), st = dz > 0 ? 2 : 0; // high side the way it climbs
    for (let i = 0; i < 4; i++) for (let k = 0; k < w; k++) { const zz = z + dz * i; set(x + k, y0 + 1 + i, zz, n, st); for (let h = y0 + 2 + i; h <= y0 + 4 + i && h < y0 + 4 + 2; h++) if (h > y0 + 1 + i) set(x + k, h, zz, 0); }
    // headroom: cut the slab above the first three steps
    for (let i = 0; i < 3; i++) for (let k = 0; k < w; k++) set(x + k, lvY(L + 1), z + dz * i, 0); };
  // a stair core 5 x 8: two lanes, flights alternate so they stack; landings at both ends; guard rail between lanes
  const stairCore = (x0, z0, Lb, Lt, label) => { for (let L = Lb; L < Lt; L++) { const up = (L - Lb) % 2 === 0; flight(up ? x0 : x0 + 3, up ? z0 + 5 : z0 + 2, up ? -1 : 1, 2, L); }
    for (let L = Lb; L <= Lt; L++) if (L < Lt + 1) { sign('STAIRS ' + label, x0 + 2.5, lvY(L) + 3.2, z0 - .5, 0, -1); /* over the door, on the wall above it */ } };
  // lift shaft: doors on every level facing (nx, nz), the car long gone: an empty shaft with a service ladder down the back
  const lift = (x, z, w, nx, nz, Lb, Lt) => { const yb = lvY(Lb), yt = lvY(Lt) + 2;
    for (let y = yb + 1; y <= yt; y++) for (let k = 0; k < w; k++) for (let d = 0; d < 2; d++) { const cx = nz ? x + k : x - nx * d, cz = nz ? z - nz * d : z + k; set(cx, y, cz, 0); }
    for (let L = Lb; L <= Lt - 1; L++) { const y0 = lvY(L); for (let k = 0; k < w; k++) { const cx = nz ? x + k : x + nx, cz = nz ? z + nz : z + k; const jam = L === 1 && k === 0 && chance(.6);
      set(cx, y0 + 1, cz, jam ? 'elevatorJam' : 'elevator'); set(cx, y0 + 2, cz, jam ? 'elevatorJamTop' : 'elevatorTop'); } }
    for (let y = yb + 1; y <= yt; y++) { const cx = nz ? x : x - nx, cz = nz ? z - nz : z; set(cx, y, cz, 'ladder', nz > 0 ? 0 : nz < 0 ? 2 : nx > 0 ? 1 : 3); } };

  // ---------------------------------------------------------------- the wings ----------------------------------------------------------------
  const TOWER = { x0: 120, z0: 80, x1: 167, z1: 111 }, ORIG = { x0: 64, z0: 56, x1: 95, z1: 103 }, LOBBY = { x0: 100, z0: 48, x1: 123, z1: 67 };
  const ER = { x0: 124, z0: 48, x1: 171, z1: 79 }, SURG = { x0: 96, z0: 112, x1: 127, z1: 143 }, SERV = { x0: 128, z0: 112, x1: 159, z1: 135 }, CAF = { x0: 96, z0: 100, x1: 119, z1: 111 };
  // excavate the basements first (tower and service wing, two levels under the tower, one under the service wing)
  fill(TOWER.x0, lvY(-2), TOWER.z0, TOWER.x1, G, TOWER.z1, 0); fill(SERV.x0, lvY(-1), SERV.z0, SERV.x1, G, SERV.z1, 0);
  wing({ ...TOWER, Lb: -2, Lt: 5, skin: 'precast', floors: { 0: 'terrazzo', 2: 'vinylWhite', 3: 'vinylWhite', 4: 'vinylWhite' } });
  wing({ ...ORIG, Lt: 3, skin: 'brick', floors: { 0: 'terrazzo', 1: 'planks', 2: 'vinylFleck' } });
  wing({ ...SURG, Lt: 3, skin: 'precast', floors: { 0: 'vinylWhite', 1: 'vinylFleck', 2: 'vinylWhite' } });
  wing({ ...ER, Lt: 1, skin: 'precast', floor: 'rubberFloor' });
  wing({ ...SERV, Lb: -1, Lt: 2, skin: 'metal', floor: 'sealedConcrete' });
  wing({ ...CAF, Lt: 1, skin: 'glass', floor: 'terrazzo' });
  // lobby: double height glass box; the upper floor is only a balcony along the back
  wing({ ...LOBBY, Lt: 2, skin: 'glass', floor: 'terrazzo' }); fill(LOBBY.x0 + 1, lvY(1), LOBBY.z0 + 1, LOBBY.x1 - 1, lvY(1), LOBBY.z1 - 6, 0);
  for (let x = LOBBY.x0 + 1; x < LOBBY.x1; x++) if (x < 109 || x > 114) set(x, lvY(1) + 1, LOBBY.z1 - 5, 'glassRail', 0);
  // connectors: lobby to the old wing along the north side of the courtyard, the main corridor from the lobby to the tower
  const LINK = { x0: 96, z0: 64, x1: 99, z1: 71 }, CORR = { x0: 96, z0: 68, x1: 123, z1: 71 }, SPINE = { x0: 120, z0: 68, x1: 123, z1: 79 };
  for (const C of [LINK, CORR, SPINE]) wing({ ...C, Lt: 1, skin: 'precast', floor: 'terrazzo' });
  // open the shared walls between joined boxes (ground floor unless said)
  const hole = (x0, z0, x1, z1, L, h = 3) => fill(x0, lvY(L) + 1, z0, x1, lvY(L) + h, z1, 0);
  // interiors of the connectors are clear; their joins
  clearIn(LINK.x0 + 1, LINK.z0 + 1, LINK.x1 - 1, LINK.z1 - 1, 0); clearIn(CORR.x0 + 1, CORR.z0 + 1, CORR.x1 - 1, CORR.z1 - 1, 0); clearIn(SPINE.x0 + 1, SPINE.z0 + 1, SPINE.x1 - 1, SPINE.z1 - 1, 0);
  hole(97, 68, 98, 68, 0); hole(97, 71, 99, 71, 0, 0); hole(96, 69, 96, 70, 0); hole(95, 69, 95, 70, 0); // link <-> corridor <-> old wing
  hole(97, 67, 98, 67, 0); hole(97, 64, 98, 64, 0); hole(96, 65, 96, 66, 0); hole(99, 65, 99, 66, 0); hole(100, 65, 100, 66, 0); // link <-> lobby
  hole(110, 67, 113, 68, 0); // lobby -> corridor
  hole(120, 69, 120, 70, 0); hole(121, 71, 122, 71, 0); hole(123, 69, 123, 70, 0); hole(124, 69, 124, 70, 0); // corridor <-> spine <-> ER side door
  hole(121, 79, 122, 80, 0); // spine -> tower
  hole(121, 111, 122, 112, 0); hole(121, 111, 122, 112, 1); hole(121, 111, 122, 112, 2); // tower -> surgical wing, three floors
  hole(108, 111, 109, 112, 0); // cafeteria -> surgical wing
  hole(129, 111, 130, 112, 0); hole(150, 111, 151, 112, 0); hole(129, 111, 130, 112, -1); // tower -> service wing (ground, basement)
  hole(120, 103, 120, 104, 0); // tower -> cafeteria
  fill(TOWER.x0 + 1, lvY(-1), SERV.z0, TOWER.x1 - 1, lvY(-1), SERV.z0, 'sealedConcrete');

  // ---------------------------------------------------------------- shared room fittings ----------------------------------------------------------------
  const y1 = L => lvY(L) + 1; // walking level of floor L
  // a room's walls get a sign beside the door, a dead light in the middle of the ceiling and a smoke detector
  const rooms = [], corridors = []; // every dressed room and corridor, for the life pass at the end
  const roomKit = (x0, z0, x1, z1, L, o = {}) => { const cx = (x0 + x1 + 1) / 2, cz = (z0 + z1 + 1) / 2, top = lvY(L) + 3; rooms.push({ x0, z0, x1, z1, L });
    if (o.ceil !== false) ceiling(x0, z0, x1, z1, L, o.miss ?? .05);
    if (o.light !== false) light(o.lamp || 'panel', Math.round(cx * 2) / 2, top, Math.round(cz * 2) / 2, 0);
    if (o.det !== false && chance(.7)) deco('smokedet', cx + .8, top - .06, cz - .4, 0); };
  // corridor dressing: dead tube lights every 6 m, wall handrails, a few gurneys and wheelchairs pushed against the walls, floor dirt
  const corridorKit = (x0, z0, x1, z1, L, o = {}) => { const top = lvY(L) + 3, alongX = x1 - x0 >= z1 - z0; corridors.push({ x0, z0, x1, z1, L, alongX });
    ceiling(x0, z0, x1, z1, L, o.miss ?? .07);
    if (alongX) { for (let x = x0 + 2; x < x1; x += 6) light('panel', x + .5, top, (z0 + z1 + 1) / 2, 0); } else { for (let z = z0 + 2; z < z1; z += 6) light('panel', (x0 + x1 + 1) / 2, top, z + .5, PI / 2); }
    const n = Math.floor((alongX ? x1 - x0 : z1 - z0) / 9); for (let i = 0; i < n; i++) { if (!chance(o.clutter ?? .5)) continue;
      const t = pick(['gurney', 'wheelchair', 'linencart', 'medcart', 'gurney']), k = (alongX ? x0 : z0) + 2 + Math.floor(R() * Math.max(1, (alongX ? x1 - x0 : z1 - z0) - 4));
      const x = alongX ? k : (chance(.5) ? x0 : x1), z = alongX ? (chance(.5) ? z0 : z1) : k; furn(t, x, y1(L), z, alongX ? 0 : PI / 2, { cond: pick([2, 3, 3]), v: t === 'wheelchair' ? pick([0, 0, 1, 2]) : undefined }); }
    for (let i = 0; i < 3; i++) { const x = x0 + R() * (x1 - x0 + 1), z = z0 + R() * (z1 - z0 + 1); decal(pick(['dirt', 'scuff', 'papers', 'wheeltrack', 'dustprints']), x, y1(L) + .01, z, 1.6, 1.6, R() * 6, { floor: true }); } };
  // patient room in a row: (rx0..rx0+4) x (zA..zB), the corridor on side cs (+1 = south / larger z). Bathroom in the corner by the corridor.
  // Returns the room with its door and the free floor cells for the bed etc.
  const patientRoom = (rx0, zA, zB, cs, L, num, o = {}) => { const zc = cs > 0 ? zB : zA, zf = cs > 0 ? zA : zB, cd = cs; // zc: row next to the corridor, zf: row by the window
    // bathroom: x rx0..rx0+1, the three rows nearest the corridor; partition on rx0+2 and across the row beyond it
    if (o.bath !== false) { for (let i = 0; i < 3; i++) part(rx0 + 2, zc - cd * i, rx0 + 2, zc - cd * i, L, 'partCream'); part(rx0, zc - cd * 3, rx0 + 2, zc - cd * 3, L, 'partCream');
      door(rx0 + 2, y1(L), zc - cd, 'x', -1, 'ward', chance(.6) ? 'open' : 'closed'); furn('toilet', rx0, y1(L), zc, cd > 0 ? PI : 0); furn('vanity', rx0 + 1, y1(L), zc, cd > 0 ? PI : 0); wallProp('grabrail', rx0 + .5, y1(L) + .8, zc + (cd > 0 ? .5 : -.5) + .5 * cd, 0, -cd); }
    const d = door(rx0 + 4, y1(L), zc + cd, 'z', -cd, 'ward', o.door || pick(['closed', 'open', 'open', 'open']), { num, locked: o.locked });
    wallProp('roomplate', rx0 + 3.6, y1(L) + 1.4, zc + cd + .5 + .5 * cd, 0, cd, { text: String(num) });
    const R0 = { x0: rx0, x1: rx0 + 4, zA, zB, zf, zc, cd, L, num, door: d, bedX: rx0 + 3 };
    roomKit(rx0, Math.min(zA, zB), rx0 + 4, Math.max(zA, zB), L, { lamp: 'panel' });
    return R0; };
  // standard furnishing of a patient room: bed head to the window, cabinet, chair, monitor on the wall, curtain
  const furnishPatient = (rm, o = {}) => { const { L, zf, cd, bedX, x0 } = rm, y = y1(L);
    const bed = furn('hospbed', bedX, y, cd > 0 ? zf : zf - 1, cd > 0 ? -PI / 2 : PI / 2, // headboard to the window (the model's head is at its -x end)
      { v: o.bedV ?? pick([0, 1, 2, 2, 4]), cond: o.cond ?? pick([2, 2, 3]) });
    furn('bedcab', bedX + 1, y, zf, cd > 0 ? PI : 0, { cond: 2 }); if (o.chair !== false) furn('vchair', x0, y, zf, cd > 0 ? PI / 2 : -PI / 2, { cond: pick([2, 3]) });
    wallProp('headwall', bedX + .5, y + 1, zf + (cd > 0 ? 0 : 1), 0, cd); if (chance(.6)) wallProp('vitals', bedX + 1.3, y + 1.4, zf + (cd > 0 ? 0 : 1), 0, cd);
    if (chance(.5)) deco('curtain', bedX - .3, y, zf + cd * 1.2, PI / 2); return bed; };

  // ---------------------------------------------------------------- the patient tower ----------------------------------------------------------------
  // the same skeleton on every floor: rooms along the north and south faces, a corridor ring, a core in the middle with two stairs,
  // two lifts, the nurses' station and staff rooms, and a short east corridor to the fire escape between the east corner rooms.
  const T = TOWER, NZ = [81, 86], SZr = [105, 110], NC = [88, 90], SC = [101, 103];
  const towerSkeleton = (L, o = {}) => { const cp = o.corr || 'partRail', rp = o.room || 'partCream';
    clearIn(T.x0 + 1, T.z0 + 1, T.x1 - 1, T.z1 - 1, L);
    part(121, 87, 158, 87, L, cp); part(121, 104, 158, 104, L, cp); part(124, 91, 155, 91, L, cp); part(124, 100, 155, 100, L, cp); part(124, 92, 124, 99, L, cp); part(155, 92, 155, 99, L, cp);
    part(159, 81, 159, 94, L, cp); part(159, 97, 159, 110, L, cp); part(160, 94, 166, 94, L, rp); part(160, 97, 166, 97, L, rp); part(160, 87, 166, 87, L, rp); part(160, 104, 166, 104, L, rp);
    // core: stair A | lifts | station / rooms | stair B
    part(130, 92, 130, 99, L, 'partWhite'); part(135, 92, 135, 99, L, 'partWhite'); part(131, 94, 134, 94, L, 'partWhite'); part(149, 92, 149, 99, L, 'partWhite'); part(146, 92, 146, 99, L, rp); part(136, 95, 145, 95, L, rp);
    door2(127, y1(L), 91, 'z', 1, 'fire', pick(['open', 'closed'])); door2(152, y1(L), 100, 'z', -1, 'fire', pick(['open', 'closed', 'hanging']));
    door(147, y1(L), 91, 'z', 1, 'ward', 'closed'); door(132, y1(L), 100, 'z', -1, 'steel', 'closed'); door(140, y1(L), 100, 'z', -1, 'ward', 'open'); door(143, y1(L), 95, 'z', 1, 'ward', 'closed');
    // fire exit at the east end
    for (let dy = 1; dy <= 2; dy++) { set(167, lvY(L) + dy, 95, 0); set(167, lvY(L) + dy, 96, 0); } door2(167, y1(L), 95, 'x', 1, 'fire', 'closed', { state2: chance(.4) ? 'open' : 'closed' });
    corridorKit(121, 88, 158, 90, L, o); corridorKit(121, 101, 158, 103, L, o); corridorKit(121, 91, 123, 100, L, { clutter: .2 }); corridorKit(156, 91, 158, 100, L, { clutter: .2 }); corridorKit(160, 95, 166, 96, L, { clutter: 0 });
    wallProp('firealarm', 165.5, y1(L) + 1.2, 97, 0, -1); wallProp('extcab', 158.95, y1(L) + .9, 98.5, -1, 0);
    sign('EXIT >', 160.5, y1(L) + 2.3, 95.5, 0, 1);
    // the 3 m bays at the east ends of the room rows (x156-158) are lobbies off the cross corridor: the corner rooms open off them
    if (L !== 1) { door(157, y1(L), 87, 'z', -1, 'ward', 'open'); door(157, y1(L), 104, 'z', 1, 'ward', 'open'); } };
  // rows of rooms along x: cuts the row into rooms of the given widths with partitions between, returns [x0, x1] per room
  const rowCuts = (x0, widths, zA, zB, L, n = 'partCream') => { const out = []; let x = x0; widths.forEach((w, i) => { out.push([x, x + w - 1]); x += w; if (i < widths.length - 1) { part(x, zA, x, zB, L, n); x++; } }); return out; };
  // both tower stairs and the two lifts run the full height; stair A also climbs to the roof, both go down to basement 2
  stairCore(125, 92, -2, 5, 'A'); stairCore(150, 92, -2, 4, 'B'); lift(131, 92, 2, 0, -1, -2, 5); lift(133, 92, 2, 0, -1, -2, 5);

  // ---- floor 2 (L1): the opening ward. Rooms 207-222, Room 214 is the east room with the morning sun. ----
  { const L = 1, y = y1(L); towerSkeleton(L, { clutter: .35 });
    const north = rowCuts(121, [5, 5, 5, 5, 5, 5, 3], 81, 86, L), south = rowCuts(121, [5, 5, 5, 5, 5, 5, 3], 105, 110, L);
    // north row west to east: 207 common room (double), 208-212; south row east to west: 217-222
    const nNum = [206, 207, 208, 209, 210, 211], sNum = [222, 221, 220, 219, 218, 217];
    const rooms = {};
    north.forEach(([a, b], i) => { if (i === 6) { door(a + 1, y, 87, 'z', -1, 'ward', 'closed'); sign('LINEN', a + 1.5, y + 2.2, 87.5, 0, 1); return; }
      rooms[nNum[i] + 1] = patientRoom(a, 81, 86, 1, L, nNum[i] + 1); });
    south.forEach(([a, b], i) => { if (i === 6) { door(a + 1, y, 104, 'z', 1, 'steel', 'closed'); sign('JANITOR', a + 1.5, y + 2.2, 103.5, 0, -1); return; }
      rooms[sNum[i]] = patientRoom(a, 105, 110, -1, L, sNum[i]); });
    // east corner rooms: 213 (north), 214 (the player), 215, 216 (south). 7 x 6, door on the cross corridor, bathroom by the door.
    const eastRoom = (zA, zB, num, o = {}) => { const zd = zA + 4; // door near the south end of the west wall
      part(162, zA, 162, zA + 2, L, 'partCream'); part(160, zA + 3, 162, zA + 3, L, 'partCream'); door(162, y, zA + 1, 'x', -1, 'ward', o.bathDoor || 'open');
      furn('toilet', 160, y, zA, PI); furn('vanity', 161, y, zA, PI); wallProp('grabrail', 160.5, y + .8, zA + .04, 0, 1);
      const d = door(159, y, zd, 'x', 1, 'ward', o.door || 'closed', { num, locked: o.locked }); wallProp('roomplate', 158.96, y + 1.4, zd - .4, -1, 0, { text: String(num) });
      roomKit(160, zA, 166, zB, L, { miss: o.miss ?? .04 }); return { zA, zB, num, door: d }; };
    rooms[213] = eastRoom(81, 86, 213, { door: 'closed' }); rooms[214] = eastRoom(88, 93, 214, { door: 'closed', miss: .12 }); rooms[215] = eastRoom(98, 103, 215, { door: 'closed' }); rooms[216] = eastRoom(105, 110, 216, { door: 'open', bathDoor: 'open' });
    // corridor signs
    sign('< 207-212', 140.5, y + 2.3, 87.96, 0, 1); sign('213-216 >', 156, y + 2.3, 93.5, 1, 0); sign('217-222 >', 140.5, y + 2.3, 103.96, 0, -1); sign('WARD A  2ND FLOOR', 123.04, y + 2.3, 95.5, 1, 0);
    wallProp('dirsign', 128.5, y + 1.6, 90.96, 0, -1, {}); wallProp('bboard', 138, y + 1.4, 90.96, 0, -1);

    // nurses' station: a counter facing the north corridor, the med room and staff room behind it
    { for (let x = 136; x <= 145; x++) for (let dy = 1; dy <= 3; dy++) set(x, lvY(L) + dy, 91, 0);
      for (let x = 137; x <= 144; x++) furn(x === 137 ? 'nscorner' : 'nstation', x, y, 92, PI, { cond: 2 });
      ceiling(136, 91, 145, 94, L, .1); light('panel', 140.5, lvY(L) + 3, 93, 0);
      deco('pcmonitor', 139.4, y + 1.05, 92.6, 0); deco('keyboard', 139.4, y + 1.05, 92.3, 0); deco('pcmonitor', 142.5, y + 1.05, 92.6, 0); deco('deskphone', 141.2, y + 1.05, 92.4, .3);
      deco('papers', 138.4, y + 1.05, 92.4, 1.1); deco('papers', 143.6, y + 1.05, 92.5, .2); deco('clipspill', 140.2, y + .02, 90.4, .7); deco('pchart', 144.3, y + 1.05, 92.5, .4);
      furn('ochair', 139, y, 93, 0); furn('ochair', 142, y, 94, .6, { cond: 3 }); furn('chartrack', 145, y, 94, 0); wallProp('whiteboard', 140.5, y + 1.3, 94.96, 0, -1); wallProp('bboard', 144, y + 1.3, 94.96, 0, -1);
      note(143.3, y + 1.05, 92.7, 'Shift handover, Ward A', 'Night shift to day shift.\n\nBeds 207-212 moved to the gym on 4. 215 restrained, DO NOT open without security. 216 the bathroom is flooding again, maintenance never came.\n\n214 - no change. Same as every day. Obs stable. Fluids hung 06:00.\nThe visitor came again last night after hours. I did not have the heart to send them out.\n\nLast convoy at 18:00. We are told to leave the ones who cannot be moved. I am not writing that down. - K.', 'pchart');
      // med room: locked drug cabinet (the antibiotics), crash cart, sharps
      door(138, y, 95, 'z', 1, 'ward', 'closed', { locked: true }); sign('MEDICATION ROOM', 138.5, y + 2.2, 94.96, 0, -1);
      furn('drugcab', 136, y, 99, 0, { locked: true }); furn('medshelf', 137, y, 99, 0); furn('crashcart', 139, y, 96, PI / 2, { v: 1 }); wallProp('sharps', 136.04, y + 1.2, 97, 1, 0); deco('pillspill', 138.5, y, 97.6, .4); roomKit(136, 96, 140, 99, L);
      // staff room
      sign('STAFF ONLY', 143.5, y + 2.2, 94.96, 0, -1); furn('table', 143, y, 97, 0); furn('chair', 142, y, 97, PI / 2); furn('chair', 144, y, 98, -PI / 2, { cond: 3 }); furn('fridge', 145, y, 99, PI); furn('couch', 141, y, 99, PI);
      deco('mealtray', 143.4, y + .8, 97.4, .5); deco('cellphone', 142.8, y + .8, 97.7, 2.2); deco('cards', 143.7, y + .8, 97.3, .2); roomKit(141, 96, 145, 99, L); }
    // supply room (by stair B), dirty utility behind the lifts
    furn('supplyshelf', 147, y, 92, PI); furn('supplyshelf', 148, y, 99, 0); deco('gloveboxes', 147.6, y, 96, 1); sign('CLEAN SUPPLY', 147.5, y + 2.2, 90.96, 0, -1); roomKit(147, 92, 148, 99, L);
    deco('hamper', 132, y, 97, 0); deco('biobin', 133.5, y, 98.5, 0, { v: 1 }); sign('DIRTY UTILITY', 132.5, y + 2.2, 100.96, 0, 1);

    // --- the rooms around 214, each with its own small story ---
    const P2 = rooms;
    // 207 patient common room: chairs, the TV, a jigsaw left half done
    { const r = P2[207]; for (const [dx, dz, a] of [[1, 0, 0], [3, 0, .3], [2, 1, PI]]) furn('vchair', r.x0 + dx, y, 81 + dz, a, { cond: 2 }); wallProp('walltv', r.x0 + 2.5, y + 2.1, 81.04, 0, 1); deco('books', r.x0 + 1.5, y, 82.5, .2); }
    // 208 stripped: everything with wheels or a plug taken, tape marks where the equipment stood
    { const r = P2[208]; furn('hospbed', r.bedX, y, 81, -PI / 2, { v: 2, cond: 3 }); decal('dustprints', r.x0 + 2, y + .01, 83, 2, 2, .3, { floor: true }); decal('scuff', r.x0 + 1, y + .01, 82, 1.5, 1.5, 1, { floor: true }); deco('wiring', r.bedX + .5, lvY(L) + 2.95, 81.4, 0); }
    // 209 packed to leave: bags on the bed, coat over the chair, slippers by the door, nobody came back for them
    { const r = P2[209]; furnishPatient(r, { bedV: 0 }); deco('evacbag', r.bedX + .5, y + .76, 81.6, .4); deco('pbag', r.bedX + .4, y + .78, 82.4, 1.2); deco('suitcase', r.x0 + 1, y, 82.8, .1); deco('slippers', r.x0 + 3.5, y, 85.5, .3); deco('glasses', r.bedX + 1.4, y + .83, 81.5, .8); }
    // 210 fought over: bed on its side, the cabinet tipped, the window cracked, scratches round the door
    { const r = P2[210]; furn('hospbed', r.bedX - 1, y, 82, 0.4, { v: 3, cond: 4, tilt: true }); furn('bedcab', r.x0 + 4, y, 81, 2.1, { cond: 4, tilt: true }); deco('wchairtip', r.x0 + 1, y, 82, 1); decal('scratches', r.x0 + 4.5, y + 1.2, 86.9, 1.2, 1.2, PI);
      decal('blood', r.x0 + 2.5, y + .01, 83.5, 1.4, 1.4, .6, { floor: true, age: 3 }); deco('papers', r.x0 + 2, y, 84, 2); }
    // 211 locked: someone's private stash of supplies, door locked from inside, key long gone
    { const r = P2[211]; doors[r.door].locked = true; doors[r.door].state = 'closed'; furn('supplyshelf', r.x0, y, 81, 0); furn('medshelf', r.x0 + 1, y, 81, 0); furn('medcrate', r.x0 + 3, y, 82, .2); furn('cardbox', r.x0 + 4, y, 81, 0); crates.push([r.x0 + 4, y, 83]); set(r.x0 + 4, y, 83, 'crate');
      deco('gloveboxes', r.x0 + .6, y, 83, .5); deco('masks', r.x0 + 2.2, y, 82.4, 1.2); }
    // 212 a survivor slept here after everyone left: bedroll, a camp stove, tins, days counted on the wall
    { const r = P2[212]; furn('hospbed', r.bedX, y, 81, -PI / 2, { v: 2 }); deco('bedroll', r.x0 + 1.2, y, 82.5, .3); deco('campstove', r.x0 + 1, y, 84.5, 0); deco('canpile', r.x0 + .9, y, 84.2, .7); deco('candles', r.bedX + 1.5, y + .8, 81.5, 0);
      decal('tally', r.x0 + .04, y + 1.4, 82.2, 1.2, .8, PI / 2); deco('firetin', r.x0 + 3.4, y, 84.6, 0); deco('evacbag', r.x0 + .6, y, 81.6, 1.6); }
    // 213 curtains drawn, the bed still made, very still: a body under a sheet
    { const r = P2[213]; furn('hospbed', 165, y, 83, PI, { v: 0, cond: 2 }); furn('bedcab', 165, y, 81, PI); deco('curtain', 163.6, y, 84.2, 0); deco('curtain', 165.4, y, 84.2, 0); deco('sheetbody', 166, y + .76, 83.5, PI, { v: 0 }); deco('dflowers', 165.5, y + .8, 81.5, 0); }
    // 215 the first infected: still in its restraints, the door shut with a chair under the handle and a warning sprayed on it
    { const r = P2[215]; doors[r.door].state = 'closed'; furn('hospbed', 165, y, 100, PI, { v: 3, cond: 3 }); deco('restraints', 166, y + .78, 100.5, PI); decal('blood', 163.5, y + .01, 102, 1.6, 1.6, 1.2, { floor: true, age: 4 }); decal('scratches', 159.96, y + 1.1, 101.4, 1, 1, PI / 2);
      decal('gr_dead', 158.96, y + 1.5, 102.4, 1.4, 1.4, -PI / 2); furn('vchair', 158, y, 102, -PI / 2, { cond: 3, tilt: true }); markers.push({ id: 'room215_infected', kind: 'infected', x: 164.5, y, z: 101.5, ry: -PI / 2, outfit: 'patient', zt: 'walker', n: 1 }); }
    // 216 flooded bathroom: the pipe burst, water across the floor and out under the door
    { const r = P2[216]; furnishPatient({ L, zf: 110, cd: -1, bedX: 164, x0: 160 }, { bedV: 1 }); deco('leak', 160.5, lvY(L) + 3, 106.5, 0); for (const [x, z, w] of [[160.6, 105.6, 2], [162, 107, 3.2], [158, 106.5, 2.4], [157.5, 104.5, 1.6]]) decal('wet', x, y + .01, z, w, w, R() * 3, { floor: true });
      decal('water', 160.04, y + 1.2, 106.2, 1.4, 1.6, PI / 2); decal('mold', 160.04, y + 2.4, 105.5, 1.2, 1, PI / 2); }
    // 217 a family stayed together: a cot pulled next to the bed, a child's drawings taped to the window, a toy car
    { const r = P2[217]; furnishPatient(r, { bedV: 0 }); furn('cot', r.x0, y, 109, 0, { cond: 2 }); deco('toycar', r.x0 + 1.6, y, 107.8, .8); decal('drawing', r.x0 + 2.5, y + 1.6, 110.96, .8, .8, PI); decal('drawing', r.x0 + 1.2, y + 1.7, 110.96, .7, .7, PI); deco('photoframe', r.bedX + 1.5, y + .8, 110.5, 2.8); deco('schoolbag', r.x0 + .5, y, 107.4, .4); }
    // 218 overflow treatment: two gurneys squeezed in beside the bed, triage tags, an IV pole each
    { const r = P2[218]; furnishPatient(r, { bedV: 4 }); furn('gurney', r.x0, y, 107, PI / 2, { v: 1 }); furn('ivstand', r.x0 + 2, y, 108, 0); deco('ttags', r.x0 + .5, y + .9, 107.5, .3); deco('medwaste', r.x0 + 1.5, y, 106.4, 1); deco('ivbag', r.bedX + .4, y + .8, 109.4, .6); }
    // 219 barricaded from the inside: bed and cabinet against the door, the window boarded, a note on the pillow
    { const r = P2[219]; doors[r.door].state = 'closed'; furn('barricade', r.x0 + 3, y, 105, 0); furn('hospbed', r.x0 + 3, y, 106, 0, { v: 2, cond: 3, tilt: true });
      for (let x = r.x0; x <= r.x0 + 4; x++) for (const dy of [2, 3]) if (get(x, lvY(L) + dy, 111).startsWith('win')) set(x, lvY(L) + dy, 111, 'boardedWindow', 0);
      note(r.x0 + 1.5, y + .02, 109.3, 'Torn from a notebook', "If you found this, I'm sorry, I couldn't wait any longer. The thing in 215 got loose on the night they left and I pushed everything I had against the door.\n\nThe stairs at the far end still go down. Not the lifts. Never the lifts.\n\nThere is someone asleep in 214. I looked in on them every morning. They never woke up. Somebody had been bringing flowers. I hope whoever it was comes back for them.") ; }

    // --- Room 214. Loneliness, not horror: neglect interrupted by somebody's continued care. ---
    { const zA = 88, zB = 93;
      // the bed with its head to the east window, foot toward the door: first thing you see when you sit up is the door, the chair and the flowers
      const bed = furn('hospbed', 165, y, 90, PI, { v: 4, cond: 1, id: 'player_bed' }); // head raised
      furn('bedcab', 165, y, 89, PI, { cond: 1, id: 'room214_cabinet' }); furn('vchair', 164, y, 91, -PI * .75, { cond: 1, id: 'room214_chair' }); // the chair pulled right up to the bed
furn('ivstand', 166, y, 91, 0, { cond: 2 }); furn('wardrobe', 164, y, 93, 0, { cond: 2 }); /* on the south wall, out of the wake-up view */
      wallProp('headwall', 166.96, y + 1, 90.5, -1, 0); wallProp('vitals', 166.96, y + 1.45, 91.6, -1, 0, { cond: 3 }); wallProp('callcord', 166.96, y + 1.2, 89.4, -1, 0);
      wallProp('whiteboard', 164.5, y + 1.3, 87.04, 0, 1, { text: 'ROOM 214|NURSE: K. ...|DR: OKAFOR|NIL BY MOUTH' }); decal('calendar', 161.2, y + 1.5, 93.96, .6, .8, PI);
      // on the cabinet: the flowers (fresh enough that someone came within the week), cards, the letter; on the table more cards
      deco('vase', 165.3, y + .78, 89.4, 0, { cond: 1 }); deco('cards', 165.7, y + .78, 89.6, .4, { cond: 1 }); deco('cards', 165.1, y + .78, 89.7, 1.7, { cond: 1 }); deco('dflowers', 166.6, y + 1.02, 92.8, 0, { cond: 2 });
      note(165.6, y + .79, 89.3, 'A letter, unsigned', "I don't know if you can hear any of this. The nurses said talking helps, so I talk. Now I write, because there are no nurses any more.\n\nThey moved everyone who could walk. They said you couldn't be moved. I said then I'm not moving either.\n\nI've been coming every morning. I change the water in the flowers and I wash your face and I tell you what the sky looks like. Today it's grey over the river.\n\nIf you wake up and I'm not here, it's because I went for food and something kept me. Don't come looking. Get out of the city. Find the radio.\n\nYou were always the stubborn one. So wake up.", 'letter', .3);
      deco('candles', 166.4, y + 1.02, 88.6, 0, { cond: 2 }); deco('balloons', 166.2, y, 92.3, 0, { v: 0 }); /* one get-well balloon still up, the others sagging */ deco('bottles', 166.5, y + 1.02, 93.2, 0); deco('sheet', 163.3, y, 91.9, .4);
      // a few ceiling tiles hang open over the room; the rest is clean. Wet ring over the door where the roof leaks.
      for (const [x, z] of [[161, 92], [164, 88]]) set(x, lvY(L) + 3, z, 'ceilGrid'); decal('ceilring', 162.5, lvY(L) + 2.98, 93, 1.2, 1.2, 0, { ceil: true });
      decal('dustprints', 162, y + .01, 92.4, 1.6, 1.2, .2, { floor: true }); // the visitor's footprints between the door and the chair, nothing else disturbed
      for (const o of decor) if (o.type === 'light' && o.x >= 160 && o.x <= 167 && o.z >= zA && o.z <= zB + 1 && o.y > y && o.y <= y + 4) o.cond = 2; // the room's own light still in its grid: no panel dangling into the wake-up view
      markers.push({ id: 'player_spawn', kind: 'player_spawn', x: 165.7, y: y + .8, z: 90.5, ry: PI / 2 - .2 }); // facing the door, the flowers on the cabinet at the right edge
      markers.push({ id: 'room214_story', kind: 'story', x: 166.4, y, z: 93.4, ry: 0, note: 'Room 214: the flowers, cards and unsigned letter. Loneliness, not horror.' }); }
    // the rest of the ward: ordinary rooms, lived in and left
    for (const n of [220, 221, 222]) if (P2[n]) furnishPatient(P2[n]);
    // the corridor outside 214: an abandoned linen cart, a dropped IV, the overflow beds the night shift left
    furn('gurney', 157, y, 88, PI / 2, { v: 1, cond: 3 }); deco('dropiv', 157.5, y, 92.5, .6); deco('clipspill', 156.6, y, 99, 2); furn('wheelchair', 158, y, 102, PI, { v: 1 }); }

  // ---- ground floor of the tower (L0): main lift lobby, pharmacy, outpatient clinics, the corridor from the lobby spine ----
  { const L = 0, y = y1(L); towerSkeleton(L, { corr: 'partCream', clutter: .6 });
    // north row: pharmacy (double), outpatient waiting, two exam rooms, records; south row: four clinics and the cafeteria door
    const north = rowCuts(121, [11, 5, 5, 5, 5, 5], 81, 86, L), south = rowCuts(121, [5, 5, 5, 5, 5, 5, 3], 105, 110, L);
    // the spine comes in at x 121-122 through the north wall: keep a passage through the pharmacy row
    part(123, 81, 123, 86, L, 'partCream'); fill(121, y, 81, 122, y + 2, 86, 0);
    const [ph0, ph1] = [124, 131]; part(124, 81, 124, 86, L, 'partWhite'); door(128, y, 87, 'z', -1, 'steel', 'closed', { locked: true }); sign('PHARMACY', 127.5, y + 2.3, 87.96, 0, 1);
    furn('pharmcounter', 126, y, 86, 0, { cond: 3 }); furn('pharmcounter', 129, y, 86, 0, { cond: 3 }); for (let x = 125; x <= 131; x += 2) furn('medshelf', x, y, 81, 0, { cond: 3 }); furn('drugcab', 131, y, 83, -PI / 2, { locked: true });
    deco('pillspill', 127.5, y, 84, 1); deco('pillspill', 130, y, 83.5, 2.2); decal('xcode', 128.5, y + 1.6, 87.04, 1.2, 1.2, 0); roomKit(124, 81, 131, 86, L);
    north.slice(1).forEach(([a, b], i) => { door(a + 3, y, 87, 'z', -1, 'ward', pick(['open', 'closed'])); sign(['OUTPATIENTS', 'EXAM 1', 'EXAM 2', 'RECORDS', 'CONSULT'][i], a + 2.5, y + 2.3, 87.96, 0, 1);
      if (i === 0) for (let k = 0; k < 2; k++) furn('waitrow', a + 1, y, 82 + k * 2, 0); else if (i < 3 || i === 4) { furn('examtable', a + 1, y, 82, 0, { cond: 2 }); furn('desk', a + 4, y, 81, PI); furn('ochair', a + 3, y, 82, PI); }
      else { furn('filing', a, y, 81, 0); furn('filing', a + 1, y, 81, 0); furn('filing', a + 2, y, 81, 0, { cond: 3 }); deco('papers', a + 2, y, 83, 1); }
      roomKit(a, 81, b, 86, L); });
    south.forEach(([a, b], i) => { if (i === 6) return; door(a + 3, y, 104, 'z', 1, 'ward', pick(['open', 'closed'])); sign('CLINIC ' + String.fromCharCode(65 + i), a + 2.5, y + 2.3, 103.96, 0, -1);
      furn('examtable', a + 1, y, 109, 0, { cond: pick([2, 3]) }); furn('desk', a + 4, y, 110, 0); wallProp('examlight', a + 1.5, y + 2.2, 110.96, 0, -1); roomKit(a, 105, b, 110, L); });
    // the east rooms on the ground floor are a staff entrance and security
    door(159, y, 84, 'x', 1, 'steel', 'closed'); sign('SECURITY', 158.96, y + 2.3, 84.5, -1, 0); furn('desk', 163, y, 82, PI); wallProp('cctvmon', 166.96, y + 1.4, 83, -1, 0); deco('deadscreen', 166.9, y + 1.4, 84.5, -PI / 2);
    door(159, y, 101, 'x', 1, 'ward', 'open'); sign('CHAPLAIN', 158.96, y + 2.3, 101.5, -1, 0); furn('vchair', 163, y, 100, 0); furn('vchair', 164, y, 100, 0); deco('candles', 165.5, y, 99.4, 0);
    door(159, y, 90, 'x', 1, 'ward', 'closed'); sign('STAFF ROOM', 158.96, y + 2.3, 90.5, -1, 0); furn('desk', 163, y, 92, 0); furn('ochair', 162, y, 91, 0); deco('papers', 164, y, 89.4, 0.7); roomKit(160, 88, 166, 93, L);
    door(159, y, 107, 'x', 1, 'steel', 'closed'); sign('STORE', 158.96, y + 2.3, 107.5, -1, 0); furn('medshelf', 161, y, 110, PI, { cond: 3 }); furn('medshelf', 163, y, 110, PI, { cond: 3 }); deco('papers', 164, y, 107, 2.1); roomKit(160, 105, 166, 110, L);
    sign('< MAIN ENTRANCE', 122.04, y + 2.3, 89.5, 1, 0); sign('LIFTS', 132.5, y + 2.3, 90.96, 0, -1); }

  // ---- floor 3 (L2): intensive care in the tower. Glass-fronted rooms, the central monitoring desk, the doors to theatres. ----
  { const L = 2, y = y1(L); towerSkeleton(L, { corr: 'partWhite', room: 'partWhite', clutter: .5 });
    const icu = (cuts, zA, zB, zc, side) => cuts.forEach(([a, b], i) => { if (b - a < 4) return; obs(a, zc, b, zc, L); for (let x = a + 3; x <= a + 4; x++) set(x, lvY(L) + 2, zc, 'drywallWhite');
      door(a + 3, y, zc, 'z', -side, 'slide', pick(['open', 'closed', 'open'])); set(a + 4, y, zc, 'partWhite'); set(a + 4, y + 1, zc, 'partWhite');
      furn('hospbed', a + 1, y, side > 0 ? zA : zB - 1, side > 0 ? -PI / 2 : PI / 2, { v: pick([0, 2, 3]) }); deco('icuboom', a + 1.5, lvY(L) + 3, (zA + zB) / 2, 0); furn('ivstand', a, y, side > 0 ? zA + 2 : zB - 2, 0);
      if (chance(.6)) deco('ventilator', a + 3, y, side > 0 ? zA + .6 : zB + .4, 0); if (chance(.4)) deco('pumptower', a + 3.5, y, (zA + zB) / 2, 0); roomKit(a, Math.min(zA, zB), b, Math.max(zA, zB), L, { lamp: 'surgical' }); });
    // corridor partition lines become glass, a sliding door in each
    icu(rowCuts(121, [5, 5, 5, 5, 5, 5, 3], 81, 86, L, 'partWhite'), 81, 86, 87, 1); icu(rowCuts(121, [5, 5, 5, 5, 5, 5, 3], 105, 110, L, 'partWhite'), 105, 110, 104, -1);
    for (let x = 136; x <= 145; x++) for (let dy = 1; dy <= 3; dy++) set(x, lvY(L) + dy, 91, 0); for (let x = 137; x <= 144; x++) furn(x === 137 ? 'nscorner' : 'nstation', x, y, 92, PI);
    for (let x = 138; x <= 143; x += 2) deco('deadscreen', x + .5, y + 1.05, 92.7, 0); sign('INTENSIVE CARE', 140.5, y + 2.4, 87.96, 0, 1); sign('< SURGERY', 123.04, y + 2.3, 104.5, 1, 0);
    for (const [zA, zB, n] of [[81, 86, 'ISOLATION 1'], [88, 93, 'ISOLATION 2'], [98, 103, 'SCRUB'], [105, 110, 'ICU OFFICE']]) { door(159, y, zA + 4, 'x', 1, n.startsWith('ISO') ? 'slide' : 'ward', 'closed', { locked: n.startsWith('ISO') && chance(.5) }); sign(n, 158.96, y + 2.3, zA + 4.5, -1, 0); roomKit(160, zA, 166, zB, L); }
    furn('hospbed', 165, y, 83, PI, { v: 3 }); deco('sheeting', 161, y, 85.5, 0); deco('hazsign', 158.96, y + 1.5, 85.5, -PI / 2, { v: 1 }); }

  // ---- floor 4 (L3): paediatrics (north), maternity (south), rehabilitation gym (east) ----
  { const L = 3, y = y1(L); towerSkeleton(L, { corr: 'partCream', clutter: .3 });
    rowCuts(121, [5, 5, 5, 5, 5, 5, 3], 81, 86, L).forEach(([a, b], i) => { if (i === 6) return; const r = patientRoom(a, 81, 86, 1, L, 401 + i); if (i === 0) { sign('PLAYROOM', a + 2.5, y + 2.3, 87.96, 0, 1); deco('toycar', a + 2, y, 82, .4); decal('drawing', a + 2, y + 1.4, 81.04, .9, .9, 0); return; }
      furn('cot', r.bedX, y, 81, PI / 2, { cond: 2 }); furn('vchair', a, y, 81, PI / 2); if (chance(.5)) deco('toycar', a + 1, y, 82.4, R() * 6); if (chance(.6)) decal('drawing', a + 1.5, y + 1.5, 81.04, .8, .8, 0); });
    rowCuts(121, [5, 5, 5, 5, 5, 5, 3], 105, 110, L).forEach(([a, b], i) => { if (i === 6) return; const r = patientRoom(a, 105, 110, -1, L, 420 + i); furnishPatient(r, { bedV: pick([0, 2]) }); if (chance(.6)) deco('cards', r.bedX + 1.4, y + .8, 110.4, R() * 3); if (chance(.5)) deco('dflowers', r.bedX + 1.6, y + .8, 110.6, 0); });
    sign('< PAEDIATRICS', 140.5, y + 2.3, 87.96, 0, 1); sign('MATERNITY >', 140.5, y + 2.3, 103.96, 0, -1); sign('REHABILITATION', 158.96, y + 2.3, 91, -1, 0);
    // rehab gym: the east corner rooms opened into one room on the north side
    fill(160, y, 87, 166, y + 2, 87, 0); door2(159, y, 83, 'x', 1, 'swing', 'open'); furn('wheelchair', 161, y, 89, 0, { v: 2 }); roomKit(160, 81, 166, 93, L);
    deco('parallelbars', 163.5, y, 84.5, 0, { v: 0 }); deco('treadmill', 165.3, y, 89.5, 0); deco('practicestairs', 162.5, y, 92.4, 0);
    // rehab gym dressing: wall bars, mats, a plinth, dumbbells, a bike, the mirror wall and the name painted up
    wallProp('wallbars', 160.04, y, 89.2, 1, 0); wallProp('wallbars', 160.04, y, 90.4, 1, 0, { v: 1 }); /* the north and east walls are windows */ deco('plinth', 161, y, 86.6, PI / 2, { v: 1 }); deco('gymmat', 164.4, y, 87, 0); deco('gymmat', 163.8, y, 82.3, 0, { v: 1 });
    deco('weightrack', 160.4, y, 92.5, PI / 2); deco('exbike', 164, y, 90.6, PI); decal('mirror', 160.04, y + 1.4, 87, 2.4, 1.6, PI / 2); wallProp('poster', 165.5, y + 1.4, 93.96, 0, -1, { v: 0 });
    deco('letters', 162.8, y + 2.5, 93.96, PI, { text: 'REHABILITATION', lh: .26, style: 'painted' });
    for (const [zA, n] of [[98, 'NURSERY'], [105, 'DELIVERY']]) { door(159, y, zA + 4, 'x', 1, 'swing', 'closed'); sign(n, 158.96, y + 2.3, zA + 4.5, -1, 0); roomKit(160, zA, 166, zA + 5, L); }
    // nursery: incubators and bassinets left in rows, one warmer; delivery: the bed, a warmer for the baby
    deco('incubator', 161.3, y, 99.1, 0); deco('incubator', 163.1, y, 99.1, 0, { v: 1 }); deco('babywarmer', 165.5, y, 99.6, -PI / 2, { v: 0 });
    for (const x of [161, 162.1, 163.2, 164.3]) deco('bassinet', x, y, 101.3, PI, { v: 0 }); deco('changetable', 162.2, y, 103.55, PI); deco('rocker', 165.2, y, 102.7, -2.3, { v: 0 });
    obs(159, 99, 159, 101, L); /* the viewing window from the corridor */ deco('letters', 163.2, y + 2.2, 103.96, PI, { text: 'NURSERY', lh: .3, style: 'painted' });
    wallProp('notice', 160.8, y + 1.5, 103.96, 0, -1, { text: 'BABIES TAKEN TO|ST MARYS 9/12', cond: 3 }); decal('drawing', 164.6, y + 1.6, 103.96, .7, .7, PI);
    // delivery: the bed under a surgical lamp, fetal monitor at the head, warmer and instrument stand, IV stand
    deco('birthbed', 163.5, y, 107.4, 0, { v: 0 }); light('surgical', 163.8, lvY(L) + 3, 107.4, 0); decor[decor.length - 1].cond = 2; /* hangs whole, not dangling into the bed */ deco('fetalmon', 162.2, y, 105.6, 0, { v: 0 }); /* birth bed below keeps its leg rests up */ deco('babywarmer', 165.4, y, 109.6, PI, { v: 0 }); deco('mayostand', 165.3, y, 105.8, 0);
    furn('ivstand', 161, y, 108, 0); wallProp('whiteboard', 160.04, y + 1.5, 106.5, 1, 0); decal('blood', 164.6, y + .01, 108.6, 1.1, .8, 1.2, { floor: true, age: 3 }); deco('letters', 163.5, y + 2.45, 105.04, 0, { text: 'LABOUR AND DELIVERY', lh: .2, style: 'painted' });
    obs(160, 97, 165, 97, L); }

  // ---- floor 5 (L4): administration and the restricted research rooms ----
  { const L = 4, y = y1(L); towerSkeleton(L, { corr: 'partWhite', room: 'partWhite', clutter: .15 });
    rowCuts(121, [5, 5, 5, 5, 5, 5, 3], 81, 86, L, 'partWhite').forEach(([a, b], i) => { if (i === 6) return; door(a + 3, y, 87, 'z', -1, 'ward', pick(['open', 'closed', 'closed'])); sign(['DIRECTOR', 'ADMIN 1', 'ADMIN 2', 'ADMIN 3', 'CONFERENCE', 'IT'][i], a + 2.5, y + 2.3, 87.96, 0, 1);
      furn('desk', a + 2, y, 82, 0, { cond: pick([2, 3]) }); furn('ochair', a + 2, y, 83, 0); furn('filing', a, y, 81, 0); if (i === 0) furn('bookshelf', a + 4, y, 81, 0); deco('papers', a + 1.5, y, 84, R() * 3); roomKit(a, 81, b, 86, L, { lamp: 'downlight' }); });
    rowCuts(121, [5, 5, 5, 5, 5, 5, 3], 105, 110, L, 'partWhite').forEach(([a, b], i) => { if (i === 6) return; const lab = i < 4; door(a + 3, y, 104, 'z', 1, lab ? 'steel' : 'ward', 'closed', { locked: lab && i > 1 }); sign(lab ? 'LAB ' + (i + 1) : ['RECORDS', 'OBSERVATION'][i - 4], a + 2.5, y + 2.3, 103.96, 0, -1);
      if (lab) { deco('labbench', a + 1.6, y, 110.55, PI, { v: i % 2 }); deco('hazsign', a + 3.6, y + 1.5, 104.96, PI, { v: 2 }); deco('fumehood', a + 4.6, y, 107.6, -PI / 2, { v: i % 2 }); deco('microscope', a + 1, y + .94, 110.1, 0, { v: i === 3 ? 1 : 0 }); deco('centrifuge', a + 2.1, y + .94, 110.2, 0, { v: i % 2 });
        deco('labstool', a + 1, y, 109.2, 0); deco('labstool', a + 2.2, y, 109.3, 0, { v: i === 2 ? 1 : 0 }); deco('biobin', a + .5, y, 106, 0); wallProp('poster', a + .04, y + 1.5, 108, 1, 0, { v: 1 }); if (i === 1) deco('instrspill', a + 2, y, 108, 1); } else furn('filing', a + 1, y, 110, 0); roomKit(a, 105, b, 110, L); });
    sign('RESTRICTED', 140.5, y + 2.3, 103.96, 0, -1); sign('ADMINISTRATION', 140.5, y + 2.3, 87.96, 0, 1);
    // the research wing was emptied on purpose: drawers out, files gone, one folder left behind in the records room
    note(143.5, y + .9, 108.5, 'Transfer authorisation (partly shredded)', 'ARK / RGH TRANSFER - PRIORITY 2\nPatient ID: 0214-████\nCondition: stable, non-responsive.\nAuthorised for transfer to [shredded]\nNote: subject shows NO reaction to\n[the rest of the page is shredded]', 'pchart');
    for (const [zA, n] of [[81, 'COMMAND CENTRE'], [88, 'SERVER ROOM'], [98, 'SECURITY CHECK'], [105, 'SAMPLE STORE']]) { door(159, y, zA + 4, 'x', 1, n === 'SAMPLE STORE' ? 'steel' : 'ward', 'closed', { locked: n !== 'COMMAND CENTRE' }); sign(n, 158.96, y + 2.3, zA + 4.5, -1, 0); roomKit(160, zA, 166, zA + 5, L); }
    furn('table', 162, y, 83, 0); furn('table', 163, y, 83, 0); decal('evacmap', 166.96, y + 1.4, 83, 1.2, .9, -PI / 2); for (let z = 89; z <= 92; z++) furn('mlocker', 166, y, z, -PI / 2, { cond: 3 }); }

  // ---- basements under the tower ----
  { const L = -1, y = y1(L); clearIn(T.x0 + 1, T.z0 + 1, T.x1 - 1, T.z1 - 1, L);
    // B1: corridor ring kept from the floors above (so the stairs and lifts line up), service rooms off it
    part(121, 87, 158, 87, L, 'concrete'); part(121, 104, 158, 104, L, 'concrete'); part(124, 91, 155, 91, L, 'concrete'); part(124, 100, 155, 100, L, 'concrete'); part(124, 92, 124, 99, L, 'concrete'); part(155, 92, 155, 99, L, 'concrete');
    part(130, 92, 130, 99, L, 'concrete'); part(135, 92, 135, 99, L, 'concrete'); part(149, 92, 149, 99, L, 'concrete');
    door2(127, y, 91, 'z', 1, 'fire', 'open'); door2(152, y, 100, 'z', -1, 'fire', 'closed');
    const b1Rooms = [['MORGUE', 121, 134, 81, 86, 'n'], ['MORTUARY OFFICE', 136, 140, 81, 86, 'n'], ['MAINTENANCE WORKSHOP', 142, 158, 81, 86, 'n'], ['LINEN STORE', 121, 129, 105, 110, 's'], ['GENERAL STORE', 131, 141, 105, 110, 's'], ['EMERGENCY SHELTER', 143, 158, 105, 110, 's'], ['TOOL STORE', 159, 166, 81, 93, 'e'], ['MEDICAL WASTE', 159, 166, 98, 110, 'e']];
    part(135, 81, 135, 86, L, 'concrete'); part(141, 81, 141, 86, L, 'concrete'); part(130, 105, 130, 110, L, 'concrete'); part(142, 105, 142, 110, L, 'concrete'); part(159, 81, 159, 110, L, 'concrete'); part(160, 94, 166, 94, L, 'concrete'); part(160, 97, 166, 97, L, 'concrete');
    for (let dy = 1; dy <= 2; dy++) for (const z of [95, 96]) set(159, lvY(L) + dy, z, 0);
    for (const [n, a, b, zA, zB, s] of b1Rooms) { const cx = Math.round((a + b) / 2); if (s === 'n') { door(cx, y, 87, 'z', -1, 'steel', 'closed'); sign(n, cx + .5, y + 2.3, 87.96, 0, 1); } else if (s === 's') { door(cx, y, 104, 'z', 1, 'steel', 'closed'); sign(n, cx + .5, y + 2.3, 103.96, 0, -1); } else { door(159, y, zA + 3, 'x', 1, 'steel', 'closed'); sign(n, 158.96, y + 2.3, zA + 3.5, -1, 0); }
      for (let x = a + 2; x <= b - 2; x += 6) light('tube', x + .5, lvY(L) + 3, (zA + zB + 1) / 2, 0); rooms.push({ x0: a, z0: zA, x1: b, z1: zB, L }); }
    for (let x = 122; x <= 133; x += 2) furn('morguefr', x, y, 81, 0, { v: pick([0, 0, 1, 2]) }); furn('autopsy', 126, y, 84, 0, { v: 1 }); deco('bodybag', 131.5, y, 84.5, .3); deco('bodybag', 132, y, 85.8, 1.4); wallProp('sanitizer', 121.04, y + 1.2, 85, 1, 0); set(128, lvY(L), 85, 'floorDrain');
    furn('desk', 138, y, 82, 0); furn('filing', 136, y, 81, 0); furn('workbench', 143, y, 81, 0); furn('workbench', 146, y, 81, 0); furn('workbench', 152, y, 81, 0); furn('shelfunit', 157, y, 81, 0); furn('shelfunit', 158, y, 82, -PI / 2); crates.push([150, y, 85]); set(150, y, 85, 'crate');
    for (let x = 121; x <= 128; x += 2) furn('supplyshelf', x, y, 110, PI); for (let x = 131; x <= 140; x += 2) furn('shelfunit', x, y, 110, PI); for (let x = 144; x <= 157; x += 3) furn('cot', x, y, 109, 0, { cond: 3 });
    deco('candles', 150.5, y, 107, 0); deco('canpile', 156, y, 106, 1); decal('tally', 158.9, y + 1.3, 107, 1, .8, -PI / 2); deco('wastebag', 162, y, 101, 0); deco('wastebag', 163.5, y, 102.5, 1.1); deco('biobin', 165, y, 99, 0, { v: 2 });
    // the middle of the core (between the lifts and the east stairs) is the old records archive
    door(141, y, 91, 'z', 1, 'steel', 'closed'); sign('RECORDS ARCHIVE', 141.5, y + 2.3, 90.96, 0, -1); for (let x = 137; x <= 147; x += 2) { furn('filing', x, y, 93, PI); furn('shelfunit', x, y, 98, 0); }
    deco('papers', 139.5, y, 95.5, .4); deco('papers', 144, y, 96.2, 2.3); light('tube', 141.5, lvY(L) + 3, 95.5, 0); roomKit(136, 92, 148, 99, L);
    corridorKit(121, 88, 158, 90, L, { miss: 1, clutter: .3 }); corridorKit(121, 101, 158, 103, L, { miss: 1, clutter: .3 });
    // basement corridor gets no ceiling tiles, just exposed slab and the ducts
    for (let x = 121; x <= 158; x++) for (const z of [88, 103]) set(x, lvY(L) + 3, z, 'ductRun'); for (let x = 121; x <= 158; x++) for (const z of [88, 89, 90, 101, 102, 103]) if (get(x, lvY(L) + 3, z).startsWith('ceil')) set(x, lvY(L) + 3, z, 0);
    // laundry under the service wing (B1), through from the tower
    const S = SERV; clearIn(S.x0 + 1, S.z0 + 1, S.x1 - 1, S.z1 - 1, L); sign('LAUNDRY', 129.5, y + 2.3, 111.96, 0, 1); rooms.push({ x0: S.x0 + 1, z0: S.z0 + 1, x1: S.x1 - 1, z1: S.z1 - 1, L });
    for (let x = 131; x <= 157; x += 2) { furn('washer', x, y, 114, 0, { cond: pick([2, 3]) }); furn('dryer', x, y, 117, PI, { cond: pick([2, 3]) }); } for (let x = 132; x <= 156; x += 4) furn('linencart', x, y, 124, 0, { cond: 3 });
    for (let x = 133; x <= 156; x += 6) light('tube', x + .5, lvY(L) + 3, 120, 0); stairCore(152, 126, -1, 2, 'C'); }
  { const L = -2, y = y1(L); clearIn(T.x0 + 1, T.z0 + 1, T.x1 - 1, T.z1 - 1, L);
    // B2: plant. Big open hall round the cores, generators, boiler, pumps, the battery room; the utility tunnel heads east under the town.
    part(124, 91, 155, 91, L, 'concrete'); part(124, 100, 155, 100, L, 'concrete'); part(124, 92, 124, 99, L, 'concrete'); part(155, 92, 155, 99, L, 'concrete'); part(130, 92, 130, 99, L, 'concrete'); part(135, 92, 135, 99, L, 'concrete'); part(149, 92, 149, 99, L, 'concrete');
    door2(127, y, 91, 'z', 1, 'steel', 'open'); door2(152, y, 100, 'z', -1, 'steel', 'hanging');
    for (const [x, z, t] of [[124, 83, 'generator'], [131, 83, 'generator'], [138, 83, 'boiler'], [146, 84, 'pumpset'], [150, 84, 'pumpset'], [128, 107, 'transformer'], [136, 107, 'bmspanel'], [145, 107, 'boiler']]) deco(t, x + .5, y, z + .5, 0, { cond: 3 });
    for (let x = 121; x <= 166; x++) { set(x, lvY(L) + 3, 88, 'pipeCopper' in Wd.B ? 'pipeCopper' : 'ductRun'); set(x, lvY(L) + 3, 103, 'ductLagged'); }
    sign('PLANT ROOM', 123.04, y + 2.3, 89.5, 1, 0); sign('BATTERY ROOM', 158.96, y + 2.3, 84.5, -1, 0); sign('UTILITY TUNNEL >', 166.96, y + 2.3, 94.5, -1, 0);
    for (let x = 123; x <= 165; x += 7) for (const z of [84, 96, 107]) if (!(z === 96 && x >= 150 && x <= 154)) light('tube', x + .5, lvY(L) + 3, z, 0); /* not in the stairwell */
    // the middle of the core is the switch room (main breakers, all thrown)
    door(141, y, 91, 'z', 1, 'steel', 'closed'); sign('SWITCH ROOM', 141.5, y + 2.3, 90.96, 0, -1); for (let x = 137; x <= 147; x += 3) deco('bmspanel', x + .5, y, 99.7, PI, { cond: 3 }); deco('papers', 140, y, 94, 1.1);
    // water has crept in: wet floor, standing water at the low east end
    for (let i = 0; i < 14; i++) decal('wet', 121 + R() * 45, y + .01, 81 + R() * 29, 1.5 + R() * 3, 1.5 + R() * 3, R() * 6, { floor: true });
    // utility tunnel: 3 m wide, east from the tower to the edge of the site, flooded at the far end
    for (let x = 167; x < SX; x++) { fill(x, lvY(L), 94, x, lvY(L), 97, 'sealedConcrete'); fill(x, lvY(L) + 1, 93, x, lvY(L) + 3, 98, 'concrete'); fill(x, lvY(L) + 1, 94, x, lvY(L) + 2, 97, 0); set(x, lvY(L) + 2, 94, 'ductRun'); if (x % 8 === 0) light('tube', x + .5, lvY(L) + 3, 95.5, 0); if (x > 212) fill(x, lvY(L) + 1, 94, x, lvY(L) + 1, 97, 'water'); }
    for (let dy = 1; dy <= 2; dy++) for (const z of [95, 96]) set(167, lvY(L) + dy, z, 0); door(167, y, 95, 'x', 1, 'steel', 'open'); }

  // ---- roof: stair A climbs into a small roof house; helipad on the east half; plant and antennas ----
  { const L = 5, y = lvY(L) + 1;
    fill(124, y, 91, 130, y + 2, 100, 'precastWhite'); fill(125, y, 92, 129, y + 2, 99, 0); fill(124, y + 3, 91, 130, y + 3, 100, 'roofGravel'); for (let dy = 0; dy <= 1; dy++) set(127, y + dy, 100, 0); door(127, y, 100, 'z', 1, 'steel', chance(.5) ? 'open' : 'hanging');
    fill(131, y, 91, 136, y + 3, 94, 'precastWhite'); // lift motor room over the shafts
    fill(144, lvY(L), 84, 163, lvY(L), 107, 'concrete'); decal('helipad', 153.5, y + .01, 95.5, 16, 16, 0, { floor: true });
    for (let x = 143; x <= 164; x++) for (const z of [83, 108]) set(x, y, z, 'safetyRail', z === 83 ? 0 : 2); for (let z = 84; z <= 107; z++) for (const x of [143, 164]) if (!(x === 143 && z >= 94 && z <= 97)) set(x, y, z, 'safetyRail', x === 143 ? 3 : 1);
    for (const [x, z] of [[123, 84], [123, 106], [137, 106], [137, 84]]) deco('roof', x, y, z, 0); deco('antenna', 131.5, y + 4, 92.5, 0); deco('antenna', 134.5, y + 4, 93.2, .6);
    deco('evacbag', 146, y, 96, .4); deco('foldtable', 145.5, y, 99, 1.57); note(145.6, y + .8, 99.2, 'Clipboard, rain-swollen', 'HELI EVAC - ROOF PAD\nBird 1 06:40  - 4 pts  DONE\nBird 2 08:15  - 4 pts  DONE\nBird 3 10:00  - 4 pts\nBird 4 12:00  - staff\n\n(Bird 3 and 4 have no tick. Underneath, in pencil: "Still waiting. Still waiting. They are not coming.")', 'pchart');
    wallProp('psign', 143.04, y + .8, 92, 1, 0, { text: 'HELIPAD - AUTHORISED STAFF ONLY' });
    for (const W2 of [ORIG, SURG, SERV, ER]) { const yy = lvY(W2 === ORIG || W2 === SURG ? 3 : W2 === SERV ? 2 : 1) + 1; deco('roof', W2.x0 + 6, yy, W2.z0 + 6, 0); if (W2.x1 - W2.x0 > 30) deco('roof', W2.x1 - 7, yy, W2.z1 - 7, 1.57); } }

  // ---- fire escape down the east face of the tower: landings at every floor outside the exit doors ----
  // Each floor: a 3 x 8 m grating landing outside the exit doors (z95-96), pipe railing round the outside. Between floors one straight
  // flight in the outer lane (x170), climbing toward +z from z92 to z95, through a hole in the landing above; the same lane every floor,
  // so you walk back along the landing to the head of the next flight. The ground landing sits on the pavement.
  for (let L = 4; L >= 0; L--) { const y0 = lvY(L);
    fill(168, y0, 91, 170, y0, 98, 'grateSlab', 4); // top half: walk level = floor level
    // rails sit on the cell edge that touches the landing: the side run on the west edge of x171, the ends on the south edge of z90 / north edge of z99, so they meet at the corners
    for (let z = 91; z <= 98; z++) set(171, y0 + 1, z, 'rustRail', 1); for (let x = 168; x <= 170; x++) { set(x, y0 + 1, 90, 'rustRail', 2); set(x, y0 + 1, 99, 'rustRail', 0); }
    if (L === 0) continue;
    for (let z = 93; z <= 95; z++) set(170, y0, z, 0); // the hole the flight goes down through
    for (let i = 0; i < 4; i++) { const y = y0 - i, z = 95 - i; set(170, y, z, 'grateStair', 2); if (i) set(171, y, z, 'rustRailStair', 1); } // flight with its sloped outer handrail (the top step is under the landing rail)
    for (let z = 93; z <= 95; z++) set(169, y0 + 1, z, 'rustRail', 3); } // guard rail along the hole; you reach the flight head from z96 in the outer lane

  // ---------------------------------------------------------------- the old brick wing (1950s) ----------------------------------------------------------------
  { const O = ORIG;
    // ground floor: admissions, records, the chapel, outpatient rooms either side of a central corridor running north-south
    for (const L of [0, 2]) { const y = y1(L); clearIn(O.x0 + 1, O.z0 + 1, O.x1 - 1, O.z1 - 1, L); part(78, 57, 78, 102, L, 'partCream'); part(82, 57, 82, 102, L, 'partCream');
      const cutsW = [], cutsE = []; let z = 57; for (const w of [7, 7, 7, 6, 6, 8]) { cutsW.push([z, z + w - 1]); z += w; if (z < 102) { part(65, z, 77, z, L, 'partCream'); } z++; }
      z = 57; for (const w of (L === 0 ? [15, 7, 7, 7, 8] : [7, 7, 7, 7, 7, 8])) { cutsE.push([z, z + w - 1]); z += w; if (z < 102) part(83, z, 94, z, L, 'partCream'); z++; }
      const namesW = L === 0 ? ['ADMISSIONS', 'INTERVIEW 1', 'INTERVIEW 2', 'RECORDS', 'X-RAY (OLD)', 'STAIRS'] : ['FINANCE', 'HUMAN RESOURCES', 'MEDICAL STAFF', 'BOARD ROOM', 'ARCHIVE', 'STAIRS'];
      const namesE = L === 0 ? ['CHAPEL', 'CLINIC 1', 'CLINIC 2', 'CLINIC 3', 'WAITING'] : ['OFFICE 1', 'OFFICE 2', 'OFFICE 3', 'OFFICE 4', 'OFFICE 5', 'STORE'];
      cutsW.forEach(([a, b], i) => { if (namesW[i] === 'STAIRS') { door(78, y, a + 3, 'x', -1, 'fire', 'open'); sign('STAIRS W', 78.96, y + 2.3, a + 3.5, 1, 0); return; } door(78, y, a + 3, 'x', -1, 'wood', pick(['closed', 'open']), {}); sign(namesW[i], 78.96, y + 2.3, a + 3.5, 1, 0); roomKit(65, a, 77, b, L, { lamp: 'pendant' });
        if (L === 2 || i < 3) { furn('desk', 70, y, a + 2, PI / 2); furn('ochair', 71, y, a + 2, -PI / 2); furn('filing', 65, y, a, 0); if (chance(.6)) deco('papers', 69, y, a + 4, R() * 3); } else { for (let k = 0; k < 4; k++) furn('filing', 65 + k * 2, y, b, PI); } });
      cutsE.forEach(([a, b], i) => { door(82, y, a + 3, 'x', 1, 'wood', pick(['closed', 'open']), {}); sign(namesE[i], 81.04, y + 2.3, a + 3.5, -1, 0); roomKit(83, a, 94, b, L, { lamp: 'pendant' });
        if (L === 0 && i === 0) { /* the chapel (x83-94, z57-71): congregation faces east to the altar under the windows. Used for services until the end, then a shelter,
             then where people laid out their dead beneath a wall of photos. Dressed here; the life pass skips it (rm.chapel). */
          rooms[rooms.length - 1].chapel = 1; const fl = lvY(L), AZ = 64.3;
          for (let x = 83; x <= 94; x++) for (let zz = a; zz <= b; zz++) set(x, fl, zz, (x >= 91 && zz >= 59 && zz <= 69) || (x <= 90 && zz >= 63 && zz <= 65) ? 'carpet' : 'planks');
          [84.4, 85.8, 87.2, 88.6, 90].forEach((x, row) => { for (const zc of [59.55, 62.05, 66.55, 69.05]) { const off = row === 3 && zc > 69; deco('pew', x + (off ? .15 : 0), y, zc, PI / 2 + (off ? .35 : 0), { v: off || chance(.25) ? 1 : 0 }); } });
          deco('altar', 93.4, y, AZ, -PI / 2, { v: 0 }); deco('standcross', 94.45, y, AZ, -PI / 2); deco('candles', 93.3, y + 1, AZ - .55, 0); deco('candles', 93.5, y + 1, AZ + .6, 0); deco('dflowers', 93.4, y + 1, AZ + .25, 0);
          deco('candlestand', 93.6, y, 62.6, 0); deco('candlestand', 93.6, y, 66.6, 0, { v: 1 }); deco('altarrail', 91.6, y, 62.2, -PI / 2); deco('altarrail', 91.6, y, 66.4, -PI / 2, { v: 1 });
          deco('lectern', 92.4, y, 60.2, -PI / 2); deco('organ', 93.3, y, 57.65, 0); deco('chbanner', 94.4, y, 58.5, -PI / 2); deco('chbanner', 94.4, y, 70.3, -PI / 2, { v: 1 });
          deco('flowerstand', 94.5, y, 61.1, 0); deco('flowerstand', 94.5, y, 67.7, 0, { v: 1 }); deco('bookstand', 92.1, y, 69.6, -PI / 2); deco('votive', 91, y, 71.4, PI, { v: 1 }); deco('memorial', 93.6, y, 70.9, -PI / 2);
          for (const zz of [a + 3, a + 11]) wallProp('stainedglass', 94.96, y + .9, zz, -1, 0, { v: zz > a + 5 ? 1 : 0 });
          deco('hymnshelf', 83.4, y, 58, PI / 2); deco('offerbox', 83.5, y, 61.6, PI / 2, { v: 1 }); wallProp('hymnboard', 93, y + 1.4, 71.96, 0, -1);
          wallProp('prayerboard', 83.04, y + 1, a + 6.5, 1, 0); deco('letters', 83.04, y + 2.35, a + 9, PI / 2, { text: 'CHAPEL', lh: .3, style: 'bronze' }); wallProp('notice', 83.04, y + 1.4, a + 8.6, 1, 0, { text: 'PRAY FOR US', cond: 3 });
          // after: the dead laid out under a memorial wall, candles at their heads; survivors sleeping in the north aisle
          wallProp('photowall', 86.5, y + .95, 71.96, 0, -1); for (const x of [84.4, 86.3, 88.2]) { deco('sheetbody', x, y, 71.1, PI / 2, { v: x > 86 && x < 87 ? 1 : 0 }); deco('candles', x + 1, y, 71.7, 0); }
          deco('dflowers', 85.3, y, 70.55, .4); deco('photoframe', 87.3, y, 70.6, 2.8); deco('candles', 90.2, y, 70.9, 0);
          deco('bedroll', 85.4, y, 57.55, PI / 2); deco('bedroll', 87.6, y, 57.6, PI / 2 + .2); deco('evacbag', 84.2, y, 57.5, .5); deco('canpile', 89.3, y, 57.5, 0); deco('candles', 86.5, y, 57.4, 0);
          deco('papers', 86.6, y, 64.1, 1.1); deco('papers', 89.4, y, 60.9, 2.6); deco('pigeons', 92.6, y, 58.9, 0); deco('leafpile', 94.4, y, 68.9, 0);
          // graffiti: anger, doubt and what faith was left
          decal('gr_nogod', 83.02, y + 1.75, 69.3, 1.9, 1.05, PI / 2); decal('gr_still', 83.02, y + .75, 69.9, .9, .5, PI / 2); decal('gr_risen', 83.02, y + 1.6, 58.3, 1.4, .8, PI / 2);
          decal('gr_prayed', 84.5, y + 1.95, 71.98, 1.6, .9, PI); decal('gr_where', 89.3, y + 1.7, 71.98, 1.6, .9, PI); decal('gr_john', 91, y + 2.35, 71.98, 1.1, .45, PI); decal('gr_amen', 88.5, y + .7, 71.98, .7, .4, PI);
          decal('gr_repent', 81.98, y + 1.5, 58.3, 1.3, 1.05, -PI / 2); decal('gr_heaven', 81.98, y + 1.6, 62.6, 1.4, .8, -PI / 2); decal('gr_notyou', 81.98, y + .7, 63.4, .9, .5, -PI / 2); }
        else if (L === 0 && i < 4) { furn('examtable', 90, y, a + 2, 0); furn('desk', 84, y, a + 1, 0); } else if (L === 0) { for (let r = 0; r < 3; r++) furn('waitrow', 87, y, a + 1 + r * 2, 0); } else { furn('desk', 89, y, a + 2, PI / 2); furn('ochair', 88, y, a + 2, PI / 2); } });
      corridorKit(79, 57, 81, 102, L, { clutter: L === 0 ? .6 : .3 }); }
    // floor 2 of the old wing: one long Nightingale ward, closed for years, reopened as the overflow ward when the beds ran out.
    // Rows of cots and camp beds, plastic sheeting for walls, triage tags, the evacuation never got this far.
    { const L = 1, y = y1(L); clearIn(O.x0 + 1, O.z0 + 1, O.x1 - 1, O.z1 - 1, L); part(65, 94, 70, 94, L, 'partCream'); part(70, 95, 70, 102, L, 'partCream'); door(70, y, 96, 'x', 1, 'fire', 'open'); /* off the stair landing (z95-96), not under the next flight */
      for (let z = 58; z <= 91; z += 3) { furn(z % 2 ? 'cot' : 'hospbed', 66, y, z, 0, { cond: pick([2, 3, 3]), v: 2 }); furn(chance(.7) ? 'cot' : 'gurney', 92, y, z, PI, { cond: pick([2, 3, 3]) }); if (chance(.4)) deco('ttags', 67.5, y + .5, z + .5, R()); if (chance(.3)) deco('ivbag', 92.8, y + .5, z + .6, R() * 3); }
      for (let z = 60; z <= 90; z += 9) { deco('sheeting', 75, y, z, PI / 2); deco('sheeting', 85, y, z + 4, PI / 2); } for (let z = 58; z < 102; z += 6) light('pendant', 80, lvY(L) + 3, z + .5, 0);
      sign('WARD 2 (OVERFLOW)', 80, y + 2.4, 102.96, 0, -1); for (let i = 0; i < 6; i++) decal(pick(['papers', 'dirt', 'blood']), 70 + R() * 20, y + .01, 58 + R() * 40, 1.4, 1.4, R() * 6, { floor: true, age: 3 });
      deco('foldtable', 80, y, 62, 0); note(80.2, y + .8, 62.2, 'Overflow ward sign-in sheet', 'Bed 1 - M. Tate - bite R hand - 14:20\nBed 2 - (no name, approx 60) - fever - 14:45\nBed 3 - Pastor D. Hale - "observation" - 15:05\n...\nBed 31 - child, Lily - with mother - 22:10\n\n(The last line is in different ink.) Moved everyone that could walk to the tower. God help the rest of us.', 'pchart'); }
    // the old wing's own entrance on the west side, from the memorial garden; ivy has taken the shady west and north walls
    for (let dy = 1; dy <= 2; dy++) for (const z of [76, 77]) set(O.x0, lvY(0) + dy, z, 0); door2(O.x0, y1(0), 76, 'x', 1, 'wood', 'closed'); /* side door into records, clear of the bay walls */
    for (let z = O.z0; z <= O.z1; z++) for (let y = G + 1; y <= lvY(3); y++) if (get(O.x0 - 1, y, z) === 'air' && R() < (y < G + 7 ? .55 : .28) * (Math.sin(z * .31) > -.2 ? 1 : .2)) set(O.x0 - 1, y, z, y < G + 3 ? 'ivyClimb' : 'ivy', 3);
    for (let x = O.x0; x <= O.x1; x++) for (let y = G + 1; y <= lvY(3); y++) if (get(x, y, O.z0 - 1) === 'air' && R() < .35 * (Math.sin(x * .4) > 0 ? 1 : .15)) set(x, y, O.z0 - 1, 'ivy', 2);
    // lettering cut into the stone over the door
    deco('letters', O.x0 - .05, lvY(1) + 1.6, 80, -PI / 2, { text: 'RIVERSIDE MEMORIAL HOSPITAL|1952', lh: .5, style: 'bronze' }); }

  // ---------------------------------------------------------------- lobby ----------------------------------------------------------------
  { const Lb = LOBBY, y = y1(0); fill(Lb.x0 + 1, y, Lb.z0 + 1, Lb.x1 - 1, lvY(2) - 1, Lb.z1 - 6, 0); fill(Lb.x0 + 1, y, Lb.z1 - 5, Lb.x1 - 1, y + 2, Lb.z1 - 1, 0);
    // glass entrance with a canopy; sliding doors, one leaf smashed out
    for (let dy = 1; dy <= 2; dy++) for (let x = 110; x <= 113; x++) set(x, lvY(0) + dy, Lb.z0, 0); door2(110, y, Lb.z0, 'z', 1, 'slide', 'open', { state2: 'fallen' }); door2(112, y, Lb.z0, 'z', 1, 'slide', 'closed');
    fill(106, lvY(1), 41, 117, lvY(1), 47, 'concreteSlab'); for (const [x, z] of [[106, 41], [117, 41]]) fill(x, y, z, x, lvY(1) - 1, z, 'column');
    deco('letters', 111.9, lvY(1) + 1.5, Lb.z0 - .06, PI, { text: 'RIVERSIDE GENERAL HOSPITAL', lh: 1.2, style: 'metal' });
    furn('recdesk', 110, y, 58, 0, { v: 1 }); furn('recdesk', 112, y, 58, 0, { v: 0 }); furn('ochair', 111, y, 59, PI, { cond: 3 }); deco('pcmonitor', 110.6, y + 1.05, 58.4, PI); deco('papers', 112.5, y + 1.05, 58.5, .3);
    for (let r = 0; r < 3; r++) for (const x of [102, 105, 117, 120]) furn('waitrow', x, y, 51 + r * 2, 0, { cond: pick([2, 2, 3]) });
    for (let i = 0; i < 6; i++) deco(pick(['suitcase', 'evacbag', 'pbag', 'evacbag', 'wallet', 'shoes']), 103 + R() * 18, y, 49.5 + R() * 9, R() * 6); for (let i = 0; i < 4; i++) deco('glass', 108 + R() * 8, y, 49 + R() * 2, R() * 6);
    furn('gurney', 104, y, 57, 0, { v: 1 }); furn('gurney', 118, y, 57, 0, { v: 1 }); furn('cot', 106, y, 61, 0); furn('cot', 116, y, 61, 0);
    wallProp('dirsign', 108.04, y + 1.6, 60.5, 1, 0); deco('planter', 101.5, y, 49.5, 0); deco('planter', 122.5, y, 49.5, 0);
    deco('notice', 111.5, y + 1.2, 59.94, PI, { text: 'EVACUATION|ASSEMBLE AT|EAST DOCK 18:00' }); deco('fountain', 101.04, y + .5, 60, PI / 2);
    // stairs up to the balcony and the gift shop / security booths along the back
    for (let i = 0; i < 4; i++) set(121 - i, lvY(0) + 1 + i, 61, 'terrazzoStair', 3); fill(117, lvY(1), 61, 118, lvY(1), 61, 0);
    part(101, 62, 106, 62, 0, 'partWhite'); part(106, 63, 106, 66, 0, 'partWhite'); door(104, y, 62, 'z', 1, 'slide', 'fallen'); sign('GIFT SHOP', 103.5, y + 2.3, 61.96, 0, -1); furn('shelfunit', 101, y, 66, PI); furn('shelfunit', 103, y, 66, PI); deco('dflowers', 105, y, 64, 0); deco('cards', 102, y + 1, 65.6, 0);
    deco('flowercooler', 101.4, y, 63.8, PI / 2, { v: 0 }); deco('giftshelf', 105.5, y, 65.4, -PI / 2, { v: 0 }); deco('cardrack', 103.2, y, 63.7, 0, { v: R() < .5 ? 0 : 1 }); deco('balloons', 104.6, y, 63.2, 0, { v: 1 });
    deco('infokiosk', 111.5, y, 55.6, 0, { v: 0 }); deco('secarch', 108.5, y, 51, 0, { v: 1 }); deco('bagtable', 108.5, y, 53.4, PI / 2, { v: 1 });
    part(115, 62, 122, 62, 0, 'partWhite'); part(115, 63, 115, 66, 0, 'partWhite'); door(119, y, 62, 'z', 1, 'ward', 'open'); sign('SECURITY', 118.5, y + 2.3, 61.96, 0, -1); furn('desk', 117, y, 64, 0); deco('cctvmon', 121, y + 1.2, 66.9, PI);
    for (let x = 102; x <= 122; x += 5) for (const z of [52, 58]) light('downlight', x + .5, lvY(2), z, 0);
    deco('sandbags', 110, y, 50.5, 0); deco('sandbags', 113.5, y, 50.5, 0); deco('foldtable', 111.5, y, 52, 0); note(111.6, y + .8, 52.1, 'Checkpoint log', 'ALL VISITORS: temperature check, show both arms.\n\nNO bites. NO scratches. NO exceptions.\n\n09:40 turned away 3\n10:15 turned away 7, one fought, security took him round the back\n11:00 crowd at the doors, called for the Guard\n(nothing after 11:00)', 'pchart'); }

  stairCore(65, 95, 0, 3, 'W'); // after every old-wing floor is fitted out, or a later clearIn would wipe a flight

  // ---------------------------------------------------------------- emergency department ----------------------------------------------------------------
  { const E = ER, L = 0, y = y1(L); clearIn(E.x0 + 1, E.z0 + 1, E.x1 - 1, E.z1 - 1, L);
    part(125, 62, 170, 62, L, 'partWhite'); part(125, 66, 170, 66, L, 'partWhite'); // corridor 63-65 along the department
    // north: waiting, triage, treatment bays behind curtains; south: trauma, observation, isolation, decontamination, staff
    const n = rowCuts(125, [14, 4, 4, 7, 7, 5], 49, 61, L, 'partWhite'), s = rowCuts(125, [7, 7, 6, 6, 5, 5, 4], 67, 78, L, 'partWhite'); // bays + walls = the 46 m inside
    const nN = ['WAITING', 'TRIAGE 1', 'TRIAGE 2', 'BAYS 1-4', 'BAYS 5-8', 'AMBULANCE BAY'], sN = ['TRAUMA 1', 'TRAUMA 2', 'OBSERVATION', 'OBSERVATION', 'ISOLATION', 'DECONTAMINATION', 'STAFF'];
    n.forEach(([a, b], i) => { const wide = b - a > 6; if (wide) door2(a + 2, y, 62, 'z', -1, 'swing', pick(['open', 'closed', 'hanging'])); else door(a + 1, y, 62, 'z', -1, 'ward', 'open'); sign(nN[i], a + 2.5, y + 2.3, 62.96, 0, 1); roomKit(a, 49, b, 61, L);
      if (i === 0) { for (let r = 0; r < 4; r++) { furn('waitrow', a + 2 + r * 3, y, 52, PI / 2); furn('waitrow', a + 2 + r * 3, y, 56, PI / 2, { cond: pick([2, 3]) }); } furn('recdesk', a + 11, y, 59, 0); furn('vending', a, y, 49, 0, { cond: 3 }); furn('vending', a + 1, y, 49, 0, { cond: 3 }); deco('wchairtip', a + 7, y, 59.5, 1.2); deco('papers', a + 9, y, 54, .6);
        // ER waiting: the name on the wall, a dead TV, the queue display over registration, missing-person posters, a row of wheelchairs
        deco('letters', a + 6.5, y + 2.45, 61.96, PI, { text: '+EMERGENCY WAITING', lh: .24, style: 'red' }); wallProp('walltv', a + .04, y + 2.1, 55, 1, 0); wallProp('nowserving', a + 11.5, y + 2.1, 61.96, 0, -1);
        wallProp('deptsign', a + 11.5, y + 1.6, 61.96, 0, -1, { text: 'REGISTRATION' }); wallProp('poster', a + .04, y + 1.5, 52, 1, 0, { v: 2 }); for (const zz of [57.4, 58.2, 59]) decal('missing', a + .04, y + 1.3 + (zz % 1) * .3, zz, .45, .6, PI / 2);
        for (const zz of [50, 51]) furn('wheelchair', a + 13, y, zz, -PI / 2, { cond: 3 }); wallProp('hclock', a + 3, y + 2.2, 61.96, 0, -1); } else if (i < 3) furn('examtable', a + 1, y, 55, PI / 2); else if (i < 5) for (let k = 0; k < 4; k++) { furn('gurney', a + 1 + (k % 2) * 4, y, 50 + Math.floor(k / 2) * 6, PI / 2, { v: pick([0, 1, 2]) }); deco('curtain', a + 3.5, y, 51 + Math.floor(k / 2) * 6, PI / 2); } });
    s.forEach(([a, b], i) => { door(a + 2, y, 66, 'z', 1, i < 2 ? 'swing' : 'ward', pick(['open', 'closed'])); sign(sN[i], a + 2.5, y + 2.3, 65.04, 0, -1); roomKit(a, 67, b, 78, L, { lamp: i < 2 ? 'surgical' : 'panel' });
      if (i < 2) { furn('optable', a + 2, y, 72, PI / 2, { v: 1 }); furn('crashcart', a, y, 70, 0, { v: 1 }); decal('blood', a + 3, y + .01, 74, 2, 2, R() * 6, { floor: true, age: 3 }); } else if (i < 5) furn('hospbed', a + 2, y, 75, PI / 2, { v: pick([2, 3]) }); else if (i === 5) deco('isocart', a + 2, y, 70, 0); });
    corridorKit(125, 63, 170, 65, L, { clutter: .9 }); for (let k = 0; k < 6; k++) furn('gurney', 128 + k * 7, y, 63, 0, { v: pick([0, 1, 2]), cond: 3 });
    for (let dy = 1; dy <= 2; dy++) for (const x of [166, 167]) set(x, lvY(L) + dy, E.z0, 0); door2(166, y, E.z0, 'z', 1, 'swing', 'open', { state2: 'hanging' }); /* ambulance doors into the ambulance bay */
    // ambulance canopy over the bay, lettering on its fascia
    fill(148, lvY(1), 36, 171, lvY(1), 47, 'concrete'); for (const [x, z] of [[148, 36], [171, 36], [148, 42], [171, 42]]) fill(x, y, z, x, lvY(1) - 1, z, 'column');
    deco('letters', 159.5, lvY(1) - .2, 35.94, PI, { text: '+EMERGENCY', lh: .8, style: 'red' }); for (let x = 151; x <= 168; x += 6) light('flood', x + .5, lvY(1) - 1, 47.5, 0);
    decal('hatch', 160, G + 1.01, 41, 8, 4, 0, { floor: true }); }

  // ---------------------------------------------------------------- surgical wing: radiology, ward B (sealed), operating theatres ----------------------------------------------------------------
  { const S = SURG;
    for (const L of [0, 1, 2]) { const y = y1(L); clearIn(S.x0 + 1, S.z0 + 1, S.x1 - 1, S.z1 - 1, L); part(97, 120, 126, 120, L, L === 2 ? 'partWhite' : 'partCream'); part(97, 124, 126, 124, L, L === 2 ? 'partWhite' : 'partCream');
      const top = rowCuts(97, [7, 7, 7, 7], 113, 119, L, L === 2 ? 'partWhite' : 'partCream'), bot = rowCuts(97, [7, 7, 7, 7], 125, 142, L, L === 2 ? 'partWhite' : 'partCream');
      const names = [['CT SCANNER', 'X-RAY 1', 'X-RAY 2', 'ULTRASOUND'], ['WARD B', 'WARD B', 'WARD B', 'WARD B'], ['SCRUB', 'SCRUB', 'RECOVERY', 'STERILE STORE']][L], bnames = [['RADIOLOGY', 'CONTROL', 'MRI', 'FILM STORE'], ['WARD B', 'WARD B', 'WARD B', 'WARD B'], ['THEATRE 1', 'THEATRE 2', 'THEATRE 3', 'THEATRE 4']][L];
      top.forEach(([a, b], i) => { door(a + 3, y, 120, 'z', -1, L === 2 ? 'swing' : 'ward', 'closed', { locked: L === 1 }); sign(names[i], a + 3.5, y + 2.3, 120.96, 0, 1); roomKit(a, 113, b, 119, L); });
      bot.forEach(([a, b], i) => { door(a + 3, y, 124, 'z', 1, L === 2 ? 'swing' : 'ward', 'closed', { locked: L === 1 }); sign(bnames[i], a + 3.5, y + 2.3, 123.04, 0, -1); roomKit(a, 125, b, 142, L, { lamp: L === 2 ? 'surgical' : 'panel' });
        if (L === 2) { furn('optable', a + 3, y, 132, PI / 2, { v: pick([0, 1]) }); deco('anesthesia', a + 1, y, 131, 0); deco('mayostand', a + 5, y, 133, 0); light('surgical', a + 3.5, lvY(L) + 3, 133, 0); if (chance(.5)) deco('instrspill', a + 4, y, 134, R() * 3); }
        else if (L === 1) for (let k = 0; k < 3; k++) furn('hospbed', a + 1 + k * 2, y, 139, PI / 2, { v: pick([2, 3]) }); });
      corridorKit(97, 121, 126, 123, L, { clutter: .5 }); }
    deco('ctscan', 100.5, y1(0), 116, 0); deco('ctconsole', 107.5, y1(0), 116, 0); deco('xraytable', 108, y1(0), 128, 0); deco('apronrack', 117, y1(0), 114, 0);
    // ward B was sealed: sheeting over the door, a warning sprayed across it. What's behind it is for the player to decide.
    deco('sheeting', 104, y1(1), 120.5, 0); deco('qtape', 100, y1(1), 120.5, 0); decal('gr_dead', 111, y1(1) + 1.5, 121.04, 3, 1.5, 0); deco('hazsign', 104, y1(1) + 1.5, 121.04, 0, { v: 1 });
    for (let k = 0; k < 4; k++) markers.push({ id: 'wardB_infected_' + k, kind: 'infected', x: 100 + k * 7, y: y1(1), z: 133, ry: 0, outfit: 'patient', zt: 'walker', n: 2 });
    stairCore(97, 135, 0, 3, 'S'); sign('WARD B - SEALED', 125.96, y1(1) + 2.3, 122, -1, 0); }

  // ---------------------------------------------------------------- cafeteria, service wing, corridors ----------------------------------------------------------------
  { const C = CAF, y = y1(0); clearIn(C.x0 + 1, C.z0 + 1, C.x1 - 1, C.z1 - 1, 0); for (let x = 98; x <= 117; x += 4) for (const z of [102, 106]) { furn('table', x, y, z, 0, { cond: pick([2, 3]) }); furn('chair', x - 1, y, z, PI / 2, { tilt: chance(.15) }); furn('chair', x + 1, y, z, -PI / 2); }
    for (let x = 98; x <= 117; x++) if (x < 107 || x > 112) set(x, y, 110, 'counter'); deco('servingline', 109.5, y, 110.5, 0, { v: 0 }); deco('trayrack', 111.8, y, 109.7, PI, { v: 1 }); furn('vending', 118, y, 101, -PI / 2, { cond: 3 }); furn('vending', 118, y, 103, -PI / 2, { cond: 4 }); for (let i = 0; i < 5; i++) deco(pick(['mealtray', 'dishes', 'cans', 'rotfood']), 98 + R() * 20, y + .8, 102 + R() * 5, R() * 6); sign('CAFETERIA', 108, y + 2.4, 99.96, 0, -1);
    for (let x = C.x0 + 2; x < C.x1; x += 5) light('pendant', x + .5, lvY(1), 105, 0); }
  { const S = SERV, y = y1(0); clearIn(S.x0 + 1, S.z0 + 1, S.x1 - 1, S.z1 - 1, 0); part(129, 124, 151, 124, 0, 'concrete'); part(144, 113, 144, 123, 0, 'concrete'); stairCore(152, 126, 0, 1, 'C');
    sign('KITCHEN', 136, y + 2.3, 112.96, 0, 1); for (let x = 130; x <= 142; x += 3) { if ((x - 130) % 6 === 0) deco('crange', x + .5, y, 116.5, 0, { v: x === 136 ? 0 : 1 }); else furn('cabinet', x, y, 116, 0); furn('cabinet', x + 1, y, 116, 0); }
    deco('walkin', 143.4, y, 118, -PI / 2, { v: 1 }); deco('dishmachine', 132, y, 122.6, PI, { v: 1 }); for (let x = 130; x <= 142; x += 2) furn('fridge', x, y, 113, 0, { cond: 3 }); furn('workbench', 136, y, 120, 0);
    sign('STORES', 147, y + 2.3, 112.96, 0, 1); for (let x = 146; x <= 157; x += 2) furn('shelfunit', x, y, 114, 0); for (let i = 0; i < 4; i++) { const x = 147 + i * 2; crates.push([x, y, 120]); set(x, y, 120, 'crate'); }
    // loading dock: three wide openings in the south wall, an unfinished delivery on the apron
    for (const x0 of [131, 138, 145]) { fill(x0, y, S.z1, x0 + 3, y + 2, S.z1, 0); fill(x0, lvY(0) + 4 - 1, S.z1, x0 + 3, lvY(0) + 3, S.z1, 'galvanized'); }
    for (let x = 129; x <= 151; x++) set(x, lvY(0), S.z1 + 1, 'hazardEdge'); light('flood', 140, lvY(0) + 3.5, S.z1 + 1.05, 0);
    cars.push({ x: 141, z: 147, ry: PI, kind: 'reefer' }); for (let k = 0; k < 4; k++) furn('medcrate', 136 + k * 3, y, 139 + (k % 2), R(), { cond: 3 }); sign('LOADING DOCK', 140, y + 2.6, S.z1 + 1.04, 0, 1);
    clearIn(S.x0 + 1, S.z0 + 1, S.x1 - 1, S.z1 - 1, 1); for (let x = 130; x <= 157; x++) for (const z of [116, 120, 128]) set(x, lvY(1) + 3, z, 'ductLagged'); sign('MECHANICAL', 150, y1(1) + 2.3, 125, 0, -1); }
  for (const C of [CORR, SPINE, LINK]) { corridorKit(C.x0 + 1, C.z0 + 1, C.x1 - 1, C.z1 - 1, 0, { clutter: .4 }); }
  sign('< OLD WING', 100, y1(0) + 2.3, 68.04, 0, 1); sign('WARDS / LIFTS >', 119.5, y1(0) + 2.3, 71.96, 0, -1); sign('EMERGENCY >', 122.96, y1(0) + 2.3, 74, -1, 0);

  // ---------------------------------------------------------------- grounds: how the hospital fell ----------------------------------------------------------------
  const car = (x, z, ry, kind, o = {}) => { cars.push({ x, z, ry, kind, ...o }); const AL = o.len || 3.2, AC = o.wid || 1.3, c = Math.cos(ry), sn = Math.sin(ry);
    for (let cz = Math.floor(z - 7); cz <= z + 7; cz++) for (let cx = Math.floor(x - 7); cx <= x + 7; cx++) { const dx = cx + .5 - x, dz = cz + .5 - z, al = dx * sn + dz * c, ac = dx * c - dz * sn;
      if (Math.abs(al) > AL || Math.abs(ac) > AC) continue; for (const yy of [G + 1, G + 2]) if (get(cx, yy, cz) === 'air' || get(cx, yy, cz) === 'plant') set(cx, yy, cz, 'collide'); } };
  // visitor car park: families' cars, doors open; a queue frozen on the drive
  const kinds = ['sedan', 'pickup', 'wagon', 'suv', 'van', 'sedan', 'burnt'];
  for (let x = 42; x <= 95; x += 3) for (const z of [15, 24, 32, 41]) if (chance(.45)) car(x + 1.5, z + .5, (z === 15 || z === 32 ? 0 : PI) + (R() - .5) * .3, pick(kinds), { y: G + 1 });
  for (let k = 0; k < 5; k++) car(95.5, 16 + k * 7, PI + (R() - .5) * .4, pick(kinds), { y: G + 1 });
  // ambulances abandoned at the bay, one on its side in the drive
  car(154, 42, -PI / 2, 'ambulance', { y: G + 1 }); car(164.5, 41.5, -PI / 2 + .15, 'ambopen', { y: G + 1 }); car(176, 60, 0, 'ambulance', { y: G + 1 }); car(143.5, 24, PI, 'police', { y: G + 1 });
  // the triage zone in the visitor car park: fences, sandbags, tables, sheeting where the tents stood
  for (let x = 60; x <= 90; x += 2) { set(x, G + 1, 30, 'fencePost'); if (x < 90) set(x + 1, G + 1, 30, 'fenceRail'); } for (const [x, z] of [[62, 34], [70, 34], [78, 34], [86, 34]]) { deco('foldtable', x, G + 1, z, 0); deco('sheeting', x + 2, G + 1, z + 3, 0); }
  for (let x = 98; x <= 126; x += 4) deco('sandbags', x, G + 1, 46, 0); deco('jersey', 92.5, G + 1, 10.5, 0); deco('jersey', 96.5, G + 1, 10.5, 0); for (let k = 0; k < 4; k++) deco('bodybag', 72 + k * 1.2, G + 1, 38, PI / 2);
  // the evacuation camp in the south-west lot: rows of cots, collapsed shelters (tents come later), crates, a burn barrel
  for (let x = 36; x <= 86; x += 6) for (let z = 156; z <= 204; z += 8) { if (chance(.55)) furn('cot', x, G + 1, z, 0, { cond: 3 }); if (chance(.4)) deco('sheeting', x + 2, G + 1, z + 2, R() * 3); if (chance(.25)) furn('medcrate', x + 3, G + 1, z + 4, R(), { cond: 3 }); }
  deco('firetin', 60, G + 1, 180, 0); deco('canpile', 61, G + 1, 181, 1); deco('foldtable', 50, G + 1, 160, 0); note(50.2, G + 1.8, 160.2, 'Camp roster (weathered)', 'RIVERSIDE GENERAL - EVACUATION HOLDING\nTents 1-12 families\nTents 13-20 walking wounded\nBuses at 06:00, 12:00, 18:00\n\nNO ONE LEAVES THE CAMP AFTER DARK\n\n(The bus times are crossed out one by one.)', 'pchart');
  // staff car park: cars that were never collected
  for (let x = 102; x <= 200; x += 3) for (const z of [165, 184, 191, 210]) if (chance(.4) && !(x >= 170 && x <= 181)) car(x + 1.5, z + .5, (z === 165 || z === 191 ? 0 : PI) + (R() - .5) * .2, pick(kinds), { y: G + 1 });
  // memorial garden west of the old wing: paths, benches, the memorial wall of the missing
  pave(40, 60, 61, 61, 'sidewalk'); pave(50, 62, 51, 100, 'sidewalk'); for (const [x, z] of [[46, 70], [55, 70], [46, 85], [55, 85]]) furn('chair', x, G + 1, z, 0, { cond: 3 });
  deco('memorial', 51, G + 1, 104, 0); fill(43, G + 1, 106, 59, G + 2, 106, 'castStone'); /* the low wall the missing posters are pasted on */ for (let i = 0; i < 6; i++) deco(pick(['candles', 'dflowers', 'photoframe']), 44 + R() * 14, G + 1, 105.15 + R() * .6, R() * 6); for (let x = 44; x <= 58; x += 2) decal('missing', x + .5, G + 1.6, 105.988, .6, .8, PI); /* facing the path in */
  // courtyard: grass gone long, wheelchairs and benches where patients sat in the sun
  for (let z = 72; z <= 99; z++) for (let x = 96; x <= 119; x++) if (get(x, G + 1, z) === 'air' && R() < .35) set(x, G + 1, z, 'plant');
  furn('wheelchair', 104, G + 1, 80, .6, { v: 0 }); furn('wheelchair', 110, G + 1, 88, 2.2, { v: 1 }); for (const [x, z] of [[100, 76], [114, 76], [100, 94], [114, 94]]) furn('chair', x, G + 1, z, PI / 2, { cond: 3 });
  // service yard: generators, the medical waste skip, tanks
  for (const [x, z, t] of [[184, 120, 'generator'], [190, 120, 'generator'], [196, 126, 'farmtank'], [184, 140, 'biobin']]) deco(t, x, G + 1, z, 0, { cond: 3 }); furn('dumpster', 200, G + 1, 140, 0, { cond: 3 });
  // parking garage: two decks on columns with a ramp on the north side; cars left on both levels
  { const x0 = 180, z0 = 60, x1 = 227, z1 = 107; for (let x = x0; x <= x1; x += 8) for (let z = z0; z <= z1; z += 8) fill(x, G + 1, z, x, lvY(2) - 1, z, 'column');
    fill(x0, lvY(1), z0 + 8, x1, lvY(1), z1, 'concrete'); fill(x0, lvY(2), z0 + 8, x1, lvY(2), z1, 'concrete'); for (let i = 0; i < 4; i++) fill(x0 + 10 + i, lvY(0) + 1 + i, z0 + 2, x0 + 10 + i, lvY(0) + 1 + i, z0 + 6, 'concreteStair', 3);
    fill(x0 + 14, lvY(1), z0 + 2, x0 + 20, lvY(1), z0 + 7, 'concrete'); for (let i = 0; i < 4; i++) fill(x0 + 21 + i, lvY(1) + 1 + i, z0 + 2, x0 + 21 + i, lvY(1) + 1 + i, z0 + 6, 'concreteStair', 3); fill(x0 + 25, lvY(2), z0 + 2, x0 + 32, lvY(2), z0 + 7, 'concrete');
    for (let x = x0; x <= x1; x++) for (const z of [z0 + 8, z1]) { set(x, lvY(1) + 1, z, 'concrete'); set(x, lvY(2) + 1, z, 'concrete'); } for (let z = z0 + 8; z <= z1; z++) for (const x of [x0, x1]) { set(x, lvY(1) + 1, z, 'concrete'); set(x, lvY(2) + 1, z, 'concrete'); }
    sign('PARKING  CLEARANCE 2.1 M', x0 + 12, lvY(1) - .5, z0 + 1.96, 0, -1); for (let k = 0; k < 10; k++) { const lvl = k % 3; cars.push({ x: x0 + 6 + (k * 11) % 40, z: z0 + 14 + ((k * 7) % 4) * 9, y: lvY(lvl) + 1, ry: chance(.5) ? 0 : PI, kind: pick(kinds) }); } }
  // signs on the road and the drive
  deco('rsign', 92.5, G + 1, 10.6, PI, { text: 'RIVERSIDE GENERAL HOSPITAL' }); deco('rsign', 142, G + 1, 10.6, PI, { text: 'EMERGENCY' });

  // ---------------------------------------------------------------- the template ----------------------------------------------------------------
  const st = [], wr = [];
  // ---- fill pass (final look-through): the big rooms that still read as empty get the equipment and the aftermath they would really hold ----
  { 
    // ER south rooms: trauma, observation, isolation, decontamination, staff (z67-78; doors on z66 at a+2)
    { const y = y1(0), S = [[125, 131], [133, 139], [141, 146], [148, 153], [155, 159], [161, 165], [167, 170]];
      for (const [a, b] of S.slice(0, 2)) { deco('ventilator', b - .5, y, 71, -PI / 2, { v: 1 }); deco('pumptower', a + .6, y, 74.6, 0); deco('suctionstand', a + 4.6, y, 75.8, 0); deco('kickbucket', a + 3.5, y, 76.4, 0);
        deco('mayostand', a + 4.4, y, 71.4, 0); deco('backtable', a + 3, y, 77.4, PI, { v: 1 }); deco('icuboom', a + 3.5, lvY(0) + 3, 72.5, 0, { v: 1 }); wallProp('vitals', a + .04, y + 1.5, 72.2, 1, 0, { cond: 3 }); wallProp('headwall', a + .04, y + 1.05, 73.4, 1, 0);
        furn('supplyshelf', b, y, 77, -PI / 2, { cond: 3 }); furn('medcart', b, y, 68, -PI / 2, { cond: 3 }); wallProp('sharps', b + .96, y + 1.3, 74, -1, 0); deco('instrspill', a + 2.6, y, 75.2, R() * 3); deco('gowns', a + 4.8, y, 69.4, R() * 3); deco('ivbag', a + 1.2, y, 71.2, 1); deco('ttags', a + 2.4, y + .9, 72.6, .3);
        decal('blood', a + 1.6, y + .01, 70.5, 1.4, 1.4, R() * 6, { floor: true, age: 3 }); }
      for (const [a, b] of S.slice(2, 4)) { for (const z of [69, 72]) { furn('hospbed', a, y, z, PI / 2, { v: pick([2, 3]), cond: 3 }); furn('bedcab', a, y, z + 2, 0); wallProp('headwall', a - .96 + 1, y + 1, z + .5, 1, 0); }
        furn('hospbed', b, y, 70, PI / 2, { v: 3, cond: 3 }); furn('ivstand', b, y, 72, 0); deco('curtain', a + 1.6, y, 71.5, PI / 2, { v: 1 }); deco('curtain', b - 1.4, y, 73.5, PI / 2, { v: 2 }); deco('sheetbody', b + .5, y + .76, 70.9, 0, { v: 1 });
        deco('bedpan', a + 1.4, y, 76.5, 0); deco('pumptower', b - .2, y, 76.2, 0); wallProp('whiteboard', b + .96, y + 1.5, 75.6, -1, 0); deco('restraints', a + .5, y + .78, 69.9, 0, { v: 1 }); }
      { const [a, b] = S[4]; deco('ventilator', b - .3, y, 73, -PI / 2); deco('pumptower', a + .4, y, 73.4, 0); deco('isocart', a + 2.5, y, 67.8, 0, { v: 1 }); wallProp('hazsign', a + .04, y + 1.6, 70, 1, 0, { v: 8 }); deco('sheeting', a + 2.5, y, 67.2, 0); deco('restraints', a + 2.5, y + .78, 75.6, PI); deco('wastebag', b - .2, y, 68.5, 0); deco('masks', a + 1.5, y, 70.5, R() * 3); }
      { const [a, b] = S[5]; furn('shower', a, y, 77, 0); furn('shower', a + 2, y, 77, 0); deco('showercurtain', a + 1, y, 76.4, 0, { v: 1 }); deco('scrubsink', b + .7, y, 71, -PI / 2); deco('wastebag', a + .5, y, 71, 0); deco('gowns', a + 2.6, y, 73, R() * 3);
        deco('masks', a + 1.4, y, 69.8, R() * 3); deco('gloves', a + 3, y, 70.4, R() * 3); deco('biobin', b - .1, y, 76.6, 0, { v: 2 }); wallProp('hazsign', b + .96, y + 1.6, 74, -1, 0, { v: 0 }); decal('wet', a + 1.5, y + .01, 75, 2.6, 2, 0, { floor: true }); }
      { const [a, b] = S[6]; for (const z of [71, 72, 73, 74]) furn('mlocker', b, y, z, -PI / 2, { cond: pick([2, 3]) }); furn('table', a + 1, y, 76, 0); furn('vchair', a, y, 76, PI / 2); furn('vchair', a + 2, y, 76, -PI / 2, { tilt: true }); deco('mug', a + 1.3, y + .8125, 76.3, 0); deco('snacks', a + .8, y + .8125, 75.8, 1);
        wallProp('bboard', a + .04, y + 1.4, 72.5, 1, 0); deco('evacbag', a + .5, y, 70, .7); wallProp('wallcoat', b + .96, y + 1.5, 69.5, -1, 0); } }
    // radiology wing ground floor, back bays (z125-142; bay 97-103 keeps the stair core at z135 up)
    { const y = y1(0);
      for (let k = 0; k < 3; k++) { furn('desk', 97, y, 126 + k * 3, PI / 2); furn('ochair', 98, y, 126 + k * 3, -PI / 2); deco('crt', 97.4, y + .8125, 126.5 + k * 3, PI / 2); wallProp('xray', 96.04 + 1, y + 1.5, 126.5 + k * 3, 1, 0, { cond: 3 }); }
      furn('filing', 103, y, 126, -PI / 2); furn('filing', 103, y, 127, -PI / 2); deco('papers', 100.5, y, 130, 1); furn('wheelchair', 102, y, 133, PI); deco('archive', 102.6, y, 130.2, 0);
      furn('desk', 110, y, 139, -PI / 2); furn('ochair', 109, y, 139, PI / 2); deco('crt', 110.6, y + .8125, 139.5, -PI / 2); deco('apronrack', 106, y, 141.4, PI); deco('pscreen', 108, y, 135.5, 0); wallProp('xrayon', 108.5, y + 2.25, 125.04, 0, 1);
      furn('gurney', 106, y, 133, PI / 2, { v: 1, cond: 3 }); deco('dropiv', 107.5, y, 136, 1);
      deco('mri', 116, y, 133.5, PI, { v: 1 }); deco('ctconsole', 116, y, 141.2, PI); wallProp('hazsign', 113.04, y + 1.6, 127, 1, 0, { v: 5 }); note(118.6, y + .02, 128, 'Note taped to the MRI door', 'MAGNET QUENCHED 9/14\nno power no helium\nIT IS SAFE NOW. stop asking', 'notice');
      furn('wheelchair', 118, y, 139, PI, { cond: 3 }); decal('wet', 115, y + .01, 128, 2, 1.5, 0, { floor: true });
      for (let z = 128; z <= 140; z += 3) { furn('shelfunit', 121, y, z, PI / 2); furn('shelfunit', 127, y, z, -PI / 2); } for (let z = 128; z <= 140; z += 2) furn('filing', 124, y, z, 0); deco('archive', 123, y, 126.5, 0); deco('papers', 125.5, y, 134, 2); deco('archive', 125.6, y, 138, 1.4); }
    // ward B (sealed): the beds the evacuation never got to, both walls of every bay
    { const y = y1(1); for (const a of [97, 105, 113, 121]) { const z0 = a === 97 ? 126 : 127;
        for (let k = 0; k < 3; k++) { const x = a + 1 + k * 2; furn('hospbed', x, y, z0, -PI / 2, { v: pick([2, 3]), cond: 3 }); furn('bedcab', x + 1, y, z0, 0, { tilt: chance(.3) }); if (chance(.6)) furn('ivstand', x + 1, y, z0 + 2, 0); }
        deco('hungsheet', a + 3.5, y, 131.5, 0); deco(pick(['sheetbody', 'bodybag']), a + 2.5, y + .76, 127.8, 0, { v: 1 }); deco('restraints', a + 4.5, y + .78, 127.6, 0, { v: 1 }); decal('blood', a + 3, y + .01, 134, 2.4, 2, R() * 6, { floor: true, age: 2 });
        decal('scratches', a + .04, y + 1.1, 133, 1.2, .9, PI / 2); deco('gowns', a + 5, y, 136, R() * 3); deco('ttags', a + 2, y, 137, R() * 3); deco('dropiv', a + 4, y, 131, R() * 3); }
      furn('barricade', 104, y, 121, 0, { cond: 3 }); }
    // theatres (L2): the full theatre kit, drapes and instruments where they fell, storage at the back
    { const L = 2, y = y1(L); for (const a of [97, 105, 113, 121]) { const back = a === 97 ? 133 : 141;
        deco('backtable', a + 5.4, y, 129.4, 0, { v: pick([0, 1]) }); deco('kickbucket', a + 1.2, y, 134.4, 0); deco('suctionstand', a + 1, y, 128.6, 0); deco('pumptower', a + 5.6, y, 135, 0); deco('icuboom', a + 1.6, lvY(L) + 3, 132.5, 0, { v: pick([0, 1]) });
        wallProp('xray', a + .04, y + 1.4, 130, 1, 0); wallProp('instrack', a + 6.96, y + 1.1, 136.5, -1, 0); deco('gowns', a + 2.4, y, 135.6, R() * 3); deco('instrspill', a + 3.6, y, 129.2, R() * 3); decal('blood', a + 3.5, y + .01, 133.5, 2.2, 1.8, R() * 6, { floor: true, age: 3 });
        if (a !== 97) { for (let x = a; x <= a + 6; x += 2) furn('supplyshelf', x, y, back, PI, { cond: 3 }); deco('cylrack', a + 3.5, y, 139.3, 0, { v: 1 }); furn('gurney', a + 1, y, 138, PI / 2, { v: 2, cond: 3 }); deco('wowcart', a + 5.5, y, 138.5, 0); deco('biobin', a + .4, y, 136.2, 0, { v: 1 }); } } }
    // old wing ground floor waiting room (x83-94, z97-102)
    { const y = y1(0); for (const z of [98, 100]) furn('waitrow', 91, y, z, 0, { cond: pick([2, 3]) }); furn('recdesk', 92, y, 102, 0); furn('ochair', 93, y, 101, PI); furn('coffeetable', 85, y, 98, 0); deco('papers', 85.5, y + .45, 98.5, .4);
      furn('vending', 94, y, 97, -PI / 2, { cond: 4 }); furn('wheelchair', 84, y, 102, 0, { cond: 3 }); wallProp('poster', 88, y + 1.5, 97.04, 0, 1, { v: 1 }); wallProp('hclock', 90.5, y + 2.2, 97.04, 0, 1); wallProp('notice', 86, y + 1.5, 97.04, 0, 1, { text: 'CLINICS CLOSED|GO TO THE TOWER', cond: 3 });
      deco('bedroll', 89, y, 101.3, .2); deco('canpile', 87.5, y, 101.6, 0); deco('pbag', 84.6, y, 99.6, 1); }
    // overflow ward (old wing L1): two more rows head to head down the middle, families camped between the beds
    { const L = 1, y = y1(L); for (let z = 60; z <= 88; z += 4) { if (z === 60 || z === 64) continue; furn('cot', 78, y, z, PI / 2, { cond: pick([2, 3]) }); furn('cot', 82, y, z, -PI / 2, { cond: pick([2, 3]) });
        if (chance(.5)) furn('ivstand', 80, y, z, 0); const k = R(); if (k < .3) deco('sheetbody', 78.5, y + .45, z + .9, 0, { v: pick([0, 1]) }); else if (k < .55) deco('bedroll', 76.8, y, z + .8, PI / 2); else if (k < .8) deco(pick(['pbag', 'evacbag', 'jugs', 'cases']), 76.6, y, z + .6, R() * 3);
        if (chance(.35)) deco('candles', 80.4, y, z + 1.6, 0); }
      furn('medcart', 80, y, 66, 0, { cond: 3 }); furn('linencart', 72, y, 99, 0, { cond: 3 }); furn('wheelchair', 88, y, 99, PI); for (const z of [95, 96, 97]) deco('bodybag', 88.5, y, z + .4, PI / 2, { v: pick([0, 2]) });
      decal('tally', 71.02, y + 1.3, 99, 1.2, .8, PI / 2); deco('hungsheet', 80, y, 76, PI / 2); deco('firetin', 80, y, 93, 0); deco('canpile', 81.5, y, 93.6, 0); deco('leak', 74, y + 2, 70, 0); }
    // B2 plant, east end: battery strings, the day tank, expansion vessels, and the survivors' last try at the generators
    { const y = y1(-2); for (let x = 159; x <= 165; x += 1.5) deco('bmspanel', x, y, 81.7, 0, { cond: 3 }); deco('fueltank', 158.5, y, 104.5, 0); deco('exptank', 162, y, 107.6, 0); deco('exptank', 164, y, 107.6, 0); deco('pumpset', 160, y, 99, 0, { v: 1 });
      deco('breaker', 165.6, y, 100.5, -PI / 2, { v: 1 }); deco('cylrack', 157, y, 92, 0); furn('workbench', 158, y, 87, 0); furn('shelfunit', 165, y, 86, -PI / 2); deco('jugs', 160.8, y, 88.6, 0); light('worklight', 158.8, y + 1, 87.4, 0); deco('canpile', 161.5, y, 89.5, 0);
      note(159.2, y + 1, 87.6, 'Notebook on the workbench', 'Gen 1 seized. Gen 2 runs 40 min on what we siphoned.\nDay tank DRY.\nWater in B2 up to the ankle now.\nGoing topside for diesel. If were not back, the pumps are yours.'); }
    // mechanical floor over the service wing: air handlers, chilled water pumps, the roof leaking onto them
    { const y = y1(1); for (const x of [133, 141]) deco('ahu', x, y, 117.5, 0, { v: x === 141 ? 1 : 0 }); deco('ahu', 133, y, 129.5, PI); deco('pumpset', 140, y, 128.5, 0); deco('pumpset', 143, y, 128.5, 0, { v: 1 }); deco('exptank', 147, y, 129.4, 0);
      deco('breaker', 148.6, y, 115, -PI / 2); deco('bmspanel', 146, y, 113.6, 0); furn('workbench', 137, y, 133, PI); deco('leak', 145, y + 2, 121, 0); deco('pigeons', 136, y, 124, 0); deco('birdnest', 130, y + 2.7, 113.6, 0); decal('wet', 144, y + .01, 122, 3, 2.5, 0, { floor: true }); }
    // loading dock hall (L0 z125-134): the last deliveries stacked where they were dropped, a sandbag line across the dock doors
    { const y = y1(0); for (let x = 130; x <= 148; x += 3) { furn('medcrate', x, y, 126, 0, { cond: 3 }); if (chance(.6)) furn('cardbox', x + 1, y, 126, 0); }
      for (const x of [131, 138, 145]) deco('sandbags', x + 2, y, 133.4, 0); furn('linencart', 150, y, 130, 0, { cond: 3 }); furn('gurney', 142, y, 130, 0, { cond: 3 }); deco('cases', 135, y, 129.5, .3); deco('tarp', 147, y, 129.5, 0, { v: 1 }); deco('jugs', 140, y, 128.8, 0);
      deco('barricade', 152, y, 120, PI / 2); for (let x = 146; x <= 157; x += 2) furn('shelfunit', x, y, 118, PI, { cond: 3 }); }
    // second scan: the gaps left after the first fill
    { let y = y1(0); furn('supplyshelf', 113, y, 141, PI / 2); furn('supplyshelf', 113, y, 139, PI / 2); for (const z of [126, 127, 128]) furn('mlocker', 119, y, z, -PI / 2, { cond: 3 }); furn('vchair', 114, y, 128, PI / 2); deco('gowns', 114.6, y, 129.6, 1); deco('pscreen', 117.6, y, 137.5, 0);
      furn('table', 140, y, 121, 0); furn('table', 141, y, 121, 0); deco('rotfood', 140.6, y + .8125, 121.4, 0); deco('cans', 141.4, y + .8125, 121.6, 1); for (let L = 0; L <= 4; L++) { const yy = y1(L); if (L === 0) furn('waitrow', 137, yy, 97, 0, { cond: 3 }); else furn(L === 1 ? 'gurney' : 'wheelchair', 139, yy, 97, 0, { cond: 3 }); deco(pick(['papers', 'dropiv', 'clipspill', 'masks']), 141, yy, 98, R() * 3); }
      y = y1(1); for (let z = 58; z <= 90; z += 4) { if (chance(.75)) furn('cot', 72, y, z, PI / 2, { cond: 3 }); if (chance(.75)) furn('cot', 87, y, z + 1, -PI / 2, { cond: 3 }); if (chance(.4)) deco(pick(['pbag', 'evacbag', 'slippers', 'bedroll', 'cases']), 69.5, y, z + .5, R() * 3); if (chance(.4)) deco(pick(['pbag', 'jugs', 'canpile', 'candles']), 89.6, y, z + .8, R() * 3); }
      deco('ahu', 149, y, 121.5, PI / 2, { v: 1 }); deco('pumpset', 145, y, 117.2, 0); deco('tarp', 137.5, y, 121.5, 0, { v: 2 }); furn('cardbox', 150, y, 127, 0); furn('shelfunit', 152, y, 116, 0);
      y = y1(-2); deco('exptank', 142, y, 86.4, 0); deco('breaker', 141.5, y, 104.6, 0); deco('breaker', 149.5, y, 104.6, 0, { v: 1 }); furn('workbench', 153, y, 105, 0); deco('breaker', 145.5, y, 92.6, 0); furn('medcrate', 161, y, 93, 0, { cond: 3 }); furn('medcrate', 161, y, 95, 0, { cond: 3 }); deco('tarp', 162, y, 100.5, 0, { v: 0 }); deco('pumpset', 155, y, 85, 0, { v: 1 });
      y = y1(-1); furn('workbench', 160, y, 89, PI / 2); furn('shelfunit', 162, y, 88, 0); deco('cases', 163.5, y, 90.5, .3); }
    // laundry (B1): folding tables down the middle, linen where it was dropped
    { const y = y1(-1); for (let x = 132; x <= 152; x += 5) { furn('table', x, y, 128, 0); furn('table', x + 1, y, 128, 0); deco(pick(['sheet', 'gowns']), x + .9, y + .8125, 128.4, R() * 3); deco('wastebag', x + .5, y, 130.5, R()); }
      for (let x = 134; x <= 150; x += 8) furn('linencart', x, y, 132, 0, { cond: 3 }); deco('gowns', 140, y, 121, 1); deco('leak', 146, y + 2, 125, 0); }
  }
  // ---- life pass: every room gets what people left in it before the collapse (desks, mugs, photos, charts, coats), then what the
  // months after did to it (dust, water, looting, someone camping, a fight, nature coming in). Room 214's ward (tower floor 2) is already
  // dressed by hand and is skipped. Everything here is ordinary decor, so Lucas can move or delete any of it in the studio.
  { const SH = { desk: .8125, table: .8125, bedcab: .9375, otable: .9375, filing: 1.375, cabinet: 1, workbench: 1 };
    const wallish = n => n !== 'air' && n !== 'furn' && n !== 'collide' && !n.startsWith('door') && !/win|Win|glass|Glass|spandrel|obs|curtain|rail|Rail|grate|plant|ivy|Stair|stair|ladder/.test(n);
    const signs = decor.filter(d => d.type === 'deptsign' && d.text);
    const used = new Set(); for (const d of decor) used.add([Math.floor(d.x), Math.floor(d.y + .05), Math.floor(d.z)].join());
    const doorNear = new Set(); for (const d of doors) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) doorNear.add([d.x + a, d.y, d.z + b].join());
    const inRm = (rm, x, z) => x > rm.x0 && x < rm.x1 + 1 && z > rm.z0 && z < rm.z1 + 1;
    const kindOf = rm => { const y0 = lvY(rm.L), t = signs.filter(g => g.y > y0 && g.y < y0 + 4 && g.x > rm.x0 - 1.6 && g.x < rm.x1 + 2.6 && g.z > rm.z0 - 1.6 && g.z < rm.z1 + 2.6).map(g => g.text).join(' ');
      const fs = furniture.filter(f => f.y === y1(rm.L) && inRm(rm, f.x, f.z)).map(f => f.type);
      if (/MEDICAL STAFF|OFFICE|ADMIN|DIRECTOR|FINANCE|HUMAN|BOARD|CONFERENCE|\bIT\b|RECORDS|ADMISSIONS|INTERVIEW|SECURITY|COMMAND|CONSULT|CHAPLAIN/.test(t)) return 'office';
      if (/STAFF/.test(t)) return 'staff'; if (/STORE|LINEN|SUPPLY|STERILE|FILM|TOOL|WASTE|PHARMACY|ARCHIVE|SAMPLE|SERVER|SHELTER|SWITCH|BATTERY|PLANT/.test(t)) return 'store';
      if (fs.some(f => f === 'hospbed' || f === 'cot')) return 'patient';
      if (/EXAM|CLINIC|TRIAGE|BAY|TRAUMA|OBSERVATION|ISOLATION|X-RAY|ULTRASOUND|THEATRE|SCRUB|RECOVERY|LAB|CT |MRI|RADIOLOGY|CONTROL|DELIVERY|NURSERY|MORGUE|REHAB/.test(t)) return 'clinic';
      return fs.includes('desk') ? 'office' : 'other'; };
    const free = rm => { const y = y1(rm.L), c = []; for (let z = rm.z0; z <= rm.z1; z++) for (let x = rm.x0; x <= rm.x1; x++) { const k = x + ',' + y + ',' + z; if (get(x, y, z) === 'air' && get(x, y - 1, z) !== 'air' && !used.has(k) && !doorNear.has(k)) c.push([x, z]); } return c; };
    const slots = rm => { const y = y1(rm.L) + 1, w = [], ok = (x, z) => !doorNear.has(x + ',' + y1(rm.L) + ',' + z), wl = (x, z) => wallish(get(x, y, z)) && wallish(get(x, y + 1, z)); /* solid at 1 and 2 m: a sill under glass is not a wall */
      for (let z = rm.z0; z <= rm.z1; z++) { if (ok(rm.x0, z) && wl(rm.x0 - 1, z)) w.push([rm.x0, z + .5, 1, 0]); if (ok(rm.x1, z) && wl(rm.x1 + 1, z)) w.push([rm.x1 + 1, z + .5, -1, 0]); }
      for (let x = rm.x0; x <= rm.x1; x++) { if (ok(x, rm.z0) && wl(x, rm.z0 - 1)) w.push([x + .5, rm.z0, 0, 1]); if (ok(x, rm.z1) && wl(x, rm.z1 + 1)) w.push([x + .5, rm.z1 + 1, 0, -1]); }
      for (let i = w.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [w[i], w[j]] = [w[j], w[i]]; } return w; };
    const outer = rm => { const y = y1(rm.L) + 1; for (let z = rm.z0; z <= rm.z1; z++) for (const x of [rm.x0 - 1, rm.x1 + 1]) if (/win|Win|glass|Glass|spandrel|boarded/.test(get(x, y, z))) return true;
      for (let x = rm.x0; x <= rm.x1; x++) for (const z of [rm.z0 - 1, rm.z1 + 1]) if (/win|Win|glass|Glass|spandrel|boarded/.test(get(x, y, z))) return true; return false; };
    const GR = ['gr_dead', 'gr_meds', 'gr_roof', 'gr_bitten', 'gr_forgive', 'gr_help'], NOTES = ['THIS ROOM IS TAKEN', 'DAY 41', 'WATER BOIL FIRST', 'NO MEDS LEFT', 'KNOCK TWICE', 'MOM WE WENT TO|THE HIGH SCHOOL', 'DONT GO TO B2', 'GONE TO THE ROOF', 'BITTEN = OUT'];
    const dress = (rm, kind) => { const y = y1(rm.L), W = slots(rm), area = (rm.x1 - rm.x0 + 1) * (rm.z1 - rm.z0 + 1), big = area > 40 ? 2 : 1;
      const tops = furniture.filter(f => SH[f.type] && !f.tilt && f.y === y && inRm(rm, f.x, f.z));
      const floor = (type, o = {}) => { const c = free(rm); if (!c.length) return null; const [x, z] = pick(c); used.add(x + ',' + y + ',' + z); return deco(type, x + .2 + R() * .6, y, z + .2 + R() * .6, R() * 6.28, o); };
      const onTop = (f, type, o = {}) => deco(type, f.x + (R() - .5) * .5, f.y + SH[f.type], f.z + (R() - .5) * .36, R() * 6.28, o);
      const wall = (fn) => { const s2 = W.pop(); if (s2) fn(...s2); };
      const wDecal = (kind2, w, h, yo, o = {}) => wall((x, z, nx, nz) => decal(kind2, x + nx * .02, y + yo, z + nz * .02, w, h, wallRy(nx, nz), o));
      const wProp = (type, yo, o = {}) => wall((x, z, nx, nz) => wallProp(type, x, y + yo, z, nx, nz, o));
      const fDecal = (kind2, w, h, o = {}) => decal(kind2, rm.x0 + .5 + R() * (rm.x1 - rm.x0), y + .01, rm.z0 + .5 + R() * (rm.z1 - rm.z0), w, h, R() * 6.28, { floor: true, ...o });
      const fewOf = (f, list, n) => { const l = [...list]; for (let i = 0; i < n && l.length; i++) onTop(f, l.splice(Math.floor(R() * l.length), 1)[0]); };
      // before: the room as it was used
      if (kind === 'office') { for (const f of tops) fewOf(f, f.type === 'filing' ? ['binders', 'evbox', 'dflowers', 'papers'] : ['mug', 'papers', 'deskset', 'deskphone', 'photoframe', 'keyboard', 'binders', 'tissuebox', 'snacks', 'desklamp', 'glasses', 'pchart'], f.type === 'filing' ? 1 : 3);
        floor('wastebin'); if (chance(.3)) floor('cplanter'); if (chance(.35)) floor('coatrack'); else if (chance(.4)) wProp('wallcoat', 1.1); if (chance(.2)) floor('pbag');
        if (chance(.6)) wDecal('calendar', .5, .7, 1.2); if (chance(.4)) wProp('poster', 1.3, { v: pick([0, 1, 2]) }); if (chance(.35)) wProp('bboard', 1.1); if (chance(.4)) wProp('hclock', 2.2); if (chance(.25)) wDecal('photos', .6, .45, 1.3); }
      else if (kind === 'patient') { for (const f of tops) fewOf(f, ['cards', 'dflowers', 'mealtray', 'tissuebox', 'glasses', 'cellphone', 'mug', 'books', 'photoframe', 'vase'], 2);
        if (chance(.6)) floor('slippers'); if (chance(.4)) floor('pbag'); if (chance(.4)) floor('wastebin'); if (rm.L === 3 && rm.z1 < 90) floor('teddy');
        if (chance(.35)) wDecal('drawing', .6, .6, 1.4); if (chance(.3)) wProp('whiteboard', 1.4); }
      else if (kind === 'clinic') { for (const f of tops) fewOf(f, ['gloveboxes', 'pchart', 'stethoscope', 'papers', 'tissuebox', 'basin', 'mug', 'bpcuff'].filter(t => t !== 'bpcuff'), 2);
        floor('wastebin'); if (chance(.4)) floor('biobin'); if (chance(.3)) wProp('wallcoat', 1.1); if (chance(.5)) wProp('poster', 1.3, { v: pick([0, 1, 2]) }); if (chance(.4)) wProp('sharps', 1.2); if (chance(.4)) wProp('sanitizer', 1.2); if (chance(.3)) wProp('hclock', 2.2); }
      else if (kind === 'staff') { for (const f of tops) fewOf(f, ['mug', 'mug', 'coffee', 'microwave', 'snacks', 'papers', 'cards', 'cellphone'], 3);
        floor('wastebin'); floor('coatrack'); if (chance(.5)) floor('pbag'); wProp('bboard', 1.1); wDecal('calendar', .5, .7, 1.2); if (chance(.5)) wDecal('photos', .6, .45, 1.3); }
      else if (kind === 'store') { for (let i = 0; i < big; i++) floor(pick(['cases', 'archive', 'evbox'])); if (chance(.5)) floor('mopbucket'); if (chance(.3)) wDecal('board', .9, .6, 1.2); }
      else { if (chance(.4)) floor('wastebin'); if (chance(.3)) wProp('poster', 1.3, { v: pick([0, 1, 2]) }); }
      // after: dust and water for everyone, then what happened in this room
      fDecal(pick(['dirt', 'dirt', 'dustprints', 'scuff']), 1.5 + R() * 2, 1.5 + R() * 2); if (chance(.5)) wDecal('cobweb', .8, .8, 2.45); if (chance(.35)) wDecal(pick(['water', 'stain', 'peel']), 1 + R(), 1.2 + R(), .9);
      if (rm.L < 0 || chance(.15)) wDecal('mold', 1.2 + R(), 1 + R(), .4 + R()); if (chance(.22)) floor('ctiles');
      const fate = R(), nat = outer(rm);
      if (fate < .38) { if (chance(.5)) floor(pick(['masks', 'gloves', 'papers'])); }
      else if (fate < .7) { floor('drawerspill'); if (big > 1 || chance(.4)) floor('drawerspill'); fDecal('papers', 1.5, 1.2); if (chance(.5)) floor('glass'); if (kind === 'clinic' || kind === 'store') floor('pillspill');
        for (const f of furniture) if ((f.type === 'vchair' || f.type === 'ochair') && f.y === y && inRm(rm, f.x, f.z) && chance(.6)) f.tilt = true;
        if (chance(.25)) { floor('spraycan'); wDecal(pick(GR), 1.4, .8, 1.2); } if (chance(.3)) floor('clipspill'); }
      else if (fate < .8) { floor(chance(.5) ? 'bedroll' : 'sleeparea'); floor('canpile'); floor('candles'); if (chance(.6)) floor('evacbag'); if (chance(.5)) floor('jugs'); if (chance(.4)) floor('campstove');
        if (chance(.5)) { const t = floor('firetin'); if (t) wDecal('soot', 1, 1.4, .6); } wDecal('tally', .6, .5, 1.3); wProp('notice', 1.4, { text: pick(NOTES), cond: 3 }); }
      else if (fate < .88) { fDecal(pick(['trail', 'blood']), 1.2, 1.6, { age: 4 }); wDecal('blood', .8, .9, .8 + R(), { age: 4 }); wDecal('scratches', .8, 1, 1); floor('glass'); if (chance(.5)) floor('masks');
        if (chance(.5)) wDecal(pick(['gr_bitten', 'gr_dead']), 1.4, .8, 1.3); for (const f of furniture) if ((f.type === 'vchair' || f.type === 'ochair') && f.y === y && inRm(rm, f.x, f.z)) f.tilt = true; }
      else { fDecal('leaves', 1.6, 1.4); if (nat) { floor('leafpile'); if (chance(.6)) floor('weeds'); if (chance(.4)) wDecal('vines', 1.2, 1.8, .2); if (chance(.3)) floor('pigeons'); if (chance(.4)) floor('birdnest'); } else if (chance(.4)) floor('rats'); } };
    // furnish: a room with less than one piece of furniture per 6 m2 gets the furniture its kind needs, along the walls (tall pieces only
    // against solid wall, never under a window), desks with a chair in front, a meeting or staff table in the middle of bigger rooms
    const furnish = (rm, kind) => { const y = y1(rm.L), area = (rm.x1 - rm.x0 + 1) * (rm.z1 - rm.z0 + 1);
      const have = furniture.filter(f => f.y === y && inRm(rm, f.x, f.z)).reduce((n, f) => n + f.cells.length, 0); if (have * 6 >= area) return;
      const WC = []; for (let z = rm.z0; z <= rm.z1; z++) { WC.push([rm.x0, z, 1, 0, rm.x0 - 1, z]); WC.push([rm.x1, z, -1, 0, rm.x1 + 1, z]); } for (let x = rm.x0; x <= rm.x1; x++) { WC.push([x, rm.z0, 0, 1, x, rm.z0 - 1]); WC.push([x, rm.z1, 0, -1, x, rm.z1 + 1]); }
      for (let i = WC.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [WC[i], WC[j]] = [WC[j], WC[i]]; }
      const atWall = (type, o = {}) => { const tall = Wd.TALL.has(type); for (const w of WC) { const [x, z, nx, nz, wx, wz] = w; if (doorNear.has(x + ',' + y + ',' + z) || !wallish(get(wx, y + 1, wz)) || (tall && !wallish(get(wx, y + 2, wz)))) continue;
          if (doorNear.has((x + (nx ? 0 : 1)) + ',' + y + ',' + (z + (nz ? 0 : 1)))) continue; const f = furn(type, x, y, z, wallRy(nx, nz), o); if (f) { WC.splice(WC.indexOf(w), 1); return { f, x, z, nx, nz }; } } return null; };
      const desk = (cond) => { const d = atWall('desk', { cond }); if (d) furn('ochair', d.x + d.nx, y, d.z + d.nz, wallRy(d.nx, d.nz) + PI, { tilt: chance(.15) }); return d; };
      const midTable = (type, chair) => { const cx = Math.floor((rm.x0 + rm.x1) / 2), cz = Math.floor((rm.z0 + rm.z1) / 2); if (!furn(type, cx, y, cz, 0)) return; furn(type, cx + 1, y, cz, 0);
        for (const [dx, dz, ry] of [[0, -1, 0], [1, -1, 0], [0, 1, PI], [1, 1, PI]]) if (chance(.85)) furn(chair, cx + dx, y, cz + dz, ry, { tilt: chance(.12) }); };
      const n = k => Math.max(1, Math.round(area / k));
      if (kind === 'office') { for (let i = 0; i < Math.min(4, n(16)); i++) desk(pick([2, 2, 3])); for (let i = 0; i < n(18); i++) atWall('filing', { cond: pick([2, 3]) }); atWall('bookshelf'); if (area > 24) atWall('shelfunit');
        for (let i = 0; i < Math.min(3, n(20)); i++) atWall('vchair'); if (area > 36) midTable('table', 'vchair'); atWall('cabinet'); }
      else if (kind === 'clinic') { if (!furniture.some(f => f.type === 'examtable' && f.y === y && inRm(rm, f.x, f.z))) atWall('examtable', { cond: 2 }); desk(2); atWall('medcart'); atWall('cabinet'); atWall('sink'); atWall('ivstand'); atWall('vchair');
        if (area > 30) { atWall('supplyshelf'); atWall('crashcart'); } }
      else if (kind === 'staff') { midTable('table', 'chair'); atWall('couch'); atWall('fridge'); atWall('cabinet'); atWall('sink'); for (let i = 0; i < 3; i++) atWall('mlocker', { cond: pick([2, 3]) }); }
      else if (kind === 'store') { for (let i = 0; i < Math.min(8, n(5)); i++) atWall(pick(['shelfunit', 'supplyshelf', 'supplyshelf'])); if (chance(.5)) atWall('linencart'); for (let i = 0; i < n(20); i++) atWall('medcrate'); }
      else if (kind === 'patient') { atWall('vchair'); atWall('bedcab'); }
      else if (area <= 60) { atWall('cabinet'); atWall('shelfunit'); atWall('vchair'); } };
    for (const rm of rooms) { if (rm.L === 1 && rm.x0 >= T.x0 && rm.x1 <= T.x1 && rm.z0 >= T.z0 && rm.z1 <= T.z1) continue; /* Room 214's ward, dressed by hand */ if (rm.chapel) continue;
      if ((rm.x1 - rm.x0 + 1) * (rm.z1 - rm.z0 + 1) < 6) continue; const k = kindOf(rm); furnish(rm, k); dress(rm, k); }
    // interior wall finishes: every room and corridor paints the faces of its walls that look into it (Wd.FINISHES via block state),
    // so a partition between two rooms can be tiled on one side and painted on the other. Takes no space: nothing in a room moves.
    { const FN = { green: 1, wood: 2, tile: 3, paper: 4, vinyl: 5, lead: 6, block: 7 }, inB = (rm, W2) => rm.x0 >= W2.x0 && rm.x1 <= W2.x1 && rm.z0 >= W2.z0 && rm.z1 <= W2.z1;
      const textOf = rm => { const y0 = lvY(rm.L); return signs.filter(g => g.y > y0 && g.y < y0 + 4 && g.x > rm.x0 - 1.6 && g.x < rm.x1 + 2.6 && g.z > rm.z0 - 1.6 && g.z < rm.z1 + 2.6).map(g => g.text).join(' '); };
      const finFor = (rm, kind, t) => { if (rm.chapel) return FN.wood; const old = inB(rm, ORIG);
        if (rm.L < 0) return /MORGUE|MORTUARY/.test(t) ? FN.tile : FN.block;
        if (/CT SCANNER|X-RAY|MRI|RADIOLOGY|ULTRASOUND|FILM|CONTROL/.test(t)) return FN.lead;
        if (/THEATRE|SCRUB|STERILE|LAB |LAB\b|DECONTAMINATION|ISOLATION|TRAUMA|KITCHEN|RECOVERY/.test(t)) return FN.tile;
        if (rm.chapel || /CHAPEL|DIRECTOR|BOARD|CONFERENCE|CHAPLAIN/.test(t)) return FN.wood;
        if (/REHAB/.test(t)) return FN.vinyl; if (/NURSERY|DELIVERY|PLAYROOM|PAEDIATRIC/.test(t) || (rm.L === 3 && inB(rm, T))) return FN.paper;
        if (kind === 'office') return old || rm.L === 4 ? FN.wood : FN.green; if (kind === 'store') return FN.block; if (kind === 'staff' || old) return FN.green; return FN.vinyl; };
      const paintRm = (rm, f) => { for (let y = lvY(rm.L) + 1; y <= lvY(rm.L) + 3; y++) { const one = (x, z, neg) => { if (!inb(x, y, z)) return; const n = get(x, y, z); if (n === 'air' || !Wd.B[n] || !Wd.DEF[Wd.B[n]].fin) return; const k = at(x, y, z); states.set(k, Wd.withFin(states.get(k) || 0, neg, f)); };
          for (let z = rm.z0; z <= rm.z1; z++) { one(rm.x0 - 1, z, false); one(rm.x1 + 1, z, true); } for (let x = rm.x0; x <= rm.x1; x++) { one(x, rm.z0 - 1, false); one(x, rm.z1 + 1, true); } } };
      for (const rm of rooms) { const t = textOf(rm); paintRm(rm, finFor(rm, kindOf(rm), t)); }
      for (const c of corridors) paintRm(c, c.L < 0 ? FN.block : inB(c, ORIG) ? FN.green : FN.vinyl); }
    // corridors: notices and posters from before, dirt, water, missing-person posters and the odd message after
    for (const c of corridors) { if (c.L === 1 && c.x0 >= T.x0 && c.x1 <= T.x1 && c.z0 >= T.z0 && c.z1 <= T.z1) continue; const y = y1(c.L), W = slots(c), len = c.alongX ? c.x1 - c.x0 : c.z1 - c.z0;
      for (let i = 0; i < len / 7; i++) { const s2 = W.pop(); if (!s2) break; const [x, z, nx, nz] = s2, k = R();
        if (k < .3) wallProp(pick(['poster', 'bboard', 'sanitizer']), x, y + 1.3, z, nx, nz, { v: pick([0, 1, 2]) }); else if (k < .55) decal('missing', x + nx * .02, y + 1.3 + R() * .3, z + nz * .02, .45, .6, wallRy(nx, nz));
        else if (k < .75) decal(pick(['water', 'stain', 'peel', 'mold']), x + nx * .02, y + .6 + R(), z + nz * .02, 1 + R(), 1 + R(), wallRy(nx, nz)); else if (k < .85) decal(pick(GR), x + nx * .02, y + 1.2, z + nz * .02, 1.4, .8, wallRy(nx, nz));
        else if (k < .92) wallProp('notice', x, y + 1.4, z, nx, nz, { text: pick(NOTES), cond: 3 }); }
      for (let i = 0; i < len / 9; i++) decal(pick(['dirt', 'dustprints', 'wheeltrack', 'papers']), c.x0 + .5 + R() * (c.x1 - c.x0), y + .01, c.z0 + .5 + R() * (c.z1 - c.z0), 1.4 + R() * 2, 1 + R(), c.alongX ? 0 : PI / 2, { floor: true }); } }
  // ---- final clean-up (found by the audit in test/rgh.js) ----
  // nothing parked in a doorway: furniture on the cell either side of a door slides along the wall, or is dropped;
  // furniture with nothing under it (a stair hole cut later) is dropped; ceiling lights in rooms without ceiling tiles go up to the slab;
  // floor props that ended up inside a car or a solid prop's collision cells are dropped
  { const fAt = new Map(); furniture.forEach(f => f.cells.forEach(c => fAt.set(c.join(), f)));
    const front = new Set(); for (const d of doors) { const [ax, az] = d.axis === 'x' ? [1, 0] : [0, 1]; for (const sg of [1, -1]) for (const dy of [0, 1]) front.add([d.x + ax * sg, d.y + dy, d.z + az * sg].join()); }
    for (const k of front) { const [x, y, z] = k.split(',').map(Number); const b = get(x, y, z); if (b !== 'air' && b !== 'furn' && b !== 'doorO' && b !== 'doorC' && b !== 'collide' && !/Stair|Slab|stair|slab|ramp/.test(b)) set(x, y, z, 0); }
    const drop = f => { f.cells.forEach(c => { if (get(...c) === 'furn') set(...c, 0); fAt.delete(c.join()); }); furniture.splice(furniture.indexOf(f), 1); };
    const move = (f, dx, dz) => { const nc = f.cells.map(([x, y, z]) => [x + dx, y, z + dz]);
      if (nc.some(([x, y, z]) => !inb(x, y, z) || (get(x, y, z) !== 'air' && fAt.get([x, y, z].join()) !== f) || front.has([x, y, z].join()) || get(x, y - 1, z) === 'air')) return false;
      f.cells.forEach(c => { set(...c, 0); fAt.delete(c.join()); }); f.cells = nc; nc.forEach(c => { set(...c, 'furn'); fAt.set(c.join(), f); }); f.x += dx; f.z += dz; return true; };
    for (const d of doors) { const along = d.axis === 'x' ? [[0, 1], [0, -1], [0, 2], [0, -2], [0, 3], [0, -3]] : [[1, 0], [-1, 0], [2, 0], [-2, 0], [3, 0], [-3, 0]]; const [ax, az] = d.axis === 'x' ? [1, 0] : [0, 1];
      for (const sg of [1, -1]) { const f = fAt.get([d.x + ax * sg, d.y, d.z + az * sg].join()); if (!f || f.id === 'player_bed') continue; if (!along.some(([dx, dz]) => move(f, dx, dz))) drop(f); } }
    for (const f of [...furniture]) if (f.cells.some(([x, y, z]) => y === f.y && get(x, y - 1, z) === 'air')) drop(f);
    for (const o of decor) if (o.type === 'light') for (let k = 0; k < 2 && get(Math.floor(o.x), o.y, Math.floor(o.z)) === 'air' && get(Math.floor(o.x), o.y + 1, Math.floor(o.z)) !== 'air'; k++) o.y += 1;
    for (let i = decor.length - 1; i >= 0; i--) { const o = decor[i]; if (o.type === 'light' || o.type === 'decal' || o.type === 'letters') continue; if (get(Math.floor(o.x), Math.floor(o.y + .05), Math.floor(o.z)) === 'collide') decor.splice(i, 1); } }
  // ---- elbow room: a survivor (0.6 m across, 1.75 m tall) must be able to walk into every room and get to what is in it ----
  // Per floor, free cells split into spaces by walls, partitions, doors and furniture. A space with a door is a room you can walk into;
  // a pocket of floor with no door, closed off by furniture, is a dead corner nobody can reach: the piece shutting it moves to a free
  // wall spot in the same room, or goes. Rooms where furniture covers more than half the floor lose loose pieces (not against a wall)
  // until you can move around. Things that sat on a removed piece go with it.
  { const fAt = new Map(); furniture.forEach(f => f.cells.forEach(c => fAt.set(c.join(), f)));
    const walk = n => n === 'air' || n === 'doorO' || n === 'doorC' || /Stair|Slab|stair|slab|ramp|ceil|Tile$/.test(n);
    const body = n => n === 'air' || n === 'doorO' || n === 'doorC' || /ceil|sign|vine|ivy|Tile$/.test(n);
    const keep = f => f.id || f.type === 'hospbed' && f.y === y1(1) && f.x > 159 && f.x < 167 && f.z > 87 && f.z < 94;
    let moved = 0, dropped = 0, pockets = 0;
    const dropF = f => { f.cells.forEach(c => { if (get(...c) === 'furn') set(...c, 0); fAt.delete(c.join()); }); furniture.splice(furniture.indexOf(f), 1);
      for (let i = decor.length - 1; i >= 0; i--) { const o = decor[i]; if (o.type === 'light' || o.type === 'decal' || o.mount) continue; if (f.cells.some(([x, y, z]) => Math.floor(o.x) === x && Math.floor(o.z) === z && o.y > y + .2 && o.y < y + 2.6)) decor.splice(i, 1); } };
    for (let L = -2; L <= 4; L++) { const y = y1(L);
      const space = (x, z) => inb(x, y, z) && walk(get(x, y, z)) && body(get(x, y + 1, z)) && get(x, y - 1, z) !== 'air' && get(x, y, z) !== 'doorO' && get(x, y, z) !== 'doorC';
      const isDoor = (x, z) => { const n = get(x, y, z); return n === 'doorO' || n === 'doorC'; };
      const label = () => { const lab = new Int32Array(SX * SZ).fill(-1), comps = []; for (let z0 = 0; z0 < SZ; z0++) for (let x0 = 0; x0 < SX; x0++) { if (lab[z0 * SX + x0] >= 0 || !space(x0, z0)) continue;
          const c = { cells: [], door: false, furn: new Set(), id: comps.length }; const q = [[x0, z0]]; lab[z0 * SX + x0] = c.id;
          while (q.length) { const [x, z] = q.pop(); c.cells.push([x, z]); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + a, zz = z + b; if (!inb(xx, y, zz)) continue;
              if (isDoor(xx, zz)) c.door = true; const f = fAt.get([xx, y, zz].join()); if (f) c.furn.add(f);
              if (lab[zz * SX + xx] >= 0 || !space(xx, zz)) continue; lab[zz * SX + xx] = c.id; q.push([xx, zz]); } }
          // open to the sky (roof, yard) or a big hall: not a room
          c.roofed = c.cells.every(([x, z]) => { for (let k = 2; k <= 4; k++) if (get(x, y + k, z) !== 'air') return true; return false; }); comps.push(c); }
        return { lab, comps }; };
      // 1. dead pockets
      for (let pass = 0; pass < 3; pass++) { const { lab, comps } = label(); let changed = false;
        for (const c of comps) { if (c.door || !c.roofed || c.cells.length > 150 || !c.furn.size) continue; pockets++;
          // a piece between this pocket and a room with a door
          const cand = [...c.furn].filter(f => !keep(f) && f.cells.some(([x, , z]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const k = lab[(z + b) * SX + x + a]; return k >= 0 && comps[k].door; })));
          if (!cand.length) continue; cand.sort((a, b) => a.cells.length - b.cells.length); const f = cand[0];
          const room = comps[f.cells.map(([x, , z]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => lab[(z + b) * SX + x + a]).find(k => k >= 0 && comps[k].door)).find(k => k !== undefined)];
          // move it into the pocket's own wall side if the pocket is at a wall (the room keeps the piece, the gap closes up), else drop
          let done = false; if (f.cells.length === 1 && !Wd.TALL.has(f.type)) for (const [x, z] of c.cells) { const wallN = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => { const n = get(x + a, y, z + b); return n !== 'air' && n !== 'furn' && !walk(n); });
              if (!wallN) continue; set(...f.cells[0], 0); fAt.delete(f.cells[0].join()); f.cells = [[x, y, z]]; set(x, y, z, 'furn'); fAt.set([x, y, z].join(), f);
              for (const o of decor) if (o.type !== 'light' && o.type !== 'decal' && !o.mount && Math.abs(o.x - f.x) < .5 && Math.abs(o.z - f.z) < .5 && o.y > y + .2 && o.y < y + 2) { o.x += x + .5 - f.x; o.z += z + .5 - f.z; }
              f.x = x + .5; f.z = z + .5; f.ry = Math.atan2(-wallN[0], -wallN[1]); moved++; done = true; break; }
          if (!done) { dropF(f); dropped++; } changed = true; void room; }
        if (!changed) break; }
      // 2. crowded rooms: furniture over half the floor of a small room
      const { comps } = label();
      for (const c of comps) { if (!c.door || !c.roofed || c.cells.length > 60) continue; let fc = 0; for (const f of c.furn) fc += f.cells.filter(([, yy]) => yy === y).length;
        const loose = [...c.furn].filter(f => !keep(f) && f.cells.every(([x, , z]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => { const n = get(x + a, y, z + b); return walk(n) || n === 'furn'; })));
        while (fc > c.cells.length * .9 && loose.length) { const f = loose.pop(); fc -= f.cells.filter(([, yy]) => yy === y).length; c.cells.push(...f.cells.filter(([, yy]) => yy === y).map(([x, , z]) => [x, z])); dropF(f); dropped++; } } }
    buildHospital.elbow = { pockets, moved, dropped }; }
  // the opening ward (where the player wakes): fittings stay up, so the first corridor the player sees is not a row of swinging panels
  for (const o of decor) if (o.type === 'light' && o.x >= 138 && o.x <= 168 && o.z >= 80 && o.z <= 112 && o.y >= lvY(1) && o.y < lvY(2)) o.cond = Math.min(o.cond, 2);
  // wall props onto the real wall face. Everything here is placed against the cell face (.04 / .96), which is right for brick and
  // block walls; a partition is a thin board in the middle of its cell (.4375-.5625), so signs, boards, clocks and decals hung on
  // one floated half a metre out into the room. Signs put one cell short (in the corridor, a metre off the wall) are pulled in too.
  { const WALLP = new Set(['deptsign', 'firealarm', 'extcab', 'grabrail', 'roomplate', 'dirsign', 'bboard', 'whiteboard', 'sharps', 'walltv', 'headwall', 'vitals', 'callcord', 'examlight', 'hazsign', 'wallbars', 'poster', 'letters', 'notice', 'sanitizer', 'bmspanel', 'stainedglass', 'hymnboard', 'prayerboard', 'photowall', 'fountain', 'nowserving', 'hclock', 'apronrack', 'qtape', 'wallcoat', 'xray', 'xrayon', 'instrack', 'tvmount', 'mirror', 'paspeaker', 'switchplate', 'towelpaper', 'soap', 'aed', 'maghold', 'nameslot', 'blinds']);
    // how far each model reaches behind its origin (most are centred on it): the origin sits that far off the wall, so the back is on the face
    const HD = { firealarm: .063, extcab: .156, grabrail: .047, roomplate: .063, bboard: .094, whiteboard: .063, sharps: .156, walltv: .281, headwall: .125, vitals: .438, callcord: .094, examlight: .469, sanitizer: .094, bmspanel: .219, fountain: .281, hclock: .063, apronrack: .188, xray: .156, instrack: .094, deptsign: .031, dirsign: .031, hazsign: .031, poster: .031, qtape: .031, xrayon: .02,
      wallbars: 0, letters: 0, notice: 0, stainedglass: 0, hymnboard: 0, prayerboard: 0, nowserving: 0, wallcoat: 0, photowall: 0 };
    const kindOf = n => { if (n === 'air' || n === 'furn') return 0; const id = Wd.B[n]; if (id === undefined) return 2; const D = Wd.DEF[id]; if (D.conn === 'part') return 1; if (D.conn === 'win') return 3; if (!D.solid || D.shape || D.conn) return 0; return 2; };
    // a sign in open air (over a corridor, under the drop ceiling) hangs from the ceiling on two rods
    const hangUp = o => { const top = o.y + .5, x = Math.floor(o.x), z = Math.floor(o.z); for (let y = Math.floor(top); y <= Math.floor(top) + 2; y++) { const n = get(x, y, z); let under = -1;
      if (/^ceil/.test(n)) under = y + .875; else if (kindOf(n) === 2) under = y; if (under < 0) continue; const len = under - top; if (len > .02 && len < 1.5) o.hang = Math.round(len * 100) / 100; return; } };
    const isPn = n => kindOf(n) === 1 || n === 'doorC' || n === 'doorO';
    for (const o of decor) { const wallish = o.type === 'decal' ? !o.floor && !o.ceil : WALLP.has(o.type); if (!wallish) continue;
      const nx = Math.round(Math.sin(o.ry || 0)), nz = Math.round(Math.cos(o.ry || 0)); if (Math.abs(nx) + Math.abs(nz) !== 1 || Math.abs(Math.sin(o.ry || 0) - nx) > .02 || Math.abs(Math.cos(o.ry || 0) - nz) > .02) continue;
      const cy = Math.floor(o.y + (o.type === 'decal' ? 0 : .15)), p = nx ? o.x : o.z, sgn = nx || nz;
      // walk back (against the normal) cell by cell until a wall cell
      const c0 = Math.floor(p), cellAt = cc => nx ? get(cc, cy, Math.floor(o.z)) : get(Math.floor(o.x), cy, cc); let hit = 0, cell = 0;
      { const k0 = kindOf(cellAt(c0)); if (k0 === 2) continue; if (k0 === 1) { hit = 1; cell = c0; } } // just inside the wall cell's face (decals at .96)
      for (let k = 1; k <= 2 && !hit; k++) { const n = cellAt(c0 - sgn * k); hit = kindOf(n); cell = c0 - sgn * k; if (!hit && n !== 'air') break; }
      if (hit === 1) { const fx = nx ? cell : Math.floor(o.x), fz = nx ? Math.floor(o.z) : cell, runX = isPn(get(fx - 1, cy, fz)) || isPn(get(fx + 1, cy, fz)), runZ = isPn(get(fx, cy, fz - 1)) || isPn(get(fx, cy, fz + 1));
        if (nx ? runX && !runZ : runZ && !runX) continue; } // the end of a run, not its face: leave it
      if (!hit) { if (o.type === 'deptsign') hangUp(o); continue; } const face = sgn > 0 ? cell + 1 : cell, gap = (p - face) * sgn; // gap from the cell face, as placed
      let want = gap; if (hit === 1 && cell === c0 && gap < -.05) want = .036; else if (gap > .35 && gap < 1.15) want = .036; else if (gap < -.05 || gap > .35) { if (o.type === 'deptsign' && gap > 1) hangUp(o); continue; } // put in the middle of the cell or a metre short: pull it onto the wall
      if (hit === 3 && o.type === 'decal') hit = 4; // drawings and notes taped to the glass
      if (hit === 3) { const base = ylo => { let yb = ylo; while (yb > 0 && kindOf(nx ? get(cell, yb, Math.floor(o.z)) : get(Math.floor(o.x), yb, cell)) === 3) yb--; return nx ? get(cell, yb, Math.floor(o.z)) : get(Math.floor(o.x), yb, cell); };
        const fillB = base(cy), tall = o.type === 'headwall' || o.type === 'vitals' || o.type === 'walltv' ? 1 : 0; if (kindOf(fillB) !== 2) continue; // a bed-head or monitor on a window: brick that bay up, as a real bed wall is
        for (let dy = -1; dy <= tall + 1; dy++) { const yy = cy + dy, n = nx ? get(cell, yy, Math.floor(o.z)) : get(Math.floor(o.x), yy, cell); if (kindOf(n) === 3) { if (nx) set(cell, yy, Math.floor(o.z), fillB); else set(Math.floor(o.x), yy, cell, fillB); } } hit = 2; }
      if (o.type === 'grabrail' && o.v === undefined) o.v = 0; /* straight rail: the fold-up looks stand off the wall */
      if (o.type !== 'decal' && HD[o.type] !== undefined) want = HD[o.type] + .006;
      const surf = hit === 1 ? face - sgn * .4375 : hit === 4 ? face - sgn * .47 : face, np = surf + sgn * Math.max(.012, want);
      if (nx) o.x = np; else o.z = np; }
    // last check: anything still not touching a wall (a sign over a door at the top of a stair core where the wall stops, a notice in
    // open air, a poster with nothing behind it) turns to the nearest wall within reach; a sign with a ceiling over it hangs from rods;
    // what has neither goes. Things on glass: only paper (decals, notices) is taped to it.
    const surfBack = (o, nx, nz, cy) => { const p = nx ? o.x : o.z, sgn = nx || nz, c0 = Math.floor(p), cellAt = cc => nx ? get(cc, cy, Math.floor(o.z)) : get(Math.floor(o.x), cy, cc);
      for (let k = 0; k <= 2; k++) { const cell = c0 - sgn * k, kd = kindOf(cellAt(cell)); if (!kd) { if (cellAt(cell) !== 'air' && k) return null; continue; }
        const surf = kd === 2 ? (sgn > 0 ? cell + 1 : cell) : kd === 1 ? cell + .5 + sgn * .0625 : cell + .5 + sgn * .03; return { gap: (p - surf) * sgn, surf, kd }; } return null; };
    const PAPER = new Set(['notice', 'letters', 'poster']); let rehung = 0, gone = 0;
    for (let i = decor.length - 1; i >= 0; i--) { const o = decor[i]; const wallish = o.type === 'decal' ? !o.floor && !o.ceil : WALLP.has(o.type); if (!wallish || o.hang) continue;
      const nx = Math.round(Math.sin(o.ry || 0)), nz = Math.round(Math.cos(o.ry || 0)); if (Math.abs(nx) + Math.abs(nz) !== 1) continue;
      const cy = Math.floor(o.y + (o.type === 'decal' ? 0 : .15)), hd = o.type === 'decal' ? 0 : HD[o.type] ?? .05, paper = o.type === 'decal' || PAPER.has(o.type);
      const ok = r => r && r.gap > -.06 && r.gap < hd + .12 && (r.kd !== 3 || paper);
      if (ok(surfBack(o, nx, nz, cy))) continue;
      if (o.type === 'deptsign') { hangUp(o); if (o.hang) { rehung++; continue; } }
      let best = null; for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const r = surfBack(o, ax, az, cy); if (r && r.gap > -.06 && r.gap < .8 && (r.kd !== 3 || paper) && (!best || r.gap < best.r.gap)) best = { r, ax, az }; }
      if (best) { const { r, ax, az } = best, np = r.surf + (ax || az) * Math.max(.012, hd + .006); if (ax) o.x = np; else o.z = np; o.ry = wallRy(ax, az); rehung++; continue; }
      decor.splice(i, 1); gone++; }
    buildHospital.wallFix = { rehung, gone };
  }
  // ceiling fittings onto the drop ceiling: the tiles sit at the top of their cell (.875), but lights, smoke detectors, sprinklers,
  // vents, cables and ceiling stains were set at the bottom of that cell, so they hung almost a metre below the ceiling
  { const CEIL = new Set(['vent', 'hangsign', 'ceilcables', 'ctrack', 'sprinkler', 'smokedet', 'accesspanel', 'paspeaker', 'liftrack', 'hangtile', 'leak', 'wiring', 'icuboom']), CEILL = new Set(['panel', 'tube', 'bulb', 'surgical', 'pendant', 'downlight']);
    for (const o of decor) { const ceil = o.type === 'light' ? CEILL.has(o.kind) : o.type === 'decal' ? !!o.ceil : CEIL.has(o.type); if (!ceil) continue; const cy = Math.round(o.y); if (o.y < cy - .12 || o.y > cy + .02) continue;
      const n = get(Math.floor(o.x), cy, Math.floor(o.z)); if (n === 'ceilTile' || n === 'ceilBroken' || n === 'ceilGrid') o.y += .875; } }
  // tipped-over furniture lies toward its local -z: if that side is a wall or another piece, it falls the other way (or stays up)
  for (const ff of furniture) { if (!ff.tilt) continue; const [cx, cy, cz] = ff.cells[0], dx = Math.round(-Math.sin(ff.ry)), dz = Math.round(-Math.cos(ff.ry)); if (Math.abs(dx) + Math.abs(dz) !== 1) continue;
    const free = (sx, sz) => ff.cells.every(([x, y, z]) => get(x + sx, y, z + sz) === 'air' || ff.cells.some(c => c[0] === x + sx && c[2] === z + sz)) && get(cx + sx, cy - 1, cz + sz) !== 'air';
    if (free(dx, dz)) continue; if (free(-dx, -dz)) ff.ry += Math.PI; else ff.tilt = false; }
  // small things on tables, desks and cabinets: seat them on the real top (items were set at the wrong height on bed cabinets and
  // over the clutter baked into desk and table models), and spread out ones that overlap each other. Desks and tables become bare
  // models (v 1): their monitor, keyboard and papers are placed props, so nothing is doubled up or poking through.
  { const TOP = { desk: .8125, table: .8125, bedcab: .9375, filing: 1.375, otable: .9375, hospbed: .75, optable: .8125, workbench: 1, cabinet: 1 };
    const RAD = { papers: .26, pchart: .17, deskset: .24, keyboard: .2, desklamp: .13, pcmonitor: .22, crt: .25, basin: .16, gloveboxes: .16, binders: .15, tissuebox: .12, deskphone: .13, snacks: .11, photoframe: .1, mug: .07, glasses: .09, vase: .08, dflowers: .1, cards: .08, candles: .09, stethoscope: .12, mealtray: .2, cellphone: .07, books: .14, evbox: .14, bottles: .1, microscope: .14, centrifuge: .14, ttags: .1, ivbag: .1 };
    const FLAT = new Set(['letter', 'clipspill', 'sheet', 'sheetbody', 'bodybag', 'restraints']);
    const cellF = new Map(); for (const ff of furniture) for (const c of ff.cells) cellF.set(c.join(), ff);
    for (const ff of furniture) if ((ff.type === 'desk' || ff.type === 'table') && ff.v === undefined) ff.v = 1;
    const groups = new Map();
    for (const o of decor) { if (o.type === 'decal' || o.type === 'light' || o.type === 'letters' || o.type === 'smokedet' || o.type === 'sprinkler') continue; const fr = o.y - Math.floor(o.y); if (fr < .05) continue;
      const ff = cellF.get([Math.floor(o.x), Math.floor(o.y), Math.floor(o.z)].join()); if (!ff || ff.tilt) continue; const T = TOP[ff.type]; if (T === undefined) continue; const rel = o.y - ff.y; if (rel < T - .45 || rel > T + .35) continue;
      if (ff.type === 'hospbed') { if (FLAT.has(o.type) || rel > T - .04) continue; o.y = ff.y + T; } else if (Math.abs(rel - T) > .015) o.y = ff.y + T;
      if (ff.type === 'bedcab' && !(ff.v >= 2)) ff.v = ff.v === 1 ? 3 : 2; // its baked cup and tissues would sit under the placed things
      if (!groups.has(ff)) groups.set(ff, []); groups.get(ff).push(o); }
    const drop = new Set(), clear = (x, z, r, kept) => kept.every(k => Math.hypot(k.x - x, k.z - z) >= (r + (RAD[k.type] ?? .12)) * .9);
    const spots = ff => { const xs = ff.cells.map(c => c[0]), zs = ff.cells.map(c => c[2]), out = []; for (let x = Math.min(...xs) + .18; x <= Math.max(...xs) + .82; x += .1) for (let z = Math.min(...zs) + .18; z <= Math.max(...zs) + .82; z += .1) out.push([x, z]); return out; };
    const local = (ff, lx, lz) => { const c = Math.cos(ff.ry), sn = Math.sin(ff.ry); return [ff.x + lx * c + lz * sn, ff.z - lx * sn + lz * c]; };
    for (const ff of furniture) { if (ff.tilt || (ff.type !== 'desk' && !groups.has(ff))) continue; const items = groups.get(ff) || [], kept = [], T = TOP[ff.type];
      if (ff.type === 'desk' && !items.some(o => o.type === 'pcmonitor' || o.type === 'crt' || o.type === 'cctvmon') && ff.cond < 4) { // a bare desk still gets its screen and keyboard, as placed props
        const [mx, mz] = local(ff, -.06, -.2), [kx, kz] = local(ff, -.06, .12); const mo = { type: 'pcmonitor', x: mx, y: ff.y + T, z: mz, ry: ff.ry, sd: sd(), cond: ff.cond >= 3 ? 3 : 2 }, ko = { type: 'keyboard', x: kx, y: ff.y + T, z: kz, ry: ff.ry, sd: sd(), cond: 2 };
        decor.push(mo, ko); items.unshift(mo, ko); }
      for (const o of items) { if (FLAT.has(o.type)) continue; const r = RAD[o.type] ?? .12; if (clear(o.x, o.z, r, kept)) { kept.push(o); continue; }
        const sp = spots(ff).filter(([x, z]) => clear(x, z, r, kept)).sort((a, b) => Math.hypot(a[0] - o.x, a[1] - o.z) - Math.hypot(b[0] - o.x, b[1] - o.z))[0];
        if (sp) { o.x = sp[0]; o.z = sp[1]; kept.push(o); } else drop.add(o); }
    }
    for (let i = decor.length - 1; i >= 0; i--) if (drop.has(decor[i])) decor.splice(i, 1);
    // nothing small in mid-air: a cup, chart or screen with no furniture top and no bench, trolley or crate prop under it falls to the
    // floor (on a tipped piece or with no floor either, it goes)
    const SMALLS = new Set([...Object.keys(RAD), ...FLAT, 'cctvmon', 'deadscreen', 'cans', 'dishes', 'pillspill', 'syringe', 'scalpel', 'bandage', 'meds', 'pillbottle', 'clipboard', 'radio', 'flashlight', 'lighter', 'wallet', 'keys', 'purse', 'masks', 'gloves']);
    const holders = decor.filter(d => d.type !== 'decal' && d.type !== 'light' && d.type !== 'letters' && !SMALLS.has(d.type)); let fell = 0, lost = 0;
    for (let i = decor.length - 1; i >= 0; i--) { const o = decor[i]; if (!SMALLS.has(o.type) || o.hang) continue; const cx = Math.floor(o.x), cy = Math.floor(o.y), cz = Math.floor(o.z); if (o.y - cy < .1) continue;
      const ff = cellF.get([cx, cy, cz].join()); if (ff && !ff.tilt) continue; const fb = cellF.get([cx, cy - 1, cz].join()); if (!ff && fb && !fb.tilt && (TOP[fb.type] ?? 1) >= o.y - fb.y - .45) continue;
      if (!ff && holders.some(d => Math.abs(d.x - o.x) < .75 && Math.abs(d.z - o.z) < .75 && d.y <= o.y - .25 && d.y >= cy - .05)) continue;
      let yy = cy; while (yy > cy - 4 && get(cx, yy - 1, cz) === 'air') yy--; const below = get(cx, yy - 1, cz); if (ff || get(cx, cy, cz) !== 'air' || below === 'air' || below === 'furn' || /^(win|obs|curtain)/.test(below)) { decor.splice(i, 1); lost++; continue; } o.y = yy; fell++; }
    buildHospital.fell = { fell, lost };
    // bed curtains (a 1 m rail) must not run into a wall or partition: slide along the rail up to half a metre, or take it down
    const hard = n => n !== 'air' && n !== 'furn' && !/^ceil/.test(n);
    for (let i = decor.length - 1; i >= 0; i--) { const o = decor[i]; if (o.type !== 'curtain') continue; const ax = Math.cos(o.ry || 0), az = -Math.sin(o.ry || 0);
      const clear = (cx, cz) => { for (let t = -.5; t <= .5; t += .25) for (let dy = 0; dy <= 2; dy++) if (hard(get(Math.floor(cx + ax * t), Math.floor(o.y) + dy, Math.floor(cz + az * t)))) return false; return true; };
      if (clear(o.x, o.z)) continue; const sh = [.25, -.25, .5, -.5].find(d => clear(o.x + ax * d, o.z + az * d)); if (sh !== undefined) { o.x += ax * sh; o.z += az * sh; } else decor.splice(i, 1); } }
  // partition axis: part() writes no state, so a run along z read as an x run and grew a fin every metre. Bit 0 = runs along z.
  { const isP = n => n !== 'air' && Wd.B[n] !== undefined && Wd.DEF[Wd.B[n]].conn === 'part';
    for (let y = 0; y < SY; y++) for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) { const n = get(x, y, z); if (!isP(n)) continue;
      const ns = isP(get(x, y, z - 1)) || isP(get(x, y, z + 1)), we = isP(get(x - 1, y, z)) || isP(get(x + 1, y, z)); if (ns && !we) { const k = at(x, y, z); states.set(k, (states.get(k) || 0) | 1); } } }
  // block states and wear go into the template last (the finish pass below the life pass writes states)
  for (const [k, v] of states) { const x = k % SX, z = Math.floor(k / SX) % SZ, y = Math.floor(k / (SX * SZ)); st.push([x, y, z, v]); }
  for (const [k, v] of wear) { const x = k % SX, z = Math.floor(k / SX) % SZ, y = Math.floor(k / (SX * SZ)); wr.push([x, y, z, v]); }
  // furniture and door cells must hold their marker blocks (a later fill may have overwritten one)
  for (const f of furniture) for (const [x, y, z] of f.cells) grid[at(x, y, z)] = P('furn');
  buildHospital.rooms = rooms; buildHospital.corridors = corridors; /* debug: read by audit scripts */
  return { format: 'dft', fv: 1, id: 'riverside_general_hospital', version: 1, name: 'Riverside General Hospital', category: 'landmark', tags: ['hospital', 'riverside', 'start'],
    size: [SX, SY, SZ], ground: G, palette, blocks: encodeBlocks(grid), groundLayers: [], doors, furniture, decor, signs: [], cars, items: [], letters, crates, wear: wr, states: st, markers,
    connections: [{ id: 'main_entrance', kind: 'entrance', x: 111.5, y: G + 1, z: 47, dir: 'n' }, { id: 'road_west', kind: 'road', x: 0, y: G + 1, z: 6, dir: 'w' }, { id: 'road_east', kind: 'road', x: SX - 1, y: G + 1, z: 6, dir: 'e' }, { id: 'utility_tunnel', kind: 'path', x: SX - 1, y: lvY(-2) + 1, z: 95.5, dir: 'e' }],
    children: [], rules: { elevated: true, faces: 'e', note: 'Sits on the raised edge of Riverside; the town is to the east, down the hill.' } };
}
