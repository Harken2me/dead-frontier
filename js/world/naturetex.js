// Phase B1: natural ground, rock, tree and plant textures for the biomes, drawn in the style of Lucas's DF v2 tiles:
// 64 px = 1 m, soft blotches at a few scales, muted colours, single-pixel grains. Several variants per surface so
// big areas don't tile visibly. Setting: 1-3 years after a violent collapse, so dead crops, ash and scorch belong here too.
const S = 64;
let seed = 1; const r = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const cl = v => v < 0 ? 0 : v > 255 ? 255 : v;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function vnoise(cells) { const g = Array.from({ length: cells * cells }, r), out = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const fx = x * cells / S, fy = y * cells / S, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells, a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1];
    out[y * S + x] = (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy; } return out; }
// tileable fractal noise: big soft blotches + mid + fine
const fbm = (w = [.5, .3, .2], c = [4, 8, 16]) => { const ns = c.map(vnoise), out = new Float32Array(S * S); for (let i = 0; i < S * S; i++) { let v = 0; for (let k = 0; k < ns.length; k++) v += ns[k][i] * w[k]; out[i] = v; } return out; };
// stretched tileable value noise: cx cells across, cy cells down (bark fibres, rock bedding)
function vnoise2(cx, cy) { const g = Array.from({ length: cx * cy }, r), out = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const fx = x * cx / S, fy = y * cy / S, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), x1 = (x0 + 1) % cx, y1 = (y0 + 1) % cy, a = g[y0 * cx + x0], b = g[y0 * cx + x1], c = g[y1 * cx + x0], d = g[y1 * cx + x1];
    out[y * S + x] = (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy; } return out; }
const at = (n, x, y) => n[(((Math.round(y) % S) + S) % S) * S + (((Math.round(x) % S) + S) % S)];
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
function img(fn) { const d = new Uint8ClampedArray(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = fn(x, y, y * S + x); const i = (y * S + x) * 4; d[i] = cl(c[0]); d[i + 1] = cl(c[1]); d[i + 2] = cl(c[2]); d[i + 3] = c[3] === undefined ? 255 : c[3]; } return d; }
// colour from a smooth palette ramp (no hard steps), with per-pixel jitter like the v2 tiles
const ramp = (stops, t) => { t = Math.max(0, Math.min(1, t)) * (stops.length - 1); const i = Math.min(stops.length - 2, Math.floor(t)); return mix(stops[i], stops[i + 1], t - i); };
const jit = (c, a = 10) => { const v = (r() - .5) * a; return [c[0] + v, c[1] + v, c[2] + v * .85]; };
// a ground surface: ramp over fbm, plus speckles (grains of lighter/darker material)
function ground(stops, o = {}) { const n = fbm(o.w, o.c), f = vnoise(32); const sp = o.speck || [];
  return img((x, y, i) => { let c = jit(ramp(stops, n[i] * (o.k || 1.25) - (o.k ? (o.k - 1) / 2 : .12) + (f[i] - .5) * .45 + (r() - .5) * .18), o.j ?? 18);
    for (const [p, col] of sp) if (r() < p) { c = jit(col, 14); break; } return c; }); }

const N = {};
// --- soils ---
N.soilDark = () => ground([[40, 32, 24], [52, 41, 30], [64, 50, 36], [76, 60, 42]], { speck: [[.02, [96, 84, 66]], [.02, [30, 24, 18]]] });
N.dryDirt = () => { const t = ground([[104, 86, 62], [122, 102, 74], [138, 116, 86], [150, 130, 98]], { speck: [[.03, [168, 150, 120]], [.015, [84, 68, 50]]] }), cr = vnoise(6);
  return img((x, y, i) => { const k = i * 4, v = cr[i]; if (Math.abs(v - .5) < .012) return [t[k] * .7, t[k + 1] * .7, t[k + 2] * .7]; return [t[k], t[k + 1], t[k + 2]]; }); };
N.mud = () => { const t = ground([[46, 36, 26], [58, 46, 33], [70, 56, 40], [82, 66, 48]], { speck: [[.015, [104, 92, 74]]] }), w = vnoise(8);
  return img((x, y, i) => { const k = i * 4; return w[i] > .66 ? [t[k] * .8 + 14, t[k + 1] * .8 + 14, t[k + 2] * .8 + 16] : [t[k], t[k + 1], t[k + 2]]; }); }; // wet sheen pools
N.riverMud = () => { const t = ground([[60, 56, 48], [74, 68, 58], [88, 82, 70], [100, 94, 80]], { speck: [[.03, [120, 114, 100]], [.01, [46, 42, 36]]] });
  return img((x, y, i) => { const k = i * 4, s = Math.sin(y * .55 + Math.sin(x * .12) * 2) * 6; return [t[k] + s, t[k + 1] + s, t[k + 2] + s]; }); }; // silt ripples
N.clay = () => ground([[126, 84, 58], [142, 98, 68], [156, 112, 80], [168, 128, 94]], { w: [.6, .3, .1], speck: [[.01, [184, 150, 118]]], j: 6 });
N.claySide = () => { const n = fbm(); return img((x, y, i) => { const band = Math.floor((y + n[i] * 6) / 9) % 3; const b = band === 0 ? [130, 88, 60] : band === 1 ? [150, 106, 76] : [140, 100, 74]; return jit(b, 10); }); };
// dead farmland: furrows with last season's dead stubble
N.tilled = () => { const t = N.soilDark(); return img((x, y, i) => { const k = i * 4, row = y % 16, ridge = row < 9; let c = [t[k] + (ridge ? 16 : -6), t[k + 1] + (ridge ? 12 : -6), t[k + 2] + (ridge ? 8 : -4)];
  if (ridge && r() < .05) c = jit([150, 128, 84], 16); return c; }); };
// --- grass tops (side faces reuse grassSide built from these) ---
// meadow and patchy grass are built FROM Lucas's v2 grass tiles (passed in), so they share their exact grain and palette
N.meadow = (g, dry) => { const m = vnoise(4), m2 = vnoise(8), sd = vnoise(16); // uncut field: the v2 grass drifting into his dry grass, a few seed heads
  return img((x, y, i) => { const k = i * 4, t = Math.max(0, Math.min(1, (m[i] * .7 + m2[i] * .3 - .38) * 1.6)) * .55; let c = mix([g[k], g[k + 1], g[k + 2]], [dry[k], dry[k + 1], dry[k + 2]], t);
    c = [c[0] * 1.04 + 4, c[1] * 1.03 + 3, c[2] * .96]; if (sd[i] > .66 && r() < .05) c = mix(c, [176, 164, 118], .55); return c; }); };
N.patchy = (g, dirt) => { const m = vnoise(4), m2 = vnoise(8), m3 = vnoise(16); // worn ground: bare dirt showing through the v2 grass, grass edges shading the dirt
  return img((x, y, i) => { const k = i * 4, v = m[i] * .6 + m2[i] * .3 + m3[i] * .1, th = .6; if (v > th) { const e = Math.min(1, (v - th) * 14); const c = [dirt[k], dirt[k + 1], dirt[k + 2]];
      return shade(c, .78 + e * .14); } if (v > th - .03 && r() < .5) return shade([g[k], g[k + 1], g[k + 2]], .86); return [g[k], g[k + 1], g[k + 2]]; }); };
// --- forest floors ---
const LEAF_COLS = [[112, 64, 32], [132, 80, 36], [96, 52, 28], [150, 104, 48], [120, 92, 52], [86, 60, 34], [140, 60, 34]];
N.litter = () => { const base = N.soilDark(), d = new Uint8ClampedArray(base), dens = vnoise(4); // last autumn's leaves, settled and half rotted into the soil
  const put = (px, py, c, a) => { const k = (py * 64 + px) * 4; d[k] = cl(d[k] + (c[0] - d[k]) * a); d[k + 1] = cl(d[k + 1] + (c[1] - d[k + 1]) * a); d[k + 2] = cl(d[k + 2] + (c[2] - d[k + 2]) * a); };
  for (let n = 0; n < 190; n++) { const cx = r() * 64, cy = r() * 64; if (at(dens, cx, cy) < .3 && r() < .6) continue; const a = r() * Math.PI, L = 1.8 + r() * 2.6, W = .9 + r() * 1.2, c = mix(LEAF_COLS[Math.floor(r() * LEAF_COLS.length)], [70, 54, 38], .25 + r() * .35), op = .72 + r() * .28, rot = r() < .3;
    for (let yy = -4; yy <= 4; yy++) for (let xx = -4; xx <= 4; xx++) { const u = xx * Math.cos(a) + yy * Math.sin(a), v = -xx * Math.sin(a) + yy * Math.cos(a); if ((u / L) ** 2 + (v / W) ** 2 > 1) continue; if (rot && r() < .35) continue; // rotted leaves have holes
      const vein = Math.abs(v) < .45 ? .84 : 1, j = (r() - .5) * 10; put((Math.floor(cx + xx) + 64) % 64, (Math.floor(cy + yy) + 64) % 64, [c[0] * vein + j, c[1] * vein + j, c[2] * vein + j], op); } }
  for (let t = 0; t < 3; t++) { let x = r() * 64, y = r() * 64, a = r() * 6.28; for (let q = 0; q < 8 + r() * 8; q++) { x += Math.cos(a); y += Math.sin(a); a += (r() - .5) * .3; put(((Math.floor(x) % 64) + 64) % 64, ((Math.floor(y) % 64) + 64) % 64, [74, 58, 42], .9); } } // twigs
  return d; };
// ---- B4.1 water plants. Flat mats (lily pads, duckweed, scum) are drawn top-down; world.js lays them on the water surface ----
N.lily = () => sprite(put => { const pads = [], fl = r() < .45;
  for (let k = 0; k < 7 + r() * 4; k++) { const R = 5 + r() * 7, x = R + 2 + r() * (60 - 2 * R), y = R + 2 + r() * (60 - 2 * R); if (pads.some(p => Math.hypot(p[0] - x, p[1] - y) < (p[2] + R) * .8)) continue; pads.push([x, y, R]); }
  for (const [px, py, R] of pads) { const notch = r() * 6.28, old = r(), base = old < .22 ? [128, 110, 58] : old < .35 ? [96, 98, 48] : mix([53, 70, 44], [92, 112, 60], r());
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const d = Math.hypot(x, y); if (d > R) continue; let a = Math.atan2(y, x) - notch; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < .22 && d > 1) continue;
      const vein = Math.abs(Math.sin(Math.atan2(y, x) * 7)) < .12 && d > 2, rim = d > R - 1.2; let c = shade(base, (1.05 - d / R * .18) * (vein ? 1.12 : 1) * (rim ? .78 : 1));
      if (old < .22 && r() < .25) c = [104, 78, 44]; if (r() < .04) continue; put(px + x, py + y, jit(c, 8)); } }
  if (fl && pads.length) { const [px, py] = pads[0]; for (let k = 0; k < 14; k++) { const a = k / 14 * 6.28, l = 1.5 + r() * 2.5; for (let q = 0; q < l; q++) put(px + Math.cos(a) * q, py + Math.sin(a) * q, [212 + r() * 30, 206 + r() * 30, 190]); } put(px, py, [200, 170, 70]); } });
N.duckweed = () => { const n = vnoise(6), m = vnoise(14); return sprite(put => { for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const i = y * 64 + x, v = n[i] * .7 + m[i] * .3; if (v < .36 + r() * .1) continue;
  if (r() < .18) continue; const c = r() < .08 ? [70, 76, 36] : mix([86, 108, 46], [128, 140, 70], r() * .7 + (v - .4)); put(x, y, jit(c, 10)); } }); };
N.scum = () => { const n = vnoise(5), m = vnoise2(24, 4); return sprite(put => { for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const i = y * 64 + x, v = n[i] * .75 + m[i] * .25; if (v < .45) continue;
  let c = mix([66, 62, 34], [112, 106, 58], m[i]); if (v > .7 && r() < .3) c = [138, 132, 104]; if (r() < .012) c = [150, 146, 130]; put(x, y, jit(c, 12)); } }); }; // filamentous algae, pale froth where it's thick
N.cattail = (dead) => sprite(put => { for (let i = 0; i < 14; i++) { const x = 5 + r() * 54, h = 36 + r() * 27, g = r(), bent = r() < .15;
    const c = dead ? [150 + g * 30, 128 + g * 22, 80 + g * 16] : mix([82, 105, 64], [120, 134, 90], g); blade(put, x, h, bent ? (r() < .5 ? -.6 : .6) : (r() - .5) * .12, c, 2, (r() - .5) * 6); }
  for (let i = 0; i < 6; i++) { const x = 8 + r() * 48, h = 44 + r() * 19, lean = (r() - .5) * .08; blade(put, x, h, lean, dead ? [140, 120, 84] : [104, 112, 66], 1);
    if (dead && r() < .4) continue; const hl = 8 + r() * 4, top = h - 4; for (let j = 0; j < hl; j++) { const y = 63 - (top - hl + j), px = x + lean * (top - hl + j);
      const c = dead ? (r() < .5 ? [176, 160, 132] : [120, 92, 62]) : [92 - j * 1.5, 58 - j, 32]; put(px - 1, y, c); put(px, y, shade(c, 1.1)); put(px + 1, y, shade(c, .85)); if (dead && r() < .4) put(px + (r() < .5 ? -2 : 2), y, [196, 186, 164]); } } }); // the brown heads; dead ones gone to fluff
N.rush = () => sprite(put => { for (let i = 0; i < 26; i++) { const x = 14 + r() * 36, h = 30 + r() * 30, g = r(), lean = (x - 32) / 32 * .25 + (r() - .5) * .08;
  blade(put, x, h, lean, mix([46, 62, 36], [82, 100, 56], g), 1); if (r() < .3) { const y = h - 8 - r() * 6; for (let q = 0; q < 3; q++) put(x + lean * y + 1 + q * .6, 63 - y + q, [110, 84, 52]); } } }); // soft rush: round dark stems, a seed cluster partway up
N.sedge = () => sprite(put => { for (let i = 0; i < 40; i++) { const x = 22 + r() * 20, h = 18 + r() * 26, g = r(), dead = r() < .3, side = (x - 32) / 10;
  blade(put, x, h, side * .35 + (r() - .5) * .3, dead ? [150, 136, 92] : mix([82, 105, 64], [155, 149, 101], g * .5), 1, side * 9); } }); // tussock: arching blades, old straw at the base
N.buttonbush = () => { const d = sprite(put => bush(put, [[42, 56, 30], [60, 78, 40], [82, 100, 54], [104, 118, 70]]));
  for (let k = 0; k < 9; k++) { const cx = 10 + Math.round(r() * 44), cy = 8 + Math.round(r() * 30); for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { if (x * x + y * y > 5) continue; const j = ((cy + y) * 64 + cx + x) * 4; if (j < 0 || j >= d.length) continue; const t = 1 - (x + y) * .08; d[j] = cl(176 * t); d[j + 1] = cl(150 * t); d[j + 2] = cl(104 * t); d[j + 3] = 255; } }
  return d; }; // swamp shrub with round seed balls gone brown
N.waterIcon = () => { const w = vnoise2(8, 2), f = vnoise(16); return img((x, y, i) => { let c = mix([52, 62, 44], [92, 98, 70], w[i] * .8 + f[i] * .2); if (Math.sin((x + y * .4 + w[i] * 12) * .5) > .93) c = mix(c, [168, 172, 150], .5); return jit(c, 4); }); };
N.needles = () => { const base = N.soilDark(), d = new Uint8ClampedArray(base), dens = vnoise(6); // fallen needles matted over the soil, thicker in drifts
  for (let n = 0; n < 300; n++) { const x0 = r() * 64, y0 = r() * 64, dv = at(dens, x0, y0); if (r() > dv * 1.2) continue; const a = r() * Math.PI * 2, L = 2 + r() * 4, g = r(), c = mix(g < .75 ? [118 + g * 26, 80 + g * 14, 46 + g * 8] : [92, 72, 48], [60, 46, 32], .25 + r() * .3);
    for (let t = 0; t < L; t++) { const px = (Math.floor(x0 + Math.cos(a) * t) + 64) % 64, py = (Math.floor(y0 + Math.sin(a) * t) + 64) % 64, k = (py * 64 + px) * 4; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; } }
  if (r() < .6) { const cx = 6 + r() * 52, cy = 6 + r() * 52; for (let yy = -3; yy <= 3; yy++) for (let xx = -2; xx <= 2; xx++) { if ((xx / 2.4) ** 2 + (yy / 3.4) ** 2 > 1) continue; const k = ((Math.floor(cy + yy)) * 64 + Math.floor(cx + xx)) * 4, sv = (xx + yy) % 2 ? 0 : 14; d[k] = 92 + sv; d[k + 1] = 64 + sv; d[k + 2] = 40 + sv; } } // the odd pinecone
  return d; };
N.moss = () => ground([[46, 66, 28], [60, 84, 34], [78, 100, 40], [98, 118, 50]], { c: [6, 12, 32], w: [.4, .35, .25], speck: [[.04, [104, 122, 54]], [.03, [42, 58, 26]], [.006, [140, 120, 70]]], j: 12 });
// --- rock ---
// --- rock (exposed Kentucky limestone: pale buff-grey beds of uneven thickness, rounded weathered edges, joints offset bed to bed,
// solution pits, rust and water stains running down, lichen; fieldstone: rounded grey-brown stone with mineral grain, no drawn lines) ---
N.limestone = () => { const warp = vnoise2(3, 2), tone = fbm([.5, .3, .2], [4, 8, 32]), grain = vnoise(32), stain = vnoise2(12, 2), lich = vnoise(8), pits = vnoise(16), pit2 = vnoise(32), rec = vnoise(4);
  const beds = []; let y0 = 0; while (y0 < 64) { const h = 8 + Math.floor(r() * 11); beds.push([y0, Math.min(64, y0 + h), r(), r()]); y0 += h; }
  if (beds.length > 1 && beds[beds.length - 1][1] - beds[beds.length - 1][0] < 6) { beds[beds.length - 2][1] = 64; beds.pop(); }
  return img((x, y, i) => { const yy = y + (warp[i] - .5) * 6; let b = beds[0]; for (const q of beds) if (yy >= q[0]) b = q; const t = (yy - b[0]) / (b[1] - b[0]), h = b[1] - b[0];
    // each bed its own tone (some buff, some grey); softer beds weather back and sit in shadow under the harder bed above
    let c = ramp([[120, 116, 104], [142, 138, 124], [160, 154, 138], [176, 170, 152]], tone[i] * .8 + b[2] * .35 + (grain[i] - .5) * .35);
    if (b[3] > .6) c = mix(c, [150, 136, 112], .25); const soft = b[2] < .35;
    const under = (yy - b[0]); if (under < (soft ? 4 : 2.2)) c = shade(c, .7 + under / (soft ? 4 : 2.2) * .3); // shadow under the overhang
    if (b[1] - yy < 1.6 && rec[i] > .35) c = shade(c, 1.12); // worn, lit lip at the top of the bed below
    if (pits[i] > .74 && pit2[i] > .5) c = shade(c, pits[i] > .8 ? .66 : .84); // solution pits and vugs
    const st = stain[i]; if (st > .72) c = mix(c, [124, 98, 70], (st - .72) * 1.5); else if (st < .18) c = mix(c, [84, 84, 80], (.18 - st) * 2.2); // rust and dark water streaks
    if (lich[i] > .76 && r() < .5) c = mix(c, r() < .8 ? [166, 170, 146] : [176, 168, 120], .45);
    return jit(c, 7); }); };
N.limestoneTop = () => { const tone = fbm([.5, .3, .2], [3, 8, 32]), cr = cells(5, 1, 1), lich = vnoise(8), part = vnoise(6);
  return img((x, y, i) => { let c = ramp([[128, 122, 108], [150, 144, 128], [168, 162, 146], [182, 176, 160]], tone[i] * 1.1); const e = cr.e[i];
    if (e < .5 && part[i] > .55) c = shade(c, .82); else if (e < 1.6 && part[i] > .55) c = shade(c, .95); if (r() < .02) c = shade(c, .82); if (lich[i] > .75 && r() < .5) c = mix(c, [160, 164, 132], .5); return jit(c, 8); }); }; // flat bedding plane with a few weathered joints
N.rock = () => { const tone = fbm([.45, .35, .2], [3, 8, 32]), grain = vnoise(32), sh = vnoise(4), fr = cells(6, 1, 1.4), lich = vnoise(8);
  return img((x, y, i) => { let c = ramp([[78, 76, 72], [96, 92, 86], [114, 108, 98], [132, 124, 112]], tone[i] * 1.05 + (grain[i] - .5) * .35);
    c = shade(c, .86 + sh[i] * .28); if (r() < .05) c = mix(c, r() < .5 ? [170, 164, 150] : [56, 52, 48], .6); // feldspar flecks and dark mica
    const e = fr.e[i]; if (e < .45 && fr.id[i] > .6) c = shade(c, .82); else if (e < 1.2 && fr.id[i] > .6) c = shade(c, 1.04); // a few healed fractures, lighter rim
    if (lich[i] > .78 && r() < .45) c = mix(c, [146, 152, 124], .4); return jit(c, 6); }); };
N.mossRockSide = () => { const rk = N.rock(), m = N.moss(), n = vnoise(8), d = vnoise(16), drip = vnoise2(16, 2);
  return img((x, y, i) => { const k = i * 4, edge = 6 + n[x] * 12 + d[i] * 6 + (drip[i] > .6 ? (drip[i] - .6) * 60 : 0); // moss creeps down from the top, further in the damp streaks
    if (y < edge) return [m[k], m[k + 1], m[k + 2]]; if (y < edge + 2) return shade([m[k], m[k + 1], m[k + 2]], .7); if (n[i] > .76 && r() < .7) return [m[k], m[k + 1], m[k + 2]]; return [rk[k], rk[k + 1], rk[k + 2]]; }); };




// --- loose ---
N.sand = () => ground([[156, 138, 100], [170, 152, 112], [184, 166, 124], [196, 180, 138]], { c: [4, 16, 32], speck: [[.05, [208, 194, 156]], [.03, [130, 114, 84]], [.01, [96, 86, 70]]], j: 14 });
N.wetSand = () => ground([[106, 94, 70], [120, 106, 80], [134, 120, 92]], { speck: [[.04, [150, 136, 106]], [.02, [84, 74, 56]]] });
N.pebbles = () => { const base = N.riverMud(), d = new Uint8ClampedArray(base), cl2 = vnoise(4); // river gravel: mixed sizes and colours, clustered, many half buried in silt
  const cols = [[128, 124, 116], [150, 144, 132], [112, 106, 98], [160, 146, 120], [126, 104, 84], [96, 94, 92], [176, 170, 156]];
  for (let n = 0; n < 240; n++) { const cx = r() * 64, cy = r() * 64; if (r() > .35 + at(cl2, cx, cy)) continue; const rx = .8 + Math.pow(r(), 2.2) * 4.2, ry = rx * (.55 + r() * .4), a = r() * Math.PI, tint = shade(cols[Math.floor(r() * cols.length)], .85 + r() * .25), bury = r() < .45 ? -ry * (.1 + r() * .5) : 99;
    for (let yy = -5; yy <= 5; yy++) for (let xx = -5; xx <= 5; xx++) { const u = xx * Math.cos(a) + yy * Math.sin(a), v = -xx * Math.sin(a) + yy * Math.cos(a), q = (u / rx) ** 2 + (v / ry) ** 2; if (q > 1 || yy < bury) continue;
      const px = (Math.floor(cx + xx) + 64) % 64, py = (Math.floor(cy + yy) + 64) % 64, k = (py * 64 + px) * 4, lit = yy < -ry * .3 ? 1.14 : yy > ry * .4 ? .78 : 1, edge = q > .7 ? .9 : 1;
      d[k] = cl(tint[0] * lit * edge + (r() - .5) * 8); d[k + 1] = cl(tint[1] * lit * edge + (r() - .5) * 8); d[k + 2] = cl(tint[2] * lit * edge + (r() - .5) * 8); }
    const sy = Math.floor(cy + ry + 1), sk = ((((sy % 64) + 64) % 64) * 64 + ((Math.floor(cx) % 64) + 64) % 64) * 4; d[sk] *= .75; d[sk + 1] *= .75; d[sk + 2] *= .75; } // contact shadow
  return d; };
// --- burned land (the fires of the collapse) ---
N.ash = () => ground([[70, 68, 64], [92, 90, 86], [112, 110, 104], [134, 132, 126]], { w: [.45, .3, .25], speck: [[.025, [40, 38, 36]], [.03, [150, 146, 138]], [.01, [52, 40, 30]]] }); // pale wood ash with charcoal bits
N.scorched = (dead) => { const n = vnoise(6), n2 = vnoise(16); return img((x, y, i) => { const k = i * 4, v = n[i] * .75 + n2[i] * .25; // burned field: blackened stubble, ash, a little green coming back
  if (v > .58) return jit([46 + v * 30, 44 + v * 26, 40 + v * 22], 10); if (v < .22 && r() < .7) return [70 + r() * 20, 92 + r() * 20, 40]; const c = [dead[k], dead[k + 1], dead[k + 2]]; return shade(mix(c, [34, 30, 26], .55 + v * .3), 1); }); };
// --- trees ---
// tileable Voronoi cells (sx, sy stretch the cells): returns per pixel [edge distance, cell id]
function cells(count, sx = 1, sy = 1) { const pts = Array.from({ length: count }, () => [r() * 64, r() * 64, r()]), e = new Float32Array(S * S), id = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let a = 1e9, b = 1e9, ia = 0; for (const p of pts) for (let ox = -64; ox <= 64; ox += 64) for (let oy = -64; oy <= 64; oy += 64) {
      const d = Math.hypot((x - p[0] - ox) * sx, (y - p[1] - oy) * sy); if (d < a) { b = a; a = d; ia = p[2]; } else if (d < b) b = d; }
    e[y * S + x] = b - a; id[y * S + x] = ia; } return { e, id }; }
// bark: fibre field = ridges running up the trunk, warped so the grooves wander, split and join. Grooves are dark but never black outlines.
// o.cx ridges across, o.cy how often they break, o.deep groove depth, o.plates cross-breaks (pine), o.shag peeling strips (hickory)
N.bark = (base, o = {}) => { const v = vnoise2(o.cx || 7, o.cy || 2), w = vnoise2(2, 3), fib = vnoise2(32, 3), lich = vnoise(8), tone = vnoise(4), br = vnoise2(6, 8);
  return img((x, y, i) => { const per = 64 / (o.cx || 7), wx = x + (w[i] - .5) * (o.warp || 14) + (v[i] - .5) * per * .9, f = ((wx / per) % 1 + 1) % 1; let ridge = 1 - Math.abs(f * 2 - 1); // braided vertical ridges: 1 on top, 0 in grooves
    if (ridge < (o.groove || .3) && br[i] > (o.bridge || .78)) ridge = (o.groove || .3) + .1; // grooves bridged here and there
    const g = o.groove || .3; let k = ridge < g ? .42 + (ridge / g) * .3 * (1 - (o.deep || .65) * .4) : .78 + Math.pow((ridge - g) / (1 - g), o.sharp || .8) * .32; // narrow grooves, flat-topped ridges if (o.plates && Math.abs(br[i] - .5) < .035 && ridge > .25) k *= .62; // plates broken across
    k *= .88 + (fib[i] - .5) * .3 + tone[i] * .14 + (r() - .5) * .08; let c = shade(base, k);
    if (ridge > .78) c = mix(c, o.ridgeCol || [base[0] * 1.25, base[1] * 1.22, base[2] * 1.18], .35); // worn, paler ridge faces
    if (o.shag && ridge > .5 && fib[i] > .6) c = mix(c, [158, 146, 128], .4); else if (o.shag && ridge > .5 && fib[i] > .56) c = shade(c, .7); // loose shaggy strips lifting off
    if (o.lich && lich[i] > .74 && ridge > .4 && r() < .7) c = mix(c, r() < .8 ? [126, 134, 104] : [170, 160, 92], .55);
    if (o.moss && lich[i] < .2 && ridge < .5) c = mix(c, [58, 78, 36], .55); return jit(c, 7); }); };
N.plates = (base, o = {}) => { const { e, id } = cells(o.n || 22, 1, o.sy || .7), w = vnoise(8), fl = vnoise2(16, 4); // pine: irregular flaky plates, deep brown cracks between
  return img((x, y, i) => { const k = e[i]; if (k < (o.gap || .8)) return jit(shade(base, .56 + w[i] * .1), 6); let c = shade(base, .8 + id[i] * .3 + (fl[i] - .5) * .2);
    if (k < (o.gap || .8) * 2.2) c = shade(c, .84); if (fl[i] > .7) c = mix(c, o.flake || [176, 132, 104], .35); return jit(c, 7); }); };
N.birch = () => { const n = vnoise(8), len = vnoise2(2, 16), peel = vnoise2(4, 8), tone = vnoise(4);
  return img((x, y, i) => { let c = ramp([[186, 182, 170], [206, 202, 190], [222, 218, 206]], tone[i] + (n[i] - .5) * .3);
    const lent = len[i] > .62 && Math.abs(((y + Math.floor(x / 11) * 3) % 7) - 3) < .6; if (lent) c = shade(c, .55 + (1 - len[i]) * .4); // thin horizontal lenticels
    if (peel[i] > .76) c = mix([206, 186, 160], [188, 164, 140], (peel[i] - .76) * 3); else if (peel[i] > .74) c = shade(c, .78); // peeling curls show warm inner bark
    if (n[i] > .84 && r() < .5) c = shade(c, .55); // dark rough patch near an old branch
    return jit(c, 6); }); };
// log end: growth rings slightly off-centre and wobbly, drying cracks from the pith, bark ring at the edge
N.logTop = (bark, core, o = {}) => { const ox = 31.5 + (r() - .5) * 6, oy = 31.5 + (r() - .5) * 6, wob = vnoise(6), cr = Array.from({ length: 1 + Math.floor(r() * 3) }, () => [r() * 6.28, 6 + r() * 12]);
  return img((x, y, i) => { const dx = x - ox, dy = y - oy, d = Math.hypot(dx, dy) * (1 + (wob[i] - .5) * .12), a = Math.atan2(dy, dx);
    if (d > 29) return jit(bark, 10); if (d > 27) return jit(shade(bark, 1.25), 8);
    const ring = Math.pow(Math.abs(Math.sin(d * (o.ring || .55))), 6); let c = mix(core, shade(core, .72), ring * .8); if (d < 2.5) c = shade(core, .7);
    if (o.heart && d < 15) c = mix(c, o.heart, .55); for (const [ca, cl2] of cr) if (Math.abs(((a - ca + 9.42) % 6.28) - 3.14) < .045 && d < cl2 && d > 3) c = shade(c, .68);
    if (o.grey) c = mix(c, [134, 128, 118], .55); return jit(c, 5); }); };
N.birchTop = () => N.logTop([206, 202, 190], [196, 172, 128]);
N.deadLog = () => { const b = N.bark([128, 120, 108], { cx: 10, cy: 2, groove: .25, deep: .4, warp: 5, lich: true }), g = vnoise2(28, 2), hole = vnoise2(3, 1);
  return img((x, y, i) => { const k = i * 4; if (hole[i] > .58) { const t = g[i]; return jit(mix([156, 148, 134], [104, 96, 86], Math.pow(t, 1.5)), 5); } // bark gone: silver-grey bare wood, long grain
    if (hole[i] > .55) return [b[k] * .7, b[k + 1] * .7, b[k + 2] * .7]; return [b[k], b[k + 1], b[k + 2]]; }); };
N.charred = () => { const { e, id } = cells(34, 1, .6), v = vnoise(8); return img((x, y, i) => { // cold alligator-checked charcoal; edges of each check catch a silvery sheen
  const k = e[i]; if (k < .9) return jit([14, 13, 13], 4); const top = k < 2.2 ? 1.35 : 1, b = 26 + id[i] * 20 + v[i] * 14; return jit([b * top, b * top, b * top * 1.04], 6); }); };






N.leaves = (cols, hole = .22, o = {}) => { // foliage: a few large openings (cov mask), solid shaded canopy elsewhere, leaf clusters lit from above on top. No pinholes.
  const d = new Uint8ClampedArray(S * S * 4), cov = vnoise(4), cov2 = vnoise(8), C = i => cov[i] * .7 + cov2[i] * .3, th = hole, lf = o.leaf || [1.6, 1.6, .9, .8];
  for (let i = 0; i < S * S; i++) if (C(i) > th) { const sh = .5 + Math.min(1, (C(i) - th) * 3) * .15; d[i * 4] = cols[0][0] * sh; d[i * 4 + 1] = cols[0][1] * sh; d[i * 4 + 2] = cols[0][2] * sh; d[i * 4 + 3] = 255; } // inner canopy in shade
  for (let n = 0; n < (o.n || 900); n++) { const cx = r() * 64, cy = r() * 64, ci = (Math.floor(cy) * 64 + Math.floor(cx)); if (C(ci) < th - .06) continue; // clusters may spill a little past the opening edge
    const a = r() * Math.PI, L = lf[0] + r() * lf[1], Wd = lf[2] + r() * lf[3], depth = Math.min(1, r() * .6 + (C(ci) - th) * 1.4), fall = o.fall && cov2[ci] > o.fall;
    const c = fall ? (r() < .5 ? [160, 84, 36] : [178, 116, 44]) : ramp(cols, depth); const lit = .72 + depth * .4;
    for (let yy = -4; yy <= 4; yy++) for (let xx = -4; xx <= 4; xx++) { const u = xx * Math.cos(a) + yy * Math.sin(a), v = -xx * Math.sin(a) + yy * Math.cos(a); if ((u / L) ** 2 + (v / Wd) ** 2 > 1) continue;
      const px = (Math.floor(cx + xx) + 64) % 64, py = (Math.floor(cy + yy) + 64) % 64, k = (py * 64 + px) * 4, e = yy < 0 ? 1.08 : .92, j = (r() - .5) * 8;
      d[k] = cl(c[0] * lit * e + j); d[k + 1] = cl(c[1] * lit * e + j); d[k + 2] = cl(c[2] * lit * e + j * .8); d[k + 3] = 255; } }
  for (let t = 0; t < 2; t++) { let x = r() * 64, y = r() * 64, a = r() * 6.28; for (let q = 0; q < 14; q++) { x += Math.cos(a); y += Math.sin(a); a += (r() - .5) * .4; const k = ((((Math.floor(y) % 64) + 64) % 64) * 64 + (((Math.floor(x) % 64) + 64) % 64)) * 4; if (!d[k + 3]) { d[k] = 66; d[k + 1] = 52; d[k + 2] = 38; d[k + 3] = 255; } } } // branch seen through a gap
  for (let i = 0; i < S * S; i++) if (d[i * 4 + 3]) { let nb = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) nb += d[((((i >> 6) + dy + 64) % 64) * 64 + (((i & 63) + dx + 64) % 64)) * 4 + 3] ? 1 : 0; if (nb <= 1) d[i * 4 + 3] = 0; } // drop lone pixels that shimmer at a distance
  return d; };
N.needleLeaves = () => { const d = N.leaves([[16, 34, 24], [24, 46, 30], [34, 58, 36]], .32, { leaf: [1, 1, .6, .4] }); // pine boughs: dark clumps, then needle sprays over them
  for (let n = 0; n < 500; n++) { const x0 = r() * 64, y0 = r() * 64, k0 = (Math.floor(y0) * 64 + Math.floor(x0)) * 4; if (!d[k0 + 3]) continue; const a = (r() - .5) * 2.4 + (r() < .5 ? 0 : Math.PI), L = 2 + r() * 3, g = r(), c = [30 + g * 26, 56 + g * 30, 36 + g * 18];
    for (let t = 0; t < L; t++) { const px = (Math.floor(x0 + Math.cos(a) * t) + 64) % 64, py = (Math.floor(y0 + Math.sin(a) * t * .5 + t * .4) + 64) % 64, k = (py * 64 + px) * 4; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255; } } return d; };
// --- plants: cross-quad sprites, base at the bottom edge ---
function sprite(draw) { const d = new Uint8ClampedArray(S * S * 4); const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || x > 63 || y < 0 || y > 63) return; const k = (y * 64 + x) * 4; d[k] = cl(c[0]); d[k + 1] = cl(c[1]); d[k + 2] = cl(c[2]); d[k + 3] = 255; }; draw(put); return d; }
const blade = (put, x, h, lean, c, w = 1, curl = 0) => { for (let j = 0; j < h; j++) { const t = j / h, px = x + lean * j + curl * t * t * h, sh = .75 + .25 * t; for (let q = 0; q < (t < .6 ? w : 1); q++) put(px + q, 63 - j, [c[0] * sh, c[1] * sh, c[2] * sh]); } };
// a grass clump: blades fan out from a tight base, wider and darker low down, tips catching the light
const clump = (put, cx, n, hMin, hMax, colf, o = {}) => { for (let i = 0; i < n; i++) { const x = cx + (r() - .5) * (o.spread || 18), h = hMin + r() * (hMax - hMin), lean = (x - cx) / 40 + (r() - .5) * .35, c = colf(r());
    blade(put, x, h, lean, c, h > 30 ? 2 : 1, (r() - .5) * (o.curl || .3)); if (o.seed && r() < o.seed) for (let j = 0; j < 6; j++) put(x + lean * (h + j) + (j % 2), 63 - h - j, o.seedCol || [176, 160, 110]); } };
N.tallGrass = () => sprite(put => { for (let c = 0; c < 3; c++) clump(put, 12 + c * 20 + (r() - .5) * 8, 16, 22, 60, g => [58 + g * 50, 80 + g * 40, 30 + g * 18]); });
N.seedGrass = () => sprite(put => { for (let c = 0; c < 3; c++) clump(put, 12 + c * 20 + (r() - .5) * 8, 14, 28, 62, g => [84 + g * 50, 96 + g * 36, 42 + g * 18], { seed: .45 }); });
N.dryGrass = () => sprite(put => { for (let c = 0; c < 3; c++) clump(put, 12 + c * 20 + (r() - .5) * 8, 14, 16, 46, g => g < .25 ? [90, 104, 48] : [150 + g * 36, 130 + g * 28, 80 + g * 16], { curl: .8 }); });
N.fern = () => sprite(put => { for (let f = 0; f < 6; f++) { const bx = 32 + (r() - .5) * 20, ang = -Math.PI / 2 + (f - 2.5) * .4, L = 34 + r() * 22, g = r();
  for (let t = 0; t < L; t++) { const s = t / L, px = bx + Math.cos(ang) * t + s * s * 14 * Math.sign(Math.cos(ang) || 1), py = 63 - Math.sin(-ang) * t + s * s * 10; put(px, py, [60, 84, 34]);
    if (t % 2 === 0) { const lw = (1 - s) * 7 + 1; for (let q = 1; q < lw; q++) { put(px + q * .7, py - q * .5 + q * .3, [70 + g * 30, 100 + g * 30, 40]); put(px - q * .7, py - q * .5 + q * .3, [64 + g * 30, 94 + g * 30, 38]); } } } } });
N.reeds = () => sprite(put => { for (let i = 0; i < 16; i++) { const x = 6 + r() * 52, h = 40 + r() * 23, g = r(); blade(put, x, h, (r() - .5) * .14, [96 + g * 40, 110 + g * 30, 60 + g * 20], 2);
  if (r() < .45) for (let j = 0; j < 9; j++) { put(x + (h - 14 + j) * 0 + 0, 63 - (h - 14 + j), [86, 54, 30]); put(x + 1, 63 - (h - 14 + j), [74, 46, 26]); } } }); // cattail heads
N.deadWheat = () => sprite(put => { // unharvested wheat, a year or more dead: bleached stalks, heavy heads drooping, some flattened by storms
  for (let i = 0; i < 24; i++) { const x = 3 + r() * 58, lodged = r() < .25, h = lodged ? 14 + r() * 14 : 34 + r() * 24, lean = lodged ? (r() < .5 ? -1 : 1) * (1 + r()) : (r() - .5) * .3, g = r(), c = [158 + g * 30, 136 + g * 24, 86 + g * 14];
    blade(put, x, h, lean, shade(c, .9), 1, lodged ? 0 : (r() - .5) * 4); const hx = x + lean * h + (lodged ? 0 : (r() - .5) * 4);
    for (let j = 0; j < 9; j++) { const dx = lodged ? j * Math.sign(lean) : (j * .35) * (r() < .5 ? 1 : .2), y = 63 - h - (lodged ? 0 : 9 - j); put(hx + dx, y, j % 2 ? [128, 106, 66] : [148, 124, 78]); put(hx + dx + 1, y, [120, 98, 60]); }
    if (r() < .5) { const lx = x + lean * h * .4; for (let t = 0; t < 7; t++) put(lx + t * (r() < .5 ? 1 : -1) * .9, 63 - h * .4 + t * .5, [170, 150, 104]); } } // a curled leaf
  for (let i = 0; i < 4; i++) blade(put, 4 + r() * 56, 8 + r() * 16, (r() - .5) * .6, [70 + r() * 20, 92, 40], 1); }); // weeds already pushing through
N.deadCorn = () => sprite(put => { // standing dead corn: thick jointed stalk, broad leaves with a pale midrib drooping and torn, tassel, an ear in its husk
  for (let s = 0; s < 2; s++) { const x = 20 + s * 24 + (r() - .5) * 8, h = 54 + r() * 9, lean = (r() - .5) * .18, bent = r() < .25, g = r();
    for (let j = 0; j < h; j++) { const px = x + lean * j + (bent && j > h * .6 ? (j - h * .6) * .8 : 0); const c = j % 9 === 0 ? [112, 92, 60] : [150 + g * 20, 128 + g * 16, 84]; put(px, 63 - j, c); put(px + 1, 63 - j, shade(c, .8)); if (j < 10) put(px - 1, 63 - j, shade(c, .7)); }
    for (let l = 0; l < 5; l++) { const y0 = 12 + l * 8 + r() * 3, dir = (l + s) % 2 ? 1 : -1, L = 16 + r() * 10, tear = r() < .4 ? L * (.4 + r() * .4) : L, c = [130 + r() * 34, 108 + r() * 24, 66 + r() * 12];
      for (let t = 0; t < tear; t++) { const px = x + lean * y0 + dir * t * .9, py = 63 - y0 - t * .7 + t * t * .075, wdt = Math.max(1, Math.round(4 * (1 - t / L) * Math.min(1, (t + 1) / 3))); for (let q = 0; q < wdt; q++) put(px, py + q, q === 0 ? [176, 160, 118] : shade(c, 1 - q * .08)); if (r() < .06) put(px, py + wdt, [96, 78, 52]); } }
    for (let t = 0; t < 7; t++) { const tx = x + lean * h + (bent ? (h * .4) * .8 : 0); put(tx + (t - 3) * .8, 63 - h - 1 - Math.abs(t - 3) * .6, [168, 140, 92]); put(tx + (t - 3) * 1.4, 63 - h + 2 + Math.abs(t - 3), [150, 124, 80]); } // tassel
    if (r() < .85) { const ey = 26 + r() * 8, ex = x + lean * ey + 2; for (let j = 0; j < 11; j++) for (let q = 0; q < 3; q++) put(ex + q + j * .15, 63 - ey - j, q === 1 ? [184, 164, 112] : [156, 136, 90]); put(ex + 2, 63 - ey - 12, [100, 80, 52]); put(ex + 3, 63 - ey - 13, [90, 70, 46]); } } }); // ear with silk
N.weeds = () => sprite(put => { for (let p = 0; p < 7; p++) { const bx = 6 + r() * 52, h = 14 + r() * 30, g = r(); blade(put, bx, h, (r() - .5) * .2, [62, 88, 34], 1);
  for (let l = 0; l < h / 6; l++) { const y = 63 - 4 - l * 6, w = 4 + r() * 5, dir = l % 2 ? 1 : -1; for (let q = 0; q < w; q++) for (let qq = 0; qq < 3 - q / w * 2; qq++) put(bx + dir * q, y - qq + q * .2, [68 + g * 40, 96 + g * 30, 36]); }
  if (r() < .4) put(bx, 63 - h - 1, [210, 196, 80]); } }); // broadleaf weeds, the odd yellow flower
N.thorns = () => sprite(put => { for (let c = 0; c < 14; c++) { let x = 32 + (r() - .5) * 30, y = 63, a = -Math.PI / 2 + (r() - .5) * 1.8; for (let t = 0; t < 40 + r() * 20; t++) { x += Math.cos(a); y += Math.sin(a) * .9; a += (r() - .5) * .3 + .02; put(x, y, [70, 40, 34]);
  if (t % 5 === 0) { put(x + 1, y - 1, [98, 56, 44]); const g = r(); put(x + 2, y, [48 + g * 30, 70 + g * 20, 30]); put(x + 3, y, [44 + g * 30, 66 + g * 20, 28]); } if (t % 13 === 7 && r() < .5) { put(x, y + 1, [40, 18, 34]); put(x + 1, y + 1, [56, 22, 42]); } } } }); // bramble with a few blackberries
N.flowers = () => sprite(put => { const fc = [[200, 186, 70], [210, 206, 196], [150, 110, 170], [190, 90, 60]]; for (let i = 0; i < 18; i++) { const x = 4 + r() * 56, h = 12 + r() * 26; blade(put, x, h, (r() - .5) * .3, [74, 96, 40], 1); const c = fc[Math.floor(r() * fc.length)];
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + dx + (r() - .5) * .3 * h, 63 - h + dy, c); } });
N.mushrooms = () => sprite(put => { for (let m = 0; m < 6; m++) { const x = 10 + r() * 44, h = 4 + r() * 8, w = 3 + r() * 4, c = r() < .5 ? [176, 150, 112] : [120, 70, 40];
  for (let j = 0; j < h; j++) { put(x, 63 - j, [206, 196, 176]); put(x + 1, 63 - j, [190, 180, 160]); } for (let q = -w; q <= w + 1; q++) for (let k = 0; k < 3 - Math.abs(q) / w * 2; k++) put(x + q, 63 - h - k, k === 0 ? [c[0] * .8, c[1] * .8, c[2] * .8] : c); } });
N.sapling = () => sprite(put => { const x = 31, h = 50; for (let j = 0; j < h; j++) { put(x, 63 - j, [86, 66, 46]); if (j < 20) put(x + 1, 63 - j, [74, 56, 40]); }
  for (let b = 0; b < 26; b++) { const y = 63 - 22 - r() * 34, dx = (r() - .5) * 26, g = r(); for (let k = 0; k < 5; k++) for (let q = 0; q < 4; q++) put(x + dx + q - 2 + (r() - .5), y + k - 2, [56 + g * 30, 86 + g * 30, 34 + g * 10]); } });
N.deadBush = () => sprite(put => { for (let c = 0; c < 10; c++) { let x = 32 + (r() - .5) * 14, y = 63, a = -Math.PI / 2 + (r() - .5) * 1.6; for (let t = 0; t < 22 + r() * 18; t++) { x += Math.cos(a); y += Math.sin(a); a += (r() - .5) * .5; put(x, y, [96, 82, 66]); if (r() < .15) put(x + 1, y, [120, 104, 84]); } } });
// shrubs: a rounded mass of leaf clusters on short woody stems, darker inside and below, gaps where the light gets through
const bush = (put, cols, o = {}) => { for (let c = 0; c < 6; c++) { let x = 32 + (r() - .5) * 10, y = 63, a = -Math.PI / 2 + (r() - .5) * 1.4; for (let t = 0; t < 16; t++) { x += Math.cos(a); y += Math.sin(a); a += (r() - .5) * .3; put(x, y, [84, 66, 48]); } }
  const cx = 32, cy = o.cy || 34, rx = o.rx || 28, ry = o.ry || 24; for (let n = 0; n < (o.n || 260); n++) { const a = r() * 6.28, d = Math.sqrt(r()), px = cx + Math.cos(a) * rx * d, py = cy + Math.sin(a) * ry * d; if (py > 60) continue;
    const depth = (cy - py) / ry * .5 + .5 - d * .2, c = ramp(cols, Math.max(0, Math.min(1, depth + (r() - .5) * .3))), sz = 1.4 + r() * 1.8, ang = r() * 3.14;
    for (let yy = -3; yy <= 3; yy++) for (let xx = -3; xx <= 3; xx++) { const u = xx * Math.cos(ang) + yy * Math.sin(ang), v = -xx * Math.sin(ang) + yy * Math.cos(ang); if ((u / sz) ** 2 + (v / (sz * .6)) ** 2 > 1) continue; put(px + xx, py + yy, shade(c, yy < 0 ? 1.08 : .9)); }
    if (o.berry && r() < o.berry) { const bc = r() < .6 ? [36, 16, 30] : [120, 24, 30]; put(px, py, bc); put(px + 1, py, bc); put(px, py + 1, shade(bc, .8)); } } };
// Phase B3: leaf tufts that soften crown edges (no stems, round, lit from above) and hanging willow strands
N.tuft = (cols, o = {}) => sprite(put => { const cx = 32, cy = o.cy || 34, rx = o.rx || 29, ry = o.ry || 27;
  for (let n = 0; n < (o.n || 360); n++) { const a = r() * 6.28, d = Math.pow(r(), .7), px = cx + Math.cos(a) * rx * d * (.8 + vn1(a) * .4), py = cy + Math.sin(a) * ry * d; if (py > 62 || py < 2) continue;
    const depth = (cy - py) / ry * .5 + .5 - d * .15, fall = o.fall && r() < o.fall, c = fall ? (r() < .5 ? [160, 84, 36] : [178, 116, 44]) : ramp(cols, Math.max(0, Math.min(1, depth + (r() - .5) * .3))), sz = (o.sz || 1.5) + r() * 1.6, ang = r() * 3.14;
    for (let yy = -3; yy <= 3; yy++) for (let xx = -3; xx <= 3; xx++) { const u = xx * Math.cos(ang) + yy * Math.sin(ang), v = -xx * Math.sin(ang) + yy * Math.cos(ang); if ((u / sz) ** 2 + (v / (sz * (o.thin || .6))) ** 2 > 1) continue; put(px + xx, py + yy, shade(c, yy < 0 ? 1.08 : .9)); } }
  if (o.twigs) for (let t = 0; t < o.twigs; t++) { let x = 32 + (r() - .5) * 30, y = 40 + r() * 14, a = r() * 6.28; for (let q = 0; q < 8; q++) { x += Math.cos(a); y += Math.sin(a); put(x, y, [70, 56, 42]); } } });
const vn1 = a => .5 + .5 * Math.sin(a * 3 + 1.3) * Math.cos(a * 5 + .4);
N.strands = cols => sprite(put => { for (let s = 0; s < 12; s++) { let x = 3 + s * 5 + (r() - .5) * 4; const len = 40 + r() * 23; for (let y = 0; y < len; y++) { x += (r() - .5) * .5; if (r() < .92) { const c = ramp(cols, r()); put(x, y, c); if (r() < .5) put(x + (r() < .5 ? -1 : 1), y, shade(c, .85)); } } } });
N.shrub = () => sprite(put => bush(put, [[30, 46, 20], [46, 66, 26], [64, 84, 32], [84, 100, 40]]));
N.berryBush = () => sprite(put => { bush(put, [[30, 44, 22], [44, 62, 28], [60, 78, 32]], { berry: .14, n: 220 }); for (let c = 0; c < 5; c++) { let x = 32 + (r() - .5) * 40, y = 63, a = -Math.PI / 2 + (r() - .5) * 2; for (let t = 0; t < 30; t++) { x += Math.cos(a); y += Math.sin(a) * .8; a += .04 * Math.sign(x - 32); put(x, y, [86, 46, 40]); } } }); // arching canes
N.dryShrub = () => sprite(put => bush(put, [[88, 70, 42], [116, 94, 54], [140, 118, 70], [92, 100, 50]], { n: 170 }));
N.under = () => sprite(put => { bush(put, [[26, 40, 20], [40, 58, 24], [58, 76, 30]], { rx: 30, ry: 28, cy: 36, n: 300 }); for (let i = 0; i < 5; i++) blade(put, 6 + r() * 52, 30 + r() * 30, (r() - .5) * .3, [56, 80, 32], 2); });
N.cropWeeds = () => sprite(put => { // abandoned field: a few dead crop stalks, weeds and grass taking the rows back, bare patches between
  for (let i = 0; i < 8; i++) { const x = 4 + r() * 56, h = 30 + r() * 26, g = r(); blade(put, x, h, (r() - .5) * .5, [150 + g * 30, 128 + g * 24, 80], 1); for (let j = 0; j < 6; j++) put(x + (r() - .5), 63 - h - j, [130, 108, 68]); }
  for (let c = 0; c < 2; c++) clump(put, 10 + r() * 44, 10, 14, 40, g => [56 + g * 50, 80 + g * 36, 30 + g * 16]);
  for (let p = 0; p < 3; p++) { const bx = 6 + r() * 52, h = 14 + r() * 22; blade(put, bx, h, 0, [62, 88, 34], 1); for (let l = 0; l < h / 6; l++) for (let q = 0; q < 5; q++) put(bx + (l % 2 ? q : -q), 63 - 4 - l * 6 + q * .2, [70 + r() * 30, 98, 38]); } });
// ivy pieces: stems cross block edges at fixed spots (x 14, 37, 52 top/bottom; y 20, 44 left/right) so stacked pieces join up.
// kind: dense | sparse | patch | climb | base (grows from the ground) | top (vine ends) | hang (from a roof edge) | spread (sideways) | dead
const IVX = [14, 37, 52], IVY = [20, 44];
N.ivy = (kind = 'dense') => { const d = new Uint8ClampedArray(S * S * 4), put = (x, y, c, wrap = true) => { x = Math.round(x); y = Math.round(y); if (wrap) { x = ((x % 64) + 64) % 64; y = ((y % 64) + 64) % 64; } else if (x < 0 || x > 63 || y < 0 || y > 63) return;
    const k = (y * 64 + x) * 4; d[k] = cl(c[0]); d[k + 1] = cl(c[1]); d[k + 2] = cl(c[2]); d[k + 3] = 255; };
  const dead = kind === 'dead', wrapX = kind === 'dense' || kind === 'sparse' || kind === 'dead' || kind === 'spread';
  const leafCol = () => { const g = r(); if (dead) return r() < .7 ? [104 + g * 30, 76 + g * 20, 44] : [70, 56, 40]; return r() < .08 ? [118, 98, 48] : [30 + g * 40, 54 + g * 42, 22 + g * 16]; };
  const leaf = (lx, ly, sz, c) => { const a = r() * 6.28; for (let yy = -sz; yy <= sz; yy++) for (let xx = -sz; xx <= sz; xx++) { const u = xx * Math.cos(a) + yy * Math.sin(a), v = -xx * Math.sin(a) + yy * Math.cos(a), rr = Math.hypot(u, v), th = Math.atan2(v, u);
      if (rr > sz * (.62 + .38 * Math.abs(Math.cos(th * 1.5)))) continue; const sh = (yy < 0 ? 1.12 : .88) * (Math.abs(v) < .5 ? .8 : 1); put(lx + xx, ly + yy, shade(c, sh), wrapX); } };
  // a stem from (x,y) heading a, length n; leaf chance p (may vary along the stem via pf(t))
  const stem = (x, y, a, n, pf, steer = .05, tgt = a) => { for (let t = 0; t < n; t++) { x += Math.cos(a) * .9; y += Math.sin(a) * .9; a += (r() - .5) * .35 + (tgt - a) * steer; put(x, y, dead ? [92, 76, 58] : [78, 62, 44], wrapX);
      if (r() < pf(t / n, y)) leaf(x + (r() - .5) * 5, y + (r() - .5) * 4, 1.8 + r() * 2.2, leafCol()); } };
  const UP = -Math.PI / 2, DOWN = Math.PI / 2;
  if (kind === 'dense' || kind === 'dead') for (let v = 0; v < 8; v++) stem(r() * 64, r() * 64, DOWN + (r() - .5) * .6, 80 + r() * 40, () => dead ? .22 : .5, .05, DOWN);
  else if (kind === 'sparse') for (let v = 0; v < 4; v++) stem(r() * 64, r() * 64, DOWN + (r() - .5) * .8, 70, () => .2, .05, DOWN);
  else if (kind === 'patch') for (let v = 0; v < 5; v++) stem(32 + (r() - .5) * 10, 34 + (r() - .5) * 10, r() * 6.28, 14 + r() * 14, () => .55, 0);
  else if (kind === 'climb') for (const x0 of IVX) stem(x0, 64, UP, 74, () => .38, .2, UP); // through-stems bottom to top
  else if (kind === 'base') { for (const x0 of IVX) stem(x0, 64, UP, 74, (t) => .75 - t * .45, .2, UP); for (let v = 0; v < 6; v++) stem(r() * 64, 63, UP + (r() - .5) * 1.4, 20 + r() * 20, () => .7, .02); } // thick at the ground
  else if (kind === 'top') for (const x0 of IVX) stem(x0, 64, UP + (r() - .5) * .4, 22 + r() * 30, (t) => .5 - t * .3, .02); // stems end in this block
  else if (kind === 'hang') { for (let v = 0; v < 10; v++) stem(r() * 64, 0, DOWN, 14 + Math.pow(r(), 1.5) * 46, (t) => .6 - t * .4, .3, DOWN); for (let x = 0; x < 64; x += 2) leaf(x, 1 + r() * 4, 2 + r() * 2, leafCol()); } // spills over a roof edge
  else if (kind === 'spread') for (const y0 of IVY) stem(0, y0, 0, 74, () => .45, .15, 0);
  return d; };

// add every layer: (add(name, data), layers, names) as in textures.js; grass-style side faces come from mk.side(top)
export function natureLayers(add, sideFrom, get) {
  seed = 4242; const many = (name, n, fn) => { const out = []; for (let i = 1; i <= n; i++) { const t = fn(i); out.push(t); add(name + i, t); } return out; };
  // ground: several variants each so neighbouring blocks read as one material without repeating (VARIANTS in world.js must match)
  many('soilDark', 6, N.soilDark); many('dryDirt', 6, N.dryDirt); many('mud', 6, N.mud); many('riverMud', 4, N.riverMud); many('clay', 4, N.clay); add('claySide', N.claySide()); add('tilled', N.tilled());
  const meadow = many('meadow', 8, i => N.meadow(get('grass' + i), get('dead' + (1 + (i + 2) % 6)))); add('meadowSide', sideFrom(meadow[0]));
  const dirt = Array.from({ length: 8 }, () => N.dryDirt()), patchy = many('patchy', 8, i => N.patchy(get('grass' + (1 + (i + 4) % 8)), dirt[i - 1])); add('patchySide', sideFrom(patchy[0]));
  many('litter', 8, N.litter); many('needles', 6, N.needles);
  const moss = many('moss', 4, N.moss); add('mossSide', sideFrom(moss[0]));
  many('limestone', 4, N.limestone); many('limestoneTop', 3, N.limestoneTop); many('rock', 6, N.rock); many('mossRockSide', 4, N.mossRockSide);
  many('sand', 6, N.sand); many('wetSand', 4, N.wetSand); many('pebbles', 6, N.pebbles);
  many('ash', 4, N.ash); many('scorched', 6, i => N.scorched(get('dead' + (1 + (i - 1) % 6))));
add('oakBark', N.bark([104, 94, 82], { cx: 13, cy: 5, groove: .32, warp: 7, lich: true, moss: true })); add('oakTop', N.logTop([84, 74, 62], [176, 140, 96], { heart: [140, 96, 60] }));
  add('mapleBark', N.bark([116, 108, 98], { cx: 11, cy: 3, groove: .22, deep: .4, warp: 5 })); add('birchBark', N.birch()); add('birchTop', N.birchTop());
  add('pineBark', N.plates([138, 84, 58], { n: 56, gap: .6, sy: .6 })); add('pineTop', N.logTop([110, 64, 44], [196, 156, 104], { ring: .8, heart: [170, 120, 70] }));
  add('willowBark', N.bark([96, 88, 74], { cx: 12, cy: 6, groove: .4, deep: .9, warp: 14 })); add('hickoryBark', N.bark([118, 112, 104], { cx: 9, cy: 2, groove: .28, warp: 4, shag: true, lich: true }));
  add('deadBark', N.deadLog()); add('deadTop', N.logTop([118, 110, 100], [150, 140, 124], { grey: true })); add('charred', N.charred());
  // greens pulled toward Lucas's palette (deep #35462C, natural #526940, light #78865A): muted, not neon
  const OAK = [[38, 52, 30], [53, 70, 44], [68, 88, 52], [86, 102, 64]], MAPLE = [[44, 60, 32], [60, 80, 46], [78, 98, 56], [96, 112, 68]], BIRCH = [[70, 90, 52], [92, 110, 66], [120, 134, 90]], HICK = [[58, 76, 38], [78, 96, 52], [100, 114, 68]];
  const AUT = [[96, 44, 26], [142, 64, 30], [176, 100, 38], [190, 136, 52]];
  // dense versions for crowns, thin versions for crown edges and young or dying trees
  add('oakLeaves', N.leaves(OAK, .2)); add('oakThin', N.leaves(OAK, .5, { n: 600 })); add('mapleLeaves', N.leaves(MAPLE, .2, { fall: .8, leaf: [1.8, 1.8, 1.2, 1] })); add('mapleThin', N.leaves(MAPLE, .5, { n: 600, fall: .78, leaf: [1.8, 1.8, 1.2, 1] }));
  /* master oak bark: chunky vertical plates split by deep dark furrows and short cross cracks, for 12.5 cm voxels */
  add('oakBarkM', (() => { const { e, id } = cells(30, 1, .2), w = vnoise(6), fl = vnoise2(12, 3), lich = vnoise(8);
    return img((x, y, i) => { const k = e[i]; if (k < 1.3) return jit(shade([72, 58, 46], .66 + w[i] * .2), 5); let c = shade([128, 108, 86], .72 + id[i] * .36 + (fl[i] - .5) * .26);
      if (k < 2.4) c = shade(c, .78); else if (k > 5) c = shade(c, 1.08); if (fl[i] > .68) c = mix(c, [150, 140, 122], .35); if (lich[i] > .78) c = mix(c, [118, 128, 92], .45); else if (lich[i] < .18) c = mix(c, [64, 82, 40], .4); return jit(c, 8); }); })());
  add('oakLeafVox', N.leaves(OAK, -1, { n: 1500, leaf: [1.2, 1.3, .8, .7] })); // master trees: dense leaf clusters for 12.5 cm leaf voxels (no see-through holes)
  /* master trees: dense leaf-voxel textures per species */
  add('mapleLeafVox', N.leaves(MAPLE, -1, { n: 1500, leaf: [1.6, 1.6, 1.1, .9] })); add('mapleAutumnVox', N.leaves(AUT, -1, { n: 1500, leaf: [1.6, 1.6, 1.1, .9] }));
  add('birchLeafVox', N.leaves(BIRCH, -1, { n: 1400, leaf: [1.1, 1.1, .8, .6] })); add('hickoryLeafVox', N.leaves(HICK, -1, { n: 1400, leaf: [2, 1.5, .8, .5] }));
  add('willowLeafVox', N.leaves([[66, 86, 46], [80, 100, 54], [94, 112, 62]], -1, { n: 1600, leaf: [2.4, 1.8, .5, .4] })); add('pineNeedleVox', N.leaves([[30, 52, 34], [40, 66, 42], [54, 82, 50]], -1, { n: 1700, leaf: [2.2, 1, .4, .3] }));
  add('mapleGreen', N.leaves(MAPLE, .2, { leaf: [1.8, 1.8, 1.2, 1] })); add('mapleGreenThin', N.leaves(MAPLE, .5, { n: 600, leaf: [1.8, 1.8, 1.2, 1] }));
  add('mapleAutumn', N.leaves(AUT, .22, { leaf: [1.8, 1.8, 1.2, 1], fall: .62 })); add('mapleAutumnThin', N.leaves(AUT, .5, { n: 600, leaf: [1.8, 1.8, 1.2, 1], fall: .6 }));
  add('birchLeaves', N.leaves(BIRCH, .3, { leaf: [1.2, 1.2, .9, .6] })); add('birchThin', N.leaves(BIRCH, .54, { n: 600, leaf: [1.2, 1.2, .9, .6] })); add('pineLeaves', N.needleLeaves());
  add('willowLeaves', N.leaves([[74, 96, 50], [92, 112, 60], [108, 126, 70]], .34, { leaf: [2.4, 2, .5, .4] })); add('hickoryLeaves', N.leaves(HICK, .24, { leaf: [2.2, 1.6, .8, .5] })); add('hickoryThin', N.leaves(HICK, .52, { n: 600, leaf: [2.2, 1.6, .8, .5] }));
  add('deadLeaves', N.leaves([[90, 70, 44], [110, 84, 50], [128, 100, 60]], .46, { n: 650 }));
  const pv = (name, n, fn) => { for (let i = 1; i <= n; i++) add(name + i, fn()); }; // sprite variants: world.js picks one per block (PLV)
  pv('pTallGrass', 4, N.tallGrass); pv('pSeedGrass', 3, N.seedGrass); pv('pDryGrass', 3, N.dryGrass); pv('pFern', 3, N.fern); pv('pReeds', 3, N.reeds); pv('pDeadWheat', 3, N.deadWheat); pv('pDeadCorn', 3, N.deadCorn);
  pv('pWeeds', 4, N.weeds); pv('pThorns', 3, N.thorns); pv('pFlowers', 4, N.flowers); pv('pMushrooms', 4, N.mushrooms); pv('pSapling', 3, N.sapling); pv('pDeadBush', 3, N.deadBush);
  pv('pShrub', 3, N.shrub); pv('pBerryBush', 2, N.berryBush); pv('pDryShrub', 2, N.dryShrub); pv('pUnder', 3, N.under); pv('pCropWeeds', 3, N.cropWeeds);
  pv('pTuftOak', 2, () => N.tuft(OAK)); pv('pTuftMaple', 2, () => N.tuft(MAPLE, { fall: .12 })); pv('pTuftHickory', 2, () => N.tuft(HICK, { sz: 2, thin: .45 })); pv('pTuftBirch', 2, () => N.tuft(BIRCH, { n: 280, sz: 1.2 }));
  pv('pTuftPine', 2, () => N.tuft([[16, 34, 24], [24, 46, 30], [34, 58, 36]], { n: 420, sz: 2.2, thin: .3, ry: 18, cy: 44 })); pv('pTuftDead', 2, () => N.tuft([[90, 70, 44], [110, 84, 50], [128, 100, 60]], { n: 120, twigs: 6 }));
  pv('pStrand', 2, () => N.strands([[74, 96, 50], [92, 112, 60], [108, 126, 70]]));
  for (let i = 1; i <= 3; i++) add('ivy' + i, N.ivy('dense')); for (const k of ['sparse', 'patch', 'climb', 'base', 'top', 'hang', 'spread', 'dead']) for (let i = 1; i <= 2; i++) add('ivy_' + k + i, N.ivy(k));
  add('waterIcon', N.waterIcon()); /* B4: water is drawn by its own surface shader; this is only its icon in menus and the studio. Last, so no earlier texture's random draws move */
  pv('pLily', 3, N.lily); pv('pDuckweed', 3, N.duckweed); pv('pScum', 2, N.scum); pv('pCattail', 3, () => N.cattail(false)); pv('pCattailDead', 2, () => N.cattail(true)); /* B4.1 water plants, after the water icon for the same reason */
  pv('pRush', 3, N.rush); pv('pSedge', 3, N.sedge); pv('pButtonbush', 2, N.buttonbush);
}
