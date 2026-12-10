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
import { steadShapes } from './fhfarm.js';
import { RW, SH } from './fhroads.js';

export const FAR_LEVELS = [{ step: 4, half: 128 }, { step: 8, half: 256 }, { step: 16, half: 512 }, { step: 32, half: 1024 }];
const N = 64, MS = 64; // cells per ring side; built-chunk mask size (chunks)
let dist = 0, rings = [], maskRev = -1, maskCx = 1e9, maskCz = 1e9, reqId = 0; const maskData = new Uint8Array(MS * MS);
const mask = new THREE.DataTexture(maskData, MS, MS, THREE.RedFormat, THREE.UnsignedByteType); mask.magFilter = mask.minFilter = THREE.NearestFilter; mask.needsUpdate = true;
const FU = { uP: { value: new THREE.Vector2() }, uR: { value: 90 }, uMask: { value: mask }, uMaskO: { value: new THREE.Vector2() }, uSkyC: { value: new THREE.Color() } };
// B7 fragment detail: value noise for tree crowns seen from afar (lit tops, dark gaps between them), faded out with distance before it
// can shimmer; crop rows on the dead corn and wheat (2 m apart, along x like the real fields) faded where a pixel spans a row; water darker
const NOISE = `float fh2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fh2(i), fh2(i + vec2(1, 0)), f.x), mix(fh2(i + vec2(0, 1)), fh2(i + 1.0), f.x), f.y); }`;
const FAR_FRAG = `{ float fd = distance(vW, uP);
  if (vFar.x > .8) { float n = fvn(vW / 3.2) * .62 + fvn(vW / 1.3 + 17.0) * .38, fw = (1.0 - smoothstep(180.0, 650.0, fd)) * smoothstep(.8, 4.0, vFar.x); diffuseColor.rgb *= mix(1.0, .68 + n * .62, fw); }
  if (vFar.z > .5) { float aa = clamp(1.0 - fwidth(vW.y) * 1.4, 0.0, 1.0); diffuseColor.rgb *= 1.0 + sin(vW.y * 3.14159) * .14 * aa * vFar.z; }
  diffuseColor.rgb *= 1.0 - vFar.y * .5; }`; /* the river's bright surface is its own ribbon (riverFar) */
export const farStats = { requests: 0, built: 0, lastMs: 0 }; export const farDbg = { noMask: false, noInner: false };

function makeMat() { const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); /* double sided: a view ray that slips under the skin at a seam (block edge or ring edge) hits its back instead of showing sky */
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, FU, { uInner: m.userData.uInner, uLift: m.userData.uLift });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCan; attribute float aWat; attribute float aRow; uniform vec2 uP; uniform float uR; varying vec2 vW; varying vec3 vFar; uniform sampler2D uMask; uniform vec2 uMaskO; uniform float uLift;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wq = modelMatrix * vec4(transformed, 1.0); vW = wq.xz; vFar = vec3(aCan, aWat, aRow);\n{ vec2 mv = floor(wq.xz / 16.0) - uMaskO; if (mv.x >= 0.0 && mv.y >= 0.0 && mv.x < 64.0 && mv.y < 64.0 && texture2D(uMask, (mv + .5) / 64.0).r > .5) transformed.y += uLift; else transformed.y += aCan; } /* B7: the canopy stands at full height right up to the built chunks, so there is no dip (the old grey shelf) where the real trees stop */ /* under built chunks: sink the skin well below the blocks, which then hide it by depth */');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uInner; uniform vec2 uP; uniform vec3 uSkyC; varying vec2 vW; varying vec3 vFar;\n' + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FAR_FRAG)

      .replace('void main() {', `void main() {
  if (uInner.w > 0.5 && abs(vW.x - uInner.x) < uInner.z && abs(vW.y - uInner.y) < uInner.z) discard; /* the finer ring inside draws this */
  /* no cut-out under built chunks: the far skin is sunk well below them (vertex shader) and the blocks hide it by depth. A discard there let view rays slip under the skin at the block edge and show sky. */`); };
  m.customProgramCacheKey = () => 'farland'; m.userData.uInner = { value: new THREE.Vector4() }; m.userData.uLift = { value: 6 }; return m; }

function makeRing(L, k) { const n = N + 1, g = new THREE.BufferGeometry(), pos = new Float32Array(n * n * 3), idx = new Uint32Array(N * N * 6);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = (j * n + i) * 3; pos[q] = i * L.step; pos[q + 2] = j * L.step; }
  let t = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx[t++] = a; idx[t++] = c; idx[t++] = b; idx[t++] = b; idx[t++] = c; idx[t++] = d; }
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3)); g.setAttribute('aCan', new THREE.BufferAttribute(new Float32Array(n * n), 1)); g.setAttribute('aWat', new THREE.BufferAttribute(new Float32Array(n * n), 1)); g.setAttribute('aRow', new THREE.BufferAttribute(new Float32Array(n * n), 1));
  const mat = makeMat(); mat.userData.uLift.value = -(12 + L.step); const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = -1; mesh.userData.far = true; scene.add(mesh);
  return { L, k, mesh, mat, x0: null, z0: null, want: null, pend: 0 }; }

export function initFar() { if (rings.length) return; rings = FAR_LEVELS.map(makeRing); try { roadsFar(); } catch (e) { console.warn('far roads', e); } hooks.farData = onData; hooks.setFar = setFarDist; setFarDist(hooks.SET?.far ?? 0); }
// d: 0 = by device (512 m on phones and tablets, 1 km on computers), -1 = off, otherwise metres
export function setFarDist(d) { dist = d === -1 ? 0 : d > 0 ? d : isTouch ? 512 : 1024; setFarView(dist ? dist + 64 : 0); for (const R of rings) { R.on = dist > 0 && R.L.half <= Math.max(dist, 128); if (!R.on) R.mesh.visible = false; } if (roadMesh) roadMesh.visible = dist > 0; if (riverMesh) riverMesh.visible = dist > 0; if (FU.uFarD) FU.uFarD.value = dist; }
export const farDist = () => dist;

// B7 landmarks: the roads (asphalt ribbon with a shoulder and an embankment skirt) and the bridges (deck slab and piers down to the river)
// as one far mesh, so the highway and its bridge can be followed across the valley from a ridge. Hidden wherever the real blocks are built.
let roadMesh = null, riverMesh = null; export const farRoadStats = { tris: 0 };
const RIVC = new THREE.Color(), WATC = new THREE.Color(.05, .075, .075);
function roadsFar() { const net = M && M.net; if (!net) return; const P = [], C = [], WL = Wd.GY;
  const col = (k, br) => br ? [.16, .155, .15] : k === 2 ? [.2, .16, .11] : [.075, .072, .07], sh = [.14, .13, .1];
  const quad = (a, b, c, d, cl) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) C.push(...cl); };
  for (const r of net.roads) { const w = RW[r.kind], fw = w + SH[r.kind], every = r.kind === 2 ? 3 : 2;
    for (let i = 0; i + every < r.n; i += every) { const j = i + every; if (r.br[i] === 2 || r.br[j] === 2) continue; /* the blown bridge: a gap */
      const dx = r.x[j] - r.x[i], dz = r.z[j] - r.z[i], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, bridge = r.br[i] === 1 || r.br[j] === 1;
      const at = (q, o, y) => [r.x[q] + nx * o, y, r.z[q] + nz * o], hi = r.h[i] + .06, hj = r.h[j] + .06, c = col(r.kind, bridge);
      quad(at(i, -w, hi), at(i, w, hi), at(j, w, hj), at(j, -w, hj), c);
      if (bridge) { const t = 1.3; quad(at(i, w, hi), at(i, w, hi - t), at(j, w, hj - t), at(j, w, hj), [.2, .19, .18]); quad(at(i, -w, hi - t), at(i, -w, hi), at(j, -w, hj), at(j, -w, hj - t), [.2, .19, .18]); continue; }
      for (const sd of [-1, 1]) { quad(at(i, sd * w, hi), at(i, sd * fw, hi - .15), at(j, sd * fw, hj - .15), at(j, sd * w, hj), sh); /* shoulder, then a skirt down so a road over a dip reads as an embankment, not a floating strip */
        quad(at(i, sd * fw, hi - .15), at(i, sd * (fw + 2.5), hi - 3.5), at(j, sd * (fw + 2.5), hj - 3.5), at(j, sd * fw, hj - .15), [.09, .1, .06]); } } }
  // B8 farmsteads: house and barn walls with their roofs, silos and bins, so farms read from the ridges as more than a field
  const FC = { house: [.5, .48, .44], barn: [.3, .1, .075], shed: [.26, .24, .21], pole: [.34, .34, .33], silo: [.46, .44, .4], bin: [.5, .51, .5] }, RC = [.11, .1, .1], RB = [.2, .14, .11];
  for (const S of M.steads || []) for (const b of steadShapes(S)) { const c = FC[b.kind];
    if (b.cyl) { const n = 10; for (let k = 0; k < n; k++) { const a0 = k / n * 6.283, a1 = (k + 1) / n * 6.283, p0 = [b.x + Math.cos(a0) * b.r, b.z + Math.sin(a0) * b.r], p1 = [b.x + Math.cos(a1) * b.r, b.z + Math.sin(a1) * b.r];
        quad([p0[0], b.y1, p0[1]], [p0[0], b.y0, p0[1]], [p1[0], b.y0, p1[1]], [p1[0], b.y1, p1[1]], c.map(v => v * (.8 + .2 * Math.cos(a0 - 2.4)))); quad([p0[0], b.y1, p0[1]], [p1[0], b.y1, p1[1]], [b.x, b.y1 + b.r * .7, b.z], [b.x, b.y1 + b.r * .7, b.z], [.36, .36, .35]); } continue; }
    const { x0, x1, z0, z1, y0, y1 } = b, v = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    for (let e = 0; e < 4; e++) { const [ax0, az0] = v[e], [ax1, az1] = v[(e + 1) % 4]; quad([ax0, y1, az0], [ax0, y0, az0], [ax1, y0, az1], [ax1, y1, az1], c.map(q => q * (e % 2 ? .82 : 1))); }
    const o = .6, top = y1 + b.rise, rc = b.kind === 'barn' ? RB : RC;
    if (b.roof === 'flat') { quad([x0 - o, top, z0 - o], [x1 + o, top, z0 - o], [x1 + o, top, z1 + o], [x0 - o, top, z1 + o], rc); continue; }
    if (b.ax === 'x') { const zm = (z0 + z1) / 2; quad([x0 - o, y1 - .3, z0 - o], [x1 + o, y1 - .3, z0 - o], [x1 + o, top, zm], [x0 - o, top, zm], rc); quad([x0 - o, top, zm], [x1 + o, top, zm], [x1 + o, y1 - .3, z1 + o], [x0 - o, y1 - .3, z1 + o], rc.map(q => q * .85));
      for (const x of [x0, x1]) quad([x, y1, z0], [x, top, zm], [x, top, zm], [x, y1, z1], c); }
    else { const xm = (x0 + x1) / 2; quad([x0 - o, y1 - .3, z0 - o], [xm, top, z0 - o], [xm, top, z1 + o], [x0 - o, y1 - .3, z1 + o], rc); quad([xm, top, z0 - o], [x1 + o, y1 - .3, z0 - o], [x1 + o, y1 - .3, z1 + o], [xm, top, z1 + o], rc.map(q => q * .85));
      for (const z of [z0, z1]) quad([x0, y1, z], [xm, top, z], [xm, top, z], [x1, y1, z], c); } }
  for (const q of net.piers || M.piers || []) { const x = q.x, z = q.z, top = q.h - 1.3, bot = WL - 4, a = 1.1; /* square piers */
    const v = [[x - a, z - a], [x + a, z - a], [x + a, z + a], [x - a, z + a]]; for (let e = 0; e < 4; e++) { const [x0, z0] = v[e], [x1, z1] = v[(e + 1) % 4]; quad([x0, top, z0], [x0, bot, z0], [x1, bot, z1], [x1, top, z1], [.22, .21, .2]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, FU); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW; uniform sampler2D uMask; uniform vec2 uMaskO; uniform vec2 uP; uniform float uFarD;').replace('void main() {', `void main() {
  { vec2 mv = floor(vW / 16.0) - uMaskO; if (mv.x >= 0.0 && mv.y >= 0.0 && mv.x < 64.0 && mv.y < 64.0 && texture2D(uMask, (mv + .5) / 64.0).r > .5) discard; } /* the real road is built here */
  if (distance(vW, uP) > uFarD) discard;`); };
  m.customProgramCacheKey = () => 'farroads'; FU.uFarD = { value: 1024 };
  roadMesh = new THREE.Mesh(g, m); roadMesh.frustumCulled = false; roadMesh.userData.far = true; roadMesh.visible = dist > 0; scene.add(roadMesh); farRoadStats.tris = P.length / 9;
  // the river: a strip at its own level down the valley, lit by the sky (its colour follows the horizon), so it reads from the ridges
  if (M.riverZ) { const RP = [], WL1 = Wd.GY + .04, hw = 9; for (let x = -1100; x < M.W + 1100; x += 8) { const z0 = M.riverZ(x), z1 = M.riverZ(x + 8);
      RP.push(x, WL1, z0 - hw, x, WL1, z0 + hw, x + 8, WL1, z1 + hw, x, WL1, z0 - hw, x + 8, WL1, z1 + hw, x + 8, WL1, z1 - hw); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(RP, 3));
    const rm = new THREE.MeshBasicMaterial({ color: RIVC, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); rm.color = RIVC; rm.onBeforeCompile = m.onBeforeCompile; rm.customProgramCacheKey = () => 'farriver';
    riverMesh = new THREE.Mesh(rg, rm); riverMesh.frustumCulled = false; riverMesh.userData.far = true; riverMesh.visible = dist > 0; scene.add(riverMesh); } }

function onData(r) { const R = rings[r.lvl]; if (!R || !R.want || R.want[0] !== r.x0 || R.want[1] !== r.z0) return; R.pend = 0; fill(R, r.x0, r.z0, r.h, r.col, r.can, r.wat, r.row); }
function fill(R, x0, z0, h, col, can, wat, row) { const t0 = performance.now(), g = R.mesh.geometry, n = N + 1, P = g.attributes.position.array, Nn = g.attributes.normal.array, C = g.attributes.color.array, A = g.attributes.aCan.array, AW = g.attributes.aWat.array, AR = g.attributes.aRow.array, s = R.L.step;
  const drop = .35 + R.k * .25; /* a touch under the real ground, coarser rings a little lower, so seams never poke through */
    for (let k = 0; k < n * n; k++) { P[k * 3 + 1] = h[k] - (wat[k] ? 0 : drop); for (let c = 0; c < 3; c++) C[k * 3 + c] = Math.pow(col[k * 3 + c] / 255, 2.2); A[k] = can[k]; AW[k] = wat[k] ? 1 : 0; AR[k] = row ? row[k] : 0; }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, hl = h[j * n + Math.max(0, i - 1)], hr = h[j * n + Math.min(n - 1, i + 1)], hd = h[Math.max(0, j - 1) * n + i], hu = h[Math.min(n - 1, j + 1) * n + i];
    let nx = hl - hr, ny = 2 * s, nz = hd - hu; const l = Math.hypot(nx, ny, nz); Nn[k * 3] = nx / l; Nn[k * 3 + 1] = ny / l; Nn[k * 3 + 2] = nz / l; }
  for (const a of ['position', 'normal', 'color', 'aCan', 'aWat', 'aRow']) g.attributes[a].needsUpdate = true;
  R.x0 = x0; R.z0 = z0; R.mesh.position.set(x0, 0, z0); R.mesh.visible = R.on; farStats.built++; farStats.lastMs = Math.round(performance.now() - t0); }

// each frame: ask for rings whose snapped centre moved, keep the inner-ring cut-outs and the built-chunk mask current
export function farTick(px, pz) { if (!rings.length || !dist || !M) return; FU.uP.value.set(px, pz); FU.uSkyC.value.copy(scene.fog.color).multiplyScalar(1.1); RIVC.copy(WATC).lerp(FU.uSkyC.value, .5); FU.uR.value = chunkStats().viewR * 16 - 8;
  for (const R of rings) { if (!R.on) continue; const sn = R.L.step * 2, cx = Math.round(px / sn) * sn, cz = Math.round(pz / sn) * sn, x0 = cx - R.L.half, z0 = cz - R.L.half;
    if (R.want && R.want[0] === x0 && R.want[1] === z0) { if (R.pend && performance.now() - R.pend > 4000) R.want = null; continue; } R.want = [x0, z0];
    const msg = { id: ++reqId, lvl: R.k, x0, z0, n: N, step: R.L.step }; if (farRequest(msg)) { R.pend = performance.now(); farStats.requests++; }
    else { const n = N + 1, h = new Float32Array(n * n), col = new Uint8Array(n * n * 3), can = new Float32Array(n * n), wat = new Uint8Array(n * n), row = new Uint8Array(n * n); /* no worker: work it out here */
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, s = farSample(M, x0 + i * R.L.step, z0 + j * R.L.step, Math.max(4, R.L.step >> 1)); h[k] = s.h; col.set(s.c.map(v => Math.max(0, Math.min(255, v))), k * 3); can[k] = s.canopy; wat[k] = s.water ? 1 : 0; row[k] = s.rows; }
      fill(R, x0, z0, h, col, can, wat, row); } }
  // ring k skips what ring k-1 (when it is drawn) covers, minus one of its cells so the two overlap a little
  for (let k = 0; k < rings.length; k++) { const R = rings[k], I = k > 0 ? rings[k - 1] : null, u = R.mat.userData.uInner.value;
    if (I && I.on && I.mesh.visible && I.x0 !== null && !farDbg.noInner) u.set(I.x0 + I.L.half, I.z0 + I.L.half, I.L.half - I.L.step, 1); else u.set(0, 0, 0, 0); }
  if (chunkRev.n !== maskRev || Math.floor(px / 16) !== maskCx || Math.floor(pz / 16) !== maskCz) { maskRev = chunkRev.n; maskCx = Math.floor(px / 16); maskCz = Math.floor(pz / 16); /* re-cut as soon as the built set changes: a stale mask leaves holes where chunks were just dropped */ const ox = Math.floor(px / 16) - MS / 2, oz = Math.floor(pz / 16) - MS / 2; maskData.fill(0);
    for (const c of chunks.values()) { const i = c.cx - ox, j = c.cz - oz; if (i >= 0 && j >= 0 && i < MS && j < MS) maskData[j * MS + i] = 255; }
    FU.uMaskO.value.set(farDbg.noMask ? -9999 : ox, oz); mask.needsUpdate = true; } }
export const dbgRings = () => rings.map(R => ({ on: R.on, vis: R.mesh.visible, want: R.want, x0: R.x0, z0: R.z0, pend: R.pend ? Math.round(performance.now() - R.pend) : 0, inner: R.mat.userData.uInner.value.toArray().map(v => Math.round(v)) }));
