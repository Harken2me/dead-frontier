// Phase B5 far terrain: the land past the block view, so hills, the river valley and forest show to the horizon instead of fog.
// Four rings around the player, each twice as wide as the one inside it with half the detail (4 m cells to 128 m, 8 m to 256 m,
// 16 m to 512 m, 32 m to 1 km). How far it reaches is a setting (Off, 256 m, 512 m, 1 km), by device by default.
// Heights and colours come from the world plan (the terrain worker works each ring out), so the far land is the same land you
// walk into. Wherever block chunks are built the far mesh sinks well under them (a small mask of built chunks), and forest rises into a
// soft canopy a little past the last real trees.
import * as THREE from 'three';
import * as Wd from '../world.js';
import { state, hooks } from '../core/state.js';
import { isTouch } from '../core/util.js';
import { scene, setFarView, chunkStats, chunks, chunkRev } from '../core/render.js';
import { M, farRequest } from './foothills.js';
import { farSample } from './fhplan.js';

export const FAR_LEVELS = [{ step: 4, half: 128 }, { step: 8, half: 256 }, { step: 16, half: 512 }, { step: 32, half: 1024 }];
const N = 64, MS = 64; // cells per ring side; built-chunk mask size (chunks)
let dist = 0, rings = [], maskRev = -1, maskCx = 1e9, maskCz = 1e9, reqId = 0; const maskData = new Uint8Array(MS * MS);
const mask = new THREE.DataTexture(maskData, MS, MS, THREE.RedFormat, THREE.UnsignedByteType); mask.magFilter = mask.minFilter = THREE.NearestFilter; mask.needsUpdate = true;
const FU = { uP: { value: new THREE.Vector2() }, uR: { value: 90 }, uMask: { value: mask }, uMaskO: { value: new THREE.Vector2() } };
export const farStats = { requests: 0, built: 0, lastMs: 0 }; export const farDbg = { noMask: false, noInner: false };

function makeMat() { const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); /* double sided: a view ray that slips under the skin at a seam (block edge or ring edge) hits its back instead of showing sky */
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, FU, { uInner: m.userData.uInner, uLift: m.userData.uLift });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCan; uniform vec2 uP; uniform float uR; varying vec2 vW; uniform sampler2D uMask; uniform vec2 uMaskO; uniform float uLift;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wq = modelMatrix * vec4(transformed, 1.0); vW = wq.xz; transformed.y += aCan * smoothstep(uR, uR + 48.0, distance(wq.xz, uP));\n{ vec2 mv = floor(wq.xz / 16.0) - uMaskO; if (mv.x >= 0.0 && mv.y >= 0.0 && mv.x < 64.0 && mv.y < 64.0 && texture2D(uMask, (mv + .5) / 64.0).r > .5) transformed.y += uLift; } /* under built chunks: sink the skin well below the blocks, which then hide it by depth */');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uInner; varying vec2 vW;')
      .replace('void main() {', `void main() {
  if (uInner.w > 0.5 && abs(vW.x - uInner.x) < uInner.z && abs(vW.y - uInner.y) < uInner.z) discard; /* the finer ring inside draws this */
  /* no cut-out under built chunks: the far skin is sunk well below them (vertex shader) and the blocks hide it by depth. A discard there let view rays slip under the skin at the block edge and show sky. */`); };
  m.customProgramCacheKey = () => 'farland'; m.userData.uInner = { value: new THREE.Vector4() }; m.userData.uLift = { value: 6 }; return m; }

function makeRing(L, k) { const n = N + 1, g = new THREE.BufferGeometry(), pos = new Float32Array(n * n * 3), idx = new Uint32Array(N * N * 6);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = (j * n + i) * 3; pos[q] = i * L.step; pos[q + 2] = j * L.step; }
  let t = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx[t++] = a; idx[t++] = c; idx[t++] = b; idx[t++] = b; idx[t++] = c; idx[t++] = d; }
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3)); g.setAttribute('aCan', new THREE.BufferAttribute(new Float32Array(n * n), 1));
  const mat = makeMat(); mat.userData.uLift.value = -(12 + L.step); const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = -1; mesh.userData.far = true; scene.add(mesh);
  return { L, k, mesh, mat, x0: null, z0: null, want: null, pend: 0 }; }

export function initFar() { if (rings.length) return; rings = FAR_LEVELS.map(makeRing); hooks.farData = onData; hooks.setFar = setFarDist; setFarDist(hooks.SET?.far ?? 0); }
// d: 0 = by device (512 m on phones and tablets, 1 km on computers), -1 = off, otherwise metres
export function setFarDist(d) { dist = d === -1 ? 0 : d > 0 ? d : isTouch ? 512 : 1024; setFarView(dist ? dist + 64 : 0); for (const R of rings) { R.on = dist > 0 && R.L.half <= Math.max(dist, 128); if (!R.on) R.mesh.visible = false; } }
export const farDist = () => dist;

function onData(r) { const R = rings[r.lvl]; if (!R || !R.want || R.want[0] !== r.x0 || R.want[1] !== r.z0) return; R.pend = 0; fill(R, r.x0, r.z0, r.h, r.col, r.can, r.wat); }
function fill(R, x0, z0, h, col, can, wat) { const t0 = performance.now(), g = R.mesh.geometry, n = N + 1, P = g.attributes.position.array, Nn = g.attributes.normal.array, C = g.attributes.color.array, A = g.attributes.aCan.array, s = R.L.step;
  const drop = .35 + R.k * .25; /* a touch under the real ground, coarser rings a little lower, so seams never poke through */
    for (let k = 0; k < n * n; k++) { P[k * 3 + 1] = h[k] - (wat[k] ? 0 : drop); for (let c = 0; c < 3; c++) C[k * 3 + c] = Math.pow(col[k * 3 + c] / 255, 2.2); A[k] = can[k]; }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, hl = h[j * n + Math.max(0, i - 1)], hr = h[j * n + Math.min(n - 1, i + 1)], hd = h[Math.max(0, j - 1) * n + i], hu = h[Math.min(n - 1, j + 1) * n + i];
    let nx = hl - hr, ny = 2 * s, nz = hd - hu; const l = Math.hypot(nx, ny, nz); Nn[k * 3] = nx / l; Nn[k * 3 + 1] = ny / l; Nn[k * 3 + 2] = nz / l; }
  for (const a of ['position', 'normal', 'color', 'aCan']) g.attributes[a].needsUpdate = true;
  R.x0 = x0; R.z0 = z0; R.mesh.position.set(x0, 0, z0); R.mesh.visible = R.on; farStats.built++; farStats.lastMs = Math.round(performance.now() - t0); }

// each frame: ask for rings whose snapped centre moved, keep the inner-ring cut-outs and the built-chunk mask current
export function farTick(px, pz) { if (!rings.length || !dist || !M) return; FU.uP.value.set(px, pz); FU.uR.value = chunkStats().viewR * 16 - 8;
  for (const R of rings) { if (!R.on) continue; const sn = R.L.step * 2, cx = Math.round(px / sn) * sn, cz = Math.round(pz / sn) * sn, x0 = cx - R.L.half, z0 = cz - R.L.half;
    if (R.want && R.want[0] === x0 && R.want[1] === z0) { if (R.pend && performance.now() - R.pend > 4000) R.want = null; continue; } R.want = [x0, z0];
    const msg = { id: ++reqId, lvl: R.k, x0, z0, n: N, step: R.L.step }; if (farRequest(msg)) { R.pend = performance.now(); farStats.requests++; }
    else { const n = N + 1, h = new Float32Array(n * n), col = new Uint8Array(n * n * 3), can = new Float32Array(n * n), wat = new Uint8Array(n * n); /* no worker: work it out here */
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, s = farSample(M, x0 + i * R.L.step, z0 + j * R.L.step, Math.max(4, R.L.step >> 1)); h[k] = s.h; col.set(s.c.map(v => Math.max(0, Math.min(255, v))), k * 3); can[k] = s.canopy; wat[k] = s.water ? 1 : 0; }
      fill(R, x0, z0, h, col, can, wat); } }
  // ring k skips what ring k-1 (when it is drawn) covers, minus one of its cells so the two overlap a little
  for (let k = 0; k < rings.length; k++) { const R = rings[k], I = k > 0 ? rings[k - 1] : null, u = R.mat.userData.uInner.value;
    if (I && I.on && I.mesh.visible && I.x0 !== null && !farDbg.noInner) u.set(I.x0 + I.L.half, I.z0 + I.L.half, I.L.half - I.L.step, 1); else u.set(0, 0, 0, 0); }
  if (chunkRev.n !== maskRev || Math.floor(px / 16) !== maskCx || Math.floor(pz / 16) !== maskCz) { maskRev = chunkRev.n; maskCx = Math.floor(px / 16); maskCz = Math.floor(pz / 16); /* re-cut as soon as the built set changes: a stale mask leaves holes where chunks were just dropped */ const ox = Math.floor(px / 16) - MS / 2, oz = Math.floor(pz / 16) - MS / 2; maskData.fill(0);
    for (const c of chunks.values()) { const i = c.cx - ox, j = c.cz - oz; if (i >= 0 && j >= 0 && i < MS && j < MS) maskData[j * MS + i] = 255; }
    FU.uMaskO.value.set(farDbg.noMask ? -9999 : ox, oz); mask.needsUpdate = true; } }
export const dbgRings = () => rings.map(R => ({ on: R.on, vis: R.mesh.visible, want: R.want, x0: R.x0, z0: R.z0, pend: R.pend ? Math.round(performance.now() - R.pend) : 0, inner: R.mat.userData.uInner.value.toArray().map(v => Math.round(v)) }));
