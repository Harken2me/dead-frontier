// Ceiling-hung wayfinding signs and exit signs (Lucas 2026-12-16: "Add exit signs and realistic hospital signs that hang from the
// roof, the ones you have now aren't very good").
// Wayfinding sign: a thin double-sided aluminium panel in an extruded frame, hung on two steel aircraft cables from small ceiling
// canopies, like real hospital corridor signs. One row per destination, each with its own colour tab and a proper arrow; pictograms
// for lifts, stairs, toilets, wheelchair access and the red cross. Worn ones hang crooked; wrecked ones dangle from one cable.
// Exit signs: the US moulded box with red EXIT letters and chevrons (or the green running man), dead: no power anywhere.
// Wall box, ceiling-hung double face, and a flag mount that sticks out from the wall. Plain three.js geometry (thin parts would be
// too fat as 1/16 m voxels); the caller (props.js) caches each look and shares it.
import * as THREE from 'three';

const hash = (a, b, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const MAT = new Map();
const mat = (col, rough = .5, metal = .4) => { const k = col + '|' + rough + '|' + metal; if (!MAT.has(k)) MAT.set(k, new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal })); return MAT.get(k); };
const ALU = () => mat(0xb4b6b4, .45, .6), ALU_D = () => mat(0x8a8c8c, .5, .6), STEEL = () => mat(0x4a4c4e, .4, .7), WHITE = () => mat(0xe4e2dc, .7, .05), PLASTIC = () => mat(0xe6e2d6, .6, 0);
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = true; q.receiveShadow = true; return q; };
const cyl = (r, h, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), m); q.position.set(x, y, z); q.castShadow = true; return q; };
const TEXC = new Map();
function canvasTex(key, w, h, draw) { if (TEXC.has(key)) return TEXC.get(key); const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; TEXC.set(key, t); return t; }
// dust settling from the top, fingerprints of grime, scratches, chips; heavier with the condition
function wear(c, w, h, seed, cond) { const R = i => hash(seed, i, 71);
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(70,62,48,${.1 + cond * .06})`); g.addColorStop(.45, 'rgba(70,62,48,0)'); g.addColorStop(1, `rgba(50,44,36,${.05 + cond * .04})`); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 30 + cond * 60; i++) { c.fillStyle = R(i) < .55 ? `rgba(36,32,26,${.1 + R(i + 500) * .25})` : `rgba(235,232,222,${.08 + R(i + 900) * .2})`; c.fillRect(R(i + 100) * w, R(i + 200) * h, 1 + R(i + 300) * 2.5, 1 + R(i + 400) * 1.5); }
  c.strokeStyle = 'rgba(225,222,210,.3)'; c.lineWidth = 1; for (let i = 0; i < cond * 3; i++) { const x = R(i + 600) * w, y = R(i + 700) * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R(i + 800) - .5) * 90, y + (R(i + 850) - .5) * 20); c.stroke(); }
  if (cond >= 4) { c.strokeStyle = `rgba(${R(5) < .5 ? '170,30,26' : '20,20,22'},.75)`; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); const x0 = w * (.2 + R(6) * .4), y0 = h * (.3 + R(7) * .3); c.moveTo(x0, y0); for (let k = 1; k < 6; k++) c.lineTo(x0 + k * w * .06, y0 + (R(k + 10) - .5) * h * .5); c.stroke(); } } // a sprayed scrawl across it

// ---- pictograms and arrows, drawn in the current fill colour, centred on (x, y), size s ----
function arrowAt(c, x, y, s, dir) { c.save(); c.translate(x, y); c.rotate(dir === 'up' ? -Math.PI / 2 : dir === 'left' ? Math.PI : dir === 'down' ? Math.PI / 2 : 0);
  c.beginPath(); c.moveTo(-s * .5, -s * .13); c.lineTo(s * .05, -s * .13); c.lineTo(s * .05, -s * .42); c.lineTo(s * .5, 0); c.lineTo(s * .05, s * .42); c.lineTo(s * .05, s * .13); c.lineTo(-s * .5, s * .13); c.closePath(); c.fill(); c.restore(); }
function person(c, x, y, s, skirt) { c.beginPath(); c.arc(x, y - s * .36, s * .1, 0, 6.28); c.fill(); if (skirt) { c.beginPath(); c.moveTo(x - s * .07, y - s * .23); c.lineTo(x + s * .07, y - s * .23); c.lineTo(x + s * .17, y + s * .1); c.lineTo(x - s * .17, y + s * .1); c.closePath(); c.fill(); }
  else c.fillRect(x - s * .1, y - s * .23, s * .2, s * .33); c.fillRect(x - s * .09, y + s * .1, s * .07, s * .4); c.fillRect(x + s * .02, y + s * .1, s * .07, s * .4); }
function icon(c, k, x, y, s) { c.save();
  if (k === 'lift') { c.lineWidth = s * .07; c.strokeStyle = c.fillStyle; c.strokeRect(x - s * .4, y - s * .45, s * .8, s * .9); person(c, x - s * .14, y + s * .05, s * .6); person(c, x + s * .14, y + s * .05, s * .6); c.beginPath(); c.moveTo(x - s * .1, y - s * .3); c.lineTo(x, y - s * .4); c.lineTo(x + s * .1, y - s * .3); c.fill(); }
  else if (k === 'stairs') { c.beginPath(); c.moveTo(x - s * .45, y + s * .45); for (let i = 0; i < 4; i++) { c.lineTo(x - s * .45 + i * s * .225, y + s * .45 - (i + 1) * s * .225); c.lineTo(x - s * .45 + (i + 1) * s * .225, y + s * .45 - (i + 1) * s * .225); } c.lineTo(x + s * .45, y + s * .45); c.closePath(); c.fill(); }
  else if (k === 'wc') { person(c, x - s * .22, y + s * .02, s * .9); person(c, x + s * .22, y + s * .02, s * .9, true); c.fillRect(x - s * .02, y - s * .5, s * .04, s); }
  else if (k === 'wheel') { c.beginPath(); c.arc(x - s * .05, y - s * .38, s * .09, 0, 6.28); c.fill(); c.lineWidth = s * .09; c.strokeStyle = c.fillStyle; c.beginPath(); c.arc(x - s * .02, y + s * .18, s * .26, .4, 5.6); c.stroke(); c.fillRect(x - s * .1, y - s * .26, s * .09, s * .36); c.fillRect(x - s * .1, y + s * .05, s * .3, s * .08); c.fillRect(x + s * .18, y + s * .05, s * .08, s * .35); }
  else if (k === 'cross') { c.fillStyle = '#d8322a'; c.fillRect(x - s * .13, y - s * .42, s * .26, s * .84); c.fillRect(x - s * .42, y - s * .13, s * .84, s * .26); }
  else if (k === 'exit') { person(c, x, y, s * .9); }
  else if (k === 'info') { c.beginPath(); c.arc(x, y, s * .45, 0, 6.28); c.fill(); c.globalCompositeOperation = 'destination-out'; c.fillRect(x - s * .07, y - s * .1, s * .14, s * .4); c.beginPath(); c.arc(x, y - s * .25, s * .08, 0, 6.28); c.fill(); }
  c.restore(); }

// ---- the wayfinding sign ----
// text: rows split by '|'. A row starting '<' points left, ending '>' points right, starting '^' points straight on. Pictograms by
// keyword: [lift] [stairs] [wc] [wheel] [+] [info] or the words ELEVATOR(S) / LIFTS / STAIRS / RESTROOMS / TOILETS / EMERGENCY.
const TABS = ['#2f8f9d', '#d9822b', '#7a4f9a', '#4f9a4f', '#d8b232', '#3d6fb0', '#b04a6a'];
function rowsOf(text) { return text.split('|').map(s => s.trim()).filter(Boolean).slice(0, 4).map(r => { let t = r, dir = null, ic = null;
  if (t.startsWith('<')) { dir = 'left'; t = t.slice(1).trim(); } else if (t.startsWith('^')) { dir = 'up'; t = t.slice(1).trim(); } if (t.endsWith('>')) { dir = 'right'; t = t.slice(0, -1).trim(); }
  const m = /^\[(\w+|\+)\]\s*/.exec(t); if (m) { ic = m[1] === '+' ? 'cross' : m[1]; t = t.slice(m[0].length); }
  if (!ic) { const U = t.toUpperCase(); ic = /ELEVATOR|LIFT/.test(U) ? 'lift' : /STAIR/.test(U) ? 'stairs' : /RESTROOM|TOILET|WC\b/.test(U) ? 'wc' : /EMERGENCY|\bER\b/.test(U) ? 'cross' : /INFORMATION/.test(U) ? 'info' : null; }
  return { t, dir, ic }; }); }
export function wayfindSign(text, seed, cond = 2) {
  const rows = rowsOf(text || 'WARD A >'), n = rows.length, longest = Math.max(...rows.map(r => r.t.length + (r.ic ? 2.5 : 0) + (r.dir ? 3 : 0)));
  const W = Math.min(2.2, Math.max(1, Math.ceil((longest * .085 + .3) * 10) / 10)), RH = n > 2 ? .17 : .21, H = n * RH + .04, PX = 256;
  const U = text.toUpperCase(), red = /EMERGENCY/.test(U) && n === 1, bg = red ? '#a8231d' : '#1e3a5c';
  const draw = (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); const rh = (h - .04 * PX) / n, y0 = .02 * PX;
    rows.forEach((r, i) => { const y = y0 + rh * i, cy = y + rh / 2; if (i) { c.fillStyle = 'rgba(240,240,236,.55)'; c.fillRect(12, y - 1, w - 24, 2); }
      if (!red) { c.fillStyle = TABS[Math.floor(hash(r.t.length * 31 + r.t.charCodeAt(0), r.t.charCodeAt(r.t.length - 1) | 0, 5) * TABS.length)]; c.fillRect(10, y + rh * .16, 9, rh * .68); }
      c.fillStyle = '#f3f2ec'; let x = 32, xr = w - 18; const s = rh * .66;
      if (r.dir === 'left' || r.dir === 'up') { arrowAt(c, x + s * .5, cy, s, r.dir); x += s + 16; } if (r.dir === 'right') { arrowAt(c, xr - s * .5, cy, s, 'right'); xr -= s + 16; }
      if (r.ic) { c.fillStyle = r.ic === 'cross' ? '#f3f2ec' : '#f3f2ec'; if (r.ic === 'cross') { c.fillRect(x, cy - s * .5, s, s); } icon(c, r.ic, x + s * .5, cy, s * .92); x += s + 14; }
      c.fillStyle = '#f3f2ec'; c.textAlign = 'left'; c.textBaseline = 'middle'; let fs = Math.round(rh * .6); c.font = `600 ${fs}px "Helvetica Neue", Arial, sans-serif`; while (c.measureText(r.t).width > xr - x && fs > 10) { fs -= 2; c.font = `600 ${fs}px "Helvetica Neue", Arial, sans-serif`; } c.fillText(r.t, x, cy + 1); });
    wear(c, w, h, seed, cond); };
  const tex = canvasTex('wf|' + text + '|' + (seed % 5) + '|' + cond, Math.round(W * PX), Math.round(H * PX), draw);
  // the back face reads the same way round, so its arrows point the other way (what is to your right from the front is to your left from behind)
  const front = rows.slice(); rows.forEach((r, i) => { rows[i] = { ...r, dir: r.dir === 'left' ? 'right' : r.dir === 'right' ? 'left' : r.dir }; });
  const texB = canvasTex('wfb|' + text + '|' + (seed % 5) + '|' + cond, Math.round(W * PX), Math.round(H * PX), draw); rows.splice(0, rows.length, ...front);
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: .55, metalness: .05 }), faceB = new THREE.MeshStandardMaterial({ map: texB, roughness: .55, metalness: .05 }), edge = ALU();
  const panel = new THREE.Group(), drop = .32 + hash(seed, 3, 1) * .28, T = .035;
  const p = new THREE.Mesh(new THREE.BoxGeometry(W, H, T), [edge, edge, edge, edge, face, faceB]); p.castShadow = p.receiveShadow = true; panel.add(p);
  panel.add(box(W + .016, .028, T + .014, ALU_D(), 0, H / 2 + .014, 0), box(W + .016, .018, T + .014, ALU_D(), 0, -H / 2 - .009, 0)); // extruded top and bottom rails
  for (const sx of [-1, 1]) panel.add(box(.012, H + .046, T + .018, ALU_D(), sx * (W / 2 + .014), 0, 0)); // end caps
  const cx = W / 2 - Math.min(.16, W * .14), top = H / 2 + .028; for (const sx of [-1, 1]) panel.add(cyl(.009, .04, STEEL(), sx * cx, top + .02, 0)); // cable grippers
  const g = new THREE.Group(); g.add(panel);
  const canopy = (x) => { g.add(cyl(.032, .022, WHITE(), x, -.011, 0)); g.add(cyl(.007, .03, STEEL(), x, -.035, 0)); };
  const cable = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), q = box(.005, L, .005, STEEL(), (x0 + x1) / 2, (y0 + y1) / 2, 0); q.rotation.z = Math.atan2(x1 - x0, y0 - y1); q.castShadow = false; g.add(q); };
  const pt = (sx) => new THREE.Vector3(sx * cx, top + .04, 0);
  if (cond >= 4 && hash(seed, 9, 1) < .75) { // one cable gave way: the panel swings down and hangs from the other corner
    const keep = hash(seed, 11, 1) < .5 ? -1 : 1, a = keep * (1.05 + hash(seed, 12, 1) * .3), piv = pt(keep);
    panel.position.set(-piv.x, -piv.y, 0); const hold = new THREE.Group(); hold.add(panel); hold.rotation.z = a; hold.position.set(keep * cx, -drop - .05, 0); g.add(hold);
    canopy(keep * cx); canopy(-keep * cx); cable(keep * cx, -.05, keep * cx, -drop - .05); const stub = .12 + hash(seed, 13, 1) * .2; cable(-keep * cx, -.05, -keep * cx + .02, -.05 - stub); }
  else { const tilt = cond >= 3 ? (hash(seed, 14, 1) - .5) * .16 : 0; panel.position.y = -drop - top - .04; panel.rotation.z = tilt; panel.updateMatrix();
    for (const sx of [-1, 1]) { const q = pt(sx).applyMatrix4(panel.matrix); canopy(sx * cx); cable(sx * cx, -.05, q.x, q.y); } }
  return g; }

// ---- exit signs ----
export const EXIT_LOOKS = ['EXIT', 'EXIT, arrow left', 'EXIT, arrow right', 'EXIT, both arrows', 'Green running man'];
function exitFace(lk, seed, cond) { return canvasTex('ex|' + lk + '|' + (seed % 4) + '|' + cond, 256, 160, (c, w, h) => {
  const green = lk === 4; c.fillStyle = green ? '#2c6a3a' : '#e9e6dc'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
  if (green) { c.fillStyle = '#e9efe6'; c.fillRect(w * .58, h * .18, w * .3, h * .64); c.fillStyle = '#2c6a3a'; c.fillRect(w * .66, h * .26, w * .14, h * .56); c.fillStyle = '#e9efe6'; c.save(); c.translate(w * .38, h * .55); c.rotate(-.25); person(c, 0, 0, h * .6); c.restore(); arrowAt(c, w * .14, h * .55, h * .36, 'left'); }
  else { const col = '#a3201a'; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 96px "Arial Black", "Helvetica Neue", Arial, sans-serif'; c.fillText('EXIT', w / 2, h / 2 + 4, w - 70); // unlit: deep, dull red
    const chev = (x, d) => { c.beginPath(); c.moveTo(x - d * 12, h / 2 - 22); c.lineTo(x + d * 6, h / 2); c.lineTo(x - d * 12, h / 2 + 22); c.lineTo(x - d * 4, h / 2 + 22); c.lineTo(x + d * 14, h / 2); c.lineTo(x - d * 4, h / 2 - 22); c.closePath(); c.fill(); };
    if (lk === 1 || lk === 3) chev(24, -1); if (lk === 2 || lk === 3) chev(w - 24, 1); }
  wear(c, w, h, seed, cond); if (cond >= 3) { c.strokeStyle = 'rgba(30,26,22,.6)'; c.lineWidth = 1.5; const R = i => hash(seed, i, 77); const x0 = R(1) * w, y0 = R(2) * h; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + (R(k + 3) - .5) * 160, y0 + (R(k + 9) - .5) * 110); c.stroke(); } } }); } // cracked diffuser
const EW = .33, EH = .2, ED = .055;
function exitBox(lk, seed, cond, twoFaced) { const g = new THREE.Group(), face = new THREE.MeshStandardMaterial({ map: exitFace(lk, seed, cond), roughness: .5 }), P = PLASTIC();
  g.add(box(EW, EH, ED, P)); const off = cond >= 4 && hash(seed, 21, 2) < .7;
  if (off) { g.add(box(EW - .03, EH - .03, .004, mat(0x2a2826, .9, 0), 0, 0, ED / 2 + .001)); for (const sx of [-.08, .08]) g.add(cyl(.012, .05, mat(0xd8d4c8, .3, .2), sx, 0, ED / 2 + .012)); // housing open: dark inside, dead lamps
    const f = new THREE.Mesh(new THREE.PlaneGeometry(EW - .02, EH - .02), face); f.material.side = THREE.DoubleSide; const hinge = new THREE.Group(); f.position.set(0, -(EH - .02) / 2, 0); hinge.add(f); hinge.position.set(0, -EH / 2 + .01, ED / 2 + .02); hinge.rotation.x = 1.25 + hash(seed, 22, 2) * .3; g.add(hinge); } // the face panel hangs off its bottom clip
  else { const f = new THREE.Mesh(new THREE.PlaneGeometry(EW - .02, EH - .02), face); f.position.z = ED / 2 + .002; g.add(f); }
  if (twoFaced) { const b = new THREE.Mesh(new THREE.PlaneGeometry(EW - .02, EH - .02), new THREE.MeshStandardMaterial({ map: exitFace(lk === 1 ? 2 : lk === 2 ? 1 : lk, seed + 1, cond), roughness: .5 })); b.position.z = -ED / 2 - .002; b.rotation.y = Math.PI; g.add(b); }
  return g; }
// type: exitsign (on the wall, back at z = 0, bottom at y = 0), exitceil (under the ceiling, top at y = 0, faces both ways along z),
// exitflag (sticks out from the wall along +z on a bracket, faces both ways along x, bottom at y = 0)
export function exitModel(type, lk, seed, cond = 2) { const g = new THREE.Group();
  if (type === 'exitceil') { g.add(box(.12, .012, .06, PLASTIC(), 0, -.006, 0)); g.add(box(.02, .07, .02, PLASTIC(), 0, -.047, 0)); const b = exitBox(lk, seed, cond, true); b.position.y = -.082 - EH / 2; if (cond >= 3) b.rotation.z = (hash(seed, 31, 2) - .5) * .2; g.add(b); return g; }
  if (type === 'exitflag') { g.add(box(.08, .24, .012, PLASTIC(), 0, EH / 2 + .02, .006)); const b = exitBox(lk, seed, cond, true); b.rotation.y = Math.PI / 2; b.position.set(0, EH / 2 + .02, .012 + EW / 2); g.add(b); return g; }
  const b = exitBox(lk, seed, cond, false); b.position.set(0, EH / 2, ED / 2); if (cond >= 4 && hash(seed, 41, 2) < .4) { b.rotation.z = (hash(seed, 42, 2) < .5 ? -1 : 1) * .35; } g.add(b); return g; }
