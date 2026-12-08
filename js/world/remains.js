// Human remains for the hospital pack: one jointed body (the same voxel parts the infected use, so proportions match the
// characters) posed by presets, as a skeleton in rags or a decayed corpse in an outfit; plus skull, loose bones and a bone pile.
// Placed remains store kind, outfit and pose, so later model changes update every copy already placed.
import * as THREE from 'three';
import { zLook, zParts, ZMATS } from '../infected.js';
import { voxMesh } from '../props.js';

export const REMAINS_KINDS = { skeleton: 'Skeleton', corpse: 'Corpse', fresh: 'Recent body' };
export const REMAINS_OUTFITS = { patient: 'Hospital gown', nurse: 'Nurse scrubs', surgeon: 'Surgeon', doctor: 'Doctor', security: 'Security guard', civilian: 'Civilian' };
// pose presets: rig turn, height and offset, then part rotations [x, y, z] in radians. Faces are toward local -z.
export const POSES = {
  back: { name: 'On its back', rig: [Math.PI / 2, 0, 0], y: .17, z: -.88, p: { aL: [.2, 0, -.35], aR: [.15, 0, .5], lL: [0, 0, -.12], lR: [0, 0, .1], head: [0, .5, 0] } },
  down: { name: 'Face down', rig: [-Math.PI / 2, 0, 0], y: .17, z: .88, p: { aL: [2.4, 0, -.3], aR: [.3, 0, .4], lL: [0, 0, -.1], lR: [.2, 0, .14], head: [0, 1.1, 0] } },
  curled: { name: 'Curled on its side', rig: [0, 0, Math.PI / 2], y: .2, x: .62, p: { body: [-.45, 0, 0], head: [-.5, 0, 0], aL: [1.2, 0, 0], aR: [1.5, 0, .2], lL: [1.45, 0, 0], lR: [1.25, 0, 0] } },
  wall: { name: 'Sitting against a wall', rig: [0, 0, 0], y: -.66, z: 0, p: { body: [.18, 0, .06], head: [-.6, .2, .1], aL: [.15, 0, -.25], aR: [.35, 0, .3], lL: [1.52, 0, -.08], lR: [1.4, 0, .12] } },
  chair: { name: 'Slumped in a chair', rig: [0, 0, 0], y: -.7, z: .06, p: { body: [-.4, 0, .08], head: [-.7, .3, 0], aL: [-.1, 0, -.12], aR: [.55, 0, .05], lL: [.8, 0, -.05], lR: [.7, 0, .08] } },
  bed: { name: 'In bed', rig: [Math.PI / 2, 0, 0], y: .17, z: -.9, p: { aL: [.05, 0, -.06], aR: [.5, 0, .12], head: [-.2, .3, 0], lL: [0, 0, -.04], lR: [0, 0, .04] } },
  under: { name: 'Under a bed', rig: [-Math.PI / 2, 0, 0], y: .14, z: .88, p: { aR: [2.9, 0, .1], aL: [.2, 0, -.2], head: [0, -1.2, 0], lL: [0, 0, -.2], lR: [0, 0, .05] } },
  stairs: { name: 'Across the stairs', rig: [Math.PI / 2 + .5, 0, 0], y: .62, z: -.75, p: { aL: [.6, 0, -.6], aR: [-.2, 0, .9], lL: [.3, 0, -.15], lR: [-.25, 0, .1], head: [.3, .4, 0] } },
  reach: { name: 'Reaching for a door', rig: [-Math.PI / 2, 0, 0], y: .17, z: .88, p: { aR: [3.05, 0, .05], aL: [2.7, 0, -.15], head: [-.35, .3, 0], lL: [0, 0, -.06], lR: [.35, 0, .12] } },
};
// which poses sit on furniture: the prop placer puts them at seat or mattress height
export const POSE_SURF = { chair: 'seat', bed: 'bed' };

export function remainsModel(o, sd) { const kind = o.kind || 'skeleton', P = POSES[o.pose] || POSES.back;
  const L = zLook('walker', sd, { skel: kind === 'skeleton', outfit: o.outfit || 'patient', head: kind === 'skeleton' ? 'skull' : kind === 'fresh' ? 'normal' : 'decayed', body: 'avg' }); L.dead = true; L.hair = kind === 'skeleton' ? null : L.hair; L.veins = false;
  const D = zParts(L), g = new THREE.Group(), rig = new THREE.Group(), parts = {}; g.add(rig);
  for (const k of ['lL', 'lR', 'body', 'aL', 'aR', 'head']) { const piv = new THREE.Group(), up = k === 'head' || k[0] === 'a'; const a = D[k].at, b = D.body.at;
    if (up) piv.position.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]); else piv.position.set(...a);
    const m = new THREE.Mesh(D[k].geo, ZMATS); m.castShadow = m.receiveShadow = true; piv.add(m); (up ? parts.body : rig).add(piv); parts[k] = piv; }
  for (const [k, r] of Object.entries(P.p)) parts[k].rotation.set(r[0], r[1], r[2]);
  // missing pieces on old skeletons: a hand or a lower arm gone, now and then
  if (kind === 'skeleton' && ((sd >> 3) % 4) === 0) parts.aL.visible = false;
  rig.rotation.set(P.rig[0], P.rig[1], P.rig[2]); rig.position.set(P.x || 0, P.y || 0, P.z || 0); return g; }

// ---- loose bones (2.5 cm voxels) ----
const S = 1 / 40, BONE = [212, 200, 170], BONE2 = [176, 160, 126], DIRT = [110, 96, 70];
const h3 = (x, y, z, s = 0) => { let h = (x * 374761393 + y * 1103515245 + z * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const tone = (x, y, z, s) => { const k = h3(x, y, z, s); const c = k < .15 ? DIRT : k < .45 ? BONE2 : BONE; return [c[0] * (.92 + k * .12), c[1] * (.92 + k * .12), c[2] * (.92 + k * .12)]; };
// skull 9 wide, 9 tall, 11 deep, face toward +z: rounded cranium, eye sockets, nasal hole, cheekbones, upper teeth, separate jaw
function skullCell(x, y, z, s, ox = 0, oz = 0, jaw = true) { x -= ox; z -= oz; const cx = 4, cy = 5, cz = 5;
  const d = ((x - cx) / 4.6) ** 2 + ((y - cy) / 4.2) ** 2 + ((z - cz) / 5.4) ** 2; const face = z >= 8;
  if (y >= 3 && d <= 1 && !(d < .55 && !face)) { if (face && y >= 5 && y <= 6 && (x === 2 || x === 3 || x === 5 || x === 6)) return null; if (face && y === 4 && x === 4) return null;
    if (face && y === 3 && x >= 2 && x <= 6) return x % 2 ? [226, 220, 196] : [150, 136, 110]; return tone(x, y, z, s); }
  if (jaw && y >= 1 && y <= 2 && z >= 5 && z <= 10 && x >= 1 && x <= 7 && !(x >= 2 && x <= 6 && z < 9)) return y === 2 && z === 10 && x >= 2 && x <= 6 ? (x % 2 ? [226, 220, 196] : [150, 136, 110]) : tone(x, y, z, s + 1);
  return null; }
// long bone along x: knuckled ends, thinner shaft
const longBone = (x, y, z, len, s) => { if (x < 0 || x >= len) return null; const end = x < 2 || x >= len - 2; const r = end ? 1.3 : .7; return (y - 1) ** 2 + (z - 1) ** 2 <= r * r + .3 ? tone(x, y, z, s) : null; };
export function boneModel(type, seed) { const s = seed % 997;
  if (type === 'skull') return voxMesh(9, 10, 11, S, (x, y, z) => skullCell(x, y, z, s), 9 * S / 2, 0, 11 * S / 2);
  if (type === 'bones') { const B2 = [[0, 0, 1, 18, .3], [2, 0, 7, 15, -.5], [9, 0, 12, 12, .9]]; // femur, shin, arm bone laid around
    return voxMesh(22, 3, 18, S, (x, y, z) => { for (const [bx, by, bz, len, a] of B2) { const dx = x - bx, dz = z - bz, u = Math.round(dx * Math.cos(a) + dz * Math.sin(a)), v = Math.round(-dx * Math.sin(a) + dz * Math.cos(a)) + 1; const c = longBone(u, y - by, v, len, s); if (c) return c; }
      // two ribs as arcs
      for (const [rx, rz] of [[14, 2], [17, 4]]) { const d = Math.hypot(x - rx, (z - rz) * 1.4); if (y === 0 && d > 3.3 && d < 4.3 && x < rx + 1) return tone(x, y, z, s + 2); } return null; }, 22 * S / 2, 0, 18 * S / 2); }
  // bone pile: skull on a heap of long bones and ribs
  return voxMesh(24, 12, 22, S, (x, y, z) => { const sk = skullCell(x, y - 3, z, s, 8, 6, false); if (sk) return sk;
    for (let i = 0; i < 9; i++) { const a = h3(i, 1, 1, s) * Math.PI, bx = 2 + h3(i, 2, 1, s) * 8, bz = 2 + h3(i, 3, 1, s) * 8, by = Math.floor(h3(i, 4, 1, s) * 3), len = 10 + Math.floor(h3(i, 5, 1, s) * 9);
      const dx = x - bx, dz = z - bz, u = Math.round(dx * Math.cos(a) + dz * Math.sin(a)), v = Math.round(-dx * Math.sin(a) + dz * Math.cos(a)) + 1; const c = longBone(u, y - by, v, len, s + i); if (c) return c; }
    const hx = x - 11, hz = z - 11; if (y <= 1 && hx * hx + hz * hz < 60 && h3(x, y, z, s + 9) < .35) return tone(x, y, z, s + 3); return null; }, 24 * S / 2, 0, 22 * S / 2); }
