// Riverside General Hospital, everyday life: the small things staff and patients left behind (stethoscope, coat rack, white coat on a
// hook, tissues, snacks, ring binders) and the things the months after left (a pulled-out drawer spilled on the floor, a spray can).
// Built with the voxMesh/h3 that props.js passes in. 1/16 m boxes, centred on the footprint, resting on y = 0. Wall pieces keep their
// geometry in the +z half (the back sits on the wall plane).
export const LIFE_LOOKS = {
  stethoscope: ['Coiled', 'Tangled, earpiece snapped'], coatrack: ['White coat and umbrella', 'Knocked over'], wallcoat: ['White coat on a hook', 'Hook only, coat on the floor'],
  tissuebox: ['Box of tissues', 'Squashed, tissues pulled out'], snacks: ['Chip bag and soda', 'Wrappers and empty cans'], binders: ['Row of ring binders', 'Fallen over, pages out'],
  drawerspill: ['Drawer pulled out, files spilled', 'Drawer upturned, pens and forms'], spraycan: ['Standing', 'Rolled on its side'] };
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const WHITE = [226, 226, 220], DSTEEL = [120, 122, 122], STEEL = [176, 178, 176], BLACK = [34, 34, 36], WOOD = [150, 118, 82], PAPER = [236, 232, 220],
  COLS = [[180, 60, 50], [60, 100, 170], [210, 180, 60], [70, 130, 80], [120, 80, 150], [60, 60, 64]];

export function lifeModel(type, seed, lk, voxMesh, h3) {
  const r = k => h3(seed, k, 97), S = 1 / 16, B = [];
  const box = (x0, y0, z0, x1, y1, z1, c, m = 0) => B.push([x0, y0, z0, x1, y1, z1, c, m]);
  const out = (NX, NY, NZ) => voxMesh(NX, NY, NZ, S, (x, y, z) => { for (let i = B.length - 1; i >= 0; i--) { const b = B[i]; if (x < b[0] || x > b[3] || y < b[1] || y > b[4] || z < b[2] || z > b[5]) continue;
      if (!b[6]) return null; let c = typeof b[6] === 'function' ? b[6](x, y, z) : b[6]; if (!c) return null; if (b[7] === 1) return [c[0], c[1], c[2], 1]; return mul(c, .9 + h3(x, y, z, seed) * .16); } return null; }, NX * S / 2, 0, NZ * S / 2);
  if (type === 'stethoscope') { // tubing in a loose loop, the chest piece, the ear tubes
    const NX = 8, NY = 2, NZ = 8, T = [44, 44, 48];
    for (let a = 0; a < 20; a++) { const x = Math.round(3.5 + 3 * Math.cos(a * .33)), z = Math.round(3.5 + 3 * Math.sin(a * .33)); if (lk === 1 && a > 15) continue; box(x, 0, z, x, 0, z, T); }
    box(5, 0, 5, 7, 1, 7, STEEL); box(0, 0, 0, 1, 0, 3, STEEL); box(0, 0, 0, 3, 0, 0, STEEL); if (lk === 1) box(3, 0, 1, 4, 0, 1, STEEL);
    return out(NX, NY, NZ); }
  if (type === 'coatrack') { // standing coat rack: weighted base, pole, hooks, a white coat and an umbrella
    const NX = 10, NY = 30, NZ = 10;
    if (lk === 1) { box(0, 0, 4, 29 - 20, 1, 5, WOOD); box(0, 0, 0, 7, 1, 3, WHITE); box(8, 0, 6, 9, 0, 9, BLACK); return out(NX, NY, NZ); }
    box(2, 0, 2, 7, 0, 7, BLACK); box(4, 1, 4, 5, 28, 5, WOOD); for (const [x, z] of [[2, 4], [7, 5], [4, 2], [5, 7]]) box(x, 26, z, x, 27, z, DSTEEL);
    box(5, 12, 2, 8, 26, 7, (x, y, z) => (z === 2 || z === 7) && y < 14 ? null : WHITE); box(6, 20, 1, 7, 23, 1, [60, 90, 140]); // coat with a name badge
    box(1, 0, 6, 1, 14, 6, BLACK); box(0, 10, 5, 2, 14, 7, [40, 60, 90]);
    return out(NX, NY, NZ); }
  if (type === 'wallcoat') { // a hook on the wall with a white coat hanging off it
    const NX = 10, NY = 20, NZ = 6; box(4, 17, 3, 5, 18, 4, DSTEEL);
    if (lk === 0) { box(1, 0, 3, 8, 17, 5, (x, y) => (y < 3 && (x === 1 || x === 8)) ? null : WHITE); box(6, 12, 5, 7, 13, 5, [60, 90, 140]); box(2, 6, 5, 3, 8, 5, mul(WHITE, .85)); }
    return out(NX, NY, NZ); }
  if (type === 'tissuebox') { const NX = 5, NY = 3, NZ = 4; const C = COLS[Math.floor(r(1) * 4)];
    if (lk === 0) { box(0, 0, 0, 4, 2, 3, C); box(1, 2, 1, 3, 2, 2, PAPER); box(2, 3, 1, 2, 3, 2, PAPER); } else { box(0, 0, 0, 4, 1, 3, mul(C, .85)); box(0, 0, 4 - 1, 1, 0, 3, PAPER); box(3, 0, 0, 4, 0, 0, PAPER); }
    return out(NX, NY, NZ); }
  if (type === 'snacks') { const NX = 8, NY = 4, NZ = 6;
    if (lk === 0) { box(0, 0, 0, 3, 3, 1, [200, 50, 40]); box(0, 3, 0, 3, 3, 1, [230, 190, 60]); box(5, 0, 2, 6, 2, 3, COLS[Math.floor(r(2) * 3)]); box(5, 3, 2, 6, 3, 3, STEEL); }
    else { for (let i = 0; i < 3; i++) box(Math.floor(r(i) * 6), 0, Math.floor(r(i + 4) * 4), Math.floor(r(i) * 6) + 1, 0, Math.floor(r(i + 4) * 4) + 1, COLS[i]); box(4, 0, 4, 6, 1, 5, mul(COLS[1], .8)); box(0, 0, 4, 1, 1, 5, STEEL); }
    return out(NX, NY, NZ); }
  if (type === 'binders') { const NX = 10, NY = 5, NZ = 5;
    if (lk === 0) for (let i = 0; i < 5; i++) { box(i * 2, 0, 0, i * 2 + 1, 4, 4, COLS[(i + Math.floor(r(1) * 6)) % 6]); box(i * 2, 2, 0, i * 2 + 1, 2, 0, PAPER); }
    else { for (let i = 0; i < 3; i++) box(i * 3, 0, 0 + i, i * 3 + 2, 1, 4, COLS[i + 1]); for (let i = 0; i < 4; i++) box(Math.floor(r(i + 7) * 9), 0, Math.floor(r(i + 9) * 4), Math.floor(r(i + 7) * 9), 0, Math.floor(r(i + 9) * 4) + 1, PAPER); }
    return out(NX, NY, NZ); }
  if (type === 'drawerspill') { // a filing drawer on the floor with folders sliding out of it
    const NX = 10, NY = 5, NZ = 12, G = [150, 152, 148];
    if (lk === 0) { box(0, 0, 0, 9, 4, 8, G); box(1, 1, 0, 8, 4, 7, null); for (let z = 1; z < 7; z += 2) box(1, 1, z, 8, 3 + (z % 3 === 0 ? 1 : 0), z, [214, 190, 130]); box(2, 4, 8, 7, 4, 8, DSTEEL);
      for (let i = 0; i < 5; i++) { const x = Math.floor(r(i) * 8), z = 9 + Math.floor(r(i + 5) * 3); box(x, 0, z, x + 2, 0, z, i % 2 ? [214, 190, 130] : PAPER); } }
    else { box(0, 0, 2, 9, 4, 10, G); box(1, 4, 3, 8, 4, 9, G); for (let i = 0; i < 6; i++) { const x = Math.floor(r(i) * 9), z = i < 3 ? Math.floor(r(i + 3) * 2) : 11; box(x, 0, z, x + 1, 0, z, i % 3 ? PAPER : COLS[i % 6]); } }
    return out(NX, NY, NZ); }
  if (type === 'spraycan') { const NX = 4, NY = 5, NZ = 4; const C = COLS[Math.floor(r(1) * 6)];
    if (lk === 0) { box(1, 0, 1, 2, 3, 2, C); box(1, 4, 1, 2, 4, 2, WHITE); } else { box(0, 0, 1, 3, 1, 2, C); box(3, 0, 1, 3, 1, 1, WHITE); }
    return out(NX, NY, NZ); }
  return null;
}
