// Riverside General Hospital, upper-floor departments: maternity and the nursery (incubator, bassinet, radiant warmer, delivery bed),
// the rehabilitation gym (parallel bars, practice stairs, treadmill), the labs (fume hood, microscope, centrifuge) and the chapel
// (pew, lectern). No power: dead displays, cold warmers, dust in the incubators.
// Built with the voxMesh/h3 that props.js passes in. 1/16 m boxes, centred on the footprint, resting on y = 0.
// Fronts face +z (the treadmill's console is at -z, you walk toward it; the pew's seat faces +z, the lectern's reader stands at -z).
export const DEPT_LOOKS = {
  incubator: ['Hood shut, empty', 'Hood cracked, blanket left in'], bassinet: ['Blanket folded', 'Tipped, tub on the floor'], babywarmer: ['Heater arm up', 'Arm bent down, tray pulled out'],
  birthbed: ['Leg rests up', 'Stripped, foot section dropped'], parallelbars: ['Standing', 'One rail fallen'], practicestairs: ['Standing', 'Top step split'],
  treadmill: ['Belt intact', 'Belt torn, console smashed'], fumehood: ['Sash down', 'Sash smashed, bottles left'], microscope: ['On the bench', 'On its side, slides spilled'],
  centrifuge: ['Lid shut', 'Lid open, tubes left in'], pew: ['Hymn books left', 'Seat cracked, books gone'], lectern: ['Book left open', 'Bare, ledge chipped'],
  changetable: ['Nappies on the shelf', 'Pad torn, shelf empty'], rocker: ['Cushions on', 'Cushion gone, tipped back'], fetalmon: ['Paper strip hanging', 'Knocked over'],
  plinth: ['Pillow left', 'Vinyl split'], gymmat: ['Laid flat', 'Half folded'], wallbars: ['Complete', 'Two rungs snapped'], weightrack: ['Full', 'Dumbbells on the floor'],
  exbike: ['Upright', 'Seat gone'], labbench: ['Bottles on the shelf', 'Shelf cleared, glass broken'], labstool: ['Upright', 'Knocked over'],
  altar: ['Cloth and candles', 'Cloth pulled half off'], stainedglass: ['Whole', 'Panes knocked out'], prayerboard: ['Covered in notes', 'Half torn down'],
  nowserving: ['Dead display', 'Face cracked'],
  votive: ['Tea lights burnt down', 'Cups knocked to the floor'], candlestand: ['Standing', 'Knocked over'], standcross: ['Standing', 'Arm snapped off'],
  organ: ['Lid shut, hymn book on the stand', 'Lid open, keys smashed'], hymnboard: ['Hymn numbers in', 'Numbers fallen out'], hymnshelf: ['Full of hymn books', 'Pulled apart'],
  altarrail: ['Intact', 'Rail broken, cushion torn'], offerbox: ['Locked', 'Prised open'], flowerstand: ['Dead flowers', 'Vase smashed'],
  bookstand: ['Open under glass', 'Glass smashed, pages torn out'], chbanner: ['Hanging', 'Torn and faded'], mri: ['Table run out', 'Cover pulled off, coils showing'], photowall: ['Photos, names and ribbons', 'Faded, half fallen'] };
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const STEEL = [176, 178, 176], DSTEEL = [120, 122, 122], BLACK = [34, 34, 36], WOOD = [150, 118, 82], DWOOD = [104, 76, 50], CREAM = [214, 206, 188], WHITE = [222, 222, 216],
  BRASS = [190, 160, 80], WAX = [228, 222, 200], PURPLE = [96, 58, 116], CRIMSON = [120, 40, 40],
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
  // ---- second set: pieces that make each room read for what it is ----
  if (type === 'changetable') { // baby changing station: cabinet, padded top with raised edges, open shelf of nappies, a wipes tub
    const NX = 16, NY = 18, NZ = 10; box(0, 0, 0, 15, 13, 9, CREAM); box(1, 2, 9, 14, 7, 9, mul(CREAM, .82)); box(1, 9, 9, 14, 12, 9, mul(CREAM, .82)); box(2, 8, 2, 13, 8, 9, null);
    box(0, 14, 0, 15, 14, 9, WHITE); box(1, 15, 1, 14, 15, 8, lk === 1 ? (x, y, z) => h3(x, z, 6, seed) < .3 ? [150, 120, 96] : PINK : PINK); box(0, 15, 0, 15, 17, 0, WHITE); box(0, 15, 0, 0, 17, 9, WHITE); box(15, 15, 0, 15, 17, 9, WHITE);
    if (lk === 0) for (let x = 3; x < 13; x += 3) box(x, 8, 4, x + 1, 9, 7, [236, 236, 230]); box(11, 15, 2, 13, 16, 4, [140, 190, 210]);
    return out(NX, NY, NZ); }
  if (type === 'rocker') { // nursing glider: a padded seat and back on a wooden frame over curved runners
    const NX = 12, NY = 18, NZ = 12, CU = [150, 166, 140];
    for (const x of [0, 11]) { for (let z = 0; z < 12; z++) box(x, Math.round(Math.abs(z - 5.5) * Math.abs(z - 5.5) / 14), z, x, Math.round(Math.abs(z - 5.5) * Math.abs(z - 5.5) / 14), z, DWOOD); box(x, 2, 3, x, 6, 4, DWOOD); box(x, 2, 8, x, 6, 4 + 4, DWOOD); box(x, 7, 2, x, 7, 10, DWOOD); }
    box(1, 5, 2, 10, 5, 10, WOOD); for (let y = 6; y < 17; y++) box(1, y, 1 + Math.floor((y - 6) / 4), 10, y, 1 + Math.floor((y - 6) / 4), WOOD);
    if (lk === 0) { box(1, 6, 3, 10, 7, 10, CU); for (let y = 8; y < 16; y++) box(2, y, 2 + Math.floor((y - 6) / 4), 9, y, 2 + Math.floor((y - 6) / 4), CU); }
    return out(NX, NY, NZ); }
  if (type === 'fetalmon') { // fetal monitor on a rolling cart: grey box, dead screen, two transducer belts hanging, paper strip curling to the floor
    const NX = 9, NY = 22, NZ = 8;
    if (lk === 1) { box(0, 0, 0, 8, 4, 7, [190, 192, 188]); box(1, 0, 7, 7, 3, 7, [40, 46, 50]); for (let z = 0; z < 7; z++) box(-0, 0, z, 0, 0, z, z % 2 ? [236, 230, 214] : [200, 90, 90]); return out(NX, NY, NZ); }
    casters(NX, NZ); box(3, 2, 3, 5, 12, 4, DSTEEL); box(1, 12, 1, 7, 12, 6, DSTEEL);
    box(0, 13, 0, 8, 20, 7, [196, 198, 194]); box(1, 15, 7, 7, 19, 7, [40, 46, 50]); box(2, 13, 7, 6, 13, 7, [236, 230, 214]);
    for (let y = 2; y < 13; y++) box(3 + (y % 2), y, 7, 4 + (y % 2), y, 7, (x, yy) => yy % 4 === 0 ? [200, 90, 90] : [236, 230, 214]); // the strip, red grid lines
    for (const x of [0, 8]) { box(x, 8, 3, x, 13, 3, [210, 170, 190]); box(x, 7, 2, x, 7, 4, [210, 210, 206]); }
    return out(NX, NY, NZ); }
  if (type === 'plinth') { // treatment plinth: a wide blue vinyl couch on a steel frame, 2 m, the head end raised a little
    const NX = 32, NY = 12, NZ = 14; for (const x of [1, 29]) for (const z of [1, 11]) box(x, 0, z, x + 1, 7, z + 1, DSTEEL); box(0, 4, 1, 31, 4, 12, DSTEEL);
    box(0, 8, 0, 31, 10, 13, lk === 1 ? (x, y, z) => (y === 10 && x > 12 && x < 22 && z > 4 && z < 8) ? [200, 180, 150] : [52, 92, 140] : [52, 92, 140]); box(0, 11, 0, 7, 11, 13, [52, 92, 140]);
    if (lk === 0) box(1, 11, 3, 5, 11, 10, WHITE); return out(NX, NY, NZ); }
  if (type === 'gymmat') { // folding exercise mat, 2 x 1 m, panels with seams
    const NX = 32, NY = 10, NZ = 16, M = [44, 84, 140];
    if (lk === 0) box(0, 0, 0, 31, 1, 15, (x) => x % 8 === 0 ? mul(M, .7) : M);
    else { box(0, 0, 0, 15, 1, 15, (x) => x % 8 === 0 ? mul(M, .7) : M); for (let k = 0; k < 2; k++) box(16 + k * 2, 2 + k * 2, 0, 31 - k * 2, 3 + k * 2, 15, M); box(31, 0, 0, 31, 5, 15, mul(M, .7)); }
    return out(NX, NY, NZ); }
  if (type === 'wallbars') { // wooden stall bars on the wall (back at the wall plane): two uprights, rungs every 15 cm
    const NX = 16, NY = 38, NZ = 8; for (const x of [0, 15]) box(x, 0, 4, x, 37, 6, WOOD);
    for (let y = 2; y < 37; y += 2 + (y > 30 ? 1 : 0)) { if (lk === 1 && (y === 10 || y === 18)) { box(1, y, 6, 5, y, 6, WOOD); box(11, y - 1, 6, 14, y, 6, WOOD); continue; } box(1, y, 6, 14, y, 6, mul(WOOD, 1.08)); }
    return out(NX, NY, NZ); }
  if (type === 'weightrack') { // two-tier dumbbell rack, coloured rubber dumbbells
    const NX = 16, NY = 12, NZ = 8, DB = [[60, 60, 62], [180, 60, 50], [60, 100, 170], [210, 180, 60]];
    for (const x of [0, 15]) box(x, 0, 1, x, 10, 6, DSTEEL); box(0, 5, 1, 15, 5, 6, DSTEEL); box(0, 10, 2, 15, 10, 6, DSTEEL);
    const bells = []; for (let k = 0; k < 4; k++) bells.push([1 + k * 4, 11, 3], [1 + k * 4, 6, 3]);
    bells.forEach(([x, y, z], k) => { if (lk === 1 && k % 3 === 0) { x = Math.floor(r(k) * 14); y = 0; z = 7 - (k % 2) * 7 + (k % 2); } const c = DB[k % 4]; box(x, y, z, x, y + 1, z + 2, c); box(x + 2, y, z, x + 2, y + 1, z + 2, c); box(x + 1, y, z + 1, x + 1, y, z + 1, DSTEEL); });
    return out(NX, NY, NZ); }
  if (type === 'exbike') { // upright exercise bike: heavy base, flywheel cover, seat post, handlebars, dead console
    const NX = 8, NY = 20, NZ = 18; box(0, 0, 1, 7, 1, 2, [60, 62, 64]); box(0, 0, 15, 7, 1, 16, [60, 62, 64]); box(3, 1, 2, 4, 2, 15, [60, 62, 64]);
    box(2, 2, 10, 5, 10, 16, [190, 192, 188]); box(3, 10, 13, 4, 17, 14, [60, 62, 64]); box(1, 17, 14, 6, 17, 16, BLACK); box(2, 18, 13, 5, 19, 14, [40, 46, 50]);
    box(3, 2, 4, 4, 12, 5, [60, 62, 64]); box(3, 6, 5, 4, 7, 10, [60, 62, 64]); for (const x of [0, 7]) box(x, 6, 8, x, 7, 9, BLACK);
    if (lk === 0) box(2, 13, 2, 5, 14, 6, BLACK); return out(NX, NY, NZ); }
  if (type === 'labbench') { // 2 m lab bench: cream cabinets, black epoxy top (15/16 m), a sink at one end, a reagent shelf above with bottles
    const NX = 32, NY = 30, NZ = 12; box(0, 0, 0, 31, 14, 11, CREAM); for (let x = 1; x < 31; x += 8) box(x, 2, 11, x + 6, 13, 11, mul(CREAM, .85)); box(0, 0, 11, 31, 1, 11, BLACK);
    box(0, 15, 0, 31, 15, 11, [40, 42, 44]); box(25, 15, 3, 29, 15, 8, null); box(25, 13, 3, 29, 14, 8, [150, 152, 150]); box(27, 16, 1, 27, 19, 2, STEEL); box(27, 19, 2, 27, 19, 4, STEEL);
    for (const x of [0, 22]) box(x, 16, 0, x, 28, 1, DSTEEL); box(0, 22, 0, 22, 22, 3, [210, 210, 204]); box(0, 28, 0, 22, 28, 3, [210, 210, 204]);
    for (let i = 0; i < 9; i++) { if (lk === 1 && i % 3) continue; const x = 1 + i * 2 + (i > 4 ? 2 : 0), y = i % 2 ? 23 : 16, c = [[150, 110, 60, 1], [180, 200, 190, 1], [110, 70, 40], [200, 200, 196, 1]][i % 4]; box(x, y, 1, x + 1, y + 2 + (i % 3), 2, c, c[3] ? 1 : 0); }
    if (lk === 1) for (let i = 0; i < 6; i++) box(2 + Math.floor(r(i) * 20), 16, 3 + Math.floor(r(i + 9) * 7), 2 + Math.floor(r(i) * 20), 16, 3 + Math.floor(r(i + 9) * 7), PLEX, 1);
    return out(NX, NY, NZ); }
  if (type === 'labstool') { // round lab stool on a five-star base
    const NX = 6, NY = 11, NZ = 6;
    if (lk === 1) { box(0, 0, 0, 5, 1, 1, BLACK); box(1, 0, 2, 4, 0, 5, DSTEEL); return out(NX, NY, NZ); }
    box(0, 0, 2, 5, 0, 3, DSTEEL); box(2, 0, 0, 3, 0, 5, DSTEEL); box(2, 1, 2, 3, 8, 3, DSTEEL); box(0, 9, 0, 5, 10, 5, (x, y, z) => ((x === 0 || x === 5) && (z === 0 || z === 5)) ? null : BLACK);
    return out(NX, NY, NZ); }
  if (type === 'altar') { // chapel table: oak, a white cloth with a purple runner, two candlesticks, an open book, a small vase
    const NX = 24, NY = 20, NZ = 10; box(0, 0, 0, 23, 14, 9, DWOOD); box(1, 1, 9, 22, 13, 9, WOOD);
    const CL = (x, y, z) => (lk === 1 && x > 12) ? null : WHITE; box(0, 15, 0, 23, 15, 9, CL); box(0, 8, 9, 23, 15, 9, CL); box(10, 6, 9, 13, 15, 9, [100, 60, 120]); box(10, 15, 0, 13, 15, 9, [100, 60, 120]);
    if (lk === 1) { box(14, 0, 9, 23, 6, 9 + 0, WHITE); box(14, 0, 9, 23, 0, 9, WHITE); }
    for (const x of [2, 20]) { box(x, 16, 4, x + 1, 16, 5, [190, 160, 80]); box(x, 17, 4, x + 1, 18, 5, [190, 160, 80]); box(x, 19, 4, x + 1, 19, 5, [226, 220, 200]); }
    if (lk === 0) { box(8, 16, 3, 15, 16, 7, [236, 230, 210]); box(11, 16, 3, 12, 16, 7, [200, 190, 170]); }
    return out(NX, NY, NZ); }
  if (type === 'stainedglass') { // stained glass panel (back at the wall plane): lead lines, a dove over hills and a sun, all in coloured glass
    const NX = 16, NY = 28, NZ = 4; const pal = [[70, 110, 170], [200, 170, 70], [150, 50, 50], [80, 140, 80], [230, 226, 210], [110, 80, 150]];
    box(0, 0, 2, 15, 27, 3, DSTEEL);
    box(1, 1, 3, 14, 26, 3, (x, y) => { if (lk === 1 && h3(x >> 1, y >> 1, 3, seed) < .35) return null; if (x % 5 === 0 || y % 6 === 0) return [40, 40, 42];
      const dx = x - 7.5, dy = y - 19; if (dx * dx + dy * dy < 7) return [...pal[4], 1]; if (y < 8 + Math.round(2 * Math.sin(x * .6))) return [...pal[3], 1]; if (y > 22 && x < 6) return [...pal[1], 1];
      return [...pal[(x >> 2) % 2 ? 0 : 5], 1]; }, 1);
    return out(NX, NY, NZ); }
  if (type === 'prayerboard') { // cork board (back at the wall plane) covered in pinned notes, photos and names
    const NX = 18, NY = 14, NZ = 4; box(0, 0, 2, 17, 13, 2, DWOOD); box(1, 1, 3, 16, 12, 3, [176, 130, 84]);
    for (let i = 0; i < 16; i++) { if (lk === 1 && r(i) < .5) continue; const x = 1 + Math.floor(r(i + 3) * 13), y = 1 + Math.floor(r(i + 7) * 9), ph = r(i + 11) < .3;
      box(x, y, 3, x + (ph ? 2 : 3), y + 2, 3, ph ? (xx, yy) => (xx + yy) % 2 ? [90, 80, 70] : [150, 130, 110] : [[236, 232, 214], [230, 220, 150], [210, 230, 236]][i % 3]); box(x + 1, y + 2, 3, x + 1, y + 2, 3, [200, 50, 40]); }
    return out(NX, NY, NZ); }
  if (type === 'nowserving') { // 'NOW SERVING' queue display (back at the wall plane): black box, dead red digits, a white label strip
    const NX = 14, NY = 6, NZ = 6; const tilt = lk === 1;
    box(0, tilt ? 0 : 0, 3, 13, 5, 5, BLACK); box(1, 1, 5, 12, 3, 5, tilt ? (x, y) => h3(x, y, 7, seed) < .4 ? [150, 150, 150] : [70, 24, 20] : [70, 24, 20]); box(1, 4, 5, 12, 4, 5, [226, 222, 210]); for (let x = 2; x < 12; x += 3) box(x, 1, 5, x + 1, 3, 5, [110, 34, 28]);
    return out(NX, NY, NZ); }
  // ---- chapel, used before the collapse and after it
  if (type === 'votive') { // stepped votive rack, red glass cups, a coin slot and a brass cross on the back board
    const NX = 16, NY = 16, NZ = 10; box(7, 9, 0, 8, 15, 0, BRASS); box(5, 13, 0, 10, 13, 0, BRASS); box(0, 0, 0, 15, 8, 0, DWOOD);
    for (let t = 0; t < 3; t++) { const top = 3 + t * 2, z1 = 7 - t * 2; box(0, 0, 1, 15, top, z1, DWOOD);
      for (let x = 1; x <= 14; x += 2) { if (lk === 1 && r(x + t * 20) < .7) continue; box(x, top + 1, z1 - 1, x, top + 2, z1 - 1, [150, 34, 30], 1); box(x, top + 1, z1 - 1, x, top + 1, z1 - 1, r(x + t * 9) < .7 ? [40, 34, 30] : WAX);
        if (r(x + t * 31) < .35) box(x, top - 1, z1, x, top, z1, WAX); } }
    box(6, 3, 8, 9, 3, 8, BRASS);
    if (lk === 1) for (let i = 0; i < 9; i++) { const x = Math.floor(r(i + 50) * 15), z = 8 + Math.floor(r(i + 60) * 2); box(x, 0, z, x, 0, z, r(i) < .6 ? [150, 34, 30] : WAX, r(i) < .6 ? 1 : 0); }
    return out(NX, NY, NZ); }
  if (type === 'candlestand') { // tall brass floor candlestick, a church candle burnt halfway
    if (lk === 1) { const NX = 4, NY = 4, NZ = 22; box(0, 0, 0, 3, 3, 0, BRASS); box(1, 1, 1, 2, 2, 15, BRASS); box(0, 0, 8, 3, 3, 8, BRASS); box(0, 0, 16, 3, 3, 16, BRASS); box(1, 0, 18, 2, 1, 20, WAX); box(0, 0, 21, 3, 0, 21, WAX); return out(NX, NY, NZ); }
    const NX = 4, NY = 22, NZ = 4; box(0, 0, 0, 3, 1, 3, BRASS); box(1, 2, 1, 2, 16, 2, BRASS); box(0, 8, 0, 3, 8, 3, BRASS); box(0, 17, 0, 3, 17, 3, BRASS); box(1, 18, 1, 2, 20, 2, WAX); box(0, 17, 3, 0, 16, 3, WAX); box(1, 21, 1, 1, 21, 1, [40, 34, 30]);
    return out(NX, NY, NZ); }
  if (type === 'standcross') { // plain oak cross, 2 m, on a stepped base
    const NX = 12, NY = 34, NZ = 6; box(0, 0, 0, 11, 1, 5, DWOOD); box(2, 2, 1, 9, 3, 4, DWOOD); box(5, 4, 2, 6, 33, 3, WOOD);
    if (lk === 1) { box(6, 25, 2, 10, 26, 3, WOOD); box(0, 2, 5, 4, 2, 5, WOOD); box(5, 30, 3, 6, 31, 3, null); } else box(1, 25, 2, 10, 26, 3, WOOD);
    return out(NX, NY, NZ); }
  if (type === 'organ') { // small chapel organ with a bench; you sit on the +z side
    const NX = 22, NY = 20, NZ = 16; box(0, 0, 0, 21, 17, 6, DWOOD); box(1, 2, 6, 20, 9, 6, WOOD); box(0, 10, 7, 21, 11, 9, DWOOD); box(0, 12, 6, 0, 14, 9, DWOOD); box(21, 12, 6, 21, 14, 9, DWOOD);
    box(1, 12, 7, 20, 12, 9, (x, y, z) => lk === 1 && h3(x, 3, 4, seed) < .25 ? null : (x % 3 === 0 && z > 7) ? BLACK : WHITE);
    if (lk === 0) { box(0, 13, 6, 21, 13, 9, DWOOD); box(6, 18, 6, 15, 20, 6, [236, 230, 210]); box(10, 18, 6, 11, 20, 6, [200, 190, 170]); } else box(1, 13, 3, 20, 13, 5, DWOOD);
    box(4, 18, 5, 17, 19, 5, DWOOD); box(5, 0, 7, 16, 1, 9, DWOOD);
    box(5, 0, 12, 6, 6, 15, DWOOD); box(15, 0, 12, 16, 6, 15, DWOOD); box(5, 7, 12, 16, 7, 15, WOOD);
    return out(NX, NY, NZ); }
  if (type === 'hymnboard') { // hymn number board (back at the wall plane), white number plates
    const NX = 8, NY = 14, NZ = 4; box(0, 0, 2, 7, 13, 2, DWOOD); box(0, 13, 3, 7, 13, 3, DWOOD); box(0, 0, 3, 7, 0, 3, DWOOD);
    for (let i = 0; i < 4; i++) { const y = 2 + i * 3; if (lk === 1 && r(i) < .55) continue; box(1, y, 3, 6, y + 1, 3, WHITE); for (let d = 0; d < 3; d++) if (r(i * 4 + d) < .8) box(1 + d * 2, y, 3, 1 + d * 2, y + 1, 3, BLACK); }
    return out(NX, NY, NZ); }
  if (type === 'hymnshelf') { // low oak bookcase of hymn books and bibles
    const NX = 16, NY = 12, NZ = 6; box(0, 0, 0, 15, 11, 5, DWOOD); box(1, 1, 1, 14, 10, 5, null); box(1, 5, 1, 14, 5, 5, DWOOD);
    const BK = [CRIMSON, BLACK, [44, 60, 96], [40, 70, 48]];
    for (const [y0, y1] of [[1, 4], [6, 10]]) for (let x = 1; x <= 14; x++) { if (lk === 1 && r(x + y0) < .6) continue; box(x, y0, 2, x, y1 - (r(x * 3 + y0) < .3 ? 1 : 0), 5, BK[(x + y0) % 4]); }
    if (lk === 1) { box(3, 1, 3, 7, 1, 5, CRIMSON); box(9, 6, 2, 12, 6, 5, BLACK); }
    return out(NX, NY, NZ); }
  if (type === 'altarrail') { // communion rail with a kneeling cushion on the +z side
    const NX = 28, NY = 12, NZ = 8; const gap = x => lk === 1 && x > 10 && x < 18;
    for (const x of [0, 9, 18, 26]) box(x, 0, 1, x + 1, 10, 3, WOOD); for (let x = 3; x < 26; x += 3) if (!gap(x)) box(x, 3, 2, x, 10, 2, WOOD);
    box(0, 11, 0, 27, 11, 4, (x) => gap(x) ? null : DWOOD); if (lk === 1) box(12, 0, 0, 17, 1, 1, DWOOD);
    box(0, 0, 5, 27, 0, 7, DWOOD); box(0, 1, 5, 27, 2, 7, (x, y, z) => lk === 1 && h3(x >> 1, y, z, seed) < .3 ? (y === 1 ? [220, 214, 200] : null) : CRIMSON);
    return out(NX, NY, NZ); }
  if (type === 'offerbox') { // offering box on a post
    const NX = 6, NY = 20, NZ = 6; box(0, 0, 0, 5, 1, 5, DWOOD); box(2, 2, 2, 3, 10, 3, DWOOD);
    if (lk === 1) { box(0, 11, 0, 5, 14, 5, WOOD); box(1, 12, 1, 4, 14, 4, null); box(0, 15, 0, 5, 19, 0, WOOD); box(1, 11, 5, 2, 11, 5, [150, 150, 140]); }
    else { box(0, 11, 0, 5, 15, 5, WOOD); box(1, 15, 2, 4, 15, 3, BLACK); box(2, 12, 5, 3, 13, 5, BRASS); }
    return out(NX, NY, NZ); }
  if (type === 'flowerstand') { // stone pedestal with a tall vase of dead flowers
    const NX = 8, NY = 26, NZ = 8, ST = [196, 190, 176]; box(1, 0, 1, 6, 1, 6, ST); box(2, 2, 2, 5, 11, 5, ST); box(1, 12, 1, 6, 12, 6, ST);
    if (lk === 1) { for (let i = 0; i < 6; i++) { const x = Math.floor(r(i) * 8), z = Math.floor(r(i + 9) * 8); if (x > 0 && x < 7 && z > 0 && z < 7) continue; box(x, 0, z, x, 0, z, [90, 110, 130]); } box(0, 0, 0, 0, 0, 5, [110, 86, 56]); box(7, 0, 2, 7, 0, 7, [110, 86, 56]); return out(NX, NY, NZ); }
    box(2, 13, 2, 5, 17, 5, [90, 110, 130]); box(3, 18, 3, 4, 18, 4, [70, 86, 100]);
    for (let i = 0; i < 9; i++) { const x = 1 + Math.floor(r(i) * 6), z = 1 + Math.floor(r(i + 5) * 6), t = 20 + Math.floor(r(i + 11) * 5); box(x, 19, z, x, t, z, [110, 96, 60]); box(x, t + 1, z, x, t + 1, z, r(i + 3) < .5 ? [130, 84, 60] : [150, 120, 80]); }
    return out(NX, NY, NZ); }
  if (type === 'bookstand') { // book of remembrance open in a glass case on a stand
    const NX = 10, NY = 18, NZ = 8; box(1, 0, 1, 8, 1, 6, DWOOD); box(4, 2, 3, 5, 11, 4, DWOOD); box(0, 12, 0, 9, 13, 7, DWOOD);
    box(1, 14, 1, 8, 14, 6, (x, y, z) => x === 4 || x === 5 ? [200, 190, 170] : (lk === 1 && h3(x, z, 1, seed) < .4) ? [150, 40, 40] : (z % 2 ? [236, 230, 210] : [120, 116, 110]));
    if (lk === 0) box(0, 15, 0, 9, 17, 7, (x, y, z) => (x === 0 || x === 9 || z === 0 || z === 7 || y === 17) ? PLEX : null, 1);
    else { box(0, 15, 0, 0, 16, 7, PLEX, 1); box(0, 15, 0, 9, 15, 0, PLEX, 1); }
    return out(NX, NY, NZ); }
  if (type === 'chbanner') { // purple cloth banner with a gold cross and dove, on a brass pole stand
    const NX = 10, NY = 34, NZ = 4, P2 = lk === 1 ? mix(PURPLE, [150, 140, 140], .45) : PURPLE, GD = lk === 1 ? [160, 140, 90] : [206, 170, 70];
    box(2, 0, 0, 7, 1, 3, DWOOD); box(4, 2, 1, 5, 33, 2, BRASS); box(0, 31, 1, 9, 31, 2, BRASS);
    box(1, 12, 2, 8, 30, 2, (x, y) => (lk === 1 && y < 20 && h3(x, y >> 1, 5, seed) < .45) ? null : ((x === 4 || x === 5) && y > 18 && y < 28) || (y === 25 && x > 2 && x < 7) ? GD : (y === 12 && x % 2) ? GD : P2);
    return out(NX, NY, NZ); }
  if (type === 'photowall') { // survivors' memorial taped to the wall (back at the wall plane): photos, names on scraps, ribbons, a tape cross
    const NX = 20, NY = 16, NZ = 4, fade = c => lk === 1 ? mix(c, [200, 196, 186], .45) : c;
    box(9, 4, 3, 10, 14, 3, fade([150, 150, 146])); box(6, 11, 3, 13, 12, 3, fade([150, 150, 146]));
    for (let i = 0; i < 22; i++) { if (lk === 1 && r(i) < .45) continue; const x = Math.floor(r(i + 3) * 18), y = Math.floor(r(i + 7) * 13), k = r(i + 11);
      if (x > 7 && x < 12 && y > 3) continue;
      if (k < .45) box(x, y, 3, x + 1, y + 2, 3, (xx, yy) => fade((xx + yy + i) % 3 ? [110, 96, 84] : [170, 150, 126]));
      else if (k < .8) { box(x, y, 3, x + 2, y + 1, 3, fade([232, 228, 212])); box(x, y + 1, 3, x + 1, y + 1, 3, [50, 50, 60]); }
      else box(x, y, 3, x, y + 3, 3, fade(r(i + 13) < .5 ? [214, 184, 60] : [30, 30, 34])); }
    return out(NX, NY, NZ); }
  if (type === 'mri') { // MRI scanner: a deep housing with the bore through it, the patient table run out to the +z side
    const NX = 32, NY = 32, NZ = 40, cx = 15.5, cy = 16.5, CO = [176, 110, 60];
    box(0, 0, 0, 31, 31, 13, (x, y, z) => { const d = Math.hypot(x - cx, y - cy); if (d < 8.5) return null; if (y < 2) return DSTEEL;
      if (lk === 1 && z > 10 && d < 15 && x < 18) return (x + y) % 2 ? CO : mul(CO, .8); if (z === 13 && d < 10) return [70, 76, 84]; return y > 28 || x < 1 || x > 30 ? mul(WHITE, .93) : WHITE; });
    box(4, 4, 13, 27, 5, 13, BLUE); box(12, 0, 16, 19, 8, 36, WHITE); box(11, 9, 14, 20, 9, 39, mul(WHITE, .9)); box(11, 10, 4, 20, 10, 39, (x, y, z) => z < 14 ? mul(WHITE, .8) : (lk === 1 && z > 26 && x > 15) ? [220, 214, 200] : VINYL);
    box(12, 11, 34, 19, 12, 38, lk === 1 ? null : [200, 210, 214]); box(14, 11, 14, 17, 13, 15, BLACK);
    return out(NX, NY, NZ); }
  return null;
}
