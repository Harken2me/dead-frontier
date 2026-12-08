// Player characters, styled after Lucas's character sheets: realistic-ish proportions (head ~1/6.5 of height),
// 1/48 m voxels, patchy worn fabric, layered garments, chunky laced boots, strand hair.
// Grid 48 x 100 x 40, facing +z, origin at the feet (centre x 24, z 20).
import { voxMesh } from './props.js';

const h3 = (x, y, z, s = 0) => { let h = (x * 374761393 + y * 1103515245 + z * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const sm = t => t * t * (3 - 2 * t);
// smooth value noise
const vn = (x, y, z, s, sc) => { const fx = x / sc, fy = y / sc, fz = z / sc, ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz), tx = sm(fx - ix), ty = sm(fy - iy), tz = sm(fz - iz);
  const L = (a, b, t) => a + (b - a) * t, c = (a, b, d) => h3(ix + a, iy + b, iz + d, s);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), tx), L(c(0, 1, 0), c(1, 1, 0), tx), ty), L(L(c(0, 0, 1), c(1, 0, 1), tx), L(c(0, 1, 1), c(1, 1, 1), tx), ty), tz); };

export const CHAR = {
  skin: [[238, 206, 178], [228, 186, 152], [214, 166, 128], [198, 146, 106], [176, 122, 84], [150, 98, 64], [116, 74, 48], [86, 56, 38]],
  hairCol: [[24, 20, 18], [52, 34, 24], [84, 52, 32], [112, 64, 36], [140, 94, 56], [176, 132, 80], [214, 180, 116], [226, 214, 190], [126, 40, 30], [176, 78, 34], [200, 140, 50], [200, 186, 160], [150, 148, 142], [60, 82, 130], [74, 104, 58], [96, 64, 120]],
  eyes: [[104, 66, 36], [64, 40, 26], [130, 110, 56], [74, 120, 60], [70, 118, 170], [132, 140, 146], [64, 130, 130], [176, 116, 40]],
  cloth: [[92, 92, 58], [62, 72, 92], [140, 48, 40], [120, 84, 54], [52, 50, 48], [108, 110, 112], [170, 150, 110], [86, 98, 64], [196, 186, 164], [70, 86, 110], [96, 64, 42], [150, 126, 86], [66, 60, 54], [160, 70, 40], [190, 150, 50], [120, 110, 90]],
  neckCol: [[140, 40, 36], [70, 70, 70], [196, 184, 160], [88, 100, 70], [46, 42, 40], [120, 90, 60]],
  body: ['Male', 'Female', 'Heavy'],
  face: ['Clean', 'Freckles', 'Tired', 'Weathered', 'Cheek scar', 'Brow scar', 'Stitched scar', 'Bruised', 'Bandaged nose'],
  hair: ['Bald', 'Buzz cut', 'Short messy', 'Shaggy', 'Long', 'Ponytail', 'Bun', 'Braid', 'Curly', 'Side shave', 'Mohawk', 'Dreads', 'Curly bun'],
  beard: ['None', 'Stubble', 'Goatee', 'Short beard', 'Moustache', 'Full beard', 'Long beard'],
  hat: ['None', 'Beanie', 'Cap', 'Cowboy hat', 'Goggles', 'Cowboy + goggles', 'Boonie hat', 'Helmet', 'Trapper hat', 'Backwards cap', 'Head bandana', 'Riot helmet', 'Bike helmet'],
  mask: ['None', 'Bandana mask', 'Gas mask', 'Respirator', 'Balaclava', 'Skull mask'],
  glasses: ['None', 'Glasses', 'Sunglasses', 'Ski goggles'],
  neck: ['None', 'Bandana', 'Scarf', 'Hood'],
  top: ['T-shirt', 'Tank top', 'Hoodie', 'Jacket', 'Flannel', 'Long coat', 'Overalls', 'Raider armour', 'Sheepskin coat', 'Vest + shirt', 'Parka', 'Raincoat', 'Puffer jacket', 'Sweater', 'Striped shirt'],
  vest: ['None', 'Plate carrier', 'Medic vest', 'Scrap armour', 'Road-sign armour', 'Tyre armour', 'Chainmail'],
  boots: ['Work boots', 'Combat boots', 'Rubber boots', 'Fur boots'],
  topPat: ['Plain', 'Plaid', 'Camo'],
  pants: ['Jeans', 'Cargo', 'Camo', 'Ripped', 'Work trousers'],
  gloves: ['None', 'Fingerless', 'Full'],
  back: ['None', 'Backpack', 'Backpack + bedroll', 'Medic pack'], weapon: ['None', 'Rifle', 'Shotgun', 'Two long guns'],
  side: ['None', 'Lantern', 'Satchel', 'Medic bag', 'Hatchet', 'Rag + tools'], belt: ['Plain', 'Tool belt', 'Ammo belt', 'Pouches', 'Double belt'],
  extras: [['star', 'Sheriff star'], ['radio', 'Radio'], ['steth', 'Stethoscope'], ['armband', 'Red cross armband'], ['knees', 'Knee pads'], ['thigh', 'Thigh bandana'], ['collar', 'Sheepskin collar'], ['wraps', 'Arm wraps'], ['dogtag', 'Dog tags'], ['bracers', 'Bracers'], ['shells', 'Shell bandolier'], ['elbows', 'Elbow pads']],
  wear: ['Clean', 'Dusty', 'Battered'],
  pose: ['Arms down', 'Arms crossed'],
};
export const CHAR_DEFAULT = { name: 'Survivor', body: 0, skin: 2, face: 0, eyes: 0, hair: 2, hairCol: 2, beard: 1, hat: 0, hatCol: 3, mask: 0, neck: 0, neckCol: 0, top: 3, topCol: 0, topPat: 0, under: 5, pants: 0, pantsCol: 1, gloves: 1, back: 1, weapon: 0, side: 0, belt: 0, extras: [], wear: 1, pose: 0, glasses: 0, vest: 0, boots: 0 };

// the 8 characters from Lucas's sheets
export const PRESETS = [
  ['Wanderer', 'Lantern, bedroll and an old rifle', { body: 0, skin: 2, face: 3, eyes: 3, hair: 3, hairCol: 2, beard: 3, hat: 0, neck: 3, neckCol: 1, top: 3, topCol: 0, under: 5, pants: 0, pantsCol: 12, gloves: 1, back: 2, weapon: 1, side: 1, belt: 3, extras: ['thigh', 'wraps'], wear: 2, bg: 'drifter' }],
  ['Mechanic', 'Overalls, goggles, tool belt', { body: 1, skin: 2, face: 1, eyes: 1, hair: 6, hairCol: 2, beard: 0, hat: 4, neck: 0, top: 6, topCol: 5, under: 5, pants: 0, pantsCol: 9, gloves: 1, back: 0, weapon: 0, side: 5, belt: 1, extras: ['knees'], wear: 2, pose: 1, bg: 'mechanic' }],
  ['Sheriff', 'Duster coat and a tin star', { body: 0, skin: 2, face: 3, eyes: 4, hair: 2, hairCol: 1, beard: 3, hat: 3, hatCol: 10, neck: 2, neckCol: 0, top: 5, topCol: 3, under: 8, pants: 4, pantsCol: 12, gloves: 1, back: 0, weapon: 0, side: 0, belt: 4, extras: ['star', 'radio'], wear: 2, bg: 'deputy' }],
  ['Scout', 'Beanie, camo and a long gun', { body: 1, skin: 1, face: 1, eyes: 3, hair: 7, hairCol: 9, beard: 0, hat: 1, hatCol: 12, neck: 2, neckCol: 2, top: 3, topCol: 10, topPat: 2, under: 4, pants: 2, pantsCol: 11, gloves: 1, back: 2, weapon: 1, side: 0, belt: 2, extras: ['knees', 'shells'], wear: 2, bg: 'farmer' }],
  ['Woodsman', 'Flannel, cap and a hatchet', { body: 0, skin: 2, face: 3, eyes: 1, hair: 2, hairCol: 12, beard: 5, hat: 2, hatCol: 11, neck: 0, top: 4, topCol: 2, topPat: 1, under: 6, pants: 1, pantsCol: 15, gloves: 1, back: 2, weapon: 0, side: 4, belt: 0, extras: [], wear: 2, bg: 'carpenter' }],
  ['Medic', 'Armband, stethoscope, first aid bag', { body: 1, skin: 2, face: 1, eyes: 1, hair: 12, hairCol: 3, beard: 0, hat: 0, neck: 0, top: 9, topCol: 11, under: 7, pants: 1, pantsCol: 5, gloves: 1, back: 3, weapon: 0, side: 3, belt: 3, extras: ['steth', 'armband', 'knees'], wear: 1, bg: 'nurse' }],
  ['Drifter', 'Sheepskin collar, hat and satchel', { body: 0, skin: 5, face: 0, eyes: 1, hair: 8, hairCol: 0, beard: 3, hat: 5, hatCol: 3, neck: 1, neckCol: 0, top: 8, topCol: 10, under: 12, pants: 0, pantsCol: 10, gloves: 0, back: 2, weapon: 0, side: 2, belt: 0, extras: [], wear: 2, bg: 'drifter' }],
  ['Raider', 'Scrap armour and a bullet belt', { body: 1, skin: 2, face: 6, eyes: 1, hair: 9, hairCol: 1, beard: 0, hat: 0, neck: 2, neckCol: 4, top: 7, topCol: 12, under: 12, pants: 3, pantsCol: 12, gloves: 1, back: 0, weapon: 3, side: 0, belt: 2, extras: ['bracers'], wear: 2, bg: 'drifter' }],
];

const BT = [
  { sh: 11, hip: 9, waist: 9, leg: 8, arm: 7, depth: 11, hipY: 48, top: 78, fem: 0, belly: 0 },
  { sh: 9, hip: 9, waist: 7, leg: 7, arm: 6, depth: 10, hipY: 47, top: 75, fem: 1, belly: 0 },
  { sh: 13, hip: 11, waist: 12, leg: 9, arm: 8, depth: 13, hipY: 48, top: 78, fem: 0, belly: 3 },
];
const LEATHER = [112, 74, 44], DLEATHER = [70, 48, 32], METAL = [158, 156, 150], DMETAL = [92, 90, 86], BRASS = [200, 164, 76], WOOD = [116, 76, 44], RED = [156, 38, 32], WEB = [98, 92, 62], CREAM = [214, 204, 180];

export function characterModel(raw, seed = 3) {
  const o = { ...CHAR_DEFAULT, ...raw }; const ex = new Set(o.extras || []); const b = BT[o.body] || BT[0];
  const NX = 48, NY = 116, NZ = 40, G = new Array(NX * NY * NZ).fill(null), id = (x, y, z) => (y * NZ + z) * NX + x;
  const inb = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < NX && y < NY && z < NZ;
  const set = (x, y, z, c) => { if (inb(x, y, z) && c) G[id(x, y, z)] = c; }, get = (x, y, z) => inb(x, y, z) ? G[id(x, y, z)] : null, clr = (x, y, z) => { if (inb(x, y, z)) G[id(x, y, z)] = null; };
  const P = (c, x, y, z) => typeof c === 'function' ? c(x, y, z) : c;
  const box = (x0, y0, z0, x1, y1, z1, c) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const v = P(c, x, y, z); if (v) set(x, y, z, v); } };
  // rounded box: drops the four vertical edges
  const rbox = (x0, y0, z0, x1, y1, z1, c) => box(x0, y0, z0, x1, y1, z1, (x, y, z) => (x === x0 || x === x1) && (z === z0 || z === z1) ? undefined : P(c, x, y, z));
  // shell: only the outside of the box (sides, optional top/bottom)
  const shell = (x0, y0, z0, x1, y1, z1, c, round = true) => box(x0, y0, z0, x1, y1, z1, (x, y, z) => { const ex_ = x === x0 || x === x1, ez = z === z0 || z === z1; if (!ex_ && !ez) return undefined; if (round && ex_ && ez) return undefined; return P(c, x, y, z); });
  const pouch_ = (x0, y0, z0, w, h, d, c, flap = true) => box(x0, y0, z0, x0 + w - 1, y0 + h - 1, z0 + d - 1, (x, y, z) => { if ((x === x0 || x === x0 + w - 1) && (y === y0 || y === y0 + h - 1) && (z === z0 || z === z0 + d - 1)) return undefined; const fl = flap && y >= y0 + h - 2; return fl ? mul(P(c, x, y, z), .8) : P(c, x, y, z); });
  // materials
  const cloth = (base, opt = {}) => { const s = opt.s ?? 1; return (x, y, z) => { let c = base, k = .8 + vn(x, y, z, s, 4.5) * .32; const p = h3(Math.floor(x / 3), Math.floor(y / 3), Math.floor(z / 3), s + 5); k *= p < .14 ? .84 : p > .9 ? 1.1 : 1; k *= .9 + h3(x, y, z, s + 9) * .18;
    const u = x + z;
    if (opt.plaid) { const a = (u >> 2) & 1, bb = (y >> 2) & 1; c = a && bb ? opt.plaid : a || bb ? mix(base, opt.plaid, .5) : base; if (u % 4 === 0 || y % 4 === 0) c = mul(c, .85); }
    if (opt.camo) { const n = vn(x, y, z, s + 3, 3.2), n2 = vn(x + 40, y, z, s + 7, 2.6); c = n < .36 ? opt.camo[0] : n > .64 ? opt.camo[1] : n2 > .62 ? opt.camo[2] : base; }
    if (opt.denim) k *= (u + y) % 2 ? .95 : 1.04;
    if (opt.knit) k *= (u % 2 ? .9 : 1.04) * (y % 3 === 0 ? .92 : 1);
    if (opt.fur) { k = .85 + h3(x, y, z, 71) * .3; }
    if (!opt.fur && !opt.noPatch) { const pc = h3(Math.floor((u + 3) / 6), Math.floor((y + 2) / 6), 0, s + 33); if (pc < (opt.patch ?? .14)) { const lu = (u + 3) % 6, ly = (y + 2) % 6; if (lu >= 1 && lu <= 4 && ly >= 1 && ly <= 4) { const edge = lu === 1 || lu === 4 || ly === 1 || ly === 4; c = mix(base, pc < .05 ? [196, 178, 140] : [70, 58, 44], .4); if (edge && (lu + ly) % 2) k *= .72; } } }
    const out = mul(c, k); out.cl = 1; return out; }; };
  const leather = (base, s = 2) => (x, y, z) => { let k = .8 + vn(x, y, z, s, 3) * .3; if (h3(x, y, z, s + 1) > .93) k *= 1.2; return mul(base, k * (.95 + h3(x, y, z, 4) * .08)); };
  const metal = (base, rust = .2) => (x, y, z) => { const r = vn(x, y, z, 31, 2.5); const c = r < rust ? mix(base, [120, 70, 40], .6) : base; return mul(c, .85 + h3(x, y, z, 32) * .25); };
  const skinC = CHAR.skin[o.skin] || CHAR.skin[2], hc = CHAR.hairCol[o.hairCol] || CHAR.hairCol[2], eye = CHAR.eyes[o.eyes] || CHAR.eyes[0];
  const top = CHAR.cloth[o.topCol] || CHAR.cloth[0], under = CHAR.cloth[o.under ?? 5], pants = CHAR.cloth[o.pantsCol] || CHAR.cloth[1], neckC = CHAR.neckCol[o.neckCol ?? 0] || CHAR.neckCol[0], hatC = CHAR.cloth[o.hatCol ?? 3];
  const skin = (x, y, z) => mul(skinC, .96 + h3(x, y, z, 11) * .07);
  const pouch = (...a) => pouch_(...a); const sk2 = (x, y, z, k) => mul(skin(x, y, z), k);
  const cx = 24, cz = 20, { sh: SH, hip: HIPW, waist: WST, leg: L, arm: ARM, hipY, top: topY, fem } = b;
  const tz0 = cz - (b.depth >> 1), tz1 = cz + (b.depth >> 1);
  const hw = y => { if (y < hipY + 4) return HIPW; if (y < hipY + 9) return Math.round(HIPW + (WST - HIPW) * (y - hipY - 4) / 5); if (y < topY - 8) return Math.round(WST + (SH - WST) * (y - hipY - 9) / Math.max(1, topY - 8 - hipY - 9)); return y >= topY ? SH - 2 : y === topY - 1 ? SH - 1 : SH; };
  const front = y => tz1 + (fem && y >= topY - 13 && y <= topY - 5 ? 1 : 0) + (b.belly && y <= hipY + 14 && y >= hipY + 1 ? Math.round(b.belly * Math.sin((y - hipY) / 14 * Math.PI)) : 0);
  // ---------- legs + trousers ----------
  const LXL = [cx - 1 - L, cx - 2], LXR = [cx + 2, cx + 1 + L], lz0 = cz - 4, lz1 = cz + 4;
  const pantsCloth = o.pants === 2 ? cloth(pants, { s: 21, patch: .2, camo: [mul(pants, .62), mix(pants, [70, 60, 44], .55), mix(pants, [200, 190, 160], .35)] }) : cloth(pants, { s: 21, patch: .22, denim: o.pants === 0 || o.pants === 3 });
  box(cx - 1, hipY - 5, lz0, cx + 1, hipY, lz1, pantsCloth); // crotch
  for (const [a, c] of [LXL, LXR]) {
    rbox(a, 10, lz0, c, hipY, lz1, pantsCloth);
    for (let y = 12; y < hipY; y++) if (h3(a, y, 3, 61) < .18) for (let x = a; x <= c; x++) { set(x, y, lz1, mul(get(x, y, lz1) || pants, .8)); } // crease lines
    // bunched cuff over the boot top
    shell(a - 1, 14, lz0 - 1, c + 1, 19, lz1 + 1, (x, y, z) => y === 19 && h3(x, y, z, 62) < .5 ? undefined : mul(pantsCloth(x, y, z), y === 14 ? .8 : .95));
    if (o.pants !== 3) shell(a - 1, 19, lz0 - 1, c + 1, hipY - 2, lz1 + 1, (x, y, z) => h3(x, y, z, 63) < .1 ? undefined : mul(pantsCloth(x, y, z), .97));
    if (o.pants !== 0 && o.pants !== 3) { const out = a === LXL[0] ? -1 : 1, sx = out < 0 ? a - 2 : c + 2; pouch(Math.min(sx, sx - out * 0), 26, cz - 4, 1, 10, 8, pantsCloth); box(sx + out, 33, cz - 4, sx + out, 36, cz + 3, (x, y, z) => mul(pantsCloth(x, y, z), y === 33 ? .7 : .85)); set(sx + out * 2, 34, cz, DMETAL); }
    if (o.pants === 0 && a === LXR[0]) pouch(c + 2, 30, cz - 2, 1, 6, 5, pantsCloth);
    if (o.pants === 4 || o.pants === 0) box(a + 1, 25, lz1 + 1, c - 1, 31, lz1 + 1, cloth(mix(pants, [160, 140, 100], .35), { s: 44 })); // knee patch
    if (o.pants === 3) for (const [yy, s2] of [[28, 1], [37, 2], [22, 3]]) { const x0 = a + 1 + Math.floor(h3(a, yy, 0, s2) * (L - 4)); box(x0, yy, lz1, x0 + 2 + (s2 & 1), yy + 2, lz1, (x, y) => h3(x, y, 1, s2) < .8 ? skin(x, y, 0) : undefined); box(x0 - 1, yy - 1, lz1 + 1, x0 + 3, yy - 1, lz1 + 1, (x) => h3(x, yy, 2, s2) < .6 ? mul(pants, 1.15) : undefined); }
    if (ex.has('knees')) box(a, 24, lz1 + 1, c, 31, lz1 + 2, (x, y, z) => { if ((x === a || x === c) && (y === 24 || y === 31)) return undefined; return z === lz1 + 2 && (y === 24 || y === 31 || x === a || x === c) ? [60, 56, 52] : mul([86, 82, 76], .9 + h3(x, y, z) * .2); });
  }
  if (ex.has('thigh')) { const a = LXL[0] - 1; shell(a, 35, lz0 - 1, LXL[1] + 1, 37, lz1 + 1, cloth(RED, { s: 47, plaid: [70, 20, 20] })); box(a - 1, 29, cz, a - 1, 36, cz + 1, (x, y) => y < 31 + (h3(y, 0, 0, 3) * 2 | 0) ? undefined : cloth(RED, { s: 48 })(x, y, 0)); box(a - 2, 31, cz + 2, a - 1, 35, cz + 2, mul(RED, .85)); }
  // ---------- boots ----------
  const BOOTC = [[110, 76, 48], [50, 46, 42], [204, 166, 46], [106, 72, 46]][o.boots] || [110, 76, 48], rubber = o.boots === 2;
  const boot = rubber ? (x, y, z) => mul(BOOTC, .92 + h3(x, y, z, 3) * .1) : leather(BOOTC, 3);
  for (const [a, c] of [LXL, LXR]) {
    box(a - 1, 0, lz0 - 2, c + 1, 1, lz1 + 6, (x, y, z) => (z === lz1 + 6 && (x === a - 1 || x === c + 1)) ? undefined : mul([46, 36, 28], y === 0 ? .8 : 1)); // sole
    rbox(a - 1, 2, lz0 - 1, c + 1, 5, lz1 + 5, (x, y, z) => (y >= 4 && z >= lz1 + 4) && (x === a - 1 || x === c + 1 || y === 5) ? undefined : boot(x, y, z)); // foot + toe
    rbox(a - 1, 6, lz0 - 1, c + 1, 15, lz1 + 1, boot); // shaft
    box(a + 1, 4, lz1 + 2, c - 1, 15, lz1 + 2, (x, y, z) => { // tongue + criss-cross laces
      if (y < 6 && z > lz1 + 4) return undefined; const m = (a + c) >> 1, d = Math.abs(x - m), r = y % 3; if (!rubber && ((r === 0 && d <= 2) || (r === 1 && d === 1))) return o.boots === 1 ? [70, 66, 60] : [178, 150, 108]; return mul(boot(x, y, z), rubber ? 1 : .8); });
    box(a - 1, 3, lz1 + 3, c + 1, 5, lz1 + 4, (x, y, z) => { if (y === 5 && z === lz1 + 4) return undefined; const m = (a + c) >> 1; return !rubber && y === 4 && Math.abs(x - m) <= 2 ? [178, 150, 108] : boot(x, y, z); });
    if (!rubber) for (let y = 6; y <= 14; y += 2) { set(a, y, lz1 + 2, METAL); set(c, y, lz1 + 2, METAL); }
    if (o.boots === 3) for (const t of [2, 3]) shell(a - t, 12, lz0 - t, c + t, 17 - t, lz1 + t, cloth([214, 200, 170], { fur: true, s: 72 })); else shell(a - 2, 14, lz0 - 2, c + 2, 15, lz1 + 2, (x, y, z) => mul(boot(x, y, z), rubber ? 1.05 : 1.15)); // folded cuff
  }
  // ---------- torso ----------
  const underCloth = cloth(under, { s: 13 });
  for (let y = hipY; y <= topY; y++) { const w = hw(y); rbox(cx - w, y, tz0, cx + w, y, front(y), underCloth); }
  // arms
  const AL = [cx - SH - ARM - 1, cx - SH - 2], AR = [cx + SH + 2, cx + SH + ARM + 1], az0 = cz - 3, az1 = cz - 3 + ARM - 1, handY = hipY - 10;
  const sleeveLen = { 0: topY - 10, 1: 999, 6: topY - 10, 7: 999, 14: topY - 10 }[o.top] ?? (o.top === 4 || o.top === 3 || o.top === 9 ? topY - 13 : handY + 8);
  const topPatOpt = o.topPat === 1 ? { plaid: [36, 30, 28] } : o.topPat === 2 ? { camo: [mul(top, .6), mix(top, [190, 176, 140], .5), mix(top, [70, 60, 40], .5)] } : {};
  const topCloth0 = cloth(top, { s: 17, ...topPatOpt, knit: o.top === 13 }), topCloth = o.top === 14 ? (x, y, z) => mul(topCloth0(x, y, z), 1) && (y % 4 < 2 ? cloth([206, 198, 180], { s: 18 })(x, y, z) : topCloth0(x, y, z)) : o.top === 12 ? (x, y, z) => mul(topCloth0(x, y, z), y % 4 === 0 ? .74 : 1.04) : o.top === 13 ? (x, y, z) => (y >= topY - 11 && y <= topY - 7 && (Math.abs(((x + z) % 6) - 3) === (y - topY + 11) % 4)) ? cloth([214, 200, 170], { s: 19 })(x, y, z) : topCloth0(x, y, z) : topCloth0;
  const sleeveC = o.top <= 1 || o.top === 6 || o.top === 7 ? underCloth : o.top === 2 ? cloth(top, { s: 17 }) : topCloth;
  if (o.top === 13 || o.top === 14) for (let y = hipY; y <= topY; y++) { const w = hw(y); rbox(cx - w, y, tz0, cx + w, y, front(y), topCloth); }
  for (const [a, c] of [AL, AR]) { const side = a < cx ? -1 : 1;
    rbox(a, o.pose === 1 ? topY - 16 : handY, az0, c, topY - 1, az1, (x, y, z) => y >= sleeveLen ? sleeveC(x, y, z) : skin(x, y, z));
    if (o.pose !== 1) {
    box(side < 0 ? c + 1 : a - 1, topY - 6, az0 + 1, side < 0 ? c + 1 : a - 1, topY, az1 - 1, (x, y, z) => y >= sleeveLen ? sleeveC(x, y, z) : skin(x, y, z)); // shoulder joint
    rbox(a, topY - 1, az0, c, topY, az1, (x, y, z) => (side < 0 ? x < a + 2 : x > c - 2) && y === topY ? undefined : (topY >= sleeveLen ? sleeveC(x, y, z) : skin(x, y, z)));
    // hand: fist with knuckles forward
    rbox(a, handY - 1, az0, c, handY + 5, az1 + 1, (x, y, z) => z >= az1 && (x - a) % 2 === 1 && y < handY + 4 ? sk2(x, y, z, .84) : skin(x, y, z)); box(a + 1, handY + 4, az1 + 2, c - 1, handY + 5, az1 + 2, (x, y, z) => (x - a) % 2 === 1 ? sk2(x, y, z, .88) : skin(x, y, z)); box(side < 0 ? c : a, handY + 2, az1 - 1, side < 0 ? c + 1 : a - 1, handY + 5, az1 + 1, skin); // fingers + thumb
    if (o.gloves) { const gC = leather([58, 46, 38], 9); rbox(a, handY + (o.gloves === 1 ? 1 : -1), az0, c, handY + 8, az1 + 1, gC); if (o.gloves === 1) box(a + 1, handY - 1, az1 + 1, c - 1, handY, az1 + 1, skin); box(a, handY + 7, az0, c, handY + 8, az1, (x, y, z) => mul(gC(x, y, z), 1.25)); }
    if (ex.has('wraps')) box(a, handY + 7, az0, c, handY + 15, az1, (x, y, z) => (x === a || x === c || z === az0 || z === az1) ? ((y + (x + z) % 3) % 3 === 0 ? [150, 140, 120] : mul(CREAM, .92 + h3(x, y, z, 5) * .1)) : undefined);
    if (ex.has('bracers')) { shell(a - 1, handY + 7, az0 - 1, c + 1, handY + 15, az1 + 1, (x, y, z) => ((y + x + z) % 4 === 0 ? METAL : leather([54, 44, 38])(x, y, z))); }
    }
  }
  // ---------- shirts / inner layers ----------
  const openFront = o.top === 3 || o.top === 4 || o.top === 5 || o.top === 8 || o.top === 10 || o.top === 11 || o.top === 12;
  const THK = openFront && o.top !== 4 && o.top !== 11 ? 2 : 1; let OT = openFront ? THK + 1 : 1;
  if (o.top === 1) for (let y = topY - 3; y <= topY; y++) { const w = hw(y); for (let x = cx - w; x <= cx + w; x++) if (Math.abs(Math.abs(x - cx) - (w - 3)) > 1) for (let z = tz0; z <= front(y); z++) if (get(x, y, z)) set(x, y, z, skin(x, y, z)); }
  if (o.top <= 1 || o.top === 9 || o.top === 14) for (let y = topY - 4; y <= topY; y++) { const d = topY - y; for (let x = cx - 3 + d; x <= cx + 3 - d; x++) set(x, y, front(y), skin(x, y, 0)); } // neckline
  if (o.top === 2) { // hoodie: pocket, strings
    for (let y = hipY; y <= topY; y++) { const w = hw(y); rbox(cx - w, y, tz0, cx + w, y, front(y), topCloth); }
    box(cx - 6, hipY + 3, front(hipY + 5) + 1, cx + 6, hipY + 9, front(hipY + 5) + 1, (x, y, z) => mul(topCloth(x, y, z), y === hipY + 9 || Math.abs(x - cx) === 6 ? .8 : .95));
    for (const x of [cx - 2, cx + 2]) box(x, topY - 9, front(topY - 6) + 1, x, topY - 2, front(topY - 6) + 1, [220, 214, 200]); }
  if (o.top === 6) { // overalls: bib, straps, buckles, pockets
    const den = cloth(pants, { s: 23, denim: true }), fz = y => front(y) + 1;
    for (let y = hipY - 2; y <= hipY + 12; y++) { const w = Math.min(hw(y), 7); box(cx - w, y, fz(y), cx + w, y, fz(y), den); }
    box(cx - 4, hipY + 6, fz(hipY + 8) + 1, cx + 4, hipY + 11, fz(hipY + 8) + 1, (x, y, z) => mul(den(x, y, z), y === hipY + 11 ? .75 : .9));
    for (const s of [-1, 1]) { const x0 = cx + s * 5, xa = Math.min(x0, x0 + s * 2), xb = Math.max(x0, x0 + s * 2);
      for (let y = hipY + 12; y <= topY + 1; y++) box(xa, y, fz(y), xb, y, fz(y), den); box(xa, topY + 1, tz0 - 1, xb, topY + 1, fz(topY), den);
      for (let y = hipY + 4; y <= topY; y++) box(xa, y, tz0 - 1, xb, y, tz0 - 1, den); box(xa, hipY + 11, fz(hipY + 11) + 1, xb, hipY + 13, fz(hipY + 11) + 1, metal(METAL)); }
    for (let y = hipY - 4; y <= hipY + 2; y++) { const w = HIPW + 1; shell(cx - w, y, tz0 - 1, cx + w, y, tz1 + 1, den); } }
  if (o.top === 9) { // tactical vest over a rolled shirt
    const vC = cloth(top, { s: 19 }); for (let y = hipY - 1; y <= topY - 2; y++) { const w = hw(y) + 1, fy = front(y); shell(cx - w, y, tz0 - 1, cx + w, y, fy + 1, (x, y2, z) => z === fy + 1 && Math.abs(x - cx) < 2 ? undefined : vC(x, y2, z)); }
    for (const s of [-1, 1]) for (let y = topY - 1; y <= topY + 1; y++) box(Math.min(cx + s * 4, cx + s * 7), y, tz0 - 1, Math.max(cx + s * 4, cx + s * 7), y, front(Math.min(y, topY)) + 1, vC);
    for (const [x0, y0] of [[cx - 8, hipY + 2], [cx + 3, hipY + 2], [cx - 8, hipY + 10], [cx + 4, hipY + 12]]) { const fz = front(y0) + 2; box(x0, y0, fz, x0 + 4, y0 + 5, fz + 1, (x, y, z) => y === y0 + 5 || (y === y0 + 4 && z === fz + 1) ? mul(top, .78) : (x === x0 + 2 && y === y0 + 3) ? DMETAL : cloth(top, { s: 41 })(x, y, z)); } }
  // ---------- outer layers ----------
  const coatC = o.top === 8 ? leather(top, 15) : topCloth;
  const outer = (y0, y1, frontGap, thick = 1) => { for (let y = y0; y <= y1; y++) { const yy = Math.max(y, hipY), w = (y < hipY ? HIPW + 2 : hw(yy) + thick), fy = front(yy); for (let t = 1; t <= thick; t++) shell(cx - w + (thick - t), y, tz0 - t, cx + w - (thick - t), y, fy + t, (x, y2, z) => z === fy + t && Math.abs(x - cx) <= frontGap ? undefined : coatC(x, y2, z)); } };
  if (openFront) {
    const gap = o.top === 4 ? 2 : o.top >= 10 ? 0 : 3; const bottom = o.top === 5 ? 17 : o.top === 8 ? 27 : o.top === 11 ? 25 : o.top === 10 || o.top === 12 ? hipY - 6 : hipY - 3;
    outer(hipY - 2, topY, gap, THK);
    if (bottom < hipY - 2) { // coat skirt around the legs, frayed hem, split at the front
      for (let y = bottom; y < hipY - 2; y++) { const w = HIPW + 2 + Math.round((hipY - y) / 10); shell(cx - w, y, tz0 - 2, cx + w, y, tz1 + 2, (x, y2, z) => { if (z === tz1 + 2 && Math.abs(x - cx) <= 3 + ((hipY - y) >> 3)) return undefined; if (z === tz0 - 2 && x === cx && y < hipY - 12) return undefined; const jag = Math.floor(h3(x, 0, z, 23) * 5); if (y < bottom + jag) return undefined; return mul(coatC(x, y2, z), y < bottom + 6 ? .88 : 1); }); } }
    // lapels
    if (o.top !== 8 && o.top < 10) for (let y = topY - 12; y <= topY + 1; y++) { const d = Math.max(0, y - (topY - 12)) >> 2, fy = front(Math.min(y, topY)); for (const s of [-1, 1]) box(Math.min(cx + s * (gap + 1), cx + s * (gap + 1 + Math.min(d, 2))), y, fy + THK + 1, Math.max(cx + s * (gap + 1), cx + s * (gap + 1 + Math.min(d, 2))), y, fy + THK + 1, (x, y2, z) => mul(coatC(x, y2, z), .82)); }
    // chest pockets with flaps
    if (o.top === 3 || o.top === 5 || o.top === 4) for (const s of [-1, 1]) { const x0 = cx + s * (gap + 3), x1 = cx + s * (gap + 7), fz = front(topY - 10) + THK + 1; box(Math.min(x0, x1), topY - 13, fz, Math.max(x0, x1), topY - 8, fz, (x, y, z) => y === topY - 8 ? mul(top, .72) : (y === topY - 9 && x === ((x0 + x1) >> 1)) ? DMETAL : coatC(x, y, z)); }
    // sleeves: coat shell around the arms, rolled cuff for jackets/flannel
    for (const [a, c] of [AL, AR]) { const s0 = o.top === 3 || o.top === 4 ? topY - 15 : handY + 7; shell(a - 1, s0, az0 - 1, c + 1, topY, az1 + 1, coatC); box(a, topY + 1, az0, c, topY + 1, az1, coatC); if (THK > 1) shell(a - 2, s0 + 2, az0 - 2, c + 2, topY - 1, az1 + 2, (x, y, z) => h3(Math.floor(y / 3), x, z, 207) < .22 ? undefined : mul(coatC(x, y, z), .96));
      if (o.top === 3 || o.top === 4) shell(a - 1, s0 - 2, az0 - 1, c + 1, s0, az1 + 1, (x, y, z) => mul(coatC(x, y, z), 1.12));
      else shell(a - 1, s0, az0 - 1, c + 1, s0 + 1, az1 + 1, (x, y, z) => mul(coatC(x, y, z), .8));
      if (o.top === 3 && a < cx) box(a - 1, topY - 8, (az0 + az1) >> 1, a - 1, topY - 4, az1, cloth(mix(top, [180, 170, 140], .3), { s: 90 })); // shoulder patch
    }
  }
  if (o.top === 11) { const refl = (x, y, z) => mul([206, 206, 196], .92 + h3(x, y, z) * .1); for (const yb of [hipY + 4, hipY + 5, topY - 9, topY - 8]) { const w = hw(yb) + THK; shell(cx - w, yb, tz0 - THK, cx + w, yb, front(yb) + THK, refl); } for (const [a, c] of [AL, AR]) for (const yb of [handY + 11, handY + 12]) shell(a - 1, yb, az0 - 1, c + 1, yb, az1 + 1, refl);
    for (let y = topY - 1; y <= topY + 5; y++) { const w = y > topY + 2 ? 6 : 8; box(cx - w, y, cz - 9, cx + w, y, cz + 6, (x, y2, z) => { if (x > cx - w + 2 && x < cx + w - 2 && z > cz - 7) return undefined; if (z > cz + 3 && Math.abs(x - cx) < 6) return undefined; return coatC(x, y2, z); }); } }
  if (o.top === 8 || o.top === 10 || ex.has('collar')) { // sheepskin / fur collar
    const fur = cloth(o.top === 10 ? [150, 130, 100] : [216, 202, 172], { fur: true, s: 77 }); for (let y = topY - 4; y <= topY + 4; y++) { const w = SH - 2 + (y < topY ? 2 : 0), fz = front(Math.min(y, topY)) + 2; shell(cx - w - 1, y, tz0 - 2, cx + w + 1, y, fz, (x, y2, z) => z >= fz - 1 && Math.abs(x - cx) <= (y < topY ? 2 + (topY - y) : 4) ? undefined : (h3(x, y2, z, 78) < .15 && y > topY + 2 ? undefined : fur(x, y2, z))); }
    if (o.top === 8) for (const [a, c] of [AL, AR]) shell(a - 2, handY + 7, az0 - 2, c + 2, handY + 9, az1 + 2, fur); }
  if (o.top === 7) { // raider: dark vest, layered shoulder plates with studs and spikes, tassets
    const plate = (x, y, z) => (x + y + z) % 6 === 0 ? [196, 194, 186] : metal([86, 84, 80], .35)(x, y, z);
    for (let y = hipY + 6; y <= topY - 4; y++) { const w = hw(y); box(cx - w + 2, y, front(y) + 1, cx + w - 2, y, front(y) + 1, (x, y2, z) => Math.abs(x - cx) <= 1 ? undefined : (y % 4 === 0 ? [40, 36, 34] : leather([62, 52, 46], 51)(x, y2, z))); }
    for (const [a, c] of [AL, AR]) { for (let k = 0; k < 3; k++) shell(a - 2 + k, topY - 2 - k * 3, az0 - 2, c + 2 - k, topY + 1 - k * 3, az1 + 2, plate); box(a - 1, topY + 2, az0 - 1, c + 1, topY + 2, az1 + 1, plate);
      for (let k = 0; k < 3; k++) { const sx = a < cx ? a - 2 : c + 2, s = a < cx ? -1 : 1; set(sx + s, topY - 1, az0 + 1 + k * 2, [180, 178, 170]); set(sx + 2 * s, topY, az0 + 1 + k * 2, [200, 198, 190]); } }
    for (const s of [-1, 1]) for (let y = hipY - 12; y <= hipY - 1; y++) { const z = tz1 + 2 - ((hipY - y) >> 3); box(Math.min(cx + s * 3, cx + s * (HIPW + 2)), y, z, Math.max(cx + s * 3, cx + s * (HIPW + 2)), y, z, (x, y2, z2) => { if (h3(x, 0, 0, 52) * 6 + hipY - 12 > y) return undefined; return (y2 % 4 === 0) ? leather(DLEATHER)(x, y2, z2) : plate(x, y2, z2); }); }
    for (const s of [-1, 1]) for (let y = hipY - 10; y <= hipY - 1; y++) { const x = s < 0 ? cx - HIPW - 2 : cx + HIPW + 2; box(x, y, cz - 4, x, y, cz + 4, (x2, y2, z) => h3(x2, y2, z, 53) < .12 ? undefined : plate(x2, y2, z)); }
  }
  // ---------- vests and armour (over the clothes) ----------
  if (o.vest) { const V = o.vest, vz = OT; const VC = { 1: cloth([92, 96, 62], { s: 111 }), 2: cloth([150, 130, 96], { s: 112 }), 3: metal([120, 116, 108], .4), 4: (x, y, z) => ((x + z + y) >> 2) % 2 ? mul([188, 40, 34], .9 + h3(x, y, z) * .15) : mul([220, 214, 200], .9 + h3(x, y, z) * .1), 5: (x, y, z) => mul([38, 38, 38], y % 3 === 0 ? .7 : 1 + h3(x, y, z) * .15), 6: (x, y, z) => (x + y + z) % 2 ? [126, 126, 122] : [84, 84, 82] }[V];
    for (let y = hipY + 1; y <= topY - 2; y++) { const w = hw(y) + vz - (V === 6 ? 0 : 1); shell(cx - w, y, tz0 - vz, cx + w, y, front(y) + vz, (x, y2, z) => V === 1 && y2 % 3 === 0 && z === front(y) + vz ? mul(VC(x, y2, z), .72) : VC(x, y2, z)); }
    for (const sgn of [-1, 1]) for (let y = topY - 1; y <= topY + 1; y++) box(Math.min(cx + sgn * 4, cx + sgn * 8), y, tz0 - vz, Math.max(cx + sgn * 4, cx + sgn * 8), y, front(topY) + vz, VC);
    const fz = front(hipY + 10) + vz + 1;
    if (V === 1 || V === 3 || V === 4) box(cx - 6, hipY + 9, fz, cx + 6, topY - 4, fz, (x, y, z) => (x === cx - 6 || x === cx + 6 || y === topY - 4) && V === 3 ? [170, 166, 156] : VC(x, y, z));
    if (V === 3) for (const [x, y] of [[cx - 5, topY - 5], [cx + 5, topY - 5], [cx - 5, hipY + 10], [cx + 5, hipY + 10]]) set(x, y, fz + 1, [200, 196, 186]);
    if (V === 1 || V === 2) for (let k = -1; k <= 1; k++) pouch(cx + k * 5 - 2, hipY + 2, front(hipY + 4) + vz + 1, 5, 7, 2, V === 1 ? cloth([86, 90, 58], { s: 113 }) : cloth([140, 120, 88], { s: 114 }));
    if (V === 2) box(cx - 2, topY - 9, fz, cx + 2, topY - 5, fz, (x, y) => x === cx || y === topY - 7 ? RED : CREAM);
    if (V === 5) for (let y = hipY + 2; y <= topY - 3; y += 6) for (const sgn of [-1, 1]) box(Math.min(cx + sgn * 2, cx + sgn * 8), y, fz, Math.max(cx + sgn * 2, cx + sgn * 8), y + 4, fz, (x, y2, z) => (x + y2) % 2 ? [30, 30, 30] : [54, 54, 52]);
    OT += 1 + (V === 1 || V === 3 || V === 4 ? 1 : 0); }
  if (ex.has('elbows')) for (const [a, c] of [AL, AR]) shell(a - 2, topY - 18, az0 - 2, c + 2, topY - 14, az1 + 2, (x, y, z) => mul([60, 58, 52], .85 + h3(x, y, z) * .2));
  // ---------- belt ----------
  const beltC = leather([84, 58, 38], 25); for (let y = hipY - 1; y <= hipY + 1; y++) { const w = HIPW + 1; shell(cx - w, y, tz0 - 1, cx + w, y, front(hipY) + 1, beltC); }
  box(cx - 2, hipY - 2, front(hipY) + 2, cx + 2, hipY + 2, front(hipY) + 2, (x, y) => (Math.abs(x - cx) === 2 || Math.abs(y - hipY) === 2) ? metal(METAL, .1)(x, y, 0) : undefined);
  if (o.belt === 1 || o.side === 5) { // tool belt: pouches with tools sticking out
    for (const s of [-1, 1]) { const x0 = s < 0 ? cx - HIPW - 3 : cx + HIPW - 2; pouch(x0, hipY - 9, cz + 1, 5, 9, 4, leather(LEATHER, 26)); }
    box(cx - HIPW - 2, hipY - 2, cz + 2, cx - HIPW - 2, hipY + 5, cz + 2, metal(METAL, 0)); box(cx - HIPW - 3, hipY + 5, cz + 1, cx - HIPW - 1, hipY + 7, cz + 3, (x, y, z) => (y === hipY + 6 && x === cx - HIPW - 2) ? undefined : metal(METAL, 0)(x, y, z));
    box(cx + HIPW, hipY - 1, cz + 3, cx + HIPW, hipY + 4, cz + 3, [176, 40, 32]); box(cx + HIPW + 1, hipY - 1, cz + 3, cx + HIPW + 1, hipY + 2, cz + 3, [176, 40, 32]); }
  if (o.side === 5) box(cx + 4, hipY - 18, front(hipY) + 2, cx + 9, hipY, front(hipY) + 2, (x, y, z) => { const j = Math.floor(h3(x, 0, 0, 37) * 4); if (y < hipY - 18 + j) return undefined; const p = (x + y) % 4 === 0 || h3(x, y, z, 38) < .12; return p ? [176, 60, 50] : mul(CREAM, .9 + h3(x, y, z) * .12); });
  if (o.belt === 2 || ex.has('shells')) { const y0 = o.belt === 2 ? hipY - 3 : hipY - 6, fz = front(hipY) + 2; box(cx - HIPW, y0 + 1, fz - 1, cx + HIPW, y0 + 2, fz - 1, leather(DLEATHER)); for (let x = cx - HIPW; x <= cx + HIPW; x++) if (Math.abs(x - cx) > 3) { box(x, y0, fz, x, y0 + 3, fz, x % 2 ? [168, 36, 30] : [186, 48, 38]); set(x, y0, fz, BRASS); } }
  if (o.belt === 3) for (const [x0, z0] of [[cx - HIPW - 3, cz - 2], [cx + HIPW - 1, cz - 2], [cx - HIPW + 1, front(hipY) + 2], [cx + HIPW - 5, front(hipY) + 2]]) pouch(x0, hipY - 6, z0, 5, 7, z0 > cz ? 3 : 5, cloth(mix(WEB, top, .3), { s: 27 }));
  if (o.belt === 4) { // second belt slung low + holster
    for (let x = cx - HIPW - 2; x <= cx + HIPW + 2; x++) { const y = hipY - 4 + Math.round((x - cx) * .22); box(x, y, front(hipY) + 2, x, y + 1, front(hipY) + 2, beltC); box(x, y, tz0 - 2, x, y + 1, tz0 - 2, beltC); }
    box(cx + 3, hipY - 3, front(hipY) + 3, cx + 5, hipY - 1, front(hipY) + 3, (x, y) => (x === cx + 4 && y === hipY - 2) ? undefined : metal(METAL, .1)(x, y, 0));
    pouch(cx + HIPW + 1, hipY - 14, cz - 2, 3, 12, 6, leather(DLEATHER)); box(cx + HIPW + 1, hipY - 3, cz - 1, cx + HIPW + 2, hipY + 1, cz + 2, [56, 54, 52]); }
  // ---------- neck + head ----------
  box(cx - 3, topY + 1, cz - 3, cx + 3, topY + 3, cz + 3, skin);
  const hy0 = topY + 3, hy1 = hy0 + 14, hx0 = cx - 7, hx1 = cx + 7, hz0 = cz - 7, hz1 = cz + 7, F = hz1;
  box(hx0, hy0, hz0, hx1, hy1, hz1, (x, y, z) => { const ex_ = x === hx0 || x === hx1, ez = z === hz0 || z === hz1, ey = y === hy1; if (ex_ && ez) return undefined; if (y === hy0 && (ex_ || z === hz0)) return undefined; if (ey && (ex_ || ez)) return undefined; return skin(x, y, z); });
  const r = k => hy0 + k; // face rows
  const sk = k => mul(skinC, k);
  for (const x of [hx0 - 1, hx1 + 1]) { box(x, r(6), cz - 1, x, r(9), cz + 1, skin); set(x, r(7), cz, sk(.78)); set(x, r(8), cz, sk(.85)); } // ears
  for (let x = hx0 + 1; x < hx1; x++) set(x, r(0), F, sk(.9));
  for (const x of [hx0, hx1]) { clr(x, r(0), F - 1); clr(x, r(1), F - 1); for (let y = r(1); y <= r(6); y++) set(x, y, F - 1, sk(.88)); } for (const x of [hx0 + 1, hx1 - 1]) clr(x, r(0), F);
  for (const s2 of [-1, 1]) for (const k of [4, 5]) for (const yy of [r(4), r(5)]) set(cx + s2 * k, yy, F, mix(skinC, [206, 96, 84], .14));
  // mouth
  box(cx - 2, r(3), F, cx + 2, r(3), F, (x) => Math.abs(x - cx) === 2 ? sk(.8) : mix(skinC, [120, 54, 48], .45)); box(cx - 1, r(2), F, cx + 1, r(2), F, mix(skinC, [170, 96, 84], .22));
  // nose
  box(cx - 1, r(5), F + 1, cx + 1, r(7), F + 1, (x, y) => y === r(5) ? (x === cx ? sk(.9) : sk(.7)) : sk(y === r(7) ? 1.02 : .97)); set(cx, r(8), F + 1, sk(.98));
  for (const x of [cx - 2, cx + 2]) set(x, r(5), F, sk(.86));
  // eyes: lid line, sclera, 2x2 iris with pupil + highlight
  for (const s of [-1, 1]) { const X = k => cx + s * k;
    box(Math.min(X(3), X(6)), r(10), F, Math.max(X(3), X(6)), r(10), F, [34, 26, 24]); if (fem) set(X(7), r(10), F, [34, 26, 24]);
    set(X(3), r(8), F, [226, 222, 214]); set(X(3), r(9), F, [214, 208, 200]); set(X(6), r(8), F, [220, 216, 208]); set(X(6), r(9), F, [206, 200, 192]);
    set(X(4), r(9), F, mul(eye, .55)); set(X(5), r(9), F, mul(eye, .8)); set(X(4), r(8), F, mul(eye, 1.05)); set(X(5), r(8), F, eye);
    set(s < 0 ? X(5) : X(4), r(9), F, [240, 240, 236]);
    set(X(3), r(7), F, [196, 188, 180]); set(X(6), r(7), F, [190, 182, 174]); set(X(4), r(7), F, mul(eye, .8)); set(X(5), r(7), F, mul(eye, .7));
    box(Math.min(X(3), X(6)), r(6), F, Math.max(X(3), X(6)), r(6), F, sk(o.face === 2 ? .74 : .9)); }
  // brows: thick, protruding, hair coloured
  const browC = mul(hc, o.hairCol >= 11 && o.hairCol <= 12 ? 1 : .85);
  for (const s of [-1, 1]) for (let k = 2; k <= 6; k++) { const x = cx + s * k, y = r(11) + (k === 6 && !fem ? -1 : 0); set(x, y, F + 1, mul(browC, .9 + h3(x, y, 0, 8) * .2)); if (!fem && k >= 3 && k <= 5) set(x, y + 1, F, mul(browC, .95)); }
  // face details
  const freck = (n, s) => { for (let i = 0; i < n; i++) { const x = cx + (h3(i, s, 0, 81) < .5 ? -1 : 1) * (2 + Math.floor(h3(i, s, 1, 81) * 5)), y = r(4 + Math.floor(h3(i, s, 2, 81) * 3)); if (Math.abs(x - cx) > 1) set(x, y, F, mix(skinC, [150, 84, 50], .38)); } };
  if (o.face === 1) freck(14, 1); if (fem && o.face !== 1) freck(4, 2);
  if (o.face === 3) { box(cx - 4, r(13), F, cx + 4, r(13), F, (x) => x % 2 ? sk(.88) : undefined); set(cx - 6, r(6), F, sk(.86)); set(cx + 6, r(6), F, sk(.86)); freck(5, 3); }
  const scarC = mix(skinC, [150, 60, 56], .55);
  if (o.face === 4) for (let i = 0; i < 6; i++) set(cx + 3 + (i >> 1), r(3 + i), F, scarC);
  if (o.face === 5) for (let i = 0; i < 6; i++) set(cx - 4 + (i % 2 ? 0 : 1), r(8 + i), i === 2 || i === 3 ? F + 1 : F, scarC);
  if (o.face === 6) { for (let i = 0; i < 7; i++) set(cx + 2 + (i >> 1), r(4 + i), F, scarC); for (let i = 0; i < 3; i++) set(cx + 2 + i, r(5 + i * 2), F + 1, mix(skinC, [60, 40, 36], .5)); set(cx - 5, r(12), F + 1, scarC); set(cx - 4, r(13), F, scarC); }
  if (o.face === 7) box(cx + 3, r(6), F, cx + 6, r(10), F, (x, y) => y === r(8) || y === r(9) ? undefined : mix(skinC, [96, 60, 110], .45));
  if (o.face === 8) box(cx - 3, r(6), F + 2, cx + 3, r(7), F + 2, (x, y, z) => (x === cx - 3 || x === cx + 3) ? undefined : mul(CREAM, .9 + h3(x, y, z) * .1));
  // ---------- beard ----------
  const beardC = (x, y, z) => { const a = mul(hc, .85 + h3(x, y, z, 12) * .3); a.h = 1; return a; };
  if (o.beard === 1) for (let y = r(0); y <= r(5); y++) for (let z = F - 7; z <= F; z++) for (let x = hx0; x <= hx1; x++) { if (!get(x, y, z)) continue; if (!(z === F || x === hx0 || x === hx1)) continue; if (z === F && y === r(3) && Math.abs(x - cx) <= 2) continue; if (z === F && y >= r(5) && Math.abs(x - cx) <= 1) continue; if (h3(x, y, z, 13) < .75) set(x, y, z, mix(skinC, hc, .5)); }
  const beardBody = (drop, thick) => { // jaw sides + front, chin drop, moustache, open mouth
    for (let y = r(0); y <= r(5); y++) for (let x = hx0; x <= hx1; x++) { if (y === r(3) && Math.abs(x - cx) <= 1) continue; if (y >= r(5) && Math.abs(x - cx) <= 2) continue; if (y === r(5) && Math.abs(x - cx) > 3 && Math.abs(x - cx) < 6) continue; if (y === r(2) && Math.abs(x - cx) <= 1) continue; set(x, y, F, beardC(x, y, F)); }
    for (const x of [hx0 - 1, hx1 + 1]) box(x, r(0), F - 7, x, r(5), F, (x2, y, z) => y > r(4) && z < F - 4 ? undefined : beardC(x2, y, z));
    for (let t = 1; t <= thick; t++) box(hx0 - 1 + t, r(0) - 1, F + t, hx1 + 1 - t, r(3), F + t, (x, y, z) => { if (y >= r(2) && Math.abs(x - cx) <= 1) return undefined; if (y === r(3) && Math.abs(x - cx) <= 2) return undefined; return beardC(x, y, z); });
    for (let y = r(0) - drop; y < r(0); y++) { const sh_ = Math.round((r(0) - y) * .6); box(hx0 + sh_, y, F - 6 + (r(0) - y), hx1 - sh_, y, F + thick, (x, y2, z) => h3(x, y2, z, 14) < (y === r(0) - drop ? .5 : .08) ? undefined : beardC(x, y2, z)); }
    for (let x = cx - 4; x <= cx + 4; x++) set(x, r(4), F + 1, beardC(x, r(4), F + 1)); set(cx - 4, r(3), F + 1, beardC(0, 1, 2)); set(cx + 4, r(3), F + 1, beardC(1, 1, 2)); };
  if (o.beard === 3) beardBody(1, 1); if (o.beard === 5) beardBody(3, 2); if (o.beard === 6) beardBody(7, 2);
  if (o.beard === 2) { box(cx - 2, r(-1), F, cx + 2, r(2), F + 1, (x, y, z) => (y === r(2) && Math.abs(x - cx) <= 1 && z === F) ? undefined : beardC(x, y, z)); for (let x = cx - 3; x <= cx + 3; x++) set(x, r(4), F + 1, beardC(x, 0, 0)); }
  if (o.beard === 4) { for (let x = cx - 4; x <= cx + 4; x++) set(x, r(4), F + 1, beardC(x, 0, 0)); set(cx - 4, r(3), F + 1, beardC(0, 2, 2)); set(cx + 4, r(3), F + 1, beardC(2, 2, 2)); set(cx - 4, r(2), F + 1, beardC(0, 3, 2)); set(cx + 4, r(2), F + 1, beardC(2, 3, 2)); }
  // ---------- hair ----------
  const H = o.hair, hat = o.hat, capLine = hat === 1 ? r(11) : hat === 2 || hat === 9 ? r(12) : hat === 3 || hat === 5 || hat === 6 ? r(13) : hat === 7 || hat === 11 || hat === 12 ? r(11) : hat === 8 ? r(9) : hat === 10 ? r(12) : 999;
  const hcol = (x, y, z) => { const t = h3(Math.floor(x / 2), y, Math.floor(z / 2), 2); const a = mul(hc, .72 + t * .42 + (y - hy0) * .006); a.h = 1; return a; };
  const hput = (x, y, z) => { if (y >= capLine) return; set(x, y, z, hcol(x, y, z)); };
  // cap of hair: thickness th around the top/back/sides, down to side/back lines, front hairline
  const hairCap = (th, sideTo, backTo, frontAt, lump = 0) => { for (let y = r(0); y <= hy1 + th; y++) for (let z = hz0 - th; z <= hz1 + 1; z++) for (let x = hx0 - th; x <= hx1 + th; x++) {
    const inHead = x >= hx0 && x <= hx1 && z >= hz0 && z <= hz1 && y <= hy1;
    if (inHead) { const g = get(x, y, z); if (!g || g.h) continue; if (z === hz1 && y >= frontAt) hput(x, y, z); else if ((x === hx0 || x === hx1) && y >= sideTo && (z < hz1 - 3 || y >= r(11))) hput(x, y, z); else if (z === hz0 && y >= backTo) hput(x, y, z); else if (y === hy1) hput(x, y, z); continue; }
    const dx = Math.max(hx0 - x, x - hx1, 0), dz = Math.max(hz0 - z, z - hz1, 0), dy = Math.max(y - hy1, 0), d = Math.max(dx, dz, dy); if (d > th) continue;
    if (z > hz1) { if (y < frontAt + 1) continue; } else if (z < hz0) { if (y < backTo) continue; } else if (y < sideTo) continue;
    if ((x < hx0 || x > hx1) && y < r(11) && z > hz1 - 5) continue; // keep ears/temples clear
    if (lump && vn(x, y, z, 55, 1.6) < lump) continue; if (d === th && h3(x, y, z, 56) < .3) continue; hput(x, y, z); } };
  const strand = (x, y, z, len) => { for (let i = 0; i < len; i++) hput(x, y - i, z); };
  const fringe = (y0, depth, jag) => { if (hat && hat !== 4) return; for (let x = hx0; x <= hx1; x++) { const n = Math.floor(h3(x, 0, 0, 57 + jag) * depth); for (let y = y0 - n; y <= hy1; y++) hput(x, y, hz1 + 1); } };
  const tufts = (n, hmax, s) => { for (let i = 0; i < n; i++) { const x = hx0 - 1 + Math.floor(h3(i, s, 0, 58) * 17), z = hz0 - 1 + Math.floor(h3(i, s, 1, 58) * 17), h = 1 + Math.floor(h3(i, s, 2, 58) * hmax); let t = hy1 + 1; while (t < hy1 + 6 && get(x, t, z)) t++; for (let k = 0; k < h; k++) { hput(x, t + k, z); if (k < h - 1 || h3(i, s, 4, 0) < .5) { hput(x + 1, t + k, z); hput(x, t + k, z + 1); } } } };
  if (H === 1) for (let y = r(9); y <= hy1; y++) for (let z = hz0; z <= hz1; z++) for (let x = hx0; x <= hx1; x++) { const g = get(x, y, z); if (!g || g.h) continue; const edge = x === hx0 || x === hx1 || z === hz0 || y === hy1 || (z === hz1 && y >= r(13)); if (!edge || (z === hz1 && y < r(13)) || ((x === hx0 || x === hx1) && y < r(10) && z > cz)) continue; if (y >= capLine) continue; const a = mix(skinC, hc, .55 + h3(x, y, z, 3) * .3); a.h = 1; set(x, y, z, a); }
  if (H === 2) { hairCap(1, r(8), r(5), r(13)); fringe(r(13), 2, 1); tufts(16, 2, 1); }
  if (H === 3) { hairCap(3, r(5), r(1), r(12), .28); fringe(r(12), 2, 2); for (const x of [hx0, hx0 + 1, hx1 - 1, hx1]) hput(x, r(11), hz1 + 1); tufts(40, 2, 2); for (let i = 0; i < 10; i++) { const x = i % 2 ? hx0 - 2 : hx1 + 2, z = hz0 + Math.floor(h3(i, 0, 0, 59) * 7); strand(x, r(6) + (i % 3), z, 3 + (i % 3)); } for (let i = 0; i < 8; i++) strand(hx0 + 1 + i * 2, r(1), hz0 - 2, 2 + (i % 3)); }
  if (H === 4 || H === 11) { hairCap(2, r(4), r(0), r(12)); fringe(r(12), 3, 3); tufts(12, 2, 3);
    for (let x = hx0 - 2; x <= hx1 + 2; x++) for (let z = hz0 - 3; z <= hz1 - 2; z++) { const side = x <= hx0 - 1 || x >= hx1 + 1, back = z <= hz0 - 1; if (!side && !back) continue; if (side && back && h3(x, 0, z, 60) < .4) continue; if (H === 11 && (x + z) % 3 === 0) continue; const len = (H === 11 ? 16 : 12) + Math.floor(h3(x, 1, z, 60) * 6) - (z > hz1 - 5 ? 6 : 0); for (let y = r(8) - len; y <= r(8); y++) if (y > topY - 16) hput(x, y, z); } }
  if (H === 5) { hairCap(1, r(6), r(2), r(13)); fringe(r(13), 2, 4); for (let k = 0; k < 18; k++) { const y = r(10) - k, zz = hz0 - 2 - Math.min(2, k >> 2); box(cx - 1, y, zz, cx + (k > 12 ? 0 : 1), y, zz, hcol); } box(cx - 1, r(10), hz0 - 2, cx + 1, r(11), hz0 - 1, [60, 40, 30]); }
  if (H === 6 || H === 12) { if (H === 12) hairCap(3, r(4), r(2), r(11), .42); else { hairCap(1, r(6), r(3), r(13)); fringe(r(13), 2, 5); }
    const bz = hz0 + 2, by = hy1 + 3; for (let y = by - 4; y <= by + 4; y++) for (let z = bz - 5; z <= bz + 4; z++) for (let x = cx - 5; x <= cx + 5; x++) { const d = Math.hypot(x - cx, (y - by) * 1.1, z - bz); if (d < 4.6 + h3(x, y, z, 63) * 1.2) hput(x, y, z); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) strand(s < 0 ? hx0 - 1 : hx1 + 1, r(11) - i, hz1 - 1 - i, 5 + i * 2); if (by - 5 < capLine) box(cx - 3, by - 5, bz - 2, cx + 3, by - 5, bz + 2, H === 12 ? [130, 40, 34] : mul(hc, .6)); }
  if (H === 7) { hairCap(1, r(5), r(2), r(13)); fringe(r(12), 3, 6); tufts(8, 2, 7);
    let x = hx1 + 1, z = hz1 - 4, y = r(6); for (let k = 0; k < 9; k++) { const off = k % 2, X0 = x + off, Y0 = y; box(X0, Y0 - 3, z, X0 + 2, Y0, z + 2, (xx, yy, zz) => (yy === Y0 - 3 && (xx === X0 || xx === X0 + 2)) ? undefined : hcol(xx, yy, zz)); y -= 3; if (k === 1) { x += 1; z += 2; } }
    box(x, y - 1, z, x + 2, y, z + 2, [60, 46, 36]); box(x, y - 4, z, x + 2, y - 2, z + 2, (xx, yy, zz) => h3(xx, yy, zz) < .3 ? undefined : hcol(xx, yy, zz)); }
  if (H === 8) { hairCap(3, r(4), r(1), r(11), .4); for (let i = 0; i < 14; i++) { const x = hx0 + Math.floor(h3(i, 0, 0, 64) * 15); hput(x, r(11) - (i % 3), hz1 + 1); } }
  if (H === 9) { hairCap(2, r(5), r(1), r(12), .2); tufts(24, 2, 9);
    for (let y = r(4); y <= hy1 + 2; y++) for (let z = hz0 - 2; z <= hz1 + 1; z++) for (let x = cx + 1; x <= hx1 + 2; x++) { const g = get(x, y, z); if (g && g.h) { if (x > hx1) clr(x, y, z); else if (x === hx1) { const a = mix(skinC, hc, .3); a.h = 1; set(x, y, z, a); } } }
    for (let x = hx0 - 2; x <= cx; x++) for (let z = hz0 - 2; z <= hz1 - 3; z++) { if (x > hx0 - 1 && z > hz0 - 1) continue; const len = 16 + Math.floor(h3(x, 2, z, 66) * 8); for (let y = r(6) - len; y <= r(6); y++) if (y > topY - 18) hput(x, y, z); }
    for (let x = hx0; x <= cx; x++) { const n = 1 + Math.floor((cx - x) / 2.5); for (let y = hy1 - n; y <= hy1; y++) hput(x, y, hz1 + 1); } for (let x = hx0 - 1; x <= cx + 2; x++) for (let k = 0; k < 2; k++) hput(x, hy1 + 1 + k, hz1 - 1 - (x & 1)); }
  if (H === 10) { for (let y = hy1; y <= hy1 + 5; y++) for (let z = hz0; z <= hz1; z++) for (let x = cx - 2; x <= cx + 2; x++) { const ht = hy1 + 2 + Math.floor(h3(Math.floor(z / 2), 0, 0, 67) * 4); if (y <= ht) hput(x, y, z); } for (let y = r(8); y <= hy1; y++) for (const x of [hx0, hx1]) for (let z = hz0; z < hz1 - 2; z++) { const a = mix(skinC, hc, .35); a.h = 1; set(x, y, z, a); } }
  // ---------- hats ----------
  const hatAt = (x, y, z) => mul(hatC, .86 + vn(x, y, z, 6, 3) * .2 + h3(x, y, z, 6) * .08);
  if (hat === 1 || hat === 8) { // beanie: ribbed, folded cuff, slouch
    for (let y = r(11); y <= hy1 + 4; y++) { const shk = Math.max(0, y - hy1 - 1); for (let z = hz0 - 1 + shk; z <= hz1 + 1 - shk; z++) for (let x = hx0 - 1 + shk; x <= hx1 + 1 - shk; x++) { const ins = x > hx0 - 1 + shk && x < hx1 + 1 - shk && z > hz0 - 1 + shk && z < hz1 + 1 - shk && y < hy1 + 4; if (ins && y <= hy1) continue; if (y === hy1 + 4 && (x + z) % 3 === 0) continue;
      const cuff = y <= r(13); set(x, y, z, cuff ? mul(hatAt(x, y, z), ((x + z) % 2 ? 1.05 : .92) * 1.08) : mul(hatAt(x, y, z), (x + z) % 2 ? 1 : .88)); } }
    if (hat === 8) for (const x of [hx0 - 2, hx1 + 2]) box(x, r(4), hz0, x, r(11), hz1 - 3, cloth([150, 126, 96], { fur: true, s: 70 })); }
  if (hat === 2 || hat === 9) { // cap with a brim (front or back)
    for (let y = r(12); y <= hy1 + 2; y++) { const shk = Math.max(0, y - hy1); for (let z = hz0 - 1 + shk; z <= hz1 + 1 - shk; z++) for (let x = hx0 - 1 + shk; x <= hx1 + 1 - shk; x++) { const ins = x > hx0 - 1 + shk && x < hx1 + 1 - shk && z > hz0 - 1 + shk && z < hz1 + 1 - shk && y < hy1 + 2; if (ins && y <= hy1) continue; set(x, y, z, x === cx ? mul(hatAt(x, y, z), .85) : hatAt(x, y, z)); } }
    const bz0 = hat === 2 ? hz1 + 2 : hz0 - 7, bz1 = hat === 2 ? hz1 + 7 : hz0 - 2; box(cx - 6, r(12), bz0, cx + 6, r(12), bz1, (x, y, z) => { const e = hat === 2 ? z - bz0 : bz1 - z; if (Math.abs(x - cx) > 6 - (e >> 1)) return undefined; return mul(hatAt(x, y, z), .8); });
    if (hat === 2) box(cx - 3, r(13), hz1 + 2, cx + 3, r(15), hz1 + 2, (x, y) => (Math.abs(x - cx) === 3 || y === r(13) || y === r(15)) ? mul(hatC, .65) : [150, 60, 46]); }
  if (hat === 3 || hat === 5 || hat === 6) { // cowboy / boonie: brim, crown with pinch, band
    const R = hat === 6 ? [10, 10] : [17, 14], by = r(13);
    for (let z = cz - R[1]; z <= cz + R[1]; z++) for (let x = cx - R[0]; x <= cx + R[0]; x++) { const d = ((x - cx) / R[0]) ** 2 + ((z - cz) / R[1]) ** 2; if (d > 1) continue; const curl = hat === 6 ? (d > .7 ? -1 : 0) : (d > .62 && Math.abs(x - cx) > R[0] * .62 ? 1 + (d > .85 ? 1 : 0) : 0); set(x, by + curl, z, mul(hatAt(x, by, z), d > .8 ? .9 : 1)); if (curl === 2) set(x, by + 1, z, hatAt(x, by + 1, z)); }
    const ch = hat === 6 ? 5 : 10; for (let y = by + 1; y <= by + ch; y++) for (let z = hz0 - 1; z <= hz1 + 1; z++) for (let x = hx0 - 1; x <= hx1 + 1; x++) { const edgeX = x === hx0 - 1 || x === hx1 + 1, edgeZ = z === hz0 - 1 || z === hz1 + 1; if (edgeX && edgeZ) continue; const topR = y === by + ch; if (!edgeX && !edgeZ && !topR) continue; if (topR && hat !== 6 && Math.abs(x - cx) <= 1 && z > hz0) { set(x, y - 1, z, mul(hatAt(x, y, z), .8)); continue; }
      set(x, y, z, y <= by + 2 && hat !== 6 ? mul(hatC, .45) : hatAt(x, y, z)); }
    if (ex.has('star') && hat === 3) box(cx - 1, by + 3, hz1 + 2, cx + 1, by + 5, hz1 + 2, (x, y) => (x === cx || y === by + 4) ? [222, 188, 84] : undefined); }
  if (hat === 7 || hat === 11 || hat === 12) { const hC = hat === 7 ? metal([84, 92, 64], .1) : hat === 11 ? (x, y, z) => mul([40, 44, 56], .9 + h3(x, y, z) * .15) : (x, y, z) => ((x + z) % 5 === 0 && y > hy1 ? [30, 30, 30] : hatAt(x, y, z)); for (let y = r(hat === 12 ? 11 : 10); y <= hy1 + 4; y++) { const shk = Math.max(0, y - hy1 - 1); for (let z = hz0 - 2 + shk; z <= hz1 + 2 - shk; z++) for (let x = hx0 - 2 + shk; x <= hx1 + 2 - shk; x++) { const ins = x > hx0 - 2 + shk && x < hx1 + 2 - shk && z > hz0 - 2 + shk && z < hz1 + 2 - shk && y < hy1 + 4; if (ins) continue; if (z > hz1 && y < r(12)) continue; set(x, y, z, hC(x, y, z)); } } for (const x of [hx0 - 1, hx1 + 1]) box(x, r(1), cz + 2, x, r(10), cz + 2, DLEATHER); if (hat === 11) box(hx0 - 1, r(1), F + 2, hx1 + 1, r(11), F + 3, (x, y, z) => z === F + 3 ? [150, 170, 180, 1] : (y === r(11) || x === hx0 - 1 || x === hx1 + 1) ? [30, 32, 40] : undefined); }
  if (hat === 10) { const bC = cloth(neckC, { s: 91, plaid: mul(neckC, .5) }); for (let y = r(12); y <= hy1 + 1; y++) for (let z = hz0 - 1; z <= hz1 + 1; z++) for (let x = hx0 - 1; x <= hx1 + 1; x++) { const ins = x > hx0 - 1 && x < hx1 + 1 && z > hz0 - 1 && z < hz1 + 1; if (ins && y <= hy1) continue; set(x, y, z, bC(x, y, z)); } box(cx - 1, r(9), hz0 - 3, cx + 1, r(12), hz0 - 2, mul(neckC, .8)); }
  if (hat === 4 || hat === 5) { // goggles: strap round the head, two framed lenses
    const gy = hat === 5 ? r(16) : r(13), lz = hz1 + 2, strap = [44, 38, 32]; for (let z = hz0 - 1; z <= hz1 + 1; z++) for (const x of [hx0 - 1, hx1 + 1]) { set(x, gy, z, strap); set(x, gy + 1, z, strap); } for (let x = hx0 - 1; x <= hx1 + 1; x++) { set(x, gy, hz0 - 1, strap); set(x, gy + 1, hz0 - 1, strap); }
    for (const s of [-1, 1]) { const x0 = cx + s * 2, x1 = cx + s * 6; box(Math.min(x0, x1), gy - 1, lz - 1, Math.max(x0, x1), gy + 2, lz, (x, y, z) => { const e = x === x0 || x === x1 || y === gy - 1 || y === gy + 2; return e ? metal([150, 148, 140], .25)(x, y, z) : z === lz ? [104, 124, 118, 1] : [40, 40, 38]; }); }
    box(cx - 1, gy, lz - 1, cx + 1, gy + 1, lz - 1, DMETAL); }
  // ---------- face gear ----------
  if (o.mask === 1) box(hx0 - 1, r(-3), hz0 + 4, hx1 + 1, r(6), F + 1, (x, y, z) => { if (x >= hx0 && x <= hx1 && z <= F && y >= r(0)) return undefined; if (y < r(0) && Math.abs(x - cx) > 3 + (y - r(-3)) * 2) return undefined; return cloth(neckC, { s: 92, plaid: mul(neckC, .55) })(x, y, z); });
  if (o.mask === 2 || o.mask === 3) { const rub = (x, y, z) => mul([40, 40, 40], .9 + h3(x, y, z) * .2); box(cx - 6, r(1), F + 1, cx + 6, r(o.mask === 2 ? 12 : 7), F + 1, rub); if (o.mask === 2) for (const s of [-1, 1]) box(Math.min(cx + s * 2, cx + s * 5), r(8), F + 2, Math.max(cx + s * 2, cx + s * 5), r(10), F + 2, (x, y) => (x === cx + s * 2 || x === cx + s * 5) ? rub(x, y, 0) : [96, 120, 110, 1]); box(cx - 2, r(1), F + 2, cx + 2, r(5), F + 4, (x, y, z) => z === F + 4 && (x + y) % 2 ? [80, 80, 76] : metal([96, 100, 80], .2)(x, y, z)); }
  if (o.mask === 4) for (let y = r(0); y <= hy1; y++) for (let z = hz0; z <= hz1; z++) for (let x = hx0; x <= hx1; x++) { const g = get(x, y, z); if (!g) continue; if (z === F && y >= r(7) && y <= r(10) && Math.abs(x - cx) >= 2 && Math.abs(x - cx) <= 6) continue; if (x === hx0 || x === hx1 || z === hz0 || z === hz1 || y === hy1) set(x, y, z, cloth([40, 38, 36], { knit: true, s: 93 })(x, y, z)); }
  if (o.mask === 5) box(cx - 6, r(0), F + 1, cx + 6, r(6), F + 1, (x, y) => { const d = Math.abs(x - cx); if ((y === r(2) || y === r(3)) && d <= 4) return x % 2 ? [230, 226, 214] : [30, 28, 26]; if (y === r(5) && d >= 2 && d <= 4) return [30, 28, 26]; return y > r(3) && d <= 1 ? [30, 28, 26] : [216, 210, 196]; });
  if (o.glasses) { const G2 = o.glasses, frame = G2 === 3 ? [40, 38, 34] : [30, 28, 28];
    if (G2 === 3) { box(cx - 7, r(7), F + 1, cx + 7, r(10), F + 2, (x, y, z) => (y === r(7) || y === r(10) || Math.abs(x - cx) === 7) ? frame : z === F + 2 ? [232, 150, 40, 1] : [60, 40, 20]); for (let z = hz0 - 1; z <= F; z++) for (const x of [hx0 - 1, hx1 + 1]) { set(x, r(8), z, frame); set(x, r(9), z, frame); } }
    else { for (const sgn of [-1, 1]) box(Math.min(cx + sgn * 2, cx + sgn * 7), r(6), F + 1, Math.max(cx + sgn * 2, cx + sgn * 7), r(10), F + 1, (x, y) => { const e = y === r(6) || y === r(10) || x === cx + sgn * 2 || x === cx + sgn * 7; return e ? frame : G2 === 2 ? [24, 24, 28] : undefined; }); set(cx, r(9), F + 1, frame); set(cx - 1, r(9), F + 1, frame); set(cx + 1, r(9), F + 1, frame); for (const x of [hx0 - 1, hx1 + 1]) box(x, r(9), cz, x, r(9), F, frame); } }
  // ---------- neckwear ----------
  if (o.neck === 1) { const bC = cloth(neckC, { s: 94, plaid: mul(neckC, .55) }); for (let y = topY - 1; y <= topY + 3; y++) shell(cx - 5, y, cz - 5, cx + 5, y, cz + 5 + (y < topY + 2 ? 2 : 0), bC);
    for (let k = 0; k < 9; k++) { const w = Math.max(0, 4 - (k >> 1)), y = topY - 1 - k; box(cx - w, y, front(y) + 2, cx + w, y, front(y) + 2, bC); } }
  if (o.neck === 2) { const sC = cloth(neckC, { s: 96, knit: true }); for (let t = 0; t < 2; t++) for (let y = topY - 2; y <= topY + 2 + t; y++) shell(cx - 6 - t, y, cz - 6 - t, cx + 6 + t, y, cz + 6 + t + (y < topY + 1 ? 1 : 0), (x, y2, z) => h3(x, y2, z, 97) < .08 ? undefined : sC(x, y2, z));
    for (let y = topY - 14; y < topY - 2; y++) box(cx - 6, y, front(y) + 2, cx - 3, y, front(y) + 2, (x, y2, z) => y2 < topY - 12 && h3(x, 0, 0, 98) < .5 ? undefined : sC(x, y2, z)); }
  if (o.neck === 3) { const hC = cloth(o.top === 3 ? [120, 116, 110] : top, { s: 99 }); for (let y = topY - 1; y <= topY + 5; y++) { const w = y > topY + 2 ? 6 : 8; box(cx - w, y, cz - 9, cx + w, y, cz + 6, (x, y2, z) => { const inner = x > cx - w + 2 && x < cx + w - 2 && z > cz - 7; if (inner) return undefined; if (z > cz + 3 && Math.abs(x - cx) < 6) return undefined; return hC(x, y2, z); }); } box(cx - 6, topY + 2, cz - 11, cx + 6, topY + 7, cz - 9, hC); }
  // ---------- back: pack, bedroll, long guns ----------
  const packC = cloth(o.back === 3 ? [150, 130, 96] : [104, 96, 62], { s: 101 });
  if (o.back >= 1) { const pz1 = tz0 - 1, pz0 = tz0 - 9, py0 = hipY + 2, py1 = topY + 1;
    rbox(cx - 9, py0, pz0, cx + 9, py1, pz1, (x, y, z) => mul(packC(x, y, z), y === py1 ? 1.05 : 1));
    box(cx - 8, py1 - 9, pz0 - 1, cx + 8, py1, pz0 - 1, (x, y, z) => mul(packC(x, y, z), y === py1 - 9 ? .7 : .9)); // flap
    for (const s of [-1, 1]) { box(cx + s * 4, py1 - 12, pz0 - 2, cx + s * 4, py1 - 2, pz0 - 2, leather(DLEATHER)); box(cx + s * 4, py1 - 13, pz0 - 2, cx + s * 4, py1 - 12, pz0 - 2, metal(METAL)); }
    pouch(cx - 7, py0 + 1, pz0 - 3, 14, 8, 3, packC); for (const s of [-1, 1]) pouch(s < 0 ? cx - 12 : cx + 10, py0 + 2, pz0 + 1, 3, 11, 6, packC);
    if (o.back === 3) box(cx - 2, py0 + 3, pz0 - 4, cx + 2, py0 + 7, pz0 - 4, (x, y) => x === cx || y === py0 + 5 ? RED : CREAM);
    // shoulder straps down the front, chest strap with buckle
    const over = OT + (o.top === 9 ? 1 : 0);
    for (const s of [-1, 1]) { const x0 = cx + s * 6, xa = Math.min(x0, x0 + s), xb = Math.max(x0, x0 + s); for (let y = hipY + 6; y <= topY + 1; y++) { if (y > topY - 1) box(xa, y, tz0 - 1, xb, y, front(topY) + over, cloth(WEB, { s: 102 })); else box(xa, y, front(y) + over, xb, y, front(y) + over, cloth(WEB, { s: 102 })); }
      set(x0, hipY + 9, front(hipY + 9) + over + 1, metal(METAL)(0, 0, 0)); }
    for (let x = cx - 5; x <= cx + 5; x++) set(x, topY - 10, front(topY - 10) + over + 1, x === cx ? DMETAL : mul(WEB, .9)); }
  if (o.back === 2) { const ry = topY + 5, rz = tz0 - 5; for (let x = cx - 12; x <= cx + 12; x++) for (let y = ry - 4; y <= ry + 4; y++) for (let z = rz - 4; z <= rz + 4; z++) { const d = Math.hypot(y - ry, z - rz); if (d > 4.3) continue; if (Math.abs(x - cx) === 12) { set(x, y, z, Math.round(d) % 2 ? [130, 108, 74] : [88, 70, 48]); continue; } set(x, y, z, Math.abs(x - cx) === 7 ? leather(DLEATHER)(x, y, z) : mul([140, 116, 80], .85 + vn(x, y, z, 103, 2) * .25)); } }
  const gun = (x0, y0, z, len, dbl) => { for (let i = 0; i < len; i++) { const x = Math.round(x0 - i * .42), y = y0 + i; const c = i < 14 ? leather(WOOD, 104)(x, y, z) : i < 18 ? metal([70, 68, 66], .1)(x, y, z) : i < len * .72 ? leather(WOOD, 105)(x, y, z) : metal([64, 64, 66], .15)(x, y, z); box(x, y, z, x + 1, y, z + (i < 14 ? 1 : 0), c); if (dbl && i >= 18) set(x + 2, y, z, metal([60, 60, 62])(x, y, z)); if (i < 12) set(x + 2, y, z, mul(WOOD, .85)); } };
  const gz = o.back ? tz0 - 11 : tz0 - 2;
  if (o.weapon === 1 || o.weapon === 3) gun(cx + 14, hipY - 4, gz, 54, false);
  if (o.weapon === 2 || o.weapon === 3) gun(o.weapon === 3 ? cx + 10 : cx + 13, hipY + 2, gz - (o.weapon === 3 ? 2 : 0), 42, true);
  if (o.weapon && !o.back) for (let i = 0; i < 30; i++) { const x = cx + SH - 1 - Math.round(i * .78), y = hipY + 2 + i; if (y <= topY) set(x, y, front(y) + OT + 1, leather(DLEATHER)(x, y, 0)); }
  // ---------- side items ----------
  if (o.side === 1) { // lantern hanging from the left hip
    const lx = AL[0] - 4, ly = hipY - 22, lz = cz - 2; box(lx, ly, lz, lx + 5, ly + 9, lz + 5, (x, y, z) => { const ex_ = x === lx || x === lx + 5, ez = z === lz || z === lz + 5; if (y === ly || y === ly + 1) return metal([60, 54, 46], .3)(x, y, z); if (y >= ly + 8) return y === ly + 9 && (ex_ || ez) ? undefined : metal([56, 50, 44])(x, y, z); if (ex_ && ez) return [44, 40, 36]; if (ex_ || ez) return (x + z + y) % 4 === 0 ? [50, 44, 38] : [255, 190, 96, 2]; return [255, 214, 140, 2]; });
    for (let k = 0; k < 3; k++) set(lx + 2, ly + 10 + k, lz + 2, DMETAL); box(lx + 2, ly + 13, lz + 2, AL[0] - 1, ly + 13, lz + 2, DMETAL); }
  const bag = (med) => { const c = med ? cloth([206, 196, 176], { s: 106 }) : leather([120, 82, 50], 107), x0 = AR[1] + 1; box(x0, hipY - 14, cz - 4, x0 + 4, hipY - 2, cz + 6, (x, y, z) => { if ((y === hipY - 14 || y === hipY - 2) && (z === cz - 4 || z === cz + 6)) return undefined; if (y >= hipY - 6 && x === x0 + 4) return mul(P(c, x, y, z), .8); return P(c, x, y, z); });
    if (med) { box(x0 + 5, hipY - 12, cz + 1, x0 + 5, hipY - 7, cz + 1, RED); box(x0 + 5, hipY - 10, cz - 1, x0 + 5, hipY - 9, cz + 3, RED); } else box(x0 + 5, hipY - 7, cz - 1, x0 + 5, hipY - 5, cz + 3, (x, y, z) => (z === cz - 1 || z === cz + 3) ? metal(METAL)(x, y, z) : undefined);
    for (let i = 0; i < 34; i++) { const x = cx - SH + 1 + Math.round(i * .72), y = topY - i; if (y > hipY - 2) set(x, y, front(Math.max(y, hipY)) + OT + (o.back ? 1 : 0), leather([90, 62, 40])(x, y, 0)); } };
  if (o.side === 2) bag(false); if (o.side === 3) bag(true);
  if (o.side === 4) { const x0 = AR[0] + 2, z0 = az1 + 2; box(x0, handY - 22, z0 - 4, x0 + 1, handY + 4, z0 - 3, leather(WOOD, 108)); box(x0 - 1, handY - 22, z0 - 4, x0 + 2, handY - 20, z0 - 3, [130, 40, 34]);
    box(x0 - 1, handY - 26, z0 - 6, x0 + 2, handY - 22, z0 + 3, (x, y, z) => z === z0 + 3 ? [196, 196, 190] : z >= z0 + 1 && y === handY - 26 ? undefined : metal([120, 118, 112], .3)(x, y, z)); }
  // ---------- extras ----------
  const chestZ = y => front(y) + OT;
  if (ex.has('star')) { const x0 = cx - 7, y0 = topY - 12; for (const [dx, dy] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -2], [-1, -2], [0, 2]]) set(x0 + dx, y0 + dy, chestZ(y0) + 1, dx === 0 && dy === 0 ? [240, 210, 110] : [214, 178, 76]); }
  if (ex.has('radio')) { const x0 = cx + SH - 4, y0 = topY - 8, z0 = chestZ(y0); box(x0, y0, z0 + 1, x0 + 3, y0 + 6, z0 + 2, (x, y, z) => y === y0 + 4 && z === z0 + 2 ? [60, 60, 60] : [34, 34, 36]); box(x0 + 3, y0 + 7, z0 + 1, x0 + 3, y0 + 13, z0 + 1, [24, 24, 24]); set(x0 + 1, y0 + 2, z0 + 3, [90, 180, 90]); }
  if (ex.has('steth')) { const sc = [56, 58, 64]; for (let y = topY - 14; y <= topY + 1; y++) { set(cx - 4, y, chestZ(y) + 1, sc); set(cx + 4, y, chestZ(y) + 1, sc); } box(cx - 4, topY - 14, chestZ(topY - 14) + 1, cx - 2, topY - 14, chestZ(topY - 14) + 1, sc); box(cx - 3, topY - 17, chestZ(topY - 16) + 1, cx - 1, topY - 15, chestZ(topY - 16) + 2, metal([170, 170, 168], 0)); box(cx + 4, topY - 15, chestZ(topY - 15) + 1, cx + 5, topY - 14, chestZ(topY - 15) + 2, metal([170, 170, 168], 0)); }
  if (ex.has('armband')) { const [a, c] = AL, m = (az0 + az1) >> 1; shell(a - 2, topY - 12, az0 - 2, c + 1, topY - 7, az1 + 2, (x, y, z) => x === a - 2 && ((z === m && y > topY - 12 && y < topY - 7) || ((y === topY - 10 || y === topY - 9) && Math.abs(z - m) <= 2)) ? RED : mul(CREAM, .92 + h3(x, y, z) * .1)); }
  if (ex.has('dogtag')) { for (let k = 0; k < 7; k++) { set(cx - 3 + (k >> 1), topY - k, chestZ(topY - k), [170, 170, 164]); set(cx + 3 - (k >> 1), topY - k, chestZ(topY - k), [170, 170, 164]); } box(cx - 1, topY - 10, chestZ(topY - 9) + 1, cx, topY - 8, chestZ(topY - 9) + 1, [196, 196, 190]); }
  // ---------- pose: arms crossed over the chest ----------
  if (o.pose === 1) { const E = topY - 16, fz = front(E) + OT + 1, foreC = (a, c) => { const smp = get(a + 1, E + 1, az1) || skinC; return smp.cl ? (x, y, z) => mul(smp, .9 + h3(x, y, z, 205) * .14) : skin; };
    const fl = foreC(AL[0], AL[1]), fr = foreC(AR[0], AR[1]);
    rbox(AL[0], E - 1, az0, AL[1], E + 3, fz + 4, fl); box(AL[0], E - 1, fz, cx + 5, E + 3, fz + 4, fl); rbox(cx + 5, E - 1, fz, cx + 9, E + 3, fz + 3, skin);
    rbox(AR[0], E + 2, az0, AR[1], E + 6, fz + 5, fr); box(cx - 5, E + 2, fz + 1, AR[1], E + 6, fz + 5, fr); rbox(cx - 9, E + 2, fz + 1, cx - 5, E + 6, fz + 4, skin);
    if (o.gloves) { const gC = leather([58, 46, 38], 9); box(cx + 4, E - 1, fz, cx + 6, E + 3, fz + 4, gC); box(cx - 6, E + 2, fz + 1, cx - 4, E + 6, fz + 5, gC); } }
  if (o.top === 7) for (let i = 0; i < 30; i++) { const x = cx - SH + 1 + Math.round(i * .72), y = topY - 1 - i; if (y <= hipY + 1) break; const z = front(y) + 2; set(x, y, z, leather(DLEATHER)(x, y, z)); set(x + 1, y, z, leather(DLEATHER)(x, y, z)); if (i % 2 === 0 && i > 2) { set(x, y, z + 1, i % 4 ? [168, 36, 30] : [186, 48, 38]); set(x + 1, y + 1, z + 1, BRASS); } }
  // ---------- bulk: cloth bulges outward in soft lumps (puffy, layered look) ----------
  { const add = []; for (let y = 16; y <= topY + 1; y++) for (let z = 1; z < NZ - 1; z++) for (let x = 1; x < NX - 1; x++) { const c = G[id(x, y, z)]; if (!c || !c.cl || c.h) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (G[id(x + dx, y, z + dz)]) continue; const cell = h3(Math.floor(y / 4), Math.floor((dx ? z : x) / 4), dx * 3 + dz + (dx ? x : z) * 7, 203); if (cell > .62) add.push([x + dx, y, z + dz, mul(c, cell > .86 ? 1.1 : .9)]); } }
    for (const [x, y, z, c] of add) if (!G[id(x, y, z)]) { c.cl = 1; G[id(x, y, z)] = c; } }
  // ---------- weathering ----------
  const wear = o.wear ?? 1;
  return voxMesh(NX, NY, NZ, 1 / 52, (x, y, z) => { const c = G[id(x, y, z)]; if (!c) return null; if (c[3]) return c; let k = c;
    if (wear > 0 && !c.h) { const d = vn(x, y, z, 77, 3); if (y < 34 && d < (.28 + (34 - y) * .022) * wear * .62) k = mix(k, [96, 76, 52], .3 + h3(x, y, z, 78) * .15); if (wear === 2 && y > 8 && y < topY && vn(x, y, z, 79, 2) > .86 && h3(x, y, z, 80) < .6) k = mix(k, [96, 28, 22], .55); if (h3(x, y, z, 81) < .03 * wear) k = mul(k, .82); }
    return k; }, NX / 104, 0, cz / 52);
}
