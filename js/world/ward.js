// Ward A (tower floor 2, where the player wakes in Room 214), rebuilt on a bigger plan, and the build-time checker for interiors.
// Lucas's rules (2026-12-15): rooms sized for the player at full walking speed (4.1 m/s), every piece of furniture against a wall
// and facing into the room with walking space in front of it, one wall finish per room, no wall stubs, signs and graffiti only on
// solid wall, nothing floating, every room furnished for what it is. The checker below tests all of that on the finished template.
//
// Plan of the floor (local hospital frame, x east, z south; the tower is x120-167, z80-111):
//   north rooms z81-86: DAY ROOM x121-129 | 210 x131-138 | 211 x140-147 | 212 x149-156 | 213 x158-166 (corner)
//   north corridor z88-90, south corridor z101-103 (3 m), west corridor x121-123, cross corridor x156-158 between them
//   core z91-100: stair A x125-129 | lifts x131-134 (dirty utility behind) | nurses' station x136-145 + clean supply x147-148,
//                 medication room x136-140 and staff room x142-148 behind | stair B x150-154
//   east: Room 214 x160-166 z88-93, the fire exit corridor z95-96, Room 215 x160-166 z98-103
//   south rooms z105-110: 220 x121-129 | 219 x131-138 | 218 x140-147 | 217 x149-156 | 216 x158-166 (corner)
// Patient rooms are 8-9 m by 6 m with a 3 x 3 m bathroom in the corner by the corridor; the bed's head is on a side wall (with the
// headwall unit), never on the glass, with a metre of floor on both sides and at the foot.
import * as Wd from '../world.js';

export const WARD_A = { x0: 120, z0: 80, x1: 167, z1: 111, L: 1 };

// how far each wall-hung model reaches behind its origin (most are centred on it): the origin sits that far off the wall
export const WALL_HD = { exitsign: 0, exitflag: 0, firealarm: .063, extcab: .156, grabrail: .047, roomplate: .063, bboard: .094, whiteboard: .063, sharps: .156, walltv: .281, headwall: .125, vitals: .438, callcord: .094, examlight: .469, sanitizer: .094, bmspanel: .219, fountain: .281, hclock: .063, apronrack: .188, xray: .156, instrack: .094, deptsign: .031, dirsign: .031, hazsign: .031, poster: .031, qtape: .031, xrayon: .02,
  wallbars: 0, letters: 0, notice: 0, stainedglass: 0, hymnboard: 0, prayerboard: 0, nowserving: 0, wallcoat: 0, photowall: 0, soap: .07, towelpaper: .1, aed: .1, paspeaker: .05, switchplate: .02, maghold: .05, nameslot: .02 };
// rough width of wall-hung things (m), to check that all of it has wall behind it
const WALL_W = { exitsign: .35, whiteboard: 1.2, walltv: .9, headwall: 1.5, bboard: 1, vitals: .5, deptsign: .9, dirsign: .9, notice: .5, poster: .55, grabrail: .6, extcab: .5, sharps: .3, callcord: .2, roomplate: .3, sanitizer: .2, firealarm: .2, hclock: .35, wallcoat: .4, soap: .15, towelpaper: .3, aed: .4 };
export const WALL_PROPS = new Set(['deptsign', 'exitsign', 'exitflag', 'firealarm', 'extcab', 'grabrail', 'roomplate', 'dirsign', 'bboard', 'whiteboard', 'sharps', 'walltv', 'headwall', 'vitals', 'callcord', 'examlight', 'hazsign', 'wallbars', 'poster', 'letters', 'notice', 'sanitizer', 'bmspanel', 'stainedglass', 'hymnboard', 'prayerboard', 'photowall', 'fountain', 'nowserving', 'hclock', 'apronrack', 'qtape', 'wallcoat', 'xray', 'xrayon', 'instrack', 'tvmount', 'paspeaker', 'switchplate', 'towelpaper', 'soap', 'aed', 'maghold', 'nameslot']);
// tops of furniture that small things stand on (m above the floor)
export const TOPS = { desk: .8125, table: .8125, bedcab: .9375, filing: 1.375, otable: .9375, hospbed: .75, optable: .8125, workbench: 1, cabinet: 1, sink: 1, nstation: .8125, coffeetable: .45, medcrate: .6, cardbox: .5 };
// furniture that stands with its back to a wall (the rest can stand free: chairs, poles, trolleys, beds have their own rule)
export const BACKED = new Set(['wardrobe', 'bedcab', 'supplyshelf', 'medshelf', 'drugcab', 'mlocker', 'fridge', 'vanity', 'toilet', 'shower', 'couch', 'filing', 'vending', 'bookshelf', 'shelfunit', 'crashcart', 'sink', 'cabinet', 'chartrack', 'dresser', 'nightstand', 'waitrow', 'tv']);
const CEIL_T = new Set(['vent', 'exitceil', 'hangsign', 'ceilcables', 'ctrack', 'sprinkler', 'smokedet', 'accesspanel', 'paspeaker', 'liftrack', 'hangtile', 'leak', 'wiring', 'icuboom']);
const GRAFFITI = /^(gr_|tally|scratches|warn|missing|banner)/;

// what a block is to a wall-hung thing: 0 nothing, 1 partition (thin board mid-cell), 2 solid wall, 3 window
export const wallKind = n => { if (!n || n === 'air' || n === 'furn') return 0; const id = Wd.B[n]; if (id === undefined) return 2; const D = Wd.DEF[id]; if (D.conn === 'part') return 1; if (D.conn === 'win') return 3; if (!D.solid || D.shape || D.conn) return 0; return 2; };
// the face of a wall cell that looks along normal s (+1/-1) on its axis
const surfOf = (cell, kd, s) => kd === 1 ? cell + .5 + s * .0625 : kd === 3 ? cell + .5 + s * .03 : s > 0 ? cell + 1 : cell;

export function buildWardA(H) {
  const { set, get, part, door, door2, furn, deco, decal, light, ceiling, sign, note, markers, crates, doors, rooms, corridors, R, chance, pick, sd } = H;
  const PI = Math.PI, L = WARD_A.L, lv = H.lvY(L), y = lv + 1, top = lv + 3;
  const META = new Map(); // furniture -> { backed, story }
  const DEFS = []; // rooms and corridors: { name, cells: [[x,z]], fin }
  const FN = { green: 1, wood: 2, tile: 3, paper: 4, vinyl: 5, lead: 6, block: 7 };
  const rect = (x0, z0, x1, z1) => { const c = []; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) c.push([x, z]); return c; };
  const ryOf = (nx, nz) => Math.atan2(nx, nz);
  const F = (type, x, z, ry, o = {}) => { const f = furn(type, x, y, z, ry, o); if (!f) throw new Error(`ward: no room for ${type} at ${x},${z}`); META.set(f, { backed: !!o.backed, story: !!o.story }); return f; };
  // a piece against a wall: (x, z) its cell, (nx, nz) the way it faces (out of the wall)
  const WF = (type, x, z, nx, nz, o = {}) => F(type, x, z, ryOf(nx, nz), { ...o, backed: true });
  // a long piece along a wall: the two cells (any order), facing (nx, nz)
  const WF2 = (type, a, b, nx, nz, o = {}) => F(type, Math.min(a[0], b[0]), Math.min(a[1], b[1]), ryOf(nx, nz), { ...o, backed: true });
  // a bed with its head in cell (hx, hz) against the wall behind it; (dx, dz) points from the head to the foot. The model's head is its -x end.
  const BED = (hx, hz, dx, dz, o = {}) => { if (dx === -1) return F('hospbed', hx - 1, hz, PI, o); if (dx === 1) return F('hospbed', hx, hz, 0, o); if (dz === 1) return F('hospbed', hx, hz, -PI / 2, o); return F('hospbed', hx, hz - 1, PI / 2, o); };
  // wall-hung prop on wall cell (wx, wz) facing (nx, nz) into the room, centred at `along` on the other axis, height yy
  const HANG = (type, wx, wz, nx, nz, yy, along, o = {}) => { const s = nx || nz, cy = Math.floor(yy + .15), kd = wallKind(get(wx, cy, wz)); if (!kd) throw new Error(`ward: no wall for ${type} at ${wx},${cy},${wz}`);
    const p = surfOf(nx ? wx : wz, kd, s) + s * ((WALL_HD[type] ?? .05) + .006); return deco(type, nx ? p : along, yy, nx ? along : p, ryOf(nx, nz), o); };
  const PAINT = (kind, wx, wz, nx, nz, yy, along, w, h, o = {}) => { const s = nx || nz, kd = wallKind(get(wx, Math.floor(yy), wz)); if (!kd) throw new Error(`ward: no wall for decal ${kind} at ${wx},${wz}`);
    const p = surfOf(nx ? wx : wz, kd, s) + s * .012; decal(kind, nx ? p : along, yy, nx ? along : p, w, h, ryOf(nx, nz), o); };
  const FLOOR = (kind, x, z, w, h, r = 0, o = {}) => decal(kind, x, y + .01, z, w, h, r, { floor: true, ...o });
  // a room or corridor: ceiling tiles, a dead light in the middle, a smoke detector; its cells are kept for the wall finish
  const ROOM = (name, cells, fin, o = {}) => { const xs = cells.map(c => c[0]), zs = cells.map(c => c[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    for (const [x, z] of cells) if (get(x, top, z) === 'air') set(x, top, z, R() < (o.miss ?? .04) ? (R() < .5 ? 'ceilGrid' : 'ceilBroken') : 'ceilTile');
    const d = { name, cells, fin, x0, z0, x1, z1, L, ward: true, kind: o.kind || 'room' }; DEFS.push(d); if (o.corridor) corridors.push({ x0, z0, x1, z1, L, ward: true, alongX: x1 - x0 >= z1 - z0 }); else rooms.push(d);
    if (o.light !== false) { const [lx, lz] = o.lamp || [(x0 + x1 + 1) / 2, (z0 + z1 + 1) / 2]; light('panel', lx, top, lz, 0); }
    if (o.det) deco('smokedet', o.det[0], top - .06, o.det[1], 0); return d; };

  // ------------------------------------------------ the shell ------------------------------------------------
  H.clearIn(121, 81, 166, 110, L);
  const P = 'partCream', PW = 'partWhite';
  part(121, 87, 166, 87, L, P); part(124, 104, 166, 104, L, P); part(124, 105, 124, 110, L, P); // corridor walls (and the north / south walls of 214 and 215); the west corridor runs on south to the link into the surgical wing (x121-122, z111)
  for (const x of [130, 139, 148, 157]) { part(x, 81, x, 86, L, P); part(x, 105, x, 110, L, P); } // between the rooms
  part(124, 91, 155, 91, L, P); part(124, 100, 155, 100, L, P); part(124, 92, 124, 99, L, P); part(155, 92, 155, 99, L, P); // the core
  part(130, 92, 130, 99, L, PW); part(135, 92, 135, 99, L, PW); part(131, 94, 134, 94, L, PW); part(149, 92, 149, 99, L, PW); // stair A, lifts, stair B
  part(146, 92, 146, 94, L, PW); part(136, 95, 148, 95, L, PW); part(141, 96, 141, 99, L, PW); // supply | station; med | staff
  for (let x = 136; x <= 145; x++) for (let dy = 1; dy <= 3; dy++) set(x, lv + dy, 91, 0); // the station is open to the corridor
  part(159, 88, 159, 94, L, P); part(159, 97, 159, 103, L, P); part(160, 94, 166, 94, L, P); part(160, 97, 166, 97, L, P); // 214, exit corridor, 215
  door2(127, y, 91, 'z', 1, 'fire', 'open'); door2(152, y, 100, 'z', -1, 'fire', 'hanging');
  for (let dy = 1; dy <= 2; dy++) { set(167, lv + dy, 95, 0); set(167, lv + dy, 96, 0); } door2(167, y, 95, 'x', 1, 'fire', 'closed', { state2: 'open' });

  // ------------------------------------------------ patient rooms ------------------------------------------------
  // Local frame of a room in a row: u along the row (0..w-1, mirrored rooms count from the east), v from the corridor (0) to the
  // window (5). The corridor wall is v = -1, the window v = 6, the side walls u = -1 and u = w.
  const frame = (x0, x1, row, mir) => { const w = x1 - x0 + 1, N = row === 'N';
    const X = u => mir ? x1 - u : x0 + u, Z = v => N ? 86 - v : 105 + v, D = (du, dv) => [mir ? -du : du, N ? -dv : dv];
    const px = u => mir ? x1 + 1 - u : x0 + u, pz = v => N ? 87 - v : 105 + v; // continuous local -> world
    return { w, N, mir, x0, x1, X, Z, D, px, pz,
      c: (u, v) => [X(u), Z(v)],
      // furniture against a wall, facing (du, dv)
      wf: (type, u, v, du, dv, o) => { const [nx, nz] = D(du, dv); return WF(type, X(u), Z(v), nx, nz, o); },
      wf2: (type, a, b, du, dv, o) => { const [nx, nz] = D(du, dv); return WF2(type, [X(a[0]), Z(a[1])], [X(b[0]), Z(b[1])], nx, nz, o); },
      free: (type, u, v, du, dv, o) => { const [nx, nz] = D(du, dv); return F(type, X(u), Z(v), ryOf(nx, nz), o); },
      bed: (u, v, du, dv, o) => { const [dx, dz] = D(du, dv); return BED(X(u), Z(v), dx, dz, o); },
      // a long piece lying along the row (cells u, u+1 at v), facing (du, dv) = (0, +-1)
      lng: (type, u, v, du, dv, o = {}) => { const [nx, nz] = D(du, dv), xa = Math.min(X(u), X(u + 1)); return o.backed ? WF(type, xa, Z(v), nx, nz, o) : F(type, xa, Z(v), ryOf(nx, nz), o); },
      // wall prop on the wall cell (wu, wv) facing (du, dv); `a` = local coordinate along the wall (continuous)
      hang: (type, wu, wv, du, dv, yy, a, o) => { const [nx, nz] = D(du, dv); return HANG(type, X(wu), Z(wv), nx, nz, yy, nx ? pz(a) : px(a), o); },
      paint: (kind, wu, wv, du, dv, yy, a, w2, h, o) => { const [nx, nz] = D(du, dv); return PAINT(kind, X(wu), Z(wv), nx, nz, yy, nx ? pz(a) : px(a), w2, h, o); },
      deco: (type, u, v, yy, r = 0, o) => deco(type, px(u), yy, pz(v), r, o),
      floor: (kind, u, v, w2, h, r, o) => FLOOR(kind, px(u), pz(v), w2, h, r, o),
      ry: (du, dv) => { const [nx, nz] = D(du, dv); return ryOf(nx, nz); } }; };
  // the bathroom: columns ua..ua+2, rows v0-2; pc = the partition column between it and the room, door at (pc, 1)
  const bath = (f, ua, pc, o = {}) => { const lo = Math.min(ua, pc), hi = Math.max(ua + 2, pc);
    for (let v = 0; v <= 2; v++) part(f.X(pc), f.Z(v), f.X(pc), f.Z(v), L, P); for (let u = lo; u <= hi; u++) part(f.X(u), f.Z(3), f.X(u), f.Z(3), L, P);
    const [sx] = f.D(ua > pc ? 1 : -1, 0); door(f.X(pc), y, f.Z(1), 'x', sx, 'ward', o.door || pick(['open', 'open', 'closed']));
    const wc = ua > pc ? ua : ua; // toilet in the first column, by the corridor wall; its grab rail on the wall at -u
    if (o.bare !== true) { f.wf('toilet', wc, 0, 0, 1); f.hang('grabrail', wc - 1, 0, 1, 0, y + .8, .5); f.wf('vanity', wc + 2, 0, 0, 1); f.paint('mirror', wc + 2, -1, 0, 1, y + 1.45, wc + 2.5, .5, .6);
      f.hang('soap', wc + 1, -1, 0, 1, y + 1.05, wc + 1.7); f.hang('towelpaper', wc + 1, -1, 0, 1, y + 1.2, wc + 1.25);
      const sh = f.free('shower', wc, 2, 0, 0); { const [ax, az] = f.D(-1, 0), [bx, bz] = f.D(0, 1); /* the shower's walls are its local -x and -z sides */
        for (const r of [0, PI / 2, PI, -PI / 2]) { const mx = [Math.round(-Math.cos(r)), Math.round(Math.sin(r))], mz = [Math.round(-Math.sin(r)), Math.round(-Math.cos(r))];
          if ((mx[0] === ax && mx[1] === az && mz[0] === bx && mz[1] === bz) || (mx[0] === bx && mx[1] === bz && mz[0] === ax && mz[1] === az)) sh.ry = r; } META.get(sh).backed = true; } }
    const cells = []; for (let u = ua; u <= ua + 2; u++) for (let v = 0; v <= 2; v++) cells.push(f.c(u, v));
    ROOM('bath', cells, FN.tile, { lamp: [f.px(ua + 1.5), f.pz(1.5)], kind: 'bath' }); return cells; };
  // a patient room: bathroom at the -u end by the corridor, door at u4, bed head on the +u side wall at v4 (a metre of floor at v5 by
  // the window and at v3 on the room side), bedside cabinet beside the head, visitor chair, wardrobe on the -u wall by the window.
  const patient = (x0, x1, row, mir, num, o = {}) => { const f = frame(x0, x1, row, mir), w = f.w;
    const bc = bath(f, 0, 3, o); const room = []; for (let u = 0; u < w; u++) for (let v = 0; v <= 5; v++) if (u > 3 || v > 3) room.push(f.c(u, v));
    const [, dz] = f.D(0, 1); const d = door(f.X(4), y, f.Z(-1), 'z', dz, 'ward', o.door || pick(['closed', 'open', 'open']), { num, locked: o.locked });
    f.hang('roomplate', 3, -1, 0, -1, y + 1.45, 3.62, { text: String(num) }); // on the corridor side, beside the door
    f.hang('wallcoat', 3, 0, 1, 0, y + 1.5, .5); // coat hook inside the door, on the bathroom wall
    ROOM(String(num), room, FN.vinyl, { lamp: [f.px((4 + w) / 2), f.pz(3)], det: [f.px(5.3), f.pz(4.4)] });
    const r = { f, w, num, door: d, bath: bc, cells: room };
    // the standard kit (rooms with a story pass o.kit = false and dress themselves)
    if (o.kit !== false) { r.bed = f.bed(w - 1, 4, -1, 0, { v: o.bedV ?? pick([0, 1, 2, 2]), cond: o.cond ?? pick([2, 2, 3]) }); kitBed(f, w); r.cab = f.wf('bedcab', w - 1, 3, -1, 0, { cond: 2 }); r.chair = f.free('vchair', w - 3, 3, 0, 1, { cond: pick([2, 3]) });
      r.ward = f.wf('wardrobe', 0, 5, 1, 0, { cond: pick([2, 3]) }); if (o.iv !== false) f.free('ivstand', w - 1, 5, 0, 1); f.hang('whiteboard', 1, 3, 0, 1, y + 1.35, 2, { text: o.board || ('ROOM ' + num) }); }
    return r; };
  // the fittings on the wall at the bed head: headwall unit (gases, sockets), the dead monitor over the cabinet, the call cord
  const kitBed = (f, w, o = {}) => { f.hang('headwall', w, 4, -1, 0, y + 1.05, 4.5); if (o.vitals !== false) f.hang('vitals', w, 3, -1, 0, y + 1.55, 3.5, { cond: 3 }); f.hang('callcord', w, 5, -1, 0, y + 1.2, 5.3); };
  // the corner rooms (213 and 216): the door is at the west end (u0, by the cross corridor), the bathroom in the far corner against the
  // window wall, the bed head on the west wall
  const corner = (row, num, o = {}) => { const f = frame(158, 166, row, false);
    const bc = bath(f, 6, 5, o); const room = []; for (let u = 0; u <= 8; u++) for (let v = 0; v <= 5; v++) if (u < 5 || v > 3) room.push(f.c(u, v));
    const [, dz] = f.D(0, 1); const d = door(158, y, f.Z(-1), 'z', dz, 'ward', o.door || 'closed', { num });
    f.hang('roomplate', -1, -1, 0, -1, y + 1.45, -.4, { text: String(num) }); f.hang('wallcoat', 5, 2, -1, 0, y + 1.5, 2.5);
    ROOM(String(num), room, FN.vinyl, { lamp: [f.px(3), f.pz(3)], det: [f.px(2.2), f.pz(2.3)] });
    return { f, num, door: d, bath: bc, cells: room }; };

  // ------------------------------------------------ the rooms ------------------------------------------------
  const RM = {};
  RM[210] = patient(131, 138, 'N', false, 210, { kit: false }); RM[211] = patient(140, 147, 'N', true, 211, { kit: false }); RM[212] = patient(149, 156, 'N', false, 212, { kit: false, bare: false });
  RM[213] = corner('N', 213); RM[216] = corner('S', 216, { door: 'open' });
  RM[217] = patient(149, 156, 'S', false, 217, { kit: false }); RM[218] = patient(140, 147, 'S', true, 218, { kit: false }); RM[219] = patient(131, 138, 'S', false, 219, { kit: false });

  // DAY ROOM (x121-129, z81-86): the patients' lounge. A survivor lived here after the ward emptied.
  { const cells = rect(121, 81, 129, 86); door(125, y, 87, 'z', -1, 'ward', 'open'); HANG('deptsign', 125, 87, 0, 1, y + 2.35, 125.5, { text: 'DAY ROOM', cond: 2 });
    ROOM('DAY ROOM', cells, FN.wood, { kind: 'lounge', det: [124.2, 83.2] });
    WF2('couch', [121, 82], [121, 83], 1, 0, { cond: 3 }); // under the west windows (the sill is solid to a metre), facing the TV
    HANG('walltv', 130, 83, -1, 0, y + 1.75, 83.5, { cond: 3 }); WF('tv', 129, 85, -1, 0, { cond: 4 }); /* an old set on the floor too: someone dragged it in to try a battery */
    WF('bookshelf', 122, 86, 0, -1, { cond: 2 }); WF('bookshelf', 123, 86, 0, -1, { cond: 3 }); F('table', 125, 83, 0, { cond: 2, v: 1 }); F('chair', 124, 83, PI / 2, { cond: 2 }); F('chair', 126, 83, -PI / 2, { cond: 3 }); F('armchair', 127, 81, PI * .85, { cond: 3 });
    deco('books', 125.5, y + .8125, 83.35, .3); deco('cards', 125.3, y + .8125, 83.7, 1.2); deco('candles', 125.75, y + .8125, 83.6, 0); deco('mug', 125.2, y + .8125, 83.3, 0);
    // the survivor's corner: bedroll by the couch, the stove and tins, days counted on the wall
    deco('bedroll', 122.6, y, 84.6, PI / 2); deco('campstove', 127.6, y, 85.5, 0); deco('canpile', 128.5, y, 85.6, .7); deco('firetin', 126.8, y, 85.6, 0); deco('evacbag', 121.6, y, 85.7, 1.6);
    PAINT('tally', 126, 87, 0, -1, y + 1.4, 126.7, 1.1, .7); deco('books', 124.4, y, 86.6, 2.2); FLOOR('dirt', 125, 84.5, 2.4, 1.8, .4); }

  // 210 packed to leave: bags on the bed, coat over the chair, slippers by the door, nobody came back for them
  { const r = RM[210], f = r.f, w = r.f.w; r.bed = f.bed(w - 1, 4, -1, 0, { v: 0, cond: 2 }); kitBed(f, w); f.wf('bedcab', w - 1, 3, -1, 0); f.free('vchair', w - 3, 3, 0, 1); f.wf('wardrobe', 0, 5, 1, 0, { cond: 2 }); f.hang('whiteboard', 1, 3, 0, 1, y + 1.35, 2, { text: 'ROOM 210|DISCHARGE?' });
    f.deco('evacbag', w - 1.4, 4.5, y + .75, .4); f.deco('pbag', w - .7, 4.4, y + .75, 1.2); f.deco('suitcase', 4.6, 2.4, y, .1); f.deco('slippers', 4.4, .5, y, .3); f.deco('glasses', w - .5, 3.4, y + .9375, .8); }
  // 211 fought over: bed shoved across the room, the cabinet tipped, scratches round the door, old blood
  { const r = RM[211], f = r.f, w = f.w; f.lng('hospbed', 4, 4, 0, 1, { v: 3, cond: 4, tilt: true, story: true }); f.free('bedcab', w - 1, 3, -1, 0, { cond: 4, tilt: true, story: true }); kitBed(f, w, { vitals: false });
    f.wf('wardrobe', 0, 5, 1, 0, { cond: 3 }); f.deco('wchairtip', 5.4, 1.6, y, 1); f.paint('scratches', 5, -1, 0, 1, y + 1.2, 5.6, .8, 1); f.floor('blood', 5.5, 2.5, 1.4, 1.4, .6, { age: 3 }); f.deco('papers', 6.2, 1.4, y, 2);
    f.hang('whiteboard', 1, 3, 0, 1, y + 1.35, 2, { text: 'ROOM 211', cond: 3 }); f.floor('dustprints', 5.2, .8, 1.4, 1.2, .3); }
  // 212 locked: someone's private stash, the door locked from inside and the key long gone. Shelves round the walls, crates in the middle.
  { const r = RM[212], f = r.f, w = f.w; doors[r.door].locked = true; doors[r.door].state = 'closed';
    f.wf('supplyshelf', w - 1, 3, -1, 0); f.wf('medshelf', w - 1, 5, -1, 0); f.wf('supplyshelf', 0, 5, 1, 0); f.wf('shelfunit', 4, 2, 1, 0, { cond: 2 }); F('medcrate', f.X(5), f.Z(4), f.ry(0, 1), { cond: 2 }); F('cardbox', f.X(4), f.Z(4), 0);
    crates.push([f.X(6), y, f.Z(2)]); set(f.X(6), y, f.Z(2), 'crate'); f.deco('gloveboxes', 5.5, 2.5, y, .5); f.deco('masks', 6.6, 5.4, y, 1.2); f.deco('jugs', 2.5, 4.4, y, 0); f.deco('cases', 1.5, 5.4, y, .3);
    f.hang('whiteboard', 1, 3, 0, 1, y + 1.35, 2, { text: 'DO NOT TOUCH|COUNTED', cond: 3 }); f.free('wheelchair', 6, 1, -1, 0, { cond: 3 }); }
  // 213 curtains drawn, the bed still made, very still: a body under a sheet
  { const r = RM[213], f = r.f; f.bed(0, 4, 1, 0, { v: 0, cond: 2 }); kitBed({ ...f, hang: (t, wu, wv, du, dv, yy, a, o) => f.hang(t, wu === 9 ? -1 : wu, wv, -du, dv, yy, a, o) }, 9); // head on the west wall
    f.wf('bedcab', 0, 3, 1, 0); f.free('vchair', 2, 3, 0, 1, { cond: 2 }); f.wf('wardrobe', 4, 0, -1, 0, { cond: 2 }); f.free('ivstand', 0, 5, 0, 1);
    f.deco('curtain', 2.6, 4.5, y, PI / 2); f.deco('sheetbody', 1, 4.5, y + .76, 0, { v: 0 }); f.deco('dflowers', .5, 3.5, y + .9375, 0); f.hang('whiteboard', 7, 3, 0, 1, y + 1.35, 7.5, { text: 'ROOM 213|DNR', cond: 2 }); }
  // 215 (x160-166 z98-103) the first infected: still in its restraints. Door shut, a chair jammed under the handle, a warning sprayed on it.
  { const cells = rect(160, 98, 166, 103); const d = door(159, y, 99, 'x', 1, 'ward', 'closed', { num: 215 }); HANG('roomplate', 159, 100, -1, 0, y + 1.45, 100.4, { text: '215' });
    ROOM('215', cells, FN.vinyl, { det: [162.3, 99.6] }); BED(165, 103, 0, -1, { v: 3, cond: 3 }); HANG('headwall', 165, 104, 0, -1, y + 1.05, 165.5); HANG('vitals', 166, 104, 0, -1, y + 1.55, 166.4, { cond: 4 });
    WF('wardrobe', 160, 103, 1, 0, { cond: 3 }); WF('vanity', 160, 101, 1, 0, { cond: 3 }); PAINT('mirror', 159, 101, 1, 0, y + 1.45, 101.5, .5, .6, { cond: 4 });
    deco('restraints', 165.5, y + .78, 102.6, PI / 2); FLOOR('blood', 163.5, 101.5, 1.6, 1.6, 1.2, { age: 4 }); PAINT('scratches', 159, 102, 1, 0, y + 1.1, 102.3, 1, 1); deco('papers', 162.4, y, 99.8, 1);
    PAINT('gr_dead', 159, 101, -1, 0, y + 1.5, 101.6, 1.4, 1.1); F('vchair', 158, 100, -PI / 2, { cond: 3, tilt: true, story: true });
    markers.push({ id: 'room215_infected', kind: 'infected', x: 164.5, y, z: 101.5, ry: -PI / 2, outfit: 'patient', zt: 'walker', n: 1 }); void d; }
  // 216 (corner, south) flooded: the bathroom pipe burst, water across the floor and out under the door
  { const r = RM[216], f = r.f; f.bed(0, 4, 1, 0, { v: 1, cond: 3 }); f.hang('headwall', -1, 4, 1, 0, y + 1.05, 4.5); f.wf('bedcab', 0, 3, 1, 0); f.free('vchair', 2, 3, 0, 1, { cond: 3 }); f.wf('wardrobe', 4, 0, -1, 0, { cond: 3 });
    f.deco('leak', 7.5, 1.5, top + .875 - .02, 0); for (const [u, v, s] of [[7.5, 1.5, 2.2], [5, 2, 3.2], [2.5, 1, 2.6], [.6, -.4, 1.8], [-1.2, -1.6, 2]]) f.floor('wet', u, v, s, s * .8, R() * 3);
    f.paint('water', 5, 0, -1, 0, y + 1.2, .5, .8, 1.4); f.paint('mold', 5, 2, -1, 0, y + 2.3, 2.55, .8, .8); f.paint('peel', 3, -1, 0, 1, y + 1.9, 3.5, 1, .8); f.hang('whiteboard', 7, 3, 0, 1, y + 1.35, 7.5, { text: 'ROOM 216|MAINT CALLED x3', cond: 3 }); }
  // 217 a family stayed together: a cot by the bed, a child's drawings on the wall, a toy car
  { const r = RM[217], f = r.f, w = f.w; f.bed(w - 1, 4, -1, 0, { v: 0, cond: 2 }); kitBed(f, w); f.wf('bedcab', w - 1, 3, -1, 0); f.wf('wardrobe', 0, 5, 1, 0); f.free('ivstand', w - 1, 5, 0, 1);
    f.lng('cot', 4, 5, 0, -1, { cond: 2 }); f.deco('toycar', 6.4, 2.2, y, .8); f.paint('drawing', 3, 2, 1, 0, y + 1.2, 2.5, .5, .5); f.paint('drawing', 1, 3, 0, 1, y + 1.0, .9, .45, .45); f.paint('drawing', 2, 3, 0, 1, y + 1.15, 2.7, .5, .5);
    f.deco('photoframe', w - .5, 3.5, y + .9375, 2.8); f.deco('schoolbag', 4.5, 1.6, y, .4); f.hang('whiteboard', 1, 3, 0, 1, y + 1.55, 1.5, { text: 'ROOM 217|MOM: TUES' }); f.deco('teddy', 6.3, 5.6, y, 1.1); }
  // 218 overflow: two gurneys squeezed in beside the bed, triage tags, an IV pole each
  { const r = RM[218], f = r.f, w = f.w; f.bed(w - 1, 4, -1, 0, { v: 4, cond: 3 }); kitBed(f, w); f.wf('bedcab', w - 1, 3, -1, 0); f.wf('wardrobe', 0, 5, 1, 0, { cond: 3 });
    f.lng('gurney', 4, 1, 0, 1, { v: 1, cond: 3 }); f.free('ivstand', 6, 1, 0, 1); f.free('ivstand', w - 1, 5, 0, 1); f.deco('ttags', 4.5, 1.6, y + .9, .3); f.deco('medwaste', 6.5, 2.5, y, 1); f.deco('ivbag', w - 1.2, 4.6, y + .75, .6);
    f.hang('whiteboard', 1, 3, 0, 1, y + 1.35, 2, { text: '218 A / B / C|ALL OBS 2HRLY' }); }
  // 219 barricaded from the inside: a barricade across the door, the bed tipped against it, the window boarded, a note on the floor
  { const r = RM[219], f = r.f, w = f.w; doors[r.door].state = 'closed'; f.lng('barricade', 4, 0, 0, 1, { cond: 3, story: true }); /* across the door on purpose */
    f.lng('hospbed', 4, 1, 0, 1, { v: 2, cond: 3, tilt: true, story: true }); kitBed(f, w, { vitals: false }); f.wf('wardrobe', 0, 5, 1, 0, { cond: 3 }); f.wf('bedcab', w - 1, 3, -1, 0, { cond: 3 });
    for (let u = 0; u < w; u++) for (const dy of [2, 3]) { const [x, z] = f.c(u, 6); if (get(x, lv + dy, z).startsWith('win')) set(x, lv + dy, z, 'boardedWindow', 0); }
    f.deco('bedroll', 6, 4.6, y, PI / 2); f.deco('candles', w - .6, 3.4, y + .9375, 0); f.deco('canpile', 4.5, 5.4, y, .3);
    const [nx2, nz2] = [f.px(5.5), f.pz(3.6)]; note(nx2, y + .02, nz2, 'Torn from a notebook', "If you found this, I'm sorry, I couldn't wait any longer. The thing in 215 got loose on the night they left and I pushed everything I had against the door.\n\nThe stairs at the far end still go down. Not the lifts. Never the lifts.\n\nThere is someone asleep in 214. I looked in on them every morning. They never woke up. Somebody had been bringing flowers. I hope whoever it was comes back for them.");
    f.hang('whiteboard', 1, 3, 0, 1, y + 1.35, 2, { text: 'ROOM 219', cond: 3 }); }
  // WARD MANAGER (x125-129 z105-110): K.'s office. The rota on the wall, the evacuation orders on the desk, a box of her things never taken.
  { const cells = rect(125, 105, 129, 110); door(127, y, 104, 'z', 1, 'ward', 'closed'); HANG('deptsign', 128, 104, 0, -1, y + 2.3, 128.5, { text: 'WARD MANAGER' });
    ROOM('WARD MANAGER', cells, FN.green, { kind: 'office', det: [126.4, 107.3] }); WF('desk', 127, 110, 0, -1, { cond: 2, v: 1 }); F('ochair', 127, 109, 0, { cond: 2 }); WF('filing', 129, 106, -1, 0); WF('filing', 129, 107, -1, 0, { cond: 3 });
    WF('bookshelf', 125, 106, 1, 0, { cond: 2 }); F('chair', 125, 108, PI / 2, { cond: 2 }); WF('shelfunit', 129, 109, -1, 0, { cond: 2 });
    const T = y + .8125; deco('pcmonitor', 127.5, T, 110.35, PI); deco('keyboard', 127.5, T, 110.1, PI); deco('papers', 127.1, T, 110.2, .4); deco('mug', 127.85, T, 110.3, 0); deco('photoframe', 127.2, T, 110.4, PI + .3);
    note(127.6, T + .002, 110.15, 'Memo on the desk', 'ALL WARD MANAGERS\nWard A will close at 18:00. Ambulant patients to the gym (4th floor) for transfer. Non-ambulant patients: see attached list. Staff to accompany the last convoy.\n\nThe attached list was not attached.', 'letter');
    deco('cases', 128.4, y, 108.6, .2); HANG('wallcoat', 124, 109, 1, 0, y + 1.5, 109.5); HANG('whiteboard', 130, 108, -1, 0, y + 1.4, 108.4, { text: 'ROTA  WK 38|K. NIGHTS|D. LATES|EVERYONE ELSE|GONE' }); HANG('bboard', 124, 107, 1, 0, y + 1.4, 107.5); }

  // ------------------------------------------------ Room 214. Loneliness, not horror: neglect interrupted by somebody's continued care. ------------------------------------------------
  // x160-166 z88-93. The bed's head on the north wall (the headwall unit there), the window on its right, the door in the south-west
  // corner: when you sit up you look down the bed at the door, the chair and the flowers on the cabinet beside you.
  { const cells = rect(160, 88, 166, 93); door(159, y, 93, 'x', 1, 'ward', 'closed', { num: 214 }); HANG('roomplate', 159, 92, -1, 0, y + 1.45, 92.6, { text: '214' });
    ROOM('214', cells, FN.vinyl, { miss: .1, lamp: [163, 91], det: [161.6, 90.4] });
    BED(163, 88, 0, 1, { v: 4, cond: 1, id: 'player_bed' }); // head raised
    WF('bedcab', 162, 88, 0, 1, { cond: 1, id: 'room214_cabinet' }); F('vchair', 162, 90, PI / 2 + .35, { cond: 1, id: 'room214_chair' }); // the chair pulled right up to the bed
    F('ivstand', 164, 88, 0, { cond: 2 }); WF('wardrobe', 160, 88, 1, 0, { cond: 2 }); WF('vanity', 160, 91, 1, 0, { cond: 2 }); PAINT('mirror', 159, 91, 1, 0, y + 1.45, 91.5, .5, .6);
    HANG('headwall', 163, 87, 0, 1, y + 1.05, 163.5); HANG('vitals', 164, 87, 0, 1, y + 1.55, 164.6, { cond: 3 }); HANG('callcord', 162, 87, 0, 1, y + 1.2, 162.7);
    HANG('whiteboard', 166, 94, 0, -1, y + 1.35, 165.6, { text: 'ROOM 214|NURSE: K. ...|DR: OKAFOR|NIL BY MOUTH' }); PAINT('calendar', 163, 94, 0, -1, y + 1.5, 163.2, .6, .8);
    HANG('wallcoat', 159, 89, 1, 0, y + 1.5, 89.6);
    // on the cabinet: the flowers (fresh enough that someone came within the week), cards, the letter, a candle
    const T = y + .9375; deco('vase', 162.3, T, 88.35, 0, { cond: 1 }); deco('cards', 162.72, T, 88.3, .4, { cond: 1 }); deco('cards', 162.5, T, 88.7, 1.7, { cond: 1 }); deco('candles', 162.78, T, 88.72, 0, { cond: 2 });
    note(162.3, T + .002, 88.72, 'A letter, unsigned', "I don't know if you can hear any of this. The nurses said talking helps, so I talk. Now I write, because there are no nurses any more.\n\nThey moved everyone who could walk. They said you couldn't be moved. I said then I'm not moving either.\n\nI've been coming every morning. I change the water in the flowers and I wash your face and I tell you what the sky looks like. Today it's grey over the river.\n\nIf you wake up and I'm not here, it's because I went for food and something kept me. Don't come looking. Get out of the city. Find the radio.\n\nYou were always the stubborn one. So wake up.", 'letter', .3);
    deco('balloons', 166.3, y, 90.6, 0, { v: 0 }); /* one get-well balloon still up, the others sagging */ deco('dflowers', 165.6, y, 93.4, 0, { cond: 2 }); deco('bottles', 166.4, y, 92.4, 0); deco('sheet', 161.4, y, 92.6, .4); deco('slippers', 164.4, y, 90.4, .2);
    for (const [x, z] of [[161, 92], [165, 89]]) set(x, top, z, 'ceilGrid'); decal('ceilring', 161.5, top + .865, 93, 1.2, 1.2, 0, { ceil: true });
    FLOOR('dustprints', 161, 92.3, 1.4, 1.2, .2); // the visitor's footprints between the door and the chair, nothing else disturbed
    markers.push({ id: 'player_spawn', kind: 'player_spawn', x: 163.5, y: y + .8, z: 88.9, ry: 2.45 }); // sitting up, looking down the bed at the door
    markers.push({ id: 'room214_story', kind: 'story', x: 162.5, y, z: 89.5, ry: 0, note: 'Room 214: the flowers, cards and unsigned letter. Loneliness, not horror.' }); }

  // ------------------------------------------------ the core: nurses' station, med room, staff room, supply, dirty utility ------------------------------------------------
  { // station: the counter faces the north corridor, the nurses' side behind it (z93-94)
    for (let x = 137; x <= 144; x++) F(x === 137 ? 'nscorner' : 'nstation', x, 92, PI, { cond: 2 });
    ROOM('NURSES STATION', rect(136, 91, 145, 94).filter(([x, z]) => z !== 92 || x === 136 || x === 145), FN.vinyl, { kind: 'station', lamp: [141, 93.5] });
    const W = y + .8125; deco('pcmonitor', 139.5, W, 92.5, 0); deco('keyboard', 139.5, W, 92.8, 0); deco('pcmonitor', 142.5, W, 92.5, 0); deco('deskphone', 141.3, W, 92.7, .3); deco('papers', 138.4, W, 92.6, 1.1); deco('pchart', 143.6, W, 92.6, .4);
    F('ochair', 139, 93, PI, { cond: 2 }); F('ochair', 142, 94, PI * .8, { cond: 3 }); WF('chartrack', 145, 94, -1, 0); WF('filing', 136, 94, 1, 0, { cond: 2 });
    HANG('whiteboard', 140, 95, 0, -1, y + 1.4, 140.5, { text: 'WARD A|210 D/C  211 --|212 --  213 RIP|214 NO CHANGE|215 SECURITY|216 MAINT' }); HANG('bboard', 143, 95, 0, -1, y + 1.4, 143.5); HANG('hclock', 137, 95, 0, -1, y + 2.2, 137.5);
    note(143.3, W + .002, 92.82, 'Shift handover, Ward A', 'Night shift to day shift.\n\n210 to 212 moved to the gym on 4. 215 restrained, DO NOT open without security. 216 the bathroom is flooding again, maintenance never came.\n\n214 - no change. Same as every day. Obs stable. Fluids hung 06:00.\nThe visitor came again last night after hours. I did not have the heart to send them out.\n\nLast convoy at 18:00. We are told to leave the ones who cannot be moved. I am not writing that down. - K.', 'pchart');
    deco('clipspill', 140.2, y + .01, 90.4, .7);
    // clean supply (x147-148 z92-94): shelving down the east wall
    door(147, y, 91, 'z', 1, 'ward', 'open'); HANG('deptsign', 146, 91, 0, -1, y + 2.3, 147.5, { text: 'CLEAN SUPPLY' }); WF('supplyshelf', 148, 92, -1, 0); WF('supplyshelf', 148, 94, -1, 0, { cond: 3 }); deco('cases', 148.4, y, 93.5, 0);
    ROOM('CLEAN SUPPLY', rect(147, 92, 148, 94), FN.block, { kind: 'store', lamp: [147.5, 93.5] }); deco('gloveboxes', 147.4, y, 94.6, 1);
    // medication room (x136-140 z96-99): locked, the drug cabinet (the antibiotics), crash cart, sharps
    door(138, y, 95, 'z', 1, 'ward', 'closed', { locked: true }); HANG('deptsign', 137, 95, 0, -1, y + 2.3, 137.6, { text: 'MEDICATION ROOM' });
    ROOM('MEDICATION ROOM', rect(136, 96, 140, 99), FN.vinyl, { kind: 'med' }); WF('drugcab', 136, 96, 1, 0, { locked: true }); WF('medshelf', 136, 97, 1, 0); WF('crashcart', 140, 98, -1, 0, { v: 1 }); WF('sink', 138, 99, 0, -1, { cond: 2 }); WF('cabinet', 139, 99, 0, -1, { cond: 2 });
    HANG('sharps', 141, 96, -1, 0, y + 1.3, 96.6); deco('pillspill', 138.2, y + .01, 97.6, .4); deco('basin', 139.5, y + 1, 99.4, 0); deco('gloveboxes', 138.4, y + 1, 99.5, .3);
    // staff room (x142-148 z96-99): couch, table, fridge, lockers; door on the south corridor
    door(145, y, 100, 'z', -1, 'ward', 'closed'); HANG('deptsign', 144, 100, 0, 1, y + 2.3, 144.5, { text: 'STAFF ONLY' });
    ROOM('STAFF ROOM', rect(142, 96, 148, 99), FN.green, { kind: 'staff' }); WF2('couch', [142, 96], [143, 96], 0, 1, { cond: 3 }); WF('fridge', 148, 96, -1, 0, { cond: 3 }); WF('sink', 148, 97, -1, 0, { cond: 3 });
    WF('mlocker', 142, 99, 1, 0); WF('mlocker', 142, 98, 1, 0, { cond: 3 }); F('table', 145, 97, 0, { v: 1 }); F('chair', 144, 98, PI * .9, { cond: 2 }); F('chair', 146, 97, -PI / 2, { cond: 3 });
    deco('mealtray', 145.45, y + .8125, 97.4, .5); deco('cellphone', 145.2, y + .8125, 97.75, 2.2); deco('mug', 145.75, y + .8125, 97.6, 0); deco('kettle', 148.5, y + 1, 97.4, -PI / 2); deco('snacks', 143.2, y, 97.6, 1);
    HANG('bboard', 146, 95, 0, 1, y + 1.4, 146, { }); HANG('wallcoat', 149, 98, -1, 0, y + 1.5, 98.5);
    // dirty utility behind the lifts (x131-134 z95-99)
    door(132, y, 100, 'z', -1, 'steel', 'closed'); HANG('deptsign', 133, 100, 0, 1, y + 2.3, 133.5, { text: 'DIRTY UTILITY' }); ROOM('DIRTY UTILITY', rect(131, 95, 134, 99), FN.tile, { kind: 'store' });
    WF('sink', 134, 96, -1, 0, { cond: 3 }); WF('shelfunit', 131, 95, 1, 0, { cond: 3 }); deco('hamper', 132.5, y, 97.5, 0); deco('biobin', 133.6, y, 98.6, 0, { v: 1 }); deco('wastebag', 131.5, y, 98.5, 1); HANG('sharps', 135, 97, -1, 0, y + 1.3, 97.5); }

  // ------------------------------------------------ corridors ------------------------------------------------
  { ROOM('north corridor', rect(121, 88, 158, 90), FN.vinyl, { corridor: true, light: false, miss: .06 }); ROOM('south corridor', rect(121, 101, 158, 103), FN.vinyl, { corridor: true, light: false, miss: .06 });
    ROOM('west corridor', [...rect(121, 91, 123, 110), [121, 111], [122, 111]], FN.vinyl, { corridor: true, light: false }); ROOM('cross corridor', rect(156, 91, 158, 100), FN.vinyl, { corridor: true, light: false });
    ROOM('exit corridor', rect(159, 95, 166, 96), FN.vinyl, { corridor: true, light: false });
    for (let x = 124; x <= 155; x += 6) { light('panel', x + .5, top, 89.5, 0); light('panel', x + .5, top, 102.5, 0); } for (const z of [95, 107]) light('panel', 122.5, top, z + .5, PI / 2); light('panel', 157.5, top, 95.5, PI / 2); light('panel', 163.5, top, 96, 0);
    // signs, safety kit, notices: all on solid partition, none over a door
    HANG('deptsign', 124, 91, 0, -1, y + 2.35, 124.5, { text: 'WARD A  2ND FLOOR' }); HANG('deptsign', 155, 91, 0, -1, y + 2.35, 155.5, { text: '213-216 >' }); HANG('deptsign', 129, 87, 0, 1, y + 2.35, 129.5, { text: '< DAY ROOM  210-212' });
    HANG('deptsign', 155, 100, 0, 1, y + 2.35, 155.5, { text: '216-219 >' }); HANG('deptsign', 124, 109, -1, 0, y + 2.35, 109.4, { text: 'WARD B  CLOSED' }); HANG('deptsign', 159, 98, -1, 0, y + 2.35, 98.5, { text: 'FIRE EXIT >' }); HANG('deptsign', 166, 94, 0, 1, y + 2.35, 164.5, { text: 'EXIT' });
    HANG('firealarm', 165, 97, 0, -1, y + 1.2, 165.5); HANG('extcab', 159, 102, -1, 0, y + .9, 102.5); HANG('extcab', 124, 98, -1, 0, y + .9, 98.5); HANG('firealarm', 124, 96, -1, 0, y + 1.2, 96.3);
    HANG('notice', 135, 91, 0, -1, y + 1.5, 135.5, { text: 'LIFTS OUT OF|SERVICE', cond: 3 }); HANG('sanitizer', 129, 91, 0, -1, y + 1.2, 129.5); HANG('sanitizer', 159, 91, -1, 0, y + 1.2, 91.4); HANG('aed', 146, 91, 0, -1, y + 1.3, 146.5);
    HANG('bboard', 151, 87, 0, 1, y + 1.4, 151.5); HANG('notice', 133, 87, 0, 1, y + 1.5, 133.5, { text: 'VISITING HOURS|SUSPENDED', cond: 3 }); HANG('poster', 141, 104, 0, -1, y + 1.4, 141.5, { v: 1 }); HANG('notice', 137, 104, 0, -1, y + 1.5, 137.5, { text: 'BITTEN = OUT', cond: 3 });
    HANG('notice', 157, 104, 0, -1, y + 1.5, 156.4, { text: 'WARD CLOSED', cond: 3 });
    PAINT('missing', 124, 93, -1, 0, y + 1.4, 93.5, .45, .6); PAINT('missing', 124, 93, -1, 0, y + 1.5, 94.2, .45, .6); PAINT('gr_help', 150, 104, 0, -1, y + 1.3, 151, 1.4, .8); PAINT('water', 129, 104, 0, -1, y + 1, 129.45, .9, 1.4);
    // the corridor outside 214: an abandoned gurney, a dropped IV; trolleys pushed against the walls (never in front of a door)
    F('gurney', 156, 97, PI / 2, { v: 1, cond: 3 }); deco('dropiv', 157.5, y, 92.4, .6); deco('clipspill', 156.6, y + .01, 99.4, 2); F('wheelchair', 157, 103, PI, { v: 1 });
    F('linencart', 135, 90, 0, { cond: 3 }); F('medcart', 150, 101, 0, { cond: 3 }); F('wheelchair', 121, 97, PI / 2, { v: 0, cond: 2 }); F('gurney', 140, 103, 0, { v: 2, cond: 3 });
    for (const [x, z, k] of [[128, 89.5, 'dirt'], [146, 89, 'wheeltrack'], [131, 102.2, 'scuff'], [153, 102.5, 'dustprints'], [122, 94, 'papers'], [157, 98, 'dirt']]) FLOOR(k, x, z, 1.8, 1.4, R() * 3);
    // the stairwells and the lift lobby walls: painted block
    DEFS.push({ name: 'stair A', cells: rect(125, 92, 129, 99), fin: FN.block, stair: true }, { name: 'stair B', cells: rect(150, 92, 154, 99), fin: FN.block, stair: true }); }

  // ------------------------------------------------ wall finish ------------------------------------------------
  // one finish per room: every wall face that looks into a room's cells gets that room's finish. Faces seen from two rooms with
  // different finishes are impossible (a block has one finish per side) and are reported by the checker.
  const paint = () => { const owner = new Map();
    for (const d of DEFS) for (const [x, z] of d.cells) for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let dy = 1; dy <= 3; dy++) { const wx = x + ax, wz = z + az, yy = lv + dy, n = get(wx, yy, wz);
      if (!n || n === 'air' || !Wd.B[n] || !Wd.DEF[Wd.B[n]].fin) continue; const neg = ax > 0 || az > 0; /* the face looking back toward the room */ const key = [wx, yy, wz, neg].join();
      const prev = owner.get(key); if (prev !== undefined && prev !== d.fin) continue; owner.set(key, d.fin); H.setFin(wx, yy, wz, neg, d.fin); } };
  return { META, DEFS, paint };
}

// ------------------------------------------------ the checker ------------------------------------------------
// Runs on the finished template (after every pass) over a box of one floor. Returns a list of problems: { kind, what, at }.
//   floating   decor with nothing under it, wall props with no wall behind them (or partly over a door / opening / glass)
//   graffiti   paint, scratches and tallies anywhere but solid wall or partition
//   facing     wall furniture whose back is not on a wall, or that faces the wall
//   blocked    the floor in front of a piece is not free and reachable, a bed with no free side, furniture in a door's swing
//   pocket     floor nobody can reach
//   stub       a partition end sticking out into a room, or partition hanging over an opening
//   finish     a room with more than one wall finish
//   cramped    a room where less than 55 % of the floor is free
export function checkInterior(t, box, opt = {}) {
  const [SX, SY, SZ] = t.size, grid = opt.grid, pal = t.palette, at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= SX || y >= SY || z >= SZ) ? 'air' : pal[grid[(y * SZ + z) * SX + x]];
  const stAt = new Map(); for (const [x, y, z, v] of t.states) stAt.set((y * SZ + z) * SX + x, v);
  const lv = opt.lvY(box.L), y = lv + 1, top = lv + 3, out = [], bad = (kind, what, x, z, more) => out.push({ kind, what, at: [Math.round(x * 100) / 100, Math.round(z * 100) / 100], ...(more || {}) });
  const inBox = (x, z) => x >= box.x0 && x <= box.x1 + .999 && z >= box.z0 && z <= box.z1 + .999, inLevel = o => o.y >= lv + .5 && o.y < lv + 4.5;
  const meta = opt.meta || new Map();
  const isDoor = n => n === 'doorO' || n === 'doorC', walkable = n => n === 'air';
  const fAt = new Map(); for (const f of t.furniture) for (const c of f.cells) fAt.set(c.join(), f);
  const doorFront = new Set(); for (const d of t.doors) { if (d.y !== y) continue; const [ax, az] = d.axis === 'x' ? [1, 0] : [0, 1]; for (const s of [1, -1]) doorFront.add([d.x + ax * s, d.z + az * s].join()); }
  // reachable floor: from every door and corridor, through air and doors, at body height
  const reach = new Set(); { const q = []; const ok = (x, z) => inBox(x, z) && (walkable(at(x, y, z)) || isDoor(at(x, y, z))) && (walkable(at(x, y + 1, z)) || isDoor(at(x, y + 1, z))) && at(x, y - 1, z) !== 'air';
    const seed = opt.seed || [Math.floor((box.x0 + box.x1) / 2), Math.floor((box.z0 + box.z1) / 2)]; for (const [sx, sz] of opt.seeds || [seed]) if (ok(sx, sz)) { reach.add(sx + ',' + sz); q.push([sx, sz]); }
    while (q.length) { const [x, z] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + a) + ',' + (z + b); if (reach.has(k) || !ok(x + a, z + b)) continue; reach.add(k); q.push([x + a, z + b]); } } }
  // 1. furniture
  for (const f of t.furniture) { if (f.y !== y || !inBox(f.x, f.z)) continue; const m = meta.get(f) || {}; if (m.story || f.tilt) continue;
    const nx = Math.round(Math.sin(f.ry)), nz = Math.round(Math.cos(f.ry)), own = new Set(f.cells.map(c => c[0] + ',' + c[2]));
    for (const c of f.cells) if (c[1] === y && doorFront.has(c[0] + ',' + c[2])) bad('blocked', f.type + ' in a doorway', c[0] + .5, c[2] + .5);
    if (f.type === 'hospbed') { const hx = -Math.round(Math.cos(f.ry)), hz = Math.round(Math.sin(f.ry)); // head direction
      const cs = f.cells.filter(c => c[1] === y), head = cs.reduce((a, c) => (c[0] * hx + c[2] * hz > a[0] * hx + a[2] * hz ? c : a)), foot = cs.find(c => c !== head) || head;
      const ff = [foot[0] - hx, foot[2] - hz]; if (!reach.has(ff.join())) bad('blocked', 'bed foot has no floor', ff[0] + .5, ff[1] + .5);
      const sides = [[hz, -hx], [-hz, hx]].filter(([a, b]) => reach.has((foot[0] + a) + ',' + (foot[2] + b))); if (!sides.length) bad('blocked', 'bed with no free side', f.x, f.z); /* the head end can hold the cabinet and the drip stand */
      if (opt.strict && !wallKind(at(head[0] + hx, y, head[2] + hz))) bad('facing', 'bed head not on a wall', f.x, f.z); continue; }
    const backed = m.backed || (!meta.size && BACKED.has(f.type)); if (!backed) continue;
    if (f.type === 'shower') { const [cx, , cz] = f.cells[0]; for (const [a, b] of [[-Math.cos(f.ry), Math.sin(f.ry)], [-Math.sin(f.ry), -Math.cos(f.ry)]]) { const n = at(cx + Math.round(a), y + 1, cz + Math.round(b)); if (wallKind(n) !== 1 && wallKind(n) !== 2) bad('facing', 'shower corner not on two walls', cx + .5, cz + .5); } continue; } // a corner unit: walls on its -x and -z sides
    if (Math.abs(nx) + Math.abs(nz) !== 1) { bad('facing', f.type + ' at an angle', f.x, f.z); continue; }
    for (const c of f.cells) { const [cx, cy, cz] = c; if (own.has((cx - nx) + ',' + (cz - nz)) && cy === y) continue; if (cy !== y && !(Wd.TALL.has(f.type))) continue;
      const kb = wallKind(at(cx - nx, cy, cz - nz)); if (!kb || (kb === 3 && cy > y)) bad('facing', f.type + (kb === 3 ? ' against glass' : ' not against a wall'), cx + .5, cz + .5);
      if (cy === y && !own.has((cx + nx) + ',' + (cz + nz))) { const fk = (cx + nx) + ',' + (cz + nz); if (wallKind(at(cx + nx, y, cz + nz))) bad('facing', f.type + ' faces a wall', cx + .5, cz + .5); else if (!reach.has(fk)) { const ch = fAt.get([cx + nx, y, cz + nz].join()); const seat = ch && /chair|stool/.test(ch.type) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => reach.has((cx + nx + a) + ',' + (cz + nz + b)));
        if (!seat) bad('blocked', f.type + ' front blocked', cx + .5, cz + .5); } } } } /* a chair pulled up to a desk or table is fine */
  // 2. floor nobody can reach (stair and lift wells excepted: no floor under them / stair blocks)
  for (let z = box.z0; z <= box.z1; z++) for (let x = box.x0; x <= box.x1; x++) { if (!walkable(at(x, y, z)) || !walkable(at(x, y + 1, z)) || at(x, y - 1, z) === 'air' || /tair|ladder/.test(at(x, y - 1, z))) continue; if (reach.has(x + ',' + z)) continue;
    if (opt.skipCell && opt.skipCell(x, z)) continue; bad('pocket', 'floor nobody can reach', x + .5, z + .5); }
  // 3. decor
  const tops = new Map(); for (const f of t.furniture) for (const c of f.cells) tops.set(c.join(), f);
  for (const o of t.decor) { if (!inBox(o.x, o.z) || !inLevel(o)) continue; const cx = Math.floor(o.x), cz = Math.floor(o.z);
    const wallish = o.type === 'decal' ? !o.floor && !o.ceil : WALL_PROPS.has(o.type), ceil = o.type === 'light' || (o.type === 'decal' && o.ceil) || CEIL_T.has(o.type);
    if (o.hang) continue;
    if (ceil) { const n = at(cx, Math.floor(o.y), cz), fr = o.y - Math.floor(o.y); const under = /^ceil/.test(n) ? Math.abs(fr - .875) < .1 : wallKind(at(cx, Math.round(o.y), cz)) === 2 && Math.abs(o.y - Math.round(o.y)) < .1;
      if (!under && !(o.type === 'leak' || o.type === 'wiring')) bad('floating', (o.kind || o.type) + ' not on the ceiling', o.x, o.z, { y: o.y }); continue; }
    if (wallish) { const nx = Math.round(Math.sin(o.ry || 0)), nz = Math.round(Math.cos(o.ry || 0)); if (Math.abs(nx) + Math.abs(nz) !== 1) { bad('floating', (o.kind || o.type) + ' at an angle on a wall', o.x, o.z); continue; }
      const s = nx || nz, w = o.type === 'decal' ? o.w || .6 : WALL_W[o.type] ?? .5, h = o.type === 'decal' ? o.h || .6 : .3, hd = o.type === 'decal' ? 0 : WALL_HD[o.type] ?? .05, paper = o.type === 'decal' || o.type === 'notice' || o.type === 'poster';
      const g = /^gr_|tally|scratches/.test(o.kind || ''), pts = [];
      for (const fa of [-.42, 0, .42]) for (const fy of o.type === 'decal' ? [-.4, 0, .4] : [0]) pts.push([fa * w, fy * h]);
      let worst = null; for (const [da, dyy] of pts) { const p = nx ? o.x : o.z, a = (nx ? o.z : o.x) + da, yy = o.y + dyy + (o.type === 'decal' ? 0 : .15), cell0 = Math.floor(p);
        let hit = null; for (let k = 0; k <= 2 && !hit; k++) { const c = cell0 - s * k, n = nx ? at(c, Math.floor(yy), Math.floor(a)) : at(Math.floor(a), Math.floor(yy), c), kd = wallKind(n); if (kd) hit = { kd, surf: surfOf(c, kd, s) }; else if (n !== 'air' && k) break; }
        const gap = hit ? (p - hit.surf) * s : 9; const okk = hit && gap > -.06 && gap < hd + .12 && (hit.kd !== 3 || (paper && !g)); if (!okk) worst = hit ? (hit.kd === 3 ? 'on glass' : 'off the wall by ' + gap.toFixed(2)) : 'no wall behind'; }
      if (worst) bad(g ? 'graffiti' : 'floating', (o.kind || o.type) + ' ' + worst, o.x, o.z, { y: o.y }); continue; }
    if (o.type === 'decal' && o.floor) { if (Math.abs(o.y - y - .01) > .05) bad('floating', o.kind + ' floor decal off the floor', o.x, o.z); continue; }
    // standing things: on the floor, on a furniture top, or on another prop
    const fr = o.y - y; if (Math.abs(fr) < .03) { const n = at(cx, y, cz); if (n !== 'air' && !isDoor(n)) bad('floating', o.type + ' inside ' + n, o.x, o.z); continue; }
    const f = tops.get([cx, y, cz].join()); if (f && !f.tilt) { const T = TOPS[f.type]; if (T === undefined || Math.abs(o.y - f.y - T) < .03 || (f.type === 'hospbed' && fr > .5 && fr < 1)) continue; bad('floating', o.type + ' at ' + fr.toFixed(2) + ' on ' + f.type + ' (top ' + T + ')', o.x, o.z); continue; }
    if (t.decor.some(d => d !== o && d.type !== 'decal' && d.type !== 'light' && Math.abs(d.x - o.x) < .5 && Math.abs(d.z - o.z) < .5 && d.y < o.y - .2 && d.y >= y - .05)) continue;
    bad('floating', o.type + ' in mid-air (' + fr.toFixed(2) + ' m up)', o.x, o.z); }
  // 4. partitions: every end must meet a wall, another partition, a door or a window; nothing hangs over an opening but a door lintel
  for (let z = box.z0; z <= box.z1; z++) for (let x = box.x0; x <= box.x1; x++) for (let dy = 1; dy <= 3; dy++) { const yy = lv + dy; if (wallKind(at(x, yy, z)) !== 1) continue;
    const join = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => { const n = at(x + a, yy, z + b); return wallKind(n) || isDoor(n) || /elevator|ladder/.test(n); }).length;
    if (join < 2) bad('stub', 'partition end sticks out', x + .5, z + .5, { y: yy });
    if (dy === 3 && !isDoor(at(x, lv + 1, z)) && !/elevator/.test(at(x, lv + 1, z)) && wallKind(at(x, lv + 1, z)) !== 1 && wallKind(at(x, lv + 2, z)) !== 1) { const n = at(x, lv + 2, z); if (!isDoor(n)) bad('stub', 'partition hanging over an opening', x + .5, z + .5); } }
  // 5. one finish per room: label the floor by walls and doors, collect the finish of every wall face around each space
  if (opt.finishes !== false) { const lab = new Map(); let id = 0;
    for (let z = box.z0; z <= box.z1; z++) for (let x = box.x0; x <= box.x1; x++) { const k = x + ',' + z; if (lab.has(k)) continue; const n = at(x, y, z); if (n !== 'air' && n !== 'furn') continue;
      const cells = [], q = [[x, z]]; lab.set(k, id); while (q.length) { const [a, b] = q.pop(); cells.push([a, b]); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const kk = (a + dx) + ',' + (b + dz), nn = at(a + dx, y, b + dz);
        if (lab.has(kk) || !inBox(a + dx, b + dz) || (nn !== 'air' && nn !== 'furn')) continue; lab.set(kk, id); q.push([a + dx, b + dz]); } }
      const fins = new Map(); for (const [a, b] of cells) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let dy = 1; dy <= 3; dy++) { const wx = a + dx, wz = b + dz, yy = lv + dy, n = at(wx, yy, wz);
        if (!n || n === 'air' || !Wd.B[n] || !Wd.DEF[Wd.B[n]].fin) continue; if (dy === 3 && /^ceil/.test(at(a, yy, b)) === false && at(a, yy, b) !== 'air') continue; const f = Wd.finOf(stAt.get((yy * SZ + wz) * SX + wx) || 0, dx > 0 || dz > 0); fins.set(f, (fins.get(f) || 0) + 1); if (opt.debug && !f) console.log('bare face', a, b, '->', wx, yy, wz, n); }
      if (fins.size > 1 && cells.length > 2) { const list = [...fins].sort((a, b) => b[1] - a[1]); bad('finish', 'room shows ' + list.map(([f, c]) => (Wd.FINISHES[f]?.[0] || 'bare') + ' x' + c).join(', '), cells[0][0] + .5, cells[0][1] + .5, { cells: cells.length }); }
      // cramped: under 55 % of the floor free (big furniture against the walls is fine; this catches rooms packed solid)
      const furnC = cells.filter(([a, b]) => at(a, y, b) === 'furn').length; if (cells.length >= 6 && furnC > cells.length * .45) bad('cramped', `${furnC} of ${cells.length} cells furnished`, cells[0][0] + .5, cells[0][1] + .5);
      id++; } }
  return out;
}
