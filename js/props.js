// Voxel props: cars, doors, awnings, wall units, debris. Built from small voxel grids
// (10 cm for cars, 1/16 m for doors) so they read as detailed voxel models next to the 1 m world blocks.
import * as THREE from 'three';
import { wildModel, WILD_LOOKS } from './world/wildprops.js';
import { roadModel, ROAD_LOOKS } from './world/roadprops.js';
import { farmModel, FARM_LOOKS } from './world/farmprops.js';
import { lobbyModel, LOBBY_LOOKS } from './world/lobbyprops.js';
import { deptModel, DEPT_LOOKS } from './world/deptprops.js';
import { lifeModel, LIFE_LOOKS } from './world/lifeprops.js';
import { MSPECIES, MT_LOOKS } from './world/treegen.js';

// ---- tiny deterministic noise ----
const h3 = (x, y, z, s = 0) => { let h = (x * 374761393 + y * 1103515245 + z * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
function vn3(x, y, z, s) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = sm(x - xi), fy = sm(y - yi), fz = sm(z - zi); let r = 0;
  for (let k = 0; k < 8; k++) { const dx = k & 1, dy = k >> 1 & 1, dz = k >> 2 & 1; r += h3(xi + dx, yi + dy, zi + dz, s) * (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz); } return r; }
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const EXT = {}; // models other modules register (items.js adds the detailed radio)
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const lin = v => Math.pow(Math.max(0, Math.min(255, v)) / 255, 2.2);

// ---- materials: 0 paint/opaque, 1 glass, 2 lamp ----
export const MATS = [
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: .05 }),
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: 0, transparent: true, opacity: .5, depthWrite: false }),
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, emissive: 0x3a3020, emissiveIntensity: 1 }),
];

// ---- greedy-free voxel mesher with corner AO ----
// fn(x,y,z) -> null | [r,g,b] | [r,g,b,mat]. Returns BufferGeometry with groups per material.
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const AOK = [.5, .68, .85, 1];
export function voxGeo(nx, ny, nz, s, fn, ox = 0, oy = 0, oz = 0) {
  const N = nx * ny * nz, col = new Float32Array(N * 3), mat = new Int8Array(N).fill(-1);
  const id = (x, y, z) => (y * nz + z) * nx + x;
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const c = fn(x, y, z); if (!c) continue; const i = id(x, y, z); mat[i] = c[3] || 0; col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; }
  const at = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? -1 : mat[id(x, y, z)];
  const opq = (x, y, z) => { const m = at(x, y, z); return m === 0 || m === 2 ? 1 : 0; };
  const B = [{ p: [], n: [], c: [], i: [] }, { p: [], n: [], c: [], i: [] }, { p: [], n: [], c: [], i: [] }];
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const m = mat[id(x, y, z)]; if (m < 0) continue; const i3 = id(x, y, z) * 3;
    for (let f = 0; f < 6; f++) { const [dx, dy, dz] = DIRS[f]; const nm = at(x + dx, y + dy, z + dz);
      if (nm >= 0 && (nm !== 1 || m === 1)) continue; // neighbour hides this face (glass only hides glass)
      const T = B[m], base = T.p.length / 3, ax = f >> 1, u = (ax + 1) % 3, v = (ax + 2) % 3; const P = [x, y, z]; if (dx + dy + dz > 0) P[ax] += 1;
      const ao = [];
      for (const [cu, cv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const Q = [...P]; Q[u] += cu; Q[v] += cv; T.p.push(Q[0] * s - ox, Q[1] * s - oy, Q[2] * s - oz); T.n.push(dx, dy, dz);
        const A = [x + dx, y + dy, z + dz], du = cu ? 1 : -1, dv = cv ? 1 : -1; const a1 = [...A], a2 = [...A], a3 = [...A]; a1[u] += du; a2[v] += dv; a3[u] += du; a3[v] += dv;
        const s1 = opq(...a1), s2 = opq(...a2), cc = opq(...a3); const a = s1 && s2 ? 0 : 3 - (s1 + s2 + cc); ao.push(a); const k = m === 1 ? 1 : AOK[a];
        T.c.push(lin(col[i3]) * k, lin(col[i3 + 1]) * k, lin(col[i3 + 2]) * k); }
      const q = ao[0] + ao[2] < ao[1] + ao[3] ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3]; const tri = dx + dy + dz > 0 ? q : [q[0], q[2], q[1], q[3], q[5], q[4]]; // outward winding
      for (const t of tri) T.i.push(base + t); } }
  const g = new THREE.BufferGeometry(), p = [], n = [], c = [], idx = []; let off = 0;
  B.forEach((T, mi) => { const start = idx.length; for (const t of T.i) idx.push(t + off); for (const v of T.p) p.push(v); for (const v of T.n) n.push(v); for (const v of T.c) c.push(v); off += T.p.length / 3; if (T.i.length) g.addGroup(start, T.i.length, mi); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx);
  g.computeBoundingSphere(); return g;
}
export const voxMesh = (...a) => { const m = new THREE.Mesh(voxGeo(...a), MATS); m.castShadow = true; m.receiveShadow = true; return m; };

// ---- weathering helpers ----
const RUST = [[112, 58, 34], [142, 82, 42], [88, 48, 30]], DIRT = [70, 60, 46], MOSS = [78, 88, 44], LEAF = [110, 84, 46];
function weather(c, x, y, z, seed, o) { // o: {rust 0..1, dirtY, fade}
  const j = .94 + h3(x, y, z, seed) * .12; let r = mul(c, j);
  if (o.fade && o.top) r = mix(r, [205, 198, 182], o.fade);
  if (o.dirtY !== undefined && y < o.dirtY) r = mix(r, DIRT, (1 - y / o.dirtY) * .55);
  const n = vn3(x * .35, y * .35, z * .35, seed) * .7 + h3(x, y, z, seed + 5) * .3; const th = 1 - (o.rust || 0) * (o.lowRust && y < o.lowRust ? 1.7 : 1) * .3;
  if (n > th) r = mul(RUST[Math.floor(h3(x, z, y, seed + 2) * 3)], .9 + h3(z, x, y) * .2);
  return r;
}

// ================= CARS =================
const PAINTS = { teal: [92, 122, 116], mustard: [154, 124, 68], red: [126, 58, 48], navy: [62, 72, 92], cream: [184, 172, 146], olive: [96, 100, 70], brown: [104, 74, 52] };
export const CAR_SCALE = 1.5; // world scale: player is 1.75 m, blocks are 1 m; cars read right at 1.5x real size
export function carModel(kind, seed) {
  const r = (k) => h3(seed * 13 + k * 101, k, seed, 7);
  const S = .1, NX = 20, NY = 17, NZ = 48; // grid: x across (body 1..18), y up, z along (front = +z)
  const pk = kind === 'pickup', pol = kind === 'police', wag = kind === 'wagon', burnt = kind === 'burnt';
  const names = Object.keys(PAINTS); const paint = pol ? [196, 194, 186] : pk ? [PAINTS.red, PAINTS.brown, PAINTS.olive][Math.floor(r(1) * 3)] : PAINTS[names[Math.floor(r(1) * names.length)]];
  const lift = pk ? 1 : 0, wr = pk ? 3.6 : 3.3, wy = wr + .1; const wheelsZ = pk ? [10, 37] : [10, 36];
  const bodyTop = 7 + lift, z0 = 2, z1 = 44, roofY = 13 + lift;
  // cabin limits per height
  const cabR = y => pk ? 22 : wag ? 4 : 13 + Math.max(0, y - bodyTop - 2) * 1.2, cabF = y => (pk ? 33 : 32) - Math.max(0, y - bodyTop - 1) * 1.5;
  const flat = Array.from({ length: 4 }, (_, i) => !burnt && r(10 + i) < .3);
  const glassState = [0, 1, 2, 3, 4, 5].map(i => burnt ? 'gone' : ['ok', 'ok', 'cracked', 'cracked', 'broken', 'gone'][Math.floor(r(20 + i) * 6)]);
  const doorOpen = !burnt && r(30) < .35, hoodUp = !pk && !burnt && r(31) < .15; const leftHeadBroken = r(32) < .5;
  const W = { rust: burnt ? 2 : pk ? .75 : .35 + r(3) * .4, dirtY: 6 + lift, fade: .18, lowRust: 6 };
  const inWheel = (x, y, z) => { if (!(x <= 2 || x >= 17)) return 0; for (let k = 0; k < 2; k++) { const zw = wheelsZ[k], side = x <= 3 ? 0 : 1, fl = flat[k * 2 + side];
      const ey = fl ? (y - wy + .9) / (wr - .6) : (y - wy) / wr, ez = (z - zw) / (fl ? wr + .5 : wr); const d = ey * ey + ez * ez; if (d <= 1) { if (burnt && d > .45) return 0; return d < .3 ? 3 : d < .45 ? 2 : 1; } } return 0; };
  const inArch = (y, z) => wheelsZ.some(zw => (z - zw) ** 2 + (y - wy) ** 2 < (wr + 1) ** 2);
  const isDoor = (x, y, z) => doorOpen && x <= 2 && z >= 23 && z <= 30 && y >= 3 && y <= roofY - 1;
  function cell(x, y, z) {
    // wheels
    const w = inWheel(x, y, z); if (w) { if (w === 1) return burnt ? null : [30, 28, 27]; if (x === 0 || x === 19) return w === 3 ? [104, 100, 94] : [150, 146, 138]; if (w === 3) return [40, 38, 36]; return [30, 28, 27]; }
    if (x < 1 || x > 18) { // side mirrors
      if (!pk && z === 30 && y === bodyTop + 2 && !burnt) return weather(paint, x, y, z, seed, W); return null; }
    const side = x === 1 || x === 18;
    // bumpers
    if ((z === z0 - 1 || z === z1 + 1) && y >= 3 + lift && y <= 4 + lift && x >= 1 && x <= 18) return weather([92, 90, 84], x, y, z, seed + 1, { rust: .9 });
    if (pol && z >= z1 + 1 && z <= z1 + 2 && (x === 4 || x === 15 || (y === 6 && x > 3 && x < 16)) && y >= 3 && y <= 7) return [40, 40, 42]; // push bar
    if (z < z0 || z > z1) { if (z === z0 - 1 && x >= 8 && x <= 11 && y >= 5 + lift && y <= 6 + lift) return [204, 194, 152]; return null; }
    // lower body
    if (y >= 2 + lift && y <= bodyTop) {
      if (inArch(y, z) && y < bodyTop - 1) return null;
      if (pk && z < 21 && y > 5 + lift && x > 1 && x < 18 && z > z0) return y === 6 + lift ? weather([70, 64, 56], x, y, z, seed, { rust: 1 }) : null; // pickup bed
      if (hoodUp && z > 32 && y === bodyTop) return null;
      let c = paint;
      if (pol) c = z <= 13 || z >= 31 ? [34, 34, 38] : paint;
      if (burnt) { const n = vn3(x * .3, y * .3, z * .3, seed + 3); return n > .58 ? mul(RUST[Math.floor(h3(x, y, z) * 3)], .8) : mix([34, 30, 28], [92, 86, 80], h3(x, y, z, 4) < .2 ? 1 : n * .4); }
      // front and rear faces
      if (z === z1 && y >= 4 + lift && y <= 5 + lift && ((x >= 2 && x <= 4) || (x >= 15 && x <= 17))) { if (burnt || (x < 10 && leftHeadBroken)) return [36, 34, 30]; return [224, 214, 172, 2]; }
      if (z === z1 && y >= 3 + lift && y <= 5 + lift && x >= 7 && x <= 12) return y === 4 + lift ? [24, 22, 20] : [64, 62, 58];
      if (z === z0 && y >= 5 + lift && y <= 6 + lift && ((x >= 2 && x <= 4) || (x >= 15 && x <= 17))) return burnt ? [40, 30, 26] : [150, 32, 26, 2];
      if (side && (z === 22 || z === 31 || (!pk && z === 13)) && y >= 3 + lift && y < bodyTop) c = mul(c, .55);
      if (side && (z === 20 || z === 29) && y === bodyTop - 1 && !burnt) c = [150, 146, 136];
      if (pol && side && z >= 24 && z <= 25 && y >= 4 && y <= 5) c = [190, 150, 60];
      if (side && y === 2 + lift) c = mul(c, .6);
      if (side && y === 5 + lift && !burnt && z > z0 + 1 && z < z1 - 1) c = mix([150, 148, 140], c, .35);
      return weather(c, x, y, z, seed, { ...W, top: y === bodyTop });
    }
    // greenhouse / cabin
    if (y > bodyTop && y <= roofY) {
      if (pk && z < 22) { // bed walls
        if (y <= bodyTop + 2 && (side || z === z0)) return weather(paint, x, y, z, seed, { ...W, top: y === bodyTop + 2 }); return null; }
      const zr = cabR(y), zf = cabF(y); if (z < zr || z > zf) { // on the hood: leaf litter
        if (y === bodyTop + 1 && z > zf && z < zf + 2.5 && h3(x, z, 3, seed) < .55 && !hoodUp) return mix(LEAF, MOSS, h3(x, z, 9)); return null; }
      const inset = y >= roofY - 1 ? 1 : 0; if (x < 2 + inset || x > 17 - inset) return null;
      const wallX = x === 2 + inset || x === 17 - inset, wallZ = z < zr + 1 || z > zf - 1, roof = y === roofY;
      if (!wallX && !wallZ && !roof) { // interior: seats, dash, wheel
        const iy = y - bodyTop; const seatC = burnt ? [36, 30, 28] : mix([96, 80, 62], [70, 58, 44], h3(x, y, z, 2));
        if (iy === 1 && ((z >= 23 && z <= 26 && (x <= 7 || x >= 12)) || (!pk && z >= 15 && z <= 18))) return seatC;
        if (iy >= 2 && iy <= 3 && ((z === 23 && (x <= 7 || x >= 12)) || (!pk && z === 15))) return seatC;
        if (z >= Math.floor(zf) - 2 && iy <= 1) return [42, 40, 38];
        if (z === Math.floor(zf) - 3 && iy === 2 && x >= 13 && x <= 15) return [30, 28, 26];
        return null; }
      let c = pol ? paint : paint; if (burnt) c = [44, 38, 34];
      if (roof) { if (!burnt && vn3(x * .4, 0, z * .4, seed + 8) > .62) return mix(MOSS, LEAF, h3(x, z, 1)); return weather(c, x, y, z, seed, { ...W, top: true }); }
      const pillar = wallX ? (z < zr + 1.5 || z > zf - 1.5 || (!pk && (z === 22 || z === 21)) || (wag && z === 12)) : (x <= 3 || x >= 16);
      if (y === bodyTop + 1 || pillar) return weather(c, x, y, z, seed, W);
      // glass panes: 0 windshield, 1 rear, 2..5 sides
      const pane = wallZ ? (z > 20 ? 0 : 1) : 2 + (x > 9 ? 2 : 0) + (z > 22 ? 0 : 1); const st = glassState[pane];
      if (st === 'gone') return null;
      if (st === 'broken') { const e = vn3(x * .6, y * .6, z * .6, seed + pane) ; if (e < .55) return null; }
      if (st === 'cracked' && h3(x, y, z, seed + 11) < .22) return [214, 220, 218, 1];
      return [70, 84, 90, 1];
    }
    // light bar / roof rack
    if (pol && y === roofY + 1 && z >= 20 && z <= 23 && x >= 4 && x <= 15) return [30, 30, 32];
    if (wag && y === roofY + 1 && (x === 3 || x === 16) && z >= 6 && z <= 24 && z % 6 < 5) return [60, 58, 54];
    return null;
  }
  const ox = 10 * S, oz = 23 * S;
  const g = new THREE.Group(), body = voxMesh(NX, NY, NZ, S, (x, y, z) => isDoor(x, y, z) ? null : cell(x, y, z), ox, 0, oz); g.add(body);
  if (doorOpen) { // swing the front-left door open on its front hinge
    const hz = 31 * S - oz, hx = 1 * S - ox; const d = voxMesh(NX, NY, NZ, S, (x, y, z) => isDoor(x, y, z) ? cell(x, y, z) : null, ox + hx, 0, oz + hz);
    const piv = new THREE.Group(); piv.position.set(hx, 0, hz); piv.rotation.y = .6 + r(33) * .5; piv.add(d); g.add(piv); }
  if (hoodUp) { const hz = 31 * S - oz; const hd = voxMesh(NX, NY, NZ, S, (x, y, z) => y === bodyTop && z > 32 && x >= 1 && x <= 18 ? weather(paint, x, y, z, seed, { ...W, top: true }) : null, ox, bodyTop * S, oz + hz);
    const piv = new THREE.Group(); piv.position.set(0, bodyTop * S, hz); piv.rotation.x = -.9; piv.add(hd); g.add(piv); }
  if (pk && r(40) < .8) { // junk in the bed: spare tyre and a box
    const t = voxMesh(8, 2, 8, S, (x, y, z) => { const d = (x - 3.5) ** 2 + (z - 3.5) ** 2; return d < 13 && d > 3 ? [32, 30, 28] : null; }, 0, 0, 0); t.position.set(-.6, (7 + lift) * S, -1.6); g.add(t);
    const bx = voxMesh(5, 4, 5, S, (x, y, z) => mix([150, 118, 80], [110, 86, 58], h3(x, y, z)), 0, 0, 0); bx.position.set(.2, (7 + lift) * S, -1.2); bx.rotation.y = .4; g.add(bx); }
  // tilt toward flat tyres, or sink a burnt car onto its rims
  const fl = flat.map(f => f ? 1 : 0); g.rotation.z = ((fl[0] + fl[2]) - (fl[1] + fl[3])) * .025; g.rotation.x = ((fl[2] + fl[3]) - (fl[0] + fl[1])) * .018;
  g.position.y = burnt ? -.12 : -.02 * (fl[0] + fl[1] + fl[2] + fl[3]);
  const outer = new THREE.Group(); outer.add(g); outer.scale.setScalar(CAR_SCALE); outer.userData.lightBarY = (roofY + 1.5) * S; return outer;
}

// ================= DOORS =================
// Door leaf 1 m wide (local +z from the hinge), 2 m tall, built at 1/16 m. outSign: which local x side faces the street.
const DPAINT = [[84, 102, 84], [126, 58, 46], [170, 164, 148], [68, 82, 100], [96, 72, 52], [64, 92, 96]];
// hospital doors: ward (veneer, narrow vision panel, kick plate, lever), fire (steel, wired glass, push bar, closer arm),
// swing (one leaf of a pair of ward double doors: tall kick plates, push plates, big vision panel), stall (restroom partition door)
export const HOSP_DOORS = { ward: 'Ward door', fire: 'Fire door', swing: 'Double swing doors', stall: 'Restroom stall door', slide: 'Sliding glass doors', steel: 'Rusty steel service door' };
function hospDoor(style, seed, outSign, num, boarded) { const S = 1 / 16, r = k => h3(seed, k, 3), outX = outSign > 0 ? 5 : 0, inX = outSign > 0 ? 0 : 5, outLeaf = outSign > 0 ? 4 : 1, inLeaf = outSign > 0 ? 1 : 4;
  const VENEER = [[172, 132, 88], [150, 112, 74], [184, 160, 120]][Math.floor(r(1) * 3)], FIRE = [[118, 52, 42], [112, 120, 112], [84, 98, 112]][Math.floor(r(1) * 3)], LAM = [190, 180, 158], SS = [176, 178, 176];
  const bloody = r(6) < .35, hx = 3 + r(7) * 8, hy = 12 + r(8) * 8;
  function cell(x, y, z) { const lo = style === 'stall' ? 4 : 0, hi = style === 'stall' ? 28 : 31;
    if (y < lo || y > hi) return null;
    if (boarded && x === outX) { const b1 = Math.abs(y - (2 * z + 1)) < 3.2, b2 = Math.abs(y - (31 - 2 * z)) < 3.2, b3 = y >= 20 && y <= 23; if (b1 || b2 || b3) return mix([138, 108, 74], [104, 80, 56], h3(x, y, z, seed) * .7); return null; }
    const out = x === outX, inn = x === inX;
    if (out || inn) { // hardware on the faces
      if (style === 'ward' && y === 15 && z >= 10 && z <= 13) return SS; if (style === 'ward' && y === 14 && z === 13) return SS;
      if (style === 'fire' && inn && y >= 14 && y <= 15 && z >= 2 && z <= 13) return y === 15 ? [196, 198, 196] : [60, 60, 60];
      if (style === 'fire' && out && y === 15 && z >= 11 && z <= 13) return SS; if (style === 'fire' && out && y >= 30 && z >= 2 && z <= 8) return [44, 44, 46];
      if (style === 'swing' && y >= 14 && y <= 18 && z >= 10 && z <= 12) return SS; if (style === 'stall' && inn && y === 16 && z >= 11 && z <= 13) return [150, 150, 150];
      if (style === 'ward' && out && num && y >= 27 && y <= 28 && z >= 6 && z <= 9) return [40, 70, 110];
      if (style === 'fire' && out && y === 27 && z >= 5 && z <= 10) return [214, 210, 200];
      if (style === 'steel' && y === 15 && z >= 11 && z <= 13) return [60, 58, 54]; if (style === 'steel' && y >= 14 && y <= 16 && z === 13) return [60, 58, 54];
      if (style === 'steel' && out && y >= 23 && y <= 26 && z >= 4 && z <= 11) return y === 23 || y === 26 || z === 4 || z === 11 ? [150, 30, 26] : (h3(x, y, z, seed + 3) < .3 ? [150, 30, 26] : [214, 206, 186]); // faded warning plate
      return null; }
    if (style === 'stall' && (x === 1 || x === 4)) return null; // thin laminate partition door
    if (style === 'slide') { // automatic entrance leaf: anodised frame, full glass, push rail, red EMERGENCY band; power's out, so it is pushed open by hand
      const AL = [92, 86, 76], fr = z <= 1 || z >= 14 || y <= 2 || y >= 29, rail = y >= 14 && y <= 15;
      if (fr || rail) { if (x === 0 || x === 5) return null; const c = weather(AL, x, y, z, seed, { rust: .1, dirtY: 4 }); return z === 1 || z === 14 || y === 2 || y === 29 ? mul(c, .8) : c; }
      if (x !== 2 && x !== 3) return null; if (r(9) < .25 && Math.hypot(z - hx, y - hy - 4) < 3 + h3(x, y, z, seed + 4) * 4) return null; // a smashed hole
      if (y >= 22 && y <= 23 && x === (outSign > 0 ? 3 : 2)) return z % 3 === 1 ? [236, 230, 220] : [176, 40, 34];
      if ((y - z * 1.3 + 40) % 23 < 1.2 && h3(x, y, z, seed + 9) < .7) return [190, 204, 208, 1]; return [70, 82, 86, 1]; }
    const edge = z <= 0 || z >= 15 || y <= lo || y >= hi;
    // vision panels (glass, material 1) and their frames
    const win = style === 'ward' ? (z >= 9 && z <= 11 && y >= 17 && y <= 26) : style === 'fire' ? (z >= 4 && z <= 11 && y >= 18 && y <= 25) : style === 'swing' ? (z >= 3 && z <= 12 && y >= 16 && y <= 26) : false;
    const winF = style === 'ward' ? (z >= 8 && z <= 12 && y >= 16 && y <= 27) : style === 'fire' ? (z >= 3 && z <= 12 && y >= 17 && y <= 26) : style === 'swing' ? (z >= 2 && z <= 13 && y >= 15 && y <= 27) : false;
    if (win) { if (x !== 2 && x !== 3) return null; if (r(9) < .3 && h3(x, y, z, seed + 4) < .5) return null; if (style === 'fire' && ((y + z) % 3 === 0)) return [70, 74, 74]; return [60, 72, 76, 1]; }
    if (winF && (x === outLeaf || x === inLeaf)) return [150, 152, 148];
    const kick = (style === 'ward' && y <= 6) || (style === 'swing' && y <= 10); if (kick && (x === outLeaf || x === inLeaf)) return weather(SS, x, y, z, seed, { rust: .1, dirtY: 5 });
    if (style === 'swing' && y >= 13 && y <= 19 && z >= 9 && z <= 13 && (x === outLeaf || x === inLeaf)) return [184, 186, 184];
    if (style === 'steel') { const P0 = [96, 108, 100], rib = y % 8 === 0 && !edge; let c = weather(edge || rib ? mul(P0, .8) : P0, x, y, z, seed, { rust: 1.6, dirtY: 8 }); const f = h3(Math.floor(z / 2), Math.floor(y / 2), x, seed + 5); if (f < .28) c = mix([112, 64, 36], [84, 48, 30], f * 3); return c; } // flaking paint over rust
    const base = style === 'fire' ? FIRE : style === 'stall' ? LAM : VENEER; let c = weather(edge ? mul(base, .82) : base, x, y, z, seed, { rust: style === 'fire' ? .4 : 0, dirtY: 6 });
    if (style !== 'fire' && style !== 'stall' && (x === outLeaf || x === inLeaf) && !edge) c = mul(c, .96 + Math.sin(y * 1.7 + z * .3) * .04); // veneer grain
    if (bloody && x === outLeaf && Math.abs(z - hx) < 2.2 && Math.abs(y - hy) < 2.8 && h3(x, y, z, seed + 8) < .65) return [86, 24, 20];
    return c; }
  return voxMesh(6, 32, 16, S, cell, 3 * S, 0, 0); }
export function doorModel(style, seed, outSign = 1, num = 0, isBoarded = false) { if (HOSP_DOORS[style]) return hospDoor(style, seed, outSign, num, isBoarded);
  const S = 1 / 16, NX = 6, NY = 32, NZ = 16; // x: 0..5, leaf at x 2..3
  const r = k => h3(seed, k, 3); const paint = style === 'motel' ? [[52, 96, 98], [118, 48, 44]][Math.floor(r(1) * 2)] : DPAINT[Math.floor(r(1) * DPAINT.length)];
  const glass = style === 'glass', boarded = isBoarded || style === 'boarded', shattered = glass && r(2) < .6; const ix = r(3) * 10 + 3, iy = 10 + r(4) * 14;
  const outX = outSign > 0 ? 5 : 0, outLeaf = outSign > 0 ? 4 : 1, inLeaf = outSign > 0 ? 1 : 4;
  const DIG = { 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '011', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'] };
  function cell(x, y, z) {
    const frame = z <= 1 || z >= 14 || y <= 2 || y >= 30 || (glass ? (y >= 14 && y <= 15) : (y >= 15 && y <= 16) || (z >= 7 && z <= 8));
    if (boarded && x === outX) { // two diagonal planks + one across
      const b1 = Math.abs(y - (2 * z + 1)) < 3.2, b2 = Math.abs(y - (31 - 2 * z)) < 3.2, b3 = y >= 20 && y <= 23;
      if (b1 || b2 || b3) { const nail = (z === 1 || z === 14) && (y % 6 === 2); return nail ? [40, 36, 32] : mix([138, 108, 74], [104, 80, 56], h3(x, y, z, seed) * .7 + (y % 4 === 0 ? .3 : 0)); } return null; }
    if (x === 0 || x === 5) { // handle hardware, outside the leaf
      const knob = !glass && z === 13 && y === 15 && (x === outX || x === (outX ? 0 : 5));
      if (knob) return [176, 140, 70]; if (glass && x === outX && y === 15 && z >= 3 && z <= 12) return [150, 150, 146]; return null; }
    const thick = x === inLeaf || x === outLeaf; // the outer layers of a 4-thick leaf
    if (glass) { if (frame) return weather([128, 130, 126], x, y, z, seed, { rust: .5, dirtY: 6 });
      if (!thick) { if (shattered) { const d = Math.hypot(z - ix, y - iy); if (d < 4 + vn3(z * .7, y * .7, 0, seed) * 7) return null; }
        if (x === 2 && y >= 20 && y <= 24 && z >= 4 && z <= 9) return y === 22 && z > 4 && z < 9 ? [40, 30, 26] : [226, 218, 196];
        return [52, 64, 66, 1]; } return null; }
    if (!frame && thick) return null; // recessed panels
    let c = weather(paint, x, y, z, seed, { rust: 0, dirtY: 7 });
    if (vn3(z * .5, y * .35, x, seed + 1) > .64) c = mix([122, 96, 66], [138, 130, 116], h3(z, y, x)); // peeled to wood
    if (style === 'motel' && x === outLeaf && num && y >= 22 && y <= 26) { const d = DIG[num] || DIG[1], col = z - 6; if (col >= 0 && col < 3 && d[26 - y][col] === '1') return [196, 160, 80]; }
    if (style === 'motel' && x === outLeaf && z >= 7 && z <= 8 && y === 19) return [30, 28, 26];
    if (r(5) < .3 && x === outLeaf && y >= 13 && y <= 19 && z >= 9 && z <= 12 && h3(x, y, z, seed + 9) < .45) return [84, 26, 22]; // old handprint
    return c;
  }
  return voxMesh(NX, NY, NZ, S, cell, 3 * S, 0, 0);
}

// ================= SMALL PROPS =================
// Torn fabric awning: len along local +z, sticks out along +x, slopes down.
export function awningModel(len, colA, colB, seed) {
  const S = .125, NZ = Math.round(len / S), NX = 12, NY = 12;
  const m = voxMesh(NX, NY, NZ, S, (x, y, z) => {
    const yl = 10 - Math.floor(x * .55); const tat = x === NX - 1 && y < yl && y >= yl - 1 - Math.floor(h3(z, 1, 1, seed) * 4) && h3(z, 0, 0, seed) < .6;
    if (y !== yl && !(x === NX - 1 && y < yl && tat)) return null;
    if (vn3(x * .4, 0, z * .3, seed) > .7 && x > 2) return null; // tears
    const stripe = Math.floor(z / 4) % 2 ? colA : colB; return weather(mix(stripe, [150, 140, 120], .25), x, y, z, seed, { rust: .15, fade: .2, top: true });
  }, 0, 0, 0); return m; }
export function acUnit(seed) { return voxMesh(8, 6, 9, 1 / 12, (x, y, z) => { const grill = x === 7 && y > 0 && y < 5 && z > 0 && z < 8;
  if (grill) return y % 2 ? [60, 58, 54] : [150, 146, 134]; return weather([186, 180, 162], x, y, z, seed, { rust: .7, dirtY: 2 }); }, 0, 0, 4.5 / 12); }
export function roofUnit(seed) { return voxMesh(14, 9, 18, 1 / 8, (x, y, z) => { const fan = y === 8 && (x - 6.5) ** 2 + (z - 4.5) ** 2 < 10;
  if (fan) return ((x + z) % 2) ? [34, 32, 30] : [90, 88, 82]; if (y === 8 && x > 1 && x < 12 && z > 9 && z < 16 && (x % 2)) return [70, 68, 64];
  return weather([150, 152, 146], x, y, z, seed, { rust: .9, dirtY: 3 }); }, 7 / 8, 0, 9 / 8); }
export function drainPipe(h, seed) { return voxMesh(2, Math.round(h * 8), 2, 1 / 8, (x, y, z) => { if (h3(0, y, 0, seed) < .03) return null; return weather([120, 112, 96], x, y, z, seed, { rust: 1.1 }); }, 1 / 8, 0, 1 / 8); }
export function trashBag(seed) { return voxMesh(6, 6, 6, 1 / 10, (x, y, z) => { const d = ((x - 2.5) / 2.8) ** 2 + ((y - 2) / 2.6) ** 2 + ((z - 2.5) / 2.8) ** 2 + (h3(x, y, z, seed) - .5) * .4;
  if (d > 1) return y === 5 && x === 2 && z === 2 ? [24, 24, 26] : null; return mul([30, 30, 33], .8 + h3(x, y, z, seed + 1) * .5); }, .3, 0, .3); }
export function tyre(seed) { return voxMesh(7, 2, 7, 1 / 10, (x, y, z) => { const d = (x - 3) ** 2 + (z - 3) ** 2; return d <= 10 && d > 2.5 ? mul([30, 28, 27], .9 + h3(x, y, z, seed) * .2) : null; }, .3, 0, .3); }
export function pallet(seed) { return voxMesh(12, 2, 10, 1 / 10, (x, y, z) => { if (y === 1 && x % 3 === 2) return null; if (y === 0 && z % 4 !== 0 && z !== 9) return null;
  if (h3(x, 7, z, seed) < .06) return null; return mix([140, 112, 76], [96, 80, 60], h3(x, y, z, seed)); }, .6, 0, .5); }
export function barrel(seed) { const c = [[60, 82, 64], [120, 54, 40], [68, 74, 92]][Math.floor(h3(seed, 1, 1) * 3)];
  return voxMesh(6, 9, 6, 1 / 10, (x, y, z) => { const d = (x - 2.5) ** 2 + (z - 2.5) ** 2; if (d > 8) return null; if (y === 8 && d < 4) return null;
    return weather(y === 2 || y === 6 ? mul(c, .75) : c, x, y, z, seed, { rust: 1.2, dirtY: 3 }); }, .3, 0, .3); }

// Double bed, 2 x 2 m footprint, head toward local +x. Built at 1/16 m.
export function bedModel(seed) {
  const S = 1 / 16, NX = 32, NY = 22, NZ = 32;
  const wood = [92, 64, 42], sheet = [196, 188, 170], blanket = [[118, 52, 48], [64, 88, 92], [112, 96, 60]][Math.floor(h3(seed, 1, 1) * 3)];
  const fold = 8 + Math.floor(h3(seed, 2, 2) * 4); // blanket folded back this far from the head
  const bh = (x, z) => 9 + Math.floor(vn3(x * .25, 0, z * .25, seed) * 2.2); // rumpled blanket height
  return voxMesh(NX, NY, NZ, S, (x, y, z) => {
    const w = c => weather(c, x, y, z, seed, { rust: 0, dirtY: 0 });
    // headboard at the head end, posts at the foot
    if (x >= 30) { if (y <= 20 && (z <= 1 || z >= 30 || y >= 18 || (y >= 6 && (z % 5 === 0)))) return w(mul(wood, y >= 18 ? 1.08 : 1)); if (y <= 5) return w(wood); return null; }
    if (x <= 1 && y <= 8 && (z <= 1 || z >= 30 || y >= 6)) return w(wood);
    if (y <= 3) { if ((x <= 2 || x >= 29) && (z <= 2 || z >= 29)) return w(mul(wood, .8)); if (y >= 2 && (z <= 1 || z >= 30 || x <= 2)) return w(wood); return null; } // legs and rails
    if (y <= 7) { if (x > 1 && x < 30 && z > 0 && z < 31) { const st = vn3(x * .3, y, z * .3, seed + 3) > .7; return st ? mix(sheet, [150, 130, 96], .5) : (y === 7 ? sheet : mul(sheet, .9)); } return null; } // mattress
    // pillows
    if (x >= 24 && x <= 29 && y <= 9 && ((z >= 3 && z <= 14) || (z >= 17 && z <= 28))) return mul([214, 208, 192], .92 + h3(x, y, z) * .1);
    // blanket from the foot, folded edge, drape over sides
    if (x < 30 - fold) { const top = bh(x, z); if (y <= top && z >= 0 && z <= 31 && x >= 1) { const edge = x === 29 - fold || x === 28 - fold; if (y < top && x > 1 && z > 0 && z < 31 && !edge) return null;
        const c = edge ? mix(blanket, [220, 210, 190], .55) : ((x + z) % 8 < 1 ? mul(blanket, .8) : blanket); return weather(c, x, y, z, seed + 5, { rust: 0 }); } }
    if ((z === 0 || z === 31) && x >= 1 && x < 30 - fold && y >= 4 && y <= 8) return weather(blanket, x, y, z, seed + 5, { rust: 0 }); // drape
    return null;
  }, 0, 0, 0);
}

export function signPost(h, seed) { return voxMesh(3, Math.round(h * 12), 3, 1 / 12, (x, y, z) => weather([96, 98, 96], x, y, z, seed, { rust: 1.2, dirtY: 8 }), 1.5 / 12, 0, 1.5 / 12); }
export function candle() { return voxMesh(4, 7, 4, 1 / 32, (x, y, z) => { if (y === 6) return x > 0 && x < 3 && z > 0 && z < 3 ? [255, 190, 90, 2] : null; if (y === 0) return [120, 110, 96]; return [222, 212, 188]; }, 2 / 32, 0, 2 / 32); }

// ================= HOUSEHOLD FURNITURE =================
// Box-authored voxel models at 1/16 m. Footprint 16 per cell, front faces local +z. Later boxes win.
// box: [x0,y0,z0,x1,y1,z1,color,mat?] inclusive. color null = carve out.
// Universal condition levels: 0 pristine, 1 worn, 2 abandoned, 3 severely damaged, 4 destroyed
export const COND = [{ rust: 0, dirt: 0, fade: 0 }, { rust: .4, dirt: .6, fade: .05 }, { rust: 1, dirt: 1.2, fade: .1 }, { rust: 1.7, dirt: 1.8, fade: .16 }, { rust: 2.4, dirt: 2.4, fade: .22 }];
function boxModel(nx, ny, nz, boxes, seed, o = {}) {
  return voxMesh(nx, ny, nz, 1 / 16, (x, y, z) => { let hit = null;
    for (const b of boxes) if (x >= b[0] && x <= b[2 + 1] && y >= b[1] && y <= b[4] && z >= b[2] && z <= b[5]) hit = b;
    if (!hit && o.fn) { const f = o.fn(x, y, z); if (f) hit = [0, 0, 0, 0, 0, 0, f[0], f[1]]; } // round shapes (drums, tanks, bores) from a voxel test; boxes win over it
    if (!hit || !hit[6]) return null; let c = hit[6]; const cd = o.cond ?? 2; if (o.tint && !hit[7] && !hit[8]) c = mix(c, mul(o.tint, (c[0] + c[1] + c[2]) / 380 + .35), .62);
    if (cd >= 4 && h3(x >> 1, y >> 1, z >> 1, seed + 77) < (cd === 4 ? .05 : .16)) return null; // missing chunks on badly damaged objects
    if (hit[7] === 1 || hit[7] === 2) return cd >= 3 && h3(x, y, z, seed + 3) < .3 ? null : [...c, hit[7]];
    const k = COND[cd], cl = o.clean ? .12 : 1; let w = weather(c, x, y, z, seed, { rust: (o.rust ?? .25) * k.rust, dirtY: (o.dirtY ?? 3) * k.dirt * cl });
    if (k.fade) w = mix(w, [150, 146, 136], k.fade * (o.clean ? .4 : 1)); return w; }, nx / 32, 0, nz / 32);
}
const WOOD = [104, 74, 48], DWOOD = [70, 50, 34], APPL = [198, 192, 178], STEEL = [140, 142, 140], DARK = [32, 30, 30], GLASS = [40, 52, 56];
export function furnModel(type, seed, cond = 2, clean = false, tint = null, v) { const bm = (nx, ny, nz, b, sd, o = {}) => boxModel(nx, ny, nz, b, sd, { ...o, cond, clean, tint });
  const r = k => h3(seed, k, 11); const fab = [[96, 110, 82], [120, 84, 60], [86, 92, 112], [140, 118, 86]][Math.floor(r(1) * 4)];
  switch (type) {
    case 'fridge': return bm(16, 31, 15, [[0, 0, 0, 15, 30, 13, APPL], [0, 20, 14, 15, 20, 14, mul(APPL, .7)], [1, 0, 14, 14, 19, 14, APPL], [1, 21, 14, 14, 30, 14, APPL],
      [12, 7, 15, 13, 17, 15, DARK], [12, 22, 15, 13, 27, 15, DARK], [0, 0, 0, 15, 1, 14, [60, 58, 54]]], seed, { rust: .6, dirtY: 4 });
    case 'stove': return bm(16, 19, 15, [[0, 0, 0, 15, 14, 13, APPL], [0, 15, 0, 15, 18, 2, APPL], [0, 14, 0, 15, 14, 13, DARK], [3, 14, 3, 6, 14, 6, [70, 66, 62]], [9, 14, 3, 12, 14, 6, [70, 66, 62]],
      [3, 14, 8, 6, 14, 11, [70, 66, 62]], [9, 14, 8, 12, 14, 11, [96, 60, 40]], [2, 2, 14, 13, 10, 14, APPL], [4, 4, 14, 11, 8, 14, GLASS, 1], [3, 11, 14, 12, 11, 14, DARK], [2, 12, 14, 13, 12, 14, mul(APPL, .8)],
      [3, 12, 15, 3, 12, 15, DARK], [6, 12, 15, 6, 12, 15, DARK], [9, 12, 15, 9, 12, 15, DARK], [12, 12, 15, 12, 12, 15, DARK]], seed, { rust: .7 });
    case 'cabinet': case 'sink': { const top = [128, 124, 116]; const b = [[0, 0, 0, 15, 13, 13, WOOD], [0, 0, 13, 15, 1, 13, DWOOD], [0, 14, 0, 15, 15, 15, top], [1, 2, 14, 7, 12, 14, mul(WOOD, 1.1)], [8, 2, 14, 14, 12, 14, mul(WOOD, 1.1)],
        [6, 9, 15, 6, 11, 15, STEEL], [9, 9, 15, 9, 11, 15, STEEL]];
      if (r(2) < .5) b.push([8, 2, 13, 14, 12, 14, [24, 20, 18]], [9, 9, 15, 9, 11, 15, null]); // one door missing
      if (type === 'sink') b.push([3, 13, 3, 12, 15, 11, STEEL], [4, 14, 4, 11, 15, 10, null], [4, 13, 4, 11, 13, 10, [96, 98, 96]], [7, 16, 1, 8, 20, 2, STEEL], [7, 20, 2, 8, 20, 6, STEEL]);
      return bm(16, 21, 16, b, seed, { rust: .4 }); }
    case 'table': { const b = [[0, 11, 0, 15, 12, 15, WOOD], [1, 0, 1, 2, 10, 2, DWOOD], [13, 0, 1, 14, 10, 2, DWOOD], [1, 0, 13, 2, 10, 14, DWOOD], [13, 0, 13, 14, 10, 14, DWOOD]];
      if (v !== 1) b.push([3, 13, 3, 6, 13, 6, [214, 208, 192]], [10, 13, 8, 13, 13, 11, [214, 208, 192]], [9, 13, 3, 10, 16, 4, [150, 50, 40]]); // plates and a can (v 1 = bare top, for tables dressed with placed props)
      return bm(16, 17, 16, b, seed); }
    case 'chair': return bm(16, 17, 16, [[3, 7, 3, 12, 8, 12, WOOD], [3, 0, 3, 4, 6, 4, DWOOD], [11, 0, 3, 12, 6, 4, DWOOD], [3, 0, 11, 4, 6, 12, DWOOD], [11, 0, 11, 12, 6, 12, DWOOD], [3, 9, 3, 12, 16, 4, WOOD], [5, 11, 3, 10, 14, 4, null]], seed);
    case 'couch': { const f = fab, b = [[0, 2, 0, 31, 6, 13, f], [0, 7, 0, 31, 13, 4, mul(f, .92)], [0, 2, 0, 2, 10, 13, mul(f, .9)], [29, 2, 0, 31, 10, 13, mul(f, .9)], [3, 7, 5, 15, 8, 13, mul(f, 1.06)], [16, 7, 5, 28, 8, 13, mul(f, 1.06)],
        [1, 0, 1, 2, 1, 2, DWOOD], [29, 0, 1, 30, 1, 2, DWOOD], [1, 0, 11, 2, 1, 12, DWOOD], [29, 0, 11, 30, 1, 12, DWOOD], [15, 7, 5, 16, 8, 13, mul(f, .7)]];
      const tx = 4 + Math.floor(r(3) * 20); b.push([tx, 8, 7, tx + 3, 8, 10, [206, 182, 92]]); // torn cushion, foam showing
      return bm(32, 14, 14, b, seed, { rust: 0, dirtY: 3 }); }
    case 'tv': { const crack = (x, y) => Math.abs((x - 7) - (y - 10) * .9) < .6 || Math.abs((x - 5) + (y - 9) * 1.4) < .6;
      const m = bm(16, 21, 14, [[0, 0, 0, 15, 6, 13, DWOOD], [1, 1, 13, 14, 5, 13, WOOD], [2, 7, 1, 13, 17, 11, [58, 54, 50]], [3, 8, 12, 12, 16, 12, [74, 70, 64]], [4, 9, 12, 11, 15, 12, GLASS, 1], [7, 18, 5, 7, 20, 5, STEEL], [9, 18, 6, 11, 20, 6, STEEL]], seed);
      return m; }
    case 'dresser': { const b = [[0, 0, 0, 15, 15, 11, WOOD], [1, 1, 12, 14, 4, 12, mul(WOOD, 1.1)], [1, 6, 12, 14, 9, 12, mul(WOOD, 1.1)], [1, 11, 12, 14, 14, 12, mul(WOOD, 1.1)],
        [7, 2, 13, 8, 2, 13, STEEL], [7, 7, 13, 8, 7, 13, STEEL], [7, 12, 13, 8, 12, 13, STEEL]];
      if (r(4) < .6) b.push([1, 6, 12, 14, 9, 15, mul(WOOD, 1.05)], [2, 7, 13, 13, 9, 14, [40, 32, 26]], [7, 7, 16, 8, 7, 16, null]); // a drawer pulled out
      return bm(16, 16, 16, b, seed); }
    case 'washer': return bm(16, 16, 15, [[0, 0, 0, 15, 15, 13, APPL], [0, 13, 0, 15, 15, 2, mul(APPL, .9)], [3, 2, 14, 12, 11, 14, [120, 120, 116]], [5, 4, 14, 10, 9, 14, GLASS, 1], [2, 14, 3, 4, 14, 3, DARK], [11, 14, 3, 13, 14, 3, DARK]], seed, { rust: .8, dirtY: 5 });
    case 'toilet': { const PO = [214, 210, 200]; return bm(16, 16, 16, [[5, 0, 6, 10, 6, 12, PO], [3, 6, 4, 12, 8, 14, PO], [5, 7, 6, 10, 8, 12, null], [5, 6, 6, 10, 6, 12, [96, 90, 58]], [3, 9, 4, 12, 9, 14, [236, 232, 222]], [5, 9, 6, 10, 9, 12, null],
      [2, 8, 0, 13, 15, 4, PO], [2, 15, 0, 13, 15, 4, mul(PO, .95)], [11, 13, 5, 12, 13, 5, STEEL], [4, 7, 11, 11, 7, 12, [120, 100, 60]]], seed, { rust: .15, dirtY: 6 }); }
    case 'tub': { const PO = [210, 206, 196]; return bm(32, 10, 16, [[0, 0, 0, 31, 9, 15, PO], [2, 2, 2, 29, 9, 13, null], [2, 1, 2, 29, 1, 13, mul(PO, .8)], [3, 2, 3, 28, 2, 12, [150, 120, 84]], [28, 9, 6, 29, 12, 9, STEEL], [27, 12, 7, 29, 12, 8, STEEL]], seed, { rust: .25, dirtY: 6 }); }
    case 'vanity': return bm(16, 20, 14, [[0, 0, 0, 15, 12, 11, [176, 166, 146]], [1, 1, 12, 14, 11, 12, [190, 180, 160]], [7, 2, 12, 8, 10, 12, [120, 110, 96]], [0, 13, 0, 15, 14, 13, [214, 210, 200]], [4, 13, 3, 11, 14, 10, null], [4, 12, 3, 11, 12, 10, [180, 176, 166]], [7, 15, 1, 8, 19, 2, STEEL], [7, 19, 2, 8, 19, 5, STEEL]], seed, { rust: .4, dirtY: 4 });
    case 'wardrobe': { const W2 = mul(WOOD, .95), open = r(5) < .6; const b = [[0, 0, 0, 15, 31, 10, W2], [1, 1, 11, 7, 30, 11, mul(W2, 1.08)], [8, 1, 11, 14, 30, 11, mul(W2, 1.08)], [6, 14, 12, 6, 17, 12, STEEL], [9, 14, 12, 9, 17, 12, STEEL], [0, 31, 0, 15, 31, 11, DWOOD]];
      if (open) { b.push([8, 1, 1, 14, 30, 11, [28, 24, 20]], [9, 26, 5, 14, 26, 5, STEEL]); for (let i = 0; i < 3; i++) { const cx = 9 + i * 2, c = [[120, 60, 50], [70, 90, 120], [180, 170, 150]][i]; b.push([cx, 12, 3, cx + 1, 25, 8, c]); } }
      return bm(16, 32, 12, b, seed); }
    case 'nightstand': return bm(16, 16, 16, [[3, 0, 3, 12, 8, 12, WOOD], [4, 5, 13, 11, 7, 13, mul(WOOD, 1.1)], [7, 6, 14, 8, 6, 14, STEEL], [6, 9, 6, 9, 9, 9, [70, 66, 60]], [7, 10, 7, 8, 13, 8, [70, 66, 60]], [4, 13, 4, 11, 16, 11, [206, 190, 150]]], seed);
    case 'armchair': { const f = fab; return bm(16, 14, 15, [[0, 2, 0, 15, 6, 13, f], [0, 7, 0, 15, 13, 3, mul(f, .92)], [0, 2, 0, 2, 9, 13, mul(f, .88)], [13, 2, 0, 15, 9, 13, mul(f, .88)], [3, 7, 4, 12, 7, 13, mul(f, 1.06)], [1, 0, 1, 2, 1, 2, DWOOD], [13, 0, 1, 14, 1, 2, DWOOD], [1, 0, 11, 2, 1, 12, DWOOD], [13, 0, 11, 14, 1, 12, DWOOD]], seed, { rust: 0 }); }
    case 'coffeetable': return bm(16, 8, 16, [[1, 5, 3, 14, 6, 12, WOOD], [2, 0, 4, 3, 4, 5, DWOOD], [12, 0, 4, 13, 4, 5, DWOOD], [2, 0, 10, 3, 4, 11, DWOOD], [12, 0, 10, 13, 4, 11, DWOOD], [4, 7, 5, 7, 7, 8, [200, 196, 186]], [10, 7, 8, 11, 9, 9, [160, 60, 44]], [3, 1, 5, 12, 1, 10, mul(WOOD, .9)]], seed);
    case 'pump': { const body = [[180, 48, 40], [60, 92, 120], [200, 196, 184]][Math.floor(r(6) * 3)]; return bm(16, 30, 12, [[1, 0, 1, 14, 2, 10, [80, 80, 78]], [2, 3, 2, 13, 24, 9, [206, 200, 186]], [2, 25, 2, 13, 29, 9, body], [4, 16, 10, 11, 21, 10, [30, 34, 30]], [5, 17, 10, 10, 20, 10, [60, 74, 56], 1],
      [4, 8, 10, 11, 13, 10, mul(body, .9)], [13, 10, 4, 15, 18, 7, [36, 34, 32]], [14, 4, 6, 15, 10, 6, [24, 24, 24]], [13, 2, 5, 15, 4, 7, [24, 24, 24]]], seed, { rust: .45, dirtY: 6 }); }
    case 'dumpster': return bm(32, 20, 18, [[0, 1, 0, 31, 16, 15, [52, 82, 58]], [2, 3, 2, 29, 16, 13, null], [2, 2, 2, 29, 2, 13, [40, 36, 30]], [3, 3, 4, 10, 7, 10, [34, 34, 36]], [12, 3, 3, 20, 9, 11, [30, 30, 33]], [22, 3, 5, 27, 6, 12, [150, 120, 80]],
      [0, 16, 15, 31, 19, 17, [46, 72, 50]], [0, 0, 1, 1, 0, 2, DARK], [30, 0, 1, 31, 0, 2, DARK], [0, 0, 13, 1, 0, 14, DARK], [30, 0, 13, 31, 0, 14, DARK], [0, 10, 15, 31, 11, 15, [40, 60, 44]]], seed, { rust: .55, dirtY: 8 });
    case 'desk': { const MT = [120, 118, 110], b = [[0, 11, 0, 15, 12, 13, MT], [0, 0, 0, 1, 10, 13, mul(MT, .8)], [14, 0, 0, 15, 10, 13, mul(MT, .8)], [10, 1, 1, 13, 10, 13, mul(MT, .9)], [11, 7, 14, 12, 7, 14, STEEL], [11, 3, 14, 12, 3, 14, STEEL], [2, 4, 0, 9, 10, 1, mul(MT, .7)],
        [3, 13, 2, 11, 13, 6, [40, 40, 42]], [6, 14, 3, 8, 15, 4, [40, 40, 42]], [3, 16, 2, 11, 23, 4, [52, 52, 54]], [4, 17, 5, 10, 22, 5, [24, 30, 34], 1], [3, 13, 8, 10, 13, 10, [70, 70, 72]], [12, 13, 8, 14, 13, 12, [226, 220, 204]], [12, 14, 9, 14, 14, 12, [214, 206, 190]]];
      if (r(7) < .5) b.push([4, 17, 5, 10, 22, 5, [60, 70, 64], 1]); if (v === 1) b.splice(7); /* v 1 = bare desk: the monitor, keyboard and papers are placed props */ return bm(16, 24, 16, b, seed, { rust: .4 }); }
    case 'filing': { const G2 = [120, 126, 118], b = [[1, 0, 1, 14, 21, 13, G2]]; for (let i = 0; i < 4; i++) b.push([2, 1 + i * 5, 14, 13, 4 + i * 5, 14, mul(G2, 1.05)], [6, 3 + i * 5, 15, 9, 3 + i * 5, 15, STEEL]);
      if (r(8) < .6) b.push([2, 11, 14, 13, 14, 20, mul(G2, 1.02)], [3, 12, 15, 12, 14, 19, [214, 206, 186]], [6, 13, 21, 9, 13, 21, STEEL]); return bm(16, 22, 22, b, seed, { rust: .7 }); }
    case 'locker': { const G3 = [74, 86, 70]; return bm(16, 31, 14, [[0, 0, 0, 15, 30, 12, G3], [1, 1, 13, 7, 29, 13, mul(G3, 1.08)], [8, 1, 13, 14, 29, 13, mul(G3, 1.08)], [2, 24, 13, 6, 27, 13, DARK], [9, 24, 13, 13, 27, 13, DARK], [6, 14, 14, 9, 17, 14, [190, 160, 60]], [7, 12, 14, 8, 13, 15, STEEL]], seed, { rust: .35 }); }
    case 'booth': { const f = [[140, 44, 40], [52, 92, 110]][Math.floor(r(9) * 2)], CH = [200, 200, 196]; const b = [[0, 0, 0, 31, 6, 4, DWOOD], [0, 6, 0, 31, 9, 4, f], [0, 9, 0, 31, 18, 2, f], [0, 0, 27, 31, 6, 31, DWOOD], [0, 6, 27, 31, 9, 31, f], [0, 9, 29, 31, 18, 31, f],
        [2, 11, 10, 29, 12, 21, [210, 196, 170]], [2, 11, 10, 29, 11, 10, CH], [2, 11, 21, 29, 11, 21, CH], [15, 0, 15, 16, 10, 16, STEEL], [10, 0, 13, 21, 0, 18, STEEL], [8, 13, 12, 10, 15, 14, [210, 200, 180]], [20, 13, 16, 23, 13, 19, [214, 208, 192]]];
      const tx = 3 + Math.floor(r(10) * 20); b.push([tx, 9, 1, tx + 4, 9, 4, [206, 182, 92]]); return bm(32, 19, 32, b, seed, { rust: .2 }); }
    case 'stool': return bm(16, 14, 16, [[7, 0, 7, 8, 11, 8, STEEL], [4, 0, 4, 11, 0, 11, STEEL], [3, 12, 3, 12, 13, 12, [[140, 44, 40], [52, 92, 110]][Math.floor(r(9) * 2)]]], seed, { rust: .6 });
    case 'workbench': { const b = [[0, 13, 0, 31, 15, 13, [128, 96, 62]], [1, 0, 1, 2, 12, 2, DWOOD], [29, 0, 1, 30, 12, 2, DWOOD], [1, 0, 11, 2, 12, 12, DWOOD], [29, 0, 11, 30, 12, 12, DWOOD], [1, 4, 1, 30, 5, 12, mul(WOOD, .9)],
        [2, 16, 2, 7, 19, 6, [150, 46, 36]], [3, 20, 3, 6, 20, 5, [40, 40, 40]], [24, 16, 3, 29, 17, 9, [70, 72, 74]], [25, 18, 5, 28, 21, 6, [70, 72, 74]], [12, 16, 6, 20, 16, 7, STEEL], [11, 16, 6, 12, 17, 7, [160, 40, 30]], [4, 6, 3, 10, 9, 10, [60, 88, 120]], [18, 6, 2, 26, 8, 11, [150, 120, 80]]];
      return bm(32, 22, 14, b, seed, { rust: .7, dirtY: 5 }); }
    case 'shelfunit': return bm(16, 30, 8, [[0, 0, 0, 15, 29, 7, DWOOD], [1, 1, 1, 14, 28, 7, null], [1, 9, 1, 14, 9, 7, DWOOD], [1, 19, 1, 14, 19, 7, DWOOD], [2, 10, 2, 4, 15, 6, [140, 60, 44]], [5, 10, 2, 6, 14, 6, [70, 90, 110]], [9, 20, 2, 13, 21, 6, [190, 180, 160]], [3, 1, 2, 7, 4, 6, [150, 120, 80]]], seed);
    default: return extraFurn(type, seed, cond, clean, tint, v);
  }
}
export function rugModel(w, d, seed) { const c = [[120, 60, 50], [70, 80, 96], [118, 100, 64]][Math.floor(h3(seed, 2, 2) * 3)];
  return voxMesh(Math.round(w * 16), 1, Math.round(d * 16), 1 / 16, (x, y, z) => { const W = Math.round(w * 16), D = Math.round(d * 16); const edge = x < 2 || z < 2 || x >= W - 2 || z >= D - 2; const band = x === 4 || z === 4 || x === W - 5 || z === D - 5;
    if (vn3(x * .2, 0, z * .2, seed) > .78) return null; return weather(edge ? mul(c, .7) : band ? [196, 178, 140] : c, x, y, z, seed, { rust: 0 }); }, w / 2, 0, d / 2); }
export function clutterModel(seed) { return voxMesh(16, 2, 16, 1 / 16, (x, y, z) => { const h = h3(x >> 1, z >> 1, seed); if (y === 1) return h < .05 ? [150, 46, 36] : null;
  if (h < .14) return [216, 210, 194]; if (h < .2) return [120, 96, 70]; if (h < .23) return [80, 100, 120]; return null; }, .5, 0, .5); }

// ---- small props (decor, no collision) ----
export function smallProp(type, seed, cond = 2, v, tx) { const r = k => h3(seed, k, 21); const bm = (nx, ny, nz, b, o = {}) => boxModel(nx, ny, nz, b, seed, { ...o, cond });
  const PL = [220, 214, 198], MUG = [[180, 60, 50], [70, 100, 130], [210, 200, 170]];
  switch (type) {
    case 'kclutter': { const b = []; const items = 3 + Math.floor(r(1) * 4);
      for (let i = 0; i < items; i++) { const x = 1 + Math.floor(r(10 + i) * 11), z = 1 + Math.floor(r(20 + i) * 11), t = Math.floor(r(30 + i) * 6);
        if (t === 0) b.push([x, 0, z, x + 3, 0, z + 3, PL], [x, 1, z, x + 3, 1, z + 3, mul(PL, .95)]); // stacked plates
        else if (t === 1) b.push([x, 0, z, x + 1, 2, z + 1, MUG[i % 3]]); // mug
        else if (t === 2) b.push([x, 0, z, x + 3, 2, z + 3, [70, 70, 72]], [x + 1, 2, z + 1, x + 2, 2, z + 2, [40, 40, 42]], [x + 4, 1, z + 1, x + 6, 1, z + 1, [50, 50, 52]]); // pot
        else if (t === 3) b.push([x, 0, z, x + 1, 3, z + 1, [150, 140, 120]], [x, 2, z, x + 1, 2, z + 1, [180, 60, 40]]); // can
        else if (t === 4) b.push([x, 0, z, x, 4, z, [60, 110, 70], 1], [x, 5, z, x, 5, z, [60, 110, 70], 1]); // bottle
        else b.push([x, 0, z, x + 4, 0, z + 2, [150, 116, 76]]); } // cutting board
      return bm(16, 6, 16, b, { rust: .5 }); }
    case 'overhead': { const open = r(2) < .4, miss = r(3) < .3; const b = [[0, 0, 0, 15, 10, 6, WOOD], [1, 1, 7, 7, 9, 7, mul(WOOD, 1.1)], [8, 1, 7, 14, 9, 7, mul(WOOD, 1.1)], [6, 2, 8, 6, 3, 8, STEEL], [9, 2, 8, 9, 3, 8, STEEL]];
      if (miss) b.push([8, 1, 1, 14, 9, 7, [26, 22, 18]], [9, 2, 8, 9, 3, 8, null], [9, 1, 2, 11, 3, 4, PL], [12, 1, 2, 13, 3, 3, MUG[0]]); if (open) b.push([1, 1, 7, 7, 9, 7, null], [1, 1, 8, 1, 9, 13, mul(WOOD, 1.1)], [6, 2, 8, 6, 3, 8, null], [2, 1, 1, 6, 3, 5, [160, 130, 90]]);
      return bm(16, 11, 14, b); }
    case 'hood': return bm(16, 8, 10, [[0, 4, 0, 15, 7, 9, [160, 158, 150]], [3, 0, 0, 12, 4, 8, [150, 148, 140]], [4, 0, 2, 11, 0, 7, [60, 58, 50]]], { rust: 1.2 });
    case 'trashcan': return bm(8, 12, 8, [[0, 0, 0, 7, 9, 7, [70, 72, 70]], [1, 1, 1, 6, 9, 6, null], [1, 7, 1, 6, 11, 6, [30, 30, 32]], [2, 10, 2, 5, 12, 4, [200, 190, 170]]], { rust: 1 });
    case 'clothes': { const b = []; for (let i = 0; i < 6; i++) { const x = Math.floor(r(i) * 10), z = Math.floor(r(i + 9) * 10), c = [[120, 60, 50], [60, 80, 110], [180, 170, 150], [80, 90, 60], [40, 40, 46]][i % 5]; b.push([x, 0, z, x + 5, i % 2, z + 4, c]); } return bm(16, 3, 16, b, { rust: 0 }); }
    case 'suitcase': return bm(12, 10, 6, [[0, 0, 0, 11, 8, 5, [70, 52, 40]], [0, 4, 0, 11, 4, 5, mul([70, 52, 40], .7)], [4, 9, 2, 7, 9, 3, DARK]], { rust: .2 });
    case 'teddy': { const T = [150, 110, 70]; return boxModel(8, 9, 6, [[2, 0, 1, 5, 4, 4, T], [1, 0, 1, 2, 2, 2, T], [5, 0, 1, 6, 2, 2, T], [2, 5, 1, 5, 8, 4, T], [1, 8, 2, 2, 9, 3, T], [5, 8, 2, 6, 9, 3, T], [3, 6, 5, 4, 6, 5, DARK]], seed, { cond: 3, rust: 0 }); }
    case 'towel': return bm(10, 2, 8, [[0, 0, 0, 9, 1, 7, [[150, 170, 180], [200, 160, 150], [210, 206, 190]][Math.floor(r(1) * 3)]]], { rust: 0 });
    case 'hydrant': return bm(8, 13, 8, [[1, 0, 1, 6, 1, 6, [150, 40, 32]], [2, 2, 2, 5, 9, 5, [180, 46, 36]], [1, 10, 1, 6, 10, 6, [170, 44, 34]], [3, 11, 3, 4, 12, 4, [190, 160, 60]], [0, 6, 3, 7, 7, 4, [170, 44, 34]]], { rust: 1.5, dirtY: 3 });
    case 'bin': return bm(10, 16, 10, [[0, 0, 0, 9, 13, 9, [52, 70, 56]], [1, 2, 1, 8, 13, 8, null], [1, 12, 1, 8, 15, 8, [32, 32, 34]], [3, 15, 3, 6, 16, 6, [200, 190, 170]]], { rust: 1.2, dirtY: 4 });
    case 'mailbox': return bm(10, 20, 9, [[1, 0, 1, 2, 6, 2, DARK], [7, 0, 1, 8, 6, 2, DARK], [1, 0, 6, 2, 6, 7, DARK], [7, 0, 6, 8, 6, 7, DARK], [0, 7, 0, 9, 16, 8, [52, 72, 110]], [0, 17, 1, 9, 19, 7, [52, 72, 110]], [2, 13, 9, 7, 14, 9, [30, 30, 32]]], { rust: 1.1 });
    case 'bench': return bm(32, 14, 10, [[2, 0, 2, 3, 6, 7, DARK], [28, 0, 2, 29, 6, 7, DARK], [0, 6, 1, 31, 6, 3, WOOD], [0, 6, 5, 31, 6, 7, WOOD], [0, 6, 9, 31, 6, 9, null], [2, 7, 8, 3, 13, 9, DARK], [28, 7, 8, 29, 13, 9, DARK], [0, 10, 9, 31, 11, 9, WOOD], [0, 13, 9, 31, 13, 9, WOOD], [12, 6, 1, 15, 6, 7, null]], { rust: 1 });
    case 'cone': return bm(6, 10, 6, [[0, 0, 0, 5, 0, 5, [30, 30, 30]], [1, 1, 1, 4, 3, 4, [220, 100, 40]], [2, 4, 2, 3, 5, 3, [236, 232, 222]], [2, 6, 2, 3, 9, 3, [220, 100, 40]]], { rust: 0, dirtY: 4 });
    case 'register': return bm(10, 8, 10, [[0, 0, 0, 9, 3, 9, [60, 60, 62]], [1, 4, 1, 8, 5, 6, [80, 80, 82]], [2, 6, 0, 7, 8, 2, [40, 40, 42]], [3, 7, 0, 6, 7, 0, [90, 150, 90], 1], [0, 0, 9, 9, 1, 12, [70, 70, 72]]], { rust: .8 });
    case 'cart': { const b = [[0, 6, 0, 15, 6, 9, STEEL]]; for (let x = 0; x <= 15; x += 3) b.push([x, 6, 0, x, 14, 0, STEEL], [x, 6, 9, x, 14, 9, STEEL]); for (let z = 0; z <= 9; z += 3) b.push([0, 6, z, 0, 14, z, STEEL], [15, 6, z, 15, 14, z, STEEL]);
      b.push([0, 14, 0, 15, 14, 9, STEEL], [1, 7, 1, 14, 13, 8, null], [16, 14, 0, 17, 14, 9, [120, 40, 34]], [1, 0, 1, 1, 5, 1, DARK], [14, 0, 1, 14, 5, 1, DARK], [1, 0, 8, 1, 5, 8, DARK], [14, 0, 8, 14, 5, 8, DARK]); return bm(18, 15, 10, b, { rust: 1.3 }); }
    case 'grave': return bm(16, 18, 24, [[2, 0, 2, 13, 2, 21, [84, 64, 44]], [7, 0, 2, 8, 17, 3, [110, 86, 60]], [3, 12, 2, 12, 13, 3, [110, 86, 60]], [5, 3, 18, 6, 4, 19, [190, 60, 60]], [9, 3, 17, 10, 4, 18, [220, 200, 90]], [6, 3, 15, 9, 3, 16, [80, 100, 50]]], { rust: 0 });
    case 'letter': return bm(6, 1, 8, [[0, 0, 0, 5, 0, 7, [222, 214, 190]], [1, 1, 1, 4, 1, 1, [60, 50, 40]]], { rust: 0 });
    case 'rubble': { const b = []; for (let i = 0; i < 9; i++) { const x = Math.floor(r(i) * 12), z = Math.floor(r(i + 20) * 12), h = 1 + Math.floor(r(i + 40) * 3); b.push([x, 0, z, x + 2 + (i % 3), h, z + 2, i % 3 ? [130, 62, 46] : [150, 146, 138]]); } return bm(16, 5, 16, b, { rust: 0, dirtY: 2 }); }
    case 'glass': { const b = []; for (let i = 0; i < 14; i++) { const x = Math.floor(r(i) * 15), z = Math.floor(r(i + 30) * 15); b.push([x, 0, z, x + (i % 2), 0, z, [150, 180, 190], 1]); } return bm(16, 1, 16, b, { rust: 0 }); }
    case 'evbox': { const b = []; const n = 2 + Math.floor(r(1) * 3); for (let i = 0; i < n; i++) { const x = (i % 2) * 7, y = Math.floor(i / 2) * 6, k = r(i + 3) < .5; b.push([x, y, 0, x + 6, y + 5, 9, k ? [170, 140, 96] : [160, 132, 92]], [x, y + 3, 9, x + 6, y + 3, 9, [214, 206, 186]]); } return bm(14, 12, 10, b, { rust: 0, dirtY: 3 }); }
    case 'toolwall': { const b = [[0, 0, 0, 31, 15, 0, [120, 96, 64]]]; for (let x = 1; x < 31; x += 2) for (let y = 1; y < 15; y += 2) b.push([x, y, 0, x, y, 0, [70, 56, 40]]);
      b.push([3, 4, 1, 3, 13, 1, [150, 120, 80]], [2, 11, 1, 5, 13, 2, STEEL], [8, 3, 1, 9, 12, 1, STEEL], [8, 10, 1, 11, 11, 2, [170, 40, 30]], [14, 6, 1, 15, 13, 1, STEEL], [13, 12, 1, 17, 13, 2, STEEL], [20, 3, 1, 20, 13, 1, [150, 120, 80]], [19, 12, 1, 22, 13, 2, [60, 60, 62]], [25, 5, 1, 28, 9, 2, [200, 170, 50]], [26, 2, 1, 27, 5, 1, DARK]); return bm(32, 16, 3, b, { rust: .8 }); }
    case 'gascan': return bm(8, 10, 5, [[0, 0, 0, 7, 8, 4, [176, 40, 32]], [1, 9, 1, 3, 9, 3, [176, 40, 32]], [5, 8, 2, 6, 10, 2, [200, 180, 60]], [0, 4, 0, 7, 4, 0, [140, 30, 24]]], { rust: .9 });
    case 'jack': return bm(14, 4, 6, [[0, 0, 0, 13, 1, 5, [170, 46, 36]], [9, 2, 1, 12, 3, 4, [170, 46, 36]], [0, 1, 2, 4, 1, 3, STEEL], [1, 0, 0, 1, 0, 5, DARK], [12, 0, 0, 12, 0, 5, DARK]], { rust: 1 });
    case 'coffee': return bm(10, 14, 10, [[0, 0, 0, 9, 1, 9, [40, 40, 42]], [6, 2, 0, 9, 13, 9, [52, 52, 54]], [0, 12, 0, 9, 13, 9, [52, 52, 54]], [1, 2, 2, 5, 7, 7, [180, 196, 200], 1], [1, 3, 2, 5, 5, 7, [60, 36, 20]], [2, 10, 9, 4, 11, 9, [180, 60, 40]]], { rust: .7 });
    case 'rolldoor': { const b = []; for (let y = 0; y < 14; y++) b.push([0, y, 0, 47, y, 2, y % 2 ? [150, 152, 148] : [130, 132, 128]]); b.push([0, 0, 3, 47, 0, 3, [60, 60, 60]], [20, 1, 3, 27, 1, 4, STEEL]);
      for (let i = 0; i < 6; i++) { const x = Math.floor(r(i) * 44); b.push([x, 0, 0, x + 3, 2 + Math.floor(r(i + 9) * 4), 2, null]); } return boxModel(48, 15, 5, b, seed, { cond: 3, rust: 1.2, dirtY: 6 }); }
    case 'litter': { const b = []; for (let i = 0; i < 10; i++) { const x = Math.floor(r(i) * 14), z = Math.floor(r(i + 30) * 14), c = [[214, 208, 190], [160, 120, 80], [180, 60, 44], [80, 110, 130], [210, 190, 90]][i % 5]; b.push([x, 0, z, x + 1 + (i % 2), i % 4 === 0 ? 1 : 0, z + 1, c]); } return bm(16, 2, 16, b, { rust: 0 }); }
    default: return extraProp(type, seed, cond, v, tx);
  }
}

// ---- asset list batch 3: storage, appliances, building damage, kitchen clutter, street objects ----
const CARD = [166, 128, 84], TAPE = [200, 176, 128], OLIVE = [84, 92, 58], WHT = [212, 208, 196], RED2 = [160, 40, 34], CHROME = [176, 178, 176], COPPER = [170, 100, 60], POLE = [96, 98, 96], CONC = [150, 148, 140];
const BOOKC = [[120, 40, 34], [52, 70, 100], [70, 90, 56], [150, 120, 70], [90, 60, 80], [196, 186, 150], [40, 40, 44], [160, 90, 40]];
function extraFurn(type, seed, cond, clean, tint, v) { const r = k => h3(seed, k, 13); const bm = (nx, ny, nz, b, o = {}) => boxModel(nx, ny, nz, b, seed, { ...o, cond, clean, tint });
  switch (type) {
    case 'cardbox': { const wet = r(1) < .35, open = r(2) < .4, three = r(3) < .5, b = [[0, 0, 0, 15, 9, 13, CARD], [0, 9, 6, 15, 9, 7, TAPE], [4, 4, 14, 8, 6, 14, [222, 216, 200]], [0, 0, 14, 15, 9, 14, mul(CARD, .94)], [4, 4, 14, 8, 6, 14, [222, 216, 200]]];
      if (wet) b.push([0, 0, 0, 15, 3, 14, mul(CARD, .72)]);
      b.push([2, 10, 2, 12, 17, 11, mul(CARD, 1.05)]); if (open) b.push([3, 12, 3, 11, 17, 10, null], [3, 12, 3, 11, 14, 10, [120, 110, 96]], [2, 18, 2, 12, 21, 2, mul(CARD, 1.05)], [2, 18, 11, 12, 20, 11, mul(CARD, .98)]); else b.push([2, 17, 6, 12, 17, 7, TAPE]);
      if (three && !open) b.push([4, 18, 3, 11, 22, 9, mul(CARD, .9)], [4, 22, 6, 11, 22, 6, TAPE]); return bm(16, 23, 15, b, { rust: 0, dirtY: 3 }); }
    case 'crate2': { const W2 = mul(WOOD, 1.12), b = [[1, 0, 1, 14, 11, 12, mul(WOOD, .8)], [0, 0, 0, 1, 11, 13, DWOOD], [14, 0, 0, 15, 11, 13, DWOOD], [1, 0, 13, 14, 2, 13, W2], [1, 4, 13, 14, 6, 13, W2], [1, 8, 13, 14, 11, 13, W2], [1, 0, 0, 14, 2, 0, W2], [1, 4, 0, 14, 6, 0, W2], [1, 8, 0, 14, 11, 0, W2], [1, 12, 1, 14, 12, 12, W2]];
      for (let x = 2; x < 14; x += 4) b.push([x, 12, 1, x, 12, 12, DWOOD]); b.push([5, 5, 14, 10, 5, 14, [40, 36, 30]], [6, 7, 14, 9, 7, 14, [40, 36, 30]]);
      if (r(4) < .4) b.push([2, 12, 2, 13, 12, 11, null], [2, 11, 2, 13, 11, 11, [196, 168, 96]], [3, 12, 4, 6, 13, 7, [150, 140, 120]]); return bm(16, 14, 15, b, { rust: .3 }); }
    case 'tote': { const C = [[60, 90, 130], [110, 112, 110], [170, 176, 170], [150, 60, 46]][Math.floor(r(1) * 4)], b = [[1, 0, 1, 14, 8, 11, C], [0, 8, 0, 15, 8, 12, mul(C, .9)], [0, 5, 4, 0, 6, 8, mul(C, .8)], [15, 5, 4, 15, 6, 8, mul(C, .8)]];
      if (r(2) < .45) b.push([2, 2, 2, 13, 8, 10, null], [2, 2, 2, 13, 5, 10, [[120, 60, 50], [60, 80, 110], [190, 180, 150]][Math.floor(r(3) * 3)]], [0, 9, 2, 15, 9, 12, null]); else b.push([0, 9, 1, 15, 9, 11, mul(C, .85)], [6, 9, 5, 9, 10, 7, mul(C, .7)]);
      return bm(16, 11, 13, b, { rust: 0, dirtY: 2 }); }
    case 'mlocker': { const G = [[92, 104, 110], [110, 112, 104], [74, 86, 70]][Math.floor(r(1) * 3)], b = [[0, 0, 0, 15, 30, 12, G], [1, 1, 13, 7, 29, 13, mul(G, 1.07)], [8, 1, 13, 14, 29, 13, mul(G, 1.07)], [7, 1, 13, 8, 29, 13, mul(G, .7)]];
      for (const x0 of [2, 9]) for (let y = 24; y <= 28; y += 2) b.push([x0, y, 14, x0 + 4, y, 14, DARK]); b.push([6, 13, 14, 6, 16, 14, STEEL], [9, 13, 14, 9, 16, 14, STEEL], [2, 19, 14, 5, 20, 14, [214, 206, 186]]);
      if (r(2) < .35) b.push([8, 1, 1, 14, 29, 14, null], [8, 20, 1, 14, 20, 12, G], [9, 6, 3, 13, 19, 6, [[84, 92, 58], [60, 60, 70]][Math.floor(r(3) * 2)]], [9, 21, 3, 12, 23, 8, [150, 120, 80]]);
      return bm(16, 31, 15, b, { rust: .5, dirtY: 3 }); }
    case 'safe': { const S = [52, 58, 54]; return bm(16, 15, 15, [[1, 1, 1, 14, 14, 12, S], [2, 2, 13, 13, 13, 13, mul(S, 1.15)], [1, 0, 1, 2, 0, 2, DARK], [13, 0, 1, 14, 0, 2, DARK], [1, 0, 11, 2, 0, 12, DARK], [13, 0, 11, 14, 0, 12, DARK],
      [5, 6, 14, 8, 9, 14, [190, 170, 120]], [6, 7, 14, 7, 8, 14, DARK], [10, 5, 14, 10, 10, 14, CHROME], [10, 7, 14, 11, 7, 14, CHROME], [3, 11, 14, 12, 11, 14, [190, 160, 70]]], { rust: .5 }); }
    case 'chest': { const b = [[0, 0, 1, 15, 8, 12, WOOD], [0, 9, 0, 15, 11, 13, DWOOD], [3, 0, 0, 3, 11, 13, STEEL], [12, 0, 0, 12, 11, 13, STEEL], [7, 6, 13, 8, 8, 14, [190, 160, 60]], [0, 0, 1, 15, 0, 12, DWOOD]];
      if (r(1) < .3) b.push([0, 9, 0, 15, 11, 13, null], [1, 9, 0, 14, 20, 0, DWOOD], [1, 1, 2, 14, 8, 11, null], [1, 1, 2, 14, 4, 11, [[120, 60, 50], [180, 170, 150]][Math.floor(r(2) * 2)]]); return bm(16, 21, 15, b, { rust: .5 }); }
    case 'freezer': { const b = [[0, 0, 0, 31, 13, 14, APPL], [0, 13, 0, 31, 13, 14, mul(APPL, .92)], [12, 11, 15, 19, 11, 15, DARK], [2, 1, 15, 8, 2, 15, DARK], [0, 0, 0, 31, 1, 14, [70, 68, 64]]];
      if (r(1) < .4) b.push([0, 13, 0, 31, 13, 14, null], [1, 2, 2, 30, 13, 13, null], [2, 2, 3, 29, 3, 12, [140, 160, 168]], [4, 4, 4, 9, 6, 8, [120, 90, 70]], [14, 4, 6, 20, 5, 11, [170, 60, 50]], [22, 4, 3, 26, 7, 7, [196, 190, 170]], [0, 14, 0, 31, 26, 1, APPL], [12, 22, 2, 19, 22, 2, DARK]);
      return bm(32, 27, 16, b, { rust: .7, dirtY: 4 }); }
    case 'dishwasher': { const b = [[0, 0, 0, 15, 13, 13, mul(STEEL, 1.1)], [0, 14, 0, 15, 15, 15, [128, 124, 116]], [1, 1, 14, 14, 12, 14, mul(STEEL, 1.2)], [1, 11, 14, 14, 12, 14, DARK], [3, 10, 15, 12, 10, 15, DARK], [12, 11, 15, 12, 11, 15, [120, 200, 120]], [0, 0, 14, 15, 0, 14, DARK]];
      if (r(1) < .4) b.push([1, 1, 14, 14, 9, 14, null], [1, 1, 1, 14, 9, 13, null], [1, 2, 2, 14, 2, 13, STEEL], [1, 6, 2, 14, 6, 13, STEEL], [3, 3, 4, 3, 6, 11, [220, 214, 198]], [5, 3, 4, 5, 6, 11, [220, 214, 198]], [9, 7, 5, 10, 9, 6, [70, 100, 130]]);
      return bm(16, 16, 16, b, { rust: .4 }); }
    case 'bookshelf': { const b = [[0, 0, 0, 15, 30, 7, DWOOD], [1, 1, 1, 14, 29, 7, null], [1, 8, 1, 14, 8, 7, DWOOD], [1, 15, 1, 14, 15, 7, DWOOD], [1, 22, 1, 14, 22, 7, DWOOD]];
      for (const y0 of [1, 9, 16, 23]) { let x = 1, i = 0; while (x < 14) { const w = 1 + (r(y0 * 9 + i) < .4 ? 1 : 0), h = 4 + Math.floor(r(y0 * 7 + i) * 3), gap = r(y0 * 5 + i) < .2; if (!gap) { if (r(y0 * 3 + i) < .12 && x < 10) { b.push([x, y0, 2, x + 4, y0, 6, BOOKC[(i + y0) % 8]]); x += 5; } else b.push([x, y0, 2, Math.min(13, x + w - 1), y0 + h - 1, 6, BOOKC[Math.floor(r(y0 + i * 3) * 8)]]); } x += w; i++; } }
      return bm(16, 31, 8, b, { rust: 0 }); }
    case 'waterheater': { const C = [206, 204, 196], b = [[3, 1, 1, 12, 24, 14, C], [1, 1, 3, 14, 24, 12, C], [2, 1, 2, 13, 24, 13, C], [3, 0, 3, 12, 0, 12, DARK], [5, 25, 7, 6, 28, 8, COPPER], [10, 25, 7, 11, 28, 8, COPPER], [6, 10, 14, 9, 15, 14, [200, 170, 70]], [6, 3, 14, 9, 5, 14, DARK], [3, 25, 3, 12, 25, 12, mul(C, .9)]];
      return bm(16, 29, 16, b, { rust: .9, dirtY: 5 }); }
    case 'mcrate': { const O = OLIVE, b = [[0, 0, 0, 15, 10, 13, O], [0, 11, 0, 15, 11, 13, mul(O, .88)], [0, 5, 5, 0, 6, 8, STEEL], [15, 5, 5, 15, 6, 8, STEEL], [7, 8, 14, 8, 10, 14, STEEL], [0, 0, 14, 15, 0, 14, mul(O, .8)]];
      for (let x = 3; x <= 12; x++) if (h3(x, 1, seed, 4) < .7) b.push([x, 4, 14, x, 6, 14, [204, 198, 168]]); return bm(16, 12, 15, b, { rust: .3 }); }
    case 'shower': { const G = [150, 176, 180], br = cond >= 3, b = [[0, 0, 0, 15, 1, 15, [214, 212, 204]], [0, 2, 0, 15, 33, 0, [200, 198, 190]], [0, 2, 0, 0, 33, 15, [200, 198, 190]], [15, 2, 1, 15, 32, 15, G, 1], [1, 2, 15, 14, 32, 15, G, 1], [15, 33, 1, 15, 33, 15, STEEL], [1, 33, 15, 15, 33, 15, STEEL], [6, 28, 1, 9, 28, 3, STEEL], [7, 28, 1, 8, 31, 1, STEEL], [3, 12, 1, 4, 14, 1, STEEL], [7, 2, 7, 8, 2, 8, DARK]];
      if (br) b.push([1, 2, 15, 14, 20, 15, null], [2, 2, 3, 14, 2, 14, [190, 180, 150]]); if (h3(seed, 3, 3) < .5) b.push([1, 2, 1, 1, 10, 6, [70, 90, 60]]); return bm(16, 34, 16, b, { rust: .4, dirtY: 6 }); }
    case 'dryer': return bm(16, 16, 15, [[0, 0, 0, 15, 15, 13, APPL], [0, 13, 0, 15, 15, 2, mul(APPL, .9)], [3, 2, 14, 12, 11, 14, mul(APPL, .92)], [4, 3, 14, 11, 10, 14, [70, 70, 72]], [10, 13, 14, 11, 14, 14, DARK], [3, 13, 14, 5, 14, 14, DARK]], { rust: .7, dirtY: 3 });
    case 'medcrate': return bm(16, 12, 15, [[0, 0, 0, 15, 10, 13, [210, 206, 196]], [0, 11, 0, 15, 11, 13, [196, 192, 182]], [7, 2, 14, 8, 9, 14, RED2], [4, 5, 14, 11, 6, 14, RED2], [2, 9, 14, 3, 10, 14, STEEL], [12, 9, 14, 13, 10, 14, STEEL], [6, 11, 5, 9, 11, 8, RED2]], { rust: .1, dirtY: 3 });
    default: return hospFurn(type, seed, cond, clean, tint, v);
  } }
function extraProp(type, seed, cond, v, tx) { const r = k => h3(seed, k, 23); const bm = (nx, ny, nz, b, o = {}) => boxModel(nx, ny, nz, b, seed, { ...o, cond });
  const PL = [220, 214, 198], FOODC = [[120, 90, 50], [86, 100, 50], [70, 56, 40], [150, 120, 60]];
  switch (type) {
    case 'microwave': { const C = r(1) < .5 ? APPL : [40, 40, 42], b = [[0, 0, 0, 11, 6, 7, C], [1, 1, 8, 7, 5, 8, [30, 36, 38], 1], [8, 1, 8, 10, 5, 8, mul(C, .7)], [9, 4, 8, 9, 4, 8, [120, 200, 120]]];
      if (r(2) < .35) b.push([1, 1, 8, 7, 5, 8, null], [1, 1, 1, 7, 5, 7, null], [1, 1, 2, 7, 1, 7, [210, 204, 190]], [0, 1, 9, 0, 5, 14, C]); return bm(12, 7, 15, b, { rust: .6 }); }
    case 'toaster': return bm(7, 5, 5, [[0, 0, 0, 6, 4, 4, r(1) < .5 ? CHROME : [150, 40, 34]], [1, 4, 1, 5, 4, 1, DARK], [1, 4, 3, 5, 4, 3, DARK], [6, 2, 2, 6, 3, 2, DARK], [1, 4, 1, 3, 5, 1, [180, 140, 80]]], { rust: .8 });
    case 'kettle': return bm(6, 6, 5, [[1, 0, 0, 4, 4, 4, r(1) < .5 ? WHT : CHROME], [0, 2, 2, 0, 3, 2, DARK], [5, 1, 2, 5, 4, 2, DARK], [2, 5, 1, 3, 5, 3, DARK]], { rust: .5 });
    case 'blender': return bm(5, 9, 5, [[0, 0, 0, 4, 2, 4, [40, 40, 42]], [1, 3, 1, 3, 7, 3, [160, 180, 180], 1], [1, 3, 1, 3, 4, 3, [100, 120, 60], 1], [1, 8, 1, 3, 8, 3, [40, 40, 42]]], { rust: .3 });
    case 'dishes': { const b = []; for (let i = 0; i < 5; i++) { const x = Math.floor(r(i) * 6), z = Math.floor(r(i + 9) * 4); b.push([x, i, z, x + 4, i, z + 4, i % 3 === 2 ? [180, 60, 50] : PL]); if (r(i + 20) < .5) b.push([x + 1, i, z + 1, x + 2, i, z + 2, FOODC[i % 4]]); }
      b.push([8, 0, 6, 9, 3, 7, [70, 100, 130]], [1, 0, 7, 6, 0, 7, STEEL]); return bm(11, 6, 9, b, { rust: 0 }); }
    case 'pots': { const P = r(1) < .5 ? [70, 70, 72] : [110, 60, 40]; return bm(16, 5, 16, [[1, 0, 1, 6, 4, 6, P], [2, 1, 2, 5, 4, 5, null], [2, 1, 2, 5, 2, 5, [60, 44, 30]], [0, 4, 3, 0, 4, 4, DARK], [7, 4, 3, 7, 4, 4, DARK], [9, 0, 8, 14, 1, 13, [36, 34, 32]], [10, 1, 9, 13, 1, 12, null], [10, 0, 9, 13, 0, 12, [24, 18, 14]], [11, 1, 14, 12, 1, 15, [36, 34, 32]], [11, 2, 15, 12, 2, 15, [36, 34, 32]]], { rust: 1.2 }); }
    case 'cans': { const b = []; const n = 3 + Math.floor(r(1) * 4); for (let i = 0; i < n; i++) { const x = Math.floor(r(i + 2) * 7), z = Math.floor(r(i + 12) * 7), lyi = r(i + 22) < .3, c = [[180, 60, 40], [200, 180, 80], [80, 120, 70], [150, 140, 120]][i % 4];
        if (lyi) b.push([x, 0, z, x + 2, 1, z + 1, c], [x + 3, 0, z, x + 3, 1, z + 1, STEEL]); else { b.push([x, 0, z, x + 1, 2, z + 1, STEEL], [x, 1, z, x + 1, 1, z + 1, c]); if (r(i + 32) < .4) b.push([x, 3, z, x + 1, 3, z, STEEL]); } } return bm(10, 4, 10, b, { rust: 1.6 }); }
    case 'bottles': { const b = []; for (let i = 0; i < 4; i++) { const x = i * 2 + Math.floor(r(i) * 2), z = Math.floor(r(i + 5) * 3), c = [[60, 110, 70], [120, 80, 40], [170, 190, 196], [200, 200, 204]][Math.floor(r(i + 9) * 4)], g = c[2] < 100 || c[0] > 150 ? 1 : 0;
        if (r(i + 15) < .3) b.push([x, 0, z, x + 3, 0, z, c, g]); else b.push([x, 0, z, x, 4, z, c, g], [x, 5, z, x, 6, z, c, g]); } return bm(12, 7, 5, b, { rust: 0 }); }
    case 'jars': { const b = []; for (let i = 0; i < 3; i++) { const x = i * 3; b.push([x, 0, 0, x + 1, 2, 1, [170, 190, 180], 1], [x, 0, 0, x + 1, 1, 1, FOODC[(i + Math.floor(r(1) * 4)) % 4], 1], [x, 3, 0, x + 1, 3, 1, [190, 160, 70]]); } return bm(9, 4, 2, b, { rust: .3 }); }
    case 'cereal': { const b = []; for (let i = 0; i < 3; i++) { const x = i * 4, c = [[200, 140, 50], [70, 110, 170], [190, 60, 50]][(i + Math.floor(r(1) * 3)) % 3]; if (r(i + 3) < .3) b.push([x, 0, 0, x + 6, 2, 3, c]); else b.push([x, 0, 0, x + 2, 7, 3, c], [x, 5, 3, x + 2, 6, 3, [230, 220, 190]]); } return bm(13, 8, 4, b, { rust: 0 }); }
    case 'rotfood': return bm(8, 4, 8, [[1, 0, 1, 6, 1, 6, [180, 160, 130]], [2, 1, 2, 5, 1, 5, null], [2, 1, 2, 3, 2, 3, [90, 70, 40]], [4, 1, 3, 5, 2, 4, [86, 100, 50]], [3, 2, 4, 4, 3, 5, [110, 80, 40]], [2, 2, 2, 2, 2, 2, [200, 210, 190]], [5, 1, 1, 7, 1, 2, [70, 60, 30]]], { rust: 0 });
    case 'meal': { const b = []; for (const [x, z] of [[1, 2], [9, 9]]) b.push([x, 0, z, x + 4, 0, z + 4, PL], [x + 1, 1, z + 1, x + 2, 1, z + 2, FOODC[Math.floor(r(x) * 4)]], [x + 3, 1, z + 2, x + 3, 1, z + 3, [90, 110, 60]], [x + 6, 0, z, x + 6, 0, z + 4, STEEL]);
      b.push([12, 0, 2, 12, 3, 2, [170, 190, 196], 1], [3, 0, 11, 4, 2, 12, [180, 60, 50]], [6, 0, 6, 9, 0, 7, [214, 206, 186]]); return bm(16, 4, 16, b, { rust: 0 }); }
    case 'planks': { const b = []; for (let i = 0; i < 5; i++) { const z = Math.floor(r(i) * 12), x = Math.floor(r(i + 7) * 6), l = 8 + Math.floor(r(i + 14) * 10), y = i % 2; b.push([x, y, z, x + l, y, z + 2, i % 2 ? WOOD : mul(WOOD, 1.2)]); if (r(i + 21) < .5) b.push([x + l, y, z + 1, x + l + 1, y, z + 1, mul(WOOD, 1.3)]); } return bm(26, 3, 16, b, { rust: .3 }); }
    case 'ctiles': { const b = []; for (let i = 0; i < 4; i++) { const x = Math.floor(r(i) * 14), z = Math.floor(r(i + 4) * 14); b.push([x, i % 2, z, x + 8, i % 2, z + 8, i ? [204, 200, 188] : [190, 182, 160]]); for (let k = 0; k < 4; k++) b.push([x + Math.floor(r(i * 9 + k) * 8), i % 2, z + Math.floor(r(i * 7 + k) * 8), x + Math.floor(r(i * 9 + k) * 8), i % 2, z + Math.floor(r(i * 7 + k) * 8), [150, 140, 120]]); }
      b.push([10, 0, 2, 13, 2, 4, [170, 160, 140]]); return bm(24, 3, 24, b, { rust: 0 }); }
    case 'drywall': { const b = []; for (let i = 0; i < 6; i++) { const x = Math.floor(r(i) * 14), z = Math.floor(r(i + 6) * 12), w = 2 + Math.floor(r(i + 12) * 4); b.push([x, 0, z, x + w, i % 3, z + 2, i % 2 ? [214, 210, 200] : [196, 186, 160]]); } for (let i = 0; i < 20; i++) b.push([Math.floor(r(i + 40) * 18), 0, Math.floor(r(i + 60) * 16), Math.floor(r(i + 40) * 18), 0, Math.floor(r(i + 60) * 16), [220, 216, 206]]);
      return bm(19, 3, 17, b, { rust: 0 }); }
    case 'garbage': { const b = []; for (let i = 0; i < 6; i++) { const x = Math.floor(r(i) * 12), z = Math.floor(r(i + 6) * 10), s = 4 + Math.floor(r(i + 12) * 3); b.push([x, 0, z, x + s, s - 1 - (i % 2), z + s, i % 3 === 2 ? [70, 76, 60] : [30, 30, 32]], [x + 1, s - 1 - (i % 2), z + 1, x + 2, s - (i % 2), z + 2, [30, 30, 32]]); }
      for (let i = 0; i < 12; i++) { const x = Math.floor(r(i + 30) * 20), z = Math.floor(r(i + 50) * 18); b.push([x, 0, z, x + 1 + (i % 2), i % 3 ? 0 : 2, z + 1, [[214, 208, 190], [166, 128, 84], [180, 60, 44], [80, 110, 130], [150, 140, 120]][i % 5]]); } return bm(22, 8, 20, b, { rust: 1 }); }
    case 'books': { const b = []; for (let i = 0; i < 6; i++) { const x = Math.floor(r(i) * 12), z = Math.floor(r(i + 6) * 12); b.push([x, i % 2, z, x + 3, i % 2, z + 4, BOOKC[Math.floor(r(i + 9) * 8)]], [x, i % 2, z, x, i % 2, z + 4, [220, 214, 198]]); } return bm(16, 2, 17, b, { rust: 0 }); }
    case 'shoes': { const S = [[60, 44, 32], [200, 200, 196], [40, 40, 44]][Math.floor(r(1) * 3)]; return bm(9, 3, 6, [[0, 0, 0, 1, 2, 5, S], [0, 0, 4, 1, 0, 5, mul(S, .7)], [4, 0, 1, 8, 1, 2, S], [4, 0, 1, 4, 2, 2, S]], { rust: 0 }); }
    case 'lamp': { const sh = [[214, 200, 160], [170, 120, 90], [120, 140, 120]][Math.floor(r(1) * 3)], br = r(2) < .3; const b = [[1, 0, 1, 4, 0, 4, [60, 56, 50]], [2, 1, 2, 3, 5, 3, [180, 160, 110]], [0, 6, 0, 5, 9, 5, sh], [1, 6, 1, 4, 9, 4, null]]; if (br) b.push([0, 8, 0, 2, 9, 5, null]); return bm(6, 10, 6, b, { rust: .4 }); }
    case 'hamper': { const C = [190, 170, 130]; return bm(9, 11, 9, [[0, 0, 0, 8, 8, 8, C], [1, 1, 1, 7, 8, 7, null], [1, 4, 1, 7, 9, 7, [[60, 80, 110], [120, 60, 50]][Math.floor(r(1) * 2)]], [2, 9, 2, 5, 10, 4, [200, 196, 186]], [6, 0, 8, 8, 2, 10, [80, 90, 60]], [0, 2, 0, 8, 2, 0, mul(C, .8)], [0, 6, 0, 8, 6, 0, mul(C, .8)]], { rust: 0 }); }
    case 'clock': return bm(5, 4, 3, [[0, 0, 0, 4, 3, 2, r(1) < .5 ? [40, 40, 42] : [150, 40, 34]], [1, 1, 3, 3, 2, 3, [200, 80, 60]], [0, 0, 0, 0, 0, 0, null]], { rust: .3 });
    case 'wires': { const b = []; for (let i = 0; i < 3; i++) { const x = i * 2 + Math.floor(r(i) * 2), l = 10 + Math.floor(r(i + 3) * 14), c = [[30, 30, 32], [150, 40, 30], [200, 196, 186]][i]; b.push([x, 24 - l, 0, x, 23, 0, c]); if (r(i + 7) < .5) b.push([x, 24 - l, 0, x + 1, 24 - l, 0, COPPER]); } b.push([0, 23, 0, 6, 23, 1, [30, 30, 32]]); return bm(8, 24, 2, b, { rust: 0 }); }
    case 'slight': { const b = [[0, 0, 0, 7, 3, 7, CONC], [2, 4, 2, 5, 104, 5, POLE], [3, 100, 3, 34, 102, 4, POLE], [27, 95, 1, 36, 99, 6, [70, 72, 70]], [28, 95, 2, 35, 95, 5, [210, 206, 180], cond < 3 ? 1 : 0], [2, 40, 1, 5, 52, 1, [40, 40, 40]]];
      if (cond >= 3) b.push([29, 95, 2, 33, 95, 4, null]); const m = bm(38, 105, 8, b, { rust: 1.1, dirtY: 6 }); m.position.x = (19 - 3.5) / 16; const g = new THREE.Group(); g.add(m); return g; }
    case 'tlight': { const b = [[0, 0, 0, 7, 3, 7, CONC], [2, 4, 2, 5, 92, 5, [200, 170, 60]], [3, 88, 3, 66, 90, 4, [200, 170, 60]], [56, 70, 0, 62, 87, 6, [40, 40, 36]]];
      for (const [y, c] of [[82, [150, 40, 34]], [77, [180, 140, 40]], [72, [50, 120, 60]]]) b.push([57, y, 7, 61, y + 3, 7, c], [57, y + 4, 6, 61, y + 4, 8, [30, 30, 28]]);
      b.push([2, 30, 1, 5, 36, 1, [40, 40, 40]], [6, 40, 2, 8, 46, 5, [40, 40, 36]]); const m = bm(68, 93, 10, b, { rust: .8, dirtY: 6 }); m.position.x = (34 - 3.5) / 16; const g = new THREE.Group(); g.add(m); return g; }
    case 'busstop': { const F = [60, 66, 64], b = [[0, 0, 0, 47, 0, 23, CONC], [1, 1, 1, 2, 38, 2, F], [45, 1, 1, 46, 38, 2, F], [1, 1, 21, 2, 38, 22, F], [45, 1, 21, 46, 38, 22, F], [0, 39, 0, 47, 40, 23, F], [3, 2, 1, 44, 36, 1, [150, 176, 180], 1], [1, 2, 3, 1, 36, 20, [150, 176, 180], 1], [46, 2, 3, 46, 36, 8, [150, 176, 180], 1],
        [6, 8, 3, 40, 9, 8, [120, 90, 60]], [8, 1, 4, 9, 7, 5, F], [38, 1, 4, 39, 7, 5, F], [46, 12, 10, 46, 32, 20, [200, 196, 184]], [46, 14, 12, 46, 30, 18, [60, 90, 120]], [20, 41, 8, 30, 44, 9, [40, 70, 110]], [21, 42, 9, 29, 43, 9, [220, 216, 200]]];
      if (cond >= 2) b.push([10, 14, 1, 22, 30, 1, null], [1, 20, 8, 1, 34, 16, null]); return bm(48, 45, 24, b, { rust: .8, dirtY: 4 }); }
    case 'jersey': return bm(32, 13, 10, [[0, 0, 0, 31, 4, 9, CONC], [0, 5, 2, 31, 8, 7, CONC], [0, 9, 3, 31, 12, 6, CONC], [0, 0, 0, 31, 0, 9, mul(CONC, .8)], [0, 10, 3, 31, 10, 3, [200, 170, 60]]], { rust: .3, dirtY: 5 });
    case 'grail': { const b = [[0, 6, 0, 31, 9, 1, [170, 172, 168]], [0, 7, 0, 31, 7, 0, mul([170, 172, 168], .8)]]; for (const x of [2, 15, 28]) b.push([x, 0, 2, x + 1, 8, 3, [110, 112, 108]]); if (cond >= 3) b.push([12, 6, 0, 19, 9, 1, null], [12, 4, 0, 19, 6, 1, [160, 160, 156]]); return bm(32, 10, 4, b, { rust: 1.2 }); }
    case 'newsbox': { const C = [[60, 90, 140], [170, 50, 40], [60, 110, 70]][Math.floor(r(1) * 3)]; return bm(10, 17, 9, [[1, 0, 1, 2, 6, 2, DARK], [7, 0, 1, 8, 6, 2, DARK], [0, 7, 0, 9, 16, 8, C], [1, 9, 9, 8, 14, 9, [170, 180, 184], 1], [2, 10, 8, 7, 13, 8, [214, 208, 190]], [0, 16, 0, 9, 16, 8, mul(C, .8)], [1, 15, 9, 8, 15, 9, [230, 226, 214]]], { rust: 1 }); }
    case 'phone': { const F = [120, 124, 126], b = [[0, 0, 0, 15, 0, 15, CONC], [0, 1, 0, 1, 37, 1, F], [14, 1, 0, 15, 37, 1, F], [0, 1, 14, 1, 37, 15, F], [14, 1, 14, 15, 37, 15, F], [0, 38, 0, 15, 40, 15, F], [1, 36, 15, 14, 37, 15, [220, 216, 200]], [2, 3, 0, 13, 34, 0, [150, 176, 180], 1], [0, 3, 2, 0, 34, 13, [150, 176, 180], 1], [15, 3, 2, 15, 34, 13, [150, 176, 180], 1],
        [5, 18, 1, 10, 26, 3, [40, 40, 42]], [6, 21, 4, 7, 24, 4, DARK], [7, 12, 2, 7, 18, 2, [30, 30, 32]]]; if (cond >= 2) b.push([2, 10, 0, 9, 24, 0, null], [15, 5, 4, 15, 20, 9, null]); return bm(16, 41, 16, b, { rust: .8 }); }
    case 'ebox': return bm(12, 18, 8, [[0, 0, 0, 11, 16, 7, [86, 104, 80]], [0, 17, 0, 11, 17, 7, mul([86, 104, 80], .8)], [5, 4, 8, 6, 12, 8, DARK], [2, 13, 8, 4, 15, 8, [210, 180, 50]], [3, 14, 8, 3, 14, 8, DARK]], { rust: 1.3, dirtY: 4 });
    case 'meter': return bm(5, 22, 5, [[2, 0, 2, 2, 15, 2, DARK], [0, 15, 0, 4, 21, 4, [80, 84, 80]], [1, 17, 4, 3, 19, 4, [150, 176, 180], 1], [1, 21, 1, 3, 21, 3, mul([80, 84, 80], 1.2)]], { rust: 1.4 });
    case 'bollard': return bm(4, 14, 4, [[0, 0, 0, 3, 13, 3, [200, 170, 50]], [0, 10, 0, 3, 11, 3, DARK]], { rust: .9, dirtY: 3 });
    default: return extraProp2(type, seed, cond, v, tx);
  } }

// ---- asset list batch 4: yards, bathroom, laundry, story scenes ----
function extraProp2(type, seed, cond, v, tx) { const r = k => h3(seed, k, 29); const bm = (nx, ny, nz, b, o = {}) => boxModel(nx, ny, nz, b, seed, { ...o, cond });
  const PLW = [206, 204, 196], TERRA = [160, 90, 60], DEADP = [110, 90, 56], GRN = [70, 90, 50];
  switch (type) {
    case 'porchchair': return bm(12, 15, 12, [[0, 6, 1, 11, 6, 11, WOOD], [0, 0, 1, 1, 5, 2, DWOOD], [10, 0, 1, 11, 5, 2, DWOOD], [0, 0, 10, 1, 5, 11, DWOOD], [10, 0, 10, 11, 5, 11, DWOOD], [0, 7, 0, 11, 14, 0, WOOD], [1, 8, 0, 10, 13, 0, null], [2, 8, 0, 2, 13, 0, WOOD], [5, 8, 0, 6, 13, 0, WOOD], [9, 8, 0, 9, 13, 0, WOOD], [0, 9, 1, 0, 9, 11, DWOOD], [11, 9, 1, 11, 9, 11, DWOOD]], { rust: .2 });
    case 'rocker': return bm(12, 18, 16, [[0, 5, 3, 11, 5, 12, WOOD], [0, 0, 0, 0, 0, 15, DWOOD], [11, 0, 0, 11, 0, 15, DWOOD], [0, 1, 1, 0, 1, 1, DWOOD], [11, 1, 1, 11, 1, 1, DWOOD], [0, 1, 14, 0, 1, 14, DWOOD], [11, 1, 14, 11, 1, 14, DWOOD], [0, 1, 4, 0, 4, 4, DWOOD], [11, 1, 4, 11, 4, 4, DWOOD], [0, 1, 11, 0, 4, 11, DWOOD], [11, 1, 11, 11, 4, 11, DWOOD],
      [0, 6, 3, 11, 17, 3, WOOD], [1, 7, 3, 10, 16, 3, null], [2, 7, 3, 2, 16, 3, WOOD], [5, 7, 3, 6, 16, 3, WOOD], [9, 7, 3, 9, 16, 3, WOOD], [0, 9, 4, 0, 9, 12, DWOOD], [11, 9, 4, 11, 9, 12, DWOOD], [2, 6, 5, 9, 6, 11, [140, 60, 50]]], { rust: .2 });
    case 'patiotable': { const b = [[0, 11, 0, 17, 11, 17, PLW], [2, 11, 2, 15, 11, 15, mul(PLW, .95)], [8, 0, 8, 9, 10, 9, STEEL], [5, 0, 5, 12, 0, 12, STEEL]]; if (r(1) < .5) b.push([8, 12, 8, 9, 30, 9, STEEL], [2, 30, 2, 15, 31, 15, [[150, 60, 50], [60, 100, 120], [200, 180, 120]][Math.floor(r(2) * 3)]], [0, 29, 0, 17, 29, 17, null]); return bm(18, 32, 18, b, { rust: .6 }); }
    case 'lawnchair': { const C = r(1) < .6 ? PLW : [60, 100, 70], br = cond >= 3, b = [[0, 6, 1, 9, 6, 9, C], [0, 0, 1, 0, 5, 1, C], [9, 0, 1, 9, 5, 1, C], [0, 0, 9, 0, 5, 9, C], [9, 0, 9, 9, 5, 9, C], [0, 7, 0, 9, 14, 0, C], [0, 9, 1, 0, 9, 9, C], [9, 9, 1, 9, 9, 9, C]]; if (br) b.push([0, 0, 9, 0, 5, 9, null], [9, 0, 9, 9, 3, 9, null], [3, 9, 0, 9, 14, 0, null]); return bm(10, 15, 10, b, { rust: 0, dirtY: 4 }); }
    case 'grill': { const K = [30, 30, 32], b = [[2, 8, 2, 11, 12, 11, K], [3, 9, 3, 10, 12, 10, null], [3, 12, 3, 10, 12, 10, [90, 90, 88]], [1, 0, 1, 1, 8, 1, STEEL], [12, 0, 1, 12, 8, 1, STEEL], [6, 0, 12, 7, 8, 12, STEEL], [1, 0, 1, 2, 1, 2, DARK], [12, 0, 0, 13, 2, 2, DARK]];
      if (r(1) < .5) b.push([2, 13, 2, 11, 16, 11, K], [6, 17, 6, 7, 17, 7, STEEL]); else b.push([2, 13, 12, 11, 20, 13, K]); return bm(14, 21, 14, b, { rust: 1.6 }); }
    case 'planter': { const b = [[0, 0, 0, 23, 6, 7, WOOD], [1, 6, 1, 22, 6, 6, [70, 50, 34]]]; for (let i = 0; i < 6; i++) { const x = 2 + i * 3 + Math.floor(r(i) * 2); b.push([x, 7, 3, x, 9 + Math.floor(r(i + 9) * 4), 3, DEADP]); if (r(i + 20) < .4) b.push([x, 10, 2, x + 1, 10, 4, [140, 110, 60]]); } return bm(24, 14, 8, b, { rust: .3 }); }
    case 'flowerpot': { const b = [[1, 0, 1, 6, 1, 6, mul(TERRA, .9)], [0, 2, 0, 7, 6, 7, TERRA], [1, 3, 1, 6, 6, 6, null], [1, 4, 1, 6, 4, 6, [70, 50, 34]]]; if (r(1) < .7) b.push([3, 5, 3, 3, 9, 3, DEADP], [4, 5, 4, 4, 8, 4, DEADP], [2, 8, 3, 3, 8, 3, DEADP], [4, 9, 4, 5, 9, 4, [150, 120, 70]]); else b.push([1, 4, 1, 6, 4, 6, null], [0, 0, 0, 7, 6, 7, null], [0, 0, 0, 7, 1, 3, TERRA], [2, 0, 4, 6, 0, 7, TERRA]); return bm(8, 10, 8, b, { rust: .2 }); }
    case 'rainbarrel': { const C = r(1) < .5 ? [50, 80, 130] : [60, 70, 60]; return bm(12, 16, 12, [[1, 0, 2, 10, 15, 9, C], [2, 0, 1, 9, 15, 10, C], [1, 4, 1, 10, 4, 10, mul(C, .8)], [1, 11, 1, 10, 11, 10, mul(C, .8)], [3, 15, 3, 8, 15, 8, [40, 40, 42]], [5, 2, 11, 6, 3, 11, STEEL]], { rust: .3, dirtY: 4 }); }
    case 'recycle': { const C = [50, 80, 140]; return bm(10, 17, 12, [[0, 1, 0, 9, 14, 10, C], [0, 15, 0, 9, 15, 11, mul(C, .85)], [1, 0, 0, 2, 1, 2, DARK], [7, 0, 0, 8, 1, 2, DARK], [3, 8, 11, 6, 10, 11, [220, 216, 200]]], { rust: 0, dirtY: 4 }); }
    case 'doghouse': { const b = [[0, 0, 0, 17, 11, 19, WOOD], [1, 1, 1, 16, 10, 18, null], [0, 0, 0, 17, 0, 19, DWOOD], [6, 1, 19, 11, 8, 19, null]]; for (let i = 0; i < 6; i++) b.push([-1 + i, 12 + i, -1, 18 - i, 12 + i, 20, [120, 44, 36]]); b.push([0, 9, 20, 17, 9, 20, DWOOD], [7, 10, 20, 10, 11, 20, [200, 190, 160]]); return boxModel(19, 18, 22, b.map(q => q.map((v, i) => i < 6 && i !== 1 && i !== 4 ? Math.max(0, v + (i === 0 || i === 3 ? 0 : 0)) : v)), seed, { cond, rust: .3 }); }
    case 'dogbowl': return bm(6, 2, 6, [[0, 0, 0, 5, 1, 5, [170, 50, 40]], [1, 1, 1, 4, 1, 4, null], [8, 0, 1, 8, 0, 1, null]], { rust: .2 });
    case 'swing': { const S2 = [120, 124, 120], br = cond >= 3, b = [[0, 0, 0, 1, 36, 1, S2], [0, 0, 22, 1, 36, 23, S2], [46, 0, 0, 47, 36, 1, S2], [46, 0, 22, 47, 36, 23, S2], [0, 36, 11, 47, 37, 12, S2]];
      for (let i = 0; i < 18; i++) { b.push([0, i * 2, Math.round(i * .6), 1, i * 2 + 1, Math.round(i * .6), S2], [0, i * 2, 23 - Math.round(i * .6), 1, i * 2 + 1, 23 - Math.round(i * .6), S2], [46, i * 2, Math.round(i * .6), 47, i * 2 + 1, Math.round(i * .6), S2], [46, i * 2, 23 - Math.round(i * .6), 47, i * 2 + 1, 23 - Math.round(i * .6), S2]); }
      b.push([0, 0, 1, 1, 34, 21, null], [46, 0, 1, 47, 34, 21, null], [0, 36, 0, 1, 37, 23, S2], [46, 36, 0, 47, 37, 23, S2]);
      for (const x of [12, 30]) { b.push([x, 8, 11, x, 35, 11, DARK], [x + 6, 8, 11, x + 6, 35, 11, DARK], [x, 7, 10, x + 6, 7, 13, [170, 50, 40]]); } if (br) b.push([30, 8, 11, 30, 35, 11, null], [30, 7, 10, 36, 7, 13, null], [34, 1, 12, 37, 1, 15, [170, 50, 40]], [36, 2, 11, 36, 35, 11, DARK]);
      return bm(48, 38, 24, b, { rust: 1.4 }); }
    case 'slide': { const C = [200, 160, 40], b = [[0, 0, 0, 1, 26, 1, STEEL], [8, 0, 0, 9, 26, 1, STEEL], [0, 0, 8, 1, 26, 9, STEEL], [8, 0, 8, 9, 26, 9, STEEL], [0, 20, 0, 9, 20, 9, [120, 90, 60]]];
      for (let y = 3; y < 20; y += 4) b.push([1, y, 9, 8, y, 9, STEEL]); for (let i = 0; i < 20; i++) b.push([2, 20 - i, 10 + i, 7, 20 - i, 10 + i, C], [1, 21 - i, 10 + i, 1, 21 - i, 10 + i, C], [8, 21 - i, 10 + i, 8, 21 - i, 10 + i, C]); b.push([1, 21, 0, 1, 24, 9, STEEL], [8, 21, 0, 8, 24, 9, STEEL]);
      return bm(10, 27, 31, b, { rust: 1 }); }
    case 'tramp': { const b = [], R = 23; for (let x = 0; x < 48; x++) for (let z = 0; z < 48; z++) { const d = Math.hypot(x - 23.5, z - 23.5); if (d < R - 2) b.push([x, 10, z, x, 10, z, cond >= 3 && h3(x >> 2, z >> 2, seed) < .3 ? null : [30, 30, 34]]); else if (d < R) b.push([x, 10, z, x, 10, z, [60, 100, 160]]); }
      for (const [x, z] of [[6, 6], [41, 6], [6, 41], [41, 41]]) b.push([x, 0, z, x, 9, z, STEEL]); return bm(48, 11, 48, b, { rust: .8 }); }
    case 'clothesline': { const b = [[0, 0, 0, 0, 26, 0, STEEL], [63, 0, 0, 63, 26, 0, STEEL], [0, 26, -3, 0, 26, 3, STEEL], [63, 26, -3, 63, 26, 3, STEEL], [0, 26, -2, 63, 26, -2, [200, 196, 186]], [0, 26, 2, 63, 26, 2, [200, 196, 186]]];
      const CL = [[200, 196, 186], [120, 60, 50], [60, 80, 110], [190, 170, 110], [80, 90, 60]]; let x = 4; for (let i = 0; i < 7; i++) { const w = 4 + Math.floor(r(i) * 6), h = 6 + Math.floor(r(i + 9) * 8), z = i % 2 ? 2 : -2; if (r(i + 30) < .25) { x += w; continue; } b.push([x, 26 - h, z, x + w, 25, z, CL[i % 5]]); x += w + 2; if (x > 58) break; }
      return boxModel(64, 27, 8, b.map(q => [q[0], q[1], q[2] + 4, q[3], q[4], q[5] + 4, q[6]]), seed, { cond, rust: .8 }); }
    case 'firewood': { const b = []; for (let y = 0; y < 4; y++) for (let z = 0; z < 2; z++) for (let x = 0; x < 9; x++) { const xx = x * 3 + (y % 2), yy = y * 3; b.push([xx, yy, z * 8, xx + 2, yy + 2, z * 8 + 7, (x + y) % 3 ? [110, 80, 50] : [140, 104, 66]], [xx + 1, yy + 1, z * 8 + 7, xx + 1, yy + 1, z * 8 + 7, [190, 160, 110]]); } return bm(28, 12, 16, b, { rust: 0 }); }
    case 'stump': { const b = [[1, 0, 2, 10, 6, 9, [100, 74, 48]], [2, 0, 1, 9, 6, 10, [100, 74, 48]], [2, 7, 2, 9, 7, 9, [180, 150, 100]], [4, 7, 4, 7, 7, 7, [150, 120, 80]]]; if (r(1) < .6) b.push([5, 8, 5, 5, 16, 5, [120, 86, 54]], [3, 7, 4, 7, 9, 6, STEEL]); return bm(12, 17, 12, b, { rust: .3 }); }
    case 'propane': return bm(20, 13, 10, [[2, 3, 1, 17, 11, 8, PLW], [0, 4, 2, 1, 10, 7, PLW], [18, 4, 2, 19, 10, 7, PLW], [3, 0, 2, 4, 3, 7, STEEL], [15, 0, 2, 16, 3, 7, STEEL], [9, 12, 4, 10, 12, 5, [150, 150, 146]], [8, 11, 3, 11, 11, 6, [190, 160, 60]]], { rust: .8 });
    case 'birdbath': return bm(10, 12, 10, [[4, 0, 4, 5, 8, 5, CONC], [2, 0, 2, 7, 1, 7, CONC], [0, 9, 0, 9, 11, 9, CONC], [1, 10, 1, 8, 11, 8, null], [1, 10, 1, 8, 10, 8, [80, 90, 70]]], { rust: 0, dirtY: 6 });
    case 'gnome': return bm(6, 12, 6, [[1, 0, 1, 4, 5, 4, [60, 90, 130]], [1, 6, 1, 4, 8, 4, [220, 180, 150]], [1, 6, 4, 4, 7, 4, [230, 230, 224]], [2, 9, 2, 3, 11, 3, [170, 40, 34]], [1, 9, 1, 4, 9, 4, [170, 40, 34]]], { rust: 0, dirtY: 3 });
    case 'picket': { const b = [[0, 4, 0, 15, 4, 0, PLW], [0, 9, 0, 15, 9, 0, PLW]]; for (let x = 0; x < 16; x += 3) { if (cond >= 3 && h3(x, seed, 2) < .4) { b.push([x, 0, 1, x + 1, 1, 9, PLW]); continue; } b.push([x, 0, 1, x + 1, 12, 1, PLW], [x, 13, 1, x, 13, 1, PLW]); } return bm(16, 14, 2, b, { rust: 0, dirtY: 4 }); }
    case 'medcab': { const open = r(1) < .45, b = [[0, 0, 0, 9, 11, 2, [200, 198, 190]], [1, 1, 3, 8, 10, 3, [130, 150, 154], 1]]; if (open) b.push([1, 1, 3, 8, 10, 3, null], [1, 1, 1, 8, 10, 2, null], [1, 5, 1, 8, 5, 2, [200, 198, 190]], [2, 1, 1, 2, 3, 1, [200, 120, 60]], [5, 6, 1, 5, 8, 1, [200, 200, 204]], [7, 1, 1, 7, 2, 1, [70, 120, 160]], [-1, 1, 3, -1, 10, 9, [130, 150, 154], 1]); return boxModel(10, 12, 10, b.map(q => q[0] < 0 ? [0, q[1], q[2], 0, q[4], q[5], q[6], q[7]] : q), seed, { cond, rust: .2 }); }
    case 'bclutter': { const b = [[0, 0, 0, 1, 3, 1, [200, 200, 204]], [0, 4, 0, 0, 5, 0, [70, 130, 170]], [1, 4, 1, 1, 5, 1, [200, 80, 60]], [3, 0, 0, 4, 4, 1, [70, 120, 160]], [3, 5, 0, 3, 5, 0, PLW], [6, 0, 0, 7, 3, 1, [230, 200, 120]], [6, 0, 3, 8, 1, 4, [230, 226, 210]]]; if (r(1) < .5) b.push([9, 0, 1, 10, 2, 2, [150, 130, 110]]); return bm(11, 6, 5, b, { rust: 0 }); }
    case 'towelrack': return bm(12, 10, 3, [[0, 8, 0, 0, 9, 2, STEEL], [11, 8, 0, 11, 9, 2, STEEL], [0, 9, 2, 11, 9, 2, STEEL], [2, 1, 2, 9, 9, 2, [[150, 170, 180], [200, 160, 150], [210, 206, 190]][Math.floor(r(1) * 3)]]], { rust: .4 });
    case 'tp': return bm(6, 4, 4, [[0, 2, 0, 5, 2, 0, STEEL], [1, 0, 1, 4, 3, 3, r(1) < .6 ? [230, 226, 214] : [150, 120, 80]]], { rust: .3 });
    case 'ironing': return bm(28, 14, 8, [[0, 12, 0, 27, 12, 7, [190, 200, 210]], [0, 12, 2, 1, 12, 5, [190, 200, 210]], [5, 0, 1, 6, 11, 2, STEEL], [20, 0, 5, 21, 11, 6, STEEL], [12, 5, 3, 14, 6, 4, STEEL], [22, 13, 2, 26, 14, 5, [120, 160, 190]]], { rust: .5 });
    case 'mopbucket': return bm(10, 26, 10, [[0, 0, 0, 9, 6, 9, [220, 190, 40]], [1, 1, 1, 8, 6, 8, null], [1, 2, 1, 8, 2, 8, [90, 100, 90]], [4, 3, 4, 5, 25, 5, [150, 120, 80]], [2, 3, 2, 7, 5, 7, [200, 196, 186]]], { rust: 0 });
    case 'broom': return bm(6, 24, 4, [[2, 6, 1, 3, 23, 2, [150, 120, 80]], [0, 0, 0, 5, 5, 3, [190, 160, 90]], [0, 5, 0, 5, 5, 3, [170, 40, 34]]], { rust: 0 });
    case 'sleeparea': { const b = [[0, 0, 0, 29, 2, 15, [160, 150, 120]], [1, 3, 1, 28, 3, 14, [80, 90, 70]], [2, 3, 1, 8, 5, 6, [200, 196, 186]], [10, 3, 4, 26, 4, 14, [120, 60, 50]], [31, 0, 2, 32, 3, 3, [230, 226, 210]], [31, 4, 2, 31, 4, 2, [255, 200, 120], 2], [34, 0, 8, 35, 2, 9, STEEL], [33, 0, 11, 34, 2, 12, [180, 60, 40]],
        [36, 0, 0, 42, 7, 5, [84, 92, 58]], [37, 2, 6, 41, 5, 6, [70, 78, 50]], [31, 0, 14, 39, 0, 20, [220, 214, 190]], [32, 1, 15, 37, 1, 15, [60, 50, 40]], [26, 0, 17, 29, 3, 19, [60, 110, 70], 1]]; return bm(44, 8, 22, b, { rust: .2 }); }
    case 'memorial': { const b = [[4, 0, 0, 11, 10, 1, [80, 60, 40]], [5, 1, 1, 10, 9, 1, [150, 140, 120]], [6, 3, 1, 9, 7, 1, [110, 100, 90]], [0, 0, 4, 1, 3, 5, [230, 226, 210]], [0, 4, 4, 0, 4, 4, [255, 200, 120], 2], [14, 0, 5, 15, 2, 6, [230, 226, 210]], [14, 3, 5, 14, 3, 5, [255, 200, 120], 2], [3, 0, 8, 12, 1, 11, [60, 90, 50]]];
      for (let i = 0; i < 5; i++) b.push([4 + i * 2, 1, 8 + (i % 2) * 2, 4 + i * 2, 1, 8 + (i % 2) * 2, [[200, 60, 60], [220, 200, 80], [230, 230, 230], [170, 90, 160], [200, 60, 60]][i]]); return bm(16, 11, 12, b, { rust: 0 }); }
    case 'cake': return bm(10, 8, 10, [[0, 0, 0, 9, 0, 9, PLW], [1, 1, 1, 8, 4, 8, [230, 210, 200]], [1, 4, 1, 8, 4, 8, [200, 120, 150]], [6, 1, 1, 8, 4, 3, null], [3, 5, 3, 3, 6, 3, [100, 160, 220]], [5, 5, 4, 5, 6, 4, [230, 200, 80]], [4, 5, 6, 4, 6, 6, [200, 80, 90]], [2, 2, 4, 3, 3, 5, [80, 110, 50]], [5, 5, 3, 5, 5, 3, [120, 140, 80]]], { rust: 0 });
    case 'presents': { const b = []; const C = [[170, 50, 60], [60, 100, 160], [90, 150, 80], [210, 180, 70]]; for (let i = 0; i < 3; i++) { const x = i * 6, h = 3 + i * 2 % 5, c = C[(i + Math.floor(r(1) * 4)) % 4]; b.push([x, 0, i % 2 * 3, x + 4, h, i % 2 * 3 + 4, c], [x + 2, 0, i % 2 * 3, x + 2, h + 1, i % 2 * 3 + 4, [240, 230, 200]], [x, h, i % 2 * 3 + 2, x + 4, h, i % 2 * 3 + 2, [240, 230, 200]]); } return bm(18, 8, 8, b, { rust: 0 }); }
    case 'schoolbag': { const C = [[170, 50, 60], [60, 100, 160], [200, 150, 60], [120, 70, 150]][Math.floor(r(1) * 4)]; return bm(8, 10, 5, [[0, 0, 0, 7, 9, 3, C], [1, 1, 4, 6, 5, 4, mul(C, .8)], [2, 3, 5, 5, 4, 5, [230, 226, 210]], [1, 9, 1, 6, 9, 2, mul(C, .7)], [3, 6, 4, 4, 6, 4, [200, 200, 200]]], { rust: 0 }); }
    case 'toycar': return bm(6, 3, 4, [[0, 1, 0, 5, 1, 3, [190, 40, 34]], [1, 2, 0, 4, 2, 3, [80, 120, 160], 1], [0, 0, 0, 0, 0, 0, DARK], [5, 0, 0, 5, 0, 0, DARK], [0, 0, 3, 0, 0, 3, DARK], [5, 0, 3, 5, 0, 3, DARK]], { rust: .3 });
    case 'eradio': if (EXT.radio) return EXT.radio(); return bm(10, 7, 4, [[0, 0, 0, 9, 5, 3, [190, 90, 40]], [1, 1, 4, 5, 4, 4, DARK], [7, 2, 4, 8, 3, 4, [210, 200, 170]], [8, 6, 1, 8, 6, 1, STEEL], [8, 6, 1, 8, 6, 1, STEEL], [1, 6, 1, 1, 6, 1, DARK], [2, 6, 1, 7, 6, 1, DARK]], { rust: .5 });
    default: return hospProp(type, seed, cond, v, tx);
  } }

// ---- asset list batch 4: more vehicles (box-built at 10 cm voxels, front = +z, same 1.5x world scale as cars) ----
function vbox(nx, ny, nz, boxes, wheels, seed, W) { const S = .1; return voxMesh(nx, ny, nz, S, (x, y, z) => {
    for (const [wz, wr, wy, x0, x1] of wheels) if (x >= x0 && x <= x1) { const d = ((y - wy) ** 2 + (z - wz) ** 2) / (wr * wr); if (d <= 1) { if (W.burnt && d > .45) return null; const rim = x === x0 || x === x1; return d < .3 ? (rim ? [150, 146, 138] : [40, 38, 36]) : d < .45 && rim ? [104, 100, 94] : [30, 28, 27]; } }
    let hit = null; for (const b of boxes) if (x >= b[0] && x <= b[3] && y >= b[1] && y <= b[4] && z >= b[2] && z <= b[5]) hit = b; if (!hit || !hit[6]) return null;
    if (hit[7]) { if (W.burnt) return null; if (hit[7] === 1 && h3(x >> 1, y >> 1, z >> 1, seed + 9) < W.broken) return null; return [...hit[6], hit[7]]; }
    if (W.burnt) { const n = vn3(x * .3, y * .3, z * .3, seed + 3); return n > .58 ? mul(RUST[Math.floor(h3(x, y, z) * 3)], .8) : mix([34, 30, 28], [92, 86, 80], h3(x, y, z, 4) < .2 ? 1 : n * .4); }
    return weather(hit[6], x, y, z, seed, W); }, nx * S / 2, 0, nz * S / 2); }
export function vehModel(kind, seed) { const r = k => h3(seed, k, 31); const GL = [70, 84, 90], DK = [36, 34, 32], BMP = [92, 90, 84], HL = [224, 214, 172], TL = [150, 32, 26];
  const W = { rust: .4 + r(1) * .5, dirtY: 6, fade: .18, lowRust: 6, broken: [0, .15, .35, .6][Math.floor(r(2) * 4)], burnt: false };
  let m, sc = CAR_SCALE; const g = new THREE.Group();
  if (kind === 'van' || kind === 'ambulance' || kind === 'ambopen') { const open = kind === 'ambopen', amb = kind === 'ambulance' || open, P = amb ? [222, 220, 212] : [[206, 202, 192], [120, 130, 140], [150, 110, 70]][Math.floor(r(3) * 3)], NZ = 50;
    const b = [[1, 2, 2, 18, amb ? 21 : 19, amb ? 33 : 40, P], [1, 2, amb ? 34 : 41, 18, 11, 47, P], [2, 12, amb ? 34 : 41, 17, 18, amb ? 38 : 41, P], [2, 12, amb ? 39 : 41, 17, 17, 41, GL, 1],
      [1, 12, amb ? 35 : 34, 1, 17, amb ? 38 : 39, GL, 1], [18, 12, amb ? 35 : 34, 18, 17, amb ? 38 : 39, GL, 1], [1, 3, 1, 18, 4, 1, BMP], [1, 3, 48, 18, 4, 48, BMP], [2, 8, 47, 4, 9, 47, HL, 2], [15, 8, 47, 17, 9, 47, HL, 2], [7, 4, 47, 12, 7, 47, DK],
      [2, 9, 2, 3, 12, 2, TL, 2], [16, 9, 2, 17, 12, 2, TL, 2], [9, 3, 2, 10, amb ? 20 : 18, 2, mul(P, .7)], [1, 3, 22, 1, amb ? 18 : 16, 22, mul(P, .7)], [18, 3, 22, 18, amb ? 18 : 16, 22, mul(P, .7)]];
    if (amb) { const R = [170, 36, 30]; b.push([1, 10, 2, 1, 11, 47, R], [18, 10, 2, 18, 11, 47, R], [1, 13, 15, 1, 19, 17, R], [1, 15, 13, 1, 17, 19, R], [18, 13, 15, 18, 19, 17, R], [18, 15, 13, 18, 17, 19, R], [4, 19, 35, 15, 19, 37, [60, 60, 64]], [5, 20, 35, 8, 20, 37, [200, 40, 30], 2], [11, 20, 35, 14, 20, 37, [40, 70, 200], 2], [2, 9, 2, 17, 9, 2, R]); }
    else if (r(4) < .5) b.push([1, 9, 4, 1, 14, 30, [170, 60, 40]], [18, 9, 4, 18, 14, 30, [170, 60, 40]]);
    if (open) { const IN = [176, 178, 172], R = [170, 36, 30]; // back doors swung right round against the sides; a hollow, looted patient bay
      b.push([2, 4, 2, 17, 20, 32, null], [2, 3, 2, 17, 4, 32, [74, 74, 72]], [2, 21, 2, 17, 21, 32, IN], [2, 5, 33, 17, 20, 33, IN], [2, 5, 5, 3, 19, 31, mul(IN, .92)], [16, 5, 5, 17, 19, 31, mul(IN, .92)],
        [2, 12, 8, 4, 12, 28, [150, 150, 146]], [15, 12, 8, 17, 12, 28, [150, 150, 146]], [7, 5, 8, 12, 6, 26, [60, 60, 62]], [7, 7, 9, 12, 7, 25, [184, 176, 160]], [9, 5, 18, 11, 7, 20, [96, 26, 22]], [14, 5, 24, 16, 8, 27, [196, 40, 34]],
        [0, 4, 2, 0, 20, 10, P], [0, 10, 2, 0, 11, 10, R], [0, 13, 4, 0, 18, 8, GL, 1], [19, 4, 2, 19, 20, 10, P], [19, 10, 2, 19, 11, 10, R], [19, 13, 4, 19, 18, 8, GL, 1]); }
    m = vbox(20, 23, NZ, b, [[11, 3.3, 3.4, 0, 2], [11, 3.3, 3.4, 17, 19], [39, 3.3, 3.4, 0, 2], [39, 3.3, 3.4, 17, 19]], seed, W); g.userData.lightBarY = 2.2; }
  else if (kind === 'reefer') { // refrigerated box truck used as an overflow morgue: back doors open, body bags on the floor and on racks
    const P = [214, 212, 204], BX = [206, 206, 200], IN = [180, 184, 184], BAG = [32, 36, 34], b = [[1, 2, 36, 18, 17, 47, P], [2, 11, 47, 17, 16, 47, GL, 1], [1, 11, 39, 1, 16, 45, GL, 1], [18, 11, 39, 18, 16, 45, GL, 1], [1, 3, 48, 18, 4, 48, BMP], [2, 7, 47, 4, 8, 47, HL, 2], [15, 7, 47, 17, 8, 47, HL, 2], [6, 4, 47, 13, 7, 47, DK],
      [1, 4, 2, 18, 26, 34, BX], [2, 5, 2, 17, 25, 33, null], [2, 4, 2, 17, 4, 33, [86, 86, 84]], [2, 5, 33, 17, 25, 33, IN], [2, 5, 3, 2, 25, 32, IN], [17, 5, 3, 17, 25, 32, IN], [2, 25, 3, 17, 25, 32, mul(IN, .95)], [4, 22, 35, 15, 26, 36, [190, 190, 186]], [5, 23, 37, 14, 25, 37, [40, 40, 40]],
      [1, 14, 4, 1, 17, 32, [70, 110, 150]], [18, 14, 4, 18, 17, 32, [70, 110, 150]], [1, 2, 2, 18, 3, 2, BMP], [2, 9, 2, 3, 11, 2, TL, 2], [16, 9, 2, 17, 11, 2, TL, 2],
      [0, 4, 2, 0, 25, 10, BX], [19, 4, 2, 19, 25, 10, BX], [0, 12, 4, 0, 12, 8, [150, 150, 146]], [19, 12, 4, 19, 12, 8, [150, 150, 146]], [2, 14, 4, 4, 14, 32, [150, 150, 146]], [15, 14, 4, 17, 14, 32, [150, 150, 146]]];
    for (const [x0, z0] of [[4, 4], [10, 4], [4, 18], [10, 18]]) b.push([x0, 5, z0, x0 + 4, 7, z0 + 12, BAG], [x0 + 2, 8, z0, x0 + 2, 8, z0 + 11, [90, 92, 90]], [x0 + 1, 5, z0 - 1 < 2 ? 2 : z0 - 1, x0 + 2, 6, z0 - 1 < 2 ? 2 : z0 - 1, [230, 226, 210]]);
    b.push([5, 8, 6, 9, 9, 15, BAG], [2, 15, 6, 4, 17, 30, BAG], [15, 15, 8, 17, 17, 30, BAG], [10, 4, 2, 14, 4, 5, [96, 26, 22]]);
    m = vbox(20, 27, 50, b, [[8, 3.3, 3.4, 0, 2], [8, 3.3, 3.4, 17, 19], [42, 3.3, 3.4, 0, 2], [42, 3.3, 3.4, 17, 19]], seed, W); }
  else if (kind === 'suv') { const P = [[40, 44, 48], [120, 30, 28], [180, 178, 170], [60, 80, 60]][Math.floor(r(3) * 4)], b = [[1, 3, 2, 18, 10, 46, P], [2, 11, 6, 17, 17, 36, P], [2, 12, 7, 17, 16, 35, GL, 1], [1, 12, 8, 1, 16, 34, GL, 1], [18, 12, 8, 18, 16, 34, GL, 1], [1, 11, 21, 1, 17, 22, P], [18, 11, 21, 18, 17, 22, P], [1, 11, 28, 1, 17, 29, P], [18, 11, 28, 18, 17, 29, P],
      [2, 17, 8, 17, 17, 34, P], [3, 18, 10, 4, 18, 32, DK], [15, 18, 10, 16, 18, 32, DK], [1, 3, 1, 18, 5, 1, BMP], [1, 3, 47, 18, 5, 47, BMP], [2, 8, 46, 4, 9, 46, HL, 2], [15, 8, 46, 17, 9, 46, HL, 2], [6, 5, 46, 13, 8, 46, DK], [2, 8, 2, 3, 10, 2, TL, 2], [16, 8, 2, 17, 10, 2, TL, 2], [7, 6, 1, 12, 9, 1, [140, 140, 136]], [1, 3, 2, 18, 4, 46, DK]];
    m = vbox(20, 19, 48, b, [[11, 3.8, 3.9, 0, 2], [11, 3.8, 3.9, 17, 19], [37, 3.8, 3.9, 0, 2], [37, 3.8, 3.9, 17, 19]], seed, W); }
  else if (kind === 'bus') { const Y = [214, 160, 40], NZ = 82, b = [[1, 3, 2, 18, 21, 79, Y], [1, 9, 2, 18, 9, 79, DK], [1, 3, 1, 18, 5, 1, DK], [1, 3, 80, 18, 5, 80, DK], [2, 13, 79, 17, 19, 79, GL, 1], [2, 8, 79, 4, 9, 79, HL, 2], [15, 8, 79, 17, 9, 79, HL, 2], [2, 13, 2, 17, 19, 2, GL, 1], [3, 22, 4, 16, 22, 76, mul(Y, .92)]];
    for (let z = 8; z < 72; z += 6) b.push([1, 13, z, 1, 18, z + 4, GL, 1], [18, 13, z, 18, 18, z + 4, GL, 1]); b.push([18, 4, 72, 18, 19, 77, [60, 60, 60]], [18, 5, 73, 18, 18, 76, GL, 1], [0, 13, 68, 0, 17, 70, [170, 36, 30]], [1, 6, 10, 1, 7, 70, [30, 30, 30]], [18, 6, 10, 18, 7, 70, [30, 30, 30]]);
    m = vbox(20, 23, NZ, b, [[14, 4, 4, 0, 2], [14, 4, 4, 17, 19], [64, 4, 4, 0, 2], [64, 4, 4, 17, 19]], seed, W); sc = 1.35; }
  else if (kind === 'moto') { const P = [[30, 30, 32], [150, 30, 26], [40, 60, 110]][Math.floor(r(3) * 3)], b = [[2, 4, 4, 3, 6, 15, P], [2, 6, 6, 3, 7, 11, [20, 20, 20]], [1, 6, 11, 4, 8, 13, P], [2, 9, 15, 3, 11, 15, CHR()], [0, 11, 15, 5, 11, 15, DK], [2, 3, 7, 3, 5, 10, [120, 120, 118]], [2, 3, 3, 3, 4, 7, [150, 150, 146]], [2, 4, 15, 3, 9, 15, [150, 150, 146]], [2, 9, 16, 3, 10, 16, HL, 2]];
    m = vbox(6, 13, 20, b, [[3, 2.8, 2.9, 2, 3], [16, 2.8, 2.9, 2, 3]], seed, W); sc = 1.25; }
  else if (kind === 'bike') { const P = [[40, 90, 150], [160, 40, 30], [60, 60, 64]][Math.floor(r(3) * 3)], b = [[2, 4, 4, 2, 4, 13, P], [2, 5, 7, 2, 9, 7, P], [2, 9, 6, 2, 9, 13, P], [2, 4, 13, 2, 11, 13, P], [1, 10, 6, 3, 10, 8, DK], [0, 12, 13, 4, 12, 13, DK], [2, 4, 3, 2, 8, 4, P]];
    m = vbox(5, 13, 18, b, [[3, 3, 3.1, 2, 2], [15, 3, 3.1, 2, 2]], seed, { ...W, rust: 1.2 }); sc = 1.15; }
  else if (kind === 'cardoor' || kind === 'hood' || kind === 'bumper') { const P = [[150, 40, 34], [60, 80, 110], [180, 176, 166], [110, 120, 70]][Math.floor(r(3) * 4)];
    const b = kind === 'cardoor' ? [[0, 0, 0, 9, 0, 11, P], [1, 1, 1, 8, 1, 10, mul(P, .9)], [1, 1, 6, 8, 1, 10, GL, 1], [4, 1, 3, 5, 1, 3, [150, 146, 136]]] : kind === 'hood' ? [[0, 0, 0, 17, 0, 12, P], [1, 1, 1, 16, 1, 11, mul(P, .92)]] : [[0, 0, 0, 17, 1, 1, BMP], [0, 0, 2, 1, 1, 2, BMP], [16, 0, 2, 17, 1, 2, BMP]];
    m = vbox(18, 2, 13, b, [], seed, { ...W, rust: 1.2 }); sc = 1.4; }
  g.add(m); const outer = new THREE.Group(); outer.add(g); outer.scale.setScalar(sc); outer.userData.lightBarY = (kind === 'ambulance' || kind === 'ambopen' ? 2.15 : 0); return outer; }
const CHR = () => [176, 178, 176];

// ================= LIGHT FIXTURES =================
// Studio-placeable lights (decor type 'light'). Built at 1/16 m like furniture; lamp voxels use material slot 2, which the
// decor code swaps per fixture so each one can be on, off, dim or flickering. Ceiling fixtures hang from y = 0 downward
// (model top at 0), wall fixtures face local +z, floor fixtures stand on y = 0.
export const LIGHT_KINDS = {
  panel: { name: 'Ceiling panel', mount: 'ceil', color: 0xe4ecff, lamp: [236, 240, 244], power: 7, range: 9 },
  tube: { name: 'Hanging tube light', mount: 'ceil', color: 0xdcf4e4, lamp: [228, 244, 232], power: 6, range: 8 },
  bulb: { name: 'Bare bulb', mount: 'ceil', color: 0xffc27a, lamp: [255, 222, 160], power: 4, range: 7 },
  emergency: { name: 'Emergency light', mount: 'wall', color: 0xffe2b8, lamp: [255, 240, 210], power: 5, range: 8 },
  beacon: { name: 'Red warning light', mount: 'wall', color: 0xff2a1a, lamp: [255, 70, 50], power: 3.5, range: 7 },
  exit: { name: 'Exit sign', mount: 'wall', color: 0x46ff7a, lamp: [120, 255, 150], power: 1.6, range: 4 },
  worklight: { name: 'Work light', mount: 'floor', color: 0xffe2a8, lamp: [255, 240, 200], power: 8, range: 10 },
  surgical: { name: 'Surgical lamp', mount: 'ceil', color: 0xf2f6ff, lamp: [246, 250, 255], power: 9, range: 7 },
  sconce: { name: 'Wall sconce', mount: 'wall', color: 0xffcf8a, lamp: [255, 226, 176], power: 3.5, range: 6 },
  pendant: { name: 'Hanging lantern', mount: 'ceil', color: 0xffd08e, lamp: [255, 228, 180], power: 6, range: 9 },
  downlight: { name: 'Recessed downlight', mount: 'ceil', color: 0xffe4b8, lamp: [255, 238, 206], power: 3.5, range: 6 },
  flood: { name: 'Wall floodlight', mount: 'wall', color: 0xfff0d0, lamp: [255, 246, 222], power: 9, range: 14 },
  parklamp: { name: 'Car park lamp post', mount: 'floor', color: 0xffd9a0, lamp: [255, 232, 190], power: 10, range: 16, top: 4.4 } };
export function lightModel(kind, seed, cond = 2) { const r = k => h3(seed, k, 41), K = LIGHT_KINDS[kind] || LIGHT_KINDS.panel, L = K.lamp;
  // condition 0-1 clean (repaired), 2 worn, 3 damaged (cracked lenses, missing pieces, still works), 4 wrecked (dead: no glow, no light)
  const dead = cond >= 4, HOLE = [52, 50, 46], dmg = b => { if (cond < 3) return b; const out = []; let k = 300;
    for (const q of b) { if (q[7] !== 2) { out.push(q); continue; } out.push(dead ? [...q.slice(0, 6), mix(mul(q[6], .42), [70, 66, 58], .5), 0] : q);
      const n = Math.max(1, Math.round((q[3] - q[0] + 1) * (q[4] - q[1] + 1) * (q[5] - q[2] + 1) * (dead ? .28 : .12))); // knocked-out pieces showing the dark housing
      for (let i = 0; i < n; i++) { const x = q[0] + Math.floor(r(k++) * (q[3] - q[0] + 1)), y = q[1] + Math.floor(r(k++) * (q[4] - q[1] + 1)), z = q[2] + Math.floor(r(k++) * (q[5] - q[2] + 1)), w = r(k++) < .4 ? 1 : 0;
        out.push([x, y, z, Math.min(q[3], x + w), y, Math.min(q[5], z + (1 - w) * (r(k++) < .5 ? 1 : 0)), HOLE]); } }
    return out; };
  const bm = (nx, ny, nz, b, o = {}) => boxModel(nx, ny, nz, dmg(b), seed, { cond, ...o }); const g = new THREE.Group(); let m;
  const IV = [214, 208, 194], WS = [200, 200, 196], DK = [38, 36, 34], BR = [168, 136, 72], CH = [70, 70, 72];
  const swing = (mm, px, pz, rx, rz) => { const piv = new THREE.Group(); piv.position.set(px, mm.position.y + 0, pz); mm.position.x -= px; mm.position.z -= pz; mm.position.y = 0; piv.add(mm); piv.rotation.x = rx; piv.rotation.z = rz || 0; return piv; };
  const wires = (x, z, len, seedK) => { const b = []; let wx = 0, wz = 0; for (let y = 0; y < len; y++) { if (r(seedK + y) < .3) wx += r(seedK + 50 + y) < .5 ? 1 : -1; b.push([wx + 1, len - 1 - y, wz + 1, wx + 1, len - 1 - y, wz + 1, y % 4 ? [40, 38, 36] : [150, 60, 40]]); } const w = boxModel(5, len, 3, b, seed, { cond }); w.position.set(x, -len / 16, z); return w; };
  if (kind === 'panel') { // 2 x 4 ft troffer with a prismatic diffuser in a T-bar grid
    const b = [[0, 0, 0, 9, 1, 18, WS], [1, 0, 1, 8, 0, 17, L, 2], [1, 0, 6, 8, 0, 6, [170, 170, 166]], [1, 0, 12, 8, 0, 12, [170, 170, 166]], [4, 0, 1, 5, 0, 17, mul(L, .9), 2]];
    m = bm(10, 2, 19, b); m.position.y = -2 / 16; g.add(m);
    if (dead && r(4) < .5) { g.remove(m); // diffuser fallen out: open housing with two tubes, one broken, and loose wires
      const b2 = [[0, 0, 0, 9, 1, 18, WS], [1, 0, 1, 8, 0, 17, [60, 58, 54]], [2, 0, 2, 3, 0, 16, [206, 206, 200]], [6, 0, 2, 7, 0, 8, [206, 206, 200]], [6, 0, 9, 7, 0, 16, null], [1, 0, 1, 1, 0, 1, [190, 60, 40]]];
      m = boxModel(10, 2, 19, b2, seed, { cond }); m.position.y = -2 / 16; g.add(m); g.add(wires(2 / 16, 2 / 16, 6 + Math.floor(r(5) * 6), 400)); }
    else if (cond >= 3 && r(1) < (dead ? 1 : .5)) { m.position.set(0, -2 / 16, 0); const piv = new THREE.Group(); piv.position.z = -9.5 / 16; m.position.z = 9.5 / 16; piv.add(m); piv.rotation.x = dead ? .68 + r(2) * .17 : .35 + r(2) * .4; /* one end down, but the low end stays above head height (about 1.95 m) */ g.add(piv); if (dead) g.add(wires(-3 / 16, 8 / 16, 8, 420)); } }
  else if (kind === 'tube') { const hang = 6 + Math.floor(r(1) * 5); const b = [[0, 0, 0, 2, 2, 19, WS], [1, 0, 1, 1, 0, 18, L, 2], [0, 0, 0, 2, 0, 0, DK], [0, 0, 19, 2, 0, 19, DK]];
    for (const z of [3, 16]) for (let y = 3; y < 3 + hang; y++) b.push([1, y, z, 1, y, z, (y & 1) ? CH : [96, 96, 98]]);
    m = bm(3, 3 + hang, 20, b); m.position.y = -(3 + hang) / 16; if (dead) { const piv = new THREE.Group(), cz = (16.5 - 10) / 16; piv.position.set(0, 0, cz); m.position.set(0, -(3 + hang) / 16, -cz); piv.add(m); piv.rotation.x = -1.05 - r(3) * .3; g.add(piv); m = null; } // one chain snapped: hangs from the other
    else if (cond >= 3 && r(2) < .45) { m.rotation.x = .35; m.position.y += .1; } if (m) g.add(m); }
  else if (kind === 'bulb') { const cord = 6 + Math.floor(r(1) * 8), cage = r(2) < .4;
    const b = [[1, 4, 1, 1, 4 + cord, 1, DK], [0, 3, 0, 2, 4, 2, BR], [0, 0, 0, 2, 2, 2, L, 2], [0, 0, 0, 0, 0, 0, null], [2, 0, 2, 2, 0, 2, null], [0, 0, 2, 0, 0, 2, null], [2, 0, 0, 2, 0, 0, null]];
    if (cage) b.push([-1, 0, -1, -1, 2, -1, DK], [3, 0, 3, 3, 2, 3, DK], [-1, 0, 3, -1, 2, 3, DK], [3, 0, -1, 3, 2, -1, DK]);
    if (dead) { b.splice(2, 5, [1, 1, 1, 1, 2, 1, [150, 146, 130]], [0, 2, 1, 0, 2, 1, [120, 120, 112]]); }
    m = bm(cage ? 5 : 3, 5 + cord, cage ? 5 : 3, cage ? b.map(q => q.length > 6 ? [q[0] + 1, q[1], q[2] + 1, q[3] + 1, q[4], q[5] + 1, ...q.slice(6)] : q) : b); m.position.y = -(5 + cord) / 16; g.add(m); }
  else if (kind === 'emergency') { // twin-head battery unit: ivory box, test button, two round lamp heads aimed down and out
    const b = [[0, 0, 0, 11, 3, 2, IV], [1, 0, 3, 10, 0, 3, [176, 172, 160]], [5, 2, 3, 6, 2, 3, [60, 150, 70]], [2, 1, 3, 3, 1, 3, [150, 40, 30]],
      [0, 4, 1, 2, 5, 3, IV], [9, 4, 1, 11, 5, 3, IV], [0, 3, 4, 2, 5, 4, L, 2], [9, 3, 4, 11, 5, 4, L, 2], [0, 5, 4, 0, 5, 4, null], [2, 5, 4, 2, 5, 4, null], [9, 5, 4, 9, 5, 4, null], [11, 5, 4, 11, 5, 4, null]];
    if (cond >= 3) b.push([9, 3, 1, 11, 5, 4, null], [10, 3, 2, 10, 3, 2, [40, 38, 36]]); if (dead) b.push([0, 3, 1, 2, 5, 4, null], [1, 0, 3, 10, 2, 3, [70, 66, 60]], [3, 1, 3, 3, 1, 3, [190, 60, 40]], [7, 0, 3, 7, 1, 3, [200, 180, 40]]);
    m = bm(12, 6, 5, b); m.position.z = 2.5 / 16; if (dead) { m.rotation.z = (r(6) - .5) * .5; } g.add(m); }
  else if (kind === 'beacon') { // caged red warning lamp on a wall bracket
    const b = [[2, 0, 0, 5, 1, 2, DK], [3, 1, 2, 4, 1, 4, DK], [1, 2, 2, 6, 2, 7, [60, 58, 56]], [2, 3, 3, 5, 6, 6, L, 2], [3, 7, 4, 4, 7, 5, L, 2],
      [1, 3, 2, 1, 7, 2, DK], [6, 3, 2, 6, 7, 2, DK], [1, 3, 7, 1, 7, 7, DK], [6, 3, 7, 6, 7, 7, DK], [1, 5, 2, 6, 5, 7, DK], [1, 8, 2, 6, 8, 7, DK]];
    if (dead) b.push([1, 6, 2, 6, 8, 7, null], [3, 6, 4, 4, 6, 5, [90, 30, 24]], [6, 3, 7, 6, 8, 7, null]); // cage bent away, dome smashed
    m = bm(8, 9, 8, b); m.position.z = 4 / 16; g.add(m); }
  else if (kind === 'exit') { const b = [[0, 0, 0, 11, 5, 1, [190, 186, 176]], [1, 1, 1, 10, 4, 1, [40, 80, 50]]]; m = bm(12, 6, 2, b); m.position.z = 1 / 16; g.add(m);
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 32; const c = cv.getContext('2d'); c.fillStyle = '#0c2414'; c.fillRect(0, 0, 64, 32); c.fillStyle = '#7dff9a'; c.font = '700 17px Oswald, Impact, sans-serif'; c.textAlign = 'center'; c.fillText('EXIT', 28, 23);
    c.beginPath(); c.moveTo(50, 10); c.lineTo(60, 16); c.lineTo(50, 22); c.fill();
    if (cond >= 3) { c.strokeStyle = 'rgba(10,20,12,.9)'; c.lineWidth = 1; let x = 8 + r(20) * 40, y = 0; c.beginPath(); c.moveTo(x, y); while (y < 32) { x += (r(21 + y) - .5) * 14; y += 4 + r(40 + y) * 6; c.lineTo(x, y); } c.stroke(); c.fillStyle = 'rgba(6,14,8,.9)'; c.fillRect(r(22) * 50, r(23) * 22, 7, 6); }
    if (dead) { c.fillStyle = 'rgba(8,16,10,.78)'; c.fillRect(0, 0, 64, 32); }
    for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(0,0,0,${.15 + r(10 + i) * .3})`; c.fillRect(r(100 + i) * 64, r(200 + i) * 32, 2, 1); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(10 / 16, 4 / 16), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1, roughness: .6 }));
    face.position.set(0, 3 / 16, 2.05 / 16); if (!dead) face.userData.lamp = true; else face.material.emissiveIntensity = 0; g.add(face); if (dead) { g.rotation.z = (r(24) < .5 ? 1 : -1) * (.25 + r(25) * .3); } }
  else if (kind === 'surgical') { // ceiling hub, drop tube, elbow arm and a wide dish head of lamp cells
    const b = [[6, 30, 6, 11, 31, 11, WS], [8, 20, 8, 9, 29, 9, WS], [8, 19, 8, 18, 20, 9, WS], [17, 13, 8, 18, 18, 9, WS], [16, 12, 8, 19, 13, 9, CH]];
    for (let x = 9; x <= 26; x++) for (let z = 0; z <= 17; z++) { const d = Math.hypot(x - 17.5, z - 8.5); if (d > 9) continue; b.push([x, d > 7.6 ? 9 : 10, z, x, 11, z, WS]); if (d < 7.2) b.push([x, 8, z, x, 8, z, (Math.round(x) % 3 === 0 || z % 3 === 0) ? [150, 150, 148] : L, (Math.round(x) % 3 === 0 || z % 3 === 0) ? 0 : 2]); }
    b.push([17, 6, 8, 18, 8, 9, CH], [17, 6, 8, 18, 6, 9, [60, 60, 62]]); // sterile handle
    m = bm(27, 26, 18, b.map(q => [q[0], q[1] - 6, q[2], q[3], q[4] - 6, ...q.slice(5)])); m.position.y = -26 / 16; m.position.x = -(17.5 - 13.5) / 16; if (cond >= 3) { const piv = new THREE.Group(); piv.position.y = -6 / 16; m.position.y += 6 / 16; piv.add(m); piv.rotation.z = dead ? .7 : .25; g.add(piv); } else g.add(m); }
  else if (kind === 'sconce') { // brass back plate, short arm, frosted glass box shade
    const b = [[2, 0, 0, 4, 7, 0, BR], [3, 3, 1, 3, 3, 2, BR], [1, 2, 3, 5, 2, 6, BR], [1, 3, 3, 5, 7, 6, L, 2], [1, 3, 3, 1, 7, 3, BR], [5, 3, 3, 5, 7, 3, BR], [1, 3, 6, 1, 7, 6, BR], [5, 3, 6, 5, 7, 6, BR], [1, 8, 3, 5, 8, 6, BR]];
    if (dead) { b.splice(3); b.push([3, 3, 4, 3, 4, 4, [150, 146, 130]], [2, 2, 3, 2, 2, 3, null]); } else if (cond >= 3) b.push([1, 6, 3, 2, 7, 3, null], [5, 7, 6, 5, 7, 6, null]);
    m = bm(7, 9, 7, b); m.position.z = 3.5 / 16; m.position.y = -4 / 16; if (dead) m.rotation.z = (r(7) - .5) * .4; g.add(m); }
  else if (kind === 'pendant') { // ceiling canopy, two drop rods, a bronze box lantern with glowing panes (the lobby lights)
    const drop = 2 + Math.floor(r(1) * 5) /* short rods: the lantern's bottom stays above 1.9 m in a 2.9 m room, clear of a walking survivor's head */, BZ = [64, 50, 36], b = [[1, drop + 8, 1, 6, drop + 8, 6, BZ]];
    for (const x of [2, 5]) b.push([x, 8, 3, x, drop + 7, 3, CH]); b.push([0, 7, 0, 7, 7, 7, BZ], [0, 0, 0, 7, 0, 7, BZ], [1, 1, 1, 6, 6, 6, L, 2]);
    for (const [x, z] of [[0, 0], [7, 0], [0, 7], [7, 7]]) b.push([x, 0, z, x, 7, z, BZ]); for (const y of [3]) b.push([0, y, 0, 7, y, 0, BZ], [0, y, 7, 7, y, 7, BZ], [0, y, 0, 0, y, 7, BZ], [7, y, 0, 7, y, 7, BZ]);
    if (cond >= 3 && r(3) < .5) b.push([1, 1, 0, 3, 3, 0, null]); if (dead) { b.push([1, 1, 0, 6, 6, 0, null], [0, 1, 1, 0, 6, 6, null], [5, 8, 3, 5, drop + 7, 3, null], [5, 8, 3, 5, 10, 3, CH]); }
    m = bm(8, drop + 9, 8, b); m.position.y = -(drop + 9) / 16; if (dead) { const piv = new THREE.Group(); m.position.set(1.5 / 16, -(drop + 9) / 16, .5 / 16); piv.position.set(-1.5 / 16, 0, -.5 / 16); piv.add(m); piv.rotation.z = .28 + r(8) * .14; g.add(piv); m = null; } else if (cond >= 3 && r(2) < .4) { m.rotation.z = .12; } if (m) g.add(m); }
  else if (kind === 'downlight') { // recessed can: a trim ring flush with the ceiling, a frosted lens; wrecked = lens and can gone, a black hole with a wire
    const b = [[0, 0, 0, 5, 0, 5, WS], [1, 0, 1, 4, 0, 4, L, 2], [0, 0, 0, 0, 0, 0, null], [5, 0, 0, 5, 0, 0, null], [0, 0, 5, 0, 0, 5, null], [5, 0, 5, 5, 0, 5, null]];
    if (dead) b.push([1, 0, 1, 4, 0, 4, [22, 20, 18]]); m = bm(6, 1, 6, b); m.position.y = -1 / 16 + .004; g.add(m); if (dead && r(3) < .6) g.add(wires(0, 0, 4 + Math.floor(r(4) * 5), 440)); }
  else if (kind === 'flood') { // halogen floodlight on a wall bracket, tilted down: a finned black housing with a wide lens
    const b = [[2, 0, 0, 5, 3, 0, DK], [3, 1, 1, 4, 2, 4, DK], [0, 0, 4, 7, 5, 7, [44, 44, 46]], [1, 1, 8, 6, 4, 8, L, 2], [0, 0, 8, 7, 0, 8, [44, 44, 46]], [0, 5, 8, 7, 5, 8, [44, 44, 46]], [0, 1, 8, 0, 4, 8, [44, 44, 46]], [7, 1, 8, 7, 4, 8, [44, 44, 46]]];
    for (let y = 0; y <= 5; y += 2) b.push([0, y, 3, 7, y, 3, [36, 36, 38]]); if (dead) b.push([1, 1, 8, 6, 4, 8, null], [2, 2, 7, 5, 3, 7, [190, 186, 170]]);
    m = bm(8, 6, 9, b); const piv = new THREE.Group(); piv.position.z = 4 / 16; m.position.y = -3 / 16; piv.add(m); piv.rotation.x = dead ? .9 : .45; piv.position.y = 0; g.add(piv); }
  else if (kind === 'parklamp') { // car park lamp post: concrete footing, tall steel pole, a shoebox head on an arm; wrecked = head hanging, glass gone
    const H2 = 72, POLE = [104, 106, 104], b = [[1, 0, 1, 6, 4, 6, [150, 146, 138]], [3, 5, 3, 4, H2, 4, POLE], [2, 5, 2, 5, 7, 5, POLE], [3, H2 - 1, 4, 4, H2, 14, POLE], [1, H2 - 2, 12, 6, H2 + 1, 20, [62, 64, 64]], [2, H2 - 2, 13, 5, H2 - 2, 19, L, 2], [3, 18, 4, 4, 23, 4, [76, 78, 78]]];
    if (dead) b.push([2, H2 - 2, 13, 5, H2 - 2, 19, null]); m = bm(8, H2 + 2, 21, b); m.position.z = 6.5 / 16; if (dead) { const hd = boxModel(6, 4, 9, [[0, 0, 0, 5, 3, 8, [62, 64, 64]], [1, 0, 1, 4, 0, 7, [30, 30, 30]]], seed, { cond }); hd.position.set(0, (H2 - 8) / 16, 1.1); hd.rotation.x = 1.2; g.add(hd); b.splice(4, 2); m = bm(8, H2 + 2, 21, b); m.position.z = 6.5 / 16; }
    g.add(m); }
  else { // worklight: tripod, mast and a caged halogen head
    const b = [[3, 0, 3, 4, 22, 4, [50, 50, 52]], [0, 0, 0, 1, 1, 1, DK], [7, 0, 0, 7, 1, 1, DK], [3, 0, 7, 4, 1, 7, DK], [1, 2, 1, 2, 4, 2, DK], [6, 2, 1, 6, 4, 2, DK], [3, 2, 5, 4, 4, 6, DK],
      [1, 22, 2, 6, 26, 5, [214, 170, 40]], [2, 23, 6, 5, 25, 6, L, 2], [1, 22, 6, 1, 26, 6, DK], [6, 22, 6, 6, 26, 6, DK], [1, 26, 6, 6, 26, 6, DK], [1, 22, 6, 6, 22, 6, DK]];
    if (cond >= 3) b.push([3, 23, 6, 3, 24, 6, [40, 38, 36]]); m = bm(8, 27, 8, b); if (dead) { m.rotation.z = Math.PI / 2 - .08; m.position.set(-.06, .26, 0); } g.add(m); }
  g.userData.kind = kind; g.userData.dead = dead; return g; }

// ================= HOSPITAL FURNITURE =================
// Box models at 1/16 m like the rest of the furniture. Variants (rails up/down, stripped, blood, overturned...) are a
// setting on the placed piece (f.v), so changing a model later updates every copy that was placed.
export const HOSP_VARIANTS = { hospbed: ['Rails up', 'Rails down', 'Stripped', 'Blood-stained', 'Head raised'], wheelchair: ['Upright', 'Overturned', 'Folded'], crashcart: ['Drawers shut', 'Drawers spilled'],
  gurney: ['Made up', 'Stained sheet', 'Bare'], medcart: ['Closed', 'Ransacked'], ochair: ['Upright', 'Tipped over'], linencart: ['Full', 'Spilled'], bedcab: ['Closed', 'Drawer open', 'Closed, bare top', 'Drawer open, bare top'], vchair: ['Teal vinyl', 'Brown vinyl'],
  recdesk: ['Screen intact', 'Screen smashed'], waitrow: ['Intact', 'Seat missing', 'Slashed seats'], vending: ['Smashed and looted', 'Dead, still stocked'], examtable: ['Fresh paper', 'Torn paper'], cot: ['Bare', 'Blanket and pillow'],
  optable: ['Clean', 'Bloody'], pharmcounter: ['Grille down', 'Grille forced up', 'Grille cut open'], medshelf: ['Stocked', 'Picked over'], drugcab: ['Locked', 'Forced open'], supplyshelf: ['Stocked', 'Picked over'],
  morguefr: ['All shut', 'Drawer out, empty', 'Drawer out, occupied', 'Damaged'], autopsy: ['Clean', 'Stained'] };
export const hospVariant = (type, seed, v) => { const L = HOSP_VARIANTS[type]; if (!L) return 0; if (v !== undefined && v !== null) return ((v % L.length) + L.length) % L.length; return Math.floor(h3(seed, 9, 31) * L.length); };
const H_HF = [178, 180, 176], H_CHR = [190, 192, 192], H_RUB = [40, 40, 40], H_SHEET = [212, 208, 194], H_LAM = [196, 184, 160], H_HG = [118, 122, 124], H_BLD = [92, 24, 20], H_BLD2 = [64, 22, 20], H_TEAL = [64, 112, 116];
const ring = (b, cx, cy, rad, x0, x1, col) => { for (let a = 0; a < 48; a++) { const t = a / 48 * Math.PI * 2, z = Math.round(cx + Math.cos(t) * rad), y = Math.round(cy + Math.sin(t) * rad); b.push([x0, y, z, x1, y, z, col]); } };
const caster = (b, x, z) => b.push([x, 0, z, x + 1, 1, z + 1, H_RUB], [x, 2, z, x + 1, 2, z + 1, H_CHR]);
function hospFurn(type, seed, cond, clean, tint, v0) { const r = k => h3(seed, k, 17), v = hospVariant(type, seed, v0);
  // models deeper than their cell (drawers, doors and handles sticking out the front) keep the back flush with the cell, not centred
  const bm = (nx, ny, nz, b, o = {}) => { const m = boxModel(nx, ny, nz, b, seed, { rust: .25, ...o, cond, clean, tint }); if (nz <= 16) return m; const g = new THREE.Group(); m.position.z = (nz - 16) / 32; g.add(m); return g; };
  switch (type) {
    case 'hospbed': { const b = [], MAT = r(1) < .5 ? [86, 112, 136] : [92, 124, 104];
      for (const [x, z] of [[2, 2], [28, 2], [2, 12], [28, 12]]) caster(b, x, z);
      b.push([1, 3, 2, 30, 4, 13, H_HG], [3, 3, 4, 28, 3, 11, mul(H_HG, .8)], [6, 4, 6, 7, 7, 9, H_CHR], [24, 4, 6, 25, 7, 9, H_CHR], [1, 8, 1, 30, 8, 14, H_HF]); // base, lift columns, deck
      b.push([0, 3, 0, 1, 18, 15, mul(H_HF, .96)], [0, 18, 0, 1, 18, 15, H_HG], [0, 6, 2, 0, 15, 13, mul(H_HF, 1.04)]); // headboard
      b.push([30, 3, 0, 31, 14, 15, mul(H_HF, .96)], [30, 14, 0, 31, 14, 15, H_HG], [31, 9, 5, 31, 12, 10, [214, 210, 196]], [31, 12, 6, 31, 12, 9, H_CHR]); // footboard and chart holder
      const raised = v === 4, top = raised ? 0 : 11;
      if (raised) { for (let i = 0; i < 10; i++) b.push([2 + i, 9, 2, 2 + i, 11 + Math.round((10 - i) * .7), 13, MAT]); b.push([12, 9, 2, 29, 11, 13, MAT]); }
      else b.push([2, 9, 2, 29, 11, 13, MAT]);
      if (v !== 2) { if (!raised) b.push([2, 11, 2, 29, 11, 13, H_SHEET], [2, 12, 4, 6, 13, 11, mul(H_SHEET, 1.03)], [17, 12, 2, 25, 12, 13, [138, 158, 176]], [17, 10, 1, 25, 12, 1, [138, 158, 176]]);
        else { for (let i = 0; i < 10; i++) b.push([2 + i, 11 + Math.round((10 - i) * .7), 2, 2 + i, 11 + Math.round((10 - i) * .7), 13, H_SHEET]); b.push([12, 11, 2, 29, 11, 13, H_SHEET], [3, 18, 4, 5, 18, 11, mul(H_SHEET, 1.03)], [17, 12, 2, 25, 12, 13, [138, 158, 176]]); } }
      else b.push([8, 11, 6, 10, 11, 8, [70, 90, 110]], [20, 11, 4, 22, 11, 5, mul(MAT, .8)]); // stripped: a stain and a split in the vinyl
      if (v === 3) { b.push([10, 12, 4, 17, 12, 11, H_BLD], [12, 12, 3, 15, 12, 12, H_BLD2], [14, 11, 13, 16, 11, 13, H_BLD], [15, 8, 14, 15, 10, 14, H_BLD2], [11, 12, 9, 12, 12, 12, H_BLD2]); }
      const railY = v === 1 ? 5 : 12, railTop = v === 1 ? 8 : 16; // side rails, half length, up or folded down
      for (const z of [0, 15]) { b.push([6, railTop, z, 24, railTop, z, H_HF], [6, railY, z, 24, railY, z, H_HF]); for (const x of [6, 12, 18, 24]) b.push([x, railY, z, x, railTop, z, H_HF]); b.push([14, railY + 1, z, 16, railY + 2, z, [60, 96, 128]]); }
      if (v !== 1) b.push([19, 9, -0, 19, 11, 0, [50, 50, 52]]);
      return bm(32, 19, 16, b, { rust: .2, dirtY: 4 }); }
    case 'bedcab': { const b = [[2, 0, 2, 13, 13, 13, H_LAM], [1, 14, 1, 14, 14, 14, [150, 152, 150]], [3, 9, 14, 12, 12, 14, mul(H_LAM, 1.05)], [6, 10, 15, 9, 10, 15, H_CHR], [3, 1, 14, 12, 8, 14, mul(H_LAM, 1.05)], [10, 4, 15, 10, 6, 15, H_CHR], [2, 0, 2, 13, 0, 13, H_HG]];
      if (v === 1 || v === 3) b.push([3, 9, 14, 12, 12, 18, mul(H_LAM, 1.05)], [4, 10, 15, 11, 12, 17, [40, 34, 28]], [6, 11, 16, 7, 12, 16, [220, 220, 214]], [8, 11, 15, 9, 11, 17, [150, 40, 30]], [6, 10, 19, 9, 10, 19, H_CHR]);
      if (v !== 2 && v !== 3) b.push([3, 15, 3, 5, 18, 5, [210, 214, 218]], [3, 18, 3, 5, 18, 5, null], [9, 15, 8, 13, 17, 12, [120, 150, 186]], [10, 18, 9, 12, 18, 11, [236, 236, 230]]); // plastic cup, tissue box (v 2/3 = bare top, for placed props)
      return bm(16, 19, 20, b, { rust: .1, dirtY: 3 }); }
    case 'otable': { const b = [[0, 0, 6, 15, 1, 9, H_HG], [1, 2, 7, 2, 12, 8, H_CHR], [0, 12, 6, 3, 12, 9, H_HG], [0, 13, 1, 15, 14, 14, H_LAM], [0, 13, 1, 15, 13, 14, mul(H_LAM, .85)]];
      caster(b, 0, 6); caster(b, 14, 6); caster(b, 0, 9); caster(b, 14, 9);
      b.push([3, 15, 3, 7, 15, 6, [176, 166, 120]], [4, 15, 4, 6, 15, 5, null], [10, 15, 7, 11, 18, 8, [214, 216, 220]], [11, 15, 9, 14, 16, 12, [196, 198, 200]], [11, 16, 10, 13, 16, 11, null]); // kidney dish, cup, tray
      return bm(16, 19, 16, b, { rust: .3 }); }
    case 'vchair': { const V = v ? [104, 70, 50] : H_TEAL, W2 = [150, 112, 74]; const b = [[3, 0, 3, 3, 6, 3, H_CHR], [12, 0, 3, 12, 6, 3, H_CHR], [3, 0, 12, 3, 6, 12, H_CHR], [12, 0, 12, 12, 6, 12, H_CHR],
        [3, 6, 3, 12, 8, 12, V], [3, 9, 2, 12, 17, 4, V], [2, 10, 4, 2, 11, 12, W2], [13, 10, 4, 13, 11, 12, W2], [2, 7, 11, 2, 9, 11, H_CHR], [13, 7, 11, 13, 9, 11, H_CHR], [2, 7, 4, 2, 9, 4, H_CHR], [13, 7, 4, 13, 9, 4, H_CHR]];
      if (r(3) < .6) b.push([6, 8, 6, 9, 8, 9, [206, 182, 92]], [7, 8, 5, 8, 8, 10, [190, 168, 84]]); // split seat, foam showing
      return bm(16, 18, 16, b, { rust: .3 }); }
    case 'ivstand': { const b = [[2, 1, 7, 13, 1, 8, H_CHR], [7, 1, 2, 8, 1, 13, H_CHR], [7, 2, 7, 8, 30, 8, H_CHR], [4, 30, 7, 11, 30, 8, H_CHR], [4, 29, 7, 4, 29, 8, H_CHR], [11, 29, 7, 11, 29, 8, H_CHR]];
      caster(b, 2, 7); caster(b, 12, 7); caster(b, 7, 2); caster(b, 7, 12);
      const full = r(2), lvl = 22 + Math.round(full * 4); b.push([9, 22, 6, 12, 28, 9, [200, 214, 220], 1], [9, 22, 6, 12, Math.min(27, lvl - 1), 9, [214, 196, 120], 1], [10, 29, 7, 11, 29, 8, [220, 220, 220]], [10, 20, 7, 11, 21, 8, [220, 220, 220]]);
      for (let y = 6; y < 20; y++) b.push([11 + (y % 3 === 0 ? 1 : 0), y, 8, 11 + (y % 3 === 0 ? 1 : 0), y, 8, [226, 230, 230]]); // drip line hanging loose
      b.push([8, 14, 5, 11, 18, 10, [210, 210, 204]], [9, 15, 10, 10, 17, 10, [26, 30, 28]], [8, 13, 7, 8, 14, 8, H_HG]); // infusion pump with a dead screen
      return bm(16, 31, 16, b, { rust: .3, dirtY: 2 }); }
    case 'nstation': case 'nscorner': { const corner = type === 'nscorner', TOP = [152, 150, 144], STR = [70, 118, 120], KICK = [46, 44, 42];
      const b = [[0, 0, 10, 15, 17, 14, H_LAM], [0, 18, 8, 15, 18, 15, TOP], [0, 9, 15, 15, 10, 15, STR], [0, 0, 15, 15, 1, 15, KICK], [0, 11, 0, 15, 12, 9, TOP], [0, 0, 0, 15, 10, 1, mul(H_LAM, .9)], [14, 0, 1, 15, 10, 9, mul(H_LAM, .9)]];
      if (corner) b.push([10, 0, 0, 14, 17, 9, H_LAM], [8, 18, 0, 15, 18, 9, TOP], [15, 9, 0, 15, 10, 9, STR], [15, 0, 0, 15, 1, 9, KICK]);
      if (r(2) < .6 && !corner) b.push([3, 13, 3, 9, 13, 5, [40, 40, 42]], [5, 14, 4, 7, 15, 4, [40, 40, 42]], [2, 16, 3, 10, 21, 4, [34, 34, 36]], [3, 17, 4, 9, 20, 4, [22, 26, 28], 1], [3, 13, 6, 9, 13, 8, [56, 56, 58]]); // monitor and keyboard
      if (r(3) < .7) b.push([10, 13, 2, 14, 13, 7, [226, 222, 208]], [11, 13, 3, 14, 13, 8, [214, 208, 190]], [12, 14, 4, 14, 14, 6, [200, 196, 180]]); // charts and loose paper
      if (r(4) < .4) b.push([1, 13, 6, 3, 14, 8, [50, 50, 50]], [1, 15, 6, 3, 15, 7, [60, 60, 60]]); // desk phone
      if (r(5) < .3) b.push([4, 19, 9, 8, 19, 13, [226, 222, 208]], [5, 19, 10, 7, 19, 12, H_BLD2]); // bloody form on the ledge
      return bm(16, 22, 16, b, { rust: .15, dirtY: 3 }); }
    case 'ochair': { const F = [[52, 60, 84], [60, 60, 62], [90, 50, 46]][Math.floor(r(1) * 3)]; const b = [];
      for (const [x, z] of [[2, 7], [13, 7], [7, 2], [7, 13], [4, 4]]) b.push([Math.min(x, 7), 1, Math.min(z, 7), Math.max(x, 8), 1, Math.max(z, 8), [40, 40, 42]], [x, 0, z, x, 0, z, H_RUB]);
      b.push([7, 2, 7, 8, 7, 8, H_CHR], [3, 7, 3, 12, 8, 12, F], [3, 9, 2, 12, 18, 3, F], [4, 10, 3, 11, 17, 3, mul(F, .8)], [7, 7, 2, 8, 9, 3, [40, 40, 42]], [2, 10, 5, 3, 10, 10, [40, 40, 42]], [12, 10, 5, 13, 10, 10, [40, 40, 42]], [2, 8, 7, 2, 9, 8, [40, 40, 42]], [13, 8, 7, 13, 9, 8, [40, 40, 42]]);
      if (r(2) < .5) b.push([5, 8, 6, 8, 8, 9, [190, 176, 120]]); const m = bm(16, 19, 16, b, { rust: .1 });
      if (v === 1) { const g = new THREE.Group(); m.rotation.x = -Math.PI / 2; m.position.set(0, .2, .45); g.add(m); return g; } return m; }
    case 'chartrack': { const b = [[1, 0, 4, 14, 0, 11, H_HG], [1, 0, 4, 1, 20, 11, H_HG], [14, 0, 4, 14, 20, 11, H_HG], [1, 20, 4, 14, 20, 11, H_HG], [1, 0, 11, 14, 20, 11, mul(H_HG, .9)]];
      for (const y of [5, 10, 15]) b.push([1, y, 4, 14, y, 11, H_HG]);
      const BC = [[150, 50, 40], [50, 84, 140], [70, 120, 70], [200, 170, 60], [120, 120, 124]]; for (const y of [1, 6, 11, 16]) for (let x = 2; x < 14; x += 2) if (r(x * 3 + y) < .75) { const c = BC[Math.floor(r(x + y * 7) * 5)], hh = 2 + Math.floor(r(x * 5 + y) * 2); b.push([x, y, 5, x + 1, y + hh, 10, c], [x, y + hh, 9, x + 1, y + hh, 9, [220, 216, 200]]); }
      if (r(9) < .6) b.push([2, 0, 13, 5, 0, 15, [216, 210, 190]], [8, 0, 12, 10, 1, 15, BC[1]]); // a binder on the floor
      return bm(16, 21, 16, b, { rust: .4 }); }
    case 'medcart': { const BODY = [[72, 104, 140], [180, 182, 178], [96, 120, 104]][Math.floor(r(1) * 3)], b = [[1, 2, 2, 14, 15, 13, BODY], [0, 16, 1, 15, 16, 14, [150, 152, 150]], [0, 17, 1, 15, 17, 1, H_HG], [0, 17, 14, 15, 17, 14, H_HG], [0, 17, 1, 0, 17, 14, H_HG], [15, 17, 1, 15, 17, 14, H_HG],
        [-1, 10, 4, -1, 12, 11, H_CHR], [-1, 10, 4, 0, 10, 4, H_CHR], [-1, 10, 11, 0, 10, 11, H_CHR]];
      caster(b, 2, 2); caster(b, 12, 2); caster(b, 2, 12); caster(b, 12, 12);
      for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) { const y = 3 + row * 3, x = 2 + col * 4, open = v === 1 && r(row * 3 + col + 20) < .45;
        b.push([x, y, 14, x + 3, y + 2, open ? 18 : 14, mul(BODY, 1.08)], [x + 1, y + 1, open ? 19 : 15, x + 2, y + 1, open ? 19 : 15, H_CHR]); if (open) b.push([x, y + 1, 15, x + 3, y + 2, 17, [30, 30, 32]], [x + 1, y + 2, 16, x + 1, y + 2, 16, [230, 230, 220]]); }
      b.push([13, 13, 14, 13, 14, 14, [196, 160, 60]]); if (v === 1) b.push([3, 17, 4, 6, 17, 6, [220, 220, 214]], [9, 17, 8, 10, 18, 9, [200, 120, 50]]);
      return bm(16, 18, 20, b, { rust: .2, dirtY: 3 }); }
    case 'crashcart': { const RED3 = [168, 44, 38], b = [[1, 2, 2, 14, 15, 13, RED3], [0, 16, 1, 15, 16, 14, [60, 60, 62]], [-1, 10, 4, -1, 12, 11, H_CHR], [-1, 10, 4, 0, 10, 4, H_CHR], [-1, 10, 11, 0, 10, 11, H_CHR]];
      caster(b, 2, 2); caster(b, 12, 2); caster(b, 2, 12); caster(b, 12, 12);
      const sp = v === 1; for (let i = 0; i < 5; i++) { const y = 3 + i * 2 + (i > 2 ? i - 2 : 0), h = i > 2 ? 2 : 1, open = sp && (i === 1 || i === 3);
        b.push([2, y, 14, 13, y + h, open ? 19 : 14, mul(RED3, 1.1)], [6, y + h, open ? 20 : 15, 9, y + h, open ? 20 : 15, [210, 210, 206]]); if (open) b.push([3, y + 1, 15, 12, y + h, 18, [24, 22, 22]], [4, y + h, 16, 6, y + h, 17, [220, 220, 214]], [9, y + h, 15, 11, y + h, 16, [90, 150, 200]]); }
      b.push([2, 17, 3, 11, 21, 11, [150, 150, 146]], [3, 19, 11, 10, 21, 11, [26, 30, 30]], [4, 20, 11, 6, 20, 11, [60, 140, 90]], [12, 17, 4, 14, 20, 6, [60, 60, 62]], [12, 17, 8, 14, 20, 10, [60, 60, 62]]); // defibrillator and paddles
      b.push([15, 3, 9, 16, 13, 12, [70, 110, 70]], [15, 14, 10, 16, 15, 11, H_CHR], [15, 2, 9, 16, 2, 12, H_CHR]); // oxygen bottle on the side
      if (sp) b.push([3, 0, 18, 5, 0, 21, [220, 220, 214]], [8, 0, 20, 9, 0, 22, [90, 150, 200]], [11, 0, 17, 12, 0, 18, [230, 230, 222]]); // supplies on the floor
      return bm(18, 22, 23, b, { rust: .25, dirtY: 3 }); }
    case 'linencart': { const BAG = r(1) < .5 ? [96, 120, 150] : [180, 176, 164], b = [[1, 2, 1, 14, 2, 14, H_CHR], [1, 2, 1, 1, 17, 1, H_CHR], [14, 2, 1, 14, 17, 1, H_CHR], [1, 2, 14, 1, 17, 14, H_CHR], [14, 2, 14, 14, 17, 14, H_CHR], [1, 17, 1, 14, 17, 14, H_CHR], [2, 4, 2, 13, 16, 13, BAG], [3, 15, 3, 12, 16, 12, H_SHEET]];
      caster(b, 1, 1); caster(b, 13, 1); caster(b, 1, 13); caster(b, 13, 13); b.push([4, 16, 4, 10, 17, 10, mul(H_SHEET, 1.03)]);
      if (v === 1) b.push([5, 0, 15, 13, 1, 22, H_SHEET], [7, 1, 17, 11, 1, 20, mul(H_SHEET, .9)], [6, 12, 14, 9, 16, 16, H_SHEET], [9, 0, 19, 11, 0, 21, H_BLD2]);
      return bm(16, 18, 23, b, { rust: .3 }); }
    case 'wheelchair': { const SL = [40, 44, 52], b = []; ring(b, 8, 7, 6.5, 0, 0, [44, 44, 44]); ring(b, 8, 7, 5.5, 1, 1, H_CHR); ring(b, 8, 7, 6.5, 15, 15, [44, 44, 44]); ring(b, 8, 7, 5.5, 14, 14, H_CHR);
      b.push([0, 7, 8, 15, 7, 8, H_CHR], [2, 7, 2, 13, 7, 13, H_CHR], [2, 8, 3, 13, 8, 12, SL], [2, 9, 12, 13, 17, 12, SL], [2, 8, 12, 2, 19, 13, H_CHR], [13, 8, 12, 13, 19, 13, H_CHR], [2, 18, 13, 2, 18, 15, H_RUB], [13, 18, 13, 13, 18, 15, H_RUB],
        [2, 11, 4, 2, 11, 11, H_CHR], [13, 11, 4, 13, 11, 11, H_CHR], [2, 8, 4, 2, 11, 4, H_CHR], [13, 8, 4, 13, 11, 4, H_CHR], [3, 1, 0, 4, 7, 1, H_CHR], [11, 1, 0, 12, 7, 1, H_CHR], [3, 1, -2, 5, 1, 0, [60, 60, 60]], [10, 1, -2, 12, 1, 0, [60, 60, 60]], [3, 0, 2, 4, 2, 3, H_RUB], [11, 0, 2, 12, 2, 3, H_RUB]);
      if (v === 2) b.splice(0, b.length, [0, 0, 6, 15, 1, 10, [44, 44, 44]], [1, 2, 7, 14, 14, 9, H_CHR], [3, 3, 7, 12, 13, 8, SL], [0, 1, 5, 15, 13, 5, [44, 44, 44]], [0, 1, 11, 15, 13, 11, [44, 44, 44]]);
      const m = bm(16, 20, 17, b, { rust: .3 }); if (v === 1) { const g = new THREE.Group(); m.rotation.z = Math.PI / 2; m.position.set(.55, 0, 0); g.add(m); return g; } return m; }
    case 'gurney': { const b = [], PAD = [56, 74, 96]; for (const [x, z] of [[2, 3], [28, 3], [2, 11], [28, 11]]) { caster(b, x, z); b.push([x, 3, z, x + 1, 9, z + 1, H_CHR]); }
      b.push([1, 10, 2, 30, 10, 13, H_CHR], [2, 11, 3, 29, 12, 12, PAD], [1, 10, 1, 30, 10, 1, H_CHR], [1, 10, 14, 30, 10, 14, H_CHR], [3, 4, 4, 28, 4, 11, mul(H_HG, .9)], [0, 12, 4, 0, 15, 11, H_CHR], [31, 12, 4, 31, 15, 11, H_CHR]);
      if (v !== 2) b.push([2, 13, 3, 29, 13, 12, H_SHEET], [2, 14, 5, 6, 15, 10, H_SHEET], [3, 11, 2, 26, 12, 2, mul(H_SHEET, .95)], [3, 11, 13, 26, 12, 13, mul(H_SHEET, .95)]);
      if (v === 1) b.push([12, 13, 5, 20, 13, 11, H_BLD], [15, 13, 3, 18, 13, 6, H_BLD2], [16, 9, 13, 17, 12, 13, H_BLD2]);
      for (const x of [8, 22]) b.push([x, 13, 1, x, 16, 1, H_CHR], [x, 13, 14, x, 16, 14, H_CHR]); b.push([8, 16, 1, 22, 16, 1, H_CHR], [8, 16, 14, 22, 16, 14, H_CHR]);
      return bm(32, 17, 16, b, { rust: .25, dirtY: 3 }); }
    // ---- step 8: ER, operating room, pharmacy, morgue ----
    case 'recdesk': { const FR = r(1) < .5 ? [96, 118, 124] : [120, 96, 72], TOP = [156, 152, 144], GL = [176, 196, 200], b = [];
      b.push([0, 10, 0, 31, 11, 7, H_LAM], [0, 0, 0, 0, 10, 7, mul(H_LAM, .9)], [31, 0, 0, 31, 10, 7, mul(H_LAM, .9)], [14, 0, 1, 15, 10, 7, mul(H_LAM, .9)], [1, 0, 7, 30, 9, 8, mul(H_LAM, .85)]); // staff desk at sitting height
      b.push([0, 0, 9, 31, 17, 15, FR], [0, 0, 15, 31, 1, 15, [46, 44, 42]], [0, 18, 8, 31, 18, 15, TOP], [0, 12, 16, 31, 13, 16, mul(FR, 1.25)], [1, 2, 16, 30, 2, 16, mul(FR, .8)]); // public counter, kick, ledge, stripe
      for (const x of [0, 15, 16, 31]) b.push([x, 19, 11, x, 31, 12, H_HG]); b.push([0, 31, 11, 31, 31, 12, H_HG]); // screen frame
      const smashed = v === 1; for (let x = 1; x < 31; x++) for (let y = 19; y < 31; y++) { if (x === 15 || x === 16) continue; let keep = true;
        if (smashed) { const cx = x < 15 ? 7 : 24, cy = 25, d = Math.hypot(x - cx, (y - cy) * 1.2); keep = d > 4.5 + r(x * 31 + y) * 4 || y === 19; } if (keep) b.push([x, y, 12, x, y, 12, mul(GL, .96 + r(x + y * 33) * .06), 1]); }
      b.push([6, 19, 12, 9, 20, 12, null], [22, 19, 12, 25, 20, 12, null], [6, 19, 13, 9, 19, 14, [70, 70, 72]], [22, 19, 13, 25, 19, 14, [70, 70, 72]]); // pass-through slots
      if (smashed) for (let i = 0; i < 9; i++) { const x = 2 + Math.floor(r(i + 70) * 28), z = 13 + Math.floor(r(i + 80) * 3); b.push([x, 19, z, x + 1, 19, z, mul(GL, 1.05), 1]); }
      b.push([3, 12, 1, 9, 12, 3, [40, 40, 42]], [5, 13, 2, 7, 14, 2, [40, 40, 42]], [3, 15, 1, 9, 19, 2, [40, 40, 42]], [4, 16, 3, 8, 18, 3, [20, 24, 26], 1], [3, 12, 4, 8, 12, 5, [150, 146, 136]]); // monitor facing the counter
      b.push([20, 12, 2, 27, 12, 6, [226, 222, 208]], [21, 13, 3, 26, 13, 5, [214, 208, 190]], [11, 19, 13, 13, 19, 14, [190, 170, 60]], [12, 20, 13, 12, 20, 14, [190, 170, 60]]); // sign-in sheets, a bell
      if (r(5) < .5) b.push([9, 22, 13, 11, 26, 13, H_BLD], [10, 20, 13, 10, 22, 13, H_BLD2]); // a bloody hand dragged down the glass
      return bm(32, 32, 17, b, { rust: .15, dirtY: 4 }); }
    case 'waitrow': { const SC = [[60, 84, 128], [170, 96, 48], [84, 110, 96]][Math.floor(r(1) * 3)], b = [];
      b.push([1, 4, 6, 30, 5, 9, H_HG]); for (const x of [4, 27]) b.push([x, 0, 6, x + 1, 4, 9, H_HG], [x - 2, 0, 4, x + 3, 0, 11, H_HG], [x - 2, 0, 4, x - 1, 0, 4, H_RUB], [x + 2, 0, 11, x + 3, 0, 11, H_RUB]); // beam and two T-legs
      for (let i = 0; i < 3; i++) { const x0 = 1 + i * 10, gone = v === 1 && i === 1; if (gone) { b.push([x0 + 3, 6, 6, x0 + 5, 6, 9, H_CHR]); continue; } // only the bracket left
        b.push([x0, 6, 3, x0 + 8, 7, 12, SC], [x0, 6, 12, x0 + 8, 6, 13, mul(SC, .85)], [x0, 8, 2, x0 + 8, 12, 3, SC], [x0, 13, 1, x0 + 8, 17, 2, SC], [x0 + 3, 6, 2, x0 + 5, 13, 2, H_CHR]);
        if (v === 2 && r(i + 4) < .8) b.push([x0 + 2, 7, 5, x0 + 6, 7, 9, [206, 182, 92]], [x0 + 3, 7, 4, x0 + 4, 7, 10, [190, 168, 84]], [x0 + 2, 14, 1, x0 + 5, 16, 1, [206, 182, 92]]); }
      for (const x of [0, 10, 20, 30]) b.push([x, 6, 9, x, 10, 9, H_CHR], [x, 10, 4, x, 11, 10, [44, 44, 46]]);
      if (r(7) < .5) b.push([12, 8, 4, 16, 8, 9, [226, 222, 206]], [13, 8, 5, 15, 8, 8, [70, 66, 60]]); // a magazine left on a seat
      return bm(32, 18, 14, b, { rust: .3, dirtY: 3 }); }
    case 'vending': { const BODY = [[150, 40, 34], [40, 70, 120], [60, 60, 64]][Math.floor(r(1) * 3)], b = [[0, 0, 0, 15, 30, 14, BODY], [0, 31, 0, 15, 31, 14, mul(BODY, .8)], [0, 0, 0, 15, 1, 14, [40, 40, 42]]];
      const smashed = v === 0; b.push([1, 9, 4, 10, 28, 14, null], [1, 9, 3, 10, 28, 3, [30, 30, 32]]);
      const SN = [[220, 60, 50], [240, 200, 60], [60, 140, 200], [200, 120, 50], [90, 160, 80], [230, 230, 220]];
      for (const y of [12, 16, 20, 24]) { b.push([1, y, 4, 10, y, 14, [56, 56, 58]]); for (let x = 1; x < 11; x += 3) { if (smashed && r(x + y * 7) < .7) { b.push([x + 1, y + 1, 12, x + 1, y + 1, 13, [150, 150, 150]]); continue; } const c = SN[Math.floor(r(x * 3 + y) * 6)]; b.push([x, y + 1, 8, x + 1, y + 3, 13, c], [x, y + 3, 13, x + 1, y + 3, 13, mul(c, 1.2)]); } }
      for (let x = 1; x < 11; x++) for (let y = 9; y < 29; y++) { let keep = true; if (smashed) { const d = Math.hypot(x - 5, (y - 19) * .6); keep = d > 2.6 + r(x * 37 + y) * 5.5; } if (keep) b.push([x, y, 15, x, y, 15, [160, 186, 194], 1]); }
      b.push([0, 8, 15, 10, 8, 15, mul(BODY, .7)], [0, 29, 15, 10, 29, 15, mul(BODY, .7)], [0, 9, 15, 0, 28, 15, mul(BODY, .7)]); // window frame
      b.push([12, 26, 15, 14, 28, 15, [230, 226, 214]], [11, 17, 15, 14, 24, 15, [30, 30, 32]], [12, 18, 16, 13, 23, 16, [120, 120, 124]], [12, 14, 15, 13, 15, 15, [150, 150, 150]], [1, 2, 15, 10, 6, 15, [24, 24, 26]], [2, 3, 16, 9, 5, 16, [44, 44, 46]]); // label, keypad, coin slot, tray
      if (smashed) b.push([2, 0, 16, 4, 0, 18, [220, 60, 50]], [7, 0, 17, 8, 0, 18, [240, 200, 60]], [5, 0, 16, 6, 0, 16, [170, 196, 204], 1], [11, 0, 17, 12, 0, 17, [170, 196, 204], 1], [12, 3, 15, 13, 12, 15, [110, 104, 96]]); // dropped snacks, glass, pry dent
      return bm(16, 32, 19, b, { rust: .35, dirtY: 4 }); }
    case 'examtable': { const PAD = r(1) < .5 ? [72, 110, 112] : [110, 84, 64], b = [[3, 0, 3, 28, 8, 12, H_LAM], [3, 0, 3, 28, 0, 12, H_HG]];
      for (const [x0, y0, x1, y1] of [[5, 2, 12, 4], [5, 5, 12, 7], [19, 2, 26, 7]]) b.push([x0, y0, 13, x1, y1, 13, mul(H_LAM, 1.05)], [x0 + 3, y1, 14, x1 - 3, y1, 14, H_CHR]);
      b.push([1, 9, 2, 30, 10, 13, PAD]); for (let i = 0; i < 9; i++) b.push([1 + i, 11, 2, 1 + i, 11 + Math.round((9 - i) * .45), 13, PAD]); b.push([10, 11, 2, 30, 11, 13, PAD]);
      b.push([0, 12, 3, 0, 15, 12, H_CHR], [0, 13, 4, 1, 14, 11, [236, 234, 226]]); // paper roll at the head
      if (v === 0) { for (let i = 0; i < 9; i++) b.push([2 + i, 12 + Math.round((9 - i) * .45), 4, 2 + i, 12 + Math.round((9 - i) * .45), 11, [236, 234, 226]]); b.push([11, 12, 4, 29, 12, 11, [236, 234, 226]]); }
      else { for (let i = 0; i < 9; i++) b.push([2 + i, 12 + Math.round((9 - i) * .45), 4, 2 + i, 12 + Math.round((9 - i) * .45), 11, [236, 234, 226]]); b.push([11, 12, 4, 17, 12, 11, [236, 234, 226]], [17, 12, 5, 18, 13, 10, [220, 218, 208]], [20, 0, 14, 25, 1, 17, [236, 234, 226]], [21, 2, 15, 23, 2, 16, [214, 210, 200]]); } // torn, a crumpled sheet on the floor
      b.push([12, 0, 13, 19, 3, 15, H_HG], [12, 3, 13, 19, 3, 15, H_RUB]); // step
      if (r(4) < .4) b.push([22, 12, 6, 25, 12, 9, P_BLD]);
      return bm(32, 18, 16, b, { rust: .2, dirtY: 3 }); }
    case 'cot': { const CAN = [92, 98, 70], FR2 = [70, 74, 62], b = [];
      b.push([1, 6, 1, 30, 6, 1, FR2], [1, 6, 14, 30, 6, 14, FR2], [0, 6, 1, 0, 6, 14, FR2], [31, 6, 1, 31, 6, 14, FR2]);
      for (const x of [3, 15, 28]) for (let k = 0; k < 6; k++) b.push([x, k, 1 + Math.round(k * .4), x, k, 1 + Math.round(k * .4), FR2], [x, k, 14 - Math.round(k * .4), x, k, 14 - Math.round(k * .4), FR2]);
      for (let x = 1; x < 31; x++) { const sag = x > 6 && x < 25 ? 1 : 0; b.push([x, 6 - sag, 2, x, 6 - sag, 13, mul(CAN, .95 + r(x) * .08)]); }
      if (v === 1) b.push([8, 6, 1, 27, 7, 14, [96, 94, 100]], [8, 7, 2, 26, 7, 13, [110, 108, 112]], [9, 7, 1, 26, 8, 1, [80, 40, 36]], [2, 7, 4, 6, 8, 11, [200, 196, 184]]); // blanket with a stripe, pillow
      else b.push([3, 7, 5, 5, 8, 9, [120, 110, 92]]); // a rolled jacket for a pillow
      return bm(32, 10, 16, b, { rust: .3, dirtY: 2 }); }
    case 'optable': { const PADC = [44, 60, 56], b = [[8, 0, 3, 23, 0, 12, H_HG], [12, 1, 5, 19, 2, 10, H_HG], [13, 3, 6, 18, 8, 9, H_CHR], [1, 9, 3, 30, 9, 12, H_CHR], [1, 10, 3, 30, 11, 12, PADC], [0, 10, 5, 0, 11, 10, PADC]];
      b.push([12, 10, 13, 15, 10, 15, H_CHR], [12, 11, 13, 15, 11, 15, PADC], [16, 10, 0, 19, 10, 2, H_CHR], [16, 11, 0, 19, 11, 2, PADC], [13, 9, 12, 14, 9, 13, H_CHR], [17, 9, 2, 18, 9, 3, H_CHR]); // arm boards
      b.push([10, 12, 3, 11, 12, 12, [30, 30, 30]], [22, 12, 3, 23, 12, 12, [30, 30, 30]], [10, 12, 2, 11, 9, 2, [30, 30, 30]], [22, 12, 13, 23, 9, 13, [30, 30, 30]]); // straps
      b.push([24, 4, 13, 25, 8, 13, [40, 40, 42]], [24, 8, 13, 24, 9, 13, [40, 40, 42]], [2, 12, 6, 5, 13, 9, [60, 80, 76]]); // control pendant, head pad
      if (v === 1) b.push([8, 12, 4, 20, 12, 11, H_BLD], [12, 12, 3, 16, 12, 12, H_BLD2], [15, 4, 12, 15, 9, 12, H_BLD2], [14, 0, 13, 18, 0, 15, H_BLD], [9, 0, 0, 12, 0, 2, H_BLD2]);
      return bm(32, 14, 16, b, { rust: .15, dirtY: 2 }); }
    case 'pharmcounter': { const WD = [118, 92, 64], b = [[0, 0, 6, 31, 16, 14, WD], [0, 0, 15, 31, 1, 15, [46, 44, 42]], [0, 17, 5, 31, 17, 15, [150, 146, 136]], [0, 11, 15, 31, 13, 15, [56, 110, 80]], [1, 0, 0, 30, 10, 5, mul(WD, .9)], [1, 10, 0, 30, 10, 5, [150, 146, 136]]];
      b.push([0, 30, 6, 31, 31, 9, H_HG], [0, 18, 7, 0, 29, 8, P_STEEL], [31, 18, 7, 31, 29, 8, P_STEEL]); // shutter box and rails
      const bottom = v === 1 ? 25 : 18; for (let y = bottom; y < 30; y++) for (let x = 1; x < 31; x++) { const cut = v === 2 && x > 9 && x < 21 && y < 27 && Math.hypot(x - 15, y - 21) < 6 + r(x + y * 3) * 1.5; if (cut) continue; if (y % 2 === 0 || x % 3 === 0) b.push([x, y, 7, x, y, 7, y % 2 === 0 ? P_STEEL : mul(P_STEEL, .85)]); }
      if (v === 1) b.push([1, 24, 7, 30, 24, 8, mul(P_STEEL, .7)], [8, 22, 8, 9, 24, 8, P_STEEL], [20, 23, 8, 21, 24, 8, P_STEEL]); // bottom bar bent where it was forced up
      if (v === 2) b.push([10, 18, 9, 12, 21, 10, P_STEEL], [18, 18, 9, 20, 20, 10, P_STEEL]); // cut flaps bent outward
      b.push([24, 18, 9, 28, 20, 13, [214, 206, 180]], [25, 21, 10, 27, 21, 12, [200, 190, 160]], [4, 18, 11, 5, 19, 12, [200, 130, 50]]); // prescription bags waiting, a pill bottle
      return bm(32, 32, 16, b, { rust: .3, dirtY: 3 }); }
    case 'medshelf': { const MB = [206, 206, 198], b = [[0, 0, 0, 15, 31, 1, MB], [0, 0, 0, 0, 31, 13, MB], [15, 0, 0, 15, 31, 13, MB]]; for (const y of [0, 8, 16, 24, 31]) b.push([0, y, 1, 15, y, 13, mul(MB, .94)]);
      const BX = [[232, 232, 226], [70, 110, 170], [214, 120, 60], [150, 190, 150], [226, 214, 170]], looted = v === 1;
      for (const y of [1, 9, 17, 25]) for (let x = 1; x < 15;) { const w = 1 + Math.floor(r(x * 7 + y) * 3), amber = r(x + y * 11) < .3, keep = r(x * 3 + y * 5 + 2) < (looted ? .25 : .85);
        if (keep) { if (amber) b.push([x, y, 6, x, y + 2, 7, [150, 90, 40], 1], [x, y + 3, 6, x, y + 3, 7, P_W]); else { const c = BX[Math.floor(r(x * 13 + y) * 5)], h = 2 + Math.floor(r(x + y) * 4); b.push([x, y, 3, Math.min(14, x + w - 1), y + Math.min(h, 6), 11, c], [x, y + 1, 12, Math.min(14, x + w - 1), y + 1, 12, mul(c, .8)]); } } x += w + (looted ? 1 : 0); }
      if (looted) b.push([2, 0, 14, 5, 1, 17, BX[1]], [8, 0, 15, 9, 0, 16, [150, 90, 40], 1], [11, 0, 14, 13, 2, 15, BX[0]]); // spilled onto the floor
      return bm(16, 32, 18, b, { rust: .2, dirtY: 3 }); }
    case 'drugcab': { const GR = [150, 156, 158], b = [[0, 0, 2, 15, 31, 13, GR], [1, 1, 3, 14, 30, 12, [40, 40, 42]]]; for (const y of [8, 15, 22]) b.push([1, y, 3, 14, y, 12, mul(GR, .9)]);
      for (const y of [9, 16, 23]) for (let x = 2; x < 14; x += 2) if (r(x + y * 3) < (v === 1 ? .2 : .8)) b.push([x, y, 6, x, y + 2 + Math.floor(r(x * y) * 2), 7, [[226, 222, 214], [150, 90, 40], [200, 210, 220]][Math.floor(r(x * 5 + y) * 3)], r(x + y) < .4 ? 1 : 0]);
      const door = (x0, x1, open) => { if (!open) { b.push([x0, 1, 14, x1, 30, 14, GR]); b.push([x0 + 1, 14, 14, x1 - 1, 29, 14, [180, 200, 206], 1]); } else { b.push([x1, 1, 15, x1, 30, 26, GR], [x1, 14, 16, x1, 29, 25, [180, 200, 206], 1]); } };
      door(1, 7, false); door(8, 14, v === 1); b.push([0, 0, 14, 0, 31, 14, GR], [15, 0, 14, 15, 31, 14, GR], [0, 31, 14, 15, 31, 14, GR], [0, 0, 14, 15, 0, 14, GR]);
      b.push([7, 16, 15, 8, 19, 15, [36, 36, 38]], [7, 19, 15, 7, 19, 15, v === 1 ? [40, 40, 40] : [200, 40, 30]], [3, 30, 15, 12, 30, 15, [190, 40, 34]]); // keypad, its light, red label
      if (v === 1) b.push([7, 12, 15, 8, 14, 15, [110, 104, 96]], [6, 0, 15, 9, 0, 17, [180, 200, 206], 1]); // pry marks, glass on the floor
      return bm(16, 32, 27, b, { rust: .25, dirtY: 3 }); }
    case 'supplyshelf': { const b = []; for (const [x, z] of [[0, 2], [15, 2], [0, 13], [15, 13]]) b.push([x, 0, z, x, 31, z, H_CHR]);
      for (const y of [1, 9, 17, 25, 31]) { b.push([0, y, 2, 15, y, 2, H_CHR], [0, y, 13, 15, y, 13, H_CHR], [0, y, 2, 0, y, 13, H_CHR], [15, y, 2, 15, y, 13, H_CHR]); for (let x = 2; x < 15; x += 3) b.push([x, y, 3, x, y, 12, mul(H_CHR, .9)]); }
      const BIN = [[60, 100, 170], [200, 190, 160], [140, 120, 90]], looted = v === 1;
      for (const y of [2, 10, 18, 26]) for (const x of [1, 8]) { if (r(x + y * 5) > (looted ? .35 : .9)) continue; const k = Math.floor(r(x * 3 + y) * 3), c = BIN[k];
        if (k === 0) b.push([x, y, 3, x + 6, y + 4, 12, c], [x + 1, y + 1, 4, x + 5, y + 4, 11, null], [x + 1, y + 1, 4, x + 5, y + 2, 11, [226, 222, 210]], [x + 2, y + 3, 13, x + 4, y + 3, 13, P_W]);
        else b.push([x, y, 3, x + 6, y + 5, 12, c], [x, y + 5, 7, x + 6, y + 5, 8, mul(c, .8)], [x + 2, y + 3, 13, x + 4, y + 4, 13, P_W]); }
      if (looted) b.push([2, 0, 14, 8, 3, 17, BIN[1]], [3, 3, 15, 7, 3, 16, mul(BIN[1], .8)]);
      return bm(16, 32, 18, b, { rust: .3, dirtY: 3 }); }
    case 'morguefr': { const ST = [176, 180, 180], b = [[0, 0, 0, 15, 31, 15, ST], [0, 0, 0, 15, 0, 15, [60, 60, 62]]];
      const openRow = v === 1 || v === 2 ? 1 : v === 3 ? 2 : -1;
      for (let i = 0; i < 3; i++) { const y0 = 1 + i * 10; if (i === openRow) { b.push([1, y0, 1, 14, y0 + 8, 16, [20, 20, 22]], [0, y0, 17, 0, y0 + 8, 29, mul(ST, 1.05)], [1, y0 + 4, 26, 1, y0 + 5, 28, H_CHR]); // door swung open
          if (v !== 3) { b.push([2, y0 + 1, 16, 13, y0 + 1, 31, ST], [2, y0, 16, 2, y0 + 1, 31, mul(ST, .8)], [13, y0, 16, 13, y0 + 1, 31, mul(ST, .8)], [2, y0 - 1, 30, 13, y0 + 1, 31, mul(ST, .9)]); // tray out
            if (v === 2) { for (let z = 17; z < 31; z++) { const h = z > 26 ? 2 : z > 24 ? 1 : 3; b.push([4, y0 + 2, z, 11, y0 + 1 + h, z, z > 26 ? [44, 44, 46] : [40, 42, 44]]); } b.push([7, y0 + 5, 17, 8, y0 + 5, 28, [120, 120, 124]], [6, y0 + 1, 30, 7, y0 + 2, 31, [214, 196, 140]]); } } // body bag, zip, toe tag
          continue; }
        b.push([1, y0, 16, 14, y0 + 8, 16, mul(ST, 1.06)], [0, y0 + 9, 16, 15, y0 + 9, 16, mul(ST, .8)], [11, y0 + 3, 17, 13, y0 + 5, 17, H_CHR], [12, y0 + 3, 17, 12, y0 + 5, 18, H_CHR], [1, y0 + 1, 17, 1, y0 + 2, 17, H_HG], [1, y0 + 6, 17, 1, y0 + 7, 17, H_HG], [3, y0 + 6, 17, 7, y0 + 7, 17, P_W]);
        if (v === 3 && i === 0) b.push([2, y0 + 2, 17, 6, y0 + 4, 17, [140, 136, 126]], [1, 0, 16, 10, 0, 19, H_BLD2]); } // dents, a dried pool at the foot
      if (v === 3) b.push([1, 11, 16, 14, 19, 16, [20, 20, 22]], [3, 10, 17, 12, 10, 25, mul(ST, 1.06)]); // second door torn off, lying out
      return bm(16, 32, 32, b, { rust: .3, dirtY: 4 }); }
    case 'autopsy': { const ST = [184, 188, 188], b = [[6, 0, 5, 10, 12, 10, ST], [21, 0, 5, 25, 12, 10, ST], [4, 0, 4, 12, 0, 11, mul(ST, .85)], [19, 0, 4, 27, 0, 11, mul(ST, .85)], [0, 13, 1, 31, 13, 14, ST]];
      b.push([0, 14, 1, 31, 15, 1, ST], [0, 14, 14, 31, 15, 14, ST], [0, 14, 1, 0, 15, 14, ST], [31, 14, 1, 31, 15, 14, ST]); for (let x = 3; x < 26; x += 3) b.push([x, 13, 7, x, 13, 8, [40, 40, 42]]);
      b.push([26, 13, 3, 30, 13, 12, [150, 154, 154]], [27, 12, 6, 29, 12, 9, [40, 40, 42]], [24, 0, 7, 25, 12, 8, [120, 120, 120]], [29, 14, 13, 30, 20, 13, H_CHR], [29, 20, 10, 30, 20, 13, H_CHR], [29, 18, 10, 30, 19, 10, H_CHR]); // sink, drain pipe, gooseneck tap
      b.push([2, 14, 6, 4, 15, 9, [40, 40, 40]], [16, 14, 2, 20, 14, 3, [60, 60, 60]], [17, 14, 3, 19, 14, 3, [70, 140, 120]]); // head block, coiled hose
      if (v === 1) b.push([6, 14, 3, 18, 14, 11, [96, 54, 40]], [9, 14, 5, 14, 14, 9, [78, 36, 28]], [27, 13, 5, 29, 13, 8, [70, 30, 24]], [24, 0, 9, 26, 0, 13, [70, 34, 28]]);
      return bm(32, 21, 16, b, { rust: .15, dirtY: 2 }); }
    case 'barricade': { const b = [[0, 0, 2, 31, 15, 3, H_HF], [1, 1, 4, 30, 14, 6, [86, 112, 136]], [0, 0, 1, 31, 0, 6, H_HG], [0, 15, 1, 31, 15, 4, H_HG]]; // a bed on its side, mattress toward you
      b.push([2, 0, 7, 12, 13, 14, H_LAM], [3, 2, 15, 11, 11, 15, mul(H_LAM, 1.05)], [14, 0, 8, 26, 1, 14, H_CHR], [16, 1, 9, 17, 9, 10, H_CHR], [23, 1, 9, 24, 9, 10, H_CHR], [15, 9, 8, 25, 10, 13, [40, 44, 52]]); // cabinet and a wheelchair wedged in
      for (const [x0, y0] of [[0, 4], [12, 9], [20, 3]]) b.push([x0, y0, 7, x0 + 10, y0 + 1, 7, [126, 96, 64]]); // planks nailed across
      b.push([28, 0, 8, 31, 3, 12, [150, 140, 120]], [27, 4, 9, 30, 6, 11, [70, 66, 60]]); // boxes stuffed in the gap
      return bm(32, 16, 16, b, { rust: .5, dirtY: 4 }); }
  } }

// ================= HOSPITAL PROPS (no collision; placed with the studio prop placer) =================
// mount: floor, surface (floor or the top of furniture), wall (back against the wall face). d = depth in 1/16 m for wall offset.
export const HOSP_PROPS = {
  curtain: { name: 'Privacy curtain', mount: 'floor', looks: ['Closed', 'Pulled open', 'Torn'] }, vitals: { name: 'Vitals monitor on arm', mount: 'wall', d: 14 }, headwall: { name: 'Oxygen and suction panel', mount: 'wall', d: 4 },
  callcord: { name: 'Nurse call cord', mount: 'wall', d: 2 }, walltv: { name: 'Wall TV on bracket', mount: 'wall', d: 9 }, whiteboard: { name: 'Patient whiteboard', mount: 'wall', d: 1 },
  dflowers: { name: 'Dead flowers', mount: 'surface' }, cards: { name: 'Get-well cards', mount: 'surface' }, pbag: { name: 'Personal bag', mount: 'floor' }, slippers: { name: 'Slippers', mount: 'floor' },
  handrail: { name: 'Wall handrail', mount: 'wall', d: 3 }, sanitizer: { name: 'Hand sanitiser', mount: 'wall', d: 2 }, extcab: { name: 'Fire extinguisher cabinet', mount: 'wall', d: 3 },
  firealarm: { name: 'Fire alarm pull station', mount: 'wall', d: 1 }, bboard: { name: 'Bulletin board', mount: 'wall', d: 1 }, roomplate: { name: 'Room number plate', mount: 'wall', d: 1 },
  pcmonitor: { name: 'Desk monitor', mount: 'surface' }, keyboard: { name: 'Keyboard', mount: 'surface' }, deskphone: { name: 'Desk phone', mount: 'surface' },
  // clutter sets (step 7)
  papers: { name: 'Scattered charts and papers', mount: 'surface', set: 'clutter' }, medwaste: { name: 'Used gauze and syringes', mount: 'surface', set: 'clutter' }, pillspill: { name: 'Spilled pill bottles', mount: 'surface', set: 'clutter' },
  biobin: { name: 'Biohazard bin', mount: 'floor', set: 'clutter', looks: ['Lid shut', 'Lid open', 'Tipped over'] }, sharps: { name: 'Sharps container', mount: 'wall', d: 4, set: 'clutter' }, wastebin: { name: 'Pedal bin', mount: 'floor', set: 'clutter' },
  wastebag: { name: 'Biohazard bags', mount: 'floor', set: 'clutter' }, gowns: { name: 'Dropped gowns and sheets', mount: 'surface', set: 'clutter' }, ivbag: { name: 'Burst IV bag and tubing', mount: 'surface', set: 'clutter' },
  sheetbody: { name: 'Body under a sheet', mount: 'surface', set: 'remains', looks: ['Clean sheet', 'Bloodied sheet', 'Sheet pulled back'] },
  // step 8: ER, operating room, pharmacy, morgue, signs, documents
  fountain: { name: 'Water fountain', mount: 'wall', d: 9 }, ttags: { name: 'Triage tags', mount: 'surface', set: 'clutter' }, qtape: { name: 'Quarantine tape (doorway)', mount: 'wall', d: 1 },
  instrtray: { name: 'Instrument tray stand', mount: 'floor' }, gloveboxes: { name: 'Glove and mask boxes', mount: 'surface', set: 'clutter' },
  bodybag: { name: 'Body bag', mount: 'surface', set: 'remains', looks: ['Zipped', 'Opened', 'Bloodied'] },
  deptsign: { name: 'Department sign', mount: 'wall', d: 1, set: 'sign', text: true, looks: ['EMERGENCY >', '< PHARMACY', 'MORGUE >', 'RADIOLOGY >', '< INTENSIVE CARE', 'SURGERY >', '< WARD A', 'WARD B >', 'STAIRS', '< ELEVATORS', 'RESTROOMS >', 'NO EXIT'] },
  hazsign: { name: 'Warning sign', mount: 'wall', d: 1, set: 'sign', looks: ['Biohazard', 'Quarantine', 'Staff only', 'Radiation', 'Oxygen in use', 'Do not enter', 'Contact precautions', 'Fall risk', 'Airborne isolation'] },
  dirsign: { name: 'Floor directory', mount: 'wall', d: 1, set: 'sign', text: true, looks: ['GROUND FLOOR|Emergency  ER|Pharmacy  G12|Radiology  G20|Cafeteria  G30|LOWER LEVEL|Morgue  B04|Boiler room  B10|FIRST FLOOR|Ward A, Ward B|Surgery  1-40|Intensive care  1-60'] },
  pchart: { name: 'Patient chart (clipboard)', mount: 'surface', read: true } };
export const READABLE = t => t === 'letter' || !!HOSP_PROPS[t]?.read;
const P_W = [214, 212, 204], P_STEEL = [168, 170, 170], P_DK = [36, 36, 38], P_BLD = [92, 24, 20];
function hospProp(type, seed, cond, v, tx) { const r = k => h3(seed, k, 37); if (EXT[type]) return EXT[type]({ v, cond }, seed); if (LOBBY_LOOKS[type] !== undefined) { const n = LOBBY_LOOKS[type].length, lk = v === undefined || v === null ? Math.floor(r(50) * n) : ((v % n) + n) % n; return lobbyModel(type, seed, lk, voxMesh, h3); } if (LIFE_LOOKS[type] !== undefined) { const n = LIFE_LOOKS[type].length, lk = v === undefined || v === null ? Math.floor(r(50) * n) : ((v % n) + n) % n; return lifeModel(type, seed, lk, voxMesh, h3); } if (DEPT_LOOKS[type] !== undefined) { const n = DEPT_LOOKS[type].length, lk = v === undefined || v === null ? Math.floor(r(50) * n) : ((v % n) + n) % n; return deptModel(type, seed, lk, voxMesh, h3); } if (FARM_LOOKS[type] !== undefined) { const n = FARM_LOOKS[type].length, lk = v === undefined || v === null ? Math.floor(r(50) * n) : ((v % n) + n) % n; return farmModel(type, seed, lk, voxMesh, h3); } if (ROAD_LOOKS[type] !== undefined) { const n = ROAD_LOOKS[type].length, lk = v === undefined || v === null ? Math.floor(r(50) * n) : ((v % n) + n) % n; return roadModel(type, seed, lk, voxMesh, h3); } if (WILD_LOOKS[type] !== undefined) { const L = WILD_LOOKS[type], n = L ? L.length : 1, lk = v === undefined || v === null ? Math.floor(r(50) * n) : ((v % n) + n) % n; return wildModel(type, seed, lk, voxMesh, h3); } if (HOSP_PROPS[type]?.set === 'sign') return hospSign(type, seed, cond, v, tx); if (SCENE_PROPS.has(type)) return sceneProp(type, seed, cond, v); const bm = (nx, ny, nz, b, o = {}) => boxModel(nx, ny, nz, b, seed, { rust: .15, ...o, cond });
  const look = (n) => v === undefined || v === null ? Math.floor(r(50) * n) : ((v % n) + n) % n;
  switch (type) {
    case 'curtain': { const lk = look(3), F = [[150, 176, 170], [176, 166, 140], [140, 158, 180]][Math.floor(r(1) * 3)], b = [[0, 37, 1, 15, 37, 2, P_STEEL], [0, 38, 1, 0, 38, 2, P_STEEL], [15, 38, 1, 15, 38, 2, P_STEEL]];
      const x1 = lk === 1 ? 4 : 15; for (let x = 0; x <= x1; x++) { const z = lk === 1 ? (x % 2 ? 0 : 3) : (x % 4 < 2 ? 1 : 2); b.push([x, 36, 1, x, 36, 2, P_STEEL]);
        let bot = 3; if (lk === 2) bot = x > 6 ? 3 + Math.floor(r(x) * 18) + (x > 10 ? 10 : 0) : 3; const c = (x + Math.floor(r(x + 9) * 2)) % 5 === 0 ? mul(F, .88) : F;
        b.push([x, bot, z, x, 35, z, c]); if (lk === 2 && x > 4 && x < 9 && r(x + 30) < .5) b.push([x, 14, z, x, 22, z, null]); if (lk !== 1 && x % 5 === 2) b.push([x, 6, z, x, 9, z, mul(F, .8)]); }
      if (lk !== 1 && r(5) < .4) b.push([9, 4, 1, 12, 11, 2, P_BLD]); return bm(16, 39, 4, b, { rust: 0, dirtY: 6 }); }
    case 'vitals': { const b = [[0, 3, 0, 3, 9, 0, P_STEEL], [1, 5, 1, 2, 6, 7, P_STEEL], [1, 5, 7, 4, 6, 8, P_STEEL], [3, 4, 8, 4, 6, 9, [60, 60, 62]], [0, 1, 10, 11, 11, 13, [58, 60, 62]], [1, 2, 13, 10, 9, 13, [14, 18, 16]]];
      if (r(2) < .3) b.push([2, 5, 13, 9, 5, 13, [40, 110, 60]], [2, 6, 13, 3, 6, 13, [40, 110, 60]]); else if (r(3) < .5) b.push([3, 3, 13, 6, 7, 13, [160, 170, 168]]); // dead, or a cracked screen
      b.push([1, 10, 13, 2, 10, 13, [140, 40, 30]], [8, 10, 13, 10, 10, 13, [70, 70, 72]], [3, 0, 11, 3, 1, 11, P_DK], [3, -6, 11, 3, 0, 11, P_DK]);
      if (cond >= 4) b.push([3, 3, 13, 7, 7, 13, [36, 34, 32]], [4, 4, 13, 6, 6, 13, null], [9, 1, 10, 11, 3, 13, null]); // screen punched in, a corner broken off
      const m = bm(12, 12, 14, b); if (cond >= 4) m.rotation.x = .18; return m; }
    case 'headwall': { const b = [[0, 0, 0, 13, 5, 1, [196, 190, 172]], [0, 5, 0, 13, 5, 1, [150, 146, 136]], [2, 2, 2, 3, 3, 2, [60, 140, 80]], [5, 2, 2, 6, 3, 2, [220, 200, 60]], [8, 2, 2, 9, 3, 2, P_DK], [11, 1, 2, 12, 4, 3, [210, 220, 224], 1], [11, 4, 2, 12, 4, 3, P_W]];
      b.push([2, 0, 2, 3, 1, 3, [214, 210, 196]], [2, -3, 2, 2, 0, 2, [200, 214, 214]]); if (r(1) < .4) b.push([11, 2, 3, 12, 2, 3, P_BLD]); return bm(14, 6, 4, b, { rust: .1 }); }
    case 'callcord': { const b = [[0, 7, 0, 2, 9, 1, [210, 206, 194]], [1, 8, 2, 1, 8, 2, [190, 40, 30]]]; for (let y = 0; y < 7; y++) b.push([1 + (y % 2), y, 1, 1 + (y % 2), y, 1, [196, 192, 180]]); b.push([0, 0, 0, 2, 1, 2, [200, 50, 40]]); return bm(3, 10, 3, b); }
    case 'walltv': { const b = [[4, 2, 0, 7, 5, 0, P_DK], [5, 3, 1, 6, 4, 4, P_DK], [0, 0, 4, 11, 7, 8, [44, 44, 46]], [1, 1, 8, 10, 6, 8, [16, 18, 20]]];
      if (r(1) < .5) b.push([3, 2, 8, 7, 5, 8, [70, 78, 82]], [4, 3, 8, 4, 3, 8, [150, 160, 166]]); return bm(12, 8, 9, b); }
    case 'whiteboard': { const b = [[0, 0, 0, 13, 9, 0, [170, 172, 172]], [1, 1, 1, 12, 8, 1, [226, 226, 220]], [2, 7, 1, 5, 7, 1, [40, 60, 120]], [2, 5, 1, 4, 5, 1, [40, 60, 120]], [6, 5, 1, 10, 5, 1, [60, 60, 64]], [2, 3, 1, 3, 3, 1, [40, 60, 120]], [5, 3, 1, 9, 3, 1, [160, 50, 40]], [0, -1, 0, 13, -1, 1, [150, 150, 150]], [10, -1, 1, 11, -1, 1, [40, 60, 120]]];
      if (r(1) < .5) b.push([7, 2, 1, 11, 6, 1, [196, 194, 186]]); return bm(14, 10, 2, b, { rust: 0 }); }
    case 'dflowers': { const b = [[1, 0, 1, 3, 4, 3, [150, 170, 176], 1], [1, 5, 1, 3, 5, 3, [150, 170, 176], 1], [2, 1, 2, 2, 3, 2, [96, 84, 52]]]; for (let i = 0; i < 5; i++) { const x = Math.floor(r(i) * 5), z = Math.floor(r(i + 9) * 5), h = 7 + Math.floor(r(i + 4) * 3); b.push([2, 5, 2, 2, h - 1, 2, [96, 84, 52]], [x, h, z, x, h, z, [[110, 72, 50], [96, 70, 40], [130, 100, 60]][i % 3]]); }
      b.push([4, 0, 0, 5, 0, 1, [120, 90, 56]]); return bm(6, 10, 6, b, { rust: 0 }); }
    case 'cards': { const C = [[200, 180, 140], [160, 190, 200], [220, 200, 200]], b = []; for (let i = 0; i < 3; i++) { const x = i * 3; b.push([x, 0, 1 + (i % 2), x + 1, 3, 1 + (i % 2), C[i]], [x, 0, 2 + (i % 2), x + 1, 3, 2 + (i % 2), mul(C[i], .9)], [x, 2, 1 + (i % 2), x, 2, 1 + (i % 2), [180, 60, 60]]); } return bm(9, 4, 4, b, { rust: 0 }); }
    case 'pbag': { const C = [[70, 60, 52], [40, 56, 80], [110, 40, 40]][Math.floor(r(1) * 3)]; return bm(10, 6, 6, [[0, 0, 0, 9, 4, 5, C], [0, 4, 1, 9, 4, 4, mul(C, 1.1)], [2, 5, 2, 7, 5, 3, mul(C, .7)], [1, 0, 0, 8, 0, 5, mul(C, .8)], [0, 2, 5, 9, 2, 5, [160, 150, 120]], [8, 3, 0, 9, 3, 0, [200, 180, 100]]], { rust: 0, dirtY: 2 }); }
    case 'slippers': { const C = [[150, 170, 190], [190, 180, 170], [110, 90, 120]][Math.floor(r(1) * 3)]; return bm(7, 2, 6, [[0, 0, 0, 2, 0, 5, C], [0, 1, 2, 2, 1, 5, mul(C, .9)], [4, 0, 1, 6, 0, 5, C], [4, 1, 3, 6, 1, 5, mul(C, .9)]], { rust: 0 }); }
    case 'handrail': { const b = [[0, 1, 2, 15, 2, 3, [186, 168, 132]]]; for (const x of [2, 13]) b.push([x, 0, 0, x, 1, 2, P_STEEL]); return bm(16, 3, 4, b, { rust: .1 }); }
    case 'sanitizer': return bm(4, 6, 3, [[0, 1, 0, 3, 5, 2, P_W], [1, 0, 1, 2, 0, 2, [120, 120, 124]], [0, 3, 2, 3, 3, 2, [100, 150, 200]], [1, 4, 2, 2, 4, 2, [200, 200, 196], 1]], { rust: 0 });
    case 'extcab': { const empty = r(1) < .35, b = [[0, 0, 0, 7, 13, 2, [170, 40, 34]], [1, 1, 1, 6, 12, 2, [30, 26, 24]], [1, 1, 3, 6, 12, 3, [150, 170, 170], 1], [0, 0, 3, 7, 0, 3, [170, 40, 34]], [0, 13, 3, 7, 13, 3, [170, 40, 34]], [0, 0, 3, 0, 13, 3, [170, 40, 34]], [7, 0, 3, 7, 13, 3, [170, 40, 34]], [2, 11, 3, 5, 11, 3, P_W]];
      if (!empty) b.push([2, 2, 1, 5, 9, 2, [176, 30, 26]], [3, 10, 1, 4, 11, 2, P_DK], [2, 9, 1, 2, 10, 2, P_DK]); if (r(2) < .5) b.push([1, 1, 3, 6, 8, 3, null], [1, 0, 4, 3, 0, 4, [170, 190, 190], 1]); return bm(8, 14, 5, b, { rust: .3 }); }
    case 'firealarm': return bm(4, 5, 2, [[0, 0, 0, 3, 4, 1, [180, 36, 30]], [1, 1, 2, 2, 2, 2, P_W], [0, 4, 1, 3, 4, 1, [214, 210, 196]]], { rust: .2 });
    case 'bboard': { const b = [[0, 0, 0, 15, 10, 0, [120, 90, 56]], [1, 1, 1, 14, 9, 1, [176, 140, 96]]]; const PAP = [[226, 222, 206], [230, 220, 150], [200, 220, 230], [230, 200, 200]];
      for (let i = 0; i < 6; i++) { const x = 1 + Math.floor(r(i) * 10), y = 1 + Math.floor(r(i + 7) * 6), w = 2 + Math.floor(r(i + 3) * 2), h = 2 + Math.floor(r(i + 5) * 2); b.push([x, y, 2, Math.min(14, x + w), Math.min(9, y + h), 2, PAP[i % 4]], [x + 1, Math.min(9, y + h), 2, x + 1, Math.min(9, y + h), 2, [190, 40, 30]]); }
      return bm(16, 11, 3, b, { rust: 0 }); }
    case 'roomplate': return bm(5, 3, 2, [[0, 0, 0, 4, 2, 0, [40, 70, 110]], [1, 1, 1, 1, 1, 1, P_W], [3, 1, 1, 3, 1, 1, P_W], [2, 2, 1, 2, 2, 1, P_W]], { rust: 0 });
    case 'pcmonitor': { const b = [[2, 0, 1, 5, 0, 3, P_DK], [3, 1, 2, 4, 2, 2, P_DK], [0, 2, 1, 7, 7, 3, [196, 190, 176]], [1, 3, 4, 6, 6, 4, [20, 24, 26]], [0, 2, 0, 7, 7, 0, mul([196, 190, 176], .9)]];
      if (cond >= 3) b.push([2, 4, 4, 2, 6, 4, [150, 156, 156]], [3, 4, 4, 4, 4, 4, [150, 156, 156]], [5, 5, 4, 5, 5, 4, [90, 96, 96]]); // cracked glass
      const m = bm(8, 8, 5, b, { rust: 0 }); if (cond >= 4) { const g = new THREE.Group(); m.rotation.x = -Math.PI / 2 + .05; m.position.set(0, .06, .14); g.add(m); return g; } return m; }
    case 'keyboard': { const b = [[0, 0, 0, 7, 0, 2, [190, 184, 170]]]; for (let x = 0; x < 8; x += 2) for (let z = 0; z < 3; z++) if (r(x * 3 + z) < .85) b.push([x, 1, z, x, 1, z, [150, 146, 136]]); return bm(8, 2, 3, b, { rust: 0 }); }
    case 'papers': { const PAP = [[226, 222, 206], [214, 208, 186], [200, 214, 222], [230, 220, 160]], b = [];
      for (let i = 0; i < 9; i++) { const x = Math.floor(r(i) * 10), z = Math.floor(r(i + 20) * 9), w = 3 + Math.floor(r(i + 3) * 2), d = 4 + Math.floor(r(i + 5) * 2), c = PAP[i % 4]; b.push([x, 0, z, x + w - 1, 0, z + d - 1, c]); if (r(i + 40) < .5) b.push([x + 1, 0, z + 1, x + w - 2, 0, z + 1, [70, 66, 60]]); }
      b.push([3, 0, 4, 7, 1, 9, [176, 168, 150]], [3, 1, 4, 7, 1, 4, [120, 112, 96]], [4, 2, 5, 6, 2, 8, [226, 222, 206]]); if (r(60) < .5) b.push([8, 0, 2, 10, 0, 3, P_BLD]); return bm(14, 3, 14, b, { rust: 0, dirtY: 1 }); }
    case 'medwaste': { const b = []; for (let i = 0; i < 6; i++) { const x = Math.floor(r(i) * 9), z = Math.floor(r(i + 9) * 9); b.push([x, 0, z, x + 2, 0, z + 2, [226, 222, 210]], [x + 1, 1, z, x + 1, 1, z + 1, [214, 210, 196]]); if (r(i + 30) < .6) b.push([x, 0, z + 1, x + 1, 0, z + 1, i % 2 ? P_BLD : [120, 46, 32]]); }
      for (let i = 0; i < 3; i++) { const x = 1 + Math.floor(r(i + 50) * 8), z = 1 + Math.floor(r(i + 60) * 8); b.push([x, 0, z, x + 3, 0, z, [214, 220, 224], 1], [x + 4, 0, z, x + 5, 0, z, P_STEEL], [x - 1, 0, z, x - 1, 0, z, [230, 150, 40]]); }
      b.push([10, 0, 9, 12, 2, 11, [230, 230, 226]], [10, 3, 9, 12, 3, 11, [60, 120, 200]]); return bm(14, 4, 13, b, { rust: 0, dirtY: 1 }); }
    case 'pillspill': { const BOT = [[200, 130, 50], [210, 140, 60], [226, 222, 214]], b = [];
      for (let i = 0; i < 3; i++) { const x = 1 + i * 4, z = 2 + Math.floor(r(i) * 4), c = BOT[i % 3]; if (i === 1) b.push([x, 0, z, x + 1, 3, z + 1, c, 1], [x, 4, z, x + 1, 4, z + 1, P_W]); else b.push([x, 0, z, x + 3, 1, z + 1, c, 1], [x + 4, 0, z, x + 4, 1, z + 1, P_W]); }
      for (let i = 0; i < 14; i++) { const x = Math.floor(r(i + 20) * 14), z = Math.floor(r(i + 40) * 10); b.push([x, 0, z, x, 0, z, [[236, 232, 222], [220, 120, 110], [120, 170, 220]][i % 3]]); } return bm(14, 5, 10, b, { rust: 0 }); }
    case 'biobin': { const lk = look(3), RED = [176, 40, 34], b = [[0, 0, 0, 9, 13, 9, RED], [1, 1, 1, 8, 13, 8, null], [1, 1, 1, 8, 1, 8, mul(RED, .6)], [3, 7, 10, 6, 10, 10, [230, 200, 60]], [4, 8, 10, 5, 9, 10, P_DK], [-1, 0, 2, -1, 1, 7, P_DK], [10, 0, 2, 10, 1, 7, P_DK], [2, 0, 10, 7, 0, 11, P_DK]];
      if (lk === 0) b.push([0, 14, 0, 9, 14, 9, mul(RED, .9)], [3, 15, 8, 6, 15, 9, mul(RED, .7)]); else b.push([0, 14, -1, 9, 22, -1, mul(RED, .9)], [2, 12, 2, 7, 13, 7, [200, 60, 50]], [3, 13, 3, 4, 14, 4, [226, 222, 210]]);
      const m = bm(12, 23, 12, b, { rust: .1, dirtY: 4 }); if (lk === 2) { const g = new THREE.Group(); m.rotation.z = Math.PI / 2; m.position.set(.4, 10 / 32, 0); g.add(m); return g; } return m; }
    case 'sharps': return bm(7, 8, 5, [[0, 0, 0, 6, 1, 4, [80, 80, 84]], [0, 2, 0, 6, 7, 4, [196, 40, 34]], [1, 7, 1, 5, 7, 3, [230, 220, 200]], [2, 7, 2, 4, 7, 2, P_DK], [1, 3, 5, 5, 5, 5, [230, 200, 60]], [2, 4, 5, 2, 4, 5, P_DK], [4, 8, 2, 4, 8, 2, [214, 220, 224], 1]], { rust: 0 });
    case 'wastebin': { const C = [[196, 192, 182], [150, 160, 156], [176, 160, 120]][Math.floor(r(1) * 3)]; const b = [[0, 0, 0, 7, 11, 7, C], [1, 1, 1, 6, 11, 6, null], [0, 12, 0, 7, 12, 7, mul(C, .92)], [2, 0, 8, 5, 0, 9, P_DK], [7, 12, 2, 7, 12, 5, P_DK]];
      if (r(2) < .5) b.push([1, 12, 1, 6, 13, 6, [50, 50, 54]], [2, 13, 2, 3, 14, 3, [226, 222, 210]]); return bm(8, 15, 10, b, { rust: .2 }); }
    case 'wastebag': { const b = []; for (const [cx, cz, h, k] of [[4, 4, 7, 0], [11, 5, 5, 1], [7, 10, 4, 2]]) { const R = k === 2 ? 3 : 4; for (let y = 0; y < h; y++) { const rr = y > h - 3 ? R - (y - (h - 3)) - 1 : R; b.push([cx - rr, y, cz - rr, cx + rr, y, cz + rr, mul([186, 40, 36], .85 + r(k * 9 + y) * .2)]); }
        b.push([cx, h, cz, cx, h + 1, cz, [150, 30, 30]]); if (k === 0) b.push([cx - 2, 3, cz + R, cx + 1, 4, cz + R, [20, 20, 20]]); } return bm(16, 9, 15, b, { rust: 0, dirtY: 1 }); }
    case 'gowns': { const C = [[150, 176, 170], [214, 212, 204], [140, 158, 180]], b = []; for (let i = 0; i < 4; i++) { const x = Math.floor(r(i) * 8), z = Math.floor(r(i + 10) * 8), c = C[i % 3]; b.push([x, 0, z, x + 6, 0, z + 5, c], [x + 1, 1, z + 1, x + 4, 1, z + 3, mul(c, .9)]); if (i === 0) for (let k = 0; k < 4; k++) b.push([x + k * 2, 1, z, x + k * 2, 1, z, [90, 110, 150]]); }
      if (r(20) < .6) b.push([5, 1, 5, 8, 1, 7, P_BLD]); return bm(15, 3, 14, b, { rust: 0, dirtY: 1 }); }
    case 'ivbag': { const b = [[0, 0, 0, 4, 0, 6, [210, 224, 228], 1], [1, 1, 1, 3, 1, 5, [200, 216, 220], 1], [2, 0, 7, 2, 0, 8, P_W], [5, 0, 2, 8, 0, 3, [190, 214, 224], 1]];
      for (let i = 0; i < 12; i++) b.push([2 + Math.round(Math.sin(i * .6) * 3) + (i > 6 ? 4 : 0), 0, 8 + i, 2 + Math.round(Math.sin(i * .6) * 3) + (i > 6 ? 4 : 0), 0, 8 + i, [214, 222, 226]]); b.push([6, 0, 19, 7, 0, 20, [60, 120, 200]]); return bm(12, 2, 21, b, { rust: 0 }); }
    case 'sheetbody': { const lk = look(3), SH = [222, 218, 206], b = []; // lying along z, head at +z; 12 wide, 30 long
      const prof = z => z > 25 ? (z > 28 ? 2 : 4) : z > 23 ? 2.5 : z > 15 ? 5 : z > 9 ? 4.5 : 3.6, half = z => z > 25 ? 3 : z > 23 ? 2.5 : z > 15 ? 5 : z > 9 ? 4.5 : 4;
      for (let z = 0; z < 31; z++) { const h = Math.round(prof(z)), hw = Math.round(half(z)); for (let x = 6 - hw - 1; x <= 6 + hw; x++) { const edge = x === 6 - hw - 1 || x === 6 + hw; b.push([x, 0, z, x, edge ? 1 : h - (Math.abs(x - 6) > hw - 2 ? 1 : 0), z, mul(SH, .9 + r(x * 31 + z) * .1)]); } if (z < 9) b.push([3, 0, z, 3, 2, z, mul(SH, .82)], [8, 0, z, 8, 2, z, mul(SH, .82)]); }
      b.push([0, 0, 0, 0, 0, 30, mul(SH, .85)], [12, 0, 0, 12, 0, 30, mul(SH, .85)], [5, 3, 0, 5, 4, 1, mul(SH, .95)], [7, 3, 0, 7, 4, 1, mul(SH, .95)]);
      if (lk >= 1) b.push([4, 5, 14, 8, 5, 19, P_BLD], [3, 4, 16, 3, 4, 18, P_BLD], [5, 4, 26, 7, 4, 27, mul(P_BLD, .8)], [10, 1, 13, 12, 1, 15, P_BLD]);
      if (lk === 2) { b.push([1, 0, 23, 11, 5, 30, null]); for (let z = 23; z < 31; z++) b.push([1, 0, z, 11, 1, z, mul(SH, .9)]); b.push([4, 0, 25, 8, 4, 30, [126, 128, 112]], [5, 3, 27, 5, 3, 27, [30, 26, 24]], [7, 3, 27, 7, 3, 27, [30, 26, 24]], [5, 1, 30, 7, 2, 30, [90, 84, 70]], [4, 2, 21, 8, 3, 22, [214, 212, 204]], [4, 3, 22, 8, 4, 22, [126, 128, 112]]); }
      return bm(13, 6, 31, b, { rust: 0, dirtY: 2 }); }
    case 'fountain': return bm(10, 12, 9, [[1, 0, 0, 8, 7, 2, [176, 178, 176]], [0, 8, 0, 9, 10, 8, P_STEEL], [1, 10, 1, 8, 10, 7, null], [1, 9, 1, 8, 9, 7, [130, 132, 130]], [4, 9, 3, 5, 9, 4, [60, 60, 60]], [4, 10, 2, 4, 11, 2, H_CHR], [9, 9, 3, 9, 10, 5, [190, 190, 186]], [2, 3, 3, 7, 3, 3, [120, 122, 120]], [3, 8, 7, 6, 8, 8, [120, 100, 70]]], { rust: .4 });
    case 'ttags': { const C = [[30, 30, 30], [190, 40, 34], [220, 190, 50], [60, 140, 70]], b = []; for (let i = 0; i < 4; i++) { const x = Math.floor(r(i) * 8), z = Math.floor(r(i + 5) * 6); b.push([x, 0, z, x + 2, 0, z + 3, [226, 220, 200]], [x, 0, z + 3, x + 2, 0, z + 4, C[i]], [x + 1, 0, z - 1, x + 1, 0, z - 1, [200, 190, 160]]); } return bm(11, 1, 11, b, { rust: 0 }); }
    case 'qtape': { const Y = [222, 190, 40], K = [30, 28, 26], b = []; for (let y = 0; y < 32; y++) { const xa = Math.round(y / 2), xb = 15 - xa; for (const x of [xa, xb]) b.push([x, y, 0, x, y, 0, (y >> 2) % 2 ? K : Y]); }
      for (let x = 0; x < 16; x++) b.push([x, 18, 0, x, 18, 0, (x >> 1) % 2 ? K : Y]); for (let y = 0; y < 5; y++) b.push([15, 17 - y, 0, 15, 17 - y, 0, Y]); return bm(16, 32, 1, b, { rust: 0, dirtY: 0 }); }
    case 'instrtray': { const b = [[0, 0, 0, 9, 0, 1, H_CHR], [0, 0, 0, 1, 0, 9, H_CHR], [0, 0, 8, 9, 0, 9, H_CHR], [1, 1, 1, 1, 15, 1, H_CHR], [0, 16, 0, 11, 16, 8, P_STEEL], [0, 17, 0, 11, 17, 0, P_STEEL], [0, 17, 8, 11, 17, 8, P_STEEL], [11, 17, 0, 11, 17, 8, P_STEEL], [0, 17, 0, 0, 17, 8, P_STEEL]];
      b.push([2, 17, 2, 6, 17, 2, H_CHR], [2, 17, 3, 3, 17, 3, [60, 60, 62]], [2, 17, 5, 7, 17, 5, H_CHR], [8, 17, 5, 8, 17, 6, H_CHR], [3, 17, 6, 8, 17, 7, [230, 228, 220]], [8, 17, 2, 10, 17, 3, [214, 216, 218]]); // scalpel, forceps, clamp, gauze, kidney dish
      if (r(1) < .6) b.push([4, 17, 6, 6, 17, 7, P_BLD], [9, 16, 4, 9, 13, 4, P_BLD]); return bm(12, 18, 10, b, { rust: .2 }); }
    case 'gloveboxes': { const b = [[0, 0, 0, 7, 3, 3, [232, 232, 228]], [0, 1, 4, 7, 2, 4, [70, 110, 190]], [2, 3, 1, 4, 3, 2, [120, 160, 220]], [9, 0, 0, 15, 3, 3, [232, 232, 228]], [9, 1, 4, 15, 2, 4, [90, 150, 170]], [11, 3, 1, 13, 4, 2, [130, 200, 210]]];
      b.push([1, 0, 5, 3, 0, 6, [120, 160, 220]], [5, 0, 6, 6, 0, 8, [120, 160, 220]], [10, 0, 6, 13, 0, 7, [180, 220, 226]]); return bm(16, 5, 9, b, { rust: 0 }); }
    case 'bodybag': { const lk = look(3), BG = r(1) < .7 ? [36, 38, 40] : [210, 210, 204], b = []; // head toward +z
      const prof = z => z > 26 ? 2 : z > 24 ? 3 : z > 16 ? 4 : z > 9 ? 4 : 3, half = z => z > 25 ? 3 : z > 23 ? 3 : z > 16 ? 5 : z > 9 ? 4 : 4;
      for (let z = 0; z < 30; z++) { const h = prof(z), hw = half(z); b.push([5 - hw, 0, z, 6 + hw, 0, z, mul(BG, .9)], [6 - hw, 1, z, 5 + hw, h - 1, z, mul(BG, .96 + r(z) * .06)], [7 - hw, h, z, 4 + hw, h, z, BG]); }
      for (let z = 1; z < 29; z++) b.push([5, prof(z) + (z > 16 && z < 24 ? 0 : 0), z, 5, prof(z), z, [110, 112, 116]]); b.push([5, 3, 29, 5, 4, 29, [150, 150, 150]], [4, 1, -0, 6, 2, 0, [214, 196, 140]]); // zip, pull, toe tag
      if (lk === 1) { b.push([2, 1, 22, 9, 4, 29, null]); for (let z = 22; z < 30; z++) b.push([2, 1, z, 2, 2, z, BG], [9, 1, z, 9, 2, z, BG]); b.push([3, 1, 24, 8, 3, 29, [120, 124, 108]], [4, 3, 26, 4, 3, 26, [30, 26, 24]], [6, 3, 26, 6, 3, 26, [30, 26, 24]], [3, 1, 21, 8, 2, 23, BG]); }
      if (lk === 2) b.push([1, 0, 10, 4, 1, 16, P_BLD], [3, 4, 12, 7, 4, 17, mul(P_BLD, .8)], [8, 0, 8, 11, 0, 12, P_BLD]);
      return bm(12, 6, 30, b, { rust: 0, dirtY: 1 }); }
    case 'pchart': return bm(6, 1, 8, [[0, 0, 0, 5, 0, 7, [120, 96, 64]], [1, 1, 1, 4, 1, 7, [232, 228, 214]], [2, 1, 6, 3, 1, 7, H_CHR], [1, 1, 4, 3, 1, 4, [60, 60, 70]], [1, 1, 2, 4, 1, 2, [60, 60, 70]]], { rust: 0 });
    case 'deskphone': return bm(5, 3, 5, [[0, 0, 0, 4, 1, 4, [40, 40, 42]], [0, 2, 0, 4, 2, 1, [40, 40, 42]], [1, 1, 2, 3, 1, 4, [70, 70, 72]], [4, 0, 2, 4, 0, 2, [30, 30, 30]]], { rust: 0 });
  } }

// ---- hospital signs: a voxel plate with a painted canvas face. Text can be changed per sign (o.text), else the look's text ----
const SIGN_TEX = new Map();
function signTex(key, w, h, seed, cond, draw) { const k = key + '|' + seed % 7 + '|' + cond; if (SIGN_TEX.has(k)) return SIGN_TEX.get(k);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); draw(c, w, h); const R2 = i => h3(seed, i, 53);
  // wear: grime from the top edge, scratches, flecks of missing paint, rust runs from the screws
  const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, `rgba(60,50,36,${.12 + cond * .05})`); gr.addColorStop(.5, 'rgba(60,50,36,0)'); gr.addColorStop(1, `rgba(40,34,26,${.08 + cond * .04})`); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 40 + cond * 50; i++) { c.fillStyle = R2(i) < .5 ? `rgba(30,26,22,${.15 + R2(i + 500) * .3})` : `rgba(230,226,214,${.1 + R2(i + 900) * .25})`; c.fillRect(R2(i + 100) * w, R2(i + 200) * h, 1 + R2(i + 300) * 3, 1 + R2(i + 400) * 2); }
  c.strokeStyle = 'rgba(220,214,200,.25)'; c.lineWidth = 1; for (let i = 0; i < 3 + cond; i++) { const x = R2(i + 600) * w, y = R2(i + 700) * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R2(i + 800) - .5) * 60, y + (R2(i + 850) - .5) * 14); c.stroke(); }
  for (const [sx, sy] of [[6, 6], [w - 6, 6]]) { const g2 = c.createLinearGradient(0, sy, 0, sy + h * .5); g2.addColorStop(0, `rgba(130,62,24,${.2 + cond * .12})`); g2.addColorStop(1, 'rgba(130,62,24,0)'); c.fillStyle = g2; c.fillRect(sx - 1.5, sy, 3, h * .5); c.fillStyle = '#6a6a66'; c.beginPath(); c.arc(sx, sy, 2.5, 0, 6.28); c.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; SIGN_TEX.set(k, t); return t; }
const fitText = (c, txt, max, px, weight = 700) => { let s = px; do { c.font = `${weight} ${s}px Oswald, Impact, sans-serif`; s -= 2; } while (c.measureText(txt).width > max && s > 8); };
const arrow = (c, x, y, s, dir) => { c.beginPath(); c.moveTo(x - dir * s * .6, y - s * .18); c.lineTo(x, y - s * .18); c.lineTo(x, y - s * .5); c.lineTo(x + dir * s * .6, y); c.lineTo(x, y + s * .5); c.lineTo(x, y + s * .18); c.lineTo(x - dir * s * .6, y + s * .18); c.closePath(); c.fill(); };
function hospSign(type, seed, cond, v, tx) { const M = HOSP_PROPS[type], n = M.looks.length, li = v === undefined || v === null ? Math.floor(h3(seed, 50, 37) * n) : ((v % n) + n) % n, text = tx || M.looks[li];
  if (type === 'hangsign') return hangSign(type, seed, cond, v, tx);
  if (type === 'notice') { // a sheet of paper taped up, written in marker; corners curling
    const tex = signTex('n' + text, 192, 256, seed, cond, (c, w, h) => { c.fillStyle = ['#ece6d4', '#e4ddc6', '#efe9b8'][seed % 3]; c.fillRect(8, 8, w - 16, h - 16); c.fillStyle = 'rgba(120,100,70,.25)'; for (let i = 0; i < 30; i++) c.fillRect(8 + Math.random() * (w - 16), 8 + Math.random() * (h - 16), 2, 2);
      c.fillStyle = 'rgba(210,200,160,.75)'; c.save(); c.translate(w / 2, 10); c.rotate(-.06); c.fillRect(-26, -8, 52, 16); c.restore(); c.save(); c.translate(18, h - 14); c.rotate(.7); c.fillRect(-14, -6, 28, 12); c.restore();
      const lines = text.split(/\||\n/), col = ['#1a1a1a', '#9a1c16', '#1c2a6a'][seed % 3]; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; const fs = lines.length > 2 ? 30 : 38;
      lines.forEach((l, i) => { c.save(); c.translate(w / 2 + (Math.random() - .5) * 6, h / 2 + (i - (lines.length - 1) / 2) * (fs + 8)); c.rotate((Math.random() - .5) * .08); c.font = `700 ${fs}px "Marker Felt", "Comic Sans MS", cursive`; let f = fs; while (c.measureText(l).width > w - 36 && f > 14) { f -= 2; c.font = `700 ${f}px "Marker Felt", "Comic Sans MS", cursive`; } c.fillText(l, 0, 0); c.restore(); });
      c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.moveTo(40, h - 40); c.lineTo(w - 40, h - 44); c.stroke(); });
    const g = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(.36, .48), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .95, side: THREE.DoubleSide })); face.position.set(0, .3, .006); face.rotation.z = (h3(seed, 61, 37) - .5) * .1; face.receiveShadow = true; g.add(face); return g; } if (type === 'letters') return lettersModel({ text: tx || M.looks[0], lh: 1, style: 'metal' }, seed, cond);
  let pw, ph, tex, plate = [40, 66, 104];
  if (type === 'deptsign') { pw = 24; ph = 6; tex = signTex('d' + text, 384, 96, seed, cond, (c, w, h) => { c.fillStyle = '#284a76'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e8ecef'; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12);
      let t = text.trim(), L = 0, Rr = 0; if (t.startsWith('<')) { L = 1; t = t.slice(1).trim(); } if (t.endsWith('>')) { Rr = 1; t = t.slice(0, -1).trim(); }
      c.fillStyle = '#eef0f0'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitText(c, t, w - 40 - (L + Rr) * 60, 50); c.fillText(t, w / 2 + (L - Rr) * 28, h / 2 + 2); if (L) arrow(c, 40, h / 2, 40, -1); if (Rr) arrow(c, w - 40, h / 2, 40, 1); }); }
  else if (type === 'hazsign') { pw = 10; ph = 13; plate = [150, 150, 146]; tex = signTex('h' + li, 160, 208, seed, cond, (c, w, h) => { const K = M.looks[li]; c.textAlign = 'center'; c.textBaseline = 'middle';
      const tre = (x, y, s, col) => { c.fillStyle = col; for (let i = 0; i < 3; i++) { const a = i * 2.094 - 1.571; c.beginPath(); c.arc(x + Math.cos(a) * s * .42, y + Math.sin(a) * s * .42, s * .32, 0, 6.28); c.fill(); } c.fillStyle = '#e6c22c'; c.beginPath(); c.arc(x, y, s * .2, 0, 6.28); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x, y, s * .1, 0, 6.28); c.fill(); };
      if (K === 'Biohazard' || K === 'Radiation') { c.fillStyle = '#e6c22c'; c.fillRect(0, 0, w, h); c.fillStyle = '#161412'; c.fillRect(0, 0, w, 10); c.fillRect(0, h - 10, w, 10);
        if (K === 'Radiation') { c.beginPath(); c.arc(w / 2, 84, 10, 0, 6.28); c.fill(); for (let i = 0; i < 3; i++) { const a = i * 2.094 - 1.571; c.beginPath(); c.moveTo(w / 2, 84); c.arc(w / 2, 84, 52, a - .5, a + .5); c.closePath(); c.fill(); } c.fillStyle = '#e6c22c'; c.beginPath(); c.arc(w / 2, 84, 16, 0, 6.28); c.fill(); c.fillStyle = '#161412'; c.beginPath(); c.arc(w / 2, 84, 10, 0, 6.28); c.fill(); }
        else tre(w / 2, 82, 92, '#161412'); c.fillStyle = '#161412'; fitText(c, K.toUpperCase(), w - 20, 30); c.fillText(K.toUpperCase(), w / 2, 160); c.font = '600 13px Oswald, sans-serif'; c.fillText(K === 'Radiation' ? 'X-RAY IN USE' : 'INFECTIOUS WASTE', w / 2, 186); }
      else if (K === 'Do not enter') { c.fillStyle = '#ece8de'; c.fillRect(0, 0, w, h); c.fillStyle = '#b4261e'; c.beginPath(); c.arc(w / 2, 82, 62, 0, 6.28); c.fill(); c.fillStyle = '#ece8de'; c.fillRect(w / 2 - 46, 72, 92, 20); c.fillStyle = '#161412'; fitText(c, 'DO NOT ENTER', w - 20, 28); c.fillText('DO NOT ENTER', w / 2, 172); }
      else { const red = K !== 'Oxygen in use'; const HC = { 'Contact precautions': '#c86a1e', 'Fall risk': '#d8a82a', 'Airborne isolation': '#6a3a8a' }[K]; c.fillStyle = '#ece8de'; c.fillRect(0, 0, w, h); c.fillStyle = HC || (red ? '#b4261e' : '#2a5a9a'); c.fillRect(0, 0, w, 56); c.fillStyle = '#f4f0e6'; const head = K === 'Quarantine' ? 'QUARANTINE' : K === 'Staff only' ? 'NOTICE' : K === 'Contact precautions' ? 'STOP' : K === 'Fall risk' ? 'FALL RISK' : K === 'Airborne isolation' ? 'AIRBORNE' : 'CAUTION'; fitText(c, head, w - 16, 34); c.fillText(head, w / 2, 30);
        c.fillStyle = '#1c1a18'; const lines = K === 'Quarantine' ? ['DO NOT ENTER', 'INFECTED', 'PATIENTS', 'ORDER 7-12'] : K === 'Staff only' ? ['AUTHORISED', 'STAFF', 'ONLY'] : K === 'Contact precautions' ? ['CONTACT', 'PRECAUTIONS', 'GOWN + GLOVES', 'BEFORE ENTRY'] : K === 'Fall risk' ? ['PATIENT AT', 'RISK OF', 'FALLING', 'CALL FOR HELP'] : K === 'Airborne isolation' ? ['ISOLATION', 'N95 REQUIRED', 'KEEP DOOR', 'CLOSED'] : ['OXYGEN', 'IN USE', 'NO SMOKING', 'NO OPEN FLAME']; lines.forEach((l, i) => { fitText(c, l, w - 20, 26); c.fillText(l, w / 2, 82 + i * 32); }); } }); }
  else { pw = 16; ph = 20; plate = [92, 70, 48]; tex = signTex('r' + text, 256, 320, seed, cond, (c, w, h) => { c.fillStyle = '#1c1c1e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#6a5038'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
      c.fillStyle = '#e8e4da'; c.textAlign = 'center'; fitText(c, 'FLOOR DIRECTORY', w - 40, 26); c.fillText('FLOOR DIRECTORY', w / 2, 40); c.fillRect(24, 50, w - 48, 2);
      const lines = text.split(/\||\n/).slice(0, 14); c.textAlign = 'left'; lines.forEach((l, i) => { const head = l === l.toUpperCase() && !/\d/.test(l); c.fillStyle = head ? '#e0b84c' : '#e8e4da'; c.font = `${head ? 700 : 500} ${head ? 17 : 16}px Oswald, sans-serif`;
        const parts = l.split(/\s{2,}/); c.fillText(parts[0], head ? 24 : 34, 76 + i * 17.5); if (parts[1]) { c.textAlign = 'right'; c.fillText(parts[1], w - 26, 76 + i * 17.5); c.textAlign = 'left'; } });
      c.fillStyle = '#c8322a'; c.beginPath(); c.arc(40, h - 26, 7, 0, 6.28); c.fill(); c.fillStyle = '#e8e4da'; c.font = '600 14px Oswald, sans-serif'; c.fillText('YOU ARE HERE', 54, h - 21); }); }
  const g = new THREE.Group(); const back = boxModel(pw + 2, ph + 2, 1, [[0, 0, 0, pw + 1, ph + 1, 0, plate]], seed, { rust: .4, cond }); g.add(back);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(pw / 16, ph / 16), new THREE.MeshStandardMaterial({ map: tex, roughness: .7, metalness: .1 })); face.position.set(0, (ph + 2) / 32, 1 / 32 + .003); face.receiveShadow = true; g.add(face);
  if (cond >= 3) face.rotation.z = (h3(seed, 60, 37) - .5) * .12; return g; }

// ================= HOSPITAL SCENES: pieces from Lucas's six concept images (morgue, ER entrance, lobby, ward, room 214, rooftop) =================
// Same rules as the other hospital props: 1/16 m boxes, wall pieces centred on their depth d, looks stored on the placed piece (o.v).
Object.assign(HOSP_PROPS, {
  blinds: { name: 'Window blinds', mount: 'wall', d: 2, looks: ['Closed', 'Half up', 'Broken, sagging'] },
  poster: { name: 'Wall poster', mount: 'wall', d: 1, looks: ['Anatomy chart', 'Wash your hands', 'Report all bites'] },
  hclock: { name: 'Hospital wall clock', mount: 'wall', d: 2 }, towelpaper: { name: 'Paper towel dispenser', mount: 'wall', d: 4 },
  switchplate: { name: 'Switch or socket', mount: 'wall', d: 1, looks: ['Light switch', 'Socket', 'Double socket'] },
  donorwall: { name: 'Donor wall plaque', mount: 'wall', d: 1 }, hangvines: { name: 'Hanging vines', mount: 'wall', d: 3, looks: ['Long', 'Short', 'Dead and brown'] },
  scrubsink: { name: 'Scrub sink (double)', mount: 'floor' }, pscreen: { name: 'Folding privacy screen', mount: 'floor', looks: ['Blue', 'Green', 'Torn white'] },
  cplanter: { name: 'Concrete planter', mount: 'floor', looks: ['Overgrown', 'Dead weeds'] }, vent: { name: 'Ceiling vent', mount: 'ceil', looks: ['Grille in place', 'Grille hanging open'] },
  desklamp: { name: 'Desk lamp', mount: 'surface' }, mug: { name: 'Coffee mug', mount: 'surface', set: 'clutter' }, deskset: { name: 'Desk clutter', mount: 'surface', set: 'clutter' },
  barrier: { name: 'Striped barrier', mount: 'floor', set: 'outside', looks: ['Striped', 'Quarantine banner', 'Knocked over'] },
  mast: { name: 'Radio mast', mount: 'floor', set: 'outside' }, dish: { name: 'Satellite dish', mount: 'floor', set: 'outside' }, antenna: { name: 'Cell antenna', mount: 'floor', set: 'outside' },
  jugs: { name: 'Water jugs', mount: 'floor', set: 'outside' }, tarp: { name: 'Tarp-covered pile', mount: 'floor', set: 'outside', looks: ['Blue', 'Green', 'Brown'] },
  cases: { name: 'Supply cases', mount: 'floor', set: 'outside', looks: ['Olive', 'Yellow', 'Mixed, medical'] } });
const SCENE_PROPS = new Set(['ctscan', 'ctconsole', 'xraytable', 'xrayon', 'apronrack', 'ventilator', 'pumptower', 'dialysis', 'icuboom', 'anesthesia', 'backtable', 'mayostand', 'kickbucket', 'suctionstand', 'instrspill', 'cylrack', 'boiler', 'ahu', 'pumpset', 'breaker', 'transformer', 'fueltank', 'exptank', 'bmspanel', 'ceilcables', 'blinds', 'poster', 'hclock', 'towelpaper', 'switchplate', 'donorwall', 'hangvines', 'scrubsink', 'pscreen', 'cplanter', 'vent', 'desklamp', 'mug', 'deskset', 'barrier', 'mast', 'dish', 'antenna', 'jugs', 'tarp', 'cases', 'shaft', 'xray', 'instrack', 'soap', 'crt', 'archive', 'aed', 'ctrack', 'cctv', 'cctvmon', 'generator', 'wheelstop', 'psign', 'cguard', 'bumper', 'threshold', 'sprinkler', 'smokedet', 'accesspanel', 'vase', 'bpcuff', 'examlight', 'sheet', 'pillow', 'grabrail', 'showerseat', 'handshower', 'showercurtain', 'tubestation', 'gasvalve', 'wowcart', 'pyxis', 'isocart', 'maghold', 'paspeaker', 'nameslot', 'chute', 'wireshelf', 'bedpan', 'basin', 'mealtray', 'liftrack', 'sheeting', 'hungsheet', 'sandbags', 'foldtable', 'restraints', 'hangtile', 'leak', 'bedroll', 'firetin', 'canpile', 'campstove', 'candles', 'wiring', 'cellphone', 'glasses', 'wallet', 'keys', 'photoframe', 'purse', 'weeds', 'birdnest', 'leafpile', 'fungus', 'barricade', 'dropiv', 'clipspill', 'masks', 'gloves', 'evacbag', 'wchairtip', 'lifttiles', 'deadscreen', 'pigeons', 'rats', 'mist', 'mood']);
function sceneProp(type, seed, cond, v) { const r = k => h3(seed, k, 43); const bm = (nx, ny, nz, b, o = {}) => boxModel(nx, ny, nz, b, seed, { rust: .15, ...o, cond });
  const n = HOSP_PROPS[type].looks?.length || 1, lk = v === undefined || v === null ? Math.floor(r(50) * n) : ((v % n) + n) % n;
  const ST = [176, 178, 176], BRASS = [176, 146, 76], IVORY = [222, 216, 198], GRN = [[70, 98, 46], [88, 116, 52], [56, 80, 40], [104, 126, 60]];
  if (type === 'shaft') return lightShaft({ v: lk }, seed);
  const P_DK = [36, 34, 32], BEIGE = [196, 186, 160];
  switch (type) {
    // ---- batch B (2026-12-08): radiology, ICU and the operating room. Apocalypse looks only; clean versions come later with repairs ----
    case 'ctscan': { // CT scanner: the gantry ring with its bore, dead status ring, side controls and laser window, and the couch that slides through the bore
      const CV = [214, 214, 206], CV2 = mul(CV, .9), cx = 15.5, cy = 17, R = 6.3, TOP = 30, rc = 9, off = lk === 1, PAD = cond >= 3 ? [74, 84, 98] : [86, 100, 122], CR = [38, 38, 40];
      const fn = (x, y, z) => { if (z > 13 || y > TOP) return null;
        if (y > TOP - rc) { const ex = x < rc ? rc - .5 - x : x > 31 - rc ? x - (31 - rc) - .5 : 0; if (ex > 0 && ex * ex + (y - (TOP - rc) - .5) ** 2 > rc * rc) return null; } // rounded shoulders
        const d = Math.hypot(x - cx, y - cy); if (d < R) return null; // the bore
        if (d < R + 1) return [mul([208, 210, 210], z === 13 ? 1.04 : .95)]; // bore liner
        if (off && z >= 10 && d < 14.5) { // front cover gone: the drum and what rides on it
          if (y >= 24 && y <= 28 && x >= 12 && x <= 19 && z <= 12) return [y === 26 ? [200, 120, 40] : [150, 150, 146]]; // x-ray tube housing
          if (y <= 11 && d >= 8.5 && d <= 13 && z <= 12) return [x % 2 ? [176, 120, 64] : [28, 28, 30]]; // detector arc
          if ((x <= 4 || x >= 27) && y >= 14 && y <= 20 && z <= 11) return [[40, 92, 54]]; // data boards
          if (z === 10) return [Math.abs(d - 13.6) < .6 ? [168, 112, 60] : [52, 54, 58]]; // drum face, copper slip ring
          return null; }
        if (z === 13 && d > R + 3.2) return null; // the raised surround round the bore
        if (z >= 12 && d < R + 2.2) return [cond >= 3 ? [70, 82, 94] : [118, 152, 182]]; // status light ring (dead)
        if (y <= 1) return [[78, 82, 86]];
        if ((x === 0 || x === 31) && y >= 9 && y <= 22 && z >= 3 && z <= 10 && y % 3 === 0) return [[58, 60, 62]]; // side vents
        if (z === 12 && (x === 7 || x === 24) && y > 1 && y < 27) return [CV2]; // cover seams
        return [z === 0 ? CV2 : CV]; };
      const b = [[2, 14, 13, 5, 19, 13, [58, 60, 64]], [3, 18, 14, 3, 18, 14, [60, 150, 80]], [4, 18, 14, 4, 18, 14, [190, 60, 50]], [3, 15, 14, 4, 16, 14, [200, 200, 196]], // left control pad
        [26, 14, 13, 29, 19, 13, [58, 60, 64]], [27, 18, 14, 27, 18, 14, [60, 150, 80]], [28, 18, 14, 28, 18, 14, [190, 60, 50]], [27, 15, 14, 28, 16, 14, [200, 200, 196]], // right control pad
        [12, 26, 13, 19, 28, 13, [30, 32, 34]], [13, 27, 14, 18, 27, 14, cond >= 3 ? [40, 44, 46] : [24, 40, 44]], [11, 24, 13, 20, 24, 13, [120, 40, 36]], [21, 25, 13, 23, 26, 13, [220, 190, 60]], // display, laser window, laser warning sticker
        [13, 0, 0, 18, 6, 0, [40, 40, 42]], // cable duct at the back
        [10, 0, 26, 21, 1, 46, [84, 88, 92]], [12, 2, 30, 19, 9, 44, [196, 196, 190]], [12, 3, 30, 19, 3, 44, [150, 150, 146]], [12, 5, 30, 19, 5, 44, [150, 150, 146]], [12, 7, 30, 19, 7, 44, [150, 150, 146]], // couch base and bellows
        [11, 10, 16, 20, 11, 50, [200, 200, 194]], [11, 12, 3, 20, 12, 51, CR], [12, 13, 14, 19, 13, 50, PAD], [12, 14, 14, 12, 15, 18, [70, 70, 74]], [19, 14, 14, 19, 15, 18, [70, 70, 74]], [13, 14, 14, 18, 14, 14, [70, 70, 74]], // cradle, mattress, head holder
        [11, 13, 28, 20, 14, 29, [30, 30, 32]], [15, 14, 28, 16, 14, 29, [170, 170, 166]], [11, 13, 40, 20, 14, 41, [30, 30, 32]], [15, 14, 40, 16, 14, 41, [170, 170, 166]], // straps
        [12, 14, 48, 19, 14, 50, [232, 228, 218]], [10, 11, 44, 10, 12, 49, [160, 160, 156]], [21, 11, 44, 21, 12, 49, [160, 160, 156]], // paper roll, side handles
        [7, 0, 38, 9, 1, 41, [60, 60, 62]], [22, 0, 38, 24, 1, 41, [60, 60, 62]]]; // foot pedals
      if (cond >= 3) b.push([13, 13, 31, 17, 13, 37, [104, 30, 26]], [14, 13, 33, 16, 13, 36, P_BLD], [8, 12, 13, 9, 14, 13, P_BLD], [9, 11, 13, 9, 11, 13, P_BLD]); // a stain where someone lay, a hand smear on the cover
      if (cond >= 4) b.push([14, 13, 38, 17, 13, 45, null], [11, 13, 40, 14, 14, 41, null], [11, 9, 41, 11, 12, 41, [30, 30, 32]]); // mattress slashed, strap cut and hanging
      if (off) b.push([1, 0, 34, 9, 1, 49, CV], [2, 1, 35, 8, 1, 48, CV2], [24, 0, 2, 28, 3, 7, [176, 40, 32]], [25, 3, 3, 27, 3, 6, [60, 60, 62]]); // the cover panel on the floor, a red toolbox
      if (lk === 2) b.push([11, 12, 34, 20, 15, 51, null], [11, 10, 36, 20, 11, 50, null], [22, 0, 30, 30, 0, 47, CR], [23, 1, 31, 29, 1, 46, PAD], [22, 0, 46, 30, 1, 47, [232, 228, 218]]); // cradle snapped off, lying beside the couch
      return bm(32, 31, 52, b, { rust: .08, dirtY: 3, fn }); }
    case 'ctconsole': { // CT operator desk: two monitors, keyboard, intercom with gooseneck mic, emergency stop, binders; smashed = screens broken, one knocked flat
      const DK = [38, 38, 40], TOPC = [186, 180, 166], sm = lk === 1, b = [[0, 11, 0, 25, 12, 11, TOPC], [0, 0, 0, 1, 10, 11, mul(TOPC, .82)], [24, 0, 0, 25, 10, 11, mul(TOPC, .82)], [2, 3, 0, 23, 10, 1, mul(TOPC, .78)],
        [17, 1, 1, 23, 10, 10, mul(TOPC, .9)], [17, 4, 11, 23, 4, 11, mul(TOPC, .7)], [17, 7, 11, 23, 7, 11, mul(TOPC, .7)], [19, 2, 11, 21, 2, 11, DK], [19, 5, 11, 21, 5, 11, DK], [19, 8, 11, 21, 8, 11, DK], // desk, drawer pedestal
        [4, 13, 7, 12, 13, 9, [50, 50, 52]], [14, 13, 8, 15, 13, 9, [40, 40, 42]], [17, 13, 5, 20, 14, 8, [176, 176, 170]], [18, 15, 6, 18, 19, 6, [30, 30, 30]], [18, 20, 6, 18, 20, 8, [30, 30, 30]], [18, 15, 8, 19, 15, 8, [60, 150, 80]], // keyboard, mouse, intercom + mic
        [21, 13, 8, 23, 15, 10, [220, 188, 40]], [21, 16, 8, 23, 16, 10, [186, 30, 28]], [20, 13, 1, 24, 16, 3, [50, 86, 146]], [21, 13, 1, 21, 16, 3, [226, 222, 210]], [0, 13, 8, 1, 14, 9, [200, 196, 188]], [1, 13, 3, 3, 13, 6, [230, 226, 214]]]; // e-stop, binder, mug, papers
      const screen = (x0, y0, z0, w, h) => { b.push([x0 + w / 2 - 1, y0 - 3, z0, x0 + w / 2, y0 - 1, z0 + 1, DK], [x0, y0, z0, x0 + w, y0 + h, z0 + 1, DK], [x0 + 1, y0 + 1, z0 + 2, x0 + w - 1, y0 + h - 1, z0 + 2, [18, 22, 24]]);
        if (sm) for (let i = 0; i < 9; i++) { const px = x0 + 1 + Math.floor(r(i + x0) * (w - 2)), py = y0 + 1 + Math.floor(r(i + 40 + x0) * (h - 2)); b.push([px, py, z0 + 2, px, py, z0 + 2, i % 3 ? [120, 126, 130] : [180, 186, 188]]); } };
      screen(2, 16, 2, 10, 7); if (sm) b.push([13, 13, 1, 23, 14, 7, DK], [14, 13, 2, 22, 13, 6, [90, 96, 100]]); else screen(13, 16, 2, 10, 7);
      if (cond >= 3) b.push([6, 12, 1, 9, 12, 3, [150, 140, 120]]); // a ring of dried coffee
      return bm(26, 24, 12, b, { rust: .1, dirtY: 3 }); }
    case 'xraytable': { // general x-ray room: floating table with pad and sheet, bucky tray, floor-rail tube stand with arm, tube head and collimator
      const W2 = [200, 200, 194], aside = lk === 1, b = [[2, 0, 12, 10, 1, 30, [88, 92, 94]], [3, 2, 14, 9, 10, 28, [186, 186, 180]], [0, 11, 4, 12, 12, 37, [196, 198, 196]], [1, 13, 5, 11, 13, 36, [70, 84, 110]],
        [2, 14, 9, 10, 14, 30, [226, 224, 214]], [3, 15, 12, 9, 15, 18, [220, 218, 206]], [13, 9, 18, 13, 10, 24, [60, 60, 62]], [0, 10, 18, 12, 10, 24, [150, 152, 150]], // pad, sheet with a ruck, bucky tray
        [17, 0, 0, 19, 0, 39, [110, 112, 114]], [17, 1, 18, 20, 30, 21, W2], [16, 18, 17, 21, 23, 22, [180, 180, 176]], [18, 31, 19, 19, 31, 20, [60, 60, 62]]]; // floor rail, column, carriage
      if (!aside) b.push([7, 24, 18, 16, 26, 21, [190, 190, 184]], [3, 21, 16, 10, 26, 23, [160, 160, 156]], [3, 24, 23, 6, 25, 23, [210, 130, 40]], [5, 17, 17, 9, 20, 22, [60, 62, 66]], [6, 17, 18, 8, 17, 21, [190, 190, 150]], [4, 18, 23, 8, 18, 24, [40, 40, 42]], [10, 27, 19, 16, 27, 19, [30, 30, 30]]);
      else b.push([17, 24, 22, 20, 26, 30, [190, 190, 184]], [15, 21, 30, 22, 26, 37, [160, 160, 156]], [15, 24, 37, 18, 25, 37, [210, 130, 40]], [16, 17, 31, 21, 20, 35, [60, 62, 66]], [17, 17, 32, 20, 17, 34, [190, 190, 150]], [18, 27, 22, 18, 27, 30, [30, 30, 30]]);
      if (cond >= 3) b.push([4, 14, 22, 7, 14, 26, [110, 34, 28]], [5, 14, 24, 6, 14, 25, P_BLD]); if (cond >= 4) b.push([1, 13, 5, 4, 13, 9, [40, 40, 42]], [6, 17, 18, 8, 17, 21, null]);
      return bm(24, 32, 40, b, { rust: .12, dirtY: 3 }); }
    case 'xrayon': { // red "X-RAY IN USE" warning light over the door, white letters in red acrylic, dead
      const { W, H, px } = letterPixels('X-RAY|IN USE'), b = [[0, 0, 0, W + 5, H + 5, 3, [60, 60, 62]], [2, 2, 4, W + 3, H + 3, 4, cond >= 3 ? [96, 30, 28] : [130, 34, 30]]];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[y * W + x]) b.push([x + 3, H + 2 - y, 4, x + 3, H + 2 - y, 4, [206, 176, 168]]);
      if (cond >= 4) b.push([W - 8, 2, 4, W + 3, 9, 4, null], [W - 6, 3, 1, W + 1, 7, 1, [210, 200, 160]]); // lens smashed, the bulb behind
      const m = bm(W + 6, H + 6, 5, b, { rust: .2, dirtY: 1 }); m.scale.setScalar(.125); return m; }
    case 'apronrack': { // lead apron rack: wall bar, swing arms, aprons folded over them, thyroid collars on the ends
      const AC = [[40, 60, 110], [90, 92, 96], [100, 60, 120], [40, 100, 106]], b = [[0, 14, 0, 19, 15, 1, ST], [0, 12, 0, 1, 17, 1, ST], [18, 12, 0, 19, 17, 1, ST]], picked = lk === 1;
      [2, 7, 12, 17].forEach((x, i) => { b.push([x, 15, 1, x + 1, 15, 5, ST]); if (picked && (i === 1 || i === 3)) return; const c = AC[(i + Math.floor(r(3) * 4)) % 4];
        if (picked && i === 2) { b.push([x - 1, 6, 2, x + 2, 14, 3, c], [x - 1, 14, 2, x + 2, 15, 4, c]); return; } // slipped half off the arm
        b.push([x - 1, 1, 2, x + 2, 15, 4, c], [x - 1, 15, 1, x + 2, 16, 4, mul(c, 1.1)], [x - 1, 4, 4, x + 2, 4, 4, mul(c, .8)], [x, 14, 5, x + 1, 15, 5, mul(AC[(i + 1) % 4], .9)]); });
      return bm(20, 17, 6, b, { rust: .25, dirtY: 2 }); }
    case 'ventilator': { // ICU ventilator on its rolling stand: screen, body with patient ports, blue breathing circuit, humidifier, gas hoses, bag-valve mask in the basket
      const BD = [214, 212, 204], TB = [96, 150, 200], cut = lk === 1, b = [[1, 1, 6, 12, 2, 7, [60, 62, 66]], [6, 1, 1, 7, 2, 12, [60, 62, 66]], [6, 3, 6, 7, 11, 7, [170, 170, 166]], [1, 12, 2, 12, 20, 10, BD], [1, 12, 10, 12, 12, 10, mul(BD, .8)],
        [1, 21, 4, 12, 28, 6, [176, 176, 170]], [2, 22, 7, 11, 27, 7, cond >= 3 ? [40, 46, 48] : [20, 26, 28]], [3, 26, 7, 5, 26, 7, [52, 60, 64]], [12, 24, 5, 12, 25, 5, [200, 200, 196]], [3, 15, 11, 4, 16, 11, [206, 206, 200]], [8, 15, 11, 9, 16, 11, [206, 206, 200]], [5, 18, 11, 7, 18, 11, [60, 160, 90]],
        [13, 13, 5, 13, 17, 8, [200, 214, 220], 1], [13, 13, 5, 13, 14, 8, [150, 186, 206], 1], [13, 18, 6, 13, 18, 7, [60, 100, 170]], [10, 3, 1, 10, 12, 1, [60, 140, 80]], [11, 3, 1, 11, 12, 1, [220, 190, 60]],
        [0, 7, 8, 5, 7, 12, [150, 150, 146]], [1, 8, 9, 4, 10, 11, [70, 110, 190]], [2, 9, 12, 3, 10, 12, [200, 200, 196]]];
      for (const [x, z] of [[1, 6], [12, 6], [6, 1], [6, 12]]) b.push([x, 0, z, x, 0, z, [28, 28, 28]]);
      const rib = (x0, y0, z0, x1, y1, z1, i) => b.push([x0, y0, z0, x1, y1, z1, i % 2 ? TB : mul(TB, .78)]);
      if (!cut) { for (let y = 8; y <= 15; y++) { rib(3, y, 12, 4, y, 13, y); rib(8, y, 12, 9, y, 13, y); } for (let x = 3; x <= 9; x++) rib(x, 7, 12, x, 7, 13, x); b.push([5, 6, 12, 7, 6, 13, [230, 230, 226]]); }
      else { for (let y = 11; y <= 15; y++) rib(3, y, 12, 4, y, 13, y); for (let y = 13; y <= 15; y++) rib(8, y, 12, 9, y, 13, y); for (let x = 1; x <= 11; x++) rib(x, 0, 12, x, 0, 13, x); b.push([3, 10, 12, 4, 10, 13, [40, 40, 42]], [8, 12, 12, 9, 12, 13, [40, 40, 42]]); }
      return bm(14, 29, 14, b, { rust: .12, dirtY: 3 }); }
    case 'pumptower': { // IV pole on a five-caster base with three stacked infusion pumps, bags on the hooks and lines running down through the pumps
      const PU = [206, 206, 200], b = [[2, 1, 7, 13, 1, 8, [150, 152, 150]], [7, 1, 2, 8, 1, 13, [150, 152, 150]], [7, 2, 7, 8, 33, 8, [180, 182, 180]], [3, 33, 7, 12, 33, 8, [180, 182, 180]], [3, 32, 7, 3, 32, 7, [180, 182, 180]], [12, 32, 7, 12, 32, 7, [180, 182, 180]]], empty = lk === 1;
      for (const [x, z] of [[2, 7], [13, 7], [7, 2], [7, 13]]) b.push([x, 0, z, x, 0, z, [28, 28, 28]]);
      [14, 18, 22].forEach((y, i) => b.push([3, y, 6, 12, y + 3, 11, PU], [7, y + 1, 5, 8, y + 2, 6, [60, 60, 62]], [4, y + 2, 12, 7, y + 3, 12, cond >= 3 && i === 1 ? [30, 34, 32] : [30, 56, 44]], [9, y + 1, 12, 11, y + 2, 12, [70, 110, 170]], [3, y, 12, 3, y + 3, 12, [150, 150, 146]], [4, y, 11, 11, y, 11, mul(PU, .8)]));
      if (!empty) b.push([2, 27, 7, 5, 32, 8, [214, 226, 230], 1], [3, 28, 8, 4, 29, 8, [236, 236, 230]], [10, 26, 7, 13, 32, 8, [214, 226, 230], 1], [11, 28, 8, 12, 29, 8, [236, 236, 230]], [3, 26, 8, 3, 26, 8, [190, 200, 204]], [11, 25, 8, 11, 25, 8, [190, 200, 204]]);
      else b.push([3, 29, 7, 5, 32, 7, [196, 206, 210], 1], [10, 30, 7, 12, 32, 7, [196, 206, 210], 1], [0, 0, 12, 3, 0, 15, [200, 212, 214], 1]);
      b.push([3, 13, 12, 3, 25, 12, [200, 210, 210], 1], [11, 13, 12, 11, 25, 12, [200, 210, 210], 1], [3, 12, 12, 11, 12, 12, [200, 210, 210], 1]);
      return bm(16, 34, 16, b, { rust: .1, dirtY: 3 }); }
    case 'dialysis': { // dialysis machine: tilted screen, two blood pump rotors, dialyzer cartridge, red lines, concentrate jugs, a saline bag on the pole
      const BD = [218, 216, 208], LN = cond >= 3 ? [92, 28, 24] : [150, 40, 36], torn = lk === 1, b = [[0, 2, 0, 10, 19, 9, BD], [0, 0, 0, 10, 1, 12, [40, 40, 42]], [1, 20, 2, 9, 26, 4, [184, 184, 178]], [2, 21, 5, 8, 25, 5, cond >= 3 ? [36, 42, 44] : [20, 26, 28]], [3, 25, 5, 4, 25, 5, [52, 60, 64]],
        [1, 14, 10, 4, 17, 10, [48, 48, 50]], [2, 15, 11, 3, 16, 11, [220, 220, 214]], [6, 14, 10, 9, 17, 10, [48, 48, 50]], [7, 15, 11, 8, 16, 11, [220, 220, 214]], [1, 9, 10, 9, 12, 10, mul(BD, .9)], [2, 10, 11, 2, 11, 11, [60, 150, 80]], [4, 10, 11, 8, 10, 11, [60, 60, 62]],
        [11, 8, 4, 11, 16, 5, [204, 196, 194], 1], [11, 9, 4, 11, 13, 5, [140, 50, 44], 1], [11, 17, 4, 11, 17, 5, [60, 90, 170]], [11, 7, 4, 11, 7, 5, [200, 40, 40]], [0, 1, 10, 10, 1, 12, [150, 150, 146]],
        [1, 2, 10, 4, 6, 12, [230, 226, 200]], [6, 2, 10, 9, 6, 12, [214, 196, 80]], [2, 7, 11, 2, 7, 11, [40, 90, 170]], [7, 7, 11, 7, 7, 11, [200, 60, 50]], [9, 20, 7, 9, 30, 7, [180, 182, 180]], [8, 27, 7, 10, 30, 8, [214, 226, 230], 1], [11, 2, 2, 11, 6, 6, [60, 100, 180]]];
      for (const [x, z] of [[0, 0], [10, 0], [0, 12], [10, 12]]) b.push([x, 0, z, x, 0, z, [24, 24, 24]]);
      if (!torn) b.push([4, 16, 11, 6, 16, 11, LN], [9, 16, 11, 11, 16, 11, LN], [10, 12, 11, 11, 12, 11, LN], [11, 17, 6, 11, 22, 6, LN], [11, 22, 6, 11, 22, 11, LN]);
      else b.push([11, 0, 6, 11, 16, 6, LN], [3, 0, 12, 11, 0, 12, LN], [2, 0, 13, 8, 0, 15, [96, 26, 22]], [4, 0, 14, 6, 0, 15, P_BLD]);
      return bm(12, 31, 16, b, { rust: .1, dirtY: 3 }); }
    case 'icuboom': { // ICU ceiling pendant: ceiling flange, drop tube, arm, service head with gas outlets, sockets, shelf, monitor and a drawer; hanging = the monitor dropped on its cable
      const CC = [206, 206, 200], hang = lk === 1, b = [[1, 29, 2, 5, 29, 7, CC], [2, 22, 3, 4, 28, 6, CC], [2, 22, 3, 13, 24, 6, CC], [10, 2, 0, 14, 21, 5, CC], [10, 2, 0, 14, 2, 5, mul(CC, .85)],
        [10, 19, 6, 10, 19, 6, [60, 150, 80]], [12, 19, 6, 12, 19, 6, [220, 190, 60]], [14, 19, 6, 14, 19, 6, [236, 236, 230]], [10, 18, 6, 14, 18, 6, [150, 150, 146]], // oxygen, air, vacuum outlets
        [10, 8, 6, 14, 9, 6, [226, 120, 50]], [11, 8, 6, 11, 8, 6, [40, 40, 42]], [13, 8, 6, 13, 8, 6, [40, 40, 42]], [8, 11, 0, 15, 11, 9, [150, 152, 150]], [10, 3, 6, 14, 6, 6, mul(CC, .9)], [11, 5, 6, 13, 5, 6, [60, 60, 62]], // sockets, shelf, drawer
        [15, 12, 1, 15, 17, 3, [204, 210, 212], 1], [15, 12, 1, 15, 13, 3, [120, 90, 70], 1]];
      if (!hang) b.push([9, 12, 5, 14, 17, 7, [170, 170, 164]], [10, 13, 8, 13, 16, 8, cond >= 3 ? [36, 40, 42] : [20, 26, 28]]);
      else b.push([9, 1, 6, 14, 6, 8, [40, 40, 42]], [10, 2, 9, 13, 5, 9, [60, 66, 68]], [11, 7, 7, 11, 10, 7, [30, 30, 30]], [11, 12, 5, 13, 12, 7, [30, 30, 30]]);
      return bm(16, 30, 10, b, { rust: .1, dirtY: 1 }); }
    case 'anesthesia': { // anaesthesia machine: drawers, steel work top, flowmeter tubes, vaporizers, bellows in a clear canister, CO2 absorber, cylinders on the side yoke, circuit and mask, monitor on top
      const BD = [206, 206, 198], TB = [96, 150, 200], knock = lk === 1, b = [[2, 1, 1, 15, 12, 10, BD], [1, 13, 0, 16, 13, 12, [150, 152, 150]], [3, 14, 1, 14, 23, 5, mul(BD, .96)], [3, 16, 6, 7, 22, 6, [30, 30, 32]],
        [4, 17, 6, 4, 21, 6, [200, 214, 214], 1], [5, 17, 6, 5, 21, 6, [200, 214, 214], 1], [6, 17, 6, 6, 21, 6, [200, 214, 214], 1], [4, 18, 6, 4, 18, 6, [60, 150, 80]], [5, 19, 6, 5, 19, 6, [70, 100, 170]], [6, 17, 6, 6, 17, 6, [226, 226, 220]],
        [4, 15, 6, 4, 15, 7, [60, 150, 80]], [6, 15, 6, 6, 15, 7, [70, 100, 170]], [8, 18, 6, 9, 22, 8, [226, 196, 70]], [8, 23, 7, 9, 23, 7, [60, 60, 62]], [11, 18, 6, 12, 22, 8, [140, 100, 170]], [11, 23, 7, 12, 23, 7, [60, 60, 62]],
        [14, 14, 8, 16, 20, 11, [210, 220, 224], 1], [15, 14, 9, 15, 18, 10, [70, 110, 180]], [15, 7, 8, 16, 12, 11, [190, 170, 210]], [15, 12, 8, 16, 12, 11, [60, 60, 62]], // bellows, absorber (spent, purple)
        [0, 2, 2, 1, 12, 4, [50, 130, 70]], [0, 13, 2, 1, 13, 4, [176, 146, 76]], [0, 2, 6, 1, 12, 8, [50, 80, 160]], [0, 13, 6, 1, 13, 8, [176, 146, 76]], [1, 10, 1, 1, 11, 9, [60, 60, 62]], // oxygen and nitrous cylinders on the yoke
        [8, 24, 2, 9, 24, 3, [60, 60, 62]], [3, 25, 1, 14, 30, 3, [170, 170, 164]], [4, 26, 4, 13, 29, 4, cond >= 3 ? [36, 40, 42] : [20, 26, 28]], [5, 29, 4, 7, 29, 4, [52, 60, 64]], [7, 14, 8, 10, 14, 11, [200, 196, 186]], [8, 14, 9, 9, 15, 9, [190, 60, 50]], [10, 14, 7, 12, 14, 8, [230, 230, 226]]]; // monitor, drug tray, laryngoscope
      const rib = (x0, y0, z0, x1, y1, z1, i) => b.push([x0, y0, z0, x1, y1, z1, i % 2 ? TB : mul(TB, .78)]);
      [3, 7, 11].forEach((y, i) => { const out = knock && i < 2, z = out ? 13 : 11; b.push([3, y - 1, z, 14, y + 1, z, mul(BD, .92)], [8, y, z + 1, 9, y, z + 1, [60, 60, 62]]); if (out) b.push([3, y - 1, 11, 3, y + 1, 12, mul(BD, .8)], [14, y - 1, 11, 14, y + 1, 12, mul(BD, .8)]); });
      if (!knock) { for (let y = 6; y <= 13; y++) rib(14, y, 12, 14, y, 12, y); for (let x = 9; x <= 14; x++) rib(x, 6, 12, x, 6, 12, x); b.push([7, 6, 12, 9, 8, 13, [200, 212, 214], 1]); }
      else { for (let x = 2; x <= 15; x++) rib(x, 0, 14, x, 0, 14, x); b.push([3, 0, 15, 5, 0, 15, [220, 80, 70]], [9, 0, 15, 9, 0, 15, [226, 196, 70]], [12, 0, 15, 13, 0, 15, [236, 236, 230]], [7, 0, 15, 8, 1, 15, [200, 212, 214], 1]); }
      for (const [x, z] of [[2, 1], [15, 1], [2, 10], [15, 10]]) b.push([x, 0, z, x, 0, z, [24, 24, 24]]);
      return bm(17, 31, 16, b, { rust: .1, dirtY: 3 }); }
    case 'backtable': { // instrument back table under a blue drape: instruments in rows, steel basins, gauze, sharps counter, sutures, syringes; swept = drape dragged off, kit on the floor
      const DR = [62, 104, 150], STL = [196, 200, 200], swept = lk === 1, b = [[1, 0, 1, 2, 27, 2, STL], [45, 0, 1, 46, 27, 2, STL], [1, 0, 21, 2, 27, 22, STL], [45, 0, 21, 46, 27, 22, STL], [1, 9, 1, 46, 10, 22, STL], [0, 27, 0, 47, 28, 23, STL]];
      if (!swept) { b.push([0, 18, 0, 47, 29, 0, DR], [0, 18, 23, 47, 29, 23, DR], [0, 18, 0, 0, 29, 23, DR], [47, 18, 0, 47, 29, 23, DR], [0, 29, 0, 47, 29, 23, DR]);
        for (let i = 0; i < 10; i++) { const x = 4 + i * 2, len = 5 + (i % 3); b.push([x, 30, 3, x, 30, 3 + len, STL], [x, 30, 3, x, 30, 4, i % 4 === 1 ? [200, 170, 60] : STL]); if (i % 2 === 0) b.push([x - 1, 30, 3, x + 1, 30, 3, STL]); }
        for (const [cx0, cz0, rr] of [[33, 7, 4], [42, 8, 3]]) for (let x = cx0 - rr; x <= cx0 + rr; x++) for (let z = cz0 - rr; z <= cz0 + rr; z++) { const d = Math.hypot(x - cx0, z - cz0); if (d <= rr + .3) b.push([x, 30, z, x, d > rr - .8 ? 32 : 30, z, d > rr - .8 ? STL : mul(STL, .85)]); }
        b.push([27, 30, 15, 32, 31, 20, [236, 234, 226]], [28, 32, 16, 30, 32, 18, cond >= 3 ? [120, 30, 26] : [236, 234, 226]], [38, 30, 16, 42, 32, 20, [190, 40, 40]], [35, 30, 16, 36, 30, 19, [200, 190, 120]], [5, 30, 14, 5, 30, 21, [226, 226, 226]], [8, 30, 15, 8, 30, 21, [226, 226, 226]], [5, 30, 13, 5, 30, 13, [60, 110, 200]]);
        if (cond >= 3) b.push([12, 29, 14, 18, 29, 19, [70, 50, 60]], [20, 29, 6, 23, 29, 9, [70, 50, 60]]); }
      else { b.push([0, 0, 23, 30, 0, 30, DR], [20, 1, 23, 30, 27, 23, DR], [20, 28, 0, 30, 28, 23, DR], [4, 11, 4, 8, 11, 8, STL], [5, 12, 4, 8, 13, 4, STL], [36, 0, 26, 40, 1, 30, STL]);
        for (let i = 0; i < 6; i++) { const x = 4 + Math.floor(r(i) * 40), z = 24 + Math.floor(r(i + 9) * 6); b.push([x, 0, z, x + 4, 0, z, STL]); } }
      const m = bm(48, 33, 31, b, { rust: .05, dirtY: 4 }); m.scale.setScalar(.5); return m; }
    case 'mayostand': { // Mayo stand: U base on casters, post, cantilevered steel tray, draped with instruments; tipped = knocked over on its side
      const STL = [196, 200, 200], DR = [62, 104, 150], b = [[0, 1, 0, 2, 2, 19, STL], [0, 1, 0, 21, 2, 2, STL], [1, 3, 1, 2, 34, 2, STL], [1, 32, 1, 2, 33, 2, [60, 60, 62]], [1, 34, 1, 12, 35, 2, STL], [2, 35, 3, 23, 36, 19, STL], [2, 35, 3, 23, 37, 3, STL], [2, 35, 19, 23, 37, 19, STL],
        [2, 37, 4, 23, 37, 18, DR], [2, 30, 19, 23, 37, 19, DR]];
      for (const [x, z] of [[0, 0], [0, 18], [20, 0]]) b.push([x, 0, z, x + 1, 0, z + 1, [28, 28, 28]]);
      for (let i = 0; i < 7; i++) { const x = 5 + i * 2; b.push([x, 38, 6, x, 38, 11 + (i % 3), STL], [x - 1, 38, 6, x, 38, 6, STL]); } b.push([19, 38, 6, 21, 38, 15, [236, 234, 226]]); if (cond >= 3) b.push([7, 38, 12, 12, 38, 16, [110, 30, 26]]);
      const m = bm(24, 39, 20, b, { rust: .05, dirtY: 3 }); m.scale.setScalar(.5); if (lk !== 1) return m; const g = new THREE.Group(); m.rotation.z = Math.PI / 2 - .05; m.position.set(.62, .02, 0); g.add(m); return g; }
    case 'kickbucket': { // stainless kick bucket in its wheeled ring, bloody gauze inside and over the rim
      const STL = [196, 200, 200], fn = (x, y, z) => { const d = Math.hypot(x - 9.5, z - 9.5), rB = 6 + y * .12;
        if (y === 0) return Math.abs(d - 8.5) < .7 && ((Math.atan2(z - 9.5, x - 9.5) + 7) % 2.09) < .4 ? [[28, 28, 28]] : null; // three casters
        if (y === 1 && Math.abs(d - 8.5) < .7) return [STL]; if (y >= 2 && y <= 13 && d < rB + .5 && (d > rB - .6 || y === 2)) return [y === 13 ? mul(STL, 1.08) : STL];
        if (y >= 3 && y <= 6 + Math.floor(h3(x, z, seed) * 3) && d < rB - .6) { const q = h3(x, y, z + seed); return [q < .3 ? [236, 232, 222] : q < .7 ? [150, 34, 28] : [100, 26, 22]]; } return null; };
      const b = [[2, 7, 9, 2, 13, 10, [236, 232, 222]], [3, 13, 9, 4, 14, 11, [160, 40, 34]]]; const m = bm(20, 15, 20, b, { rust: .05, dirtY: 2, fn }); m.scale.setScalar(.5); return m; }
    case 'suctionstand': { // rolling suction stand: regulator with gauge, two canisters with what dried in them, tubing coiled on the hook
      const STL = [180, 182, 180], b = [[2, 1, 7, 17, 2, 8, STL], [9, 1, 1, 10, 2, 14, STL], [9, 3, 7, 10, 38, 8, STL], [7, 34, 8, 12, 38, 11, [206, 206, 200]], [8, 35, 12, 11, 37, 12, [236, 236, 230]], [9, 36, 12, 9, 36, 12, [40, 40, 42]], [10, 35, 12, 10, 35, 12, [200, 40, 40]],
        [1, 20, 6, 18, 20, 9, STL], [1, 13, 6, 18, 13, 9, STL]];
      for (const x0 of [2, 12]) { b.push([x0, 14, 5, x0 + 5, 26, 10, [204, 210, 212], 1], [x0, 14, 5, x0, 26, 5, null], [x0 + 5, 14, 5, x0 + 5, 26, 5, null], [x0, 14, 10, x0, 26, 10, null], [x0 + 5, 14, 10, x0 + 5, 26, 10, null],
        [x0, 27, 5, x0 + 5, 28, 10, [60, 100, 170]], [x0 + 2, 29, 7, x0 + 3, 29, 8, [60, 100, 170]], [x0 + 1, 14, 6, x0 + 4, 14 + (x0 === 2 ? 5 : 2), 9, x0 === 2 ? [96, 40, 30] : [140, 110, 60], 1]); }
      b.push([4, 30, 7, 4, 33, 7, [200, 210, 210], 1], [4, 33, 7, 9, 33, 7, [200, 210, 210], 1], [14, 30, 7, 14, 32, 7, [200, 210, 210], 1], [12, 30, 11, 16, 30, 11, [200, 210, 210], 1]);
      for (const [x, z] of [[2, 7], [17, 7], [9, 1], [9, 14]]) b.push([x, 0, z, x, 0, z, [28, 28, 28]]);
      const m = bm(20, 39, 16, b, { rust: .1, dirtY: 3 }); m.scale.setScalar(.5); return m; }
    case 'instrspill': { // surgical instruments scattered across the floor with an upturned tray and blood: forceps, scissors, scalpels, retractors
      const STL = [200, 204, 204], b = [[20, 0, 14, 40, 2, 28, STL], [20, 2, 14, 40, 2, 28, mul(STL, .9)], [22, 0, 30, 34, 0, 36, [110, 30, 26]], [3, 0, 26, 12, 0, 32, [96, 26, 22]], [6, 0, 28, 9, 0, 30, P_BLD]];
      for (let i = 0; i < 9; i++) { const x = 2 + Math.floor(r(i) * 44), z = 2 + Math.floor(r(i + 30) * 34), k = i % 4;
        if (k === 0) b.push([x, 0, z, x + 9, 0, z, STL], [x, 0, z + 2, x + 9, 0, z + 2, STL], [x + 9, 0, z, x + 9, 0, z + 2, STL]); // forceps
        else if (k === 1) b.push([x, 0, z, x + 2, 0, z + 2, STL], [x, 0, z + 4, x + 2, 0, z + 6, STL], [x + 3, 0, z + 2, x + 10, 0, z + 3, STL], [x + 1, 0, z + 1, x + 1, 0, z + 1, null], [x + 1, 0, z + 5, x + 1, 0, z + 5, null]); // scissors
        else if (k === 2) b.push([x, 0, z, x + 7, 0, z + 1, [150, 156, 160]], [x + 8, 0, z, x + 10, 0, z, [226, 230, 232]]); // scalpel
        else b.push([x, 0, z, x + 8, 0, z + 1, STL], [x + 8, 0, z, x + 8, 1, z + 4, STL]); } // retractor
      for (let i = 0; i < 3; i++) { const x = 4 + Math.floor(r(i + 60) * 40), z = 4 + Math.floor(r(i + 70) * 30); b.push([x, 0, z, x + 4, 1, z + 3, [236, 232, 222]], [x + 1, 1, z + 1, x + 2, 1, z + 2, [150, 34, 28]]); }
      const m = bm(52, 3, 40, b, { rust: .05, dirtY: 0 }); m.scale.setScalar(.25); return m; }
    case 'cylrack': { // gas cylinder manifold against the wall: tall cylinders chained to the rack, copper pigtails into the header, regulator and gauges
      const CYL = lk === 1 ? [[50, 130, 70], [50, 80, 160], [50, 130, 70], [50, 80, 160]] : [[50, 130, 70], [50, 130, 70], [50, 130, 70], [50, 130, 70]], CU = [184, 115, 51], fn = (x, y, z) => {
        for (let i = 0; i < 4; i++) { const cx = 4 + i * 7, d = Math.hypot(x - cx, z - 4.5); if (i === 3 && cond >= 4 && y < 23) continue; // one cylinder gone
          if (y <= 21 && d < 2.6) return [y > 18 ? mul(CYL[i], 1.15) : y === 6 ? [236, 236, 230] : CYL[i]]; if (y > 21 && y <= 23 && d < 1.3) return [[176, 146, 76]]; } return null; };
      const b = [[0, 25, 0, 29, 25, 1, CU], [13, 19, 0, 17, 24, 1, [190, 190, 184]], [14, 22, 2, 16, 23, 2, [236, 236, 230]], [0, 14, 0, 29, 14, 0, [90, 92, 94]], [0, 0, 0, 0, 26, 1, [90, 92, 94]], [29, 0, 0, 29, 26, 1, [90, 92, 94]]];
      for (let i = 0; i < 4; i++) { const cx = 4 + i * 7; b.push([cx, 24, 4, cx, 24, 4, CU], [cx, 24, 1, cx, 24, 4, CU]); for (let x = cx - 3; x <= cx + 3; x += 2) b.push([x, 14, 7, x, 14, 7, [120, 122, 124]]); }
      return bm(30, 27, 9, b, { rust: .3, dirtY: 4, fn }); }
    // ---- batch C (2026-12-08): the plant room. Pipes and ducts are joining blocks (world.js); these are the machines they run between ----
    case 'boiler': { // fire-tube boiler: clad shell on a skid, red burner with its fan, sight glass, gauge, safety valves, main steam valve, flue to the ceiling; burst = cladding torn off a rusted shell
      const CL = [176, 178, 174], burst = lk === 1, cx = 13.5, cy = 14, R = 11, fn = (x, y, z) => { const d = Math.hypot(x - cx, y - cy);
        if (z >= 4 && z <= 44 && d < R) { if (burst && z >= 18 && z <= 32 && x > 15 && y > 10) { if (d > R - 1.2 && h3(x, y, z + seed) < .35) return [[214, 190, 90]]; return [d < R - 1 ? [120, 62, 36] : mul([132, 70, 40], .9 + h3(x, y, z, seed) * .2)]; } // torn cladding: rusted shell, insulation fluff
          return [(z - 4) % 8 === 0 ? mul(CL, .82) : x === 13 && y > 23 ? mul(CL, .88) : CL]; }
        if ((z === 2 || z === 3 || z === 45) && d < R - .5) return [z === 45 ? [150, 150, 146] : [112, 108, 100]]; // front plate, rear smokebox
        if (y >= 24 && y <= 43 && z >= 4 && z <= 10 && Math.hypot(x - cx, z - 7) < 3.6) return [y % 6 === 0 ? [128, 124, 116] : [112, 110, 104]]; // flue
        return null; };
      const b = [[2, 0, 2, 25, 2, 47, [70, 72, 70]], [3, 3, 10, 24, 4, 12, [70, 72, 70]], [3, 3, 36, 24, 4, 38, [70, 72, 70]], // skid and saddles
        [7, 6, 46, 20, 20, 49, [168, 48, 38]], [9, 8, 49, 18, 18, 49, [140, 40, 32]], [11, 10, 50, 16, 16, 50, [60, 60, 62]], [12, 21, 46, 15, 23, 48, [150, 150, 146]], [6, 9, 46, 6, 12, 47, [200, 200, 160]], // burner, fan housing, motor, sight port
        [3, 12, 46, 4, 22, 46, [196, 210, 212], 1], [3, 12, 46, 4, 15, 46, [110, 140, 150], 1], [3, 11, 46, 4, 11, 47, [176, 146, 76]], [3, 23, 46, 4, 23, 47, [176, 146, 76]], // gauge glass, nearly empty
        [17, 22, 46, 21, 26, 46, [236, 236, 230]], [18, 23, 47, 20, 25, 47, [236, 236, 230]], [19, 24, 47, 19, 24, 47, [30, 30, 30]], [19, 21, 45, 19, 22, 46, [176, 146, 76]], // pressure gauge
        [8, 25, 20, 9, 28, 21, [176, 146, 76]], [8, 29, 20, 9, 29, 21, [150, 150, 146]], [18, 25, 22, 19, 28, 23, [176, 146, 76]], [18, 29, 22, 19, 29, 23, [150, 150, 146]], // safety valves
        [12, 25, 27, 15, 27, 29, [70, 72, 72]], [13, 28, 28, 14, 30, 28, [150, 150, 146]], [11, 31, 26, 16, 31, 30, [176, 40, 32]], [13, 25, 29, 14, 27, 44, [196, 194, 186]], // main steam valve, lagged pipe forward
        [0, 0, 30, 1, 10, 31, [176, 40, 32]], [0, 10, 30, 1, 10, 38, [176, 40, 32]]]; // blowdown line
      if (cond >= 3) b.push([9, 3, 46, 12, 3, 49, [120, 70, 40]], [4, 0, 44, 14, 0, 49, [60, 50, 40]]); // rust weep under the burner, oily stain
      if (burst) b.push([24, 0, 14, 27, 0, 30, [214, 190, 90]], [22, 0, 20, 27, 1, 24, CL]); // insulation and a cladding sheet on the floor
      return bm(28, 44, 51, b, { rust: .5, dirtY: 6, fn }); }
    case 'ahu': { // air handling unit: panel casing in sections, intake louvres, access doors with latch handles, gauge, ducts out the top; door off = fan and motor showing
      const PN = [150, 162, 170], off = lk === 1, b = [[0, 2, 0, 55, 31, 27, PN], [0, 0, 0, 55, 1, 27, [70, 72, 74]], [0, 32, 6, 9, 37, 21, [160, 164, 166]], [44, 32, 6, 53, 37, 21, [160, 164, 166]], [0, 32, 5, 9, 32, 22, [120, 122, 124]], [44, 32, 5, 53, 32, 22, [120, 122, 124]]];
      for (const x of [12, 24, 40]) b.push([x, 2, 28, x, 31, 28, mul(PN, .8)], [x, 31, 0, x, 31, 27, mul(PN, .85)]);
      for (let y = 4; y <= 29; y += 2) b.push([0, y, 2, 0, y, 25, [70, 74, 78]]); // intake louvres
      const door = (x0, x1) => b.push([x0, 4, 28, x1, 28, 28, mul(PN, 1.06)], [x1 - 1, 14, 29, x1 - 1, 18, 29, [40, 40, 42]], [x0, 8, 28, x0, 10, 29, [90, 90, 92]], [x0, 22, 28, x0, 24, 29, [90, 90, 92]]);
      door(2, 10); door(14, 22); b.push([14, 20, 29, 16, 22, 29, [236, 236, 230]], [42, 24, 28, 53, 26, 28, [220, 190, 50]], [42, 12, 28, 53, 12, 28, [60, 60, 62]]); // filter gauge, arrow label, coil drain line
      b.push([46, 0, 28, 47, 12, 29, [60, 60, 62]], [46, 0, 29, 52, 0, 31, [60, 70, 80]]); // condensate drain to the floor gully
      if (!off) door(26, 38);
      else { b.push([26, 4, 27, 38, 28, 28, null], [26, 4, 3, 38, 28, 3, [40, 42, 44]]); for (let x = 27; x <= 37; x++) for (let y = 5; y <= 27; y++) { const d = Math.hypot(x - 32, y - 16); if (d < 9 && d > 2 && (Math.floor(Math.atan2(y - 16, x - 32) * 3) % 2 === 0)) b.push([x, y, 10, x, y, 12, [120, 124, 126]]); if (d <= 2) b.push([x, y, 6, x, y, 14, [60, 110, 90]]); }
        b.push([28, 1, 29, 38, 2, 32, mul(PN, 1.06)], [33, 2, 32, 35, 2, 32, [40, 40, 42]], [26, 4, 13, 38, 5, 26, [90, 92, 94]]); } // the door lying in front
      if (cond >= 3) b.push([0, 2, 27, 11, 3, 27, [120, 80, 50]], [55, 6, 6, 55, 20, 12, [110, 90, 70]]);
      return bm(56, 38, 33, b, { rust: .45, dirtY: 6 }); }
    case 'pumpset': { // base-mounted circulation pump(s) on a concrete plinth: motor, coupling guard, volute, flanged pipe stubs, gauge
      const pair = lk === 1, b = [[0, 0, 0, 25, 2, 13, [150, 148, 140]], [0, 2, 0, 25, 2, 13, mul([150, 148, 140], .92)]];
      const pump = (px, mc) => { b.push([px, 3, 3, px + 11, 3, 10, [60, 62, 60]], [px + 5, 5, 4, px + 11, 10, 9, mc], [px + 5, 4, 5, px + 11, 11, 8, mc], [px + 11, 6, 5, px + 11, 9, 8, mul(mc, .7)], // frame, motor (octagonal), fan cowl
          [px + 3, 6, 5, px + 4, 9, 8, [220, 150, 40]], [px, 4, 3, px + 2, 11, 10, [140, 46, 40]], [px, 5, 2, px + 2, 10, 2, [140, 46, 40]], [px + 1, 12, 5, px + 2, 15, 8, [90, 90, 88]], [px, 13, 4, px + 3, 13, 9, [80, 80, 78]], // coupling guard, volute, discharge with flange
          [px - 1, 6, 5, px - 1, 9, 8, [80, 80, 78]], [px + 2, 14, 9, px + 3, 15, 9, [236, 236, 230]], [px + 7, 11, 6, px + 8, 12, 7, [60, 60, 62]]); // suction flange, gauge, terminal box
        for (let x = px + 6; x <= px + 10; x += 2) b.push([x, 4, 4, x, 11, 4, mul(mc, .82)], [x, 4, 9, x, 11, 9, mul(mc, .82)]); }; // motor fins
      if (!pair) pump(8, [60, 110, 90]); else { pump(1, [60, 110, 90]); pump(14, [60, 90, 140]); }
      if (cond >= 3) b.push([pair ? 1 : 8, 2, 1, pair ? 5 : 12, 2, 4, [110, 70, 40]], [pair ? 14 : 8, 2, 10, pair ? 18 : 12, 2, 13, [50, 44, 36]]); // rust weep from the seal, oil
      return bm(26, 16, 14, b, { rust: .5, dirtY: 3 }); }
    case 'breaker': { // floor-standing distribution board: grey cabinet, warning sign, handle; scavenged = door gone, breakers pulled, copper stripped, cables hanging
      const CB = [150, 152, 148], scav = lk === 1, b = [[0, 0, 0, 17, 33, 7, CB], [0, 0, 0, 17, 1, 7, [40, 40, 42]], [0, 33, 0, 17, 33, 7, mul(CB, 1.05)]];
      if (!scav) { b.push([1, 2, 8, 16, 32, 8, mul(CB, 1.05)], [14, 15, 9, 14, 19, 9, [40, 40, 42]], [7, 25, 9, 10, 28, 9, [220, 190, 40]], [8, 26, 9, 9, 27, 9, [30, 30, 30]], [4, 22, 9, 13, 22, 9, [236, 236, 230]], [1, 31, 9, 16, 32, 9, [190, 40, 34]], [2, 31, 9, 15, 31, 9, [236, 236, 230]]);
        for (let x = 2; x < 16; x += 3) b.push([x, 4, 8, x + 1, 5, 8, [70, 72, 70]]); }
      else { b.push([1, 2, 2, 16, 32, 7, null], [1, 2, 1, 16, 32, 1, [96, 98, 96]], [8, 3, 2, 9, 31, 3, [70, 72, 70]]);
        for (let y = 4; y <= 29; y += 3) for (const x of [2, 11]) { if (h3(seed, x * 40 + y, 6) < .45) continue; b.push([x, y, 3, x + 4, y + 1, 5, [40, 40, 42]], [x + 3, y, 6, x + 3, y, 6, [220, 220, 214]]); }
        [[3, [30, 30, 30]], [5, [170, 40, 34]], [7, [40, 70, 160]], [12, [30, 30, 30]], [14, [220, 200, 60]]].forEach(([x, c], i) => b.push([x, 0, 7 + (i % 2), x, 8 + i * 2, 7 + (i % 2), c], [x, 0, 9, x + 1, 0, 11, c]));
        b.push([10, 0, 9, 13, 0, 10, [184, 115, 51]]); } // a snipped copper offcut on the floor
      return bm(18, 34, 12, b, { rust: .35, dirtY: 4 }); }
    case 'transformer': { // dry-type transformer: vented enclosure, lifting lugs, warning sign, nameplate, conduit to the ceiling, earth strap; wrecked = burnt out
      const EN = [116, 124, 118], b = [[0, 1, 0, 21, 25, 15, EN], [0, 0, 1, 21, 0, 3, [60, 60, 58]], [0, 0, 12, 21, 0, 14, [60, 60, 58]], [1, 26, 1, 2, 27, 2, EN], [19, 26, 1, 20, 27, 2, EN], [1, 26, 13, 2, 27, 14, EN], [19, 26, 13, 20, 27, 14, EN],
        [8, 12, 16, 13, 15, 16, [220, 190, 40]], [9, 13, 16, 12, 14, 16, [30, 30, 30]], [15, 12, 16, 18, 13, 16, [200, 200, 190]], [9, 26, 6, 12, 31, 9, [150, 152, 150]], [21, 1, 4, 21, 6, 4, [90, 160, 60]], [21, 1, 5, 21, 6, 5, [220, 200, 50]]];
      for (let y = 3; y <= 8; y += 2) b.push([2, y, 16, 19, y, 16, [50, 54, 52]], [0, y, 3, 0, y, 12, [50, 54, 52]], [21, y, 7, 21, y, 12, [50, 54, 52]]); for (let y = 18; y <= 23; y += 2) b.push([2, y, 16, 19, y, 16, [50, 54, 52]]);
      if (cond >= 3) b.push([3, 9, 16, 4, 11, 16, [110, 70, 40]], [16, 9, 16, 17, 11, 16, [110, 70, 40]]); if (cond >= 4) b.push([0, 12, 5, 0, 24, 12, [30, 28, 26]], [3, 24, 16, 18, 25, 16, [36, 32, 28]], [8, 19, 16, 12, 22, 16, [20, 18, 16]]); // burnt out
      return bm(22, 32, 17, b, { rust: .4, dirtY: 4 }); }
    case 'fueltank': { // diesel day tank on saddles in a bund: fill pipe and cap, vent gooseneck, level gauge, manway, hazard placard; fuel in the bund when damaged
      const TK = [70, 92, 68], cx = 11.5, cy = 13, R = 8.5, fn = (x, y, z) => { const d = Math.hypot(x - cx, y - cy); if (z >= 4 && z <= 35 && d < R) return [(z === 12 || z === 27) ? mul(TK, .85) : TK]; if ((z === 3 || z === 36) && d < R - 1) return [mul(TK, .92)]; return null; };
      const b = [[0, 0, 0, 23, 3, 39, [150, 148, 140]], [1, 1, 1, 22, 1, 38, [120, 118, 110]], [1, 2, 1, 22, 3, 38, null], [4, 2, 6, 19, 6, 8, [80, 80, 78]], [4, 2, 31, 19, 6, 33, [80, 80, 78]],
        [5, 21, 30, 6, 23, 31, [90, 90, 88]], [4, 24, 29, 7, 24, 32, [190, 40, 34]], [17, 21, 10, 17, 30, 10, [90, 90, 88]], [17, 30, 10, 19, 30, 10, [90, 90, 88]], [19, 28, 10, 19, 29, 10, [90, 90, 88]], // fill and vent
        [10, 21, 18, 13, 23, 20, [236, 236, 230]], [11, 22, 21, 12, 22, 21, [30, 30, 30]], [8, 21, 9, 15, 22, 15, mul(TK, 1.1)], [9, 22, 10, 14, 22, 14, mul(TK, .95)], // gauge, manway
        [9, 9, 37, 14, 15, 37, [236, 236, 230]], [10, 10, 37, 13, 14, 37, [200, 50, 40]], [11, 11, 37, 12, 12, 37, [236, 236, 230]], [2, 6, 37, 4, 8, 38, [176, 146, 76]], [3, 4, 37, 3, 6, 37, [90, 90, 88]]]; // placard, drain valve
      if (cond >= 3) b.push([3, 2, 12, 12, 2, 26, [38, 34, 28]], [4, 5, 36, 6, 9, 36, [60, 50, 40]]); // fuel in the bund, a weep at the valve
      return bm(24, 31, 40, b, { rust: .5, dirtY: 5, fn }); }
    case 'exptank': { // red expansion vessel on legs with its pipe stub, pressure label and gauge
      const RD = [176, 40, 34], fn = (x, y, z) => { const d = Math.hypot(x - 5, z - 5), top = y > 15 ? Math.sqrt(Math.max(0, 1 - ((y - 15) / 4) ** 2)) * 4.3 : y < 5 ? Math.sqrt(Math.max(0, 1 - ((5 - y) / 2.5) ** 2)) * 4.3 : 4.3; if (y >= 3 && y <= 19 && d < top) return [y === 11 ? mul(RD, .85) : RD]; return null; };
      const b = [[1, 0, 1, 1, 4, 1, [70, 70, 72]], [9, 0, 1, 9, 4, 1, [70, 70, 72]], [1, 0, 9, 1, 4, 9, [70, 70, 72]], [9, 0, 9, 9, 4, 9, [70, 70, 72]], [5, 0, 5, 5, 2, 5, [90, 90, 88]], [5, 0, 5, 10, 0, 5, [90, 90, 88]],
        [3, 9, 9, 7, 13, 9, [236, 236, 230]], [4, 12, 10, 6, 12, 10, [30, 30, 30]], [5, 20, 5, 5, 21, 5, [176, 146, 76]], [4, 22, 4, 6, 22, 6, [236, 236, 230]]];
      return bm(11, 23, 11, b, { rust: .6, dirtY: 3, fn }); }
    case 'bmspanel': { // building controls cabinet: indicator lamps, selector switches, small display, labels; door gone = DIN rails, relays, terminal blocks, a PLC and the wiring loom
      const CB = [200, 198, 188], b = [[0, 0, 0, 15, 19, 4, CB]];
      if (lk === 0) { b.push([1, 1, 5, 14, 18, 5, mul(CB, 1.04)], [3, 9, 5, 9, 12, 5, cond >= 3 ? [30, 40, 34] : [20, 50, 34]], [13, 8, 6, 13, 11, 6, [40, 40, 42]]);
        [[2, [150, 40, 34]], [4, [190, 150, 50]], [6, [60, 120, 70]], [8, [150, 40, 34]], [10, [60, 120, 70]]].forEach(([x, c]) => b.push([x, 15, 5, x, 16, 6, c], [x, 14, 5, x, 14, 5, [236, 236, 230]]));
        [3, 6, 9].forEach(x => b.push([x, 5, 5, x + 1, 6, 6, [30, 30, 30]], [x, 7, 5, x + 1, 7, 5, [236, 236, 230]])); }
      else { b.push([1, 1, 1, 14, 18, 4, null], [1, 1, 0, 14, 18, 0, [150, 150, 146]]);
        for (const y of [4, 9, 14]) { b.push([1, y, 1, 14, y, 1, [170, 170, 166]]); for (let x = 2; x < 14; x++) b.push([x, y - 1, 2, x, y + 1, 3, (x + y) % 4 === 0 ? [236, 236, 226] : [120, 122, 124]]); }
        b.push([2, 15, 1, 6, 17, 3, [120, 124, 126]], [3, 17, 4, 3, 17, 4, [60, 200, 80]], [7, 10, 3, 7, 10, 3, [60, 200, 80]], [1, 6, 3, 14, 6, 3, [40, 90, 170]], [1, 11, 3, 14, 11, 3, [200, 40, 34]], [9, 0, 4, 9, 6, 5, [40, 90, 170]], [11, 0, 4, 11, 4, 5, [200, 40, 34]]); }
      const m = bm(16, 20, 7, b, { rust: .2, dirtY: 2 }); return m; }
    // ---- realism pass (2026-12-08): hospital fittings people recognise, and signs of the collapse ----
    case 'tubestation': { // pneumatic tube terminal: send door with a carrier inside, keypad, receiving bin, the tube running up to the ceiling
      const BG = [206, 200, 184], b = [[0, 0, 0, 9, 15, 4, BG], [1, 8, 5, 8, 14, 5, [170, 190, 196], 1], [3, 10, 2, 6, 12, 4, [196, 206, 210]], [3, 9, 2, 6, 9, 4, [60, 90, 160]], [3, 13, 2, 6, 13, 4, [60, 90, 160]],
        [1, 5, 5, 4, 7, 5, [44, 44, 46]], [5, 6, 5, 8, 7, 5, cond >= 3 ? [20, 24, 22] : [40, 80, 50]], [1, 0, 5, 8, 3, 7, mul(BG, .92)], [2, 1, 5, 7, 3, 7, null], [3, 16, 1, 6, 30, 4, [160, 162, 160]], [2, 16, 0, 7, 17, 5, [150, 150, 146]]];
      if (cond >= 4) b.push([1, 8, 5, 8, 14, 5, null], [3, 9, 2, 6, 13, 4, null], [2, 1, 6, 6, 2, 6, [196, 206, 210]], [6, 1, 6, 6, 2, 6, [60, 90, 160]]);
      const m = bm(10, 31, 8, b, { rust: .2, dirtY: 4 }); m.scale.setScalar(.7); return m; }
    case 'gasvalve': { // medical gas zone valve box: oxygen (green), vacuum (white), medical air (yellow) behind a pull-out cover
      const F = [200, 200, 196], b = [[0, 0, 0, 13, 9, 2, F], [1, 1, 0, 12, 8, 0, [70, 70, 72]], [0, 9, 3, 13, 9, 3, [196, 40, 32]], [0, 0, 3, 13, 0, 3, F], [0, 0, 3, 0, 9, 3, F], [13, 0, 3, 13, 9, 3, F]];
      [[3, [60, 150, 80]], [7, [226, 226, 220]], [11, [220, 190, 50]]].forEach(([x, c]) => b.push([x, 0, 1, x, 8, 1, [176, 140, 80]], [x - 1, 4, 2, x + 1, 4, 2, c], [x, 6, 2, x, 7, 2, [236, 234, 228]], [x - 1, 2, 2, x + 1, 2, 2, c]));
      if (cond < 4) b.push([1, 1, 3, 12, 8, 3, [190, 206, 206], 1]); else b.push([1, 1, 4, 3, 2, 4, [190, 206, 206], 1]);
      const m = bm(14, 10, 5, b, { rust: .3, dirtY: 2 }); m.scale.setScalar(.6); return m; }
    case 'wowcart': { // computer on wheels: five-caster base, column, worksurface, laptop, keyboard tray, basket, scanner; wrecked = tipped over
      const C = [170, 172, 170], b = [[3, 1, 7, 12, 1, 8, C], [7, 1, 3, 8, 1, 12, C], [7, 2, 7, 8, 15, 8, C], [2, 16, 3, 13, 17, 12, [200, 196, 186]], [3, 13, 1, 12, 13, 5, [60, 60, 62]], [4, 14, 1, 11, 14, 4, [40, 40, 42]],
        [4, 6, 5, 11, 9, 10, [150, 150, 146]], [5, 7, 6, 10, 9, 9, null], [13, 15, 6, 14, 18, 8, [40, 40, 40]], [7, 12, 8, 8, 15, 9, [30, 30, 30]]];
      for (const [x, z] of [[2, 7], [12, 7], [7, 2], [7, 12]]) b.push([x, 0, z, x + 1, 0, z + 1, [30, 30, 30]]);
      if (lk === 0) b.push([4, 18, 4, 11, 18, 10, [40, 40, 42]], [4, 18, 10, 11, 24, 10, [36, 36, 38]], [5, 19, 9, 10, 23, 9, cond >= 3 ? [70, 78, 82] : [18, 22, 24]]); else b.push([7, 12, 9, 7, 17, 9, [30, 30, 30]], [9, 13, 9, 9, 17, 9, [30, 30, 30]]);
      const m = bm(16, 25, 14, b, { rust: .3, dirtY: 4 }); if (cond >= 4) { const g = new THREE.Group(); m.rotation.z = Math.PI / 2 - .08; m.position.set(.4, .42, 0); g.add(m); return g; } return m; }
    case 'pyxis': { // automated medication cabinet: touchscreen tower, rows of drawers; forced = drawers yanked out and emptied, screen smashed
      const C = [214, 212, 204], D = [120, 140, 160], b = [[0, 0, 2, 13, 31, 10, C], [3, 25, 1, 10, 29, 1, [30, 34, 36]], [2, 24, 1, 11, 30, 1, mul(C, .9)], [6, 22, 1, 8, 22, 1, [60, 60, 62]]], open = lk === 1;
      for (let y = 2; y < 21; y += 4) for (let x = 1; x < 13; x += 4) { const out = open && h3(seed, x * 9 + y, 3) < .55; b.push([x, y, out ? 0 : 1, x + 2, y + 2, 1, D], [x + 1, y + 1, out ? 0 : 1, x + 1, y + 1, out ? 0 : 1, [40, 40, 40]]); if (out) b.push([x, y, -0, x + 2, y, 2, mul(D, .8)]); }
      if (open || cond >= 4) b.push([4, 26, 1, 8, 28, 1, [120, 130, 130]], [5, 27, 1, 6, 27, 1, [200, 210, 210]]);
      const m = bm(14, 32, 11, b, { rust: .15, dirtY: 4 }); m.scale.setScalar(.9); return m; }
    case 'isocart': { // yellow isolation cart: drawers of gowns and masks, glove boxes on top, gown roll; ransacked = drawer out, boxes gone, gloves everywhere
      const Y = [214, 186, 80], b = [[0, 1, 0, 9, 14, 6, Y], [0, 5, -0, 9, 5, 0, mul(Y, .8)], [0, 10, -0, 9, 10, 0, mul(Y, .8)], [3, 3, 0, 6, 3, 0, [80, 70, 40]], [3, 8, 0, 6, 8, 0, [80, 70, 40]], [3, 12, 0, 6, 12, 0, [80, 70, 40]]];
      for (const [x, z] of [[1, 1], [8, 1], [1, 5], [8, 5]]) b.push([x, 0, z, x, 0, z, [30, 30, 30]]);
      if (lk === 0) b.push([1, 15, 1, 3, 17, 5, [70, 110, 190]], [4, 15, 1, 6, 17, 5, [130, 90, 170]], [7, 15, 2, 9, 16, 5, [226, 222, 200]], [0, 15, 0, 9, 15, 0, [220, 200, 120]]);
      else b.push([1, 6, -0, 8, 9, 0, null], [1, 15, 1, 3, 15, 5, [70, 110, 190]], [7, 15, 2, 8, 15, 3, [130, 90, 170]]);
      const m = bm(10, 18, 7, b, { rust: 0, dirtY: 3 }); if (lk !== 1) return m; const g = new THREE.Group(); g.add(m); const gl = bm(14, 1, 10, [[1, 0, 1, 2, 0, 2, [70, 110, 190]], [6, 0, 4, 7, 0, 5, [130, 90, 170]], [11, 0, 7, 12, 0, 8, [70, 110, 190]], [3, 0, 8, 4, 0, 8, [70, 110, 190]], [9, 0, 2, 10, 0, 2, [226, 222, 200]]], { rust: 0 }); gl.position.set(.1, 0, -.4); g.add(gl); return g; }
    case 'maghold': { // magnetic fire-door hold-open on the wall (power's out, so the fire doors have swung shut)
      const b = [[0, 0, 0, 5, 5, 3, [170, 170, 166]], [1, 1, 4, 4, 4, 4, [120, 120, 118]], [2, 2, 5, 3, 3, 5, [90, 90, 88]], [2, 5, 0, 3, 7, 1, [60, 60, 62]]];
      const m = bm(6, 8, 6, b, { rust: .4, dirtY: 1 }); m.scale.setScalar(.5); return m; }
    case 'paspeaker': { // round ceiling PA speaker; wrecked = hanging by its wire
      const C = cond >= 3 ? [196, 190, 172] : [220, 218, 210], b = [];
      for (let x = 0; x < 12; x++) for (let z = 0; z < 12; z++) { const d = Math.hypot(x - 5.5, z - 5.5); if (d < 5.9) b.push([x, 2, z, x, 2, z, C]); if (d < 4.6) b.push([x, 1, z, x, 1, z, (x + z) % 2 ? mul(C, .55) : C]); }
      const m = bm(12, 3, 12, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); if (cond >= 4) { const g = new THREE.Group(), w = bm(1, 12, 1, [[0, 0, 0, 0, 11, 0, [40, 40, 40]]], { rust: 0 }); w.scale.setScalar(.5); w.position.set(0, -.36, 0); m.rotation.x = 1.4; m.position.set(0, -.5, -.1); g.add(m, w); return g; } return m; }
    case 'nameslot': { // room number plate with a slide-in patient name card (handwritten); wrecked = card gone, plate cracked
      const b = [[0, 0, 0, 11, 6, 0, [70, 76, 80]], [1, 4, 1, 2, 5, 1, [226, 224, 216]], [4, 4, 1, 5, 5, 1, [226, 224, 216]], [7, 4, 1, 8, 5, 1, [226, 224, 216]], [1, 1, 1, 10, 2, 1, [140, 146, 150]]];
      if (cond < 4) b.push([1, 1, 2, 10, 2, 2, [232, 228, 210]], [2, 1, 2, 5, 1, 2, [40, 50, 90]], [6, 2, 2, 9, 2, 2, [40, 50, 90]]); else b.push([0, 5, 0, 3, 6, 0, null]);
      const m = bm(12, 7, 3, b, { rust: 0, dirtY: 1 }); m.scale.setScalar(.5); return m; }
    case 'chute': { // stainless linen or trash chute hopper door in the wall; wrecked = door hanging open on a dark hole
      const SS = [176, 178, 176], L = lk ? [120, 60, 40] : [40, 70, 130], b = [[0, 0, 0, 11, 11, 1, mul(SS, .92)], [1, 1, 2, 10, 10, 2, SS], [3, 8, 3, 8, 8, 3, [60, 60, 62]], [2, 12, 0, 9, 14, 1, L], [3, 13, 2, 8, 13, 2, [230, 228, 220]]];
      if (cond >= 4) b.push([1, 1, 2, 10, 10, 2, null], [1, 1, 0, 10, 10, 1, [14, 14, 14]], [1, 0, 3, 10, 0, 9, SS], [3, 0, 10, 8, 0, 10, [60, 60, 62]]);
      return bm(12, 15, 11, b, { rust: .35, dirtY: 3 }); }
    case 'wireshelf': { // chrome wire shelving: four shelves of supplies; picked over = a few left; knocked over
      const CH = [176, 178, 176], b = []; for (const [x, z] of [[0, 0], [14, 0], [0, 7], [14, 7]]) b.push([x, 0, z, x, 29, z, CH]);
      for (const y of [2, 10, 18, 26]) for (let x = 0; x < 15; x++) for (let z = 0; z < 8; z++) if (x % 2 === 0 || z === 0 || z === 7) b.push([x, y, z, x, y, z, CH]);
      const BX = [[184, 156, 112], [214, 210, 196], [70, 110, 190], [200, 200, 196], [150, 170, 200]], n = lk === 0 ? 1 : .3;
      for (const y of [3, 11, 19, 27]) for (let x = 1; x < 14; x += 4) if (h3(seed, x * 13 + y, 6) < .8 * n) { const c = BX[Math.floor(h3(seed, x + y, 7) * 5)], hh = 2 + Math.floor(h3(seed, x * 3 + y, 8) * 4); b.push([x, y, 1, x + 2, y + hh, 6, c], [x, y + hh, 1, x + 2, y + hh, 6, mul(c, .9)]); }
      const m = bm(15, 30, 8, b, { rust: .3, dirtY: 4 }); if (lk === 2) { const g = new THREE.Group(); m.rotation.x = -Math.PI / 2 + .1; m.position.set(0, .26, .8); g.add(m); return g; } return m; }
    case 'bedpan': { const C = [190, 192, 190], b = [[0, 0, 0, 9, 0, 13, C], [0, 1, 0, 9, 3, 0, C], [0, 1, 0, 0, 3, 13, C], [9, 1, 0, 9, 3, 13, C], [0, 1, 13, 9, 1, 13, C], [3, 1, 13, 6, 1, 17, C], [2, 2, 4, 7, 2, 10, mul(C, .8)]];
      if (cond >= 3) b.push([3, 1, 5, 6, 1, 8, [150, 130, 80]]); const m = bm(10, 4, 18, b, { rust: .2, dirtY: 0 }); m.scale.setScalar(.5); return m; }
    case 'basin': { const C = [214, 190, 176], b = []; for (let x = 0; x < 12; x++) for (let z = 0; z < 6; z++) { const k = Math.abs(x - 5.5) < 1.5 && z < 2; if (k) continue; b.push([x, 0, z, x, 0, z, C]); if (x === 0 || x === 11 || z === 0 || z === 5 || (Math.abs(x - 5.5) < 2.5 && z === 2)) b.push([x, 1, z, x, 2, z, mul(C, 1.04)]); }
      if (cond >= 3) b.push([4, 1, 3, 7, 1, 4, [150, 140, 70]]); const m = bm(12, 3, 6, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); return m; }
    case 'mealtray': { // hospital meal tray: covered plate gone mouldy, juice cup with foil lid, wrapped cutlery; knocked over = slid off, food spilled
      const T = [196, 186, 160], b = [[0, 0, 0, 15, 0, 10, T], [0, 1, 0, 15, 1, 0, mul(T, .9)], [0, 1, 10, 15, 1, 10, mul(T, .9)], [0, 1, 0, 0, 1, 10, mul(T, .9)], [15, 1, 0, 15, 1, 10, mul(T, .9)]];
      if (lk === 0) { for (let x = 1; x < 9; x++) for (let z = 1; z < 9; z++) if (Math.hypot(x - 4.5, z - 4.5) < 3.8) b.push([x, 1, z, x, 1, z, [226, 224, 218]]); b.push([3, 2, 3, 6, 2, 6, [92, 104, 70]], [4, 2, 4, 5, 3, 5, [120, 130, 96]], [11, 1, 2, 13, 4, 4, [214, 200, 140]], [11, 5, 2, 13, 5, 4, [200, 200, 204]], [10, 1, 6, 14, 1, 8, [226, 222, 210]]); }
      else b.push([2, 1, 3, 5, 1, 6, [92, 104, 70]], [9, 1, 7, 11, 1, 8, [214, 200, 140]], [12, 1, 1, 14, 1, 2, [226, 224, 218]]);
      const m = bm(16, 6, 11, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); if (lk === 1) m.rotation.z = .12; return m; }
    case 'liftrack': { // ceiling patient-lift track with the lift motor, strap, spreader bar and a sling; torn = sling ripped down, strap hanging
      const ST2 = [200, 200, 196], b = [[0, 22, 0, 31, 23, 2, ST2], [13, 18, 0, 18, 21, 2, [196, 194, 186]], [14, 17, 1, 17, 17, 1, [60, 60, 62]]];
      if (lk === 0) { b.push([15, 10, 1, 16, 16, 1, [60, 80, 130]], [11, 9, 1, 20, 9, 1, [150, 150, 146]], [11, 3, 1, 11, 8, 1, [60, 80, 130]], [20, 3, 1, 20, 8, 1, [60, 80, 130]]); for (let x = 11; x <= 20; x++) b.push([x, Math.round(2 + Math.abs(x - 15.5) * .4), 0, x, Math.round(2 + Math.abs(x - 15.5) * .4), 2, [100, 120, 150]]); }
      else b.push([15, 6, 1, 16, 16, 1, [60, 80, 130]], [15, 5, 1, 17, 5, 1, [150, 150, 146]]);
      return bm(32, 24, 3, b, { rust: .2, dirtY: 1 }); }
    case 'sheeting': { // quarantine plastic sheeting over a doorway: duct-taped edges, a zip door; unzipped / torn
      const PL = [196, 206, 204], TP = [176, 160, 110], b = [[0, 35, 0, 15, 35, 0, TP], [0, 0, 0, 0, 35, 0, TP], [15, 0, 0, 15, 35, 0, TP]];
      for (let x = 1; x < 15; x++) for (let y = 0; y < 35; y++) { if (lk === 1 && x > 5 && x < 10 && y < 30) continue; if (lk === 2 && h3(seed, x * 50 + y, 4) < (y < 20 ? .25 + (Math.abs(x - 8) < 4 ? .4 : 0) : .08)) continue; b.push([x, y, 0, x, y, 0, (x + y * 3) % 11 === 0 ? [220, 228, 228] : PL, 1]); }
      if (lk !== 2) { b.push([7, 0, 1, 7, 30, 1, [40, 40, 40]], [8, 0, 1, 8, 30, 1, [40, 40, 40]]); if (lk === 1) b.push([4, 0, 1, 5, 29, 1, PL, 1], [10, 0, 1, 11, 29, 1, PL, 1]); }
      else for (let i = 0; i < 5; i++) { const x = 3 + Math.floor(r(i) * 10); b.push([x, 0, 1, x, 4 + Math.floor(r(i + 9) * 8), 1, PL, 1]); }
      return bm(16, 36, 2, b, { rust: 0, dirtY: 6 }); }
    case 'hungsheet': { // a bedsheet hung on a rope between two IV stands: a makeshift ward wall
      const S = [214, 210, 196], b = [[0, 0, 1, 0, 30, 1, [168, 170, 170]], [31, 0, 1, 31, 30, 1, [168, 170, 170]], [0, 29, 1, 31, 29, 1, [150, 130, 96]]];
      for (let x = 1; x < 31; x++) { const sag = Math.round(Math.sin((x / 31) * Math.PI) * 1.4); b.push([x, 4 + (x % 5 === 0 ? 1 : 0), x % 4 < 2 ? 1 : 2, x, 28 - sag, x % 4 < 2 ? 1 : 2, x % 7 === 0 ? mul(S, .9) : S]); }
      if (cond >= 3) b.push([12, 8, 0, 15, 12, 3, [170, 150, 96]]); if (cond >= 4) b.push([18, 10, 0, 21, 14, 3, P_BLD]);
      for (const x of [0, 31]) b.push([x - (x ? 2 : 0), 0, 0, x + (x ? 0 : 2), 0, 2, [168, 170, 170]]);
      return bm(32, 31, 3, b, { rust: .2, dirtY: 4 }); }
    case 'sandbags': { // checkpoint sandbag wall, three courses; wrecked = burst bags, slumped
      const SB = [[150, 136, 100], [136, 124, 92], [160, 146, 110]], b = [];
      for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) { const x = i * 8 + (row % 2) * 4 - (row % 2 ? 2 : 0), y = row * 3; if (x + 7 > 31 || x < 0) continue; if (cond >= 4 && row === 2 && i > 1) continue; const c = SB[(i + row) % 3]; b.push([x, y, 0, x + 7, y + 2, 5, c], [x + 1, y + 3, 1, x + 6, y + 3, 4, mul(c, 1.05)], [x, y + 1, 0, x, y + 1, 5, mul(c, .8)]); }
      if (cond >= 4) b.push([20, 0, 6, 28, 0, 9, [150, 136, 100]]); return bm(32, 10, 10, b, { rust: 0, dirtY: 2 }); }
    case 'foldtable': { // folding check-in table: clipboard sign-in sheet, a radio, a box of masks, a lamp
      const TT = [214, 210, 200], b = [[0, 11, 0, 23, 11, 9, TT], [1, 0, 1, 1, 10, 1, [60, 60, 62]], [22, 0, 1, 22, 10, 1, [60, 60, 62]], [1, 0, 8, 1, 10, 8, [60, 60, 62]], [22, 0, 8, 22, 10, 8, [60, 60, 62]],
        [3, 12, 2, 7, 12, 7, [150, 110, 60]], [4, 12, 3, 6, 12, 6, [230, 226, 212]], [10, 12, 4, 12, 15, 6, [40, 44, 40]], [11, 16, 5, 11, 19, 5, [30, 30, 30]], [15, 12, 2, 19, 14, 6, [230, 230, 226]], [16, 15, 3, 18, 15, 5, [200, 220, 230]]];
      if (cond >= 4) b.push([0, 11, 5, 11, 11, 9, null]); return bm(24, 20, 10, b, { rust: .3, dirtY: 3 }); }
    case 'restraints': { // padded bed restraints with buckles and straps; cut open = straps sliced, hanging loose
      const PD = [196, 190, 170], ST3 = [60, 70, 90], b = []; for (const z of [0, 10]) { b.push([4, 0, z, 7, 1, z + 2, PD], [5, 1, z, 6, 1, z + 2, [170, 170, 166]], [0, 0, z + 1, 3, 0, z + 1, ST3]); if (lk === 0) b.push([8, 0, z + 1, 14, 0, z + 1, ST3]); else b.push([8, 0, z + 1, 9, 0, z + 1, ST3], [12, 0, z + 1, 14, 0, z + 1, ST3]); }
      if (cond >= 4) b.push([5, 1, 1, 6, 1, 1, P_BLD]); return bm(15, 2, 13, b, { rust: .3, dirtY: 0 }); }
    // ---- realism details (2026-12-08): hanging ceiling tile, leaks, abandoned survivor camp ----
    case 'hangtile': { // 600 mm ceiling tile dropped out of its grid, hanging by one edge (1/32 m voxels); a bent T-bar, insulation and a wire poking out
      const TL = [204, 198, 180], TB = [184, 184, 180], b = [[0, 31, 0, 23, 31, 0, TB], [0, 31, 0, 0, 31, 23, TB], [23, 31, 0, 23, 31, 10, TB], [23, 28, 10, 23, 30, 11, mul(TB, .9)]];
      const steep = lk === 0 ? .9 : .45, broken = cond >= 4;
      for (let u = 0; u < 20; u++) for (let w = 0; w < 20; w++) { if (broken && w > 11 && u > 9 && h3(u, w, seed, 5) < .85) continue; const y = 30 - Math.round(w * steep + u * w * .006), z = 1 + Math.round(w * (lk === 0 ? .42 : .88));
        const stain = Math.hypot(u - 12, w - 10) < 6 + r(u * 20 + w) * 1.5, ring = Math.abs(Math.hypot(u - 12, w - 10) - 6.5) < .7; b.push([u + 2, y, z, u + 2, y, z, ring ? [120, 92, 58] : stain ? [168, 144, 104] : (u * 3 + w * 7) % 11 === 0 ? mul(TL, .9) : TL]);
        if (w === 0 || w === 19 || u === 0 || u === 19) b.push([u + 2, y - 1, z, u + 2, y - 1, z, mul(TL, .82)]); } // edge thickness
      b.push([4, 29, 1, 8, 30, 5, [226, 196, 120]], [5, 27, 2, 6, 28, 3, [226, 196, 120]], [17, 12, 3, 17, 30, 3, [40, 40, 42]], [17, 12, 4, 18, 12, 5, [180, 110, 60]], [18, 11, 5, 18, 11, 5, [200, 160, 60]]);
      const m = bm(24, 32, 24, b, { rust: .2, dirtY: 0 }); m.scale.setScalar(.5); return m; }
    case 'leak': { // a ceiling drip (wet stained patch with a hanging drop) or a dripping pipe joint; drops, ripples and the growing puddle come from atmos.js
      if (lk === 0) { const b = []; for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) { const d = Math.hypot(x - 3.5, z - 3.5); if (d < 3.9) b.push([x, 1, z, x, 1, z, d < 1.6 ? [64, 54, 42] : d < 2.8 ? [96, 80, 58] : [130, 108, 78]]); }
        b.push([3, 0, 3, 4, 0, 4, [150, 172, 182], 1]); const m = bm(8, 2, 8, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); return m; }
      const PP = [120, 112, 100], RU = [130, 70, 36], b = [[0, 2, 1, 31, 3, 2, PP], [13, 1, 0, 16, 4, 3, RU], [14, 0, 1, 15, 0, 2, [110, 120, 120]], [0, 4, 1, 1, 5, 2, [90, 90, 92]], [30, 4, 1, 31, 5, 2, [90, 90, 92]]];
      for (let x = 2; x < 30; x += 3) if (r(x) < .5) b.push([x, 2, 1, x, 2, 2, mul(RU, .9)]); b.push([12, 1, 1, 12, 1, 2, [60, 80, 70]], [17, 1, 1, 17, 1, 2, [60, 80, 70]]);
      return bm(32, 6, 4, b, { rust: .7, dirtY: 0 }); }
    case 'bedroll': { // sleeping bag on flattened cardboard, a rolled jacket for a pillow, a paperback and a water bottle; kicked aside = bag twisted off the cardboard
      const CB = [150, 118, 76], BG = [[64, 84, 70], [120, 60, 46], [60, 70, 100]][Math.floor(r(1) * 3)], b = [[0, 0, 0, 31, 0, 13, CB], [9, 0, 0, 9, 0, 13, mul(CB, .85)], [22, 0, 0, 22, 0, 13, mul(CB, .85)]];
      const off = lk === 1 ? 4 : 0; for (let x = 3; x < 29; x++) { const t = lk === 1 ? Math.round(Math.sin(x * .3) * 2) : 0; b.push([x, 1, 2 + off + t, x, x < 8 ? 3 : 2, 11 + off + t > 15 ? 15 : 11 + off + t, x % 6 === 0 ? mul(BG, .85) : BG]); }
      b.push([3, 3, 3, 4, 3, 10, mul(BG, 1.2)], [27, 1, 2, 30, 3, 11, [70, 66, 60]], [28, 3, 3, 29, 3, 10, [80, 76, 68]], [20, 1, 0, 23, 1, 0, [214, 200, 170]], [24, 1, 12, 24, 4, 13, [170, 200, 210], 1]);
      if (cond >= 3) b.push([14, 3, 5, 18, 3, 8, [92, 70, 44]]); if (cond >= 4) b.push([10, 3, 4, 13, 3, 6, P_BLD]); return bm(32, 5, 16, b, { rust: 0, dirtY: 2 }); }
    case 'firetin': { // cut-down oil drum used as a burn barrel: punched air holes, scorched paint, ash and charred wood; smouldering = embers glowing
      const DR = [70, 60, 50], b = [], hot = lk === 1;
      for (let y = 0; y < 12; y++) for (let a = 0; a < 28; a++) { const x = Math.round(5 + Math.cos(a / 28 * 6.28) * 4.6), z = Math.round(5 + Math.sin(a / 28 * 6.28) * 4.6); const hole = y > 1 && y < 5 && a % 4 === 0;
        b.push([x, y, z, x, y, z, hole ? (hot ? [255, 140, 40] : [20, 16, 14]) : y > 8 ? [40, 32, 28] : (a + y) % 7 === 0 ? [120, 66, 34] : DR]); }
      for (let x = 2; x < 9; x++) for (let z = 2; z < 9; z++) if (Math.hypot(x - 5, z - 5) < 4) b.push([x, 7, z, x, 7, z, hot && r(x * 9 + z) < .35 ? [255, 120 + (r(x + z * 3) * 60 | 0), 30] : r(x * 7 + z) < .5 ? [120, 116, 110] : [52, 44, 38]]);
      b.push([3, 8, 4, 8, 8, 5, [30, 24, 20]], [5, 8, 2, 6, 9, 8, [36, 28, 22]]); for (let i = 0; i < 6; i++) { const a = r(i + 40) * 6.28; b.push([Math.round(5 + Math.cos(a) * 7) + 2, 0, Math.round(5 + Math.sin(a) * 7) + 2, Math.round(5 + Math.cos(a) * 7) + 2, 0, Math.round(5 + Math.sin(a) * 7) + 2, [70, 68, 64]]); }
      return bm(16, 12, 16, b.map(q => [q[0] + 3, q[1], q[2] + 3, q[3] + 3, q[4], q[5] + 3, q[6]]).map((q, i) => i >= b.length - 6 ? [q[0] - 3, q[1], q[2] - 3, q[3] - 3, q[4], q[5] - 3, q[6]] : q), { rust: .9, dirtY: 0 }); }
    case 'canpile': { // empty food cans opened with a knife, lids bent back, a spoon, wrappers and a bottle
      const b = []; const CAN = [[170, 60, 40], [60, 100, 140], [190, 160, 60], [80, 120, 70], [176, 176, 170]];
      for (let i = 0; i < 9; i++) { const x = Math.floor(r(i) * 20) + 1, z = Math.floor(r(i + 20) * 20) + 1, c = CAN[i % 5], lying = r(i + 40) < .45;
        if (lying) b.push([x, 0, z, x + 3, 1, z + 1, c], [x + 4, 0, z, x + 4, 1, z + 1, [176, 176, 170]]); else b.push([x, 0, z, x + 1, 3, z + 1, c], [x, 4, z, x + 1, 4, z, [190, 190, 186]], [x, 5, z, x, 5, z, [190, 190, 186]]); }
      b.push([4, 0, 18, 9, 0, 18, [190, 190, 186]], [3, 0, 17, 4, 0, 19, [190, 190, 186]], [14, 0, 3, 18, 0, 6, [200, 60, 50]], [10, 0, 10, 13, 0, 13, [220, 200, 120]], [18, 0, 18, 23, 1, 19, [70, 110, 80], 1]);
      return bm(24, 6, 24, b, { rust: .6, dirtY: 0 }); }
    case 'campstove': { // single-burner camping stove on its gas canister, a blackened pot on top; tipped = pot spilled
      const b = [[0, 0, 0, 7, 3, 7, [60, 90, 150]], [1, 4, 1, 6, 4, 6, [170, 170, 166]], [3, 5, 3, 4, 5, 4, [60, 60, 62]], [0, 5, 3, 0, 6, 4, [160, 160, 156]], [7, 5, 3, 7, 6, 4, [160, 160, 156]], [1, 3, 0, 6, 3, 0, [230, 200, 60]]];
      if (lk === 0) b.push([0, 6, 0, 7, 10, 7, [46, 42, 40]], [1, 10, 1, 6, 10, 6, [70, 56, 40]], [8, 9, 3, 10, 9, 4, [46, 42, 40]]); else b.push([9, 0, 0, 15, 4, 5, [46, 42, 40]], [9, 0, 6, 15, 0, 9, [110, 80, 50]]);
      return bm(16, 11, 10, b, { rust: .4, dirtY: 0 }); }
    case 'candles': { // melted candle stubs stuck to a saucer with wax runs; burnt down to nothing on the wrecked look
      const b = [[0, 0, 0, 9, 0, 9, [214, 210, 196]], [1, 1, 1, 8, 1, 8, [204, 200, 186]]];
      for (const [x, z, hgt] of [[2, 2, 5], [6, 3, 3], [3, 6, 4]]) { const hh = cond >= 4 ? 1 : hgt; b.push([x, 2, z, x + 1, 1 + hh, z + 1, [232, 226, 206]], [x, 2 + hh, z, x, 2 + hh, z, [30, 26, 22]], [x + 2, 2, z, x + 2, 2, z + 1, [232, 226, 206]]); }
      const m = bm(10, 8, 10, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.6); return m; }
    // ---- last realism pass (2026-12-08): wiring, belongings, nature, last stand, evacuation, floors, screens ----
    case 'wiring': { // cables and conduit spilling out of an open ceiling: drooping loops, a hanging junction box, cut ends (1/32 m)
      const CC = [[40, 40, 42], [170, 40, 30], [200, 190, 60], [60, 90, 160], [210, 210, 206]], b = [[0, 31, 2, 31, 31, 4, [150, 150, 146]], [4, 30, 3, 6, 30, 3, [120, 120, 118]]];
      for (let k = 0; k < 5; k++) { const x0 = 3 + k * 5, sag = 8 + Math.floor(r(k) * 14), c = CC[k], z = 1 + (k % 3); for (let x = x0; x < x0 + 10 && x < 32; x++) { const t = (x - x0) / 9, y = Math.round(30 - Math.sin(t * Math.PI) * sag); b.push([x, y, z, x, y, z, c]); } }
      b.push([22, 6, 2, 26, 10, 5, [110, 112, 110]], [23, 10, 3, 23, 30, 3, [40, 40, 42]], [24, 4, 3, 24, 5, 3, [200, 120, 60]], [8, 12, 1, 8, 29, 1, [170, 40, 30]], [8, 11, 1, 8, 11, 1, [200, 140, 70]]);
      const m = bm(32, 32, 6, b, { rust: .3, dirtY: 0 }); m.scale.setScalar(.5); return m; }
    case 'cellphone': { const b = [[0, 0, 0, 8, 0, 4, [30, 30, 32]], [1, 1, 1, 7, 1, 3, [40, 46, 56]], [2, 1, 1, 3, 1, 2, [180, 190, 200]], [5, 1, 2, 6, 1, 3, [180, 190, 200]], [3, 1, 3, 5, 1, 3, [150, 160, 170]]]; if (lk === 1) b.push([1, 1, 1, 7, 1, 3, [60, 80, 110]]);
      const m = bm(9, 2, 5, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.25); return m; }
    case 'glasses': { const F = lk ? [150, 110, 60] : [30, 30, 32], b = [[0, 0, 0, 3, 0, 0, F], [0, 0, 3, 3, 0, 3, F], [0, 0, 0, 0, 0, 3, F], [3, 0, 0, 3, 0, 3, F], [5, 0, 0, 8, 0, 0, F], [5, 0, 3, 8, 0, 3, F], [5, 0, 0, 5, 0, 3, F], [8, 0, 0, 8, 0, 3, F], [4, 0, 1, 4, 0, 1, F],
        [1, 0, 1, 2, 0, 2, [190, 210, 220], 1], [6, 0, 1, 7, 0, 2, [190, 210, 220], 1], [0, 0, 4, 0, 0, 9, F], [8, 0, 4, 8, 0, 9, F]]; if (cond >= 3) b.push([6, 0, 1, 7, 0, 2, null]);
      const m = bm(9, 1, 10, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.25); return m; }
    case 'wallet': { const L = [96, 60, 36], b = [[0, 0, 0, 9, 1, 6, L], [0, 2, 0, 9, 2, 6, mul(L, 1.1)], [1, 3, 1, 4, 3, 5, [200, 196, 180]], [5, 3, 1, 7, 3, 3, [120, 160, 110]]]; const m = bm(10, 4, 7, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.25); return m; }
    case 'keys': { const b = [[0, 0, 0, 3, 0, 3, [180, 180, 176]], [1, 0, 1, 2, 0, 2, null], [3, 0, 1, 9, 0, 1, [190, 170, 90]], [3, 0, 2, 8, 0, 2, [170, 172, 176]], [7, 0, 0, 7, 0, 0, [190, 170, 90]], [2, 0, 4, 4, 0, 6, [40, 90, 160]]]; const m = bm(10, 1, 7, b, { rust: .3, dirtY: 0 }); m.scale.setScalar(.25); return m; }
    case 'photoframe': { // a family photo by the bed: frame, stand, the picture; knocked over face down on the damaged look
      const F = [70, 50, 34], b = [[0, 0, 0, 11, 13, 0, F], [1, 1, 1, 10, 12, 1, [200, 196, 186]], [2, 2, 1, 9, 6, 1, [90, 110, 80]], [2, 7, 1, 9, 11, 1, [150, 180, 200]], [3, 5, 1, 4, 9, 1, [120, 80, 60]], [6, 4, 1, 7, 9, 1, [60, 50, 40]], [8, 5, 1, 8, 7, 1, [200, 150, 120]], [5, 0, -4, 6, 7, -1, F]];
      if (cond >= 3) b.push([3, 8, 1, 4, 9, 1, [230, 230, 236], 1]); const m = bm(12, 14, 6, b.map(q => [q[0], q[1], q[2] + 4, q[3], q[4], q[5] + 4, q[6], q[7]]), { rust: 0, dirtY: 0 }); m.scale.setScalar(.25); if (lk === 1) { m.rotation.x = -Math.PI / 2; m.position.y = .02; } return m; }
    case 'purse': { const C = [[120, 40, 40], [40, 40, 44], [150, 120, 80]][Math.floor(r(1) * 3)], b = [[0, 0, 0, 13, 7, 4, C], [1, 7, 1, 12, 7, 3, mul(C, 1.1)], [3, 8, 2, 3, 12, 2, mul(C, .8)], [10, 8, 2, 10, 12, 2, mul(C, .8)], [3, 12, 2, 10, 12, 2, mul(C, .8)], [6, 5, 5, 7, 6, 5, [200, 180, 90]]];
      if (lk === 1) b.push([14, 0, 1, 18, 0, 4, [200, 196, 180]], [15, 0, 5, 17, 1, 6, [60, 60, 64]], [19, 0, 2, 20, 0, 3, [190, 60, 80]]); const m = bm(21, 13, 7, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.25); return m; }
    case 'weeds': { // weeds and grass forcing up through a floor crack, a dandelion or two (1/32 m)
      const G2 = [[70, 100, 40], [90, 120, 50], [60, 86, 36], [110, 130, 60]], b = [[2, 0, 6, 26, 0, 7, [60, 52, 40]]];
      for (let i = 0; i < 26; i++) { const x = 2 + Math.floor(r(i) * 24), z = 4 + Math.floor(r(i + 40) * 5), h = 3 + Math.floor(r(i + 80) * (lk ? 14 : 9)), lean = r(i + 120) < .5 ? -1 : 1; for (let y = 1; y <= h; y++) b.push([x + (y > h * .6 ? lean : 0), y, z, x + (y > h * .6 ? lean : 0), y, z, G2[i % 4]]); }
      b.push([8, 8, 6, 9, 9, 7, [230, 200, 40]], [19, 11, 5, 20, 12, 6, [230, 230, 220]]); const m = bm(28, 18, 13, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); return m; }
    case 'birdnest': { // twig nest with feathers and droppings, set on a light fitting, cabinet or ledge (1/32 m)
      const T = [[110, 84, 56], [90, 70, 46], [130, 104, 70]], b = [];
      for (let x = 0; x < 12; x++) for (let z = 0; z < 12; z++) { const d = Math.hypot(x - 5.5, z - 5.5); if (d < 6) { b.push([x, 0, z, x, 0, z, T[(x * 3 + z) % 3]]); if (d > 3.4) b.push([x, 1, z, x, 2 + ((x + z) % 2), z, T[(x + z * 2) % 3]]); } }
      b.push([4, 1, 5, 4, 1, 5, [200, 196, 180]], [7, 1, 6, 7, 1, 6, [190, 200, 190]], [2, 3, 8, 3, 3, 8, [120, 120, 130]], [13, 0, 2, 14, 0, 3, [220, 220, 214]], [12, 0, 9, 12, 0, 9, [220, 220, 214]]);
      const m = bm(15, 4, 12, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); return m; }
    case 'leafpile': { // dry leaves blown into a corner, with a crisp packet and a twig
      const LC = [[138, 90, 42], [168, 106, 42], [106, 90, 42], [122, 112, 52], [90, 64, 36]], b = [];
      for (let x = 0; x < 20; x++) for (let z = 0; z < 16; z++) { const d = Math.hypot(x / 20, z / 16), h = Math.max(0, Math.round((1 - d * 1.15) * 5)); for (let y = 0; y < h; y++) if (r(x * 31 + z * 7 + y) < .85) b.push([x, y, z, x, y, z, LC[(x + z * 3 + y) % 5]]); }
      b.push([10, 2, 3, 15, 2, 3, [80, 60, 40]], [4, 3, 6, 6, 3, 7, [200, 60, 50]]); const m = bm(20, 6, 16, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); return m; }
    case 'fungus': { // bracket fungus on damp wall or wood
      const FC = [[196, 170, 120], [170, 140, 96], [214, 196, 150]], b = [];
      for (const [x0, y0, w] of [[2, 10, 6], [6, 6, 8], [3, 2, 5], [10, 12, 4]]) for (let x = 0; x < w; x++) { const d = Math.round(Math.sin(x / (w - 1) * Math.PI) * w * .45) + 1; b.push([x0 + x, y0, 0, x0 + x, y0, d, FC[(x + y0) % 3]], [x0 + x, y0 + 1, 0, x0 + x, y0 + 1, Math.max(0, d - 1), mul(FC[(x + y0) % 3], .85)]); }
      const m = bm(16, 15, 6, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); return m; }
    case 'barricade': { // a last stand: desks, a mattress and chairs piled against a doorway
      const WD = [120, 96, 70], MT = [200, 196, 176], ST2 = [130, 132, 130], b = [[0, 0, 0, 31, 12, 9, WD], [1, 12, 1, 30, 12, 8, mul(WD, 1.08)], [2, 13, 0, 29, 30, 4, MT], [2, 13, 0, 29, 13, 4, mul(MT, .9)], [4, 20, 0, 6, 22, 4, [150, 120, 90]], [20, 16, 0, 24, 19, 4, [150, 120, 90]],
        [4, 31, 1, 12, 31, 8, ST2], [4, 32, 1, 4, 38, 1, ST2], [12, 32, 1, 12, 38, 1, ST2], [4, 38, 1, 12, 38, 8, [60, 80, 110]], [18, 13, 5, 27, 22, 9, [80, 82, 86]], [19, 23, 5, 26, 23, 9, [60, 62, 66]], [14, 0, 10, 17, 3, 13, [120, 96, 70]]];
      if (cond >= 3) b.push([8, 4, 10, 13, 4, 10, P_BLD], [26, 30, 0, 29, 30, 3, null]); if (lk === 1) b.push([2, 13, 0, 29, 30, 4, null], [0, 0, 10, 12, 1, 16, MT]); return bm(32, 39, 17, b, { rust: .3, dirtY: 6 }); }
    case 'dropiv': { // a dropped IV bag, burst, with the line and a spike
      const b = [[0, 0, 2, 7, 1, 7, [210, 220, 220], 1], [1, 1, 3, 6, 1, 6, [200, 214, 214], 1], [8, 0, 4, 22, 0, 4, [200, 210, 210], 1], [22, 0, 4, 24, 0, 6, [60, 120, 180]], [2, 0, 0, 5, 0, 1, [214, 214, 206]]];
      if (lk === 1) b.push([0, 0, 9, 9, 0, 13, [150, 170, 170], 1]); const m = bm(25, 2, 14, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); return m; }
    case 'clipspill': { // a clipboard dropped mid-evacuation, its patient list sprayed across the floor
      const b = [[0, 0, 0, 7, 0, 10, [110, 80, 50]], [1, 1, 1, 6, 1, 9, [230, 226, 212]], [2, 1, 0, 5, 1, 1, [170, 172, 176]]];
      for (let i = 0; i < 6; i++) { const x = 9 + Math.floor(r(i) * 18), z = Math.floor(r(i + 20) * 14), w = 4 + (i % 2); b.push([x, 0, z, x + w, 0, z + 5, i % 3 === 0 ? [220, 214, 196] : [232, 228, 216]]); }
      const m = bm(32, 2, 20, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); return m; }
    case 'masks': { const b = []; for (let i = 0; i < 6; i++) { const x = Math.floor(r(i) * 22), z = Math.floor(r(i + 10) * 16), c = i % 3 === 2 ? [230, 230, 226] : [150, 190, 210]; b.push([x, 0, z, x + 4, 0, z + 3, c], [x - 1, 0, z + 1, x - 1, 0, z + 1, [230, 230, 230]], [x + 5, 0, z + 1, x + 5, 0, z + 1, [230, 230, 230]]); }
      const m = bm(28, 1, 20, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); return m; }
    case 'gloves': { const b = []; for (let i = 0; i < 4; i++) { const x = Math.floor(r(i) * 18), z = Math.floor(r(i + 10) * 14), c = i % 2 ? [120, 140, 200] : [226, 222, 200]; b.push([x, 0, z, x + 5, 0, z + 3, c], [x + 6, 0, z, x + 8, 0, z, c], [x + 6, 0, z + 2, x + 8, 0, z + 2, c], [x + 6, 0, z + 3, x + 7, 0, z + 3, c]); if (cond >= 4 && i === 1) b.push([x, 0, z, x + 3, 0, z + 2, P_BLD]); }
      const m = bm(28, 1, 20, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); return m; }
    case 'evacbag': { // a duffel dropped in the corridor, clothes and a toothbrush spilling out
      const C = [[60, 80, 60], [50, 60, 90], [110, 40, 40]][Math.floor(r(1) * 3)], b = [[0, 0, 0, 13, 5, 6, C], [0, 6, 1, 13, 6, 5, mul(C, 1.1)], [2, 7, 3, 11, 7, 3, [40, 40, 42]], [13, 0, 1, 13, 4, 5, [170, 170, 166]], [14, 0, 0, 20, 1, 6, [170, 150, 120]], [15, 0, 7, 22, 0, 10, [90, 110, 160]], [21, 0, 3, 24, 0, 3, [200, 70, 70]]];
      const m = bm(25, 8, 11, b, { rust: 0, dirtY: 2 }); m.scale.setScalar(.5); return m; }
    case 'wchairtip': { // a wheelchair tipped on its side in the corridor, one wheel buckled
      const FR = [170, 172, 170], SE = [50, 54, 60], b = []; for (let a = 0; a < 40; a++) { const x = Math.round(9 + Math.cos(a / 40 * 6.28) * 8), y = Math.round(9 + Math.sin(a / 40 * 6.28) * (a > 20 && a < 28 ? 6 : 8)); b.push([x, y, 0, x, y, 0, [50, 50, 52]], [x, y, 12, x, y, 12, [50, 50, 52]]); }
      b.push([9, 9, 0, 9, 9, 12, FR], [4, 2, 1, 20, 3, 11, FR], [12, 4, 2, 20, 12, 3, SE], [12, 4, 3, 13, 12, 10, SE], [20, 4, 2, 21, 16, 3, FR], [20, 4, 10, 21, 16, 11, FR], [21, 15, 2, 27, 15, 3, [40, 40, 42]], [22, 2, 4, 25, 3, 8, FR]);
      const m = bm(28, 18, 13, b, { rust: .4, dirtY: 2 }); m.scale.setScalar(.6); return m; }
    case 'lifttiles': { // vinyl floor tiles lifting at the corners, two missing to the concrete, one flipped
      const V = [190, 186, 172], b = [[0, 0, 0, 15, 0, 15, [120, 118, 112]]];
      for (const [x, z, curl] of [[0, 0, 0], [8, 0, 1], [0, 8, 2]]) { b.push([x, 1, z, x + 7, 1, z + 7, (x + z) % 16 ? V : mul(V, .95)]); if (curl === 1) b.push([x + 6, 2, z, x + 7, 2, z + 7, V], [x + 7, 3, z, x + 7, 3, z + 7, V]); if (curl === 2) b.push([x, 2, z + 7, x + 7, 2, z + 7, V]); }
      b.push([9, 1, 9, 14, 1, 14, [100, 96, 88]], [17, 0, 4, 23, 1, 10, mul(V, .9)]); return bm(24, 4, 16, b, { rust: 0, dirtY: 0 }); }
    case 'deadscreen': { // a cracked monitor or wall TV; atmos.js lays a flickering, rolling static over the screen
      if (lk === 1) { const b = [[0, 0, 0, 23, 13, 1, [24, 24, 26]], [1, 1, 2, 22, 12, 2, [16, 18, 20]], [9, -1, 0, 14, 0, 1, [40, 40, 42]]]; const m = bm(24, 15, 3, b.map(q => [q[0], q[1] + 1, q[2], q[3], q[4] + 1, q[5], q[6]]), { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); return m; }
      const b = [[0, 3, 2, 13, 12, 3, [34, 34, 36]], [1, 4, 4, 12, 11, 4, [16, 18, 20]], [5, 0, 1, 8, 2, 5, [40, 40, 42]], [6, 2, 3, 7, 3, 3, [40, 40, 42]]]; const m = bm(14, 13, 6, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); return m; }
    case 'pigeons': case 'rats': { // a few birds pecking or rats nosing about; each one is its own child so atmos.js can scatter them
      const g = new THREE.Group(), n = type === 'pigeons' ? 4 : 3;
      for (let i = 0; i < n; i++) { let m;
        if (type === 'pigeons') { const G1 = [[120, 124, 134], [96, 100, 108], [150, 150, 156]][i % 3], b = [[0, 1, 1, 7, 4, 4, G1], [2, 5, 1, 7, 5, 4, mul(G1, .9)], [6, 4, 2, 8, 7, 3, mul(G1, .85)], [7, 5, 1, 7, 5, 1, [90, 130, 110]], [7, 5, 4, 7, 5, 4, [120, 90, 140]], [9, 6, 2, 9, 6, 3, [200, 180, 150]], [8, 7, 2, 8, 7, 2, [200, 100, 40]], [8, 7, 3, 8, 7, 3, [200, 100, 40]],
            [-2, 2, 2, 0, 3, 3, mul(G1, .7)], [3, 0, 2, 3, 0, 2, [200, 110, 110]], [3, 0, 3, 3, 0, 3, [200, 110, 110]], [1, 3, 0, 5, 4, 0, mul(G1, .75)], [1, 3, 5, 5, 4, 5, mul(G1, .75)]]; m = bm(12, 8, 6, b.map(q => [q[0] + 2, q[1], q[2], q[3] + 2, q[4], q[5], q[6]]), { rust: 0, dirtY: 0 }); }
        else { const RC = [[90, 80, 72], [70, 64, 58], [110, 96, 84]][i % 3], b = [[0, 0, 1, 6, 2, 3, RC], [6, 0, 1, 8, 1, 3, mul(RC, 1.1)], [9, 0, 2, 9, 0, 2, [210, 150, 150]], [5, 2, 1, 5, 2, 1, [150, 110, 110]], [5, 2, 3, 5, 2, 3, [150, 110, 110]], [7, 1, 1, 7, 1, 1, [10, 10, 10]], [7, 1, 3, 7, 1, 3, [10, 10, 10]]];
          for (let k = 0; k < 7; k++) b.push([-1 - k, 0, 2 + (k > 3 ? 1 : 0), -1 - k, 0, 2 + (k > 3 ? 1 : 0), [180, 140, 140]]); m = bm(18, 3, 5, b.map(q => [q[0] + 8, q[1], q[2], q[3] + 8, q[4], q[5], q[6]]), { rust: 0, dirtY: 0 }); }
        const w = new THREE.Group(); m.scale.setScalar(.5); m.position.set(-.18, 0, -.08); w.add(m); w.position.set((r(i) - .5) * 1.4, 0, (r(i + 9) - .5) * 1.4); w.rotation.y = r(i + 20) * 6.28; w.userData.home = w.position.clone(); g.add(w); }
      return g; }
    case 'mist': { const g = new THREE.Group(); const m = bm(16, 1, 16, [[0, 0, 0, 15, 0, 15, [190, 196, 200]]], { rust: 0, dirtY: 0 }); m.scale.set(.25, .25, .25); g.add(m); return g; } // studio icon only; atmos.js draws the real mist
    case 'mood': { const MC = [[120, 170, 220], [190, 200, 90], [230, 160, 90], [140, 140, 140]][lk] || [200, 200, 200]; return bm(4, 12, 4, [[1, 0, 1, 2, 9, 2, [60, 60, 62]], [0, 9, 0, 3, 11, 3, MC]], { rust: 0, dirtY: 0 }); }
    // ---- batch A (2026-12-08): apocalypse looks first; clean versions come later with repairs ----
    case 'cguard': { // L-shaped corner guard: the wall corner sits in the empty quadrant at the model's centre; stainless or vinyl
      const C = lk ? [192, 180, 150] : [172, 174, 170], b = [[0, 0, 6, 6, 37, 6, C], [6, 0, 0, 6, 37, 6, C], [0, 37, 6, 6, 37, 6, mul(C, 1.1)], [6, 37, 0, 6, 37, 6, mul(C, 1.1)]];
      for (const y of [4, 33]) b.push([2, y, 6, 2, y, 6, P_DK], [6, y, 2, 6, y, 2, P_DK]); // screw heads
      if (cond >= 3) b.push([0, 12, 6, 2, 15, 6, mul(C, .7)], [6, 20, 3, 6, 22, 5, mul(C, .72)]); // dents and scuffs
      if (cond >= 4) b.push([0, 0, 6, 4, 9, 6, null], [6, 26, 0, 6, 37, 2, null]); // torn off at the foot, top corner ripped
      const m = bm(13, 38, 13, b, { rust: .35, dirtY: 4 }); m.scale.setScalar(.5); return m; }
    case 'bumper': { // 2 m crash rail: aluminium retainer, vinyl cover with end returns; torn = cover ripped off and hanging
      const C = lk === 1 ? [140, 142, 138] : [186, 168, 132], AL = [150, 152, 150], b = [[0, 1, 0, 31, 4, 0, AL]];
      const torn = lk === 2 || cond >= 4, x1 = torn ? 13 : 31; b.push([0, 1, 1, x1, 4, 1, C], [0, 4, 1, x1, 4, 1, mul(C, 1.1)], [0, 1, 1, x1, 1, 1, mul(C, .8)], [0, 1, 0, 0, 4, 1, C]); if (!torn) b.push([31, 1, 0, 31, 4, 1, C]);
      for (const x of [2, 10, 18, 26]) b.push([x, 2, 0, x, 3, 0, P_DK]);
      if (torn) for (let i = 0; i < 7; i++) b.push([14 + i, Math.max(0, 1 - Math.floor(i / 3)), 1, 14 + i, 4 - Math.floor(i / 2), 1, mul(C, .9 - i * .02)]);
      if (cond >= 3) for (let i = 0; i < 4; i++) { const x = 1 + Math.floor(r(i) * Math.max(1, x1 - 3)); b.push([x, 2, 1, x + 1, 2, 1, mul(C, .55)]); }
      return bm(32, 5, 2, b, { rust: .2, dirtY: 2 }); }
    case 'threshold': { // ribbed aluminium threshold strip (1 m); wrecked = one end kicked up
      const AL = [182, 182, 174], b = [[0, 0, 0, 63, 0, 3, mul(AL, .88)]]; for (let x = 1; x < 63; x += 2) b.push([x, 1, 1, x, 1, 2, AL]);
      if (cond >= 4) { b.push([56, 0, 0, 63, 0, 3, null]); for (let x = 56; x < 64; x++) b.push([x, 1 + Math.floor((x - 56) / 2), 0, x, 1 + Math.floor((x - 56) / 2), 3, AL]); }
      const m = bm(64, 6, 4, b, { rust: .2, dirtY: 0 }); m.scale.setScalar(.5); return m; }
    case 'sprinkler': { // pendant sprinkler head with escutcheon; damaged = green corrosion, wrecked = bulb burst, deflector snapped
      const BR = cond >= 3 ? [120, 128, 96] : [176, 146, 76], CH = [190, 190, 186], b = [[0, 5, 0, 5, 5, 5, CH], [1, 5, 1, 4, 5, 4, mul(CH, 1.06)], [2, 3, 2, 3, 4, 3, BR], [1, 1, 2, 1, 3, 3, BR], [4, 1, 2, 4, 3, 3, BR], [1, 0, 1, 4, 0, 4, BR]];
      if (cond < 4) b.push([2, 1, 2, 3, 2, 3, [200, 40, 30], 1]); else b.push([3, 0, 1, 4, 0, 4, null], [2, 1, 2, 2, 1, 2, [210, 220, 220]]);
      if (cond >= 3) b.push([0, 5, 4, 1, 5, 5, [130, 86, 50]]); const m = bm(6, 6, 6, b, { rust: .5, dirtY: 0 }); m.scale.setScalar(.5); return m; }
    case 'smokedet': { // ceiling smoke detector; damaged = nicotine yellow, wrecked = cover off, hanging by its wires
      const C = cond >= 3 ? [204, 190, 150] : [222, 218, 206], b = [];
      for (let x = 0; x < 10; x++) for (let z = 0; z < 10; z++) { const d = Math.hypot(x - 4.5, z - 4.5); if (d < 4.9) b.push([x, 2, z, x, 2, z, mul(C, .94)]); if (cond < 4 && d < 4.1) b.push([x, 1, z, x, 1, z, d > 3.2 && (x + z) % 2 ? mul(C, .7) : C]); if (cond < 4 && d < 2.6) b.push([x, 0, z, x, 0, z, mul(C, 1.04)]); }
      if (cond < 4) b.push([7, 1, 4, 7, 1, 4, [60, 20, 18]]); else b.push([3, 1, 3, 6, 1, 6, [60, 120, 70]], [4, 0, 4, 4, 1, 4, [200, 40, 30]], [5, 0, 5, 5, 1, 5, [30, 30, 30]]);
      const m = bm(10, 3, 10, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); if (cond >= 4) { const g = new THREE.Group(), w = bm(1, 10, 1, [[0, 0, 0, 0, 9, 0, [200, 40, 30]]], { rust: 0 }); w.scale.setScalar(.5); w.position.set(.03, -.16, 0); m.rotation.x = 1.25; m.position.set(0, -.2, -.05); g.add(m, w); return g; } return m; }
    case 'accesspanel': { // 60 cm ceiling access hatch; open = door hanging on its hinge, cables trailing out of the dark
      const C = [214, 212, 204], b = [[0, 1, 0, 9, 1, 9, C], [1, 1, 1, 8, 1, 8, lk ? [16, 16, 16] : mul(C, .95)]]; if (!lk) b.push([7, 0, 4, 7, 0, 5, P_DK]); else if (cond >= 3) b.push([4, 0, 4, 4, 0, 4, [40, 40, 40]]);
      const m = bm(10, 2, 10, b, { rust: .3, dirtY: 0 }); if (!lk) return m; const g = new THREE.Group(); g.add(m);
      const door = bm(8, 1, 8, [[0, 0, 0, 7, 0, 7, mul(C, .95)], [6, 0, 3, 6, 0, 4, P_DK]], { rust: .3 }), piv = new THREE.Group(); piv.position.set(-4 / 16, 1 / 16, 0); door.position.x = 4 / 16; piv.add(door); piv.rotation.z = -1.35; g.add(piv);
      const cab = bm(3, 14, 3, [[1, 0, 1, 1, 13, 1, [36, 36, 36]], [2, 4, 1, 2, 13, 1, [150, 40, 30]], [0, 7, 2, 0, 13, 2, [210, 200, 60]]], { rust: 0 }); cab.position.set(.08, -12 / 16, .06); g.add(cab); return g; }
    case 'vase': { // empty glass vase, dusty, a dried water line inside; wrecked = tipped over and cracked
      const G = [150, 170, 166], b = [], rad = y => y < 2 ? 2.6 : y < 10 ? 3.4 : y < 13 ? 2.1 : 2.7;
      for (let y = 0; y < 15; y++) for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) { const d = Math.hypot(x - 3.5, z - 3.5); if (d < rad(y) && (y === 0 || d > rad(y) - 1.1)) b.push([x, y, z, x, y, z, y === 4 ? [170, 160, 126] : G, y === 4 ? 0 : 1]); }
      const m = bm(8, 15, 8, b, { rust: 0, dirtY: 0 }); m.scale.setScalar(.5); if (cond >= 4) { const g = new THREE.Group(); m.rotation.z = Math.PI / 2; m.position.y = .11; g.add(m); return g; } return m; }
    case 'bpcuff': { // wall blood-pressure gauge: dial, cuff basket, coiled hose; damaged = cracked dial, wrecked = cuff dragged out and hanging
      const W = [222, 218, 206], CUFF = [70, 96, 140], b = [[1, 14, 0, 10, 23, 0, [150, 150, 146]], [1, 6, 0, 10, 12, 4, [128, 132, 134]], [2, 7, 1, 9, 12, 3, null]];
      for (let x = 1; x < 11; x++) for (let y = 14; y < 24; y++) { const d = Math.hypot(x - 5.5, y - 18.5); if (d < 4.6) b.push([x, y, 1, x, y, 2, d > 3.8 ? [186, 188, 186] : W]); if (d > 3.3 && d < 3.9 && y > 16) b.push([x, y, 3, x, y, 3, [96, 96, 96]]); }
      b.push([5, 18, 3, 5, 18, 3, [30, 30, 30]], [4, 17, 3, 4, 17, 3, [30, 30, 30]], [3, 16, 3, 3, 16, 3, [30, 30, 30]], [8, 21, 3, 9, 21, 3, [170, 40, 30]]); // needle resting at zero, red zone at the top of the scale
      if (cond >= 3) b.push([3, 16, 3, 3, 20, 3, [196, 206, 206]], [4, 20, 3, 6, 20, 3, [196, 206, 206]]);
      b.push([5, 12, 2, 6, 13, 3, [30, 30, 30]], [6, 10, 3, 6, 13, 3, [30, 30, 30]]);
      if (cond < 4) b.push([2, 9, 1, 9, 12, 3, CUFF], [3, 12, 2, 8, 12, 2, mul(CUFF, .8)]); else b.push([2, 9, 1, 9, 10, 3, CUFF], [3, 0, 4, 6, 9, 4, CUFF], [4, 0, 4, 5, 0, 4, [190, 190, 186]], [3, 2, 4, 3, 7, 4, mul(CUFF, .7)]);
      const m = bm(12, 24, 5, b, { rust: .2, dirtY: 3 }); m.scale.setScalar(.5); return m; }
    case 'examlight': { // wall exam light: plate, two arm sections, round head; wrecked = arm sagging, lens smashed
      const C = [214, 212, 204], AR = [180, 182, 180], drop = cond >= 4, b = [[0, 6, 0, 3, 12, 0, C], [1, 9, 1, 2, 10, 9, AR], [1, 9, 9, 2, 11, 10, P_DK]];
      if (!drop) b.push([1, 6, 10, 2, 10, 11, AR], [0, 2, 10, 3, 5, 13, C], [1, 2, 13, 2, 3, 14, C], [1, 2, 11, 2, 2, 12, [230, 226, 200], 1]);
      else b.push([1, 3, 10, 2, 10, 10, AR], [0, 0, 9, 3, 2, 12, C], [1, 0, 10, 2, 0, 11, [40, 40, 40]]);
      return bm(4, 13, 15, b, { rust: .25, dirtY: 2 }); }
    case 'sheet': { // hospital sheet: laid flat and rumpled / folded stack / crumpled heap / pulled half off the edge
      const S = [214, 210, 196], ST2 = [120, 150, 170], st = cond >= 3 ? [170, 150, 96] : null, b = [];
      if (lk === 0 || lk === 3) { const w = lk === 3 ? 15 : 29; for (let x = 0; x <= w; x++) for (let z = 0; z < 15; z++) { const bump = (Math.sin(x * .7 + z * .3) + Math.sin(z * 1.1 - x * .2)) > 1.3 ? 1 : 0; b.push([x, 11, z, x, 11 + bump, z, z === 1 ? ST2 : (x + z) % 7 === 0 ? mul(S, .93) : S]); }
        if (lk === 0) for (let x = 0; x < 30; x++) b.push([x, 7 + (x % 5 === 0 ? 1 : 0), -0, x, 10, 0, mul(S, .9)], [x, 8, 14, x, 10, 14, mul(S, .9)]);
        else for (let z = 0; z < 15; z++) for (let y = 0; y < 11; y++) b.push([16 + Math.floor(y / 4) * 0 + (y < 3 ? 1 + ((z + y) % 3 === 0 ? 1 : 0) : 0), y, z, 16 + (y < 3 ? 1 : 0), y, z, (z + y) % 6 === 0 ? mul(S, .88) : S]);
        if (st) b.push([8, 12, 5, 12, 12, 9, st]); if (cond >= 4) b.push([18, 12, 4, 21, 12, 7, P_BLD], [lk === 3 ? 16 : 20, lk === 3 ? 3 : 12, 8, lk === 3 ? 16 : 21, lk === 3 ? 6 : 12, 10, P_BLD]);
        const m = bm(lk === 3 ? 18 : 30, 13, 15, b, { rust: 0, dirtY: 0 }), g = new THREE.Group(); m.position.y = -11 / 16; g.add(m); return g; }
      if (lk === 1) { const C = [S, mul(S, .97), [184, 204, 200]]; for (let i = 0; i < 3; i++) b.push([i % 2, i, i % 2, 9 + i % 2, i, 6 + i % 2, C[i]], [i % 2, i, 3 + i % 2, 9 + i % 2, i, 3 + i % 2, mul(C[i], .9)]); return bm(11, 3, 8, b, { rust: 0 }); }
      for (let i = 0; i < 14; i++) { const x = Math.floor(r(i) * 9), z = Math.floor(r(i + 20) * 9), h = Math.floor(r(i + 40) * 4); b.push([x, 0, z, x + 3, h, z + 3, i % 4 ? S : mul(S, .9)]); }
      if (st) b.push([4, 3, 4, 6, 3, 6, st]); return bm(12, 5, 12, b, { rust: 0, dirtY: 1 }); }
    case 'pillow': { // pillow: plain / stained / torn open with stuffing
      const S = [218, 214, 200], b = [[0, 0, 0, 9, 1, 6, S], [1, 2, 1, 8, 2, 5, mul(S, 1.03)], [0, 0, 0, 0, 1, 0, null], [9, 0, 0, 9, 1, 0, null], [0, 0, 6, 0, 1, 6, null], [9, 0, 6, 9, 1, 6, null]];
      if (lk === 1 || cond >= 3) b.push([3, 2, 2, 6, 2, 4, [180, 160, 110]]); if (lk === 1 && cond >= 4) b.push([6, 2, 3, 7, 2, 4, P_BLD]);
      if (lk === 2) { b.push([2, 2, 3, 7, 2, 3, null]); for (const [x, z] of [[2, 3], [4, 3], [6, 3], [8, 1]]) b.push([x, 3, z, x + 1, 3, z, [236, 234, 226]]); }
      return bm(10, 4, 7, b, { rust: 0, dirtY: 0 }); }
    case 'grabrail': { // stainless grab rail: straight 60 cm / L-shaped / fold-up (up) / fold-up (down); wrecked = hanging off one screw
      const CH = [186, 188, 186], b = [], fl = (x, y) => b.push([x - 1, y - 1, 0, x + 1, y + 1, 0, mul(CH, .9)], [x, y, 1, x, y, 1, CH]);
      let nx = 20, ny = 3, nz = 3;
      if (lk === 0) { fl(1, 1); fl(18, 1); b.push([1, 1, 2, 18, 1, 2, CH]); }
      else if (lk === 1) { fl(1, 1); fl(18, 19); b.push([1, 1, 2, 18, 1, 2, CH], [18, 1, 2, 18, 19, 2, CH]); ny = 21; }
      else if (lk === 2) { b.push([0, 0, 0, 5, 6, 0, mul(CH, .9)], [2, 2, 1, 3, 4, 1, P_DK], [1, 4, 1, 1, 26, 1, CH], [4, 4, 1, 4, 26, 1, CH], [1, 26, 1, 4, 26, 1, CH]); nx = 6; ny = 27; nz = 2; }
      else { b.push([0, 0, 0, 5, 6, 0, mul(CH, .9)], [2, 2, 1, 3, 4, 1, P_DK], [1, 3, 1, 1, 3, 24, CH], [4, 3, 1, 4, 3, 24, CH], [1, 3, 24, 4, 3, 24, CH], [2, 3, 14, 3, 3, 14, CH]); nx = 6; ny = 7; nz = 25; }
      const m = bm(nx, ny, nz, b, { rust: cond >= 3 ? .55 : .25, dirtY: 1 }); m.scale.setScalar(.5); if (cond >= 4 && lk < 2) { const g = new THREE.Group(); m.rotation.z = -.55; m.position.set(.06, -.12, 0); g.add(m); return g; } return m; }
    case 'showerseat': { // wall-hung fold-down shower seat: white slats on a steel frame; mould at damaged, hanging off a hinge when wrecked
      const SL = cond >= 3 ? [204, 200, 186] : [222, 220, 212], FR = [176, 178, 176], b = [[0, 6, 0, 9, 8, 0, FR]], up = lk === 1;
      if (!up) { b.push([0, 7, 1, 0, 7, 8, FR], [9, 7, 1, 9, 7, 8, FR]); for (let z = 1; z < 9; z += 2) b.push([1, 7, z, 8, 7, z, SL]); for (let k = 0; k < 5; k++) b.push([0, 6 - k, 1 + Math.floor(k * 1.4), 0, 6 - k, 1 + Math.floor(k * 1.4), FR], [9, 6 - k, 1 + Math.floor(k * 1.4), 9, 6 - k, 1 + Math.floor(k * 1.4), FR]); }
      else { b.push([0, 7, 1, 0, 15, 1, FR], [9, 7, 1, 9, 15, 1, FR]); for (let y = 8; y < 16; y += 2) b.push([1, y, 1, 8, y, 1, SL]); }
      if (cond >= 3) for (let i = 0; i < 5; i++) { const x = 1 + Math.floor(r(i) * 8), z = 1 + Math.floor(r(i + 9) * 7) * (up ? 0 : 1); b.push(up ? [x, 8 + Math.floor(r(i + 3) * 7), 1, x, 8 + Math.floor(r(i + 3) * 7), 1, [60, 70, 56]] : [x, 7, z, x, 7, z, [60, 70, 56]]); }
      const m = bm(10, 16, 9, b, { rust: .4, dirtY: 3 }); if (cond >= 4 && !up) { const g = new THREE.Group(); m.rotation.z = .5; m.position.y = -.14; g.add(m); return g; } return m; }
    case 'handshower': { // slide bar, hand shower on its holder, hose and mixer valve; wrecked = head torn off its holder, dangling
      const CH = [190, 192, 190], HO = [150, 152, 150], drop = cond >= 4, b = [[3, 10, 1, 3, 42, 1, CH], [2, 10, 0, 4, 11, 1, CH], [2, 41, 0, 4, 42, 1, CH], [2, 32, 1, 4, 34, 2, CH], [1, 1, 0, 5, 5, 1, CH], [2, 2, 2, 4, 4, 2, mul(CH, 1.05)], [5, 3, 2, 8, 3, 3, CH]];
      if (!drop) { b.push([2, 33, 3, 4, 38, 3, CH], [1, 38, 3, 5, 41, 4, CH], [2, 38, 5, 4, 40, 5, [110, 112, 110]]); for (let y = 6; y < 33; y++) b.push([6 - (y < 12 ? Math.floor((12 - y) / 2) : 0), y, 2, 6 - (y < 12 ? Math.floor((12 - y) / 2) : 0), y, 2, HO]); b.push([3, 6, 2, 6, 6, 2, HO]); }
      else { for (let y = 3; y < 6; y++) b.push([3, y, 3, 3, y, 3, HO]); b.push([2, 0, 3, 4, 2, 4, CH], [1, 0, 5, 5, 1, 5, CH]); if (cond >= 4) b.push([2, 2, 1, 4, 4, 2, [140, 90, 52]]); }
      const m = bm(10, 44, 6, b, { rust: .45, dirtY: 4 }); m.scale.setScalar(.5); return m; }
    case 'showercurtain': { // vinyl shower curtain on a rod: closed / pushed open / torn down (hanging off two rings, the rest in a heap)
      const V = [208, 208, 198], b = [[0, 33, 1, 15, 33, 1, [176, 178, 176]], [0, 34, 1, 0, 34, 1, [176, 178, 176]], [15, 34, 1, 15, 34, 1, [176, 178, 176]]];
      if (lk === 2) { for (let x = 0; x < 4; x++) b.push([x, 32, 1, x, 32, 1, [150, 150, 146]], [x, 18 + x * 2, x % 2 ? 0 : 2, x, 31, x % 2 ? 0 : 2, x % 2 ? mul(V, .9) : V]); for (let i = 0; i < 10; i++) { const x = 2 + Math.floor(r(i) * 11), z = Math.floor(r(i + 9) * 4); b.push([x, 0, z, x + 2, Math.floor(r(i + 5) * 3), z, i % 3 ? V : mul(V, .88)]); } }
      else { const x1 = lk === 1 ? 4 : 15; for (let x = 0; x <= x1; x++) { const z = lk === 1 ? (x % 2 ? 0 : 3) : (x % 4 < 2 ? 1 : 2); b.push([x, 32, 1, x, 32, 1, [150, 150, 146]], [x, 2, z, x, 31, z, (x % 3 === 0 ? mul(V, .9) : V)]); for (let y = 2; y < 9; y++) if (h3(seed, x * 40 + y, 5) < .55 - (y - 2) * .07) b.push([x, y, z, x, y, z, [74, 82, 62]]); if (x % 3 === 1) b.push([x, 9 + (x % 7), z, x, 9 + (x % 7), z, [180, 170, 130]]); } }
      return bm(16, 35, 4, b, { rust: .2, dirtY: 4 }); }
    case 'xray': { // wall lightbox with two films clipped on (a chest and a skull); power's out so it's dark unless repaired
      const lit = cond <= 1, b = [[0, 0, 0, 19, 13, 1, [190, 188, 180]], [1, 1, 2, 18, 12, 2, lit ? [226, 232, 236] : [150, 156, 160], lit ? 2 : 0]];
      const film = (x0, skull) => { b.push([x0, 2, 3, x0 + 7, 11, 3, [24, 28, 32]]); if (skull) { for (let y = 4; y <= 9; y++) for (let x = x0 + 1; x <= x0 + 6; x++) if (Math.hypot(x - x0 - 3.5, y - 6.8) < 2.9) b.push([x, y, 3, x, y, 3, [170, 176, 180]]); b.push([x0 + 2, 6, 3, x0 + 2, 6, 3, [24, 28, 32]], [x0 + 5, 6, 3, x0 + 5, 6, 3, [24, 28, 32]], [x0 + 3, 3, 3, x0 + 4, 4, 3, [150, 156, 160]]); }
        else { b.push([x0 + 3, 3, 3, x0 + 4, 10, 3, [150, 156, 160]]); for (let y = 4; y <= 9; y += 1) b.push([x0 + 1, y, 3, x0 + 2, y, 3, y % 2 ? [120, 126, 130] : [24, 28, 32]], [x0 + 5, y, 3, x0 + 6, y, 3, y % 2 ? [120, 126, 130] : [24, 28, 32]]); }
        b.push([x0 + 3, 11, 3, x0 + 4, 12, 4, [150, 150, 146]]); };
      film(2, false); if (r(1) < .7 || cond < 3) film(10, true); if (cond >= 4) b.push([10, 2, 3, 17, 7, 3, null], [3, 1, 2, 6, 4, 2, null]); return bm(20, 14, 5, b, { rust: .2 }); }
    case 'instrack': { // wall rail with hanging hooks: a saw, shears, forceps, a mallet and an apron
      const b = [[0, 10, 0, 23, 11, 1, ST]], T = [[2, [150, 152, 150], 4], [6, [170, 172, 170], 5], [10, [120, 90, 60], 4], [14, [176, 178, 176], 6], [19, [200, 196, 180], 8]];
      for (const [x, c, l] of T) { if (cond >= 4 && r(x) < .45) continue; b.push([x, 9, 1, x, 9, 2, [60, 60, 62]], [x, 9 - l, 2, x + (l > 6 ? 3 : 1), 8, 2, c]); } return bm(24, 12, 3, b, { rust: .5 }); }
    case 'soap': { const b = [[0, 0, 0, 4, 7, 2, [222, 222, 216]], [1, 1, 3, 3, 5, 3, cond >= 3 ? [120, 130, 120] : [170, 210, 190]], [1, 0, 2, 3, 0, 3, [190, 190, 184]], [2, -1, 3, 2, 0, 3, [210, 210, 204]]];
      if (cond >= 4) b.push([1, 4, 3, 3, 7, 3, null]); return bm(5, 8, 4, b.map(q => [q[0], q[1] + 1, ...q.slice(2)]), { rust: 0, dirtY: 2 }); }
    case 'crt': { // beige CRT monitor with a deep back, on a desk; damaged = cracked, wrecked = screen kicked in
      const b = [[0, 0, 2, 11, 1, 9, BEIGE], [1, 2, 0, 10, 10, 2, BEIGE], [2, 3, 3, 9, 9, 11, mul(BEIGE, .94)], [3, 4, 12, 8, 8, 13, mul(BEIGE, .9)], [2, 3, 0, 9, 9, 0, [26, 30, 30]], [9, 1, 0, 9, 1, 0, [60, 160, 80]], [0, 2, 0, 0, 10, 2, mul(BEIGE, .85)], [11, 2, 0, 11, 10, 2, mul(BEIGE, .85)], [0, 10, 0, 11, 10, 2, mul(BEIGE, .9)]];
      if (cond >= 3) b.push([4, 5, 0, 4, 8, 0, [140, 150, 150]], [5, 6, 0, 7, 6, 0, [140, 150, 150]]); if (cond >= 4) b.push([3, 4, 0, 8, 8, 1, null], [4, 5, 2, 7, 7, 2, [20, 20, 20]]); return bm(12, 11, 14, b.map(q => [q[0], q[1], 13 - q[5], q[3], q[4], 13 - q[2], ...q.slice(6)]), { rust: 0 }); }
    case 'archive': { // a stack of archive boxes with handholds and scrawled labels, one slumped and split
      const K = [184, 156, 112], b = [], box = (x, y, z, w2, h2, d2, sag) => { b.push([x, y, z, x + w2, y + h2, z + d2, K], [x, y + h2, z, x + w2, y + h2, z + d2, mul(K, .92)], [x + 2, y + h2 - 2, z - 0, x + 4, y + h2 - 1, z, [60, 48, 36]], [x + w2 - 5, y + 2, z, x + w2 - 2, y + 4, z, [230, 226, 214]], [x + w2 - 4, y + 3, z, x + w2 - 3, y + 3, z, [40, 40, 60]]); if (sag) b.push([x + 1, y + h2, z + 1, x + w2 - 1, y + h2, z + d2 - 1, mul(K, .7)]); };
      box(0, 0, 0, 10, 7, 7, false); box(11, 0, 0, 10, 7, 7, cond >= 3); box(0, 8, 0, 10, 7, 7, false); if (r(2) < .6) box(5, 16, 1, 10, 7, 7, cond >= 4); if (cond >= 4) b.push([16, 0, 8, 20, 0, 12, [230, 226, 214]], [12, 0, 9, 14, 0, 13, [220, 214, 196]]); const m = bm(22, 24, 14, b, { rust: 0, dirtY: 3 }); m.scale.setScalar(.62); return m; }
    case 'aed': { const G2 = [40, 150, 80], b = [[0, 0, 0, 9, 11, 2, [226, 224, 218]], [1, 1, 3, 8, 10, 3, [120, 150, 140], 1], [2, 2, 2, 7, 7, 2, G2], [3, 4, 2, 6, 5, 2, [230, 230, 224]], [4, 3, 2, 5, 6, 2, [230, 230, 224]], [1, 9, 3, 8, 10, 3, [30, 120, 60]], [7, 5, 3, 7, 6, 4, [150, 150, 146]]];
      if (cond >= 3) b.push([2, 2, 2, 7, 7, 2, [40, 42, 40]]); if (cond >= 4) b.push([1, 1, 3, 8, 10, 3, null]); return bm(10, 12, 5, b, { rust: 0 }); }
    case 'ctrack': { // ceiling curtain track (2 m) with gliders; damaged = the curtain hangs from half of it, wrecked = track bent down
      const b = [[0, 3, 0, 31, 4, 1, [200, 200, 196]]]; for (let x = 2; x < 31; x += 3) b.push([x, 2, 0, x, 2, 1, [150, 150, 146]]); if (cond >= 3) { const C = [132, 170, 150]; for (let x = 1; x < 14; x++) b.push([x, -22, 0, x, 1, 0, x % 2 ? C : mul(C, .86)]); }
      const m = bm(32, 27, 2, b.map(q => [q[0], q[1] + 22, ...q.slice(2)]), { rust: .1 }); m.position.y = -27 / 16; if (cond >= 4) { const g = new THREE.Group(); const piv = new THREE.Group(); piv.position.x = -1; m.position.x = 1; piv.add(m); piv.rotation.z = .3; g.add(piv); return g; } return m; }
    case 'cctv': { // security camera on a wall arm, aimed down; wrecked = hanging by its cable, lens smashed
      const b = [[0, 0, 0, 3, 4, 0, [196, 194, 186]], [1, 2, 1, 2, 3, 4, [160, 160, 156]], [0, 1, 5, 3, 4, 12, [214, 212, 204]], [0, 4, 4, 3, 4, 13, [180, 178, 172]], [1, 2, 13, 2, 3, 13, cond >= 4 ? [60, 60, 60] : [20, 20, 26]], [3, 3, 6, 3, 3, 6, cond >= 3 ? [40, 40, 40] : [200, 30, 20], cond >= 3 ? 0 : 2]];
      const m = bm(4, 5, 14, b, { rust: .3 }); if (cond >= 4) { m.rotation.x = 1.1; m.position.y = -.25; } else m.rotation.x = .3; return m; }
    case 'cctvmon': { // security desk monitor bank: 2 x 2 small CRTs on a steel shelf, all dead
      const b = [[0, 0, 0, 23, 1, 9, [80, 82, 82]], [0, 13, 0, 23, 13, 9, [80, 82, 82]], [0, 0, 0, 0, 25, 1, [80, 82, 82]], [23, 0, 0, 23, 25, 1, [80, 82, 82]]];
      for (const [x, y] of [[1, 2], [12, 2], [1, 14], [12, 14]]) { b.push([x, y, 0, x + 10, y + 9, 8, [52, 54, 54]], [x + 1, y + 1, 9, x + 9, y + 8, 9, [20, 24, 24]]); if (cond >= 3 && r(x + y) < .5) b.push([x + 3, y + 3, 9, x + 6, y + 5, 9, [120, 130, 130]]); }
      if (cond >= 4) b.push([12, 14, 0, 22, 23, 9, null]); const m = bm(24, 26, 10, b, { rust: .2, dirtY: 4 }); m.scale.setScalar(.55); return m; }
    case 'generator': { // portable diesel generator on a wheeled frame: tank, engine, control panel, exhaust; wrecked = panel ripped, fuel leak
      const Y = [196, 150, 40], b = [[0, 0, 0, 1, 14, 15, P_DK], [26, 0, 0, 27, 14, 15, P_DK], [0, 14, 0, 27, 15, 1, P_DK], [0, 14, 14, 27, 15, 15, P_DK], [0, 0, 0, 27, 1, 1, P_DK], [0, 0, 14, 27, 1, 15, P_DK],
        [2, 9, 2, 25, 13, 13, Y], [3, 13, 3, 6, 14, 5, [40, 40, 40]], [2, 2, 2, 14, 8, 13, [70, 70, 72]], [15, 2, 2, 25, 8, 13, [90, 92, 90]], [16, 3, 14, 24, 7, 14, [44, 44, 46]], [17, 4, 15, 18, 5, 15, [200, 30, 20]], [20, 4, 15, 21, 5, 15, [150, 150, 146]], [23, 4, 15, 23, 6, 15, [220, 220, 210]],
        [4, 2, 1, 12, 7, 1, [56, 56, 58]], [-1, 10, 6, 0, 16, 7, [60, 60, 62]], [0, -2, 1, 2, 0, 3, [30, 30, 30]], [0, -2, 12, 2, 0, 14, [30, 30, 30]]];
      if (cond >= 4) b.push([16, 3, 14, 24, 7, 14, null], [18, 4, 15, 22, 6, 15, [190, 60, 40]], [4, 0, 16, 12, 0, 20, [40, 34, 30]]);
      const m = bm(29, 19, 21, b.map(q => [q[0] + 1, q[1] + 2, ...q.slice(2)]), { rust: cond >= 4 ? .7 : .35, dirtY: 6 }); m.scale.setScalar(.7); return m; }
    case 'wheelstop': { const C = [176, 172, 160], b = [[0, 0, 0, 27, 2, 3, C], [0, 3, 1, 27, 3, 2, mul(C, 1.05)], [6, 0, 0, 7, 3, 3, [214, 170, 40]], [20, 0, 0, 21, 3, 3, [214, 170, 40]]]; if (cond >= 3) b.push([12, 2, 0, 15, 3, 1, null]); if (cond >= 4) b.push([0, 0, 0, 4, 3, 3, null]); return bm(28, 4, 4, b, { rust: 0, dirtY: 2 }); }
    case 'psign': { // parking sign: blue P plate on a galvanised post; wrecked = bent over
      const POLE = [150, 152, 150], b = [[3, 0, 2, 4, 36, 3, POLE], [0, 36, 3, 7, 44, 3, [44, 80, 150]], [1, 37, 4, 6, 43, 4, [44, 80, 150]], [2, 38, 4, 2, 42, 4, [236, 234, 228]], [3, 42, 4, 4, 42, 4, [236, 234, 228]], [5, 40, 4, 5, 41, 4, [236, 234, 228]], [3, 40, 4, 4, 40, 4, [236, 234, 228]]];
      const m = bm(8, 45, 6, b, { rust: .4 }); if (cond >= 4) { const g = new THREE.Group(); m.rotation.z = .5; m.position.x = .4; g.add(m); return g; } return m; } }

  switch (type) {
    case 'blinds': { const S = [214, 206, 186], S2 = mul(S, .86), RAIL = [196, 190, 172], b = [[0, 19, 0, 15, 20, 1, RAIL]];
      if (lk === 0) { for (let y = 1; y < 19; y++) b.push([0, y, 0, 15, y, 0, y % 2 ? S : S2], [0, y, 1, 15, y, 1, y % 2 ? S2 : mul(S, .76)]); b.push([0, 0, 0, 15, 0, 1, RAIL]); }
      else if (lk === 1) { for (let y = 12; y < 19; y++) b.push([0, y, 0, 15, y, 1, y % 2 ? S : S2]); b.push([0, 11, 0, 15, 11, 1, RAIL]); for (const x of [3, 12]) b.push([x, 4, 1, x, 10, 1, [150, 144, 130]]); }
      else { for (let y = 1; y < 19; y++) { if (r(y) < .18) continue; for (let x = 0; x < 16; x += 2) { const sag = x < 9 ? Math.floor((9 - x) * (y / 19) * .9) : 0; b.push([x, y - sag, 0, x + 1, y - sag, 1, y % 2 ? S : S2]); } }
        for (let x = 8; x < 16; x++) b.push([x, 0, 0, x, 0, 1, RAIL]); b.push([0, 0, 1, 1, 6, 1, RAIL]); }
      for (const x of [3, 12]) b.push([x, lk === 1 ? 11 : 1, 2, x, 18, 2, [150, 144, 130]]); b.push([14, 6, 2, 14, 18, 2, [214, 210, 196]], [14, 5, 2, 14, 5, 2, [150, 144, 130]]); // ladder strings, pull cord + tassel
      return bm(16, 21, 3, b.map(q => [q[0], q[1], q[2], q[3], q[4], q[5], q[6]]), { rust: 0, dirtY: 6 }); }
    case 'poster': { const pw = 11, ph = 15, txt = HOSP_PROPS.poster.looks[lk]; const tex = signTex('pst' + lk, 176, 240, seed, Math.max(cond, 2), (c, w, h) => { c.fillStyle = '#e6dfca'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle';
        if (lk === 0) { c.fillStyle = '#2a2622'; fitText(c, 'THE HUMAN SKELETON', w - 16, 18); c.fillText('THE HUMAN SKELETON', w / 2, 14); c.strokeStyle = '#3a342c'; c.fillStyle = '#f4efe2'; c.lineWidth = 3; const X = w / 2;
          c.beginPath(); c.arc(X, 46, 13, 0, 6.28); c.fill(); c.stroke(); c.fillStyle = '#3a342c'; c.fillRect(X - 7, 43, 4, 4); c.fillRect(X + 3, 43, 4, 4); c.fillRect(X - 4, 53, 8, 2);
          c.beginPath(); c.moveTo(X, 60); c.lineTo(X, 140); c.stroke(); for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(X, 74 + i * 8, 24 - i * 1.5, 5, 0, 0, Math.PI); c.stroke(); }
          c.beginPath(); c.moveTo(X - 26, 66); c.lineTo(X + 26, 66); c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(X + s * 26, 66); c.lineTo(X + s * 34, 106); c.lineTo(X + s * 38, 140); c.stroke(); c.beginPath(); c.moveTo(X + s * 10, 148); c.lineTo(X + s * 16, 190); c.lineTo(X + s * 16, 226); c.stroke(); }
          c.beginPath(); c.ellipse(X, 146, 20, 10, 0, 0, 6.28); c.stroke(); c.fillStyle = '#2a2622'; c.font = '500 9px Oswald, sans-serif'; c.textAlign = 'left'; [['Cranium', 22], ['Ribs', 76], ['Pelvis', 146], ['Femur', 176]].forEach(([l, y]) => { c.fillText(l, 6, y); c.fillRect(34, y, X - 52, 1); }); }
        else if (lk === 1) { c.fillStyle = '#2a5a9a'; c.fillRect(0, 0, w, 46); c.fillStyle = '#f4f0e6'; fitText(c, 'WASH YOUR HANDS', w - 16, 22); c.fillText('WASH YOUR HANDS', w / 2, 24);
          for (let i = 0; i < 6; i++) { const x = 30 + (i % 2) * 88, y = 72 + Math.floor(i / 2) * 56; c.fillStyle = '#cfe0ea'; c.beginPath(); c.arc(x + 28, y + 14, 24, 0, 6.28); c.fill(); c.fillStyle = '#d8a888'; c.beginPath(); c.ellipse(x + 20, y + 14, 10, 14, -.5 + i * .3, 0, 6.28); c.fill(); c.beginPath(); c.ellipse(x + 34, y + 14, 10, 14, .5 - i * .2, 0, 6.28); c.fill(); c.fillStyle = '#2a2622'; c.font = '700 12px Oswald, sans-serif'; c.fillText(String(i + 1), x + 4, y - 4); }
          c.fillStyle = '#2a5a9a'; fitText(c, 'AT LEAST 20 SECONDS', w - 20, 16); c.fillText('AT LEAST 20 SECONDS', w / 2, h - 16); }
        else { c.fillStyle = '#b4261e'; c.fillRect(0, 0, w, 50); c.fillStyle = '#f4f0e6'; fitText(c, 'ATTENTION', w - 16, 30); c.fillText('ATTENTION', w / 2, 26); c.fillStyle = '#1c1a18';
          ['REPORT ALL', 'BITES AND', 'SCRATCHES', 'TO STAFF', 'IMMEDIATELY'].forEach((l, i) => { fitText(c, l, w - 24, 24); c.fillText(l, w / 2, 80 + i * 28); }); c.font = '500 11px Oswald, sans-serif'; c.fillText('Do not wait for symptoms.', w / 2, h - 34); c.fillText('County Health Authority', w / 2, h - 18); }
        c.fillStyle = 'rgba(120,90,40,.25)'; c.beginPath(); c.arc(w * .8, h * .75, 22, 0, 6.28); c.fill(); }); // water stain
      const g = new THREE.Group(), b = [[0, 0, 0, pw - 1, ph - 1, 0, [226, 220, 200]], [0, ph - 1, 0, 1, ph - 1, 0, [200, 196, 170]], [pw - 2, ph - 1, 0, pw - 1, ph - 1, 0, [200, 196, 170]]]; g.add(bm(pw, ph, 1, b, { rust: 0 }));
      let alphaMap = null; if (cond >= 3) { const cv = document.createElement('canvas'); cv.width = 44; cv.height = 60; const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 44, 60); c.fillStyle = '#000'; c.beginPath(); // a torn-off part with a ragged edge
        if (cond >= 4) { c.moveTo(0, 60); let x = 0, y = 14 + r(11) * 10; c.lineTo(0, y); while (x < 44) { x += 3 + r(x + 12) * 5; y += (r(x + 13) - .45) * 10; c.lineTo(x, Math.max(8, Math.min(40, y))); } c.lineTo(44, 60); }
        else { const fx = r(11) < .5; c.moveTo(fx ? 0 : 44, 60); let t = 0, x = fx ? 0 : 44, y = 30 + r(12) * 14; c.lineTo(x, y); while (t < 8) { t++; x += (fx ? 1 : -1) * (2 + r(t + 14) * 3); y += 2 + r(t + 20) * 3; c.lineTo(x, Math.min(60, y)); } }
        c.closePath(); c.fill(); alphaMap = new THREE.CanvasTexture(cv); b.length = 0; b.push([0, ph - 1, 0, 1, ph - 1, 0, [200, 196, 170]]); if (cond < 4) b.push([pw - 2, ph - 1, 0, pw - 1, ph - 1, 0, [200, 196, 170]]); g.children.length = 0; g.add(bm(pw, ph, 1, b, { rust: 0 })); }
      const face = new THREE.Mesh(new THREE.PlaneGeometry(pw / 16, ph / 16), new THREE.MeshStandardMaterial({ map: tex, roughness: .95, alphaMap, alphaTest: alphaMap ? .5 : 0, side: alphaMap ? THREE.DoubleSide : THREE.FrontSide })); face.position.set(0, ph / 32, 1 / 32 + .002); face.rotation.z = (r(3) - .5) * .05; face.receiveShadow = true; g.add(face);
      if (r(4) < .5 + cond * .1) { const curl = new THREE.Mesh(new THREE.PlaneGeometry(3 / 16, 3 / 16), new THREE.MeshStandardMaterial({ color: 0xcfc6ae, roughness: 1, side: THREE.DoubleSide })); curl.position.set((pw - 3) / 32, (ph - 1.5) / 16, 1 / 32 + .03); curl.rotation.set(-.7, .3, .785); g.add(curl); }
      return g; }
    case 'hclock': { const b = [], c0 = 5, ang = r(1) * 6.28, ang2 = r(2) * 6.28; for (let x = 0; x <= 10; x++) for (let y = 0; y <= 10; y++) { const d = Math.hypot(x - c0, y - c0); if (d > 5.4) continue; b.push([x, y, 0, x, y, 0, [40, 40, 42]]); b.push([x, y, 1, x, y, 1, d > 4.5 ? [40, 40, 42] : [232, 230, 222]]); }
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28, x = Math.round(c0 + Math.sin(a) * 4), y = Math.round(c0 + Math.cos(a) * 4); b.push([x, y, 1, x, y, 1, i % 3 ? [120, 120, 118] : [30, 30, 32]]); }
      for (let t = 0; t <= 3.2; t += .5) { const x = Math.round(c0 + Math.sin(ang) * t), y = Math.round(c0 + Math.cos(ang) * t); b.push([x, y, 1, x, y, 1, [24, 24, 26]]); } for (let t = 0; t <= 2.2; t += .5) { const x = Math.round(c0 + Math.sin(ang2) * t), y = Math.round(c0 + Math.cos(ang2) * t); b.push([x, y, 1, x, y, 1, [24, 24, 26]]); }
      b.push([c0, c0, 1, c0, c0, 1, [170, 40, 30]]); if (cond >= 3) b.push([c0 + 1, c0 - 3, 1, c0 + 3, c0 - 1, 1, [190, 196, 196], 1]);
      if (cond >= 4) { for (let i = 0; i < 9; i++) { const x = 1 + Math.floor(r(i + 30) * 9), y = 1 + Math.floor(r(i + 40) * 9); if (Math.hypot(x - c0, y - c0) < 4.4) b.push([x, y, 1, x, y, 1, i % 3 ? [70, 66, 58] : [150, 146, 130]]); } b.push([c0 - 1, 0, 1, c0 + 1, 0, 1, null]); } // face smashed, a chunk of rim gone
      const m = bm(11, 11, 2, b, { rust: .1 }); if (cond >= 4) m.rotation.z = (r(5) < .5 ? -1 : 1) * (.2 + r(6) * .3); return m; }
    case 'towelpaper': { const B0 = [204, 204, 200], b = [[0, 3, 0, 7, 11, 3, B0], [1, 8, 4, 6, 8, 4, [60, 64, 66]], [3, 10, 4, 4, 10, 4, [120, 124, 126]], [1, 3, 1, 6, 3, 2, [36, 36, 38]], [0, 11, 0, 7, 11, 3, mul(B0, .92)]];
      if (cond >= 3) b.push([1, 4, 3, 6, 10, 3, [70, 68, 62]], [1, 8, 4, 6, 10, 4, null]); // front cover gone: empty roll holder
      else if (r(1) < .7) b.push([2, 0, 2, 5, 2, 2, [232, 228, 216]], [2, 0, 1, 5, 0, 1, [232, 228, 216]]); const m = bm(8, 12, 5, b, { rust: .05 }); if (cond >= 4) m.rotation.z = .25 + r(3) * .2; return m; }
    case 'switchplate': { const b = [[0, 0, 0, 2, 3, 0, IVORY]]; if (lk === 0) b.push([1, 1, 1, 1, 2, 1, mul(IVORY, .88)]); else for (const y of lk === 1 ? [1] : [1, 2]) b.push([0, y, 1, 0, y, 1, [40, 38, 36]], [2, y, 1, 2, y, 1, [40, 38, 36]]);
      if (cond >= 4) { b.length = 0; b.push([0, 0, 0, 2, 3, 0, [46, 42, 38]], [1, 1, 1, 1, 1, 1, [190, 60, 40]], [1, 2, 1, 1, 2, 1, [200, 180, 40]], [1, 0, 1, 1, 0, 1, [40, 120, 60]]); } // plate pulled off, wires out
      return bm(3, 4, 2, b, { rust: 0, dirtY: 1 }); }
    case 'donorwall': { const WD = [110, 74, 46], b = [[0, 0, 0, 23, 15, 0, WD], [0, 15, 0, 23, 15, 0, mul(WD, .8)], [3, 13, 1, 20, 14, 1, BRASS], [5, 14, 1, 18, 14, 1, mul(BRASS, .7)]];
      for (let i = 0; i < 16; i++) { const x = 1 + (i % 4) * 6 - (i % 4 === 3 ? 0 : 0), y = 2 + Math.floor(i / 4) * 3; if (r(i + 10) < .12 + cond * .03) { b.push([x, y, 1, x + 3, y + 1, 1, mul(WD, 1.18)]); continue; } b.push([x, y, 1, x + 3, y + 1, 1, BRASS], [x + 1, y + 1, 1, x + 2, y + 1, 1, mul(BRASS, .6)]); }
      return bm(24, 16, 2, b, { rust: .2 }); }
    case 'hangvines': { const L = lk === 1 ? 20 : 40, C = lk === 2 ? [[110, 86, 52], [92, 70, 44], [130, 104, 64]] : GRN, b = [[0, L - 1, 0, 15, L - 1, 1, mul(C[0], .8)]];
      for (let s = 0; s < 9; s++) { const x = Math.floor(r(s) * 16), len = Math.floor(L * (.35 + r(s + 20) * .65)), z = r(s + 40) < .5 ? 1 : 2; for (let y = L - 1; y >= L - len; y--) { const sway = Math.round(Math.sin(y * .4 + s) * .7); b.push([Math.max(0, Math.min(15, x + sway)), y, z, Math.max(0, Math.min(15, x + sway)), y, z, C[(y + s) % C.length]]); if (r(s * 50 + y) < .35) b.push([Math.max(0, Math.min(15, x + sway + (r(y + s) < .5 ? -1 : 1))), y, z, Math.max(0, Math.min(15, x + sway + (r(y + s) < .5 ? -1 : 1))), y, 2, C[(y + s + 1) % C.length]]); } }
      const m = bm(16, L, 3, b, { rust: 0, dirtY: 0 }); m.position.y = -(L - 1) / 16; const g = new THREE.Group(); g.add(m); return g; }
    case 'scrubsink': { const b = [[0, 9, 0, 23, 15, 9, ST], [1, 10, 2, 10, 15, 8, null], [13, 10, 2, 22, 15, 8, null], [1, 10, 2, 10, 10, 8, [120, 124, 124]], [13, 10, 2, 22, 10, 8, [120, 124, 124]], [11, 11, 2, 12, 15, 8, ST],
        [0, 15, 0, 23, 24, 1, ST], [0, 24, 0, 23, 24, 2, mul(ST, .9)]];
      for (const [x, z] of [[0, 1], [22, 1], [0, 8], [22, 8]]) b.push([x, 0, z, x + 1, 8, z, mul(ST, .85)]); b.push([1, 2, 1, 22, 2, 8, mul(ST, .8)]);
      for (const x of [5, 17]) { b.push([x, 16, 2, x, 22, 2, ST], [x, 22, 2, x, 22, 5, ST], [x, 20, 5, x, 21, 5, ST], [x - 1, 4, 9, x + 1, 6, 10, [60, 62, 64]]); if (r(x) < .6) b.push([x - 2, 10, 4, x + 2, 10, 7, [130, 70, 36]]); }
      b.push([11, 18, 2, 12, 21, 3, IVORY], [11, 17, 3, 12, 17, 3, [60, 62, 64]], [5, 10, 4, 6, 10, 5, [30, 30, 30]], [17, 10, 4, 18, 10, 5, [30, 30, 30]]);
      if (cond >= 3) b.push([17, 16, 2, 17, 22, 5, null], [17, 16, 2, 17, 17, 2, [150, 90, 50]], [11, 18, 2, 12, 21, 3, null]); // tap snapped off, soap gone
      if (cond >= 4) { b.push([1, 2, 1, 22, 2, 8, null], [0, 8, 8, 1, 8, 9, null]); for (let x = 2; x < 22; x += 3) b.push([x, 10, 2 + (x % 5), x + 1, 10, 2 + (x % 5), [70, 52, 36]]); } // shelf gone, grime and rust in the troughs
      return bm(24, 25, 11, b, { rust: .45 + (cond >= 4 ? .12 : 0), dirtY: 4 }); }
    case 'pscreen': { const F = [[120, 160, 186], [132, 170, 140], [214, 210, 198]][lk], b = [];
      for (let p = 0; p < 3; p++) { const x0 = p * 8, z = p === 1 ? 3 : 0; b.push([x0, 2, z, x0, 28, z, ST], [x0 + 7, 2, z, x0 + 7, 28, z, ST], [x0, 28, z, x0 + 7, 28, z, ST], [x0, 3, z, x0 + 7, 3, z, ST], [x0 + 1, 0, z, x0 + 1, 1, z, [40, 40, 42]], [x0 + 6, 0, z, x0 + 6, 1, z, [40, 40, 42]]);
        for (let x = x0 + 1; x < x0 + 7; x++) { const bot = lk === 2 && p === 2 ? 4 + Math.floor(r(x) * 18) : 4; b.push([x, bot, z, x, 27, z, (x + p) % 3 ? F : mul(F, .9)]); } if (p) b.push([x0 - 1, 10, Math.min(z, 3 - z), x0, 10, Math.max(z, 3 - z), ST], [x0 - 1, 22, Math.min(z, 3 - z), x0, 22, Math.max(z, 3 - z), ST]); }
      if (r(9) < .4) b.push([10, 6, 3, 12, 9, 3, [92, 24, 20]]);
      if (cond >= 3) for (let i = 0; i < (cond >= 4 ? 7 : 3); i++) { const x = 1 + Math.floor(r(i + 60) * 22), y = 5 + Math.floor(r(i + 70) * 20); if (x % 8 && x % 8 !== 7) b.push([x, y, 0, x, y + 1 + Math.floor(r(i + 80) * 4), 3, null]); } // torn fabric
      const m = bm(24, 29, 4, b, { rust: .2, dirtY: 5 }); if (cond >= 4) { const g = new THREE.Group(); m.rotation.z = -.32; m.position.x = -.12; g.add(m); return g; } return m; }
    case 'cplanter': { const CON = [150, 146, 138], b = [[0, 0, 0, 31, 9, 11, CON], [1, 7, 1, 30, 9, 10, null], [1, 7, 1, 30, 7, 10, [56, 44, 32]], [0, 9, 0, 31, 9, 0, mul(CON, 1.06)], [0, 9, 11, 31, 9, 11, mul(CON, 1.06)]];
      const C = lk === 1 || cond >= 4 ? [[150, 130, 80], [130, 110, 64], [170, 150, 96]] : GRN; if (cond >= 4) b.push([0, 9, 0, 6, 9, 0, null], [0, 6, 0, 3, 9, 0, null]); for (let i = 0; i < 26; i++) { const x = 1 + Math.floor(r(i) * 30), z = 1 + Math.floor(r(i + 30) * 10), h = 3 + Math.floor(r(i + 60) * (lk === 1 ? 6 : 14)); b.push([x, 8, z, x, 8 + h, z, C[i % C.length]]); if (h > 8 && r(i + 90) < .5) b.push([x + (x < 16 ? -1 : 1), 8 + h - 2, z, x + (x < 16 ? -1 : 1), 8 + h - 1, z, C[(i + 1) % C.length]]); }
      for (let i = 0; i < 4; i++) { const x = 2 + Math.floor(r(i + 120) * 28); b.push([x, 4 + i, i % 2 ? 11 : 0, x, 9, i % 2 ? 11 : 0, C[i % C.length]]); } return bm(32, 24, 12, b, { rust: 0, dirtY: 3 }); }
    case 'vent': { if (cond >= 4 && lk === 0) return sceneProp('vent', seed, 3, 1); const W0 = [206, 204, 198], b = [[0, 1, 0, 9, 1, 9, W0], [1, 1, 1, 8, 1, 8, [30, 30, 32]]]; if (lk === 0) for (let x = 1; x < 9; x += 2) b.push([x, 0, 1, x, 0, 8, mul(W0, .9)]);
      const m = bm(10, 2, 10, b, { rust: .3, dirtY: 0 }); if (lk === 0) return m; const g = new THREE.Group(); g.add(m); const gr = bm(10, 1, 10, [[0, 0, 0, 9, 0, 9, mul(W0, .9)], [1, 0, 1, 8, 0, 8, null], ...[1, 3, 5, 7].map(x => [x, 0, 1, x, 0, 8, mul(W0, .85)])], { rust: .4 }); const piv = new THREE.Group(); piv.position.set(0, 0, -5 / 16); gr.position.z = 5 / 16; piv.add(gr); piv.rotation.x = 1.2; g.add(piv); return g; }
    case 'ceilcables': { const b = [], drop = 10 + Math.floor(r(1) * 14), C = [[24, 24, 26], [30, 30, 32], [150, 40, 30], [200, 196, 186]];
      for (let s2 = 0; s2 < 3; s2++) { const x0 = 1 + s2 * 2, x1 = x0 + 3 + Math.floor(r(s2 + 4) * 3), d2 = drop - s2 * 3; for (let y = 0; y <= d2; y++) { b.push([x0, 24 - y, s2, x0, 24 - y, s2, C[s2]]); if (y > d2 - 3) continue; b.push([x1, 24 - y, s2, x1, 24 - y, s2, C[s2]]); } for (let x = x0; x <= x1; x++) b.push([x, 24 - d2 - (x > x0 && x < x1 ? 1 : 0), s2, x, 24 - d2, s2, C[s2]]); }
      b.push([0, 24, 0, 12, 24, 3, [190, 180, 150]], [1, 23, 1, 4, 23, 2, [214, 196, 120]]); return bm(13, 25, 4, b, { rust: 0, dirtY: 0 }); }
    case 'desklamp': { const SH = [[40, 70, 50], [30, 30, 32], [150, 40, 34]][Math.floor(r(1) * 3)], b = [[1, 0, 1, 5, 0, 4, [30, 30, 32]], [3, 1, 2, 3, 5, 2, ST], [3, 5, 2, 3, 6, 2, [60, 60, 62]], [3, 6, 2, 5, 7, 2, ST], [3, 6, 1, 6, 8, 3, SH], [4, 6, 2, 5, 6, 2, cond >= 3 ? [70, 66, 58] : [255, 226, 170], cond >= 3 ? 0 : 2]];
      if (cond >= 3) b.push([6, 7, 1, 6, 8, 1, null]); const m = bm(7, 9, 5, b, { rust: .1 }); if (cond >= 4) { const g = new THREE.Group(); m.rotation.z = Math.PI / 2; m.position.set(.2, .16, 0); g.add(m); return g; } return m; }
    case 'mug': { const C = [[226, 222, 210], [170, 50, 40], [60, 90, 130], [70, 110, 70]][Math.floor(r(1) * 4)]; return bm(4, 4, 3, [[0, 0, 0, 2, 3, 2, C], [1, 1, 1, 1, 3, 1, [60, 40, 26]], [3, 1, 1, 3, 2, 1, C]], { rust: 0 }); }
    case 'deskset': { const b = [[0, 0, 0, 4, 0, 6, [226, 222, 206]], [0, 1, 0, 4, 1, 6, [214, 208, 190]], [1, 2, 1, 4, 2, 5, [230, 226, 212]], [7, 0, 1, 9, 3, 3, [60, 62, 66]], [8, 4, 2, 8, 6, 2, [40, 60, 140]], [7, 4, 1, 7, 5, 1, [180, 40, 30]], [9, 4, 3, 9, 5, 3, [30, 30, 32]],
        [11, 0, 0, 13, 3, 2, [226, 222, 210]], [12, 1, 1, 12, 3, 1, [60, 40, 26]], [14, 1, 1, 14, 2, 1, [226, 222, 210]], [7, 0, 5, 12, 1, 6, [40, 40, 44]], [7, 2, 5, 12, 2, 6, [140, 140, 140]]]; return bm(15, 7, 8, b, { rust: 0 }); }
    case 'barrier': { const CON = [190, 186, 176], RED = [170, 40, 34], WHT = [226, 222, 212], b = [];
      for (let x = 0; x < 32; x++) for (const [y0, y1, z0, z1] of [[0, 4, 0, 9], [5, 8, 2, 7], [9, 12, 3, 6]]) { const s = Math.floor((x + y0 * .6) / 4) % 2; b.push([x, y0, z0, x, y1, z1, y0 === 0 && x % 31 === 0 ? CON : s ? RED : WHT]); }
      b.push([0, 0, 0, 31, 0, 9, mul(CON, .85)], [5, 2, 0, 7, 3, 9, null], [24, 2, 0, 26, 3, 9, null]); const m = bm(32, 13, 10, b, { rust: .1, dirtY: 4 }), g = new THREE.Group(); g.add(m);
      if (lk === 1) { const tex = signTex('quarban', 256, 96, seed, Math.max(cond, 2), (c, w, h) => { c.fillStyle = '#e2c22e'; c.fillRect(0, 0, w, h); c.fillStyle = '#161412'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6);
          for (let i = 0; i < 3; i++) { const a = i * 2.094 - 1.571; c.beginPath(); c.arc(46 + Math.cos(a) * 14, 48 + Math.sin(a) * 14, 11, 0, 6.28); c.fill(); } c.fillStyle = '#e2c22e'; c.beginPath(); c.arc(46, 48, 7, 0, 6.28); c.fill(); c.fillStyle = '#161412';
          c.textAlign = 'center'; c.textBaseline = 'middle'; fitText(c, 'QUARANTINE', 160, 38); c.fillText('QUARANTINE', 166, 34); fitText(c, 'ZONE', 160, 34); c.fillText('ZONE', 166, 68); });
        const ban = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .56), new THREE.MeshStandardMaterial({ map: tex, roughness: .9, side: THREE.DoubleSide })); ban.position.set(0, 7 / 16, 5 / 16 + .03); ban.rotation.x = -.2; ban.rotation.z = (r(5) - .5) * .06; ban.castShadow = true; g.add(ban);
        for (const s of [-1, 1]) g.add(bm(1, 2, 2, [[0, 0, 0, 0, 1, 1, [180, 170, 140]]], { rust: 0 })), g.children[g.children.length - 1].position.set(s * .74, 11 / 16, 4.5 / 16); }
      if (lk === 2) { const t = new THREE.Group(); m.rotation.x = -Math.PI / 2; m.position.set(0, 5 / 16, -6.5 / 16); t.add(m); return t; } return g; }
    case 'mast': { const RED = [176, 44, 34], WHT = [222, 218, 208], b = [], col = y => Math.floor(y / 16) % 2 ? WHT : RED;
      for (const [x, z] of [[0, 0], [11, 0], [0, 11], [11, 11]]) for (let y = 0; y < 96; y += 8) b.push([x, y, z, x, y + 7, z, col(y)]);
      for (let y0 = 0; y0 < 96; y0 += 12) { b.push([0, y0, 0, 11, y0, 0, col(y0)], [0, y0, 11, 11, y0, 11, col(y0)], [0, y0, 0, 0, y0, 11, col(y0)], [11, y0, 0, 11, y0, 11, col(y0)]);
        for (let t = 0; t < 12; t += 2) { const c = col(y0 + t), up = (y0 / 12) % 2 ? 11 - t : t; b.push([t, y0 + t, 0, t + 1, y0 + t + 1, 0, c], [t, y0 + t, 11, t + 1, y0 + t + 1, 11, c], [0, y0 + t, up, 0, y0 + t + 1, Math.min(11, up + 1), c], [11, y0 + t, up, 11, y0 + t + 1, Math.min(11, up + 1), c]); } }
      b.push([0, 96, 0, 11, 96, 11, [90, 90, 92]], [5, 97, 5, 6, 108, 6, [70, 70, 72]], [5, 109, 5, 6, 110, 6, [255, 60, 40], 2], [0, 48, 5, 0, 49, 6, [255, 60, 40], 2], [11, 72, 5, 11, 73, 6, [255, 60, 40], 2]);
      for (const [x, z] of [[-1, 4], [12, 6]]) b.push([Math.max(0, x), 84, z, Math.max(0, x), 94, z + 1, [214, 214, 206]]); b.push([3, 70, 11, 8, 75, 11, [200, 200, 194]], [4, 71, 11, 7, 74, 11, [170, 170, 166]]);
      return bm(12, 111, 12, b, { rust: .5, dirtY: 0 }); }
    case 'dish': { const D = [214, 212, 204], b = [[4, 0, 3, 11, 0, 9, [80, 82, 84]], [7, 1, 5, 8, 12, 6, [110, 112, 112]], [6, 11, 5, 9, 13, 7, [90, 92, 94]]];
      for (let x = 0; x <= 15; x++) for (let y = 11; y <= 25; y++) { const d = Math.hypot(x - 7.5, y - 18); if (d > 7.4) continue; const z = 4 + Math.round(-(d * d) / 18 + (18 - y) * .25); b.push([x, y, Math.max(0, z), x, y, Math.max(0, z) + 1, d > 6.6 ? mul(D, .85) : D]); }
      b.push([7, 12, 6, 8, 13, 12, [110, 112, 112]], [7, 18, 11, 8, 19, 13, [60, 62, 64]], [6, 17, 12, 9, 19, 13, [70, 72, 74]]); return bm(16, 26, 14, b, { rust: .45 }); }
    case 'antenna': { const b = [[2, 0, 2, 3, 47, 3, [130, 132, 132]], [0, 0, 0, 5, 0, 5, [80, 82, 84]]]; for (const [x, z] of [[0, 2], [5, 2], [2, 0]]) b.push([x, 34, z, x, 47, z + (x === 2 ? 0 : 1), [214, 212, 204]]); b.push([1, 30, 1, 4, 30, 4, [110, 112, 112]], [3, 2, 4, 3, 33, 4, [30, 30, 32]]); return bm(6, 48, 6, b, { rust: .4 }); }
    case 'jugs': { const b = [], n2 = 3 + Math.floor(r(1) * 3); for (let i = 0; i < n2; i++) { const x = (i % 3) * 5, z = Math.floor(i / 3) * 5, full = r(i + 5) < .7; b.push([x, 0, z, x + 3, 6, z + 3, [170, 206, 226], 1], [x + 1, 7, z + 1, x + 2, 8, z + 2, [170, 206, 226], 1], [x + 1, 9, z + 1, x + 2, 9, z + 2, [40, 90, 170]]); if (full) b.push([x, 0, z, x + 3, 4, z + 3, [96, 150, 190], 1]); b.push([x, 3, z, x + 3, 3, z + 3, [140, 180, 206], 1]); } return bm(14, 10, 9, b, { rust: 0 }); }
    case 'tarp': { const C = [[52, 74, 130], [70, 96, 60], [118, 92, 62]][lk], b = [[0, 0, 0, 23, 5, 15, C], [1, 6, 1, 22, 9, 14, mul(C, 1.05)], [3, 10, 2, 11, 13, 12, C], [13, 10, 3, 21, 12, 12, mul(C, .95)], [5, 14, 4, 9, 14, 10, mul(C, 1.08)]];
      for (const x of [6, 17]) b.push([x, 0, 0, x, 14, 0, [96, 78, 50]], [x, 0, 15, x, 14, 15, [96, 78, 50]], [x, 13, 1, x, 14, 14, [96, 78, 50]]); for (let x = 2; x < 23; x += 5) b.push([x, 2, 0, x, 2, 0, [190, 190, 186]]);
      b.push([0, 0, 0, 3, 1, 0, mul(C, .8)], [20, 0, 15, 23, 1, 15, mul(C, .8)], [10, 1, 0, 14, 4, 0, mul(C, .88)]); return bm(24, 15, 16, b, { rust: 0, dirtY: 3 }); }
    case 'cases': { const OL = [82, 90, 56], YL = [200, 160, 44], cs = lk === 0 ? [OL, OL, OL] : lk === 1 ? [YL, YL, YL] : [OL, YL, [176, 40, 34]], b = [];
      const box = (x0, y0, z0, c, med) => { b.push([x0, y0, z0, x0 + 13, y0 + 5, z0 + 8, c], [x0, y0 + 3, z0, x0 + 13, y0 + 3, z0 + 8, mul(c, .75)], [x0 + 2, y0 + 3, z0 + 9, x0 + 3, y0 + 4, z0 + 9, [150, 152, 150]], [x0 + 10, y0 + 3, z0 + 9, x0 + 11, y0 + 4, z0 + 9, [150, 152, 150]], [x0 + 5, y0 + 6, z0 + 3, x0 + 8, y0 + 6, z0 + 5, [40, 40, 42]]);
        if (med) b.push([x0 + 5, y0, z0 + 9, x0 + 8, y0 + 2, z0 + 9, [230, 226, 216]], [x0 + 6, y0, z0 + 9, x0 + 7, y0 + 2, z0 + 9, [190, 30, 26]], [x0 + 5, y0 + 1, z0 + 9, x0 + 8, y0 + 1, z0 + 9, [190, 30, 26]]); else b.push([x0 + 4, y0 + 1, z0 + 9, x0 + 9, y0 + 2, z0 + 9, [214, 208, 186]]); };
      box(0, 0, 0, cs[0], lk === 2 && false); box(14, 0, 0, cs[1], false); box(6, 6, 0, cs[2], lk === 2); return bm(28, 13, 10, b, { rust: .3, dirtY: 3 }); } }
  return bm(4, 4, 4, [[0, 0, 0, 3, 3, 3, [200, 0, 200]]]); }

// ---- big building lettering: any text, any size, built as real voxels from the letter shapes (RIVERSIDE GENERAL HOSPITAL, EMERGENCY DEPARTMENT...) ----
// o.text ('|' starts a new line, a leading '+' adds a red cross emblem), o.lh letter height in metres, o.style. Back face at local z = 0.
export const LETTER_STYLES = { metal: ['Raised metal', [216, 212, 200], 2], white: ['White, on red bands', [236, 232, 222], 2], red: ['Red letters', [176, 40, 34], 2], bronze: ['Dark bronze', [92, 70, 46], 2], painted: ['Painted on the wall', [226, 220, 204], 1] };
Object.assign(HOSP_PROPS, { letters: { name: 'Building lettering', mount: 'wall', back0: true, set: 'sign', looks: ['RIVERSIDE|GENERAL HOSPITAL'] },
  hangsign: { name: 'Hanging corridor sign', mount: 'ceil', set: 'sign', text: true, looks: ['PATIENT ROOMS|201 - 214 >', '< EMERGENCY', 'MORGUE SERVICE|AUTHORIZED STAFF ONLY', '< ELEVATORS', 'RADIOLOGY >', '2F - PATIENT WARD'] },
  ceilcables: { name: 'Dangling cables', mount: 'ceil', set: 'clutter' } });
const LETTER_PX = new Map();
function letterPixels(text) { if (LETTER_PX.has(text)) return LETTER_PX.get(text); const lines = text.split('|').map(s => s.trim()).filter(Boolean).slice(0, 4), RH = 16, cv = document.createElement('canvas'), c = cv.getContext('2d');
  c.font = '700 15px Oswald, Impact, sans-serif'; const cross = lines[0]?.startsWith('+'); if (cross) lines[0] = lines[0].slice(1).trim(); const lw = lines.map(l => Math.ceil(c.measureText(l).width)), W = Math.max(8, ...lw) + (cross ? 22 : 0) + 2, H = lines.length * RH + 1;
  cv.width = W; cv.height = H; c.font = '700 15px Oswald, Impact, sans-serif'; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff'; lines.forEach((l, i) => c.fillText(l, (cross ? 22 : 0) + 1 + (lw[0] > lw[i] && i ? 0 : 0), (i + 1) * RH - 3));
  const d = c.getImageData(0, 0, W, H).data, px = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) px[i] = d[i * 4 + 3] > 120 ? 1 : 0;
  if (cross) { const ch = Math.min(H - 1, 18), y0 = Math.max(0, Math.floor((Math.min(H, RH * 2) - ch) / 2)); for (let y = 0; y < ch; y++) for (let x = 0; x < ch; x++) { const inBar = (x >= ch * .35 && x < ch * .65) || (y >= ch * .35 && y < ch * .65); px[(y0 + y) * W + x] = inBar ? 3 : 2; } }
  const r = { W, H, px }; LETTER_PX.set(text, r); return r; }
export function lettersModel(o, seed, cond = 2) { const text = (o.text || 'HOSPITAL').toUpperCase(), { W, H, px } = letterPixels(text), S = LETTER_STYLES[o.style] || LETTER_STYLES.metal, col = S[1], depth = S[2];
  const s = Math.max(.02, (o.lh || 1) / 16), miss = cond >= 3 ? (cond === 3 ? .04 : .12) : 0, h = (x, y, k) => h3(x, y, k, seed + 5);
  const g = voxMesh(W, H, depth, s, (x, y, z) => { const v = px[(H - 1 - y) * W + x]; if (!v) return null; if (miss && h(x >> 2, y >> 2, 1) < miss) return null; // whole letters chunks fall off on wrecked signs
    if (v === 2) return h(x, y, 3) < .05 * cond ? [120, 30, 24] : [196, 40, 32]; if (v === 3) return [236, 232, 222];
    const n = (h(x, y, z) - .5) * 18, rust = cond >= 2 && h(x, y, 7) < .02 * cond ? [120, 70, 40] : null, grime = y < 2 ? .85 : 1;
    return rust || [Math.max(0, (col[0] + n) * grime), Math.max(0, (col[1] + n) * grime), Math.max(0, (col[2] + n) * grime)]; }, 0, 0, 0);
  g.position.set(-W * s / 2, 0, 0); const grp = new THREE.Group(); grp.add(g); grp.userData.size = new THREE.Vector3(W * s, H * s, depth * s); return grp; }
// ceiling-hung corridor sign: two rods, a double-sided dark plate with white letters
function hangSign(type, seed, cond, v, tx) { const M = HOSP_PROPS.hangsign, n = M.looks.length, li = v === undefined || v === null ? Math.floor(h3(seed, 50, 37) * n) : ((v % n) + n) % n, text = tx || M.looks[li];
  const lines = text.split('|').slice(0, 2), pw = 22, ph = lines.length > 1 ? 7 : 5;
  const tex = signTex('hs' + text, 352, ph * 16, seed, cond, (c, w, h) => { c.fillStyle = '#34322e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#cfcac0'; c.lineWidth = 2; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#e8e4da'; c.textAlign = 'center'; c.textBaseline = 'middle';
    lines.forEach((l0, i) => { let t = l0.trim(), L = 0, Rr = 0; if (t.startsWith('<')) { L = 1; t = t.slice(1).trim(); } if (t.endsWith('>')) { Rr = 1; t = t.slice(0, -1).trim(); } const y = lines.length > 1 ? h * (.3 + i * .42) : h / 2, sz = lines.length > 1 ? 30 : 40;
      fitText(c, t, w - 40 - (L + Rr) * 50, sz); c.fillText(t, w / 2 + (L - Rr) * 24, y + 2); if (L) arrow(c, 34, y, 30, -1); if (Rr) arrow(c, w - 34, y, 30, 1); }); });
  const drop = 6 + Math.floor(h3(seed, 3, 37) * 6), g = new THREE.Group(), b = [[0, 0, 0, pw - 1, ph - 1, 0, [70, 68, 64]]]; for (const x of [2, pw - 3]) b.push([x, ph, 0, x, ph + drop - 1, 0, [60, 60, 62]], [x - 1, ph + drop, 0, x + 1, ph + drop, 0, [90, 90, 92]]);
  const m = boxModel(pw, ph + drop + 1, 1, b, seed, { rust: .3, cond }); g.add(m);
  for (const sd of [1, -1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(pw / 16, ph / 16), new THREE.MeshStandardMaterial({ map: tex, roughness: .7 })); f.position.set(0, ph / 32, sd * (1 / 32 + .003)); if (sd < 0) f.rotation.y = Math.PI; g.add(f); }
  const tilt = cond >= 3 && h3(seed, 9, 37) < .5; g.children.forEach(q => q.position.y -= (ph + drop + 1) / 16); if (tilt) { g.rotation.z = .18; } const outer = new THREE.Group(); outer.add(g); return outer; }

// ---- light shafts: soft beams of daylight with drifting dust, slanting in from a window to the floor. Additive, no shadows,
// they fade out at night and in rain (SHAFT_U.uDay, set by the day cycle). Back face at local z = 0 (the window), beam runs out along +z.
export const SHAFT_U = { uDay: { value: 1 }, uTime: { value: 0 } };
const SHAFT_LOOKS = [[1.0, 1.4, 2.6, 0], [.55, 1.2, 2.4, 0], [1.0, 1.4, 2.6, 1], [2.0, 1.4, 3.2, 0]]; // width, window height, reach to floor, slatted
// shaft colour by tone: auto (picked from the seed: mostly warm), dawn, noon, overcast, moonlight (shows at night instead of by day)
export const SHAFT_TONES = { auto: 'Auto', dawn: 'Dawn gold', noon: 'Midday', overcast: 'Overcast', moon: 'Moonlight' };
const toneCol = (tone, warm) => ({ dawn: ['vec3(1., .66, .36)', 'uDay'], noon: ['vec3(1., .95, .84)', 'uDay'], overcast: ['vec3(.62, .66, .72)', '(uDay * .7)'], moon: ['vec3(.42, .55, .9)', '(clamp(1. - uDay * 1.6, 0., 1.) * .8)'] }[tone] || [warm ? 'vec3(1., .84, .6)' : 'vec3(.9, .93, 1.)', 'uDay']);
function shaftMat(sl, warm, reach, hw, tone) { const [col, lev] = toneCol(tone, warm);
  return new THREE.ShaderMaterial({ uniforms: SHAFT_U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: `varying vec3 vP, vW; void main(){ vP = position; vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform float uDay, uTime; varying vec3 vP, vW;
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
      void main(){ float t = clamp(vP.z / ${reach.toFixed(3)}, 0., 1.), across = abs(vP.x) / ${hw.toFixed(3)};
        float a = (1. - smoothstep(.5, 1., across)) * smoothstep(0., .1, t) * (1. - smoothstep(.55, 1., t) * .7) * .2;
        ${sl ? 'a *= .3 + .7 * step(.45, fract((vP.y + vP.z * .96) * 5.5));' : ''}
        vec3 q = floor(vec3(vW.x * 24., vW.y * 24. - uTime * .5, vW.z * 24.)); float d = step(.997, h(q)) * (.5 + .5 * sin(uTime * 2. + h(q + 3.) * 30.)) * (1. - smoothstep(.7, 1., across));
        gl_FragColor = vec4(${col} * (a + d * .45) * ${lev}, 1.); }` }); }
export function lightShaft(o, seed) { const n = SHAFT_LOOKS.length, lk = o.v === undefined || o.v === null ? Math.floor(h3(seed, 5, 51) * n) : ((o.v % n) + n) % n;
  const [w, wh, reach, sl] = SHAFT_LOOKS[lk], top = 2.5, bot = top - wh, hw = w / 2; // window from bot..top on the wall; beam lands on the floor out to `reach`
  const fall = top, P = [], I = []; // the slant: every point moves out by reach * (its drop) / top as it falls
  const pt = (x, y, z) => { P.push(x, y, z); return P.length / 3 - 1; };
  // a slanted prism: window rectangle at z = 0, its sun-cast footprint on the floor, plus side and top/bottom faces
  const s = reach / fall, w0 = [pt(-hw, bot, 0), pt(hw, bot, 0), pt(hw, top, 0), pt(-hw, top, 0)], f = [pt(-hw, 0, bot * s), pt(hw, 0, bot * s), pt(hw, 0, top * s), pt(-hw, 0, top * s)];
  const quad = (a, b, c, d) => I.push(a, b, c, a, c, d); quad(w0[0], w0[1], f[1], f[0]); quad(w0[3], w0[2], f[2], f[3]); quad(w0[0], w0[3], f[3], f[0]); quad(w0[1], w0[2], f[2], f[1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const mat = shaftMat(sl, h3(seed, 9, 51) < .7, top * s, hw, o.tone); const [pcol, plev] = toneCol(o.tone, h3(seed, 9, 51) < .7);
  mat.fragmentShader = mat.fragmentShader.replace('S_REACH', (top * s).toFixed(3)).replace('S_HALF', hw.toFixed(3));
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = false; m.renderOrder = 3; m.userData.noRay = true; const grp = new THREE.Group(); grp.add(m);
  // the warm pool where the beam lands on the floor, soft edged, with the slat stripes when it comes through blinds
  const z0 = bot * s, z1 = top * s, pg = new THREE.PlaneGeometry(w, z1 - z0); pg.rotateX(-Math.PI / 2); pg.translate(0, .012, (z0 + z1) / 2);
  const pm = new THREE.ShaderMaterial({ uniforms: SHAFT_U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uDay; varying vec2 vU; void main(){ vec2 e = min(vU, 1. - vU); float a = smoothstep(0., .18, e.x) * smoothstep(0., .14, e.y) * .3;
      ${sl ? 'a *= .25 + .75 * step(.45, fract(vU.y * ' + ((z1 - z0) * 5.5 / s).toFixed(2) + '));' : ''}
      gl_FragColor = vec4(${pcol} * a * ${plev}, 1.); }` });
  const pool = new THREE.Mesh(pg, pm); pool.castShadow = pool.receiveShadow = false; pool.renderOrder = 2; grp.add(pool); grp.userData.shaft = true; if (o.s && o.s !== 1) { const sc = new THREE.Group(); sc.add(grp); grp.scale.setScalar(o.s); sc.userData.shaft = true; return sc; } return grp; }
Object.assign(HOSP_PROPS, { xray: { name: 'X-ray lightbox', mount: 'wall', d: 5 }, instrack: { name: 'Instrument rack', mount: 'wall', d: 3 }, soap: { name: 'Soap dispenser', mount: 'wall', d: 4 }, crt: { name: 'Old CRT computer', mount: 'surface' },
  archive: { name: 'Archive boxes', mount: 'floor' }, aed: { name: 'AED defibrillator cabinet', mount: 'wall', d: 5 }, ctrack: { name: 'Ceiling curtain track', mount: 'ceil' }, cctv: { name: 'Security camera', mount: 'wall', d: 14 },
  cctvmon: { name: 'CCTV monitor bank', mount: 'surface' }, generator: { name: 'Diesel generator', mount: 'floor', set: 'outside' }, wheelstop: { name: 'Parking wheel stop', mount: 'floor', set: 'outside' }, psign: { name: 'Parking sign (P)', mount: 'floor', set: 'outside' } });
// batch A (2026-12-08): corridor details, patient room and bathroom pieces. Only worn/broken looks for now; clean (repaired) versions come later.
Object.assign(HOSP_PROPS, { cguard: { name: 'Corner guard (aim at the wall corner)', mount: 'floor', set: 'detail', looks: ['Stainless steel', 'Beige vinyl'] }, bumper: { name: 'Wall bumper rail (2 m)', mount: 'wall', set: 'detail', d: 2, looks: ['Beige', 'Grey', 'Cover torn off'] },
  threshold: { name: 'Door threshold strip', mount: 'floor', set: 'detail' }, sprinkler: { name: 'Sprinkler head', mount: 'ceil', set: 'detail' }, smokedet: { name: 'Smoke detector', mount: 'ceil', set: 'detail' }, accesspanel: { name: 'Ceiling access hatch', mount: 'ceil', set: 'detail', looks: ['Shut', 'Hanging open'] },
  vase: { name: 'Empty vase', mount: 'surface' }, bpcuff: { name: 'Blood pressure gauge (wall)', mount: 'wall', d: 3 }, examlight: { name: 'Wall exam light', mount: 'wall', d: 15 },
  sheet: { name: 'Bed sheet', mount: 'surface', looks: ['Laid flat, rumpled', 'Folded stack', 'Crumpled heap', 'Pulled half off'] }, pillow: { name: 'Pillow', mount: 'surface', looks: ['Plain', 'Stained', 'Torn open'] },
  grabrail: { name: 'Grab rail', mount: 'wall', set: 'bath', d: 2, looks: ['Straight', 'L-shaped', 'Fold-up, raised', 'Fold-up, lowered'] }, showerseat: { name: 'Fold-down shower seat', mount: 'wall', set: 'bath', d: 9, looks: ['Folded down', 'Folded up'] },
  handshower: { name: 'Hand shower on slide bar', mount: 'wall', set: 'bath', d: 3 }, showercurtain: { name: 'Shower curtain and rod', mount: 'floor', set: 'bath', looks: ['Closed', 'Pushed open', 'Torn down'] } });
// realism pass (2026-12-08): fittings people recognise from real hospitals, and signs of how the hospital fell. Worn/broken looks only for now.
Object.assign(HOSP_PROPS, { tubestation: { name: 'Pneumatic tube station', mount: 'wall', d: 6 }, gasvalve: { name: 'Medical gas valve box', mount: 'wall', d: 3, set: 'detail' }, wowcart: { name: 'Computer cart', mount: 'floor', looks: ['Laptop open', 'Laptop gone'] },
  pyxis: { name: 'Medication dispensing cabinet', mount: 'floor', looks: ['Locked', 'Forced open'] }, isocart: { name: 'Isolation cart', mount: 'floor', looks: ['Stocked', 'Ransacked'] }, maghold: { name: 'Fire door magnetic hold-open', mount: 'wall', d: 2, set: 'detail' },
  paspeaker: { name: 'Ceiling PA speaker', mount: 'ceil', set: 'detail' }, nameslot: { name: 'Room number and name card', mount: 'wall', d: 1, set: 'detail' }, chute: { name: 'Chute door', mount: 'wall', d: 2, looks: ['Linen chute', 'Trash chute'] },
  wireshelf: { name: 'Wire supply shelving', mount: 'floor', looks: ['Stocked', 'Picked over', 'Knocked over'] }, bedpan: { name: 'Bedpan', mount: 'surface', set: 'clutter' }, basin: { name: 'Emesis basin', mount: 'surface', set: 'clutter' },
  mealtray: { name: 'Meal tray', mount: 'surface', set: 'clutter', looks: ['Left to rot', 'Knocked over'] }, liftrack: { name: 'Ceiling patient lift', mount: 'ceil', looks: ['Sling hanging', 'Sling torn down'] },
  sheeting: { name: 'Quarantine plastic sheeting', mount: 'floor', set: 'collapse', looks: ['Zipped shut', 'Unzipped', 'Torn'] }, hungsheet: { name: 'Hung sheet ward divider', mount: 'floor', set: 'collapse' },
  sandbags: { name: 'Sandbag wall', mount: 'floor', set: 'collapse' }, foldtable: { name: 'Checkpoint sign-in table', mount: 'floor', set: 'collapse' }, restraints: { name: 'Bed restraints', mount: 'surface', set: 'collapse', looks: ['Buckled', 'Cut open'] } });
Object.assign(HOSP_PROPS, { hangtile: { name: 'Ceiling tile hanging down', mount: 'ceil', set: 'detail', looks: ['Hanging by an edge', 'Dropped corner'] }, leak: { name: 'Leak (drips and a puddle)', mount: 'ceil', set: 'detail', looks: ['Ceiling drip', 'Pipe joint drip'] },
  bedroll: { name: 'Bedroll on cardboard', mount: 'floor', set: 'collapse', looks: ['Laid out', 'Kicked aside'] }, firetin: { name: 'Burn barrel', mount: 'floor', set: 'collapse', looks: ['Burnt out', 'Smouldering'] }, canpile: { name: 'Empty cans and wrappers', mount: 'floor', set: 'collapse' },
  campstove: { name: 'Camping stove and pot', mount: 'surface', set: 'collapse', looks: ['Pot on the burner', 'Pot spilled'] }, candles: { name: 'Melted candles on a saucer', mount: 'surface', set: 'collapse' },
  wiring: { name: 'Wiring spilling from the ceiling', mount: 'ceil', set: 'detail' }, deadscreen: { name: 'Dead screen (flickering)', mount: 'surface', set: 'detail', looks: ['Desk monitor', 'Wall TV'] }, lifttiles: { name: 'Lifted floor tiles', mount: 'floor', set: 'detail' },
  cellphone: { name: 'Cracked phone', mount: 'surface', set: 'personal', looks: ['Screen dark', 'Screen cracked'] }, glasses: { name: 'Glasses', mount: 'surface', set: 'personal', looks: ['Black frames', 'Tortoiseshell'] }, wallet: { name: 'Wallet', mount: 'surface', set: 'personal' },
  keys: { name: 'Keys', mount: 'surface', set: 'personal' }, photoframe: { name: 'Family photo', mount: 'surface', set: 'personal', looks: ['Standing', 'Face down'] }, purse: { name: 'Handbag', mount: 'surface', set: 'personal', looks: ['Closed', 'Tipped out'] },
  notice: { name: 'Handwritten notice', mount: 'wall', d: 1, set: 'sign', text: true, looks: ['NO MEDS LEFT', 'DR KIM IN 214', 'DO NOT OPEN|DEAD INSIDE', 'KNOCK TWICE', 'GONE TO THE ROOF', 'WATER BOIL FIRST', 'ALL CLEAR 9/14', 'SHELTER AT HIGH SCHOOL'] },
  weeds: { name: 'Weeds through the floor', mount: 'floor', set: 'nature', looks: ['Short', 'Tall'] }, birdnest: { name: 'Bird nest', mount: 'surface', set: 'nature' }, leafpile: { name: 'Leaf pile in a corner', mount: 'floor', set: 'nature' }, fungus: { name: 'Bracket fungus', mount: 'wall', d: 4, set: 'nature' },
  barricade: { name: 'Last-stand barricade', mount: 'floor', set: 'stand', looks: ['Piled high', 'Pushed in'] }, dropiv: { name: 'Dropped IV bag', mount: 'floor', set: 'stand', looks: ['Bag', 'Burst'] }, clipspill: { name: 'Dropped clipboard', mount: 'floor', set: 'stand' },
  masks: { name: 'Dropped face masks', mount: 'floor', set: 'stand' }, gloves: { name: 'Dropped gloves', mount: 'floor', set: 'stand' }, evacbag: { name: 'Dropped duffel bag', mount: 'floor', set: 'stand' }, pigeons: { name: 'Pigeons (scatter when you come close)', mount: 'floor', set: 'nature' }, rats: { name: 'Rats (scurry away)', mount: 'floor', set: 'nature' },
  mist: { name: 'Low mist', mount: 'floor', set: 'lightfx', looks: ['Thin', 'Thick'] }, mood: { name: 'Area colour mood', mount: 'floor', set: 'lightfx', looks: ['Cold (morgue)', 'Sickly (wards)', 'Warm (camp)', 'Grim (drained)'] }, wchairtip: { name: 'Tipped wheelchair', mount: 'floor', set: 'stand' } });
// batch B and C (2026-12-08): radiology, ICU, operating room, plant room. Apocalypse looks only; clean versions later. solid = blocks the cells it stands in.
Object.assign(HOSP_PROPS, { ctscan: { name: 'CT scanner', mount: 'floor', set: 'rad', solid: true, looks: ['Intact', 'Front cover off', 'Couch snapped'] }, ctconsole: { name: 'CT control desk', mount: 'floor', set: 'rad', solid: true, looks: ['Screens dark', 'Smashed'] },
  xraytable: { name: 'X-ray table and tube stand', mount: 'floor', set: 'rad', solid: true, looks: ['Tube over the table', 'Tube swung aside'] }, xrayon: { name: 'X-ray in use warning light', mount: 'wall', d: .6, set: 'rad' },
  apronrack: { name: 'Lead apron rack', mount: 'wall', d: 6, set: 'rad', looks: ['Full', 'Picked over'] },
  ventilator: { name: 'Ventilator', mount: 'floor', set: 'icu', looks: ['Circuit attached', 'Circuit cut'] }, pumptower: { name: 'IV pole with infusion pumps', mount: 'floor', set: 'icu', looks: ['Bags hanging', 'Bags run dry'] },
  dialysis: { name: 'Dialysis machine', mount: 'floor', set: 'icu', looks: ['Lines in place', 'Lines torn out'] }, icuboom: { name: 'Ceiling service pendant', mount: 'ceil', set: 'icu', looks: ['Monitor on the shelf', 'Monitor dropped on its cable'] },
  anesthesia: { name: 'Anaesthesia machine', mount: 'floor', set: 'or', looks: ['Set up', 'Knocked about'] }, backtable: { name: 'Instrument back table', mount: 'floor', set: 'or', solid: true, looks: ['Laid out', 'Swept off'] },
  mayostand: { name: 'Mayo instrument stand', mount: 'floor', set: 'or', looks: ['Standing', 'Knocked over'] }, kickbucket: { name: 'Kick bucket', mount: 'floor', set: 'or' }, suctionstand: { name: 'Suction canister stand', mount: 'floor', set: 'or' },
  instrspill: { name: 'Spilled surgical instruments', mount: 'floor', set: 'or' }, cylrack: { name: 'Gas cylinder manifold', mount: 'floor', set: 'plant', solid: true, looks: ['Oxygen', 'Oxygen and nitrous'] },
  boiler: { name: 'Boiler', mount: 'floor', set: 'plant', solid: true, looks: ['Cold', 'Cladding torn off'] }, ahu: { name: 'Air handling unit', mount: 'floor', set: 'plant', solid: true, looks: ['Doors shut', 'Fan door off'] },
  pumpset: { name: 'Circulation pump', mount: 'floor', set: 'plant', solid: true, looks: ['Single', 'Duty and standby pair'] }, breaker: { name: 'Distribution board', mount: 'floor', set: 'plant', solid: true, looks: ['Door shut', 'Scavenged for copper'] },
  transformer: { name: 'Transformer', mount: 'floor', set: 'plant', solid: true }, fueltank: { name: 'Diesel day tank', mount: 'floor', set: 'plant', solid: true }, exptank: { name: 'Expansion vessel', mount: 'floor', set: 'plant', solid: true },
  bmspanel: { name: 'Building controls panel', mount: 'wall', d: 7, set: 'plant', looks: ['Door shut', 'Door gone, wiring showing'] } });
Object.assign(HOSP_PROPS, { shaft: { name: 'Light shaft (window sunlight)', mount: 'wall', back0: true, toFloor: true, set: 'lightfx', looks: ['Window beam', 'Narrow beam', 'Through blinds', 'Wide beam'] } });
// Phase B1.1 natural objects (models in world/wildprops.js); studio section "Natural objects". solid = blocks the cells it lies in.
// Phase B6 road things (roadprops.js; rsign and wreck are drawn by decor.js through EXT)
Object.assign(HOSP_PROPS, { guardrail: { name: 'Guardrail, 4 m W-beam', mount: 'floor', set: 'road', solid: true, looks: ROAD_LOOKS.guardrail }, sandbags: { name: 'Sandbag wall', mount: 'floor', set: 'road', solid: true, looks: ROAD_LOOKS.sandbags },
  roadblock: { name: 'Sawhorse barricade', mount: 'floor', set: 'road', looks: ROAD_LOOKS.roadblock }, rsign: { name: 'Road sign', mount: 'floor', set: 'road', looks: ROAD_LOOKS.rsign }, wreck: { name: 'Wrecked vehicle', mount: 'floor', set: 'road', solid: true, looks: ROAD_LOOKS.wreck } });
Object.assign(HOSP_PROPS, { tractor: { name: 'Old tractor', mount: 'floor', set: 'farm', solid: true, looks: FARM_LOOKS.tractor }, haywagon: { name: 'Hay wagon', mount: 'floor', set: 'farm', solid: true, looks: FARM_LOOKS.haywagon },
  roundbale: { name: 'Round hay bale', mount: 'floor', set: 'farm', solid: true, looks: FARM_LOOKS.roundbale }, trough: { name: 'Stock trough', mount: 'floor', set: 'farm', looks: FARM_LOOKS.trough }, feeder: { name: 'Feeder', mount: 'floor', set: 'farm', looks: FARM_LOOKS.feeder },
  farmgate: { name: 'Tube farm gate', mount: 'floor', set: 'farm', looks: FARM_LOOKS.farmgate }, barndoor: { name: 'Barn door leaf', mount: 'floor', set: 'farm', looks: FARM_LOOKS.barndoor }, plough: { name: 'Plough / harrow', mount: 'floor', set: 'farm', looks: FARM_LOOKS.plough },
  milkcans: { name: 'Milk cans', mount: 'floor', set: 'farm' }, feedsacks: { name: 'Feed sacks', mount: 'floor', set: 'farm' }, scarecrow: { name: 'Scarecrow', mount: 'floor', set: 'farm' }, wheelbarrow: { name: 'Wheelbarrow', mount: 'floor', set: 'farm' },
  farmtank: { name: 'Farm fuel tank on stand', mount: 'floor', set: 'farm', solid: true } });
Object.assign(HOSP_PROPS, { fallenlog: { name: 'Fallen tree trunk', mount: 'floor', set: 'wild', solid: true, looks: WILD_LOOKS.fallenlog }, branch: { name: 'Fallen branch', mount: 'floor', set: 'wild', looks: WILD_LOOKS.branch },
  deadfall: { name: 'Pile of fallen branches', mount: 'floor', set: 'wild', looks: WILD_LOOKS.deadfall }, treestump: { name: 'Tree stump', mount: 'floor', set: 'wild', solid: true, looks: WILD_LOOKS.treestump },
  boulder: { name: 'Boulder', mount: 'floor', set: 'wild', solid: true, looks: WILD_LOOKS.boulder }, roots: { name: 'Exposed roots', mount: 'floor', set: 'wild', looks: WILD_LOOKS.roots },
  driftwood: { name: 'Driftwood', mount: 'floor', set: 'wild', looks: WILD_LOOKS.driftwood }, pinecones: { name: 'Pinecones', mount: 'floor', set: 'wild' }, stones: { name: 'Loose stones', mount: 'floor', set: 'wild', looks: WILD_LOOKS.stones },
  mosspatch: { name: 'Moss patch', mount: 'floor', set: 'wild', looks: WILD_LOOKS.mosspatch }, mtree: { name: 'Master oak (reference tree, 16 m)', mount: 'floor', set: 'wild', looks: ['With leaves', 'Bare (structure only)'], cellsFn: 'tree' },
  ...Object.fromEntries(Object.entries(MSPECIES).map(([k, S]) => ['mt_' + k, { name: S.name + ' (master tree)', mount: 'floor', set: 'wild', looks: MT_LOOKS.filter(L => !L[4] || k === 'maple').map(L => L[2]), cellsFn: 'tree' }])), shelffungi: { name: 'Shelf fungi (on trunks and logs)', mount: 'wall', d: 4, set: 'wild', looks: WILD_LOOKS.shelffungi } });

// Riverside General everyday life (lifeprops.js), studio section "Everyday hospital life"
Object.assign(HOSP_PROPS, Object.fromEntries([['stethoscope', 'Stethoscope', 'surface'], ['coatrack', 'Coat rack', 'floor'], ['wallcoat', 'White coat on a hook', 'wall'], ['tissuebox', 'Tissue box', 'surface'],
  ['snacks', 'Snacks and soda', 'surface'], ['binders', 'Ring binders', 'surface'], ['drawerspill', 'Pulled-out drawer', 'floor'], ['spraycan', 'Spray paint can', 'surface']].map(([k, name, mount]) => [k, { name, mount, set: 'life', looks: LIFE_LOOKS[k] }])));
// Riverside General upper floors: maternity/nursery, rehab gym, labs, chapel (deptprops.js). solid = blocks the cells it stands in.
Object.assign(HOSP_PROPS, Object.fromEntries([['incubator', 'Neonatal incubator', 1], ['bassinet', 'Hospital bassinet', 0], ['babywarmer', 'Radiant infant warmer', 1], ['birthbed', 'Delivery bed', 1],
  ['parallelbars', 'Parallel walking bars', 1], ['practicestairs', 'Rehab practice stairs', 1], ['treadmill', 'Medical treadmill', 1], ['fumehood', 'Lab fume hood', 1], ['microscope', 'Microscope', 0],
  ['centrifuge', 'Benchtop centrifuge', 0], ['pew', 'Chapel pew', 1], ['lectern', 'Lectern', 0], ['changetable', 'Baby changing table', 1], ['rocker', 'Nursing rocking chair', 0],
  ['fetalmon', 'Fetal monitor', 0], ['plinth', 'Treatment plinth', 1], ['gymmat', 'Exercise mat', 0], ['wallbars', 'Wall bars', 0, 'wall'], ['weightrack', 'Dumbbell rack', 0], ['exbike', 'Exercise bike', 1],
  ['labbench', 'Lab bench with reagent shelf', 1], ['labstool', 'Lab stool', 0], ['altar', 'Chapel altar table', 1], ['stainedglass', 'Stained glass panel', 0, 'wall'], ['prayerboard', 'Prayer and missing board', 0, 'wall'],
  ['nowserving', 'Now Serving display', 0, 'wall'], ['votive', 'Votive candle stand', 0], ['candlestand', 'Floor candlestick', 0], ['standcross', 'Standing cross', 1],
  ['organ', 'Chapel organ and bench', 1], ['hymnboard', 'Hymn number board', 0, 'wall'], ['hymnshelf', 'Hymn book shelf', 1], ['altarrail', 'Altar rail and kneeler', 1],
  ['offerbox', 'Offering box', 0], ['flowerstand', 'Flower pedestal', 0], ['bookstand', 'Book of remembrance', 0], ['chbanner', 'Chapel banner', 0], ['photowall', 'Memorial wall of photos', 0, 'wall'], ['mri', 'MRI scanner', 1]].map(([k, name, solid, mount]) => [k, { name, mount: mount || 'floor', set: 'dept', ...(solid ? { solid: true } : {}), looks: DEPT_LOOKS[k] }])));
// Riverside General ground floor: lobby, gift shop, cafeteria and kitchen (lobbyprops.js)
Object.assign(HOSP_PROPS, { infokiosk: { name: 'Information kiosk', mount: 'floor', set: 'lobby', solid: true, looks: LOBBY_LOOKS.infokiosk }, secarch: { name: 'Security arch (metal detector)', mount: 'floor', set: 'lobby', looks: LOBBY_LOOKS.secarch },
  bagtable: { name: 'Security bag table', mount: 'floor', set: 'lobby', looks: LOBBY_LOOKS.bagtable }, giftshelf: { name: 'Gift shop shelves', mount: 'floor', set: 'lobby', looks: LOBBY_LOOKS.giftshelf },
  cardrack: { name: 'Card spinner rack', mount: 'floor', set: 'lobby', looks: LOBBY_LOOKS.cardrack }, flowercooler: { name: 'Flower cooler', mount: 'floor', set: 'lobby', solid: true, looks: LOBBY_LOOKS.flowercooler },
  balloons: { name: 'Get-well balloons', mount: 'floor', set: 'lobby', looks: LOBBY_LOOKS.balloons }, servingline: { name: 'Cafeteria serving line', mount: 'floor', set: 'kitchen', solid: true, looks: LOBBY_LOOKS.servingline },
  trayrack: { name: 'Tray rack', mount: 'floor', set: 'kitchen', looks: LOBBY_LOOKS.trayrack }, crange: { name: 'Commercial range', mount: 'floor', set: 'kitchen', solid: true, looks: LOBBY_LOOKS.crange },
  walkin: { name: 'Walk-in fridge door', mount: 'floor', set: 'kitchen', looks: LOBBY_LOOKS.walkin }, dishmachine: { name: 'Dish machine', mount: 'floor', set: 'kitchen', solid: true, looks: LOBBY_LOOKS.dishmachine } });
