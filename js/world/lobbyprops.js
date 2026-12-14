// Riverside General Hospital, ground floor pieces: the lobby (information kiosk, security arch and bag table), the gift shop
// (gondola shelves, spinner card rack, flower cooler, deflated balloons) and the cafeteria/kitchen (serving line, tray rack,
// commercial range, walk-in fridge door, dish machine). No power: dead screens, warm fridges, dead flowers.
// Built with the voxMesh/h3 that props.js passes in. 1/16 m boxes, centred on the footprint, resting on y = 0. The visitor side of the kiosk
// and the tray-slide side of the serving line face -z; the rest face +z.
export const LOBBY_LOOKS = {
  infokiosk: ['Papers everywhere', 'Screen knocked over'], secarch: ['Standing', 'Side panel off, wires out'], bagtable: ['Bins left on it', 'Stripped, bins on the floor'],
  giftshelf: ['Half looted', 'Picked bare'], cardrack: ['Get well cards', 'Knocked over'], flowercooler: ['Dead flowers', 'Door smashed'], balloons: ['Get well, sagging', 'Burst, on the floor'],
  servingline: ['Trays left, wells dry', 'Sneeze guard smashed'], trayrack: ['Full of trays', 'Half empty, trays on the floor'], crange: ['Pans left on it', 'Cold and greasy'],
  walkin: ['Shut', 'Hanging open'], dishmachine: ['Hood down', 'Hood up, racks left in'] };
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const STEEL = [176, 178, 176], DSTEEL = [120, 122, 122], BLACK = [34, 34, 36], WOOD = [150, 118, 82], CREAM = [214, 206, 188], GLASS = [150, 178, 186, 1], GRIME = [92, 84, 70];
const CARD = [[200, 80, 80], [90, 140, 200], [220, 190, 90], [120, 170, 110], [210, 150, 190], [236, 232, 220]];

export function lobbyModel(type, seed, lk, voxMesh, h3) {
  const r = k => h3(seed, k, 91), S = 1 / 16, B = [];
  // boxes, later wins: [x0, y0, z0, x1, y1, z1, colour or (x,y,z) => colour, material]
  const box = (x0, y0, z0, x1, y1, z1, c, m = 0) => B.push([x0, y0, z0, x1, y1, z1, c, m]);
  const out = (NX, NY, NZ) => voxMesh(NX, NY, NZ, S, (x, y, z) => { for (let i = B.length - 1; i >= 0; i--) { const b = B[i]; if (x < b[0] || x > b[3] || y < b[1] || y > b[4] || z < b[2] || z > b[5]) continue;
      if (!b[6]) return null; let c = typeof b[6] === 'function' ? b[6](x, y, z) : b[6]; if (!c) return null; if (b[7] === 1) return [c[0], c[1], c[2], 1];
      const n = h3(x, y, z, seed); c = mul(c, .9 + n * .16); if (y < 2 && h3(x >> 1, 0, z >> 1, seed + 5) < .4) c = mix(c, GRIME, .35); return c; } return null; }, NX * S / 2, 0, NZ * S / 2);
  if (type === 'infokiosk') { // curved front counter (2 m), a raised transaction ledge, a dead touchscreen on a post, INFORMATION band
    const NX = 32, NY = 30, NZ = 18;
    for (let x = 0; x < NX; x++) { const bow = Math.round(3 * Math.sin(Math.PI * x / (NX - 1))); box(x, 0, 6 - bow, x, 16, 12, CREAM); box(x, 17, 5 - bow, x, 18, 12, WOOD); box(x, 12, 7 - bow, x, 14, 7 - bow, [40, 92, 140]); }
    for (let x = 4; x < 28; x += 2) box(x, 13, 7 - Math.round(3 * Math.sin(Math.PI * x / 31)) - 1, x, 13, 7 - Math.round(3 * Math.sin(Math.PI * x / 31)) - 1, [236, 236, 230]); // the lettering, a row of pale ticks
    box(1, 10, 12, 30, 10, 16, WOOD); box(1, 0, 15, 30, 9, 16, mul(CREAM, .8)); // inner desk
    if (lk === 0) { box(15, 19, 10, 16, 24, 11, DSTEEL); box(12, 24, 9, 19, 29, 10, BLACK); box(13, 25, 9, 18, 28, 9, [44, 50, 56]); /* dead touchscreen facing the visitors (-z) */ }
    else { box(15, 19, 9, 16, 20, 10, DSTEEL); box(10, 0, 0, 17, 1, 5, BLACK); box(11, 1, 1, 16, 1, 4, (x, y, z) => h3(x, z, 3, seed) < .4 ? [70, 80, 86] : [44, 50, 56]); } // screen on the floor, cracked
    for (let i = 0; i < 14; i++) { const x = Math.floor(r(i) * 30) + 1, z = i < 6 ? 12 + Math.floor(r(i + 20) * 4) : Math.floor(r(i + 20) * 4), y = i < 6 ? 11 : 0; box(x, y, z, x + 1, y, z + 1, r(i + 40) < .3 ? [200, 196, 150] : [232, 230, 222]); }
    return out(NX, NY, NZ); }
  if (type === 'secarch') { // walk-through metal detector: two grey side panels, a top header with the dead indicator lights
    const NX = 16, NY = 36, NZ = 10, G = [150, 152, 150];
    box(0, 0, 0, 2, 33, 9, G); box(13, 0, 0, 15, 33, 9, G); box(0, 32, 0, 15, 35, 9, mul(G, .92)); box(5, 33, 10 - 1, 10, 34, 9, [60, 30, 30]); box(0, 0, 0, 15, 0, 9, mul(G, .8));
    for (let y = 4; y < 30; y += 3) box(2, y, 2, 2, y, 7, mul(G, .7)); // panel seams inside
    if (lk === 1) { box(13, 4, 0, 13, 28, 9, null); box(14, 6, 2, 15, 26, 7, [60, 60, 62]); for (let y = 8; y < 26; y += 4) box(16 - 3, y, 3 + (y % 3), 13, y + 1, 4 + (y % 3), [200, 60, 40]); }
    return out(NX, NY, NZ); }
  if (type === 'bagtable') { // steel table with a roller run and grey bins
    const NX = 26, NY = 16, NZ = 12;
    box(0, 12, 0, 25, 12, 11, STEEL); for (const x of [0, 24]) for (const z of [0, 10]) box(x, 0, z, x + 1, 11, z + 1, DSTEEL); box(0, 3, 0, 25, 3, 11, mul(STEEL, .85));
    for (let x = 1; x < 25; x += 2) box(x, 13, 1, x, 13, 10, mul(STEEL, .75));
    const bins = lk === 0 ? [[2, 14, 1], [11, 14, 2], [19, 14, 0]] : [[1, 4, 1], [14, 0, 2]];
    for (const [x, y, z] of bins) { box(x, y, z, x + 6, y + 2, z + 8, [80, 84, 88]); box(x + 1, y + 1, z + 1, x + 5, y + 2, z + 7, null); }
    return out(NX, NY, NZ); }
  if (type === 'giftshelf') { // single-sided gondola, 1 m: plush toys, mugs, snack boxes, half gone
    const NX = 16, NY = 26, NZ = 8, P = [226, 226, 222];
    box(0, 0, 0, 15, 25, 1, P); box(0, 0, 0, 0, 25, 7, P); box(15, 0, 0, 15, 25, 7, P); box(0, 0, 2, 15, 2, 7, mul(P, .8));
    for (const y of [8, 14, 20]) box(1, y, 2, 14, y, 7, P);
    const items = [[3, 3, 0], [3, 9, 1], [3, 15, 2], [3, 21, 1]];
    for (const [, y, kind] of items) for (let x = 1; x < 15; x += 3) { if (r(x + y * 7) < (lk === 0 ? .45 : .85)) continue; const c = CARD[Math.floor(r(x * 3 + y) * 6)];
      if (kind === 0) { box(x, y, 3, x + 2, y + 3, 6, [140, 104, 70]); box(x, y + 3, 4, x + 2, y + 4, 5, mul([140, 104, 70], 1.1)); } // teddy
      else if (kind === 1) box(x, y, 3, x + 1, y + 2, 5, c); else box(x, y, 2, x + 2, y + 4, 6, c); }
    if (lk === 1) for (let i = 0; i < 4; i++) { const x = Math.floor(r(60 + i) * 13) + 1; box(x, 3, 4 + (i % 3), x + 1, 3, 5 + (i % 3), CARD[i]); }
    return out(NX, NY, NZ); }
  if (type === 'cardrack') { // spinner rack: a pole with four faces of wire pockets full of get-well cards
    const NX = 10, NY = 28, NZ = 10; const lay = lk === 1;
    if (!lay) { box(4, 0, 4, 5, 27, 5, DSTEEL); box(2, 0, 2, 7, 0, 7, DSTEEL);
      for (let y = 6; y < 26; y += 5) for (const [x0, z0, x1, z1] of [[1, 1, 8, 2], [1, 7, 8, 8], [1, 1, 2, 8], [7, 1, 8, 8]]) box(x0, y, z0, x1, y + 3, z1, (x, yy, z) => yy === y + 3 && h3(x, y, z, seed) < .35 ? null : CARD[Math.floor(h3(x >> 1, y, z >> 1, seed + 1) * 6)]); }
    else { box(0, 0, 4, 9, 1, 5, DSTEEL); for (let i = 0; i < 16; i++) { const x = Math.floor(r(i) * 9), z = Math.floor(r(i + 30) * 9); box(x, 0, z, x, 0, z, CARD[i % 6]); } }
    return out(NX, NY, NZ); }
  if (type === 'flowercooler') { // a glass-door floral cooler, warm for years: buckets of black, collapsed stems
    const NX = 16, NY = 32, NZ = 11, W = [230, 230, 226];
    box(0, 0, 0, 15, 31, 10, W); box(1, 3, 1, 14, 28, 9, [60, 64, 62]); box(1, 3, 1, 14, 3, 9, [180, 182, 180]); box(1, 15, 1, 14, 15, 9, [180, 182, 180]);
    for (const y of [4, 16]) for (let x = 2; x < 14; x += 4) { box(x, y, 3, x + 2, y + 3, 6, [70, 70, 80]); for (let i = 0; i < 4; i++) { const sx = x + (i % 2) * 2, h = 3 + Math.floor(r(x + y + i) * 4), droop = r(x * y + i) < .5;
        box(sx, y + 4, 4, sx, y + 4 + h, 4, [74, 70, 44]); box(sx - (droop ? 1 : 0), y + 4 + h, 3, sx, y + 4 + h, 5, droop ? [60, 34, 30] : [90, 50, 40]); } }
    if (lk === 0) box(1, 2, 10, 14, 29, 10, GLASS, 1); else { box(1, 2, 10, 14, 6, 10, GLASS, 1); for (let i = 0; i < 10; i++) box(Math.floor(r(i + 70) * 14) + 1, 0, 10 - Math.floor(r(i + 80) * 2), Math.floor(r(i + 70) * 14) + 1, 0, 10, [180, 200, 204, 1]); }
    box(14, 10, 10, 14, 20, 10, DSTEEL);
    return out(NX, NY + 1, NZ + 1); }
  if (type === 'balloons') { // mylar get-well balloons, half down, hanging on curled ribbon from a weight
    const NX = 12, NY = 22, NZ = 12, cols = [[200, 196, 210], [210, 80, 90], [90, 150, 210]];
    box(5, 0, 5, 6, 1, 6, [200, 60, 80]);
    if (lk === 0) for (let i = 0; i < 3; i++) { const cx = 2 + i * 4, cy = 9 + Math.floor(r(i) * 9), cz = 3 + i * 3; for (let y = 6; y < cy; y++) box(5 + Math.round((cx - 5) * (y - 6) / (cy - 6)), y, 5, 5 + Math.round((cx - 5) * (y - 6) / (cy - 6)), y, 5, [220, 220, 200]);
        box(cx - 2, cy, cz - 1, cx + 1, cy + 3, cz, (x, y, z) => (Math.abs(x - cx + .5) + Math.abs(y - cy - 1.5)) > 2.6 ? null : mul(cols[i], y > cy + 1 ? 1 : .8)); }
    else for (let i = 0; i < 3; i++) { const x = 1 + i * 4, z = 2 + i * 3; box(x, 0, z, x + 3, 0, z + 2, cols[i]); box(5, 1, 5, x + 1, 1, 5, [220, 220, 200]); }
    return out(NX, NY, NZ); }
  if (type === 'servingline') { // 2 m steam table: four dry wells, tray slide in front, glass sneeze guard on posts
    const NX = 32, NY = 24, NZ = 12;
    box(0, 0, 2, 31, 13, 11, STEEL); box(0, 0, 2, 31, 1, 11, BLACK); box(1, 13, 3, 30, 13, 10, null);
    for (let x = 1; x < 31; x += 8) { box(x, 10, 3, x + 6, 12, 10, DSTEEL); box(x + 1, 12, 4, x + 5, 12, 9, lk === 0 && x === 9 ? [120, 100, 60] : [90, 92, 92]); }
    box(0, 11, 0, 31, 11, 2, DSTEEL); for (let x = 0; x < 32; x += 3) box(x, 11, 0, x, 11, 1, mul(STEEL, .7));
    for (const x of [0, 15, 31]) box(x, 14, 6, x, 22, 6, STEEL); box(0, 22, 3, 31, 22, 7, STEEL);
    if (lk === 0) { box(0, 17, 3, 31, 21, 3, GLASS, 1); for (let x = 2; x < 28; x += 9) box(x, 12, 0, x + 5, 12, 1, [150, 110, 70]); }
    else { box(0, 20, 3, 31, 21, 3, GLASS, 1); for (let i = 0; i < 14; i++) box(Math.floor(r(i) * 31), 14, 1 + Math.floor(r(i + 9) * 8), Math.floor(r(i) * 31), 14, 1 + Math.floor(r(i + 9) * 8), [190, 210, 214, 1]); }
    return out(NX, NY, NZ); }
  if (type === 'trayrack') { // tall rolling tray rack, brown cafeteria trays in the slides
    const NX = 10, NY = 30, NZ = 8, T = [120, 84, 56];
    for (const x of [0, 9]) for (const z of [0, 7]) box(x, 1, z, x, 29, z, DSTEEL); box(0, 29, 0, 9, 29, 7, DSTEEL); box(0, 1, 0, 9, 1, 7, DSTEEL);
    for (const x of [1, 8]) for (const z of [1, 6]) box(x, 0, z, x, 0, z, BLACK);
    for (let y = 3; y < 28; y += 2) if (lk === 0 ? r(y) < .85 : r(y) < .35) box(1, y, 0, 8, y, 7, T);
    return out(NX, NY, NZ); }
  if (type === 'crange') { // commercial six-burner range on an oven, a high shelf, pans left on it
    const NX = 16, NY = 26, NZ = 14;
    box(0, 0, 2, 15, 14, 13, STEEL); box(0, 0, 2, 15, 1, 13, BLACK); box(1, 3, 13, 14, 11, 13, DSTEEL); box(2, 10, 13, 13, 10, 13, STEEL); box(2, 12, 13, 13, 13, 13, BLACK);
    for (let x = 1; x < 15; x += 2) box(x, 12, 13, x, 12, 13, (x % 4 === 1) ? [40, 40, 40] : DSTEEL);
    box(0, 14, 2, 15, 14, 13, [44, 42, 40]); for (const x of [2, 7, 12]) for (const z of [5, 10]) box(x, 15, z - 1, x + 2, 15, z + 1, (xx, y, zz) => (xx === x + 1 && zz === z) ? null : [30, 30, 30]);
    box(0, 15, 1, 15, 22, 2, STEEL); box(0, 22, 1, 15, 22, 6, STEEL);
    if (lk === 0) { box(1, 16, 8, 5, 18, 12, DSTEEL); box(2, 18, 9, 4, 18, 11, [60, 50, 34]); box(9, 16, 3, 14, 20, 8, DSTEEL); box(10, 20, 4, 13, 20, 7, null); box(5, 17, 10, 8, 17, 10, BLACK); }
    else for (let i = 0; i < 10; i++) box(Math.floor(r(i) * 15), 14, 3 + Math.floor(r(i + 5) * 10), Math.floor(r(i) * 15), 14, 3 + Math.floor(r(i + 5) * 10), [70, 58, 36]);
    return out(NX, NY, NZ); }
  if (type === 'walkin') { // walk-in fridge door: insulated steel panel in its frame, big latch, PVC strip curtain; open = swung out 90 deg
    const NX = 18, NY = 36, NZ = 18, F = [200, 202, 200];
    box(0, 0, 0, 1, 35, 2, F); box(16, 0, 0, 17, 35, 2, F); box(0, 34, 0, 17, 35, 2, F);
    for (let x = 2; x < 16; x++) box(x, 0, 1, x, 33, 1, (xx, y) => h3(xx, y >> 2, 0, seed) < .5 ? [200, 212, 214, 1] : null); // strip curtain, half the strips gone
    if (lk === 0) { box(2, 0, 2, 15, 33, 4, F); box(4, 16, 5, 5, 20, 6, DSTEEL); box(3, 18, 5, 6, 18, 6, BLACK); box(8, 22, 5, 12, 25, 5, [236, 236, 230]); }
    else { box(16, 0, 3, 17, 33, 16, F); box(15, 16, 13, 15, 20, 14, DSTEEL); box(2, 0, 3, 14, 0, 9, (x, y, z) => h3(x >> 1, 0, z >> 1, seed + 2) < .55 ? [60, 52, 30] : null); }
    return out(NX, NY, NZ); }
  if (type === 'dishmachine') { // hood dish machine between a dirty table and a clean table, racks left
    const NX = 34, NY = 30, NZ = 12;
    box(0, 13, 0, 9, 13, 11, STEEL); box(24, 13, 0, 33, 13, 11, STEEL); for (const x of [0, 8, 25, 33]) box(x, 0, 1, x, 12, 1, DSTEEL);
    box(10, 0, 0, 23, 13, 11, STEEL); box(10, 0, 0, 23, 1, 11, BLACK);
    if (lk === 0) box(10, 14, 0, 23, 26, 11, mul(STEEL, 1.04)); else { box(10, 24, 0, 23, 29, 11, mul(STEEL, 1.04)); box(11, 14, 1, 22, 16, 10, [90, 92, 96]); for (let x = 12; x < 22; x += 2) box(x, 16, 2, x, 19, 9, [210, 210, 206]); }
    box(11, 26, 3, 22, 29, 8, DSTEEL); box(14, 6, 12 - 1, 19, 9, 11, [40, 44, 46]);
    for (const x0 of [1, 25]) { box(x0, 14, 1, x0 + 7, 16, 10, [70, 90, 130]); box(x0 + 1, 15, 2, x0 + 6, 16, 9, null); }
    for (let i = 0; i < 6; i++) box(1 + Math.floor(r(i) * 7), 14, 2 + Math.floor(r(i + 4) * 7), 1 + Math.floor(r(i) * 7), 15, 2 + Math.floor(r(i + 4) * 7), [226, 222, 210]);
    return out(NX, NY, NZ); }
  return null;
}
