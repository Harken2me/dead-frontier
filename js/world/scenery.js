// Signs, cars, poles and other static voxel scenery.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import '../core/render.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { vehModel, carModel } from '../props.js';
import { rnd, freeOnUpload } from '../core/util.js';
import { scene } from '../core/render.js';
const { GY } = Wd;

// ---------- props: signs, cars, poles, note ----------
const pxTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.colorSpace = THREE.SRGBColorSpace; return t; };
const speck = (g, w, h, base, amt, n = .6) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = (rnd() - .5) * amt; g.fillStyle = `rgb(${base[0] + v},${base[1] + v},${base[2] + v * .9})`; g.fillRect(x, y, 1, 1); } };
function signTex(s) {
  const W2 = 256, H2 = Math.round(256 * s.h / s.w);
  return pxTex(W2, H2, (g, w, h) => {
    const st = { store: [[74, 52, 38], '#e8dcc0'], diner: [[160, 40, 34], '#f2ece0'], gas: [[210, 204, 190], '#a8302a'], neon: [[22, 18, 20], '#ff4a5e'], police: [[38, 52, 86], '#e8e4d8'], plain: [[120, 118, 112], '#1f1c1a'] }[s.style];
    speck(g, w, h, st[0], 22); g.fillStyle = st[1]; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = s.text, fs = Math.min(h / lines.length * .72, w / Math.max(...lines.map(l => l.length)) * 1.5);
    g.font = `700 ${fs}px Oswald, Impact, sans-serif`; if (s.style === 'neon') { g.shadowColor = '#ff2040'; g.shadowBlur = 8; }
    lines.forEach((l, i) => g.fillText(l, w / 2, h * (i + .5) / lines.length + 1));
    g.shadowBlur = 0; for (let i = 0; i < w * h * .05; i++) { g.fillStyle = `rgba(${st[0]},${.5 + rnd() * .5})`; g.fillRect(rnd() * w | 0, rnd() * h | 0, 1 + (rnd() * 3 | 0), 1); }
    if (s.style === 'diner') { g.fillStyle = '#f2ece0'; g.fillRect(4, 4, w - 8, 2); g.fillRect(4, h - 6, w - 8, 2); }
  });
}
const signMeshes = [];
// signs are real boards: a plate with thickness, a frame and a painted metal back; pylon signs read the same from both sides
const signBack = new THREE.MeshStandardMaterial({ color: 0x4a4744, roughness: .8, metalness: .4 }), signEdge = new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: .7, metalness: .5 });
function signBoard(w, h, d, front, back) { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [signEdge, signEdge, signEdge, signEdge, front, back]); m.castShadow = m.receiveShadow = true; g.add(m);
  const f = .07; for (const [fw, fh, x, y] of [[w + f * 2, f, 0, h / 2 + f / 2], [w + f * 2, f, 0, -h / 2 - f / 2], [f, h, -w / 2 - f / 2, 0], [f, h, w / 2 + f / 2, 0]]) boxM(fw, fh, d + .04, signEdge, x, y, 0, g); return { g, m }; }
function buildSigns() { for (const s of Wd.signs) signVisual(s); }
function signVisual(s) { { if (s.g) scene.remove(s.g); const t = signTex(s), neon = s.style === 'neon';
  const front = new THREE.MeshStandardMaterial({ map: t, roughness: .9, emissive: neon ? 0xffffff : 0x000000, emissiveMap: neon ? t : null, emissiveIntensity: neon ? 1.6 : 0 });
  const d = s.pylon ? .3 : .12, { g } = signBoard(s.w, s.h, d, front, s.pylon ? front : signBack); g.position.set(s.x, s.y, s.z); g.rotation.y = s.ry;
  if (!s.pylon) g.translateZ(d / 2 + .02); // sit on the wall, not inside it
  else { boxM(.5, .25, .5, signEdge, 0, -s.h / 2 - .2, 0, g); } // collar where the board meets the pole
  scene.add(g); s.g = g; signMeshes.push({ material: front }); } }
const boxM = (w, h, d, mat, x, y, z, g) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const paintMat = (base, rust) => new THREE.MeshStandardMaterial({ roughness: .8, map: pxTex(16, 16, (g, w, h) => { speck(g, w, h, base, 24); for (let i = 0; i < rust * 40; i++) { g.fillStyle = rnd() < .5 ? '#6a3a22' : '#93582f'; g.fillRect(rnd() * 16 | 0, rnd() * 16 | 0, 1 + (rnd() * 3 | 0), 1 + (rnd() * 2 | 0)); } }) });
const tireM = new THREE.MeshStandardMaterial({ color: 0x1d1b1a, roughness: 1 }), glassM = new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: .15, metalness: .5 });
const siren = [];
const VEHK = new Set(['van', 'ambulance', 'ambopen', 'suv', 'bus', 'reefer']);
// cars share one model per kind and one of 5 seed variants (a 10 cm voxel car is ~1.7 MB of geometry; a car park of them crashed tablets)
const CARS = new Map(); const carTpl = (kind, sd) => { const sv = ((sd % 5) + 5) % 5, k = kind + '|' + sv; let t = CARS.get(k);
  if (!t) { t = VEHK.has(kind) ? vehModel(kind, sv + 3) : carModel(kind, sv + 3); t.traverse(q => { if (q.geometry) { q.geometry.userData.shared = true; freeOnUpload(q.geometry); } }); CARS.set(k, t); } return t.clone(); };
function makeCar(c) { const sd = c.sd ?? ((c.x * 31 + c.z * 17) | 0), g = carTpl(c.kind, sd);
  if (c.flip) { const f = new THREE.Group(); g.rotation.z = Math.PI; g.position.y = 2.35; f.add(g); f.position.set(c.x, c.y ?? GY + 1, c.z); f.rotation.y = c.ry; scene.add(f); c.g = f; return; }
  if (c.kind === 'police') { const y = g.userData.lightBarY + .07;
    const r = boxM(.5, .14, .3, new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: 0 }), -.3, y, -.15, g), b = boxM(.5, .14, .3, new THREE.MeshStandardMaterial({ color: 0x000040, emissive: 0x2244ff, emissiveIntensity: 0 }), .3, y, -.15, g); siren.push([r, b]); }
  g.position.set(c.x, c.y ?? GY + 1, c.z); g.rotation.y = c.ry; scene.add(g); c.g = g; }

export { pxTex, speck, signMeshes, signEdge, buildSigns, signVisual, boxM, paintMat, siren, makeCar };
