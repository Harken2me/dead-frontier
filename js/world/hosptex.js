// Riverside General Hospital facade textures (64 px per 1 m, the same pixel-noise style as Lucas's v2 tiles).
// The original 1950s wing is old red brick gone dark with soot and rain, with white salt bloom low down; the modern tower is
// white precast concrete with a reveal joint and rain streaks; cast stone is the pale dressed trim used for sills, bands,
// pilasters and the cornice of the old wing. 1-3 years abandoned: dirty, streaked, nothing fallen apart yet.
// Added after the farm layers so no older texture layer index moves.
const S = 64;
let seed = 7331; const r = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const cl = v => v < 0 ? 0 : v > 255 ? 255 : v;
function vnoise(cells) { const g = Array.from({ length: cells * cells }, r), out = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const fx = x * cells / S, fy = y * cells / S, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells, a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1];
    out[y * S + x] = (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy; } return out; }
function img(fn) { const d = new Uint8ClampedArray(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = fn(x, y), i = (y * S + x) * 4; d[i] = cl(c[0]); d[i + 1] = cl(c[1]); d[i + 2] = cl(c[2]); d[i + 3] = 255; } return d; }
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const jit = (c, a) => { const v = (r() - .5) * a; return [c[0] + v, c[1] + v, c[2] + v * .9]; };

const F = {};
// old red brick: small bricks (13 courses a metre, 4 bricks across), every brick its own shade from orange-red to purple-brown,
// mortar raked back and dark, soot darkening the top, white salt bloom creeping up from the bottom, a few chipped faces
F.oldBrick = () => { const n = vnoise(8), m = vnoise(4), tone = Array.from({ length: 256 }, () => r());
  return img((x, y) => { const row = Math.floor(y / 5), off = row % 2 ? 8 : 0, col = Math.floor((x + off) / 16) % 4, bx = (x + off) % 16, by = y % 5, v = n[y * S + x], w = m[y * S + x];
    if (by === 4 || bx === 15) return jit(mix([92, 86, 76], [62, 58, 52], v), 10); // mortar, raked back into shadow
    const t = tone[(row * 4 + col) % 256]; let c = t < .55 ? [142 + t * 30, 64 + t * 16, 46] : t < .85 ? [122, 54, 42] : [100, 52, 46]; // red, deep red, purple-brown clinker
    if (by === 0) c = mul(c, 1.08); if (bx === 0) c = mul(c, .92);
    c = mul(c, .88 + v * .22); const soot = Math.max(0, (24 - y) / 24) * (.35 + w * .4); c = mix(c, [44, 38, 36], soot * .5); // grime from the roof line down
    const salt = Math.max(0, (y - 44) / 20) * (w * .9 + v * .3); if (salt > .45) c = mix(c, [196, 190, 176], Math.min(.55, salt - .3)); // efflorescence
    if (r() < .025) c = mul(c, .7); return jit(c, 9); }); };
// white precast concrete panel: fine sandy aggregate, a reveal joint along the top, rain runs down from the joint, dirt at the foot
F.precast = () => { const n = vnoise(8), m = vnoise(32), runs = Array.from({ length: S }, () => r());
  return img((x, y) => { const v = n[y * S + x] * .6 + m[y * S + x] * .4;
    if (y < 2) return y === 0 ? [70, 68, 64] : [104, 102, 96]; // reveal groove between panels
    let c = mix([206, 202, 192], [184, 180, 170], v); if (r() < .07) c = mul(c, r() < .5 ? .9 : 1.05);
    if (runs[x] > .82 && y < 10 + runs[(x * 7) % S] * 50) c = mul(c, .86 - (runs[x] - .82) * 1.2); // rain streaks under the joint
    if (y > 56) c = mul(c, .9 - (y - 56) * .012); return jit(c, 7); }); };
// cast stone: pale buff dressed stone, tooled face, a crisp chamfered edge top and bottom, lichen and grime in the low corners
F.castStone = () => { const n = vnoise(16), m = vnoise(4);
  return img((x, y) => { const v = n[y * S + x], w = m[y * S + x];
    if (y < 2) return mul([214, 204, 182], 1.05); if (y > 61) return [118, 110, 96]; if (x < 1) return [146, 138, 122]; // chamfer light, shadow line, joint
    let c = mix([196, 184, 160], [172, 160, 138], v); if ((y * 3 + x) % 9 === 0) c = mul(c, .95); // fine tooling lines
    if (w > .7 && y > 40) c = mix(c, [118, 122, 92], (w - .7) * 1.5); // lichen
    c = mul(c, .94 + w * .08); return jit(c, 8); }); };

// layer name -> image data; called once from buildTextures with the same add() every other block layer goes through
export function hospLayers(add) { seed = 7331;
  add('oldBrick', F.oldBrick()); add('precastWhite', F.precast()); add('castStone', F.castStone()); }
