// Atmosphere: visible light beams, dust in the air, flies, things that sway in the draught, sparks.
// Everything here is decoration on top of the decor list (Wd.decor); it is rebuilt from the placed objects and never saved.
import * as THREE from 'three';
import * as Wd from '../world.js';
import { scene, camera, flash, sun, hemi, vmHemi, U as RU, gradeU } from '../core/render.js';
import { state, hooks } from '../core/state.js';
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
const HALO = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
function addHalo(o, g, tint) { const B = BEAM_K[o.kind]; if (!B) return; const sz = o.size || 1, sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: HALO, color: new THREE.Color(tint).multiplyScalar(.55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  const wide = o.kind === 'tube' || o.kind === 'panel'; sp.scale.set((wide ? 1.3 : .8) * sz, (wide ? .55 : .8) * sz, 1); sp.position.set(0, B[2] === 'down' ? B[1] - .04 : B[1] + .1, B[2] === 'down' ? 0 : .16); sp.renderOrder = 4; sp.userData.noRay = true; g.add(sp); o.haloM = sp; }
export function addBeam(o, g, tint) { addHalo(o, g, tint); if (o.beam === false) return; const b = makeBeam(o, tint); if (!b) return; g.add(b); o.beamM = b.userData.beam; }
export function setBeam(o, k) { if (o.beamM) o.beamM.material.uniforms.uK.value = k; if (o.haloM) o.haloM.material.opacity = Math.min(1, k); }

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
const SWAY = { sheeting: .05, showercurtain: .04, curtain: .035, hungsheet: .03, hangvines: .06, wiring: .06, blinds: .03, ceilcables: .08, ctrack: .03, liftrack: .05, qtape: .07 };
export const SWAY_SET = new Set(Object.keys(SWAY));
function pivotOf(o) { if (!o.g || o.g.isMesh || o.g.userData.swayInner) return o.g?.userData.swayInner; const inner = new THREE.Group(); while (o.g.children.length) inner.add(o.g.children[0]);
  o.g.add(inner); o.g.userData.swayInner = inner; o.g.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(inner); o.g.userData.swayTop = bb.isEmpty() ? 0 : bb.max.y - o.g.position.y; return inner; }

// ---------- sparks for lights in the 'sparking' state ----------
const SPN = 60, spPos = new Float32Array(SPN * 3), spVel = []; for (let i = 0; i < SPN; i++) { spPos[i * 3 + 1] = -999; spVel.push({ v: new THREE.Vector3(), life: 0 }); }
const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({ color: 0xffd27a, size: .035, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sparks.frustumCulled = false; scene.add(sparks);
let spI = 0;
export function emitSparks(x, y, z, n = 8) { for (let k = 0; k < n; k++) { const i = spI++ % SPN; spPos[i * 3] = x; spPos[i * 3 + 1] = y; spPos[i * 3 + 2] = z; spVel[i].v.set((Math.random() - .5) * 2.4, -Math.random() * 1.2, (Math.random() - .5) * 2.4); spVel[i].life = .5 + Math.random() * .6; } }

// ---------- contact shadows: a soft dark patch under anything standing on a floor, so furniture and props sit on the ground instead of floating ----------
const CT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.45, 'rgba(0,0,0,.8)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const ctMat = new THREE.MeshBasicMaterial({ map: CT, color: 0x000000, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: true });
const ctGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const _inv = new THREE.Matrix4(), _bb = new THREE.Box3(), _b2 = new THREE.Box3(), _m = new THREE.Matrix4();
export function addContact(g, x, y, z) { if (!g || g.userData.contact) return; const fy = Math.floor(y - .05); if (!Wd.solid(Math.floor(x), fy, Math.floor(z)) || y - (fy + 1) > .08) return;
  g.updateMatrixWorld(true); _inv.copy(g.matrixWorld).invert(); _bb.makeEmpty();
  g.traverse(o => { if (!o.isMesh || !o.geometry) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); _b2.copy(o.geometry.boundingBox).applyMatrix4(_m.multiplyMatrices(_inv, o.matrixWorld)); _bb.union(_b2); });
  if (_bb.isEmpty()) return; const sx = _bb.max.x - _bb.min.x, sz = _bb.max.z - _bb.min.z, sy = _bb.max.y - _bb.min.y, sc = g.scale.x || 1; if (sy * sc < .12 || sx * sz * sc * sc < .03 || _bb.min.y * sc > .1) return;
  const m = new THREE.Mesh(ctGeo, ctMat); m.scale.set(sx * 1.3 + .25 / sc, 1, sz * 1.3 + .25 / sc); m.position.set((_bb.min.x + _bb.max.x) / 2, (.012 - (y - (fy + 1))) / sc, (_bb.min.z + _bb.max.z) / 2); m.renderOrder = 0; m.castShadow = m.receiveShadow = false; m.userData.noRay = true; g.add(m); g.userData.contact = m; }

// ---------- leaks: drops fall from a 'leak' prop, ripple on the floor and slowly grow a puddle ----------
const DRN = 48, drPos = new Float32Array(DRN * 3), drV = new Float32Array(DRN), drF = new Float32Array(DRN); for (let i = 0; i < DRN; i++) drPos[i * 3 + 1] = -999;
const drGeo = new THREE.BufferGeometry(); drGeo.setAttribute('position', new THREE.BufferAttribute(drPos, 3));
const drops = new THREE.Points(drGeo, new THREE.PointsMaterial({ color: 0xb8c8d0, size: .028, transparent: true, opacity: .8, depthWrite: false })); drops.frustumCulled = false; scene.add(drops);
const RIP = Array.from({ length: 10 }, () => { const r = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xc8d4dc, transparent: true, opacity: 0, depthWrite: false })); r.visible = false; r.userData.t = 1; scene.add(r); return r; });
let drI = 0, ripI = 0; const leaks = [];
const PUD = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = 'rgba(30,34,38,.7)'; g.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.28, rr = 56 * (.82 + .18 * Math.sin(i * 2.7) * Math.cos(i * 1.3)); g.lineTo(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr); } g.fill();
  g.fillStyle = 'rgba(50,56,60,.4)'; g.beginPath(); g.arc(60, 58, 26, 0, 6.28); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const pudMat = new THREE.MeshStandardMaterial({ map: PUD, transparent: true, depthWrite: false, roughness: .05, metalness: .1, polygonOffset: true, polygonOffsetFactor: -3 });
function floorUnder(o) { for (let y = Math.floor(o.y - .01); y > o.y - 12; y--) if (Wd.solid(Math.floor(o.x), y, Math.floor(o.z))) return y + 1; return null; }
function leakDrops(dt) { for (const o of leaks) { if (o._fy === undefined) o._fy = floorUnder(o); if (o._fy === null || (!o.g && !o.rain)) continue;
    if (o.rain) { o._dt = (o._dt ?? Math.random()) - dt * (1 + state.rain * 4); if (o._dt <= 0) { o._dt = .25 + Math.random() * .5; const i = drI++ % DRN; drPos[i * 3] = o.x + (Math.random() - .5) * .5; drPos[i * 3 + 1] = o.y - .02; drPos[i * 3 + 2] = o.z + (Math.random() - .5) * .5; drV[i] = -2; drF[i] = o._fy; } continue; }
    if (!o.g.userData.pud) { const p = new THREE.Mesh(ctGeo, pudMat); p.userData.noRay = true; p.receiveShadow = true; scene.add(p); o.g.userData.pud = p; const g0 = o.g; p.onBeforeRender = () => { if (!g0.parent) scene.remove(p); }; }
    o.pud = Math.min(1, (o.pud ?? .3) + dt / 900); const pr = (.35 + o.pud * 1.1) * (o.v === 1 ? 1.3 : 1); const p = o.g.userData.pud; p.position.set(o.x + (o.v === 1 ? Math.cos(o.ry || 0) * -.06 : 0), o._fy + .008, o.z); p.scale.set(pr, 1, pr * .8); p.rotation.y = (o.sd || 0) % 6;
    o._dt = (o._dt ?? Math.random()) - dt; if (o._dt <= 0) { o._dt = (o.v === 1 ? .5 : 1.1) + Math.random() * (o.v === 1 ? .6 : 1.6); const i = drI++ % DRN; drPos[i * 3] = o.x; drPos[i * 3 + 1] = o.y - .02; drPos[i * 3 + 2] = o.z; drV[i] = 0; drF[i] = o._fy; } }
  for (let i = 0; i < DRN; i++) { if (drPos[i * 3 + 1] < -900) continue; drV[i] -= 9.8 * dt; drPos[i * 3 + 1] += drV[i] * dt; if (drPos[i * 3 + 1] <= drF[i] + .01) { const r = RIP[ripI++ % RIP.length]; r.position.set(drPos[i * 3], drF[i] + .012, drPos[i * 3 + 2]); r.userData.t = 0; r.visible = true; drPos[i * 3 + 1] = -999; } }
  drGeo.attributes.position.needsUpdate = true;
  for (const r of RIP) { if (!r.visible) continue; r.userData.t += dt; const t = r.userData.t; if (t > .7) { r.visible = false; continue; } r.scale.setScalar(.02 + t * .2); r.material.opacity = .55 * (1 - t / .7); } }

// ---------- low mist: three soft drifting layers near the floor, lit by the room's light level ----------
const mistU = { uTime: beamU.uTime, uL: { value: .5 } };
const MIST_VS = `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const MIST_FS = `uniform float uTime, uL, uA; varying vec2 vUv; varying vec3 vW; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
  void main(){ vec2 p = vW.xz * .45 + vec2(uTime * .05, uTime * .03); float m = n(p) * .6 + n(p * 2.3 - uTime * .04) * .4; float e = smoothstep(0., .25, vUv.x) * smoothstep(1., .75, vUv.x) * smoothstep(0., .25, vUv.y) * smoothstep(1., .75, vUv.y);
    gl_FragColor = vec4(vec3(.62, .66, .7) * (.25 + uL), smoothstep(.3, .85, m) * e * uA); }`;
export function mistVisual(o) { const g = new THREE.Group(), S = (o.s || 1) * 5, thick = o.v === 1;
  for (let i = 0; i < 3; i++) { const mat = new THREE.ShaderMaterial({ uniforms: { ...mistU, uA: { value: (thick ? .32 : .16) * (1 - i * .25) } }, vertexShader: MIST_VS, fragmentShader: MIST_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(S, S).rotateX(-Math.PI / 2), mat); m.position.y = .12 + i * .28; m.rotation.y = i * .7; m.renderOrder = 2; m.userData.noRay = true; g.add(m); } return g; }

// ---------- dead screens: rolling static and a dying flicker over a cracked screen ----------
const STATIC = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const v = Math.random() * 200 | 0; g.fillStyle = `rgb(${v * .8 | 0},${v | 0},${v * .9 | 0})`; g.fillRect(x, y, 1, 1); }
  for (let y = 0; y < 128; y += 3) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y, 64, 1); } const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
const screens = [];
export function addScreen(o, g) { const tv = o.v === 1, w = tv ? 1.375 : .75, h = tv ? .75 : .5; const mat = new THREE.MeshBasicMaterial({ map: STATIC.clone(), color: 0x9fb4c8, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false });
  mat.map.needsUpdate = true; mat.map.repeat.set(1, .5); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(0, .5, tv ? .1 : .13); m.userData.noRay = true; g.add(m); g.userData.screen = m; screens.push(o); }

// ---------- critters: pigeons fly up and away, rats run for the walls; they come back when you have gone ----------
function critters(dt, cp) { for (const o of nearCrit) { const g = o.g; if (!g) continue; const d = Math.hypot(o.x - cp.x, o.z - cp.z), bird = o.type === 'pigeons';
    if (!o._fl && d < (bird ? 4.5 : 3)) { o._fl = 1e-3; o._away = Math.atan2(o.x - cp.x, o.z - cp.z); }
    if (o._fl) { o._fl += dt; g.children.forEach((w, i) => { const t = Math.max(0, o._fl - i * .12), a = o._away + (i - 1.5) * .35; if (bird) { w.position.set(w.userData.home.x + Math.sin(a) * t * 4.5, Math.min(3, t * t * 3.5 + t * 1.5), w.userData.home.z + Math.cos(a) * t * 4.5); w.rotation.y = a - Math.PI / 2 + (w.userData.home.x > 9 ? 0 : 0); w.rotation.z = Math.sin(o._fl * 40 + i) * .5; }
        else { w.position.set(w.userData.home.x + Math.sin(a) * t * 3.2, 0, w.userData.home.z + Math.cos(a) * t * 3.2); w.rotation.y = a - Math.PI / 2; } w.visible = t < (bird ? 1.6 : 1.1); });
      if (o._fl > 2 && d > 18) { o._fl = 0; g.children.forEach(w => { w.position.copy(w.userData.home); w.rotation.z = 0; w.visible = true; }); } continue; }
    g.children.forEach((w, i) => { const t = beamU.uTime.value + i * 1.7; if (bird) { w.rotation.z = 0; w.children[0].rotation.z = Math.max(0, Math.sin(t * 2.3)) > .8 ? -.5 : 0; w.rotation.y += Math.sin(t * .7) * .004; } else { w.position.x = w.userData.home.x + Math.sin(t * .9) * .08; w.rotation.y += Math.sin(t * 1.3) * .01; } }); } }

// ---------- drifting papers: a sheet now and then slides and flutters off a paper drift on the floor ----------
const PAPER = new THREE.MeshStandardMaterial({ color: 0xe6e0cc, roughness: .9, side: THREE.DoubleSide }); const PG = new THREE.PlaneGeometry(.21, .28).rotateX(-Math.PI / 2);
const papers = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(PG, PAPER); m.visible = false; m.castShadow = false; m.userData.noRay = true; scene.add(m); m.userData.t = 99; return m; }); let paperT = 3;
function drift(dt) { paperT -= dt; if (paperT <= 0 && paperSrc.length) { paperT = 4 + Math.random() * 7; const o = paperSrc[Math.floor(Math.random() * paperSrc.length)], m = papers.find(p => p.userData.t > 6) || papers[0];
    m.userData = { t: 0, x: o.x + (Math.random() - .5) * .6, y: o.y + .02, z: o.z + (Math.random() - .5) * .6, a: Math.random() * 6.28, d: 1.5 + Math.random() * 2, s: Math.random() * 6 }; m.visible = true; }
  for (const m of papers) { const u = m.userData; if (!m.visible) continue; u.t += dt; const k = Math.min(1, u.t / 2.6), e = 1 - (1 - k) * (1 - k); m.position.set(u.x + Math.sin(u.a) * u.d * e, u.y + Math.sin(k * Math.PI) * .25 * (1 - k * .5) + .004, u.z + Math.cos(u.a) * u.d * e);
    m.rotation.set(Math.sin(u.t * 7 + u.s) * .6 * (1 - k), u.a + u.t * 2 * (1 - k), Math.cos(u.t * 6) * .4 * (1 - k)); if (u.t > 14) m.visible = false; } }

// ---------- breath: a little fog in front of you on cold nights and in cold rooms ----------
const BREATH = new THREE.SpriteMaterial({ map: HALO, color: 0xd8dde2, transparent: true, opacity: 0, depthWrite: false });
const puffs = Array.from({ length: 3 }, () => { const s = new THREE.Sprite(BREATH.clone()); s.visible = false; s.userData.t = 9; camera.add(s); return s; }); let breathT = 2, pi = 0;
function breath(dt, cold) { breathT -= dt; if (cold && breathT <= 0) { breathT = 2.8 + Math.random() * 1.2; const s = puffs[pi++ % 3]; s.userData.t = 0; s.visible = true; }
  for (const s of puffs) { if (!s.visible) continue; const t = s.userData.t += dt; s.position.set(.02, -.16 + t * .05, -.38 - t * .25); s.scale.setScalar(.08 + t * .35); s.material.opacity = .22 * Math.max(0, 1 - t / 1.3) * Math.min(1, t * 8); if (t > 1.3) s.visible = false; } }

// ---------- moods, darkness inside, rain through broken roofs ----------
const MOODS = [[[.86, .96, 1.12], .62], [[1.05, 1.04, .8], .72], [[1.12, .98, .84], 1.05], [[1, 1, 1], .42]];
let inside = 0, insideT = 0, moodA = 0; const moodT = new THREE.Vector3(1, 1, 1); let moodS = 1, coldMood = false;
const rainSrc = []; let rainScanT = 0;
const solidCover = id => id !== 0 && id !== Wd.B.collide && Wd.DEF[id].nat !== 'leaf' && !Wd.isPlant(id); // tree canopies are not a roof
function covered(cp) { let up = 0, side = 0; for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) if (Wd.raycast({ x: cp.x + dx, y: cp.y, z: cp.z + dz }, { x: 1e-4, y: 1, z: 1e-4 }, 24, solidCover)) up++;
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; if (Wd.raycast({ x: cp.x, y: cp.y, z: cp.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 9, solidCover)) side++; } return (up / 5) * Math.min(1, side / 6.5); }
function scanRain(cp) { rainSrc.length = 0; const B = Wd.B, x0 = Math.floor(cp.x), y0 = Math.floor(cp.y), z0 = Math.floor(cp.z); if (!B.ceilBroken) return;
  for (let x = x0 - 10; x <= x0 + 10; x++) for (let z = z0 - 10; z <= z0 + 10; z++) for (let y = y0 - 2; y <= y0 + 8; y++) { if (Wd.get(x, y, z) !== B.ceilBroken) continue; let sky = true; for (let k = y + 1; k < y + 30; k++) if (Wd.solid(x, k, z)) { sky = false; break; } if (sky) rainSrc.push({ x: x + .3 + Math.random() * .4, y, z: z + .3 + Math.random() * .4, v: 1, rain: true }); } }
const nearCrit = [], paperSrc = [];

// torch exposure: a real torch at arm's length lights a wall far less than the spot model's 1/d^1.4 says (the eye and the camera stop down).
// Cast a few rays along the beam, keep the light on the nearest surface near a fixed level, and soften the hot spot up close.
const TDIR = new THREE.Vector3(), TQ = new THREE.Quaternion(), TOFF = [[0, -.02], [.06, -.02], [-.06, -.02], [0, .05], [0, -.09]]; let tDist = 6;
const torchHit = id => id !== 0 && id !== Wd.B.collide && !Wd.DEF[id].liquid && !Wd.isPlant(id);
function torchAdapt(dt, cp) { camera.getWorldQuaternion(TQ); let d = 12;
  for (const [ox, oy] of TOFF) { TDIR.set(ox, oy, -1).normalize().applyQuaternion(TQ); const h = Wd.raycast(cp, TDIR, 12, torchHit); if (h) d = Math.min(d, Math.max(.2, h.dist)); }
  tDist += (d - tDist) * Math.min(1, dt * (d < tDist ? 14 : 5)); // close in fast, open up slower (like an eye)
  const near = Math.max(.25, tDist); flash.intensity = Math.max(.4, Math.min(38, 1.8 * Math.pow(near, 1.4) + .3));
  flash.target.position.set(0, -.1 * Math.min(1, near / 5), -Math.max(.6, Math.min(8, near))); // aim at what the crosshair is on, so the spot stays centred up close
  flash.penumbra = .55 + .2 * Math.max(0, 1 - near / 3); torchMat.uniforms.uC.value.setScalar(1).multiply(TCOL).multiplyScalar(.05 * Math.min(1, (near / 4) ** 2)); }
const TCOL = new THREE.Color(0xfff1d6);

// ---------- per-frame update (called from updateLights) ----------
let srcT = 0, atmosInside = 0; const near = [];
export function updateAtmos(dt, t, LIT) { beamU.uTime.value = t; const cp = camera.position;
  const day = Math.max(0, Math.min(1, sun.intensity / 3)); dustU.uDay.value = day;
  // torch
  if (flash.intensity > 0) torchAdapt(dt, cp);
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
    nearCrit.length = 0; paperSrc.length = 0; let mood = null, md = 1e9; for (const o of Wd.decor) { const dx = o.x - cp.x, dz = o.z - cp.z, d2 = dx * dx + dz * dz; if (d2 > 900) continue;
      if (o.type === 'pigeons' || o.type === 'rats') nearCrit.push(o); else if ((o.type === 'decal' && o.kind === 'papers' && o.floor) || o.type === 'clipspill') paperSrc.push(o);
      else if (o.type === 'mood') { if (o.g) o.g.visible = !!state.studio; const R2 = (6 * (o.s || 1)) ** 2; if (d2 < R2 && d2 < md && Math.abs(o.y - cp.y) < 4) { md = d2; mood = [o, 1 - Math.sqrt(d2 / R2)]; } } }
    const SET = hooks.SET || {}; if (mood) { const M = MOODS[mood[0].v || 0] || MOODS[0]; moodT.set(...M[0]); moodS = M[1]; coldMood = (mood[0].v || 0) === 0; } else coldMood = false; moodA = mood ? Math.min(1, mood[1] * 1.6) * .85 : 0;
    gradeU.uVig.value = SET.vignette === false ? 0 : 1; gradeU.uDirt.value = SET.lensDirt === false ? 0 : 1; gradeU.uAspect.value = innerWidth / innerHeight;
    insideT -= .4; if (insideT <= 0) { insideT = 1.2; inside = SET.darkInside === false || state.studio && state.fly ? 0 : covered(cp); }
    rainScanT -= .4; if (rainScanT <= 0) { rainScanT = 3; scanRain(cp); }
    leaks.length = 0; for (const o of Wd.decor) if (o.type === 'leak' && o.g && (o.x - cp.x) ** 2 + (o.z - cp.z) ** 2 < 900) leaks.push(o);
    if (state.rain > .05) for (const r of rainSrc) leaks.push(r);
    near.length = 0; for (const o of Wd.decor) if (SWAY[o.type] && o.g && (o.x - cp.x) ** 2 + (o.z - cp.z) ** 2 < 625) near.push(o); }
  leakDrops(dt);
  // grade, darkness, mist light, critters, papers, breath, screens, creaking doors
  const ga = gradeU.uAmt.value + (moodA - gradeU.uAmt.value) * Math.min(1, dt * 1.5); gradeU.uAmt.value = ga; gradeU.uTint.value.lerp(moodT, Math.min(1, dt * 1.5)); gradeU.uSat.value += (moodS - gradeU.uSat.value) * Math.min(1, dt * 1.5);
  const dk = 1 - .6 * (atmosInside += (inside - atmosInside) * Math.min(1, dt * .8)); hemi.intensity *= dk; RU.uAmb.value = hemi.intensity; vmHemi.intensity *= .45 + .55 * dk;
  if (state.studio && state.bright && !hooks.playtesting?.()) { hemi.color.setRGB(1, .98, .95); hemi.groundColor.setRGB(.75, .72, .68); hemi.intensity = 3.2; RU.uAmb.value = 3.2; vmHemi.intensity = 1.2; gradeU.uAmt.value = 0; gradeU.uVig.value = 0; } // studio work light: see every corner at any hour (off in playtest)
  mistU.uL.value = Math.min(1, hemi.intensity * .6 + (flash.intensity ? .25 : 0));
  critters(dt, cp); drift(dt); breath(dt, coldMood || (state.clock > 21 * 60 || state.clock < 5.5 * 60) && !state.studio);
  for (let i = screens.length - 1; i >= 0; i--) { const o = screens[i], m = o.g && o.g.userData.screen; if (!m || !o.g.parent) { screens.splice(i, 1); continue; } m.material.map.offset.y = Math.random(); const f = Math.sin(t * 13 + (o.sd || 0)) > .7 || Math.random() < .03 ? .15 : .5; m.material.opacity = f * (o.cond >= 4 ? .4 : 1); }
  for (const d of Wd.doors) { if (!d.g || d.state !== 'open' || d.style === 'slide' || (d.tgt !== undefined && Math.abs(d.tgt - d.ang) > .001)) continue; if (((d.x * 7 + d.z * 13) % 5) > 1) continue; if ((d.x - cp.x) ** 2 + (d.z - cp.z) ** 2 > 400) continue;
    const off = Math.sin(t * .37 + d.x) * Math.sin(t * .13 + d.z) * .05; d.g.rotation.y += off - (d._cr || 0); d._cr = off; }
  for (const o of near) { const S = SWAY[o.type]; const inner = pivotOf(o); if (!inner) continue; const ph = (o.sd || 0) % 97, torn = o.v === 2 || (o.cond ?? 2) >= 4;
    const gust = .55 + .45 * Math.sin(t * .23 + ph) * Math.sin(t * .071 + ph * 2), a = S * (torn ? 1.8 : 1) * gust, th = Math.sin(t * (1.1 + (ph % 7) * .08) + ph) * a, h = o.g.userData.swayTop || 0;
    inner.rotation.x = th; inner.position.set(0, h - h * Math.cos(th), -h * Math.sin(th)); }
}
