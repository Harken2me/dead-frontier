// Renderer, sky dome, lights, post effects, world material and chunk meshes.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './util.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import * as Wd from '../world.js';
import { state } from './state.js';
import { $, isTouch, freeOnUpload } from './util.js';
import { makeWaterMat } from './water.js';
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
// Fog (B3.1): weather haze as exp2 (fog.density, set by the weather) plus a fade over the last third of the view distance (fog.far),
// so a clear day can see far without the chunk edge showing. A linear Fog carries both numbers: near = density, far = view edge.
// B7: plus a height mist (uMist: x = strength, y = the height it lies at, z = how fast it thins going up, w = how white it is). It is
// integrated along the view ray, so it pools in the valleys and the river bottom, and ridges stand out above it in layers. Morning mist
// uses it (thick), and a light version all day gives the hazy valleys between far ridges. Every built-in material shares the one MIST object.
export const MIST = { x: 0, y: 40, z: 9, w: 0 };
for (const k in THREE.ShaderLib) { const u = THREE.ShaderLib[k].uniforms; if (u && u.fogColor) u.uMist = { value: MIST }; } /* a plain object is shared, not cloned, by each material */
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
  varying float vFogDepth; varying float vFogWY;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
  vFogDepth = - mvPosition.z; vFogWY = ( transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[ 3 ].xyz ) ).y;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; varying float vFogDepth; varying float vFogWY; uniform vec4 uMist;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear; uniform float fogFar;
  #endif
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogD = vFogDepth < 120.0 ? vFogDepth : 120.0 + ( vFogDepth - 120.0 ) * .45; /* B5: haze builds more slowly past 120 m so far hills read as distance, not a wall */
    float mistOD = 0.0;
    if ( uMist.x > 0.0 ) { float k = 1.0 / uMist.z, ac = clamp( ( cameraPosition.y - uMist.y ) * k, -3.0, 30.0 ), af = clamp( ( vFogWY - uMist.y ) * k, -3.0, 30.0 ), da = af - ac;
      mistOD = uMist.x * fogD * ( abs( da ) > .01 ? ( exp( -ac ) - exp( -af ) ) / da : exp( -ac ) ); } /* mist density e^-(height above its level / thinning), averaged along the ray */
    float hazeF = 1.0 - exp( - fogNear * fogNear * fogD * fogD - mistOD );
    float edgeF = smoothstep( fogFar * .62, fogFar, vFogDepth ), fogFactor = hazeF;
  #endif
  #ifndef FOG_EXP2
    vec3 fogC = mix( fogColor, fogColor * 1.12 + .03, uMist.w * clamp( mistOD / ( mistOD + fogNear * fogNear * fogD * fogD + 1e-4 ), 0.0, 1.0 ) ); /* mist a little whiter than the haze */
  #else
    vec3 fogC = fogColor;
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogC, fogFactor );
  #ifndef FOG_EXP2
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor * 1.2, edgeF ); /* B7: the view edge fades into the sky's own horizon colour (fog is .82 of it), so the last far hills melt into the sky instead of a grey band */
  #endif
#endif`;
scene.fog = new THREE.Fog(0x9c6444, .016, 120); Object.defineProperty(scene.fog, 'density', { get() { return this.near; }, set(v) { this.near = v; } });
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
sky.frustumCulled = false; sky.renderOrder = -10; // drawn first: far terrain past the dome's 500 m still shows in front of it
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
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .42, .7, .9)); composer.addPass(new ShaderPass(GRADE)); composer.addPass(new OutputPass()); }
// colour grade for area moods (atmos.js sets uTint/uSat/uAmt from the mood zone you stand in), a soft vignette and faint lens smudges that catch bright light
const gradeU = { tDiffuse: { value: null }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uSat: { value: 1 }, uAmt: { value: 0 }, uVig: { value: 1 }, uDirt: { value: 1 }, uAspect: { value: 1.7 } };
const GRADE = { uniforms: gradeU, vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 uTint; uniform float uSat, uAmt, uVig, uDirt, uAspect; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
  void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb; float l = dot(col, vec3(.3, .55, .15));
    vec3 g = mix(vec3(l), col, uSat) * uTint; col = mix(col, g, uAmt);
    if (uDirt > 0.) { vec2 q = vec2(vUv.x * uAspect, vUv.y); float d = smoothstep(.55, .85, n(q * 3.1) * .6 + n(q * 9.7 + 4.) * .4) + smoothstep(.93, .98, n(q * 23. + 9.)) * .6; col += col * d * smoothstep(.7, 2.5, l) * .35 * uDirt; }
    if (uVig > 0.) { vec2 v = vUv - .5; v.x *= uAspect * .6; col *= 1. - smoothstep(.35, .95, length(v)) * .38 * uVig; }
    gl_FragColor = vec4(col, c.a); }` };

// ---------- wear layer (see world.js wear): decay painted per block in the shader, snapped to the 64 px texel grid ----------
// level 1..4 scales coverage; kinds: grime always, peeling paint, water tide-marks, mold, soot, cracks. World-space noise, so
// neighbouring blocks with the same level join up seamlessly. Floors get grit and dust, walls drip streaks, ceilings leak stains.
const WEAR_GLSL = `
  float fb3(vec2 p){ return nn(p)*.533 + nn(p*2.03+17.)*.267 + nn(p*4.11+31.)*.133 + nn(p*8.3+5.)*.067; }
  vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))))*43758.5453); }
  float cellEdge(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8., d2=8.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 r=g+h2(i+g)*.85-f; float d=dot(r,r); if(d<d1){d2=d1;d1=d;} else if(d<d2) d2=d; }
    return sqrt(d2)-sqrt(d1); }
  float bit(float m, float b){ return mod(floor(m / b), 2.); }
  vec3 wearCol(vec3 col, vec3 wp, vec3 nw, float wv){
    vec3 orig = col; float lv = mod(wv, 8.); if (lv < .5) return col; float mk = floor(wv / 8. + .01); float k = min(lv, 4.) / 4.;
    if (mk < .5) mk = 31.;
    float fl = step(.5, nw.y), ce = step(.5, -nw.y), wa = 1. - fl - ce;
    vec3 Q = floor(wp * 64.) / 64.;
    vec2 c = wa > .5 ? vec2(dot(Q.xz, vec2(-nw.z, nw.x)), Q.y) : Q.xz;
    vec2 px = floor(c * 64.);
    // grime: uneven darkening, a little brown and desaturated
    float g = fb3(c * .9 + 3.);
    col *= 1. - k * (.04 + .14 * g);
    float lum = dot(col, vec3(.3, .5, .2)); col = mix(col, vec3(lum) * vec3(1.06, .96, .8), .22 * k);
    // walls: dirty drips running down, heavier toward the bottom of each block
    if (wa > .5) { float dr = nn(vec2(c.x * 6., c.y * .3 + nn(vec2(c.x * .8, 1.)) * 3.)); col *= 1. - smoothstep(.6, .95, dr) * .28 * k;
      col *= 1. - smoothstep(.6, .9, hh(vec2(px.x, floor(c.y * 2.)))) * .05 * k; }
    // floors: grit specks, dust drifts and scuffs
    if (fl > .5) { float sp = step(.96 - .05 * k, hh(px)); col = mix(col, vec3(.14, .12, .1), sp * .5);
      col = mix(col, vec3(.47, .42, .35), smoothstep(.55, .85, fb3(c * .45 + 40.)) * .32 * k);
      col *= 1. - smoothstep(.62, .8, nn(vec2(c.x * 1.3 + c.y * .4, c.y * 4.))) * .08 * k; }
    // peeling paint (walls and ceilings): flakes torn back to bare grey plaster with a dark lifted rim and a light curled edge
    if (bit(mk, 16.) > .5 && fl < .5) { float p = fb3(c * 2.6 + 90.) * .75 + nn(c * 9. + 4.) * .25, t = .8 - .13 * k; float inn = step(t, p), rim = step(t - .022, p) - inn;
      float ol = dot(orig, vec3(.3, .5, .2)); vec3 bare = vec3(ol) * vec3(.92, .9, .84) * (.8 + .14 * hh(px + 7.)); col = mix(col, bare, inn); col *= 1. - rim * .5;
      col = mix(col, orig * 1.15, (step(t - .04, p) - step(t - .022, p)) * .6); }
    // water damage: brown tide-marked blotches, stronger from ceilings and floors
    if (bit(mk, 2.) > .5) { vec2 wc = wa > .5 ? vec2(c.x * .8, c.y * .38) : c * .6; float w = fb3(wc + 120.), t = (wa > .5 ? .76 : .72) - .11 * k;
      float inn = smoothstep(t, t + .015, w), r1 = step(t - .014, w) - step(t, w), r2 = step(t + .05, w) - step(t + .062, w);
      col = mix(col, col * vec3(.85, .74, .56), inn * .8); col = mix(col, vec3(.34, .26, .16), r1 * .8 + r2 * .5); }
    // mold: dark green-black speckled clusters, mostly on ceilings and the bottom of walls
    if (bit(mk, 1.) > .5) { float cl = fb3(c * 1.1 + 200.), t = .78 - .11 * k - ce * .05 + fl * .05 + (wa > .5 ? smoothstep(0., 1., fract(c.y)) * .04 : 0.);
      float a = smoothstep(t, t + .08, cl), sp = step(.38, hh(floor(c * 40.)));
      col = mix(col, mix(vec3(.04, .06, .03), vec3(.2, .25, .1), hh(floor(c * 40.) + 3.)), a * (.45 + .55 * sp) * .92); }
    // soot: smoky smudges, streaked upward on walls (mostly on badly damaged blocks)
    if (bit(mk, 4.) > .5) { float s = fb3(vec2(c.x * .5, c.y * (wa > .5 ? .22 : .5)) + 300.), t = .86 - .1 * k; col *= 1. - smoothstep(t, t + .12, s) * .7; }
    // cracks: thin dark wandering fractures in patches, with finer hairlines around them
    if (bit(mk, 8.) > .5) { float reg = smoothstep(.6 - .12 * k, .72, fb3(c * .35 + 400.)); vec2 cw = c + vec2(nn(c * 3.1) - .5, nn(c * 3.1 + 50.) - .5) * .35;
      float e = cellEdge(cw * 1.4 + 9.); col *= 1. - (1. - step(.035, e)) * reg * .75; col *= 1. - (1. - step(.018, cellEdge(cw * 4. + 31.))) * reg * .3; }
    return col; }`;

// ---------- world material (texture array + overlays + paint) ----------
const U = { uT: { value: null }, uOv: { value: null }, uDec: { value: null }, uTime: { value: 0 }, uAmb: { value: 1 }, uLeaf: { value: .3 } };
function worldMat(cutout, rep) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, metalness: 0, side: cutout ? THREE.DoubleSide : THREE.FrontSide, alphaTest: cutout ? .5 : 0, transparent: false });
  m.customProgramCacheKey = () => 'world' + (cutout ? 'C' : 'O') + (rep ? 'R' : ''); /* same onBeforeCompile source for every variant: without this three reuses one program */
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 aUv; attribute float aL, aO, aD, aE, aS, aW; attribute vec3 aR; varying vec2 vT; varying float vL, vO, vDc, vE, vG, vWr, vSh; varying vec3 vW, vNw, vR; uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vT = aUv; vL = aL; vO = aO; vDc = aD; vR = aR; vE = aE; vG = aS < -.5 ? 1. : 0.; vWr = mod(aW, 8.); vSh = floor(aW / 8. + .01); vNw = normal; 
      #ifdef USE_INSTANCING
      vec4 wp0 = modelMatrix * instanceMatrix * vec4(position, 1.);
      #else
      vec4 wp0 = modelMatrix * vec4(position, 1.);
      #endif
       vW = wp0.xyz;
      if (aS > .5) { float sw = sin(uTime * 1.8 + wp0.x * .7 + wp0.z * .5) * .08; transformed.x += sw; transformed.z += sw * .6; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform highp sampler2DArray uT, uOv, uDec; uniform float uAmb, uLeaf; varying vec2 vT; varying float vL, vO, vDc, vE, vG, vWr, vSh; varying vec3 vW, vNw, vR;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float nn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x), mix(hh(i+vec2(0,1)),hh(i+1.),f.x), f.y); }
      ${WEAR_GLSL}`)
      .replace('#include <map_fragment>', `
      vec2 tu = ${rep ? 'fract(vec2(vT.x, -vT.y))' : 'vec2(vT.x, 1. - vT.y)'}; vec4 tc = ${rep ? 'textureGrad(uT, vec3(tu, floor(vL + .5)), dFdx(vT), dFdy(vT))' : 'texture(uT, vec3(tu, floor(vL + .5)))'};
      ${cutout ? 'if (tc.a < .5) discard;' : ''}
      if (vDc > 9.5) { /* road paint drawn along the road (vR = distance from the centre line, distance along, heading), on a 1/64 m pixel grid, worn into chips */
        float kd = vDc - 10., kind = floor(kd * .5 + .01), fad = kd - kind * 2.; vec2 g = floor(vW.xz * 64.) / 64. + 1. / 128., dl = g - vW.xz; float ca = cos(vR.z), sa = sin(vR.z);
        float off = vR.x - dl.x * sa + dl.y * ca, sl = vR.y + dl.x * ca + dl.y * sa, ao = abs(off), yl = 0., wl = 0.;
        if (kind < .5) { yl = step(.06, ao) * step(ao, .18); wl = step(3.04, ao) * step(ao, 3.18); }
        else if (kind < 1.5) { yl = step(ao, .065) * step(mod(sl, 12.), 4.); wl = step(2.12, ao) * step(ao, 2.24); }
        float n = nn(g * 3.1) * .55 + nn(g * 17.) * .3 + hh(g) * .15, a = min(1., yl + wl) * step(mix(.34, .52, fad) + wl * .08, n);
        vec3 pc = mix(vec3(.74, .6, .2), vec3(.8, .78, .72), wl) * mix(.8, 1.04, nn(g * 9.));
        tc.rgb = mix(tc.rgb, pc, a * mix(.92, .72, fad)); }
      else if (vDc > -.5) { vec4 d = texture(uDec, vec3(tu, vDc)); tc.rgb = mix(tc.rgb, d.rgb, d.a); }
      if (vO > -.5) { vec4 o = texture(uOv, vec3(tu, floor(vO + .5))); tc.rgb = mix(tc.rgb, o.rgb, o.a); }
      float m = nn(vW.xz * .07) * .6 + nn(vW.xz * .23 + 9.) * .4; tc.rgb *= mix(.86, 1.08, m);
      tc.rgb *= mix(.8, 1., smoothstep(${GY + 1}., ${GY + 2.2}, vW.y) * .7 + .3);
      if (vG > .5) { float cw = vW.x + vW.z; float st = nn(vec2(cw * 2.6, vW.y * .3 + nn(vec2(cw * .4, 3.)) * 4.));
        float streak = smoothstep(.56, .92, st) * .38; float spl = (1. - smoothstep(${GY + 1}., ${(GY + 2.1).toFixed(1)}, vW.y)) * (.25 + .2 * nn(vec2(cw * 5., vW.y * 6.)));
        tc.rgb *= 1. - streak - spl; float moss = (1. - smoothstep(${GY + 1}., ${(GY + 1.7).toFixed(1)}, vW.y)) * smoothstep(.5, .8, nn(vec2(cw * 1.7, vW.y * 2.5) + 7.)); tc.rgb = mix(tc.rgb, vec3(.2, .23, .1), moss * .7); }
      if (vWr > .5) tc.rgb = wearCol(tc.rgb, vW, vNw, vWr);
      diffuseColor.rgb *= tc.rgb;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      // polished floors (DEF.shine): a soft sheen that catches window light and lamps, duller and patchier the more worn
      if (vSh > .5 && vNw.y > .5) { float pol = nn(vW.xz * .8 + 31.) * .6 + nn(vW.xz * 3.1) * .4; float r = .2 + vWr * .1 + smoothstep(.35, .85, pol) * (.16 + vWr * .07); roughnessFactor = clamp(mix(roughnessFactor, r, vSh / 4.), .2, .95); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * max(vE, 0.) + (vE < -.05 ? diffuseColor.rgb * uLeaf * -vE : vec3(0.)); // leaves: sunlight passing through them (uLeaf follows the sun), so shaded foliage stays green, not black
      // polished floors: a faint sky-coloured gloss at grazing angles, as if the floor reflected the room (fades with wear and at night)
      if (vSh > .5 && vNw.y > .5) { vec3 vd = normalize(cameraPosition - vW); float fr = pow(1. - clamp(vd.y, 0., 1.), 4.); float gl = vSh / 4. * clamp(1.15 - vWr * .22, .2, 1.) * (.55 + .45 * nn(vW.xz * .8 + 31.));
        totalEmissiveRadiance += vec3(.72, .76, .8) * fr * gl * .16 * uAmb; }`);
  };
  return m;
}
const matO = worldMat(false), matC = worldMat(true);
/* master trees: UVs in metres, repeated per 1 m tile */
const matTO = worldMat(false, true), matTC = worldMat(true, true), matTOI = worldMat(false, true), matTCI = worldMat(true, true); /* *I: instanced copies only (one material for both kinds makes three re-check the shader on every draw) */
// Chunk meshes stream around the camera (Phase A3): only chunks within the view distance get a mesh, nearest first, a few per frame,
// and chunks a ring past it are dropped and their geometry freed. Edits to a chunk that has no mesh need nothing: it is meshed fresh
// from the blocks when you come back. View distance (in 16-block chunks) is a setting; fog hides the edge.
const chunks = new Map(); // "cx,cz" -> { ms: [opaque, cutout, water?], cx, cz }
const { mat: matW, WU: waterU } = makeWaterMat(THREE, U, skyU); // B4 water surfaces (js/core/water.js)
const NX = W / CS, NZ = D / CS;
let viewR = 6, lastC = '';
const inPlot = (cx, cz) => cx >= 0 && cz >= 0 && cx < NX && cz < NZ;
const chunkRev = { n: 0 }; /* bumps whenever a chunk mesh is added or dropped (far terrain re-cuts its mask) */
function dropChunk(k) { const c = chunks.get(k); if (!c) return; c.ms.forEach(m => { scene.remove(m); m.geometry.dispose(); }); chunks.delete(k); chunkRev.n++; }
function rebuild(cx, cz, force = false) { if (!inPlot(cx, cz)) return; const k = cx + ',' + cz; if (!force && !chunks.has(k)) return; dropChunk(k);
  const [go, gc, gw] = Wd.buildChunk(cx, cz); freeOnUpload(go); freeOnUpload(gc); freeOnUpload(gw); const mo = new THREE.Mesh(go, matO), mc = new THREE.Mesh(gc, matC);
  mo.castShadow = mo.receiveShadow = true; mc.receiveShadow = true; scene.add(mo, mc); const ms = [mo, mc];
  if (gw.attributes.position) { const mw = new THREE.Mesh(gw, matW); mw.receiveShadow = true; mw.renderOrder = 1; scene.add(mw); ms.push(mw); } else gw.dispose(); /* only chunks with water get a water mesh */
  chunks.set(k, { ms, cx, cz }); chunkRev.n++; }
const rebuildLoaded = () => { for (const c of [...chunks.values()]) rebuild(c.cx, c.cz, true); };
// nearest-first build order within radius r, as offsets (cached per radius)
const ORDER = new Map(); const orderFor = r => { let o = ORDER.get(r); if (!o) { o = []; for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dz * dz <= r * r + r) o.push([dx, dz, dx * dx + dz * dz]); o.sort((a, b) => a[2] - b[2]); ORDER.set(r, o); } return o; };
// build up to `budget` missing chunks around (px, pz); all = build every one now (loading screens). Returns how many are still missing.
function streamChunks(px, pz, budget = 2, all = false) { const ccx = Math.floor(px / CS), ccz = Math.floor(pz / CS), key = ccx + ',' + ccz, r = viewR;
  if (key !== lastC) { lastC = key; const lim = (r + 1) * (r + 1) + r + 1; for (const [k, c] of [...chunks]) { const dx = c.cx - ccx, dz = c.cz - ccz; if (dx * dx + dz * dz > lim) dropChunk(k); } }
  let built = 0, missing = 0; for (const [dx, dz] of orderFor(r)) { const cx = ccx + dx, cz = ccz + dz; if (!inPlot(cx, cz) || chunks.has(cx + ',' + cz)) continue; const near = dx * dx + dz * dz <= 2; if (gate && !all && !near && !gate(cx, cz)) { missing++; continue; } if (all || built < budget || dx * dx + dz * dz <= 2) { rebuild(cx, cz, true); built++; } else missing++; } // your own chunk and its neighbours never wait
  return missing; }
function setViewDist(n) { viewR = Math.max(2, Math.min(32, n | 0)); lastC = ''; scene.fog.far = Math.max(viewR * CS - 6, farView); }
// B5 far terrain: when it is on, the view-distance fade moves out to its edge and the camera sees that far
let farView = 0; function setFarView(d) { farView = d > 0 ? d : 0; scene.fog.far = Math.max(viewR * CS - 6, farView); camera.far = Math.max(700, farView * 1.5 + 200); camera.updateProjectionMatrix(); }
let gate = null; const setChunkGate = f => { gate = f; };
const chunkStats = () => ({ loaded: chunks.size, viewR, total: NX * NZ });
const dirty = new Set();
const markDirty = (x, z) => { const cx = Math.floor(x / CS), cz = Math.floor(z / CS); dirty.add(cx + ',' + cz);
  if (x % CS === 0) dirty.add((cx - 1) + ',' + cz); if (x % CS === CS - 1) dirty.add((cx + 1) + ',' + cz); if (z % CS === 0) dirty.add(cx + ',' + (cz - 1)); if (z % CS === CS - 1) dirty.add(cx + ',' + (cz + 1)); };
// ground beyond the town edge
// a ring around the plot only: under the world itself it would show through every hole dug in the ground
const farShape = new THREE.Shape([new THREE.Vector2(-450, -450), new THREE.Vector2(450, -450), new THREE.Vector2(450, 450), new THREE.Vector2(-450, 450)]);
farShape.holes.push(new THREE.Path([new THREE.Vector2(-W / 2, -D / 2), new THREE.Vector2(-W / 2, D / 2), new THREE.Vector2(W / 2, D / 2), new THREE.Vector2(W / 2, -D / 2)]));
const far = new THREE.Mesh(new THREE.ShapeGeometry(farShape), new THREE.MeshStandardMaterial({ color: 0x4a4a2a, roughness: 1 }));
far.rotation.x = -Math.PI / 2;
far.position.set(W / 2, GY + .98, D / 2);
far.receiveShadow = true;
scene.add(far);

export { gradeU };
export { matO, matC, matTO, matTC, matTOI, matTCI, matW, waterU };
export { sky, far, canvas, renderer, applyQuality, scene, camera, vmScene, vmCam, skyU, hemi, sun, vmHemi, vmSun, flash, muzzle, composer, setupPost, U, NX, NZ, 
  rebuild, dirty, markDirty, streamChunks, setViewDist, rebuildLoaded, chunkStats, setFarView, setChunkGate, chunks, chunkRev };
