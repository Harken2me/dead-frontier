// Phase B4: the water surface material. One standard material (so it gets the sun, sky light, shadows and fog like everything
// else) with its own colour, ripples and foam. Built for phones: ripples come from one small tiling normal texture sampled four
// times (two scales, two flow phases), no reflection pass, no extra render targets.
// Per-vertex data (from world.js addWater): aWa = depth to the bed (m), shore (1 at a bank), kind (1 river, 2 pond, 3 swamp),
// side (1 = a falling or cut face); aFl = flow direction x, z and speed (m/s).
// No imports: render.js passes THREE and the shared uniforms in, so this file never changes the module load order.
export function makeWaterMat(THREE, U, skyU) {
  // tiling ripple texture: rg = surface normal, b = foam / scum mask, a = slow patch noise
  const S = 128, data = new Uint8Array(S * S * 4), hgt = new Float32Array(S * S), foam = new Float32Array(S * S);
  let sd = 77; const rr = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
  const oct = (out, cells, amp) => { const g = Array.from({ length: cells * cells }, rr), sm = t => t * t * (3 - 2 * t);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const fx = x / S * cells, fy = y / S * cells, xi = Math.floor(fx), yi = Math.floor(fy), tx = sm(fx - xi), ty = sm(fy - yi);
      const a = g[yi % cells * cells + xi % cells], b = g[yi % cells * cells + (xi + 1) % cells], c = g[(yi + 1) % cells * cells + xi % cells], d = g[(yi + 1) % cells * cells + (xi + 1) % cells];
      out[y * S + x] += ((a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty) * amp; } };
  oct(hgt, 4, .5); oct(hgt, 8, .3); oct(hgt, 16, .15); oct(hgt, 32, .06); oct(foam, 8, .55); oct(foam, 32, .45);
  const pat = new Float32Array(S * S); oct(pat, 2, .6); oct(pat, 4, .4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, l = hgt[y * S + (x + S - 1) % S], r = hgt[y * S + (x + 1) % S], u = hgt[((y + S - 1) % S) * S + x], d = hgt[((y + 1) % S) * S + x];
    const nx = (l - r) * 5, nz = (u - d) * 5; data[i * 4] = Math.max(0, Math.min(255, 128 + nx * 127)); data[i * 4 + 1] = Math.max(0, Math.min(255, 128 + nz * 127)); data[i * 4 + 2] = foam[i] * 255; data[i * 4 + 3] = pat[i] * 255; }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
  const WU = { uRip: { value: tex }, uTime: U.uTime, uHor: skyU.uHor, uZen: skyU.uZen, uUnder: { value: 0 }, uNight: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .07, metalness: 0, transparent: true, depthWrite: true, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'water1';
  m.onBeforeCompile = s => { Object.assign(s.uniforms, WU);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aWa; attribute vec3 aFl; varying vec4 vWa; varying vec3 vFl; varying vec3 vWp; varying vec3 vNg;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vWa = aWa; vFl = aFl; vWp = (modelMatrix * vec4(position, 1.)).xyz; vNg = normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uRip; uniform float uTime, uUnder, uNight; uniform vec3 uHor, uZen; varying vec4 vWa; varying vec3 vFl; varying vec3 vWp; varying vec3 vNg;
      vec3 wN; float wFoam, wScum, wPat;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float depth = vWa.x, shore = vWa.y, kind = vWa.z, side = vWa.w; vec2 p = vWp.xz; vec2 fl = vFl.xy; float sp = vFl.z;
        // two flow phases cross-faded so the ripples drift downstream forever without stretching; still water drifts very slowly
        float t = uTime * (sp > .01 ? .35 : .05), ph0 = fract(t), ph1 = fract(t + .5), wb = abs(ph0 * 2. - 1.);
        vec2 dir = sp > .01 ? fl * sp * 2.2 : vec2(.6, .4);
        vec4 a0 = texture2D(uRip, p * .11 - dir * ph0 * .11), a1 = texture2D(uRip, p * .11 - dir * ph1 * .11 + .37);
        vec4 b0 = texture2D(uRip, p * .37 - dir * ph0 * .37 + .13), b1 = texture2D(uRip, p * .37 - dir * ph1 * .37 + .61);
        vec4 A = mix(a0, a1, wb), Bq = mix(b0, b1, wb);
        float rough = kind > 2.5 ? .35 : kind > 1.5 ? .7 : 1.; // swamp barely moves, ponds a little, rivers ripple
        vec2 n2 = ((A.rg - .5) * .9 + (Bq.rg - .5) * .6) * rough * (side > .5 ? .2 : 1.);
        wN = normalize(side > .5 ? vNg + vec3(n2.x, 0., n2.y) : vec3(n2.x, 1., n2.y));
        wPat = texture2D(uRip, p * .018 + .2).a;
        // colour: silty brown-green river, murky green pond, tea-dark swamp. Shallows show the bed (low alpha), depth goes opaque.
        vec3 sh = kind > 2.5 ? vec3(.15, .13, .07) : kind > 1.5 ? vec3(.19, .21, .13) : vec3(.30, .29, .20);
        if (kind < 1.5 && sp > .01 && depth < 1.2) sh *= .8; /* creeks: tea-brown shallows over a stony bed, not a pale sheet */
        vec3 dp = kind > 2.5 ? vec3(.045, .04, .02) : kind > 1.5 ? vec3(.06, .075, .05) : vec3(.10, .12, .08);
        if (side > .5) { sh = mix(sh, dp, .5); }
        float dd = smoothstep(.05, kind > 1.5 ? 1.2 : 2.4, depth); vec3 col = mix(sh, dp, dd);
        col *= .9 + wPat * .2; // slow patches of silt and shade
        // foam and scum: dirty foam lines along banks, streaks on fast water; duckweed and scum mats on still and swamp water
        float fm = (Bq.b * .6 + A.b * .4);
        wFoam = side > .5 ? smoothstep(.45, .8, texture2D(uRip, vec2(vWp.x + vWp.z, vWp.y * .5 + uTime * 1.6) * .5).b) * .45
                          : smoothstep(.72, .98, fm + shore * .2) * shore * (kind > 2.5 ? .25 : .55) + smoothstep(.84, .97, fm) * min(sp, 1.) * .25;
        float pat2 = texture2D(uRip, p * .07 + .5).a; /* duckweed and scum: drifts against the banks and in a few open patches */
        wScum = kind > 1.5 ? smoothstep(kind > 2.5 ? .66 : .74, kind > 2.5 ? .78 : .86, pat2 * .55 + wPat * .3 + shore * .28 + (A.b - .5) * .12) : smoothstep(.86, .95, wPat) * shore * .5;
        // oily sheen: rare iridescent smears on still and slow water (fuel from wrecks and drums upstream)
        float oil = smoothstep(.78, .86, texture2D(uRip, p * .009 + 3.7).a) * (1. - wScum) * .5;
        col += oil * (.5 + .5 * cos(6.2831 * (fm * 2. + vec3(0., .33, .67)))) * .12;
        col = mix(col, vec3(.56, .54, .46), wFoam); col = mix(col, kind > 2.5 ? vec3(.13, .17, .05) : vec3(.17, .22, .08), wScum * .9);
        diffuseColor.rgb = col;
        diffuseColor.a = clamp(mix(kind > 1.5 ? .78 : .45, kind > 2.5 ? .97 : .93, dd) + wFoam * .5 + wScum, 0., 1.) * (side > .5 ? .6 : 1.);
        if (uUnder > .5) diffuseColor.a = .75;
      }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(.06, .85, max(wFoam, wScum)); roughnessFactor = max(roughnessFactor, .42 * uNight); /* moonlight: a soft broad sheen, not hard sparkles */`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directSpecular *= 1. - .8 * uNight;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize((viewMatrix * vec4(wN, 0.)).xyz); if (!gl_FrontFacing && vNg.y > .5) normal = -normal;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { // sky reflected at grazing angles (fresnel), from the sky dome's own colours; none from below the surface
        vec3 V = normalize(cameraPosition - vWp); float cosi = max(dot(wN, V), 0.), fr = .02 + .98 * pow(1. - cosi, 5.);
        vec3 R = reflect(-V, wN); vec3 sk = mix(uHor, uZen, clamp(R.y * 1.4, 0., 1.));
        float on = (1. - max(wFoam, wScum)) * (cameraPosition.y > vWp.y ? 1. : 0.) * (vWa.w > .5 ? .3 : 1.);
        totalEmissiveRadiance += sk * fr * .42 * on; diffuseColor.a = max(diffuseColor.a, fr * on * .7); /* muted: murky water under a hazy sky, not a mirror */
      }`);
  };
  return { mat: m, WU };
}
