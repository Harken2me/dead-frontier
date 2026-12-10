// Phase B8: farmsteads on the foothills map. Pure code (the terrain worker and the main thread both run it). Every farm with a
// lane gets a yard on the edge of its fields where the lane comes in: a two-storey farmhouse with a porch, a barn, outbuildings
// (tool shed, chicken coop, grain bin, silo, machine shed), fences and pens, farm machinery left where it stopped, sometimes an
// orchard or a kitchen garden, and a small story (barricaded, a last stand in the barn, a note on the door, burned, fled).
// Generated from three base layouts (classic, dairy, small), mirrored, with materials, damage and contents varied per farm;
// Lucas's studio templates can replace them later. Everything is blocks (every piece breakable on its own) or a separate
// object; furniture, doors and letters are the same records the rest of the game uses.
//
// Local frame of a farmstead: u runs along the field edge, w runs from the edge into the farm. (0, 0) is the cell on the edge
// where the lane arrives; the yard covers u -24..23, w 0..43. Buildings are written in local cells and turned into world cells
// (quarter turns and a mirror), so block states (stairs, rails, ivy, panes, doors) are worked out from world directions.
import { hash, rng } from './fhplan.js';

export const YU0 = -24, YU1 = 23, YW1 = 43;
const TALL = new Set(['fridge', 'shelfunit', 'wardrobe', 'bookshelf', 'waterheater']), LONG = new Set(['couch', 'tub', 'workbench', 'freezer']);

// ---- the plan: which farm, which side, which layout and story (cheap; part of the macro plan) ----
export function planSteads(M) { const out = [];
  M.farms.forEach((F, i) => { const L = M.net.roads.find(r => r.farm === F), cx = Math.round((F.x0 + F.x1) / 2), cz = Math.round((F.z0 + F.z1) / 2);
    let side; if (L) { const sx = L.x[0], sz = L.z[0]; side = sz < F.z0 - 2 ? 'n' : sz > F.z1 + 2 ? 's' : sx < F.x0 - 2 ? 'w' : 'e'; } else side = M.roadX(cz) < cx ? 'w' : 'e';
    const W = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] }[side], [ox, oz] = { n: [cx, F.z0], s: [cx, F.z1], w: [F.x0, cz], e: [F.x1, cz] }[side];
    const R = rng(M.seed, 8101, i), mir = R() < .5, U = mir ? [-W[1], W[0]] : [W[1], -W[0]];
    const layout = F.big ? (R() < .5 ? 'classic' : 'dairy') : (R() < .6 ? 'small' : 'classic'), t = R();
    const story = t < .3 ? 'none' : t < .48 ? 'barricade' : t < .62 ? 'laststand' : t < .76 ? 'note' : t < .86 ? 'burned' : 'fled';
    const S = { i, F, side, ox, oz, U, W, mir, layout, story, h: F.h, orchard: layout !== 'dairy' && R() < .55, seed: (M.seed + i * 7919) >>> 0, lane: !!L };
    const c = [[YU0, -8], [YU1, -8], [YU0, YW1], [YU1, YW1]].map(([u, w]) => [ox + u * U[0] + w * W[0], oz + u * U[1] + w * W[1]]);
    S.bb = { x0: Math.min(...c.map(p => p[0])), x1: Math.max(...c.map(p => p[0])), z0: Math.min(...c.map(p => p[1])), z1: Math.max(...c.map(p => p[1])) };
    const y = [[YU0, 0], [YU1, YW1]].map(([u, w]) => [ox + u * U[0] + w * W[0], oz + u * U[1] + w * W[1]]);
    S.yard = { x0: Math.min(y[0][0], y[1][0]), x1: Math.max(y[0][0], y[1][0]), z0: Math.min(y[0][1], y[1][1]), z1: Math.max(y[0][1], y[1][1]) };
    F.stead = S; out.push(S); });
  return out; }
export const inYard = (S, x, z) => x >= S.yard.x0 && x <= S.yard.x1 && z >= S.yard.z0 && z <= S.yard.z1;
export const yardAt = (M, x, z) => { for (const S of M.steads || []) if (inYard(S, x, z)) return S; return null; };

// ---- letters left at the farms ----
const NOTES = {
  note: [['Note nailed to the door', "To whoever finds this place.\n\nWe've gone to my sister's in the hills, up past the old mill road. Took the truck and what food we could carry.\n\nThe well water is still good. Take what you need. Please leave the photographs.\n\nGod keep you.\n- R. & D. Whitlock"],
    ['Note on the door', "GONE NORTH WITH THE CONVOY\nIF YOU ARE FAMILY WE LEFT THE KEY\nWHERE GRANDPA KEPT IT\n\nIF YOU ARE NOT FAMILY\nTHE DOGS ARE NOT HERE ANYMORE\nBUT I STILL HAVE THE SHOTGUN"]],
  barricade: [['Scrawled on a feed sack', "Day 9. Boarded up downstairs. Mama says they cant climb so we sleep upstairs now.\n\nDay 12. Three of them in the yard at sunup. They stand by the barn like they're waiting for milking.\n\nDay 15. Pa went for the truck. Door's nailed. Waiting."]],
  laststand: [['Pages from a farm ledger', "Feed account, March.\n\n(the rest of the page is crossed out. Below, in pencil:)\n\nWe held the barn three nights. Bales across the middle, Tom up in the loft with the rifle.\n\nOut of shells now. They are at the big door. If anybody reads this, the loft ladder holds. Pull it up behind you."]],
  burned: [['Half-burned letter', "...couldn't stop it once the kitchen caught. We got out the back with the kids and nothing else.\n\nIf Daniel comes looking, we went toward Riverside. Tell him...\n\n(the rest is burned away)"]],
  fled: [['Shopping list on the fridge', "Milk\nEggs (check hens)\nBatteries - D cells!!\nAmoxicillin for Pa\nGas for the generator\n\nCALL DR. BRENNAN BACK"]],
  none: [['Calendar page', "Pinned to the kitchen wall. Every day ticked off in pencil until the 14th.\n\nThe 14th says: 'Auction at Hendricks place - 9am'.\n\nNothing written after that."], ['Recipe card', "Grandma Ruth's apple stack cake.\n\nSix layers, dried apples cooked down with cinnamon and a little sorghum.\n\nBetter on the second day."]] };

// ---- the build: every block, object, furniture piece, door and letter of one farmstead ----
// B: block name -> id. Returns { cells: Map(key -> [id, state]), decor, furn, doors, letters, crates, drive, gnd }
const key = (x, y, z) => ((x << 12) | z) * 128 + y;
export function buildStead(M, B, S) {
  const R = rng(S.seed, 1), r = () => R(), pick = a => a[Math.floor(R() * a.length) % a.length], chance = p => R() < p;
  const { U, W, ox, oz } = S, Y = S.h, cells = new Map(), decor = [], furn = [], doors = [], letters = [], crates = [], drive = [], gnd = [];
  const X = (u, w) => ox + u * U[0] + w * W[0], Z = (u, w) => oz + u * U[1] + w * W[1];
  const set = (u, y, w, id, st = 0) => { cells.set(key(X(u, w), y, Z(u, w)), id ? [id, st] : [0, 0]); };
  const get = (u, y, w) => { const c = cells.get(key(X(u, w), y, Z(u, w))); return c ? c[0] : 0; };
  const fill = (u0, y0, w0, u1, y1, w1, id, st = 0) => { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let w = Math.min(w0, w1); w <= Math.max(w0, w1); w++) for (let u = Math.min(u0, u1); u <= Math.max(u0, u1); u++) set(u, y, w, id, st); };
  const dirW = (du, dw) => [du * U[0] + dw * W[0], du * U[1] + dw * W[1]];
  const edgeSt = (du, dw) => { const [dx, dz] = dirW(du, dw); return dz < 0 ? 0 : dx < 0 ? 1 : dz > 0 ? 2 : 3; }; // stair high side, rail edge
  const faceSt = (du, dw) => { const [dx, dz] = dirW(du, dw); return dz > 0 ? 0 : dx > 0 ? 1 : dz < 0 ? 2 : 3; }; // ivy, ladder: the way it faces out
  const paneSt = (au, aw) => dirW(au, aw)[0] !== 0 ? 0 : 1; // a pane in a wall that runs along (au, aw)
  const ryOf = (du, dw) => { const [dx, dz] = dirW(du, dw); return Math.atan2(dx, dz); };
  const P = (pu, pw) => [ox + .5 + (pu - .5) * U[0] + (pw - .5) * W[0], oz + .5 + (pu - .5) * U[1] + (pw - .5) * W[1]];
  const sd = (u, w) => (X(u, w) * 13 + Z(u, w) * 7) | 0;
  const deco = (type, pu, y, pw, ry, o = {}) => { const [x, z] = P(pu, pw); const d = { type, x, y, z, ry, sd: o.sd ?? ((x * 13 + z * 7) | 0), cond: 3, ...o }; decor.push(d); return d; };
  const decal = (kind, pu, y, pw, ry, w, h, o = {}) => deco('decal', pu, y, pw, ry, { kind, w, h, ...o });
  const free = (u, y, w) => { const v = get(u, y, w); return !v || PL.has(v); };
  const PL = new Set(['tallGrass', 'tallGrass2', 'weeds', 'dryGrass', 'thorns', 'wildflowers', 'sapling', 'cropWeeds', 'deadCorn', 'deadBush', 'dryShrub', 'shrub', 'undergrowth', 'fern'].map(n => B[n]).filter(Boolean));
  const COND = () => { const t = r(); return t < .15 ? 1 : t < .6 ? 2 : t < .9 ? 3 : 4; };
  // furniture: facing (du, dw); long pieces take the next cell across their facing (whichever world side the game expects)
  const put = (type, u, w, y, du, dw, o = {}) => { const ry = ryOf(du, dw); let x = X(u, w), z = Z(u, w); const alongZ = Math.abs(Math.sin(ry)) > .5, cs = [[x, y, z]];
    if (LONG.has(type)) { const [pu, pw] = [dw !== 0 ? 1 : 0, du !== 0 ? 1 : 0], [x2, z2] = [X(u + pu, w + pw), Z(u + pu, w + pw)]; x = Math.min(x, x2); z = Math.min(z, z2); cs[0] = [x, y, z]; cs.push(alongZ ? [x, y, z + 1] : [x + 1, y, z]); }
    if (TALL.has(type)) cs.push([cs[0][0], y + 1, cs[0][2]]);
    for (const [a, b, c] of cs) { const v = cells.get(key(a, b, c)); if (v && v[0] && !PL.has(v[0])) return null; }
    for (const [a, b, c] of cs) cells.set(key(a, b, c), [B.furn, 0]);
    const L2 = LONG.has(type), f = { type, cells: cs, ry, x: x + (L2 && !alongZ ? 1 : .5), y, z: z + (L2 && alongZ ? 1 : .5), cond: o.cond ?? COND(), tilt: !!o.tilt, locked: !!o.locked, farm: S.i }; furn.push(f); return f; };
  // bed: 2 x 2 cells from (u, w) toward (+su, +sw), head toward (hu, hw)
  const bed = (u, w, su, sw, hu, hw, y) => { const cs = [[u, w], [u + su, w], [u, w + sw], [u + su, w + sw]].map(([a, b]) => [X(a, b), Z(a, b)]); if (cs.some(([x, z]) => { const v = cells.get(key(x, y, z)); return v && v[0]; })) return;
    const xm = Math.min(...cs.map(c => c[0])), zm = Math.min(...cs.map(c => c[1])), [dx, dz] = dirW(hu, hw), ry = dx > 0 ? 0 : dx < 0 ? Math.PI : dz > 0 ? -Math.PI / 2 : Math.PI / 2;
    const org = { 0: [xm, zm], [Math.PI]: [xm + 2, zm + 2], [-Math.PI / 2]: [xm + 2, zm], [Math.PI / 2]: [xm, zm + 2] }[ry];
    cs.forEach(([x, z]) => cells.set(key(x, y, z), [B.bed, 0])); decor.push({ type: 'bed', x: org[0], y, z: org[1], ry, cells: cs.map(([x, z]) => [x, z]), sd: (xm * 13 + zm * 7) | 0, cond: 3 }); };
  // door in a wall: interior toward (iu, iw)
  const door = (u, y, w, iu, iw, state, style = 'wood', o = {}) => { const [dx, dz] = dirW(iu, iw), x = X(u, w), z = Z(u, w), axis = dx !== 0 ? 'x' : 'z', sIn = (dx || dz) > 0 ? 1 : -1;
    const id = state === 'open' || state === 'hanging' ? B.doorO : state === 'fallen' ? 0 : B.doorC; set(u, y, w, id); set(u, y + 1, w, id);
    const d = { x, y, z, b: hash(x, z, 51) < .5 ? 0 : Math.PI, sIn, style, state: state === 'boarded' ? 'boarded' : state, num: 0, axis, seed: x * 131 + z * 7 + y, locked: !!o.locked, farm: S.i }; doors.push(d); return d; };
  const doorState = () => { const t = r(); return t < .3 ? 'closed' : t < .62 ? 'open' : t < .85 ? 'hanging' : 'fallen'; };
  const letter = (pu, y, pw, ry, L) => { const [x, z] = P(pu, pw); decor.push({ type: 'letter', x, y, z, ry, sd: (x * 13 + z * 7) | 0, cond: 2 }); letters.push({ x, y, z, title: L[0], text: L[1] }); };
  const crate = (u, y, w, zone) => { set(u, y, w, B.crate); crates.push([X(u, w), y, Z(u, w), zone]); };
  const story = S.story, burned = story === 'burned';
  const win = (barric) => { const t = r(); if (barric || (story === 'barricade' && t < .9)) return [B.boardedWindow, 1]; return t < .25 ? [B.window, 0] : t < .68 ? [B.glass, 0] : t < .84 ? [B.boardedWindow, 1] : [0, 0]; };

  // ---- roofs: a shell over a profile of heights across the building (gable, gambrel, lean-to) ----
  // cells along (pu..qu) x (a0..a1 across); along = 'u' runs the ridge along u (slopes face -w and +w), 'w' runs it along w
  function roof(along, l0, l1, a0, a1, base, hts, full, stair, slab, o = {}) { const n = a1 - a0 + 1, H = i => i < 0 || i >= n ? -1 : hts[i];
    for (let l = l0; l <= l1; l++) for (let i = 0; i < n; i++) { const a = a0 + i, h = Math.floor(H(i)), half = H(i) % 1 > .1, lo = Math.max(0, Math.min(Math.floor(H(i - 1)), Math.floor(H(i + 1))) + 1);
      const k = l * 131 + a * 17; if (o.hole && hash(X(along === 'u' ? l : a, along === 'u' ? a : l), Z(along === 'u' ? l : a, along === 'u' ? a : l), S.seed + 77) < o.hole && i > 0 && i < n - 1) continue;
      if (o.gap && l >= o.gap[0] && l <= o.gap[1] && Math.abs(i - n / 2) < o.gap[2]) continue; void k;
      if (o.slabs) { const at = along === 'u' ? [l, base + h, a] : [a, base + h, l]; set(at[0], at[1], at[2], slab, half ? 4 : 0); continue; }
      for (let y = Math.min(lo, h); y <= h; y++) { const at = (along === 'u' ? [l, base + y, a] : [a, base + y, l]); let id = full, st = 0;
        if (y === h) { const up = H(i + 1) > H(i) + .1, dn = H(i - 1) > H(i) + .1; if (half) { id = slab; } else if (up && !dn) { id = stair; st = along === 'u' ? edgeSt(0, 1) : edgeSt(1, 0); } else if (dn && !up) { id = stair; st = along === 'u' ? edgeSt(0, -1) : edgeSt(-1, 0); } }
        set(at[0], at[1], at[2], id, st); } } }
  const prof = (n, kind) => Array.from({ length: n }, (_, i) => { const e = Math.min(i, n - 1 - i); return kind === 'gable' ? e : kind === 'gambrel' ? (e <= 2 ? e * 2 : 4 + (e - 2)) : e * .5; });

  // ---- ground: the yard, overgrown for a year or more; a gravel drive in from the lane ----
  for (let w = 0; w <= YW1; w++) for (let u = YU0; u <= YU1; u++) { const x = X(u, w), z = Z(u, w), v = hash(x, z, S.seed + 3), q = hash(x, z, S.seed + 4);
    const drv = (Math.abs(u) === 1 && w <= 17) || (w >= 14 && w <= 21 && u >= -7 && u <= 9 && hash(x >> 1, z >> 1, S.seed + 5) < .78);
    let top = drv ? (v < .8 ? B.gravel : B.dryDirt) : v < .45 ? B.patchy : v < .7 ? B.meadow : v < .85 ? B.dryDirt : B.dead; if (u === 0 && w <= 17) top = v < .6 ? B.patchy : B.dryDirt;
    set(u, Y, w, top); if (!drv && !(u === 0 && w <= 17)) { const p = q < .3 ? B.tallGrass : q < .42 ? B.tallGrass2 : q < .52 ? B.weeds : q < .58 ? B.dryGrass : q < .61 ? B.thorns : q < .63 ? B.wildflowers : q < .632 ? B.sapling : 0; if (p) set(u, Y + 1, w, p); }
    else if (u === 0 && q < .35) set(u, Y + 1, w, B.dryGrass); }
  for (let w = -7; w < 0; w++) for (let u = -1; u <= 1; u++) drive.push([X(u, w), Z(u, w), u === 0 ? B.patchy : B.gravel]);

  // ---- the farmhouse ----
  // (hu0, hw0) front-left corner; HW x HD outer walls; front (porch, door) faces -w; storeys 2 (or 1 + attic)
  function house(hu0, hw0, HW, HD, two) { const decorStart = decor.length, hu1 = hu0 + HW - 1, hw1 = hw0 + HD - 1, FY = Y + 1, wall = pick(two ? [B.clapboard, B.clapboard, B.clapYellow, B.clapGreen, B.sidingBlue] : [B.clapboard, B.siding, B.clapGreen]);
    const roofT = chance(.6) ? 'shingle' : 'tin', [rF, rS, rH] = roofT === 'shingle' ? [B.roof, B.roofStair, B.roofSlab] : [B.tinRoof, B.tinStair, B.tinSlab];
    const top = two ? FY + 8 : FY + 4, mid = (hu0 + hu1) >> 1, du = hu1 - hu0;
    // foundation, floors, walls
    fill(hu0, Y, hw0, hu1, Y, hw1, B.dirt); fill(hu0 - 1, Y + 1, hw0 - 2, hu1 + 1, Y + 9 + (two ? 6 : 0), hw1 + 1, 0);
    fill(hu0, FY, hw0, hu1, FY, hw1, B.planks); for (let u = hu0; u <= hu1; u++) { set(u, FY, hw0, B.rock); set(u, FY, hw1, B.rock); } for (let w = hw0; w <= hw1; w++) { set(hu0, FY, w, B.rock); set(hu1, FY, w, B.rock); }
    for (let y = FY + 1; y < top; y++) for (let w = hw0; w <= hw1; w++) for (let u = hu0; u <= hu1; u++) { if (u > hu0 && u < hu1 && w > hw0 && w < hw1) continue; set(u, y, w, wall); }
    if (two) fill(hu0 + 1, FY + 4, hw0 + 1, hu1 - 1, FY + 4, hw1 - 1, B.planks); fill(hu0 + 1, top, hw0 + 1, hu1 - 1, top, hw1 - 1, B.planks); for (let u = hu0; u <= hu1; u++) { set(u, top, hw0, wall); set(u, top, hw1, wall); }
    // gable roof, ridge along u, overhanging a block all round
    const n = HD + 2, hts = prof(n, 'gable'); roof('u', hu0 - 1, hu1 + 1, hw0 - 1, hw1 + 1, top, hts, rF, rS, rH, { hole: burned ? .45 : .05 });
    for (const u of [hu0, hu1]) for (let i = 1; i < n - 1; i++) for (let y = top; y < top + hts[i]; y++) set(u, y, hw0 - 1 + i, wall); // gable ends
    if (chance(.25) && !burned) { const g0 = hu0 + 2 + Math.floor(r() * (du - 4)); for (let u = g0; u <= g0 + 1; u++) for (let i = 1; i < n - 1; i++) { const h = Math.floor(hts[i]); if (h >= hts[(n - 1) >> 1] - 1) set(u, top + h, hw0 - 1 + i, 0); } } // a sag: the ridge fallen in over one bay
    // chimney up the left gable
    { const cw = hw0 + (HD >> 1) + 1; for (let y = FY; y <= top + hts[cw - hw0 + 1] + 2; y++) set(hu0, y, cw, B.brick); }
    // windows (1 tall), front door, back door
    const fy = [FY + 2]; if (two) fy.push(FY + 6);
    for (const y of fy) { for (let u = hu0 + 2; u <= hu1 - 2; u += 2) { if (u === mid && y === FY + 2) continue; const [id, p] = win(y === FY + 2 && story === 'barricade'); set(u, y, hw0, id, p ? paneSt(1, 0) : 0); const [id2, p2] = win(y === FY + 2 && story === 'barricade'); set(u, y, hw1, id2, p2 ? paneSt(1, 0) : 0); }
      for (let w = hw0 + 2; w <= hw1 - 2; w += 3) for (const u of [hu0, hu1]) { if (get(u, y, w) === B.brick) continue; const [id, p] = win(y === FY + 2 && story === 'barricade'); set(u, y, w, id, p ? paneSt(0, 1) : 0); } }
    const fs = story === 'barricade' ? 'boarded' : story === 'fled' ? 'open' : story === 'note' ? 'closed' : burned ? 'fallen' : doorState();
    door(mid, FY + 1, hw0, 0, 1, fs, 'wood', { locked: story === 'note' && chance(.5) }); door(hu0 + (two ? 6 : 5), FY + 1, hw1, 0, -1, story === 'barricade' ? 'boarded' : doorState());
    // porch: plank deck on the foundation, posts, rails, a roof over it, steps down at the door
    fill(hu0, FY, hw0 - 2, hu1, FY, hw0 - 1, B.planks); for (let u = hu0; u <= hu1; u++) set(u, Y, hw0 - 2, B.rock);
    for (const u of [hu0, mid - 2, mid + 2, hu1]) for (let y = FY + 1; y <= FY + 3; y++) set(u, y, hw0 - 2, B.fencePost);
    for (let u = hu0 + 1; u < hu1; u++) { if (Math.abs(u - mid) <= 1) continue; if (get(u, FY + 1, hw0 - 2) === 0 && chance(.85)) set(u, FY + 1, hw0 - 2, B.fenceRail, edgeSt(0, -1)); }
    for (let u = hu0 - 1; u <= hu1 + 1; u++) for (let w = hw0 - 3; w <= hw0 - 1; w++) if (!(w === hw0 - 3 && hash(X(u, w), Z(u, w), 33) < .1)) set(u, FY + 4, w, rH);
    set(mid, Y + 1, hw0 - 3, B.plankStair, edgeSt(0, 1)); set(mid - 1, Y + 1, hw0 - 3, 0); set(mid + 1, Y + 1, hw0 - 3, 0);
    // ivy up one corner and the side away from the sun
    if (chance(.75)) { const iu = chance(.5) ? hu0 - 1 : hu1 + 1, out = iu < hu0 ? -1 : 1, w0 = hw0 + Math.floor(r() * 3), len = 2 + Math.floor(r() * 4), ht = 3 + Math.floor(r() * (two ? 6 : 3));
      for (let w = w0; w < Math.min(hw1, w0 + len); w++) { const hh = ht - Math.floor(r() * 3); for (let y = FY; y <= FY + hh; y++) if (!get(iu, y, w) || PL.has(get(iu, y, w))) set(iu, y, w, y === FY ? B.ivyBase : y === FY + hh ? B.ivyTop : chance(.5) ? B.ivy : B.ivyClimb, faceSt(out, 0)); } }
    if (two) { // ---- inside, two storeys (15 x 12 outside, rooms 5-7 m across; Lucas 2026-12-10: the first 11 x 9 house was too cramped) ----
      const fl1 = FY + 1, fl2 = FY + 5, i = k => hu0 + k, j = k => hw0 + k, wp = (u, y, w) => { if (!get(u, y, w)) set(u, y, w, B.wallpaper); };
      // stairs up the right wall from the front, a solid base under them, the hole above, a rail along it upstairs
      for (let k = 0; k < 4; k++) { set(i(13), fl1 + k, j(1 + k), B.plankStair, edgeSt(0, 1)); for (let y = fl1; y < fl1 + k; y++) set(i(13), y, j(1 + k), B.planks); } fill(i(13), FY + 4, j(1), i(13), FY + 4, j(3), 0);
      for (let k = 1; k <= 3; k++) set(i(12), fl2, j(k), B.fenceRail, edgeSt(1, 0));
      // ground floor: living room and a den in front, kitchen and bathroom behind
      for (let y = fl1; y <= fl1 + 2; y++) { for (let k = 1; k <= 13; k++) wp(i(k), y, j(6)); for (let k = 1; k <= 5; k++) wp(i(8), y, j(k)); for (let k = 7; k <= 10; k++) wp(i(9), y, j(k)); }
      door(i(4), fl1, j(6), 0, 1, doorState()); door(i(10), fl1, j(6), 0, 1, doorState()); door(i(8), fl1, j(3), 1, 0, doorState());
      // living room
      put('tv', i(3), j(1), fl1, 0, 1); put('bookshelf', i(1), j(1), fl1, 1, 0, { tilt: chance(.25) }); put('coffeetable', i(3), j(3), fl1, 0, 1); put('couch', i(2), j(5), fl1, 0, -1); put('armchair', i(5), j(3), fl1, -1, 0); put('armchair', i(1), j(3), fl1, 1, 0, { tilt: chance(.3) });
      deco('rug', i(3) + .5, fl1, j(3) + .5, ryOf(0, 1), { w: 3.2, d: 3 }); deco('frame', i(5) + .5, fl1 + 1.5, j(6) - .03, ryOf(0, -1), { photo: true }); deco('clock', i(1) + .5, fl1 + .6, j(1) + .4, ryOf(0, 1));
      decal('torn', i(6) + .5, fl1 + 1.3, j(6) - .02, ryOf(0, -1), 1.4, 1.3); decal('dirt', i(3), fl1 + .011, j(3), r() * 6, 3.2, 3.2, { floor: true }); decal(chance(.5) ? 'leaves' : 'papers', i(6), fl1 + .012, j(1) + .5, r() * 6, 1.8, 1.8, { floor: true });
      deco('glass', i(4) + .5, fl1 + .01, j(1) + .3, r() * 6); deco(chance(.5) ? 'books' : 'litter', i(4) + .5, fl1 + .01, j(4) + .5, r() * 6);
      // den / front hall by the stairs
      put('bookshelf', i(9), j(1), fl1, 0, 1); put('armchair', i(10), j(3), fl1, 1, 0); put('dresser', i(9), j(5), fl1, 0, -1); deco('books', i(10) + .5, fl1 + .01, j(4) + .5, r() * 6); decal('papers', i(11), fl1 + .012, j(3), r() * 6, 1.6, 1.6, { floor: true });
      // kitchen and dining
      put('fridge', i(1), j(10), fl1, 0, -1); put('stove', i(2), j(10), fl1, 0, -1); put('sink', i(3), j(10), fl1, 0, -1); put('cabinet', i(4), j(10), fl1, 0, -1); put('cabinet', i(5), j(10), fl1, 0, -1);
      put('table', i(4), j(8), fl1, 0, 1); put('chair', i(3), j(8), fl1, 1, 0); put('chair', i(5), j(8), fl1, -1, 0, { tilt: chance(.4) }); put('chair', i(4), j(7), fl1, 0, 1);
      for (const k of [2, 3, 4]) deco('overhead', i(k) + .5, fl1 + 1.45, j(10) + .06, ryOf(0, -1)); deco('pots', i(2) + .5, fl1 + .94, j(10) + .5, ryOf(0, -1));
      deco(pick(['meal', 'rotfood', 'cereal', 'bottles', 'jars']), i(4) + .5, fl1 + .82, j(8) + .5, r() * 6); deco('cans', i(7) + .4, fl1 + .01, j(8) + .3, r() * 6); deco('trashcan', i(8) + .4, fl1, j(7) + .4, r() * 6);
      decal('calendar', i(1) + .5, fl1 + 1.6, j(11) - .02, ryOf(0, -1), .5, .6); decal('stain', i(4) + .5, fl1 + 2.5, j(11) - .02, ryOf(0, -1), 1.8, 1.2);
      // bathroom
      put('tub', i(11), j(7), fl1, 0, 1); put('toilet', i(13), j(10), fl1, -1, 0); put('vanity', i(11), j(10), fl1, 0, -1); decal('mold', i(12) + .5, fl1 + 2.6, j(11) - .02, ryOf(0, -1), 1.4, 1.2);
      // upstairs: hall along the stairs, a big front bedroom, a child's room and a box room behind
      for (let y = fl2; y <= fl2 + 2; y++) { for (let k = 1; k <= 10; k++) wp(i(11), y, j(k)); for (let k = 1; k <= 10; k++) wp(i(k), y, j(6)); for (let k = 7; k <= 10; k++) wp(i(5), y, j(k)); }
      door(i(11), fl2, j(4), -1, 0, doorState()); door(i(11), fl2, j(9), -1, 0, doorState()); door(i(5), fl2, j(8), -1, 0, doorState());
      bed(i(1), j(1), 1, 1, -1, 0, fl2); put('nightstand', i(1), j(3), fl2, 1, 0); put('wardrobe', i(9), j(1), fl2, 0, 1); put('dresser', i(10), j(5), fl2, -1, 0); put('armchair', i(6), j(1), fl2, 0, 1);
      deco('rug', i(4) + .5, fl2, j(3), ryOf(0, 1), { w: 2.6, d: 2.2 }); deco('clothes', i(4) + .5, fl2 + .01, j(2) + .5, r() * 6); deco(chance(.5) ? 'suitcase' : 'shoes', i(5) + .4, fl2, j(4) + .4, r() * 6); deco('frame', i(10) + .5, fl2 + .82, j(5) + .5, ryOf(-1, 0), { photo: true, small: true });
      bed(i(6), j(9), 1, 1, -1, 0, fl2); put('dresser', i(10), j(7), fl2, -1, 0); deco('teddy', i(6) + .7, fl2 + .58, j(9) + .3, ryOf(1, 0)); deco(chance(.5) ? 'toycar' : 'schoolbag', i(8) + .5, fl2 + .01, j(8), r() * 6);
      put(chance(.5) ? 'chest' : 'tote', i(1), j(10), fl2, 1, 0); put('shelfunit', i(1), j(7), fl2, 1, 0); deco('litter', i(3) + .5, fl2 + .01, j(9) + .5, r() * 6);
      decal('mold', i(2), fl2 + 2.5, j(11) - .02, ryOf(0, -1), 1.8, 1.4); decal('water', i(5), fl2 + 2.2, j(0) + 1.02, ryOf(0, 1), 1.8, 1.8);
      // stories inside
      if (story === 'barricade') { put('couch', i(5), j(1), fl1, 0, 1, { tilt: true }); deco('planks', i(6) + .5, fl1 + .01, j(2) + .5, r() * 6); deco('sleeparea', i(7) + .5, fl2 + .01, j(8) + .5, ryOf(1, 0)); deco('canpile', i(9), fl2 + .01, j(10), r() * 6);
        decal('tally', i(8) + .5, fl2 + 1.2, j(11) - .02, ryOf(0, -1), 1, 1); letter(i(8) + .5, fl2 + .01, j(9) + .5, r() * 6, pick(NOTES.barricade)); }
      else if (story === 'fled') { for (let q = 0; q < 5; q++) deco(pick(['clothes', 'suitcase', 'shoes', 'toycar', 'books']), i(2 + q) + .5, fl1 + .01, j(1 + (q % 4)) + .4, r() * 6); letter(i(1) + .5, fl1 + 1.4, j(10) + .45, 0, pick(NOTES.fled)); }
      else if (story === 'none') letter(i(4) + .6, fl1 + .82, j(8) + .3, r() * 6, pick(NOTES.none));
      else if (story === 'note') { const [x, z] = P(mid + .5, hw0 - .06); decor.push({ type: 'letter', x, y: fl1 + 1.3, z, ry: ryOf(0, -1), sd: (x * 7) | 0, cond: 2, wall: true }); letters.push({ x, y: fl1 + 1.3, z, title: pick(NOTES.note)[0], text: pick(NOTES.note)[1] }); }
      if (story === 'barricade' || story === 'laststand' || chance(.25)) deco('remains', i(chance(.5) ? 4 : 7) + .5, fl2, j(chance(.5) ? 3 : 8) + .5, r() * 6, { kind: 'skeleton', pose: pick(['curled', 'back', 'down']), outfit: 'civilian' }); }
    else { // ---- inside, one storey (12 x 10) with an attic: kitchen and living room open together, a bedroom and a bathroom behind a wall ----
      const fl1 = FY + 1, i = k => hu0 + k, j = k => hw0 + k, wp = (u, y, w) => { if (!get(u, y, w)) set(u, y, w, B.wallpaper); };
      for (let y = fl1; y <= fl1 + 2; y++) { for (let k = 1; k <= 8; k++) wp(i(7), y, j(k)); for (let k = 8; k <= 10; k++) wp(i(k), y, j(5)); } door(i(7), fl1, j(3), 1, 0, doorState()); door(i(9), fl1, j(5), 0, 1, doorState());
      put('fridge', i(1), j(8), fl1, 0, -1); put('stove', i(2), j(8), fl1, 0, -1); put('sink', i(3), j(8), fl1, 0, -1); put('cabinet', i(4), j(8), fl1, 0, -1); put('table', i(3), j(6), fl1, 0, 1); put('chair', i(2), j(6), fl1, 1, 0); put('chair', i(4), j(6), fl1, -1, 0, { tilt: chance(.4) });
      put('couch', i(1), j(2), fl1, 1, 0); put('tv', i(6), j(2), fl1, -1, 0); put('coffeetable', i(3), j(2), fl1, 0, 1); put('bookshelf', i(6), j(4), fl1, -1, 0); put('armchair', i(3), j(4), fl1, 0, -1);
      deco('overhead', i(2) + .5, fl1 + 1.45, j(8) + .06, ryOf(0, -1)); deco('overhead', i(3) + .5, fl1 + 1.45, j(8) + .06, ryOf(0, -1)); deco(pick(['meal', 'rotfood', 'bottles']), i(3) + .5, fl1 + .82, j(6) + .5, r() * 6); deco('rug', i(3) + .5, fl1, j(2) + .5, ryOf(0, 1), { w: 2.8, d: 2.4 });
      bed(i(9), j(1), 1, 1, 0, -1, fl1); put('nightstand', i(8), j(1), fl1, 0, 1); put('dresser', i(10), j(4), fl1, -1, 0); put('tub', i(8), j(8), fl1, 0, -1); put('toilet', i(10), j(8), fl1, -1, 0); put('vanity', i(10), j(6), fl1, -1, 0);
      deco('clothes', i(8) + .5, fl1 + .01, j(3) + .5, r() * 6); decal('mold', i(1), fl1 + 2.2, j(9) - .02, ryOf(0, -1), 1.6, 1.2); decal('dirt', i(3), fl1 + .011, j(3), r() * 6, 2.8, 2.8, { floor: true });
      if (story === 'barricade') { put('table', i(5), j(1), fl1, 0, 1, { tilt: true }); letter(i(3) + .5, fl1 + .82, j(6) + .5, r() * 6, pick(NOTES.barricade)); }
      else if (story === 'note') { const [x, z] = P(mid + .5, hw0 - .06); decor.push({ type: 'letter', x, y: fl1 + 1.3, z, ry: ryOf(0, -1), sd: (x * 7) | 0, cond: 2, wall: true }); const L = pick(NOTES.note); letters.push({ x, y: fl1 + 1.3, z, title: L[0], text: L[1] }); }
      else if (story !== 'laststand') letter(i(3) + .6, fl1 + .82, j(6) + .3, r() * 6, pick(story === 'fled' ? NOTES.fled : story === 'burned' ? NOTES.burned : NOTES.none)); }
    // the burned house: charred walls, soot, ash on the floors, the upper floor half gone
    if (burned) { const d0 = decorStart, n1 = (t, k) => { const i = Math.floor(t / 3), f = t / 3 - i, a = hash(i, k, S.seed + 9), c = hash(i + 1, k, S.seed + 9); return a + (c - a) * f * f * (3 - 2 * f); };
      // walls burn down to a jagged line (corners and the chimney side stand taller); roof and attic gone; the upper floor half fallen through
      const keepH = (u, w) => { const t = w === hw0 || w === hw1 ? u - hu0 + (w === hw1 ? 40 : 0) : w - hw0 + (u === hu1 ? 80 : 120), corner = (u === hu0 || u === hu1) && (w === hw0 || w === hw1);
        return Math.max(FY + 3, Math.min(top - 1, FY + 2 + Math.floor(n1(t, 1) * (top - FY - 1)) + (corner ? 2 : 0))); };
      for (let y = FY + 1; y < top + 12; y++) for (let w = hw0 - 3; w <= hw1 + 1; w++) for (let u = hu0 - 1; u <= hu1 + 1; u++) { const v = get(u, y, w); if (!v || v === B.brick) continue;
        const inside = u >= hu0 && u <= hu1 && w >= hw0 && w <= hw1, porch = w < hw0; if (porch) { if (y >= FY + 4 && u > hu0 + 3) set(u, y, w, 0); continue; } if (!inside) { set(u, y, w, 0); continue; }
        const h2 = hash(X(u, w) * 3 + y, Z(u, w), S.seed + 9), edge = u === hu0 || u === hu1 || w === hw0 || w === hw1;
        if (y >= top) { set(u, y, w, 0); continue; }
        if (v === wall || v === B.wallpaper || v === B.window || v === B.glass || v === B.boardedWindow) { if (y > (edge ? keepH(u, w) : FY + 1 + Math.floor(n1(u * 7 + w * 3, 2) * 4))) set(u, y, w, 0); else if (v === wall || v === B.wallpaper ? h2 < .65 : h2 < .5) set(u, y, w, h2 < .3 && v !== wall ? 0 : B.charredLog); }
        else if (two && y === FY + 4 && v === B.planks && hash((u - hu0) >> 1, (w - hw0) >> 1, S.seed + 11) < .55) set(u, y, w, 0); }
      for (let q = decor.length - 1; q >= d0; q--) { const d = decor[q]; if (d.y > FY + 3.5 || (d.type === 'decal' && d.y > FY + 2.6)) decor.splice(q, 1); }
      for (let w = hw0 + 1; w < hw1; w++) for (let u = hu0 + 1; u < hu1; u++) if (hash(X(u, w), Z(u, w), S.seed + 10) < .7) set(u, FY, w, B.ash);
      for (const f of furn.splice(0)) for (const [x, y, z] of f.cells) cells.set(key(x, y, z), [0, 0]); for (let q = decor.length - 1; q >= 0; q--) if (decor[q].type === 'bed') { for (const [x, z] of decor[q].cells) cells.set(key(x, decor[q].y, z), [0, 0]); decor.splice(q, 1); } decal('soot', mid + .5, FY + 2.2, hw0 - .03, ryOf(0, -1), 3, 2.6); deco('rubble', mid + 1, FY + 1.01, hw0 + 3, r() * 6); letter(mid - 1.5, FY + 1.01, hw0 - 1.5, r() * 6, pick(NOTES.burned)); }
    // porch and yard things around the house
    if (!burned) { deco(chance(.5) ? 'rocker' : 'porchchair', hu0 + 1.6, FY + 1, hw0 - 1.2, ryOf(0, -1) + (r() - .5) * .6); if (chance(.5)) deco('porchchair', hu1 - .6, FY + 1, hw0 - 1.3, ryOf(0, -1) + (r() - .5)); if (chance(.6)) deco('flowerpot', mid + 1.6, FY + 1, hw0 - 1.6, 0); }
    deco('rainbarrel', hu1 + 1.5, Y + 1, hw1 - .5, r() * 6); deco('propane', hu1 + 2, Y + 1, hw0 + 3, ryOf(0, 1)); if (chance(.7)) deco('grill', hu0 - 1.5, Y + 1, hw1 + 1.5, r() * 6, { cond: 3 });
    return { hu0, hu1, hw0, hw1, mid, top }; }

  // ---- the barn: board walls, gambrel roof (or a plain gable on small farms), big door in the front gable, hay loft at the back ----
  function barn(bu0, bw0, BW, BD, gambrel) { const bu1 = bu0 + BW - 1, bw1 = bw0 + BD - 1, wall = pick([B.barnRed, B.barnRed, B.barnRed, B.barnGrey, B.barnWhite]), WH = 5, E = Y + WH + 1;
    const [rF, rS, rH] = chance(.65) ? [B.tinRoof, B.rustStair, B.tinSlab] : [B.roof, B.roofStair, B.roofSlab], mid = (bu0 + bu1) >> 1;
    fill(bu0 - 1, Y + 1, bw0 - 1, bu1 + 1, Y + 16, bw1 + 1, 0); for (let w = bw0; w <= bw1; w++) for (let u = bu0; u <= bu1; u++) set(u, Y, w, hash(X(u, w), Z(u, w), S.seed + 21) < .6 ? B.strawFloor : B.dirt);
    for (let y = Y + 1; y < E; y++) for (let w = bw0; w <= bw1; w++) for (let u = bu0; u <= bu1; u++) if (u === bu0 || u === bu1 || w === bw0 || w === bw1) set(u, y, w, y === Y + 1 ? B.rock : wall);
    const n = BW + 2, hts = prof(n, gambrel ? 'gambrel' : 'gable'); for (let w = bw0; w <= bw1; w++) { set(bu0, E, w, wall); set(bu1, E, w, wall); }
    const gap = chance(.4) ? [bw0 + 3 + Math.floor(r() * (BD - 8)), 0, 1.6] : null; if (gap) gap[1] = gap[0] + 1 + Math.floor(r() * 2);
    roof('w', bw0 - 1, bw1 + 1, bu0 - 1, bu1 + 1, E, hts, rF, rS, rH, { hole: .08, gap });
    for (const w of [bw0, bw1]) for (let i = 1; i < n - 1; i++) for (let y = E; y < E + Math.floor(hts[i]); y++) set(bu0 - 1 + i, y, w, wall);
    // big door front (4 wide, 4 tall), loft door above it, back door; side windows
    fill(mid - 1, Y + 1, bw0, mid + 2, Y + 4, bw0, 0); fill(mid, E + 1, bw0, mid + 1, E + 2, bw0, 0); fill(mid, Y + 1, bw1, mid + 2, Y + 3, bw1, 0);
    deco('barndoor', mid + .5 - 2.2, Y + 1, bw0 - .25, ryOf(0, -1), { v: Math.floor(r() * 3) }); if (chance(.6)) deco('barndoor', mid + 3.5, Y + 1, bw0 - .25, ryOf(0, -1), { v: 1 + Math.floor(r() * 2) });
    for (let w = bw0 + 3; w < bw1 - 1; w += 4) for (const u of [bu0, bu1]) set(u, Y + 3, w, chance(.6) ? B.glass : chance(.5) ? B.boardedWindow : 0, paneSt(0, 1));
    // stalls down the left side, hay loft over the back half with a ladder, bales stacked up there
    for (let w = bw0 + 3; w <= bw0 + BD - 4; w += 3) for (let u = bu0 + 1; u <= bu0 + 3; u++) if (chance(.85)) set(u, Y + 1, w, B.fenceRail, edgeSt(0, -1));
    for (let w = bw0 + 2; w <= bw0 + BD - 3; w++) if ((w - bw0) % 3 && chance(.75)) set(bu0 + 3, Y + 1, w, B.fenceRail, edgeSt(1, 0));
    const lw = bw0 + (BD >> 1); fill(bu0 + 1, Y + 4, lw, bu1 - 1, Y + 4, bw1 - 1, B.planks); for (let y = Y + 1; y <= Y + 4; y++) set(bu1 - 3, y, lw - 1, B.ladder, faceSt(0, -1));
    for (let w = lw + 1; w < bw1; w++) for (let u = bu0 + 1; u < bu1; u++) { const hh = hash(X(u, w), Z(u, w), S.seed + 23); if (hh < .55) set(u, Y + 5, w, B.hayBale); if (hh < .25 && w > lw + 2) set(u, Y + 6, w, B.hayBale); }
    for (let k = 0; k < 4; k++) { const u = bu0 + 5 + Math.floor(r() * (BW - 6)), w = bw0 + 2 + Math.floor(r() * (BD >> 1)); if (get(u, Y + 1, w) === 0) set(u, Y + 1, w, B.hayBale); }
    // what's left inside: a workbench, tools on the wall, a chest, crates, barrels and tyres, feed troughs in the stalls
    put('workbench', bu1 - 1, bw0 + 2, Y + 1, -1, 0); deco('toolwall', bu1 - .06, Y + 2.4, bw0 + 3, ryOf(-1, 0)); deco('gascan', bu1 - .6, Y + 1, bw0 + 4.6, r() * 6);
    crate(bu1 - 1, Y + 1, bw1 - 2, 'tools'); if (chance(.6)) crate(bu1 - 2, Y + 1, bw1 - 1, 'tools'); put('chest', bu1 - 1, bw1 - 3, Y + 5, -1, 0);
    deco('barrel', bu0 + 4.5, Y + 1, bw1 - 1.5, r() * 6); deco('tyre', bu1 - 2.5, Y + 1, bw0 + 6, r() * 6); deco('pallet', bu0 + 5.5, Y + 1, bw0 + 1.6, r() * 6);
    for (let w = bw0 + 4; w <= bw0 + BD - 4; w += 3) deco('trough', bu0 + 1.5, Y + 1, w + .5, ryOf(1, 0), { v: 1 }); deco('feedsacks', bu0 + 4.6, Y + 1, bw0 + 6.5, r() * 6); deco('milkcans', bu1 - 1.6, Y + 1, bw1 - 4.5, r() * 6);
    decal('dirt', mid + .5, Y + 1.011, bw0 + 3, r() * 6, 3, 3, { floor: true }); if (gap) { deco('rubble', mid, Y + 1.01, gap[0] + 1, r() * 6); for (let k = 0; k < 3; k++) set(mid - 1 + k, Y + 1, gap[0] + (k & 1), k === 1 ? B.rustStair : B.tinRoof, edgeSt(0, 1)); }
    if (story === 'laststand') { // bales pulled across the middle, the loft ladder pulled up, the dead where they fell
      const sw = bw0 + 5; for (let u = bu0 + 1; u < bu1; u++) { if (chance(.85)) set(u, Y + 1, sw, B.hayBale); if (chance(.55)) set(u, Y + 2, sw, B.hayBale); } for (let y = Y + 1; y <= Y + 3; y++) set(bu1 - 3, y, lw - 1, 0);
      deco('remains', mid + .5, Y + 1, bw0 + 2.5, r() * 6, { kind: 'skeleton', pose: 'back', outfit: 'civilian' }); deco('remains', mid - 1.5, Y + 1, bw0 + 3.5, r() * 6, { kind: 'skeleton', pose: 'down', outfit: 'civilian' });
      deco('remains', mid + 2, Y + 5, bw1 - 2, r() * 6, { kind: 'skeleton', pose: 'wall', outfit: 'civilian' }); deco('clipspill', mid + 1.5, Y + 5.01, bw1 - 3, r() * 6); decal('blood', mid, Y + 1.012, bw0 + 3, r() * 6, 1.6, 2.4, { floor: true, age: 3 });
      decal('trail', mid + 1, Y + 1.013, bw0 + 6.5, r() * 6, 1.2, 3, { floor: true, age: 3 }); letter(mid + .5, Y + 5.01, bw1 - 2.6, r() * 6, pick(NOTES.laststand)); }
    // ivy and creeper up the shady side
    if (chance(.6)) { const iu = chance(.5) ? bu0 - 1 : bu1 + 1, out = iu < bu0 ? -1 : 1; for (let w = bw0 + 2 + Math.floor(r() * 4), e = w + 2 + Math.floor(r() * 4); w < Math.min(bw1, e); w++) { const hh = 2 + Math.floor(r() * 4); for (let y = Y + 1; y <= Y + hh; y++) if (!get(iu, y, w)) set(iu, y, w, y === Y + 1 ? B.ivyBase : y === Y + hh ? B.ivyTop : B.ivyClimb, faceSt(out, 0)); } }
    return { bu0, bu1, bw0, bw1, mid, E }; }

  // ---- small buildings ----
  function shed(u0, w0, SW, SD, du) { const u1 = u0 + SW - 1, w1 = w0 + SD - 1, wall = pick([B.barnGrey, B.barnGrey, B.barnRed]); // lean-to roof falling toward -w; door on the side facing du
    fill(u0, Y + 1, w0, u1, Y + 5, w1, 0); fill(u0, Y, w0, u1, Y, w1, B.dirt);
    for (let y = Y + 1; y <= Y + 3; y++) for (let w = w0; w <= w1; w++) for (let u = u0; u <= u1; u++) if (u === u0 || u === u1 || w === w0 || w === w1) set(u, y, w, wall);
    for (let w = w0 - 1; w <= w1 + 1; w++) { const t = (w - w0 + 1) * .5, ry = Y + 4 + Math.floor(t); for (let u = u0 - 1; u <= u1 + 1; u++) { if (w >= w0 && w <= w1 && (u === u0 || u === u1 || w === w1)) for (let y = Y + 4; y < ry; y++) set(u, y, w, wall); if (hash(X(u, w), Z(u, w), S.seed + 31) < .08) continue; set(u, ry, w, B.tinSlab, t % 1 ? 4 : 0); } }
    const du0 = du > 0 ? u1 : u0, dw = (w0 + w1) >> 1; door(du0, Y + 1, dw, -du, 0, doorState()); set(du > 0 ? u0 : u1, Y + 2, dw, B.glass, paneSt(0, 1));
    put('workbench', du > 0 ? u0 + 1 : u1 - 1, w0 + 1, Y + 1, du, 0); put('shelfunit', du > 0 ? u0 + 1 : u1 - 1, w1 - 1, Y + 1, du, 0); deco('gascan', (u0 + u1) / 2 + .5, Y + 1, w1 - .6, r() * 6); deco('toolwall', (u0 + u1) / 2 + .5, Y + 2.4, w0 + 1.06, ryOf(0, 1));
    crate(du > 0 ? u0 + 2 : u1 - 2, Y + 1, w1 - 1, 'tools'); }
  function coop(u0, w0) { // chicken coop on legs with a ramp, its run fenced off; nothing alive in it
    for (let w = w0; w <= w0 + 2; w++) for (let u = u0; u <= u0 + 2; u++) { if ((u === u0 || u === u0 + 2) && (w === w0 || w === w0 + 2)) set(u, Y + 1, w, B.fencePost); set(u, Y + 2, w, B.planks); if (u === u0 || u === u0 + 2 || w === w0 || w === w0 + 2) set(u, Y + 3, w, B.barnGrey); set(u, Y + 4, w, B.tinSlab); }
    set(u0 + 1, Y + 3, w0 + 2, 0); set(u0 + 1, Y + 1, w0 + 3, B.plankSlab);
    for (let u = u0 - 1; u <= u0 + 4; u++) for (let w = w0 + 3; w <= w0 + 7; w++) { const edge = u === u0 - 1 || u === u0 + 4 || w === w0 + 7; if (!edge || chance(.2)) continue; set(u, Y + 1, w, B.fenceRail, u === u0 - 1 ? edgeSt(-1, 0) : u === u0 + 4 ? edgeSt(1, 0) : edgeSt(0, 1)); }
    deco('feeder', u0 + 2, Y + 1, w0 + 5.5, r() * 6, { v: 1 }); decal('papers', u0 + 1.5, Y + 1.011, w0 + 5, r() * 6, 1.2, 1.2, { floor: true }); }
  function cylinder(cu, cw, R2, h, wallId, capId, o = {}) { const rr = R2 + .5, ring = []; // a round silo or grain bin; a domed or coned cap
    for (let dw = -R2 - 1; dw <= R2 + 1; dw++) for (let du = -R2 - 1; du <= R2 + 1; du++) { const d = Math.hypot(du, dw); if (d > rr) continue; ring.push([du, dw, [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => Math.hypot(du + a, dw + b) > rr), d]); }
    for (const [du, dw, edge, d] of ring) { const u = cu + du, w = cw + dw; set(u, Y, w, B.concrete); for (let y = Y + 1; y <= Y + h + 8; y++) set(u, y, w, 0);
      if (edge) for (let y = Y + 1; y <= Y + h; y++) if (!(o.door && du === o.door[0] && dw === o.door[1] && y <= Y + 2)) set(u, y, w, wallId);
      const t = (rr - d) * (o.cone ?? .7), ch = Y + h + 1 + Math.floor(t); set(u, ch, w, capId[0]); if (t % 1 > .5) set(u, ch + 1, w, capId[1]); if (edge) for (let y = Y + h + 1; y < ch; y++) set(u, y, w, capId[0]);
      if (hash(X(u, w), Z(u, w), S.seed + 61) < .06 && !edge) set(u, ch, w, 0); }
    if (o.ladder) { const [lu, lw] = o.ladder; for (let y = Y + 1; y <= Y + h; y++) set(cu + lu, y, cw + lw, B.ladder, faceSt(Math.sign(lu), Math.sign(lw))); } }
  function poleBarn(u0, w0, PW, PD) { // machine shed: posts, tin roof, open along its front (-u side)
    const u1 = u0 + PW - 1, w1 = w0 + PD - 1; fill(u0, Y + 1, w0, u1, Y + 7, w1, 0); for (let w = w0; w <= w1; w++) for (let u = u0; u <= u1; u++) set(u, Y, w, B.gravel);
    for (let w = w0; w <= w1; w++) for (let y = Y + 1; y <= Y + 4; y++) set(u1, y, w, B.galvanized); for (let u = u0; u <= u1; u++) for (let y = Y + 1; y <= Y + 4; y++) { if (u !== u0 || y > Y + 2) { set(u, y, w0, B.galvanized); set(u, y, w1, B.galvanized); } }
    for (let w = w0; w <= w1; w += 3) for (let y = Y + 1; y <= Y + 4; y++) set(u0, y, w, B.fencePost);
    const n = PD + 2; roof('u', u0 - 1, u1 + 1, w0 - 1, w1 + 1, Y + 5, prof(n, 'low'), B.tinRoof, B.tinStair, B.tinSlab, { hole: .06, slabs: true }); }

  // ---- fences, pens, orchard, garden, machinery ----
  const fenceLine = (u0, w0, u1, w1, edge, p = .82) => { for (let w = w0; w <= w1; w++) for (let u = u0; u <= u1; u++) { if (!chance(p)) continue; if (get(u, Y + 1, w) && !PL.has(get(u, Y + 1, w))) continue; set(u, Y + 1, w, (u + w) % 3 === 0 ? B.fencePost : B.fenceRail, edgeSt(...edge)); } };
  function pen(u0, w0, u1, w1) { fenceLine(u0, w1, u1, w1, [0, 1]); fenceLine(u0, w0, u0, w1, [-1, 0]); fenceLine(u1, w0, u1, w1, [1, 0]);
    for (let w = w0 + 1; w < w1; w++) for (let u = u0 + 1; u < u1; u++) { const v = hash(X(u, w), Z(u, w), S.seed + 41); set(u, Y, w, v < .5 ? B.mud : v < .8 ? B.dryDirt : B.patchy); set(u, Y + 1, w, v > .85 ? B.weeds : 0); }
    deco('trough', u0 + 2.5, Y + 1, w1 - 1.5, ryOf(1, 0), { v: chance(.5) ? 0 : 1 }); deco('feeder', u1 - 2.5, Y + 1, (w0 + w1) / 2, r() * 6, { v: 0 }); if (chance(.5)) deco('bones', u0 + 4, Y + 1.01, w0 + 2.5, r() * 6); }
  function orchard(u0, w0, u1, w1) { for (let w = w0; w <= w1; w += 5) for (let u = u0; u <= u1; u += 5) { const ju = u + Math.round((r() - .5) * 1.2), jw = w, t = r(); if (t < .1) continue;
      const v = t < .25 ? 4 : t < .32 ? 5 : t < .5 ? 1 : 0; const [x, z] = P(ju + .5, jw + .5); decor.push({ type: 'mt_apple', v, x, y: Y + 1, z, ry: r() * 6.28, sd: r() < .5 ? 0 : 1, cond: 2, forest: 1 });
      for (let j = 1; j <= (v === 1 ? 2 : 3); j++) set(ju, Y + j, jw, B.collide); if (chance(.5)) deco('leafpile', ju + 1.2, Y + 1.01, jw + .3, r() * 6); } }
  function garden(u0, w0, u1, w1) { fenceLine(u0, w0, u1, w0, [0, -1], .7); fenceLine(u0, w1, u1, w1, [0, 1], .7); fenceLine(u0, w0, u0, w1, [-1, 0], .7); fenceLine(u1, w0, u1, w1, [1, 0], .7);
    for (let w = w0 + 1; w < w1; w++) for (let u = u0 + 1; u < u1; u++) { set(u, Y, w, w % 2 ? B.tilled : B.dryDirt); const v = hash(X(u, w), Z(u, w), S.seed + 43); set(u, Y + 1, w, v < .3 ? B.cropWeeds : v < .45 ? B.deadCorn : v < .6 ? B.weeds : v < .66 ? B.thorns : 0); }
    deco('scarecrow', (u0 + u1) / 2 + .5, Y + 1, (w0 + w1) / 2 + .5, r() * 6); }
  const solid = (type, pu, pw, ry, cs, o = {}) => { deco(type, pu, Y + 1, pw, ry, o); for (const [u, w, h] of cs) for (let y = Y + 1; y <= Y + h; y++) if (free(u, y, w)) set(u, y, w, B.collide); };
  const tractor = (u, w, du, dw) => solid('tractor', u + .5, w + .5, ryOf(du, dw), [[u, w, 2], [u + du, w + dw, 2], [u - du, w - dw, 2]], { v: Math.floor(r() * 3) });
  const wagon = (u, w, du, dw) => solid('haywagon', u + .5, w + .5, ryOf(du, dw), [[u, w, 1], [u + du, w + dw, 1], [u - du, w - dw, 1], [u + 2 * du, w + 2 * dw, 1]], { v: Math.floor(r() * 2) });
  const bales = (u, w, n) => { for (let k = 0; k < n; k++) { const bu = u + (k % 3) * 2, bw = w + Math.floor(k / 3) * 2; solid('roundbale', bu + .5, bw + .5, r() * 6, [[bu, bw, 1]], { v: chance(.6) ? 1 : 0 }); } };
  const yardBits = (hu, hw) => { deco('clothesline', hu, Y + 1, hw, ryOf(1, 0)); if (chance(.6)) { deco('doghouse', hu - 4, Y + 1, hw - 2, ryOf(0, -1)); deco('dogbowl', hu - 3, Y + 1.01, hw - 2.8, 0); } deco('firewood', hu + 3, Y + 1, hw + 3, r() * 6); if (chance(.5)) deco('wheelbarrow', hu + 1, Y + 1, hw + 4.5, r() * 6); deco('tyre', hu - 2, Y + 1, hw + 5, r() * 6); };

  // ---- the three base layouts ----
  let H;
  if (S.layout === 'classic') {
    H = house(-23, 5, 15, 12, true); const Bn = barn(5, 22, 12, 16, true); shed(-22, 19, 5, 4, 1); coop(-14, 20); cylinder(20, 26, 2, 13, B.siloStave, [B.galvanized, B.tinSlab], { dome: 1, cone: .9, ladder: [-3, 0] }); cylinder(19, 13, 3, 5, B.galvanized, [B.galvanized, B.tinSlab], { cone: .6, door: [-3, 0] });
    pen(4, 38, 18, 43); tractor(1, 18, 0, -1); wagon(14, 18, 1, 0); bales(-4, 34, chance(.5) ? 4 : 2); yardBits(-5, 20); if (S.orchard) orchard(-22, 29, -6, 42); else garden(-21, 29, -12, 36);
    deco('plough', -3, Y + 1, 26, ryOf(1, 0), { v: Math.floor(r() * 2) }); if (story === 'fled') { solid('wreck', -2.5, 11, ryOf(0, -1) + .2, [[-3, 10, 2], [-3, 11, 2], [-3, 12, 2], [-2, 10, 2], [-2, 11, 2], [-2, 12, 2]], { kind: 'pickup', cond: 3 }); } void Bn; }
  else if (S.layout === 'dairy') {
    H = house(8, 5, 15, 12, true); const Bn = barn(-17, 18, 12, 24, true); cylinder(-21, 22, 2, 15, B.siloStave, [B.galvanized, B.tinSlab], { dome: 1, cone: .9, ladder: [3, 0] }); cylinder(-21, 30, 2, 12, B.siloStave, [B.galvanized, B.tinSlab], { dome: 1, cone: .9 });
    poleBarn(12, 24, 9, 8); shed(16, 35, 5, 4, -1); coop(-20, 6); pen(-4, 26, 5, 42); tractor(15, 27, 0, 1); wagon(17, 29, 0, 1); bales(-23, 36, 6); yardBits(6, 20); garden(-14, 3, -6, 10);
    deco('plough', 14.5, Y + 1, 31.5, ryOf(0, 1), { v: 1 }); deco('feedsacks', 13.5, Y + 1, 30, r() * 6); deco('farmtank', 19.5, Y + 1, 22, ryOf(1, 0)); if (story === 'fled') solid('wreck', 2.5, 15, ryOf(0, -1) - .3, [[2, 14, 2], [2, 15, 2], [2, 16, 2], [3, 14, 2], [3, 15, 2], [3, 16, 2]], { kind: 'sedan', cond: 3 }); void Bn; }
  else { // small farm: a one-storey house, a plain board barn, a shed, a bin
    H = house(-15, 5, 12, 10, false); const Bn = barn(4, 20, 10, 12, false); shed(-22, 16, 4, 4, 1); cylinder(17, 12, 2, 5, B.galvanized, [B.galvanized, B.tinSlab], { cone: .6, door: [-2, 0] });
    pen(3, 34, 16, 42); tractor(1, 16, 1, 0); bales(17, 22, 3); yardBits(-3, 19); if (S.orchard) orchard(-22, 24, -8, 40); else garden(-18, 25, -11, 31); if (chance(.5)) coop(-8, 25);
    if (story === 'fled') solid('wreck', 3.5, 10, ryOf(0, -1), [[3, 9, 2], [3, 10, 2], [3, 11, 2], [4, 9, 2], [4, 10, 2], [4, 11, 2]], { kind: 'pickup', cond: 3 }); void Bn; }
  // a big old shade tree by the house, the mailbox and gate out at the lane
  { const tu = H.hu0 < 0 ? H.hu0 + 1 : H.hu1 - 1, tw = H.hw0 - 6; /* out in the front yard, clear of the porch roof */ if (free(tu, Y + 1, tw)) { const [x, z] = P(tu + .5, tw + .5); decor.push({ type: pick(['mt_oak', 'mt_maple', 'mt_hickory']), v: chance(.8) ? 2 : 0, x, y: Y + 1, z, ry: r() * 6.28, sd: r() < .5 ? 0 : 1, cond: 2, forest: 1 }); for (let j = 1; j <= 3; j++) set(tu, Y + j, tw, B.collide); } }
  { const [x, z] = P(2.5, -5.5); gnd.push({ type: 'mailbox', x, z, ry: ryOf(0, -1), sd: x | 0, cond: 3, tip: chance(.3) }); if (S.side === 'n') { const [gx, gz] = P(-2.4, -3.5); gnd.push({ type: 'farmgate', x: gx, z: gz, ry: ryOf(1, 0) + (chance(.5) ? 1.2 : 2.2), sd: gx | 0, cond: 3, v: chance(.3) ? 2 : 1 }); } }
  return { cells, decor, furn, doors, letters, crates, drive, gnd }; }

// ---- per column: what a farmstead puts in one 16 x 16 column (cached per farmstead) ----
const CACHE = new WeakMap();
function built(M, B, S) { let C = CACHE.get(M); if (!C) CACHE.set(M, C = new Map()); let b = C.get(S.i); if (b) { C.delete(S.i); C.set(S.i, b); return b; }
  const o = buildStead(M, B, S), cols = new Map(), dcol = new Map(), col = (x, z) => (x >> 4) * 65536 + (z >> 4);
  for (const [k, v] of o.cells) { const y = k % 128, xz = (k - y) / 128, x = xz >> 12, z = xz & 4095, c = col(x, z); let a = cols.get(c); if (!a) cols.set(c, a = []); a.push(x, y, z, v[0], v[1]); }
  for (const d of [...o.decor, ...o.gnd.map(g => ({ ...g, gnd: 1 }))]) { const c = col(Math.floor(d.x), Math.floor(d.z)); let a = dcol.get(c); if (!a) dcol.set(c, a = []); a.push(d); }
  b = { cols, dcol, drive: o.drive, S }; C.set(S.i, b); if (C.size > 6) C.delete(C.keys().next().value); return b; }
// the farmsteads touching a column: block writes [x, y, z, id, state, ...], objects, drive cells, yards
export function steadsIn(M, B, cx, cz) { const X0 = cx * 16, Z0 = cz * 16, out = []; for (const S of M.steads || []) { const bb = S.bb; if (bb.x1 < X0 - 2 || bb.x0 > X0 + 17 || bb.z1 < Z0 - 2 || bb.z0 > Z0 + 17) continue;
    const b = built(M, B, S), c = cx * 65536 + cz; out.push({ S, cells: b.cols.get(c) || [], decor: (b.dcol.get(c) || []).map(d => ({ ...d })), drive: b.drive.filter(([x, z]) => x >> 4 === cx && z >> 4 === cz) }); }
  return out; }
// everything the main thread keeps as records for the whole map: furniture, doors, letters, crate loot zones
export function steadObjects(M, B) { const out = []; for (const S of M.steads || []) { const o = buildStead(M, B, S); out.push({ S, furn: o.furn, doors: o.doors, letters: o.letters, crates: o.crates }); } return out; }

// ---- the far view (farland.js): each farmstead's buildings as plain shapes, in world metres ----
// keep in step with the layouts in buildStead: [u0, w0, size u, size w, wall top above the yard, roof rise, roof kind]
const FAR = { classic: { box: [[-23, 5, 15, 12, 10, 7, 'gable', 'house'], [5, 22, 12, 16, 5, 8, 'gambrel', 'barn'], [-22, 19, 5, 4, 3, 1, 'flat', 'shed']], cyl: [[20, 26, 2.5, 16, 'silo'], [19, 13, 3.5, 7, 'bin']] },
  dairy: { box: [[8, 5, 15, 12, 10, 7, 'gable', 'house'], [-17, 18, 12, 24, 5, 8, 'gambrel', 'barn'], [12, 24, 9, 8, 4, 2, 'flat', 'pole'], [16, 35, 5, 4, 3, 1, 'flat', 'shed']], cyl: [[-21, 22, 2.5, 18, 'silo'], [-21, 30, 2.5, 15, 'silo']] },
  small: { box: [[-15, 5, 12, 10, 6, 6, 'gable', 'house'], [4, 20, 10, 12, 5, 6, 'gable', 'barn'], [-22, 16, 4, 4, 3, 1, 'flat', 'shed']], cyl: [[17, 12, 2.5, 7, 'bin']] } };
export function steadShapes(S) { const L = FAR[S.layout], cw = (u, w) => [S.ox + u * S.U[0] + w * S.W[0], S.oz + u * S.U[1] + w * S.W[1]], out = [];
  for (const [u0, w0, su, sw, top, rise, roof, kind] of L.box) { const a = cw(u0, w0), b = cw(u0 + su - 1, w0 + sw - 1);
    // barns have the ridge along w (gable to the lane), houses along u
    const ridgeU = kind === 'house', ax = ridgeU ? (S.U[0] !== 0 ? 'x' : 'z') : (S.W[0] !== 0 ? 'x' : 'z');
    out.push({ kind, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]) + 1, z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) + 1, y0: S.h + .9, y1: S.h + 1 + top, rise, roof, ax }); }
  for (const [u, w, r, top, kind] of L.cyl) { const [x, z] = cw(u, w); out.push({ kind, cyl: true, x: x + .5, z: z + .5, r, y0: S.h + .9, y1: S.h + 1 + top }); }
  return out; }
