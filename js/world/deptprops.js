// Riverside General Hospital, upper-floor departments: maternity and the nursery (incubator, bassinet, radiant warmer, delivery bed),
// the rehabilitation gym (parallel bars, practice stairs, treadmill), the labs (fume hood, microscope, centrifuge) and the chapel
// (pew, lectern). No power: dead displays, cold warmers, dust in the incubators.
// Built with the voxMesh/h3 that props.js passes in. 1/16 m boxes, centred on the footprint, resting on y = 0.
// Fronts face +z (the treadmill's console is at -z, you walk toward it; the pew's seat faces +z, the lectern's reader stands at -z).
export const DEPT_LOOKS = {
  incubator: ['Hood shut, empty', 'Hood cracked, blanket left in'], bassinet: ['Blanket folded', 'Tipped, tub on the floor'], babywarmer: ['Heater arm up', 'Arm bent down, tray pulled out'],
  birthbed: ['Leg rests up', 'Stripped, foot section dropped'], parallelbars: ['Standing', 'One rail fallen'], practicestairs: ['Standing', 'Top step split'],
  treadmill: ['Belt intact', 'Belt torn, console smashed'], fumehood: ['Sash down', 'Sash smashed, bottles left'], microscope: ['On the bench', 'On its side, slides spilled'],
  centrifuge: ['Lid shut', 'Lid open, tubes left in'], pew: ['Hymn books left', 'Seat cracked, books gone'], lectern: ['Book left open', 'Bare, ledge chipped'] };
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const STEEL = [176, 178, 176], DSTEEL = [120, 122, 122], BLACK = [34, 34, 36], WOOD = [150, 118, 82], DWOOD = [104, 76, 50], CREAM = [214, 206, 188], WHITE = [222, 222, 216],
  PLEX = [176, 196, 200, 1], BLUE = [96, 140, 168], PINK = [214, 170, 176], VINYL = [72, 92, 104], GRIME = [92, 84, 70], RUBBER = [44, 44, 46];

export function deptModel(type, seed, lk, voxMesh, h3) {
  const r = k => h3(seed, k, 93), S = 1 / 16, B = [];
  // boxes, later wins: [x0, y0, z0, x1, y1, z1, colour or (x,y,z) => colour, material (1 = glass)]
  const box = (x0, y0, z0, x1, y1, z1, c, m = 0) => B.push([x0, y0, z0, x1, y1, z1, c, m]);
  const out = (NX, NY, NZ) => voxMesh(NX, NY, NZ, S, (x, y, z) => { for (let i = B.length - 1; i >= 0; i--) { const b = B[i]; if (x < b[0] || x > b[3] || y < b[1] || y > b[4] || z < b[2] || z > b[5]) continue;
      if (!b[6]) return null; let c = typeof b[6] === 'function' ? b[6](x, y, z) : b[6]; if (!c) return null; if (b[7] === 1) return [c[0], c[1], c[2], 1];
      const n = h3(x, y, z, seed); c = mul(c, .9 + n * .16); if (y < 2 && h3(x >> 1, 0, z >> 1, seed + 5) < .4) c = mix(c, GRIME, .35); return c; } return null; }, NX * S / 2, 0, NZ * S / 2);
  const casters = (NX, NZ, y = 2) => { for (const x of [1, NX - 3]) for (const z of [1, NZ - 3]) { box(x, 0, z, x + 1, 1, z + 1, RUBBER); box(x, 2, z, x + 1, y, z + 1, DSTEEL); } };
  if (type === 'incubator') { // neonatal incubator on a wheeled cabinet: drawer base, mattress tray, a clear hood with two hand ports, a dead control panel
    const NX = 16, NY = 22, NZ = 10; casters(NX, NZ); box(1, 3, 1, 14, 10, 8, CREAM); box(2, 5, 8, 13, 6, 8, mul(CREAM, .8)); box(7, 7, 9, 8, 7, 9, DSTEEL);
    box(0, 11, 0, 15, 12, 9, WHITE); box(2, 13, 1, 13, 13, 8, BLUE); // tray and mattress
    box(13, 13, 0, 15, 16, 1, [64, 70, 74]); box(14, 14, 0, 14, 15, 0, [40, 44, 46]); // dead panel at the foot end
    box(1, 13, 0, 13, 20, 9, (x, y, z) => (x === 1 || x === 13 || z === 0 || z === 9 || y === 20) ? (lk === 1 && y === 20 && h3(x, z, 2, seed) < .3 ? null : PLEX) : null, 1);
    for (const x of [4, 9]) { box(x, 15, 9, x + 2, 17, 9, mul(DSTEEL, 1.1)); box(x, 16, 9, x + 1, 16, 9, null); } // hand port rings
    if (lk === 1) { box(4, 14, 2, 10, 14, 7, PINK); box(1, 19, 3, 6, 20, 9, null); } // blanket left in, a corner of the hood broken away
    return out(NX, NY, NZ); }
  if (type === 'bassinet') { // clear plastic tub on a steel cart with a shelf, a name card slot at the foot
    const NX = 12, NY = 16, NZ = 8;
    if (lk === 1) { box(0, 0, 0, 11, 2, 7, DSTEEL); box(1, 3, 1, 10, 3, 6, DSTEEL); box(2, 0, 9 - 8, 9, 5, 2, PLEX, 1); box(3, 0, 3, 8, 0, 6, PINK); return out(NX, NY, NZ); } // cart on its back, tub beside it
    casters(NX, NZ); box(1, 3, 1, 10, 3, 6, DSTEEL); box(1, 4, 1, 1, 9, 1, DSTEEL); box(10, 4, 1, 10, 9, 1, DSTEEL); box(1, 4, 6, 1, 9, 6, DSTEEL); box(10, 4, 6, 10, 9, 6, DSTEEL); box(1, 9, 1, 10, 9, 6, DSTEEL);
    box(1, 10, 0, 10, 15, 7, (x, y, z) => (x === 1 || x === 10 || z === 0 || z === 7 || y === 10) ? PLEX : null, 1); box(2, 11, 1, 9, 11, 6, WHITE); box(3, 12, 2, 8, 12, 5, BLUE);
    box(4, 13, 7, 7, 14, 7, [236, 232, 220]); return out(NX, NY, NZ); }
  if (type === 'babywarmer') { // radiant warmer: an open bassinet bed with drop sides, a mast with the heater head reaching over, a drawer stack
    const NX = 14, NY = 34, NZ = 12; casters(NX, NZ); box(1, 3, 2, 12, 10, 9, CREAM); for (const y of [5, 8]) box(2, y, 9, 11, y, 9, mul(CREAM, .78));
    box(0, 11, 1, 13, 12, 10, WHITE); box(1, 13, 2, 12, 13, 9, BLUE); box(0, 13, 1, 13, 16, 1, PLEX, 1); box(0, 13, 10, 13, 16, 10, PLEX, 1); box(0, 13, 1, 0, 16, 10, PLEX, 1);
    box(13, 3, 4, 13, 31, 6, DSTEEL); box(12, 24, 3, 13, 28, 7, [72, 76, 80]); // mast and its dead display
    if (lk === 0) { box(4, 31, 3, 13, 32, 8, DSTEEL); box(3, 29, 2, 8, 31, 9, mul(CREAM, .9)); box(4, 29, 3, 7, 29, 8, [60, 40, 34]); } // heater head over the bed
    else { box(9, 22, 4, 13, 23, 6, DSTEEL); box(6, 17, 3, 10, 22, 8, mul(CREAM, .9)); box(1, 10, 10, 12, 11, 11, CREAM); box(1, 0, 11, 12, 1, 11, null); } // arm bent down, tray out
    return out(NX, NY, NZ); }
  if (type === 'birthbed') { // labour and delivery bed, 2 m: raised back, split foot section, padded leg rests on posts, side rails
    const NX = 32, NY = 20, NZ = 16; casters(NX, NZ, 3); box(2, 4, 3, 29, 8, 12, CREAM); box(0, 9, 1, 31, 9, 14, DSTEEL);
    for (let x = 0; x < 20; x++) box(x, 10, 2, x, 11 + Math.max(0, Math.round((10 - x) * .55)), 13, x < 10 ? VINYL : VINYL); // back raised toward x = 0
    box(0, 10, 2, 1, 18, 13, mul(VINYL, .85)); box(20, 10, 2, 25, 11, 13, VINYL); // seat
    if (lk === 0) { box(26, 6, 4, 31, 8, 11, VINYL); for (const z of [2, 12]) { box(28, 9, z, 28, 16, z + 1, DSTEEL); box(26, 16, z - 1, 31, 18, z + 2, VINYL); } } // leg rests up
    else { box(26, 2, 4, 31, 4, 11, mul(VINYL, .7)); box(20, 11, 5, 25, 11, 9, [150, 120, 96]); } // foot section dropped, seat torn back to the foam
    for (const z of [1, 14]) { box(6, 12, z, 18, 12, z, DSTEEL); box(6, 10, z, 6, 12, z, DSTEEL); box(18, 10, z, 18, 12, z, DSTEEL); }
    return out(NX, NY, NZ); }
  if (type === 'parallelbars') { // 3 m walking bars: a low wooden platform, two steel rails on adjustable posts
    const NX = 48, NY = 16, NZ = 12; box(0, 0, 0, 47, 1, 11, WOOD); box(1, 2, 1, 46, 2, 10, [90, 110, 120]);
    for (const z of [1, 10]) { for (const x of [2, 23, 45]) box(x, 2, z, x, 14, z, DSTEEL); const fall = lk === 1 && z === 10; if (!fall) box(1, 15, z, 46, 15, z, STEEL); else box(1, 3, z - 1, 46, 3, z - 1, STEEL); }
    return out(NX, NY, NZ); }
  if (type === 'practicestairs') { // rehab training steps: three steps up, a platform, three down, handrails both sides
    const NX = 32, NY = 24, NZ = 14;
    for (let s = 0; s < 3; s++) { box(s * 3, 0, 1, 31 - s * 3, 2 + s * 3, 12, (x, y, z) => y === 2 + s * 3 ? (lk === 1 && s === 2 && x > 12 && x < 19 && z > 5 && z < 8 ? null : WOOD) : mul(WOOD, .82)); }
    box(9, 9, 1, 22, 9, 12, [120, 70, 60]); // anti-slip platform top
    for (const z of [0, 13]) { box(0, 0, z, 0, 14, z, DSTEEL); box(31, 0, z, 31, 14, z, DSTEEL); box(15, 9, z, 15, 22, z, DSTEEL);
      for (let x = 0; x <= 15; x++) box(x, 14 + Math.round(x * 8 / 15), z, x, 14 + Math.round(x * 8 / 15), z, STEEL); for (let x = 16; x <= 31; x++) box(x, 14 + Math.round((31 - x) * 8 / 15), z, x, 14 + Math.round((31 - x) * 8 / 15), z, STEEL); }
    return out(NX, NY, NZ); }
  if (type === 'treadmill') { // medical treadmill: belt deck along z, side rails, console at the -z end
    const NX = 12, NY = 22, NZ = 28; box(0, 0, 3, 11, 3, 27, [58, 60, 62]); box(2, 4, 4, 9, 4, 26, lk === 1 ? (x, y, z) => (z > 12 && z < 19 && x > 3) ? null : RUBBER : RUBBER); box(0, 0, 0, 11, 4, 3, [70, 72, 74]);
    for (const x of [0, 11]) { box(x, 4, 1, x, 19, 2, DSTEEL); box(x, 13, 2, x, 13, 14, STEEL); }
    box(0, 18, 0, 11, 21, 3, [80, 84, 86]); box(2, 19, 3, 9, 20, 3, lk === 1 ? (x, y) => h3(x, y, 9, seed) < .5 ? null : [40, 46, 50] : [40, 46, 50]); box(4, 17, 2, 7, 17, 3, [200, 60, 40]); // console and its red stop key
    return out(NX, NY, NZ); }
  if (type === 'fumehood') { // lab fume hood on a base cabinet: a glass sash, the work surface, the duct box on top
    const NX = 24, NY = 38, NZ = 12; box(0, 0, 0, 23, 13, 11, CREAM); for (const x of [1, 12]) box(x, 2, 11, x + 10, 12, 11, mul(CREAM, .85)); box(0, 14, 0, 23, 14, 11, [60, 64, 66]);
    box(0, 15, 0, 1, 33, 11, WHITE); box(22, 15, 0, 23, 33, 11, WHITE); box(0, 15, 0, 23, 33, 1, WHITE); box(0, 30, 0, 23, 33, 11, WHITE); box(8, 34, 3, 15, 37, 8, DSTEEL);
    if (lk === 0) box(2, 20, 11, 21, 29, 11, PLEX, 1); else { box(2, 26, 11, 21, 29, 11, (x, y) => h3(x, y, 4, seed) < .45 ? null : PLEX, 1); for (let i = 0; i < 5; i++) { const x = 3 + Math.floor(r(i) * 17); box(x, 15, 3 + (i % 3) * 2, x + 1, 18 + (i % 2) * 2, 4 + (i % 3) * 2, [[150, 120, 60], [90, 110, 90], [200, 200, 196]][i % 3], i % 3 === 2 ? 1 : 0); } }
    box(1, 30, 11, 22, 32, 11, [196, 60, 50]); return out(NX, NY, NZ); }
  if (type === 'microscope') { // benchtop microscope: base, arm, stage, eyepiece tube, two objectives
    const NX = 6, NY = 8, NZ = 7, C = [220, 220, 214];
    if (lk === 1) { box(0, 0, 0, 4, 2, 6, C); box(4, 0, 2, 5, 1, 4, BLACK); for (let i = 0; i < 4; i++) box(Math.floor(r(i) * 5), 0, 6 - (i % 2), Math.floor(r(i) * 5), 0, 6 - (i % 2), PLEX, 1); return out(NX, NY, NZ); }
    box(1, 0, 1, 4, 0, 5, C); box(2, 1, 0, 3, 6, 1, C); box(1, 3, 2, 4, 3, 5, BLACK); box(2, 6, 1, 3, 7, 3, C); box(2, 7, 2, 2, 7, 2, BLACK); box(2, 4, 3, 2, 5, 3, DSTEEL); box(3, 4, 3, 3, 5, 4, DSTEEL);
    return out(NX, NY, NZ); }
  if (type === 'centrifuge') { // benchtop centrifuge: round-cornered body, hinged lid, dead display
    const NX = 8, NY = 6, NZ = 8; box(0, 0, 0, 7, 3, 7, (x, y, z) => ((x === 0 || x === 7) && (z === 0 || z === 7)) ? null : WHITE); box(2, 2, 7, 5, 2, 7, [44, 50, 56]);
    if (lk === 0) box(1, 4, 1, 6, 4, 6, mul(WHITE, .92)); else { box(1, 4, 0, 6, 5, 0, mul(WHITE, .92)); box(2, 3, 2, 5, 3, 5, DSTEEL); for (const [x, z] of [[2, 2], [5, 3], [3, 5]]) box(x, 4, z, x, 4, z, [196, 90, 70]); }
    return out(NX, NY, NZ); }
  if (type === 'pew') { // 2.5 m oak pew: seat, sloped back, carved ends, a book shelf and kneeler on the back
    const NX = 40, NY = 15, NZ = 9; for (const x of [0, 39]) box(x, 0, 0, x, 14, 8, (xx, y, z) => (y > 12 && z > 6) ? null : DWOOD);
    box(1, 6, 2, 38, 7, 8, lk === 1 ? (x, y, z) => (x > 17 && x < 23 && z > 3) ? null : WOOD : WOOD); for (let y = 8; y <= 14; y++) box(1, y, 1 - (y > 11 ? 0 : 0), 38, y, 1, WOOD); box(1, 5, 7, 38, 5, 8, DWOOD);
    box(1, 9, 0, 38, 9, 0, DWOOD); box(1, 1, 0, 38, 2, 0, mul([120, 40, 40], 1)); // book ledge and kneeler on the back face
    if (lk === 0) for (let x = 4; x < 36; x += 6) box(x, 10, 0, x + 1, 11, 0, [70, 30, 34]);
    return out(NX, NY, NZ); }
  if (type === 'lectern') { // slanted reading desk on a column; the reader stands on the -z side
    const NX = 10, NY = 20, NZ = 8; box(1, 0, 1, 8, 1, 6, DWOOD); box(3, 2, 2, 6, 14, 5, WOOD);
    for (let z = 0; z < 8; z++) box(0, 15 + Math.round(z * 4 / 7), z, 9, 15 + Math.round(z * 4 / 7), z, lk === 1 && z < 2 && h3(z, 0, 5, seed) < .6 ? null : DWOOD);
    if (lk === 0) for (let z = 1; z < 7; z++) box(1, 16 + Math.round(z * 4 / 7), z, 8, 16 + Math.round(z * 4 / 7), z, (x) => x === 4 || x === 5 ? [200, 190, 170] : [232, 226, 206]);
    return out(NX, NY, NZ); }
  return null;
}
