// Phase B8: voxel models for the things left around the farms: an old tractor, a hay wagon, round bales, stock troughs, feeders,
// tube gates, sliding barn door leaves, a plough and disc harrow, milk cans, feed sacks, a scarecrow, a wheelbarrow, a fuel tank on
// its stand. Built with the voxMesh/h3 that props.js passes in (props.js imports this file). Each model faces +z, centred on its
// footprint, resting on y = 0 (the gate hinges at x = 0 so it swings round its post). 1-3 years left out in the weather.
import * as THREE from 'three';
export const FARM_LOOKS = {
  tractor: ['Faded red', 'Faded green', 'Rusted out, flat tyres'], haywagon: ['Empty, boards rotting', 'Load of rotten hay'], roundbale: ['Round bale', 'Rotting, slumped'],
  trough: ['Stagnant water', 'Dry, leaves in it'], feeder: ['Hay ring feeder', 'Chicken feeder'], farmgate: ['Tube gate', 'Hanging off one hinge', 'Fallen flat'],
  barndoor: ['Hanging on its track', 'Off one wheel, tilted', 'Leaning on the wall'], plough: ['Three-bottom plough', 'Disc harrow'], milkcans: ['Milk cans'], feedsacks: ['Feed sacks, burst'],
  scarecrow: ['Scarecrow'], wheelbarrow: ['Wheelbarrow'], farmtank: ['Fuel tank on a stand'] };
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const RUST = [116, 64, 36], RUST2 = [84, 48, 30], TYRE = [34, 32, 30], GALV = [150, 152, 148], WOOD = [112, 98, 80], DWOOD = [78, 66, 54];

export function farmModel(type, seed, lk, voxMesh, h3) {
  const r = k => h3(seed, k, 83), n = (x, y, z, k = 0) => h3(x, y, z, seed + k), S = 1 / 16;
  const weather = (c, x, y, z, rust = .3) => { const v = n(x >> 1, y >> 1, z >> 1, 1); return mul(v < rust ? mix(c, RUST, .55 + v) : c, .86 + n(x, y, z, 2) * .22); };
  // a wheel in the y-z plane: tyre with lugs, rim, hub; flat = the bottom pressed out flat
  const wheel = (y, z, yc, zc, R, flat, rim) => { const d = Math.hypot(y - yc, z - zc), a = Math.atan2(y - yc, z - zc); if (flat && y < yc - R + 2) return d < R + 1.5 ? TYRE : null;
    if (d <= R && d > R - 3) return (d > R - 1 && Math.floor((a + 3.2) * R / 2.2) % 2) ? null : mul(TYRE, .9 + n(y, z, 0, 3) * .2); if (d <= R - 3 && d > R - 5) return rim; if (d <= 2) return mul(rim, .7); return null; };
  if (type === 'tractor') { // a 1950s-60s row-crop tractor, no cab: big rear wheels, narrow front, hood, seat, exhaust stack
    const NX = 30, NY = 40, NZ = 56, paint = [[150, 54, 38], [74, 104, 58], [120, 70, 44]][lk], rim = lk === 1 ? [196, 166, 70] : [190, 184, 170], flat = lk === 2, rs = lk === 2 ? .75 : .32;
    return voxMesh(NX, NY, NZ, S, (x, y, z) => {
      if ((x <= 6 || x >= 23) && wheel(y, z, 13, 14, 13, flat, weather(rim, x, y, z, rs))) return wheel(y, z, 13, 14, 13, flat, weather(rim, x, y, z, rs)); // rear wheels
      if (((x >= 8 && x <= 10) || (x >= 19 && x <= 21)) && wheel(y, z, 6, 47, 6, flat, weather(rim, x, y, z, rs))) return wheel(y, z, 6, 47, 6, flat, weather(rim, x, y, z, rs)); // front wheels
      if ((x <= 7 || x >= 22) && z >= 3 && z <= 25 && y >= 22 && y <= 24 && Math.hypot(y - 13, z - 14) >= 12.5) return weather(paint, x, y, z, rs); // fenders
      if (x >= 11 && x <= 18 && z >= 22 && z <= 53 && y >= 12 && y <= 21) { if (z >= 52) return (y + x) % 2 ? [40, 38, 34] : weather(paint, x, y, z, rs); return weather(paint, x, y, z, rs); } // hood and grille
      if (x >= 10 && x <= 19 && z >= 20 && z <= 44 && y >= 7 && y <= 11) return weather([70, 66, 60], x, y, z, .5); // engine and frame
      if (x >= 7 && x <= 22 && z >= 4 && z <= 21 && y >= 12 && y <= 13) return weather([60, 58, 54], x, y, z, .5); // platform
      if (x >= 11 && x <= 18 && z >= 8 && z <= 13 && y >= 18 && y <= 20) return mul([40, 38, 36], .9); // seat pan
      if (x >= 11 && x <= 18 && z >= 7 && z <= 8 && y >= 20 && y <= 26) return mul([44, 40, 36], .9); // seat back
      if (x >= 13 && x <= 16 && z >= 9 && z <= 13 && y >= 14 && y <= 17) return weather(paint, x, y, z, rs);
      if (x >= 14 && x <= 15 && z >= 18 && z <= 21 && y >= 20 && y <= 26) return [44, 42, 40]; // steering column
      if (y === 27 && Math.abs(Math.hypot(x - 14.5, z - 20) - 3) < .8) return [36, 34, 32]; // steering wheel
      if (x === 17 && z === 42 && y >= 21 && y <= 33) return weather([50, 46, 42], x, y, z, .8); // exhaust stack
      if (x >= 12 && x <= 17 && z >= 0 && z <= 4 && y >= 10 && y <= 12) return weather([66, 62, 58], x, y, z, .6); // drawbar
      return null; }, NX * S / 2, 0, NZ * S / 2); }
  if (type === 'haywagon') { // flat bed wagon on four wheels, ladder ends, a tongue; boards rotting, or a load of hay gone black
    const NX = 36, NY = 34, NZ = 72, load = lk === 1;
    return voxMesh(NX, NY, NZ, S, (x, y, z) => { const rim = [100, 92, 80];
      if ((x <= 3 || x >= 32) && wheel(y, z, 6, 14, 6, false, rim)) return wheel(y, z, 6, 14, 6, false, rim); if ((x <= 3 || x >= 32) && wheel(y, z, 6, 50, 6, false, rim)) return wheel(y, z, 6, 50, 6, false, rim);
      if (x >= 5 && x <= 30 && y >= 7 && y <= 9 && z >= 4 && z <= 60 && (z % 16 < 2 || x === 6 || x === 29)) return weather([70, 64, 56], x, y, z, .6); // frame
      if (x >= 1 && x <= 34 && y >= 10 && y <= 11 && z >= 2 && z <= 62) { if (n(x >> 2, 0, z >> 3, 4) < .1 && !load) return null; return mul(mix(WOOD, [90, 92, 80], n(x >> 2, 1, z, 5) * .6), .8 + n(x, y, z, 6) * .3 - ((x >> 2) % 2) * .06); } // bed boards (a few rotted through)
      if ((z <= 3 || (z >= 61 && z <= 62)) && y >= 12 && y <= 28 && (x % 6 < 2 || y % 6 < 1) && x >= 1 && x <= 34) return weather(DWOOD, x, y, z, .1); // ladder ends
      if (x >= 16 && x <= 19 && y >= 7 && y <= 8 && z >= 61 && z <= 71) return weather([70, 64, 56], x, y, z, .6); // tongue
      if (load && x >= 2 && x <= 33 && z >= 4 && z <= 60 && y >= 12) { const top = 26 - Math.pow((x - 17.5) / 16, 2) * 8 - n(x >> 2, 0, z >> 2, 7) * 4 - (z > 40 ? (z - 40) * .2 : 0); if (y > top) return null; const v = n(x, y, z, 8);
        return y > top - 2 ? mix([92, 86, 70], [60, 64, 50], v) : mix([128, 112, 74], [96, 88, 68], v); }
      return null; }, NX * S / 2, 0, NZ * S / 2); }
  if (type === 'roundbale') { const NX = 20, NY = 24, NZ = 24, rot = lk === 1; // axis along x, net wrap gone grey; rotting: slumped, moss on the top
    return voxMesh(NX, NY, NZ, S, (x, y, z) => { const sq = rot ? 1.25 : 1, d = Math.hypot((y - 11.5) * sq + (rot ? 2.5 : 0), z - 11.5); if (d > 11.6 - n(x >> 1, y >> 1, z >> 1, 1) * (rot ? 2 : .6)) return null; if (rot && y > 19) return null;
      const out = d > 10.3, end = x === 0 || x === NX - 1; let c = end ? mix([150, 130, 82], [112, 100, 76], n(x, y, z, 2)) : mix([132, 120, 86], [100, 96, 80], n(x, y >> 1, z, 3));
      if (end && Math.abs(Math.sin(d * 1.1)) < .25) c = mul(c, .8); if (rot && y > 14 && out) c = mix(c, [70, 84, 50], .5); if (rot) c = mul(c, .8); if (!end && out && (x % 5 === 0)) c = mul(c, .85); return c; }, NX * S / 2, 0, NZ * S / 2); }
  if (type === 'trough') { const NX = 32, NY = 10, NZ = 12, dry = lk === 1; // galvanized stock tank, rounded ends
    return voxMesh(NX, NY, NZ, S, (x, y, z) => { const ex = Math.max(0, Math.abs(x - 15.5) - 10), d = Math.hypot(ex, z - 5.5); if (d > 6) return null; const wall = d > 5 || y === 0;
      if (wall) return weather(GALV, x, y, z, .25); if (!dry && y === 7) return mix([40, 54, 34], [70, 80, 40], n(x, y, z, 2)); if (dry && y === 1) return n(x, y, z, 3) < .6 ? [96, 76, 46] : [70, 60, 44]; if (!dry && y < 7) return [30, 40, 28]; return null; }, NX * S / 2, 0, NZ * S / 2); }
  if (type === 'feeder') { if (lk === 1) { const NX = 8, NY = 10, NZ = 8; return voxMesh(NX, NY, NZ, S, (x, y, z) => { const d = Math.hypot(x - 3.5, z - 3.5); if (y < 2) return d < 4 ? weather(GALV, x, y, z, .3) : null; if (d < 2.6 - (y - 2) * .1) return weather(GALV, x, y, z, .25); if (y === 9 && d < 3) return GALV; return null; }, NX * S / 2, 0, NZ * S / 2); }
    const NX = 36, NY = 18, NZ = 36; return voxMesh(NX, NY, NZ, S, (x, y, z) => { const d = Math.hypot(x - 17.5, z - 17.5); if (d > 17.6 || d < 16.4) { if (y < 3 && d < 15 && n(x >> 1, 0, z >> 1, 4) < .35) return mix([120, 104, 70], [80, 74, 60], n(x, y, z, 5)); return null; }
      const a = Math.atan2(z - 17.5, x - 17.5); if (y <= 1 || y >= 16 || y === 8) return weather([96, 98, 92], x, y, z, .55); if (Math.floor((a + 3.2) * 9) % 2 === 0) return weather([96, 98, 92], x, y, z, .55); return null; }, NX * S / 2, 0, NZ * S / 2); }
  if (type === 'farmgate') { const NX = 66, NY = 24, NZ = 3, G = [134, 138, 136]; // 4 m tube gate on its hinge post
    const m = voxMesh(NX, NY, NZ, S, (x, y, z) => { if (x <= 1) return y <= 23 ? weather(DWOOD, x, y, z, 0) : null; if (z !== 1) return null; if (x < 3) return null;
      const tube = (y % 5 === 1 && y <= 21) || x === 3 || x === NX - 1 || Math.abs((y - 1) - (x - 3) * 20 / (NX - 4)) < .8; return tube ? weather(G, x, y, z, .35) : null; }, 0, 0, NZ * S / 2);
    if (lk === 0) return m; const g = new THREE.Group(); if (lk === 1) { m.rotation.z = -.16; m.position.y = .05; } else { m.rotation.x = -Math.PI / 2; m.position.set(.1, .06, 0); } g.add(m); return g; }
  if (type === 'barndoor') { const NX = 32, NY = 61, NZ = 2, paint = r(1) < .6 ? [140, 52, 40] : null; // one sliding leaf: vertical boards, Z brace, painted or grey
    const m = voxMesh(NX, NY, NZ, S, (x, y, z) => { const brace = z === 1 && ((y < 4 || y > 56 || (y >= 29 && y <= 31)) || (Math.abs((y - 4) - (x * 25 / 31)) < 1.2 && y < 30) || (Math.abs((y - 31) - (x * 25 / 31)) < 1.2 && y >= 30));
      if (z === 1 && !brace) return null; if (x % 6 === 5 && z === 0) return mul(DWOOD, .6); const base = paint && n(x >> 1, y >> 2, 0, 2) < .6 ? paint : [120, 112, 100]; if (y < 3 && n(x, 0, 0, 3) < .4) return null;
      return mul(base, (brace ? .85 : 1) * (.84 + n(x, y >> 1, z, 4) * .24)); }, NX * S / 2, 0, NZ * S / 2);
    if (lk === 0) return m; const g = new THREE.Group(); if (lk === 1) { m.rotation.z = .12; m.position.set(.1, -.05, 0); } else { m.rotation.x = -.22; m.position.set(0, 0, -.35); } g.add(m); return g; }
  if (type === 'plough') { const NX = 30, NY = 18, NZ = 40, disc = lk === 1;
    return voxMesh(NX, NY, NZ, S, (x, y, z) => { if (x >= 13 && x <= 16 && y >= 10 && y <= 12 && z >= 4 && z <= 39) return weather([90, 86, 80], x, y, z, .6); // beam
      if (!disc) { for (let b = 0; b < 3; b++) { const z0 = 6 + b * 11, x0 = 6 + b * 7; if (z >= z0 && z <= z0 + 8 && x >= x0 && x <= x0 + 5 && y <= 11 - (z - z0) * .4 && y >= Math.max(0, 6 - (z - z0) * .6)) return weather([84, 82, 78], x, y, z, .75); } return null; }
      for (let b = 0; b < 6; b++) { const zc = 8 + b * 5; if (Math.abs(z - zc) < 1 && Math.hypot(x - 15, y - 6) < 6.5 && x >= 2 && x <= 28) return weather([100, 96, 90], x, y, z, .7); } if (x >= 2 && x <= 28 && y === 6 && z >= 6 && z <= 34 && (x === 2 || x === 28)) return [70, 66, 60]; return null; }, NX * S / 2, 0, NZ * S / 2); }
  if (type === 'milkcans') { const NX = 22, NY = 14, NZ = 22, cans = [[5, 6, 0], [14, 5, 0], [9, 15, 0], [17, 16, 1]];
    return voxMesh(NX, NY, NZ, S, (x, y, z) => { for (const [cx, cz, tip] of cans) { if (tip) { if (Math.hypot(y - 3, z - cz) < 3.2 && x >= 10 && x <= 21) return weather(GALV, x, y, z, .4); continue; } const d = Math.hypot(x - cx, z - cz), top = y > 9 ? 2.2 + (13 - y) * .15 : 3.4; if (y <= 13 && d < top) return weather(GALV, x, y, z, .4); } return null; }, NX * S / 2, 0, NZ * S / 2); }
  if (type === 'feedsacks') { const NX = 20, NY = 9, NZ = 16; return voxMesh(NX, NY, NZ, S, (x, y, z) => { const a = Math.hypot((x - 6) / 6, (y - 2) / 3, (z - 5) / 4.5) < 1, b = Math.hypot((x - 13) / 6, (y - 2) / 3, (z - 10) / 4.5) < 1, c = Math.hypot((x - 9) / 5.5, (y - 5.5) / 2.6, (z - 7) / 4) < 1;
    if (a || b || c) return mix([170, 156, 120], [120, 110, 86], n(x, y, z, 2)); if (y === 0 && n(x, 0, z, 3) < .4 && x > 12) return [150, 130, 80]; return null; }, NX * S / 2, 0, NZ * S / 2); }
  if (type === 'scarecrow') { const NX = 20, NY = 34, NZ = 6, shirt = r(2) < .5 ? [130, 50, 44] : [70, 84, 110];
    return voxMesh(NX, NY, NZ, S, (x, y, z) => { if (x >= 9 && x <= 10 && z >= 2 && z <= 3 && y <= 26) return mul(DWOOD, .9 + n(0, y, 0, 3) * .2); if (y >= 20 && y <= 21 && z >= 2 && z <= 3) return mul(DWOOD, .9);
      if (y >= 12 && y <= 22 && x >= 3 && x <= 16 && z >= 1 && z <= 4 && (y >= 17 || (x >= 6 && x <= 13))) return (x + y) % 4 === 0 ? mul(shirt, .6) : mul(shirt, .85 + n(x, y, z, 4) * .2); // shirt, sleeves out on the crossbar
      if (Math.hypot(x - 9.5, y - 25, z - 2.5) < 2.6) return [168, 150, 104]; if (y >= 27 && y <= 28 && Math.hypot(x - 9.5, z - 2.5) < 4) return [120, 104, 70]; if (y >= 29 && y <= 30 && Math.hypot(x - 9.5, z - 2.5) < 2) return [120, 104, 70]; return null; }, NX * S / 2, 0, NZ * S / 2); }
  if (type === 'wheelbarrow') { const NX = 12, NY = 10, NZ = 24; return voxMesh(NX, NY, NZ, S, (x, y, z) => { if (x >= 5 && x <= 6 && Math.hypot(y - 3, z - 20) < 3.2) return TYRE;
    const tray = y >= 4 && y <= 9 && z >= 6 + (9 - y) * .6 && z <= 19 - (9 - y) * .3 && x >= 1 + (9 - y) * .2 && x <= 10 - (9 - y) * .2; if (tray && (y === 4 || x <= 1 + (9 - y) * .2 + 1 || x >= 10 - (9 - y) * .2 - 1 || z <= 7 + (9 - y) * .6 || z >= 18 - (9 - y) * .3)) return weather([90, 104, 96], x, y, z, .55);
    if ((x === 2 || x === 9) && y >= 3 && y <= 5 && z <= 18) return weather([70, 66, 60], x, y, z, .6); if ((x === 2 || x === 9) && y <= 3 && z >= 8 && z <= 9) return [60, 56, 52]; return null; }, NX * S / 2, 0, NZ * S / 2); }
  if (type === 'farmtank') { const NX = 34, NY = 34, NZ = 18; // 300 gallon farm fuel tank up on its stand, gravity hose hanging down
    return voxMesh(NX, NY, NZ, S, (x, y, z) => { if (Math.hypot(y - 26, z - 9) < 8 && x >= 1 && x <= 32) return weather(r(3) < .5 ? [150, 60, 44] : [170, 166, 150], x, y, z, .35);
      if ((x === 4 || x === 29) && (z === 3 || z === 15) && y <= 19) return weather([80, 76, 70], x, y, z, .6); if ((x === 4 || x === 29) && y === 8 && z >= 3 && z <= 15) return [80, 76, 70];
      if (x === 30 && z === 9 && y >= 6 && y <= 18) return [30, 30, 30]; if (x >= 29 && x <= 31 && y >= 4 && y <= 6 && z >= 8 && z <= 10) return [60, 58, 54]; return null; }, NX * S / 2, 0, NZ * S / 2); }
  return null; }
