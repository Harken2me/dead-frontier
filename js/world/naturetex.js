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
N.meadow = () => ground([[72, 90, 40], [92, 108, 48], [112, 122, 58], [134, 132, 70]], { speck: [[.07, [148, 140, 84]], [.08, [56, 72, 30]], [.05, [104, 124, 52]], [.008, [176, 166, 124]]] }); // blades and seed heads like the v2 grass
N.patchy = () => { const g = ground([[58, 76, 34], [72, 90, 40], [86, 102, 46], [100, 112, 52]], { speck: [[.03, [48, 62, 28]]] }), d = N.dryDirt(), m = vnoise(4), m2 = vnoise(8);
  return img((x, y, i) => { const k = i * 4, v = m[i] * .7 + m2[i] * .3; if (v > .6 + (r() - .5) * .08) return [d[k] * .9, d[k + 1] * .9, d[k + 2] * .9]; return [g[k], g[k + 1], g[k + 2]]; }); };
// --- forest floors ---
const LEAF_COLS = [[112, 64, 32], [132, 80, 36], [96, 52, 28], [150, 104, 48], [120, 92, 52], [86, 60, 34], [140, 60, 34]];
N.litter = () => { const base = N.soilDark(), d = new Uint8ClampedArray(base);
  for (let n = 0; n < 150; n++) { const cx = r() * 64, cy = r() * 64, a = r() * Math.PI, L = 3 + r() * 3.5, W = 1.4 + r() * 1.6, c = LEAF_COLS[Math.floor(r() * LEAF_COLS.length)], dk = .75 + r() * .35;
    for (let yy = -5; yy <= 5; yy++) for (let xx = -5; xx <= 5; xx++) { const u = xx * Math.cos(a) + yy * Math.sin(a), v = -xx * Math.sin(a) + yy * Math.cos(a); if ((u / L) ** 2 + (v / W) ** 2 > 1) continue;
      const px = (Math.floor(cx + xx) + 64) % 64, py = (Math.floor(cy + yy) + 64) % 64, k = (py * 64 + px) * 4, vein = Math.abs(v) < .5 ? .82 : 1, j = (r() - .5) * 12;
      d[k] = cl(c[0] * dk * vein + j); d[k + 1] = cl(c[1] * dk * vein + j); d[k + 2] = cl(c[2] * dk * vein + j); } } return d; };
N.needles = () => { const base = ground([[58, 40, 26], [74, 52, 32], [88, 62, 38]], {}), d = new Uint8ClampedArray(base);
  for (let n = 0; n < 300; n++) { const x0 = r() * 64, y0 = r() * 64, a = r() * Math.PI * 2, L = 3 + r() * 4, g = r(), c = g < .7 ? [104 + g * 30, 70 + g * 16, 40 + g * 10] : [80 + g * 20, 60 + g * 10, 38];
    for (let t = 0; t < L; t++) { const px = (Math.floor(x0 + Math.cos(a) * t) + 64) % 64, py = (Math.floor(y0 + Math.sin(a) * t) + 64) % 64, k = (py * 64 + px) * 4; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; } }
  for (let n = 0; n < 3; n++) { const cx = 6 + r() * 52, cy = 6 + r() * 52; for (let yy = -3; yy <= 3; yy++) for (let xx = -2; xx <= 2; xx++) { if ((xx / 2.4) ** 2 + (yy / 3.4) ** 2 > 1) continue; const k = ((Math.floor(cy + yy)) * 64 + Math.floor(cx + xx)) * 4, s = (xx + yy) % 2 ? 0 : 16; d[k] = 92 + s; d[k + 1] = 62 + s; d[k + 2] = 36 + s; } } // pinecones
  return d; };
N.moss = () => ground([[46, 66, 28], [60, 84, 34], [78, 100, 40], [98, 118, 50]], { c: [6, 12, 32], w: [.4, .35, .25], speck: [[.08, [116, 132, 58]], [.06, [36, 50, 24]], [.01, [140, 120, 70]]] });
// --- rock ---
N.limestone = () => { const n = fbm([.5, .3, .2], [4, 8, 32]), b = vnoise(4);
  return img((x, y, i) => { const strata = Math.floor((y + b[i] * 10) / 11), t = (strata % 2 ? .08 : 0) + n[i] * .8; let c = jit(ramp([[134, 130, 118], [158, 154, 140], [176, 172, 158], [190, 186, 170]], t), 10);
    if (Math.abs(((y + b[i] * 10) % 11) - 10.5) < .6) c = [c[0] * .72, c[1] * .72, c[2] * .72]; if (r() < .015) c = [96, 92, 84]; return c; }); };
N.limestoneTop = () => ground([[140, 136, 122], [160, 156, 142], [178, 174, 160]], { speck: [[.02, [110, 106, 96]]] });
N.rock = () => { const n = fbm([.5, .3, .2], [4, 8, 32]), cr = vnoise(5), cr2 = vnoise(9);
  return img((x, y, i) => { let c = jit(ramp([[70, 70, 68], [86, 86, 84], [102, 100, 96], [118, 116, 110]], n[i] * 1.1), 10);
    if (Math.abs(cr[i] - .5) < .014 || Math.abs(cr2[i] - .5) < .01) c = [40, 40, 40]; return c; }); };
N.mossRockSide = () => { const rk = N.rock(), m = N.moss(), n = vnoise(8);
  return img((x, y, i) => { const k = i * 4, edge = 10 + n[x] * 14 + (n[i] > .6 ? 10 : 0); return y < edge || (n[i] > .72 && r() < .8) ? [m[k], m[k + 1], m[k + 2]] : [rk[k], rk[k + 1], rk[k + 2]]; }); };
// --- loose ---
N.sand = () => ground([[156, 138, 100], [170, 152, 112], [184, 166, 124], [196, 180, 138]], { c: [4, 16, 32], speck: [[.05, [208, 194, 156]], [.03, [130, 114, 84]], [.01, [96, 86, 70]]], j: 14 });
N.wetSand = () => ground([[106, 94, 70], [120, 106, 80], [134, 120, 92]], { speck: [[.04, [150, 136, 106]], [.02, [84, 74, 56]]] });
N.pebbles = () => { const base = N.riverMud(), d = new Uint8ClampedArray(base);
  for (let n = 0; n < 70; n++) { const cx = r() * 64, cy = r() * 64, rx = 1.5 + r() * 2.8, ry = rx * (.6 + r() * .4), g = 96 + r() * 70, tint = [g, g * (.96 + r() * .06), g * (.9 + r() * .08)];
    for (let yy = -4; yy <= 4; yy++) for (let xx = -5; xx <= 5; xx++) { const q = (xx / rx) ** 2 + (yy / ry) ** 2; if (q > 1) continue; const px = (Math.floor(cx + xx) + 64) % 64, py = (Math.floor(cy + yy) + 64) % 64, k = (py * 64 + px) * 4, sh = yy < 0 ? 14 : yy > ry * .5 ? -22 : 0;
      d[k] = cl(tint[0] + sh); d[k + 1] = cl(tint[1] + sh); d[k + 2] = cl(tint[2] + sh); } } return d; };
// --- burned land (the fires of the collapse) ---
N.ash = () => ground([[70, 68, 64], [92, 90, 86], [112, 110, 104], [134, 132, 126]], { w: [.45, .3, .25], speck: [[.025, [40, 38, 36]], [.03, [150, 146, 138]], [.01, [52, 40, 30]]] }); // pale wood ash with charcoal bits
N.scorched = () => { const g = N.patchy(), n = vnoise(6); return img((x, y, i) => { const k = i * 4, v = n[i]; if (v > .55) return jit([40 + v * 30, 38 + v * 26, 32 + v * 22], 12); return [g[k] * .62, g[k + 1] * .6, g[k + 2] * .5]; }); };
// --- trees ---
// tileable Voronoi cells (sx, sy stretch the cells): returns per pixel [edge distance, cell id]
function cells(count, sx = 1, sy = 1) { const pts = Array.from({ length: count }, () => [r() * 64, r() * 64, r()]), e = new Float32Array(S * S), id = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let a = 1e9, b = 1e9, ia = 0; for (const p of pts) for (let ox = -64; ox <= 64; ox += 64) for (let oy = -64; oy <= 64; oy += 64) {
      const d = Math.hypot((x - p[0] - ox) * sx, (y - p[1] - oy) * sy); if (d < a) { b = a; a = d; ia = p[2]; } else if (d < b) b = d; }
    e[y * S + x] = b - a; id[y * S + x] = ia; } return { e, id }; }
N.bark = (base, o = {}) => { // bark plates: stretched cells, dark furrows between them, worn lighter plate faces
  const { e, id } = cells(o.n || 26, o.sx || 1, o.sy || .3), m = vnoise(16), f = vnoise(32); return img((x, y, i) => { const k = .62 + id[i] * .28 + f[i] * .2;
    let c = jit([base[0] * k, base[1] * k, base[2] * k], 9); if (e[i] < (o.gap || 1.4)) c = jit([base[0] * .32, base[1] * .32, base[2] * .32], 6); else if (e[i] < (o.gap || 1.4) * 1.9) c = [c[0] * .78, c[1] * .78, c[2] * .78];
    if (o.lich && m[i] > .76 && e[i] > 2 && r() < .75) c = jit([120, 128, 100], 10); return c; }); };
N.birch = () => { const n = vnoise(8); return img((x, y, i) => { const mark = (Math.abs(Math.sin(y * .45 + n[i] * 3)) > .93 && (x + Math.floor(y / 5) * 7) % 23 < 9) || r() < .012;
  if (mark) return jit([34, 32, 30], 8); return jit([206, 202, 190], 12 + n[i] * 12); }); };
N.birchTop = () => img((x, y) => { const d = Math.hypot(x - 31.5, y - 31.5); if (d > 28) return jit([200, 196, 184], 10); const ring = Math.sin(d * 1.1) * 10; return jit([186 + ring, 164 + ring, 120 + ring * .8], 6); });
N.logTop = (rim, core) => img((x, y) => { const d = Math.hypot(x - 31.5, y - 31.5); if (d > 28) return jit(rim, 10); const ring = Math.sin(d * .95) * 11; return jit([core[0] + ring, core[1] + ring, core[2] + ring * .8], 5); });
N.deadLog = () => N.bark([138, 132, 122], { n: 12, sx: 1, sy: .12, gap: .3, lich: true }); // grey weathered standing dead wood, smooth with long splits
N.charred = () => { const { e, id } = cells(30, 1, .8); return img((x, y, i) => { // alligator-checked charcoal, cold: black blocks, silvery sheen on the raised faces
  if (e[i] < 1.3) return jit([6, 6, 6], 3); const sh = e[i] > 3 ? id[i] * 34 : 0; return jit([22 + sh, 21 + sh, 22 + sh * 1.05], 7); }); };
N.leaves = (cols, hole = .22, o = {}) => { // clumped foliage: leaf clusters with shade inside, gaps only between clumps
  const d = new Uint8ClampedArray(S * S * 4), cov = vnoise(8);
  for (let n = 0; n < 1100; n++) { const cx = r() * 64, cy = r() * 64; if (cov[(Math.floor(cy) * 64 + Math.floor(cx))] < hole * 1.6 && r() < .8) continue;
    const a = r() * Math.PI, L = 1.6 + r() * 1.6, Wd = .9 + r() * .8, depth = r(), fall = o.fall && cov[(Math.floor(cy) * 64 + Math.floor(cx))] > o.fall;
    const c = fall ? (r() < .5 ? [168, 82, 30] : [190, 120, 40]) : ramp(cols, depth); const lit = .7 + depth * .45;
    for (let yy = -3; yy <= 3; yy++) for (let xx = -3; xx <= 3; xx++) { const u = xx * Math.cos(a) + yy * Math.sin(a), v = -xx * Math.sin(a) + yy * Math.cos(a); if ((u / L) ** 2 + (v / Wd) ** 2 > 1) continue;
      const px = (Math.floor(cx + xx) + 64) % 64, py = (Math.floor(cy + yy) + 64) % 64, k = (py * 64 + px) * 4, e = yy < 0 ? 1.1 : .9, j = (r() - .5) * 10;
      d[k] = cl(c[0] * lit * e + j); d[k + 1] = cl(c[1] * lit * e + j); d[k + 2] = cl(c[2] * lit * e + j * .8); d[k + 3] = 255; } }
  for (let i = 0; i < S * S; i++) if (!d[i * 4 + 3] && cov[i] > hole * 1.6 + .15 && r() < .85) { const g = cov[i]; d[i * 4] = cols[0][0] * .6; d[i * 4 + 1] = cols[0][1] * .6; d[i * 4 + 2] = cols[0][2] * .6; d[i * 4 + 3] = 255; } // shadowed inner canopy
  for (let t = 0; t < 3; t++) { let x = r() * 64, y = r() * 64, a = r() * 6.28; for (let q = 0; q < 14; q++) { x += Math.cos(a); y += Math.sin(a); a += (r() - .5) * .4; const k = ((((Math.floor(y) % 64) + 64) % 64) * 64 + (((Math.floor(x) % 64) + 64) % 64)) * 4; d[k] = 58; d[k + 1] = 46; d[k + 2] = 34; d[k + 3] = 255; } } // twigs
  return d; };
N.needleLeaves = () => { const d = N.leaves([[16, 34, 24], [24, 46, 30], [34, 58, 36]], .3); // pine boughs: dark clumps, then needle sprays over them
  for (let n = 0; n < 500; n++) { const x0 = r() * 64, y0 = r() * 64, k0 = (Math.floor(y0) * 64 + Math.floor(x0)) * 4; if (!d[k0 + 3]) continue; const a = (r() - .5) * 2.4 + (r() < .5 ? 0 : Math.PI), L = 2 + r() * 3, g = r(), c = [30 + g * 26, 56 + g * 30, 36 + g * 18];
    for (let t = 0; t < L; t++) { const px = (Math.floor(x0 + Math.cos(a) * t) + 64) % 64, py = (Math.floor(y0 + Math.sin(a) * t * .5 + t * .4) + 64) % 64, k = (py * 64 + px) * 4; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255; } } return d; };
// --- plants: cross-quad sprites, base at the bottom edge ---
function sprite(draw) { const d = new Uint8ClampedArray(S * S * 4); const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || x > 63 || y < 0 || y > 63) return; const k = (y * 64 + x) * 4; d[k] = cl(c[0]); d[k + 1] = cl(c[1]); d[k + 2] = cl(c[2]); d[k + 3] = 255; }; draw(put); return d; }
const blade = (put, x, h, lean, c, w = 1, curl = 0) => { for (let j = 0; j < h; j++) { const t = j / h, px = x + lean * j + curl * t * t * h, sh = .75 + .25 * t; for (let q = 0; q < (t < .6 ? w : 1); q++) put(px + q, 63 - j, [c[0] * sh, c[1] * sh, c[2] * sh]); } };
N.tallGrass = () => sprite(put => { for (let i = 0; i < 30; i++) { const g = r(); blade(put, 4 + r() * 56, 26 + r() * 37, (r() - .5) * .5, [70 + g * 60, 86 + g * 44, 36 + g * 20], 2, (r() - .5) * .3); } }); // meadow, seed heads lighter
N.fern = () => sprite(put => { for (let f = 0; f < 6; f++) { const bx = 32 + (r() - .5) * 20, ang = -Math.PI / 2 + (f - 2.5) * .4, L = 34 + r() * 22, g = r();
  for (let t = 0; t < L; t++) { const s = t / L, px = bx + Math.cos(ang) * t + s * s * 14 * Math.sign(Math.cos(ang) || 1), py = 63 - Math.sin(-ang) * t + s * s * 10; put(px, py, [60, 84, 34]);
    if (t % 2 === 0) { const lw = (1 - s) * 7 + 1; for (let q = 1; q < lw; q++) { put(px + q * .7, py - q * .5 + q * .3, [70 + g * 30, 100 + g * 30, 40]); put(px - q * .7, py - q * .5 + q * .3, [64 + g * 30, 94 + g * 30, 38]); } } } } });
N.reeds = () => sprite(put => { for (let i = 0; i < 16; i++) { const x = 6 + r() * 52, h = 40 + r() * 23, g = r(); blade(put, x, h, (r() - .5) * .14, [96 + g * 40, 110 + g * 30, 60 + g * 20], 2);
  if (r() < .45) for (let j = 0; j < 9; j++) { put(x + (h - 14 + j) * 0 + 0, 63 - (h - 14 + j), [86, 54, 30]); put(x + 1, 63 - (h - 14 + j), [74, 46, 26]); } } }); // cattail heads
N.deadWheat = () => sprite(put => { for (let i = 0; i < 26; i++) { const x = 3 + r() * 58, h = 22 + r() * 30, lean = (r() - .3) * 1.1, g = r(); blade(put, x, h, lean, [150 + g * 30, 124 + g * 24, 76 + g * 14], 1);
  if (r() < .6) for (let j = 0; j < 7; j++) put(x + lean * (h + j) + 1, 63 - h - j, [120 + g * 20, 96 + g * 16, 58]); } }); // flattened, bleached, heads drooping
N.deadCorn = () => sprite(put => { for (let s = 0; s < 4; s++) { const x = 8 + s * 15 + (r() - .5) * 6, h = 48 + r() * 15, lean = (r() - .5) * .25, g = r(); blade(put, x, h, lean, [138 + g * 20, 118 + g * 16, 76], 2);
  for (let l = 0; l < 5; l++) { const y0 = 8 + l * 9 + r() * 3, dir = (l + s) % 2 ? 1 : -1, L = 12 + r() * 10, c = [124 + r() * 30, 104 + r() * 22, 64 + r() * 10];
    for (let t = 0; t < L; t++) { const px = x + lean * y0 + dir * t * .9, py = 63 - y0 - t * .5 + t * t * .1; put(px, py, c); if (t < L * .6) put(px, py + 1, [c[0] * .8, c[1] * .8, c[2] * .8]); } }
  if (r() < .8) { const yy = 24 + r() * 10; for (let j = 0; j < 9; j++) { put(x + 2 + lean * yy, 63 - yy - j, [168, 146, 94]); put(x + 3 + lean * yy, 63 - yy - j, [146, 126, 80]); } put(x + 2 + lean * yy, 63 - yy - 9, [96, 80, 56]); } } }); // dry stalks, torn leaves, a husk left on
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
N.ivy = (dens = 1) => { const d = new Uint8ClampedArray(S * S * 4), put = (x, y, c) => { x = ((Math.round(x) % 64) + 64) % 64; y = ((Math.round(y) % 64) + 64) % 64; const k = (y * 64 + x) * 4; d[k] = cl(c[0]); d[k + 1] = cl(c[1]); d[k + 2] = cl(c[2]); d[k + 3] = 255; };
  const leaf = (lx, ly, sz, c) => { // three-lobed ivy leaf, lit from above, darker vein
    const a = r() * 6.28; for (let yy = -sz; yy <= sz; yy++) for (let xx = -sz; xx <= sz; xx++) { const u = xx * Math.cos(a) + yy * Math.sin(a), v = -xx * Math.sin(a) + yy * Math.cos(a), rr = Math.hypot(u, v), th = Math.atan2(v, u);
      if (rr > sz * (.62 + .38 * Math.abs(Math.cos(th * 1.5)))) continue; const sh = (yy < 0 ? 1.12 : .88) * (Math.abs(v) < .5 ? .8 : 1); put(lx + xx, ly + yy, [c[0] * sh, c[1] * sh, c[2] * sh]); } };
  const vines = Math.round(6 * dens); for (let v = 0; v < vines; v++) { let x = r() * 64, y = r() * 64, a = Math.PI / 2 + (r() - .5) * .6; for (let t = 0; t < 70 + r() * 40; t++) { x += Math.cos(a) * .9; y += Math.sin(a) * .9; a += (r() - .5) * .45 + (Math.PI / 2 - a) * .05; put(x, y, [76, 62, 44]);
    if (r() < .35 * dens + .1) { const g = r(), age = r() < .12 ? 1 : 0, c = age ? [110, 96, 50] : [34 + g * 40, 58 + g * 40, 24 + g * 16]; leaf(x + (r() - .5) * 6, y + (r() - .5) * 5, 2 + r() * 2.2, c); } } } return d; };

// add every layer: (add(name, data), layers, names) as in textures.js; grass-style side faces come from mk.side(top)
export function natureLayers(add, sideFrom) {
  seed = 4242;
  for (let i = 1; i <= 3; i++) add('soilDark' + i, N.soilDark()); for (let i = 1; i <= 2; i++) add('dryDirt' + i, N.dryDirt());
  for (let i = 1; i <= 2; i++) add('mud' + i, N.mud()); add('riverMud', N.riverMud()); add('clay', N.clay()); add('claySide', N.claySide()); add('tilled', N.tilled());
  const meadow = []; for (let i = 1; i <= 3; i++) { const t = N.meadow(); meadow.push(t); add('meadow' + i, t); } add('meadowSide', sideFrom(meadow[0]));
  const patchy = []; for (let i = 1; i <= 3; i++) { const t = N.patchy(); patchy.push(t); add('patchy' + i, t); } add('patchySide', sideFrom(patchy[0]));
  for (let i = 1; i <= 3; i++) add('litter' + i, N.litter()); for (let i = 1; i <= 3; i++) add('needles' + i, N.needles());
  const moss = []; for (let i = 1; i <= 2; i++) { const t = N.moss(); moss.push(t); add('moss' + i, t); } add('mossSide', sideFrom(moss[0]));
  add('limestone', N.limestone()); add('limestoneTop', N.limestoneTop()); add('rock', N.rock()); add('mossRockSide', N.mossRockSide());
  for (let i = 1; i <= 2; i++) add('sand' + i, N.sand()); add('wetSand', N.wetSand()); add('pebbles', N.pebbles());
  for (let i = 1; i <= 2; i++) add('ash' + i, N.ash()); for (let i = 1; i <= 2; i++) add('scorched' + i, N.scorched());
  add('oakBark', N.bark([96, 82, 66], { n: 34, sy: .22, gap: .55, lich: true })); add('oakTop', N.logTop([78, 64, 50], [156, 120, 76]));
  add('mapleBark', N.bark([116, 108, 98], { n: 40, sy: .45, gap: .8 })); add('birchBark', N.birch()); add('birchTop', N.birchTop());
  add('pineBark', N.bark([136, 82, 54], { n: 16, sy: .6, gap: 1.8 })); add('pineTop', N.logTop([92, 52, 36], [178, 140, 88]));
  add('deadBark', N.deadLog()); add('deadTop', N.logTop([112, 106, 98], [140, 128, 112])); add('charred', N.charred());
  add('oakLeaves', N.leaves([[34, 52, 22], [48, 66, 28], [62, 80, 32], [78, 92, 38]])); add('mapleLeaves', N.leaves([[38, 60, 24], [54, 76, 30], [70, 90, 34]], .2, { fall: .78 }));
  add('birchLeaves', N.leaves([[70, 90, 36], [90, 108, 44], [112, 124, 52]], .3)); add('pineLeaves', N.needleLeaves()); add('willowLeaves', N.leaves([[74, 96, 50], [92, 112, 60], [108, 126, 70]], .34));
  add('deadLeaves', N.leaves([[90, 70, 44], [110, 84, 50], [128, 100, 60]], .42));
  add('pTallGrass', N.tallGrass()); add('pTallGrass2', N.tallGrass()); add('pFern', N.fern()); add('pReeds', N.reeds()); add('pDeadWheat', N.deadWheat()); add('pDeadCorn', N.deadCorn());
  add('pWeeds', N.weeds()); add('pThorns', N.thorns()); add('pFlowers', N.flowers()); add('pMushrooms', N.mushrooms()); add('pSapling', N.sapling()); add('pDeadBush', N.deadBush()); add('ivy1', N.ivy(1)); add('ivy2', N.ivy(1.2)); add('ivy3', N.ivy(.8));
}
