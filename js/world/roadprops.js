// Phase B6: voxel models for things on the roads: W-beam guardrail sections, sandbag walls, sawhorse barricades. Built with the
// voxMesh/h3 that props.js passes in (props.js imports this file, so this one imports nothing from it). Signs and wrecks are in
// decor.js (signs need canvas text, wrecks reuse the car models).
import * as THREE from 'three';
export const ROAD_LOOKS = {
  guardrail: ['Rusty', 'Bent (hit)', 'Flattened'], sandbags: ['Wall', 'Slumped, burst bags'], roadblock: ['Standing', 'Knocked over'],
  rsign: ['Stop', 'Speed limit 55', 'Speed limit 35', 'Route 9 shield', 'Curve ahead', 'Evacuation route', 'Quarantine zone', 'Riverside distance', 'Bridge ices before road', 'Bridge out', 'Road name', 'Handmade warning'],
  wreck: ['Sedan', 'Pickup', 'Station wagon', 'Police car', 'Burned out', 'SUV', 'Van', 'Ambulance, doors open', 'School bus']
};
export const RSIGN_KINDS = ['stop', 'speed55', 'speed35', 'route', 'curve', 'evac', 'quar', 'town', 'bridgeice', 'bridgeout', 'county', 'hand'];
export const WRECK_KINDS = ['sedan', 'pickup', 'wagon', 'police', 'burnt', 'suv', 'van', 'ambopen', 'bus'];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function roadModel(type, seed, lk, voxMesh, h3) {
  const r = k => h3(seed, k, 71), n = (x, y, z, k = 0) => h3(x, y, z, seed + k);
  if (type === 'guardrail') { // 4 m of W-beam on two treated wood posts; the beam faces -z (the road), posts behind it
    const S = 1 / 16, NX = 64, NY = 13, NZ = 7, bent = lk === 1, flat = lk === 2, GAL = [150, 152, 148], RUST = [120, 72, 44], POST = [86, 70, 54];
    const dent = x => bent ? Math.max(0, 3.2 * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - 14 - r(1) * 6) / 34)))) : 0;
    return voxMesh(NX, NY, NZ, S, (x, y, z) => {
      if (flat) { // beam lying in the grass, posts snapped off
        if ((x % 32 === 8 || x % 32 === 9) && z >= 3 && z <= 5 && y <= 2 + (n(x, 0, 0, 3) < .5 ? 1 : 0)) return mul(POST, .8 + n(x, y, z) * .3);
        if (y <= 1 && z <= 3 && (x + Math.round(r(4) * 3)) % 64 > 2) { if (n(x >> 2, y, z, 5) < .08) return null; const c = n(x >> 1, y, z >> 1, 6) < .4 ? mix(GAL, RUST, .7) : GAL; return mul(c, y === 1 ? 1 : .8); } return null; }
      if ((x % 32 === 8 || x % 32 === 9) && z >= 3 && z <= 5 && y <= 11) { const lean = bent && x > 20 && x < 48 ? 1 : 0; if (lean && y > 8 && z === 3) return null; return mul(POST, (.8 + n(x, y >> 1, z) * .3) * (y < 2 ? .7 : 1)); } // posts
      if ((x % 32 === 8 || x % 32 === 9) && z === 2 && y >= 7 && y <= 10) return mul(POST, .7); // blockouts
      const dz = Math.round(dent(x)); if (y < 7 || y > 10) return null; const prof = y === 7 || y === 10 ? 0 : 1; // W profile: two ridges, a groove between
      if (z !== prof + dz && !(z === prof + dz + 1 && y === 8)) return null; if (bent && dent(x) > 2.6 && y === 10 && n(x, 1, 1, 7) < .5) return null; // torn top edge where it was hit
      let c = GAL; const rs = n(x >> 1, y, 0, 8); if (rs < .3 + (y === 7 ? .2 : 0)) c = mix(GAL, RUST, .4 + rs); if (n(x, y >> 1, 0, 9) < .05) c = [196, 188, 120]; // rust, the odd faded reflector sticker
      return mul(c, prof ? .78 : 1); }, NX * S / 2, 0, 0); }
  if (type === 'sandbags') { // a 3 m wall of sandbags, three courses, staggered; slumped: the top course spilled, bags burst
    const S = 1 / 16, NX = 48, NY = 14, NZ = 12, slump = lk === 1, TAN = [150, 136, 100], DK = [112, 100, 72];
    return voxMesh(NX, NY, NZ, S, (x, y, z) => { const row = Math.floor(y / 4.6), yy = y - row * 4.6, off = row % 2 ? 5 : 0, bx = (x + off) % 10, bag = Math.floor((x + off) / 10);
      if (slump && row === 2) { if (z < 5 || n(bag, 2, 0, 1) < .5) return null; } if (row > 2) return null;
      const w = row === 0 ? 12 : row === 1 ? 10 : 8, z0 = (NZ - w) / 2; if (z < z0 || z >= z0 + w) return null;
      const round = (bx === 0 || bx === 9) && (yy < .8 || yy > 3.6); if (round || bx === 0 && (z === z0 || z === z0 + w - 1)) return null;
      if (slump && n(bag, row, 0, 2) < .25 && yy > 2.5) return null; const c = n(bag, row, 1, 3) < .4 ? DK : TAN; return mul(c, .82 + n(x, y, z, 4) * .25 - (yy < .8 ? .12 : 0)); }, NX * S / 2, 0, NZ * S / 2); }
  if (type === 'roadblock') { // sawhorse barricade: striped board on two A-frame legs (knocked over: lying on its face)
    const S = 1 / 16, NX = 48, NY = 18, NZ = 12, down = lk === 1, OR = [214, 110, 40], WH = [226, 222, 210], LEG = [120, 112, 100];
    const m = voxMesh(NX, NY, NZ, S, (x, y, z) => { const leg = (x >= 4 && x <= 6) || (x >= 41 && x <= 43);
      if (leg) { const zc = 6 + (y - 17) * .3; if (Math.abs(z - zc) < 1.2 || Math.abs(z - (12 - zc)) < 1.2) return mul(LEG, .8 + n(x, y, z) * .3); }
      if (y >= 12 && y <= 16 && z >= 5 && z <= 6) { if (y === 12 || y === 16) return mul(LEG, .9); const st = Math.floor((x + y) / 5) % 2; let c = st ? OR : WH; if (n(x >> 1, y, z, 3) < .18) c = mix(c, [90, 80, 66], .6); return mul(c, .85 + n(x, y, z, 4) * .2); }
      return null; }, NX * S / 2, 0, NZ * S / 2);
    if (!down) return m; const g = new THREE.Group(); m.rotation.x = Math.PI / 2 - .08; m.position.y = .12; m.position.z = -.5; g.add(m); return g; }
  return null;
}
