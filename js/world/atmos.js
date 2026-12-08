// Atmosphere: visible light beams, dust in the air, flies, things that sway in the draught, sparks.
// Everything here is decoration on top of the decor list (Wd.decor); it is rebuilt from the placed objects and never saved.
import * as THREE from 'three';
import * as Wd from '../world.js';
import { scene, camera, flash, sun } from '../core/render.js';
import { LIGHT_KINDS } from '../props.js';

const h1 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- light beams: a soft additive cone under (or in front of) a lamp; brightness follows the lamp's flicker ----------
const BEAM_VS = `varying vec3 vN; varying vec3 vV; varying float vT; varying vec3 vW;
void main() { vT = 1.0 - uv.y; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
const BEAM_FS = `uniform vec3 uC; uniform float uK; uniform float uTime; varying vec3 vN; varying vec3 vV; varying float vT; varying vec3 vW;
void main() { float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float fall = pow(1.0 - vT, 1.4) * smoothstep(0.0, 0.08, vT);
  float sh = 0.75 + 0.25 * sin(vW.y * 3.1 + uTime * 0.7 + vW.x * 1.7) * sin(vW.z * 2.3 - uTime * 0.5);
  gl_FragColor = vec4(uC * edge * fall * sh * uK, 1.0); }`;
const beamU = { uTime: { value: 0 } };
// per kind: cone half-angle (rad), where the cone starts (offset from the light's mount point), direction ('down' or 'out' = forward and down)
const BEAM_K = { panel: [.62, -.06, 'down'], tube: [.58, -.5, 'down'], bulb: [.8, -.45, 'down'], surgical: [.32, -.9, 'down'], pendant: [.66, -.7, 'down'], downlight: [.42, -.03, 'down'],
  emergency: [.42, .1, 'out'], flood: [.3, .15, 'out'], parklamp: [.55, 4.3, 'down'], worklight: [.38, 1.4, 'out'], sconce: [.7, .2, 'up'] };
export const beamFor = (kind) => BEAM_K[kind];
function makeBeam(o, tint) { const B = BEAM_K[o.kind]; if (!B) return null; const K = LIGHT_KINDS[o.kind], size = o.size || 1;
  // length: down to the floor under the lamp (or the light's reach), up to 7 m
  let len = Math.min(7, K.range * .55 * size); if (B[2] === 'down') { const sy = o.y + B[1]; const h = Wd.raycast({ x: o.x, y: sy - .05, z: o.z }, { x: 1e-4, y: -1, z: 1e-4 }, 12); if (h) len = Math.max(.8, Math.min(len + 2, h.dist)); }
  const rad = Math.tan(B[0]) * len * (.8 + .2 * size), geo = new THREE.CylinderGeometry(rad * .06, rad, len, 28, 1, true); geo.translate(0, -len / 2, 0);
  const mat = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(tint).multiplyScalar(.09 * Math.min(1.6, .7 + .3 * size)) }, uK: { value: 1 }, uTime: beamU.uTime }, vertexShader: BEAM_VS, fragmentShader: BEAM_FS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = 3; m.castShadow = m.receiveShadow = false; m.frustumCulled = true; m.userData.noRay = true;
  const g = new THREE.Group(); g.add(m); m.position.y = 0;
  if (B[2] === 'down') g.position.y = B[1]; else if (B[2] === 'up') { g.position.set(0, B[1] + .25, .12); m.rotation.x = Math.PI; m.scale.set(.6, .35, .6); }
  else { g.position.set(0, B[1], .12); g.rotation.x = -(Math.PI / 2 - .55); } // pointing out from the wall, tipped down
  g.userData.beam = m; return g; }
export function addBeam(o, g, tint) { if (o.beam === false) return; const b = makeBeam(o, tint); if (!b) return; g.add(b); o.beamM = b.userData.beam; }
export function setBeam(o, k) { if (o.beamM) o.beamM.material.uniforms.uK.value = k; }

// torch beam: a faint cone out of the camera that shows dust and haze
const torchGeo = new THREE.CylinderGeometry(.04, 2.4, 11, 24, 1, true); torchGeo.translate(0, -5.5, 0); torchGeo.rotateX(Math.PI / 2); torchGeo.rotateX(Math.PI);
const torchMat = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(0xfff1d6).multiplyScalar(.05) }, uK: { value: 0 }, uTime: beamU.uTime }, vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const torch = new THREE.Mesh(torchGeo, torchMat); torch.position.set(.2, -.15, -.2); torch.rotation.x = -.01; torch.renderOrder = 3; torch.frustumCulled = false; camera.add(torch);

// ---------- dust: a box of drifting specks wrapped around the camera; bright where a lamp, a light shaft or the torch lights them ----------
const DN = 900, DS = 14, dPos = new Float32Array(DN * 3), dSeed = new Float32Array(DN);
for (let i = 0; i < DN; i++) { dPos[i * 3] = h1(i) * DS; dPos[i * 3 + 1] = h1(i + 1e3) * DS * .55; dPos[i * 3 + 2] = h1(i + 2e3) * DS; dSeed[i] = h1(i + 3e3); }
const dGeo = new THREE.BufferGeometry(); dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3)); dGeo.setAttribute('seed', new THREE.BufferAttribute(dSeed, 1));
const NL = 12; const dustU = { uTime: beamU.uTime, uCam: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3() }, uTorch: { value: 0 }, uL: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -999, 0, 0)) },
  uLC: { value: Array.from({ length: NL }, () => new THREE.Vector3()) }, uDay: { value: 1 } };
const dMat = new THREE.ShaderMaterial({ uniforms: dustU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute float seed; uniform float uTime; uniform vec3 uCam; uniform vec3 uDir; uniform float uTorch; uniform vec4 uL[${NL}]; uniform vec3 uLC[${NL}]; uniform float uDay; varying vec3 vC;
  void main() { vec3 drift = vec3(sin(uTime * .11 + seed * 40.) * .35 + uTime * .03, -uTime * (.015 + seed * .02) + sin(uTime * .3 + seed * 9.) * .08, cos(uTime * .09 + seed * 30.) * .35);
    vec3 hb = vec3(${DS / 2}., ${DS * .275}, ${DS / 2}.); vec3 p = mod(position + drift - uCam + hb, vec3(${DS}., ${DS * .55}, ${DS}.)) - hb + uCam;
    vec3 c = vec3(.012 + .01 * (1. - uDay)); // faint everywhere
    for (int i = 0; i < ${NL}; i++) { vec4 L = uL[i]; if (L.w <= 0.) continue; vec3 d = p - L.xyz; float below = -d.y; float r = length(d.xz);
      float inCone = below > -.2 ? (1. - smoothstep(0., max(L.w * (.25 + below * .55), .05), r)) * (1. - smoothstep(0., L.w * 3.5 + .1, below)) : 1. - smoothstep(0., .9, length(d)); c += uLC[i] * inCone * .35; }
    vec3 tv = p - uCam; float td = length(tv); float tc = dot(tv / max(td, .01), uDir); c += vec3(1., .95, .85) * uTorch * smoothstep(.9, .975, tc) * (1. - smoothstep(1., 11., td)) * .45;
    float tw = .55 + .45 * sin(uTime * (1.5 + seed * 3.) + seed * 50.); vC = c * tw; vec4 mv = viewMatrix * vec4(p, 1.); gl_PointSize = min(6., (.6 + seed * .8) * 90. / max(-mv.z, .3)); gl_Position = mv.z < -.25 ? projectionMatrix * mv : vec4(2., 2., 2., 1.); }`,
  fragmentShader: `varying vec3 vC; void main() { vec2 q = gl_PointCoord - .5; float a = smoothstep(.5, .1, length(q)); gl_FragColor = vec4(vC * a, 1.); }` });
const dust = new THREE.Points(dGeo, dMat); dust.frustumCulled = false; dust.renderOrder = 4; scene.add(dust);

// ---------- flies: little swarms orbiting bodies, body bags and rotting food ----------
const FLY_SRC = new Set(['remains', 'bodybag', 'sheetbody', 'mealtray', 'rotfood', 'meal', 'medwaste', 'wastebag', 'biobin', 'garbage', 'bones', 'restraints']);
const FN = 16, FPER = 12, fPos = new Float32Array(FN * FPER * 3), fIdx = new Float32Array(FN * FPER);
for (let i = 0; i < FN * FPER; i++) { fPos[i * 3] = h1(i + 7e3); fPos[i * 3 + 1] = h1(i + 8e3); fPos[i * 3 + 2] = h1(i + 9e3); fIdx[i] = Math.floor(i / FPER); }
const fGeo = new THREE.BufferGeometry(); fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3)); fGeo.setAttribute('src', new THREE.BufferAttribute(fIdx, 1));
const flyU = { uTime: beamU.uTime, uS: { value: Array.from({ length: FN }, () => new THREE.Vector4(0, -999, 0, 0)) } };
const fMat = new THREE.ShaderMaterial({ uniforms: flyU, transparent: true, depthWrite: true,
  vertexShader: `attribute float src; uniform float uTime; uniform vec4 uS[${FN}]; void main() { vec4 S = uS[int(src)]; float a = position.x * 6.28, b = position.y * 6.28, sp = 1.5 + position.z * 2.5;
    float t = uTime * sp; vec3 o = vec3(sin(t + a) * (.18 + .25 * position.z), .12 + .3 * position.y + sin(t * 1.7 + b) * .12, cos(t * 1.3 + a) * (.18 + .25 * position.x));
    o += vec3(sin(uTime * 23. + a * 9.), sin(uTime * 19. + b * 7.), cos(uTime * 21. + a * 5.)) * .015; vec4 mv = viewMatrix * vec4(S.xyz + o * S.w, 1.); gl_PointSize = S.w > 0. ? max(1.5, min(5., 1.3 * 75. / max(-mv.z, .3))) : 0.; gl_Position = S.w > 0. && mv.z < -.2 ? projectionMatrix * mv : vec4(2., 2., 2., 1.); }`,
  fragmentShader: `void main() { vec2 q = gl_PointCoord - .5; if (length(q) > .5) discard; gl_FragColor = vec4(.015, .014, .012, 1.); }` });
const flies = new THREE.Points(fGeo, fMat); flies.frustumCulled = false; scene.add(flies);

// ---------- sway: hanging fabric and plastic moves in the draught; pivot at the top of the piece ----------
// type -> swing amount (rad); the pivot is the top of the piece
const SWAY = { sheeting: .05, showercurtain: .04, curtain: .035, hungsheet: .03, hangvines: .06, blinds: .03, ceilcables: .08, ctrack: .03, liftrack: .05, qtape: .07 };
export const SWAY_SET = new Set(Object.keys(SWAY));
function pivotOf(o) { if (!o.g || o.g.isMesh || o.g.userData.swayInner) return o.g?.userData.swayInner; const inner = new THREE.Group(); while (o.g.children.length) inner.add(o.g.children[0]);
  o.g.add(inner); o.g.userData.swayInner = inner; o.g.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(inner); o.g.userData.swayTop = bb.isEmpty() ? 0 : bb.max.y - o.g.position.y; return inner; }

// ---------- sparks for lights in the 'sparking' state ----------
const SPN = 60, spPos = new Float32Array(SPN * 3), spVel = []; for (let i = 0; i < SPN; i++) { spPos[i * 3 + 1] = -999; spVel.push({ v: new THREE.Vector3(), life: 0 }); }
const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({ color: 0xffd27a, size: .035, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sparks.frustumCulled = false; scene.add(sparks);
let spI = 0;
export function emitSparks(x, y, z, n = 8) { for (let k = 0; k < n; k++) { const i = spI++ % SPN; spPos[i * 3] = x; spPos[i * 3 + 1] = y; spPos[i * 3 + 2] = z; spVel[i].v.set((Math.random() - .5) * 2.4, -Math.random() * 1.2, (Math.random() - .5) * 2.4); spVel[i].life = .5 + Math.random() * .6; } }

// ---------- per-frame update (called from updateLights) ----------
let srcT = 0; const near = [];
export function updateAtmos(dt, t, LIT) { beamU.uTime.value = t; const cp = camera.position;
  const day = Math.max(0, Math.min(1, sun.intensity / 3)); dustU.uDay.value = day;
  // torch
  torchMat.uniforms.uK.value = flash.intensity > 0 ? 1 : 0; dustU.uTorch.value = flash.intensity > 0 ? 1 : 0; camera.getWorldDirection(dustU.uDir.value); dustU.uCam.value.copy(cp);
  // sparks
  for (let i = 0; i < SPN; i++) { const s = spVel[i]; if (s.life <= 0) { spPos[i * 3 + 1] = -999; continue; } s.life -= dt; s.v.y -= 9.8 * dt; spPos[i * 3] += s.v.x * dt; spPos[i * 3 + 1] += s.v.y * dt; spPos[i * 3 + 2] += s.v.z * dt; } spGeo.attributes.position.needsUpdate = true;
  srcT -= dt; if (srcT <= 0) { srcT = .4;
    // lights that light the dust: nearest lit lamps with beams, and light shafts
    const L = []; for (const o of LIT) { if (!o.g || o.dead || (o.mode || 'on') === 'off' || !BEAM_K[o.kind]) continue; const d = (o.x - cp.x) ** 2 + (o.z - cp.z) ** 2 + (o.y - cp.y) ** 2; if (d < 400) L.push([o, d]); }
    for (const o of Wd.decor) if (o.type === 'shaft' && o.g) { const d = (o.x - cp.x) ** 2 + (o.z - cp.z) ** 2; if (d < 400) L.push([o, d]); }
    L.sort((a, b) => a[1] - b[1]); for (let i = 0; i < NL; i++) { const e = L[i], v = dustU.uL.value[i]; if (!e) { v.set(0, -999, 0, 0); continue; } const o = e[0];
      if (o.type === 'shaft') { const s = o.s || 1; v.set(o.x + Math.sin(o.ry || 0) * 1.4 * s, o.y - .2, o.z + Math.cos(o.ry || 0) * 1.4 * s, 1.2 * s); dustU.uLC.value[i].set(1, .86, .62).multiplyScalar(.9 * (.35 + .65 * day)); }
      else { const B = BEAM_K[o.kind]; v.set(o.x, o.y + (B[2] === 'down' ? B[1] : 0), o.z, .8 * (o.size || 1)); const c = o.tintC || new THREE.Color(LIGHT_KINDS[o.kind].color); dustU.uLC.value[i].set(c.r, c.g, c.b).multiplyScalar(o.flk ?? 1); } }
    // flies
    const F = []; for (const o of Wd.decor) { if (!o.g || !FLY_SRC.has(o.type)) continue; if (o.type === 'mealtray' && o.v === 1) continue; const d = (o.x - cp.x) ** 2 + (o.z - cp.z) ** 2 + (o.y - cp.y) ** 2; if (d < 625) F.push([o, d]); }
    F.sort((a, b) => a[1] - b[1]); for (let i = 0; i < FN; i++) { const e = F[i], v = flyU.uS.value[i]; if (!e) v.set(0, -999, 0, 0); else v.set(e[0].x, e[0].y + (e[0].type === 'remains' ? .15 : .05), e[0].z, e[0].type === 'mealtray' || e[0].type === 'rotfood' ? .5 : 1); }
    // things that sway, within 25 m
    near.length = 0; for (const o of Wd.decor) if (SWAY[o.type] && o.g && (o.x - cp.x) ** 2 + (o.z - cp.z) ** 2 < 625) near.push(o); }
  for (const o of near) { const S = SWAY[o.type]; const inner = pivotOf(o); if (!inner) continue; const ph = (o.sd || 0) % 97, torn = o.v === 2 || (o.cond ?? 2) >= 4;
    const gust = .55 + .45 * Math.sin(t * .23 + ph) * Math.sin(t * .071 + ph * 2), a = S * (torn ? 1.8 : 1) * gust, th = Math.sin(t * (1.1 + (ph % 7) * .08) + ph) * a, h = o.g.userData.swayTop || 0;
    inner.rotation.x = th; inner.position.set(0, h - h * Math.cos(th), -h * Math.sin(th)); }
}
