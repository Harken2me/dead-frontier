// Renderer, sky dome, lights, post effects, world material and chunk meshes.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './util.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as Wd from '../world.js';
import { state } from './state.js';
import { $, isTouch } from './util.js';
const { W, D, GY, CS } = Wd;

// ---------- renderer ----------
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
state.quality = isTouch ? 0 : 1;
const applyQuality = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, state.quality ? 1.5 : 1)); renderer.setSize(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight, false);
  sun.shadow.mapSize.set(state.quality ? 2048 : 1024, state.quality ? 2048 : 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  composer && composer.setSize(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight); $('qual').textContent = 'Quality: ' + (state.quality ? 'High' : 'Phone'); };
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .95;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x9c6444, .016);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, .05, 700);
camera.rotation.order = 'YXZ';
const vmScene = new THREE.Scene(), vmCam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .01, 10);

// ---------- sky ----------
const skyU = { uSun: { value: new THREE.Vector3(0, .1, -1) }, uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uNight: { value: 0 }, uSunVis: { value: 1 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }`,
  fragmentShader: `varying vec3 vD; uniform vec3 uSun, uZen, uMid, uHor; uniform float uNight, uSunVis;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
  void main(){ vec3 d = normalize(vD); float y = d.y;
    vec3 c = mix(uHor, uMid, smoothstep(0., .16, y)); c = mix(c, uZen, smoothstep(.12, .6, y));
    float s = max(dot(d, uSun), 0.); c += uSunVis * (vec3(1.3,.65,.28)*pow(s, 24.)*.8 + vec3(.8,.4,.18)*pow(s, 4.)*.18);
    vec3 t = normalize(cross(uSun, vec3(0,1,0))), b = cross(t, uSun); vec2 q = vec2(dot(d,t), dot(d,b));
    if (dot(d,uSun) > 0. && max(abs(q.x), abs(q.y)) < .032) c = mix(c, vec3(7.,4.6,2.2), uSunVis);
    vec3 mo = -uSun; mo.y = abs(mo.y) + .3; mo = normalize(mo); vec2 mq = vec2(dot(d, normalize(cross(mo, vec3(0,1,0)))), dot(d, cross(normalize(cross(mo, vec3(0,1,0))), mo)));
    if (dot(d, mo) > 0. && max(abs(mq.x), abs(mq.y)) < .022) c = mix(c, vec3(1.6,1.7,1.9), uNight);
    if (y > 0.) { vec2 sp = floor(d.xz / (y + .3) * 180.); float st = step(.997, h(sp)); c += st * uNight * vec3(.9) * smoothstep(0., .2, y); }
    if (y > .02) { vec2 uv = d.xz / (y + .12) * 2.2; uv = floor(uv * 6.) / 6.;
      float cl = n(uv*.9) * .6 + n(uv*2.1) * .4; cl = smoothstep(.52, .72, cl) * smoothstep(.02, .14, y) * (1. - smoothstep(.45, .8, y));
      vec3 cc = mix(uMid * .8 + vec3(.05), vec3(1.25,.72,.45) * (1. - uNight), pow(s, 2.) * .8 + .2); c = mix(c, cc * (1. - uNight * .85), cl * .8); }
    if (y < 0.) c = mix(uHor * .8, uHor * .4, smoothstep(0., -.2, y));
    gl_FragColor = vec4(c, 1.); }` }));
sky.frustumCulled = false;
scene.add(sky);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight(0x8f88b8, 0x4a3524, .85);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffa860, 3.4);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 220 });
sun.shadow.bias = -.0005;
sun.shadow.normalBias = .04;
scene.add(sun, sun.target);
const vmHemi = new THREE.HemisphereLight(0xbbb0a0, 0x403020, 1.2), vmSun = new THREE.DirectionalLight(0xffb070, 1.5);
vmSun.position.set(-1, 2, 1);
vmScene.add(vmHemi, vmSun);
const flash = new THREE.SpotLight(0xfff1d6, 0, 34, .5, .55, 1.4);
flash.position.set(.2, -.15, 0);
flash.target.position.set(0, -.1, -5);
camera.add(flash, flash.target);
scene.add(camera);
const muzzle = new THREE.PointLight(0xffb060, 0, 9, 2);
camera.add(muzzle);
muzzle.position.set(.25, -.15, -.8);

// ---------- post ----------
let composer;
function setupPost() { composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  const vp = new RenderPass(vmScene, vmCam); vp.clear = false; vp.clearDepth = true; composer.addPass(vp);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .42, .7, .9)); composer.addPass(new OutputPass()); }

// ---------- world material (texture array + overlays + paint) ----------
const U = { uT: { value: null }, uOv: { value: null }, uDec: { value: null }, uTime: { value: 0 } };
function worldMat(cutout) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, metalness: 0, side: cutout ? THREE.DoubleSide : THREE.FrontSide, alphaTest: cutout ? .5 : 0, transparent: false });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 aUv; attribute float aL, aO, aD, aE, aS; varying vec2 vT; varying float vL, vO, vDc, vE, vG; varying vec3 vW; uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vT = aUv; vL = aL; vO = aO; vDc = aD; vE = aE; vG = aS < -.5 ? 1. : 0.; vec4 wp0 = modelMatrix * vec4(position, 1.); vW = wp0.xyz;
      if (aS > .5) { float sw = sin(uTime * 1.8 + wp0.x * .7 + wp0.z * .5) * .08; transformed.x += sw; transformed.z += sw * .6; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform highp sampler2DArray uT, uOv, uDec; varying vec2 vT; varying float vL, vO, vDc, vE, vG; varying vec3 vW;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float nn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x), mix(hh(i+vec2(0,1)),hh(i+1.),f.x), f.y); }`)
      .replace('#include <map_fragment>', `
      vec2 tu = vec2(vT.x, 1. - vT.y); vec4 tc = texture(uT, vec3(tu, floor(vL + .5)));
      ${cutout ? 'if (tc.a < .5) discard;' : ''}
      if (vDc > -.5) { vec4 d = texture(uDec, vec3(tu, vDc)); tc.rgb = mix(tc.rgb, d.rgb, d.a); }
      if (vO > -.5) { vec4 o = texture(uOv, vec3(tu, floor(vO + .5))); tc.rgb = mix(tc.rgb, o.rgb, o.a); }
      float m = nn(vW.xz * .07) * .6 + nn(vW.xz * .23 + 9.) * .4; tc.rgb *= mix(.86, 1.08, m);
      tc.rgb *= mix(.8, 1., smoothstep(${GY + 1}., ${GY + 2.2}, vW.y) * .7 + .3);
      if (vG > .5) { float cw = vW.x + vW.z; float st = nn(vec2(cw * 2.6, vW.y * .3 + nn(vec2(cw * .4, 3.)) * 4.));
        float streak = smoothstep(.56, .92, st) * .38; float spl = (1. - smoothstep(${GY + 1}., ${(GY + 2.1).toFixed(1)}, vW.y)) * (.25 + .2 * nn(vec2(cw * 5., vW.y * 6.)));
        tc.rgb *= 1. - streak - spl; float moss = (1. - smoothstep(${GY + 1}., ${(GY + 1.7).toFixed(1)}, vW.y)) * smoothstep(.5, .8, nn(vec2(cw * 1.7, vW.y * 2.5) + 7.)); tc.rgb = mix(tc.rgb, vec3(.2, .23, .1), moss * .7); }
      diffuseColor.rgb *= tc.rgb;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * vE;`);
  };
  return m;
}
const matO = worldMat(false), matC = worldMat(true);
const chunks = new Map();
const NX = W / CS, NZ = D / CS;
function rebuild(cx, cz) { if (cx < 0 || cz < 0 || cx >= NX || cz >= NZ) return; const k = cx + ',' + cz; const old = chunks.get(k);
  if (old) { old.forEach(m => { scene.remove(m); m.geometry.dispose(); }); }
  const [go, gc] = Wd.buildChunk(cx, cz); const mo = new THREE.Mesh(go, matO), mc = new THREE.Mesh(gc, matC);
  mo.castShadow = mo.receiveShadow = true; mc.receiveShadow = true; scene.add(mo, mc); chunks.set(k, [mo, mc]); }
const dirty = new Set();
const markDirty = (x, z) => { const cx = Math.floor(x / CS), cz = Math.floor(z / CS); dirty.add(cx + ',' + cz);
  if (x % CS === 0) dirty.add((cx - 1) + ',' + cz); if (x % CS === CS - 1) dirty.add((cx + 1) + ',' + cz); if (z % CS === 0) dirty.add(cx + ',' + (cz - 1)); if (z % CS === CS - 1) dirty.add(cx + ',' + (cz + 1)); };
// ground beyond the town edge
const far = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: 0x4a4a2a, roughness: 1 }));
far.rotation.x = -Math.PI / 2;
far.position.set(W / 2, GY + .98, D / 2);
far.receiveShadow = true;
scene.add(far);

export { canvas, renderer, applyQuality, scene, camera, vmScene, vmCam, skyU, hemi, sun, vmHemi, vmSun, flash, muzzle, composer, setupPost, U, NX, NZ, 
  rebuild, dirty, markDirty };
