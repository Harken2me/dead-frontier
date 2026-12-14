// Interior wall finishes (64 px per 1 m, the v2 pixel-noise style). A finish is painted on one face of a wall or partition block by its
// state (world.js FINISHES): 'lo' is the bottom metre of the wall (skirting, dado, wainscot, crash rail, accent tiles), 'hi' is every row
// above it. Image y = 0 is the top of the block. 1-3 years abandoned: scuffed, stained, faded, nothing peeled off yet (peel is a decal).
// Added after the hospital facade layers so no older texture layer index moves.
const S = 64;
let seed = 9113; const r = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const cl = v => v < 0 ? 0 : v > 255 ? 255 : v;
function vnoise(cells) { const g = Array.from({ length: cells * cells }, r), out = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const fx = x * cells / S, fy = y * cells / S, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells, a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1];
    out[y * S + x] = (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy; } return out; }
function img(fn) { const d = new Uint8ClampedArray(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = fn(x, y), i = (y * S + x) * 4; d[i] = cl(c[0]); d[i + 1] = cl(c[1]); d[i + 2] = cl(c[2]); d[i + 3] = 255; } return d; }
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const jit = (c, a) => { const v = (r() - .5) * a; return [c[0] + v, c[1] + v, c[2] + v * .9]; };
// a painted surface: base colour, soft blotches, grime running down, scuffs low down
const paint = (base, n, m, y, o = {}) => { let c = mul(base, .93 + n * .1); if (m > .72) c = mul(c, .94); if (o.scuff && y > 40 && r() < .03) c = mul(c, .82); return jit(c, o.j ?? 6); };
const skirting = (y, col) => y >= 58 ? (y === 58 ? mul(col, 1.15) : mul(col, .9 - (y - 58) * .03)) : null;

const F = {};
// 1 two-tone institutional paint (the 1950s wing): mint green over a darker green dado with a brown rail, black rubber skirting
F.greenLo = () => { const n = vnoise(8), m = vnoise(3); return img((x, y) => { const v = n[y * S + x], w = m[y * S + x]; const sk = skirting(y, [44, 46, 44]); if (sk) return jit(sk, 4);
  if (y < 4) return jit(y === 0 ? [132, 104, 70] : y === 3 ? [70, 52, 36] : [110, 84, 56], 5); return paint([92, 126, 100], v, w, y, { scuff: true }); }); };
F.greenHi = () => { const n = vnoise(8), m = vnoise(3); return img((x, y) => paint([176, 204, 182], n[y * S + x], m[y * S + x], y)); };
// 2 oak wainscot with a cream wall above (offices, board room, chapel)
F.woodLo = () => { const n = vnoise(16), g = vnoise(32); return img((x, y) => { const v = n[y * S + x], gr = g[(y >> 2) * S + x]; const sk = skirting(y, [74, 50, 32]); if (sk) return jit(sk, 6);
  if (y < 5) return jit(y < 2 ? [150, 112, 72] : [96, 66, 40], 6); // chair rail
  const px = x % 32, inPanel = px > 4 && px < 28 && y > 10 && y < 52; let c = mix([132, 94, 58], [108, 74, 44], gr); // grain
  if (!inPanel) c = mul(c, 1.06); if (inPanel && (px === 5 || y === 11)) c = mul(c, .72); if (inPanel && (px === 27 || y === 51)) c = mul(c, 1.18); return jit(mul(c, .94 + v * .1), 6); }); };
F.woodHi = () => { const n = vnoise(8), m = vnoise(3); return img((x, y) => paint([212, 198, 168], n[y * S + x], m[y * S + x], y)); };
// 3 white glazed tile, 12.5 cm squares, grey grout; a row of blue accent tiles at the top of the bottom metre
F.tileLo = () => { const n = vnoise(8); return img((x, y) => { const gx = x % 8, gy = y % 8, v = n[y * S + x]; if (gx === 7 || gy === 7) return jit([150, 150, 144], 8);
  let c = y < 8 ? [96, 140, 170] : [226, 228, 222]; if (gx === 0 || gy === 0) c = mul(c, 1.04); if (y > 48) c = mix(c, [176, 168, 150], (y - 48) / 30); return jit(mul(c, .95 + v * .07), 5); }); };
F.tileHi = () => { const n = vnoise(8), crack = Math.floor(r() * 64); return img((x, y) => { const gx = x % 8, gy = y % 8, v = n[y * S + x]; if (gx === 7 || gy === 7) return jit([150, 150, 144], 8);
  let c = [228, 230, 224]; if (gx === 0 || gy === 0) c = mul(c, 1.04); if (Math.abs(x - crack - (y >> 1)) < 1 && y > 16 && y < 40) c = [120, 118, 112]; return jit(mul(c, .95 + v * .07), 5); }); };
// 4 nursery wallpaper: soft yellow lower with a border of ducks, pale blue paper with little stars above (paediatrics, maternity)
F.paperLo = () => { const n = vnoise(8); return img((x, y) => { const v = n[y * S + x]; const sk = skirting(y, [196, 196, 190]); if (sk) return jit(sk, 4);
  if (y < 14) { if (y < 2 || y > 11) return jit([120, 170, 200], 4); const dx = x % 16, dy = y - 2; // duck: body, head, beak
    if ((dx >= 4 && dx <= 10 && dy >= 5 && dy <= 8) || (dx >= 9 && dx <= 11 && dy >= 2 && dy <= 5)) return jit([236, 200, 70], 6); if (dx === 12 && dy === 4) return [220, 120, 50]; return jit([236, 236, 226], 4); }
  return paint([232, 220, 160], v, 0, y, { scuff: true }); }); };
F.paperHi = () => { const n = vnoise(8); return img((x, y) => { const v = n[y * S + x], sx = (x + (Math.floor(y / 16) % 2) * 8) % 16, sy = y % 16; if ((sx === 8 && sy >= 6 && sy <= 10) || (sy === 8 && sx >= 6 && sx <= 10)) return jit([236, 214, 120], 6);
  return paint([196, 216, 230], v, 0, y, { j: 5 }); }); };
// 5 sheet vinyl wall protection with a grey crash rail (wards, ER, ICU)
F.vinylLo = () => { const n = vnoise(8); return img((x, y) => { const v = n[y * S + x]; const sk = skirting(y, [70, 76, 80]); if (sk) return jit(sk, 4);
  if (y >= 20 && y <= 29) return jit(y === 20 ? [180, 186, 188] : y === 29 ? [86, 92, 96] : mix([150, 156, 160], [118, 124, 128], (y - 20) / 9), 5); // crash rail
  return paint([170, 190, 198], v, 0, y, { scuff: true }); }); };
F.vinylHi = () => { const n = vnoise(8), m = vnoise(3); return img((x, y) => { if (x === 0) return jit([150, 166, 172], 4); /* sheet seam */ return paint([196, 210, 214], n[y * S + x], m[y * S + x], y); }); };
// 6 lead-lined radiology: grey panels with the joints and a yellow and black warning band
F.leadLo = () => { const n = vnoise(8); return img((x, y) => { const v = n[y * S + x]; const sk = skirting(y, [52, 52, 54]); if (sk) return jit(sk, 4);
  if (y < 8) return ((x + y) >> 2) % 2 ? jit([40, 40, 40], 5) : jit([214, 178, 40], 8); return paint([150, 154, 156], v, 0, y, { scuff: true }); }); };
F.leadHi = () => { const n = vnoise(8); return img((x, y) => { if (x === 0 || x === 32) return jit([112, 116, 118], 4); if ((x === 3 || x === 29 || x === 35 || x === 61) && y % 16 === 4) return [96, 98, 100];
  return paint([166, 170, 172], n[y * S + x], 0, y); }); };
// 7 painted concrete block (basements, stores, plant rooms): grey dado band, cream painted block above
F.blockLo = () => { const n = vnoise(8); return img((x, y) => { const v = n[y * S + x], row = Math.floor(y / 16), bx = (x + (row % 2) * 16) % 32; if (y % 16 === 15 || bx === 31) return jit([92, 92, 88], 6);
  return paint(y < 4 ? [70, 72, 70] : [116, 120, 116], v, 0, y, { scuff: true }); }); };
F.blockHi = () => { const n = vnoise(8), m = vnoise(3); return img((x, y) => { const row = Math.floor(y / 16), bx = (x + (row % 2) * 16) % 32; if (y % 16 === 15 || bx === 31) return jit([150, 146, 132], 6);
  return paint([206, 200, 178], n[y * S + x], m[y * S + x], y); }); };

// layer name -> image data; called once from buildTextures right after hospLayers
export function finishLayers(add) { seed = 9113;
  for (const k of ['green', 'wood', 'tile', 'paper', 'vinyl', 'lead', 'block']) { add('fin_' + k + 'Lo', F[k + 'Lo']()); add('fin_' + k + 'Hi', F[k + 'Hi']()); } }
