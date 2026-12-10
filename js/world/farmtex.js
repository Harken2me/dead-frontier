// Phase B8: block textures for the farm buildings, 64 px per 1 m like every other block, drawn in the same pixel-noise style as
// Lucas's v2 tiles. Everything is 1-3 years abandoned: paint faded and flaking to bare grey wood, tin rusting along the ribs,
// silo staves stained by the rain, hay gone grey on the outside. Added after the nature layers so no older layer index moves.
const S = 64;
let seed = 4242; const r = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const cl = v => v < 0 ? 0 : v > 255 ? 255 : v;
function vnoise(cells) { const g = Array.from({ length: cells * cells }, r), out = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const fx = x * cells / S, fy = y * cells / S, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells, a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1];
    out[y * S + x] = (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy; } return out; }
function img(fn) { const d = new Uint8ClampedArray(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = fn(x, y), i = (y * S + x) * 4; d[i] = cl(c[0]); d[i + 1] = cl(c[1]); d[i + 2] = cl(c[2]); d[i + 3] = c[3] === undefined ? 255 : c[3]; } return d; }
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const jit = (c, a) => { const v = (r() - .5) * a; return [c[0] + v, c[1] + v, c[2] + v * .9]; };

const F = {};
// grey weathered wood: the colour every board goes back to once the paint is gone
const GREY = [128, 120, 108], GREY_DK = [84, 78, 70];
// vertical barn boards, 4 to the metre with battens over the joints; paint (or bare) faded, bare streaks where the rain runs
F.boards = (paint, flake) => { const n = vnoise(8), m = vnoise(16), g = vnoise(32), tone = Array.from({ length: 4 }, () => (r() - .5) * 26);
  return img((x, y) => { const b = Math.floor(x / 16), bx = x % 16, v = n[y * S + x], w = m[y * S + x];
    if (bx === 15) return mul(GREY_DK, .55 + w * .2); // the dark gap between boards
    if (bx === 0 || bx === 1) { const c = paint ? mix(paint, GREY, .25) : GREY; return jit(mul(c, .78), 10); } // batten edge in shadow
    const grain = Math.sin((y * .55 + b * 9) + g[y * S + x] * 6) * 7, base = paint || GREY; let c = [base[0] + tone[b] + grain, base[1] + tone[b] * .8 + grain * .8, base[2] + tone[b] * .6 + grain * .6];
    if (paint) { const bare = v * .6 + w * .4 + (y / S) * .12; if (bare > flake) c = mix(c, jit(GREY, 14), .85); else if (bare > flake - .04) c = mul(c, .82); } // paint flaked back to bare wood, a dark lip at the edge
    if ((x * 7 + b * 13) % 23 === 0 && y % 19 < 3) return mul(c, .55); // nail holes, knots
    if (y > 54) c = mul(c, .86 + (63 - y) * .012); // rain splash dirt at the foot of each block row
    return jit(c, 9); }); };
// lapped clapboard, 8 laps a metre: white paint peeling in long strips, grey wood underneath, a dark shadow line under every lap
F.clap = (paint, flake) => { const n = vnoise(8), m = vnoise(32);
  return img((x, y) => { const lap = y % 8, row = Math.floor(y / 8), v = n[y * S + x], w = m[y * S + ((x + row * 11) % S)];
    if (lap === 7) return jit(mul(paint, .42), 8); // shadow under the lap above
    let c = mul(paint, lap === 0 ? 1.04 : 1 - lap * .012); const peel = v * .55 + w * .45 + (row % 3 === 1 ? .06 : 0);
    if (peel > flake) { c = jit(GREY, 16); if (lap === 6) c = mul(c, .8); } else if (peel > flake - .035) c = mul(paint, .7);
    if (r() < .02) c = mul(c, .8); return jit(c, 8); }); };
// corrugated tin roofing: ribs every 8 px down the slope, galvanized grey going to rust along the ribs and the lower edge
F.tin = (rusty) => { const n = vnoise(8), m = vnoise(16), GAL = [150, 150, 146], RUST = [126, 70, 38], RUST2 = [92, 50, 30];
  return img((x, y) => { const p = x % 8, rib = p < 2, v = n[y * S + x] * .6 + m[y * S + x] * .4;
    let c = GAL; const rs = v + (rib ? .12 : 0) + (y / S) * .18 * rusty + rusty * .15; if (rs > .78) c = mix(RUST, RUST2, Math.min(1, (rs - .78) * 4)); else if (rs > .62) c = mix(GAL, RUST, (rs - .62) * 5);
    c = mul(c, rib ? 1.12 : p === 2 || p === 7 ? .78 : .95); if (y % 32 === 0) c = mul(c, .7); // a lap joint every half metre
    if ((x === 4 || x === 36) && y % 32 === 3) return [60, 56, 52]; return jit(c, 10); }); };
// galvanized grain bin sheet: horizontal corrugation, bolt rows, bright and dull patches, white rust bloom
F.galv = () => { const n = vnoise(8), m = vnoise(16);
  return img((x, y) => { const p = y % 6, v = n[y * S + x] * .6 + m[y * S + x] * .4; let c = mix([156, 160, 158], [118, 120, 118], v);
    c = mul(c, p < 2 ? 1.12 : p === 2 || p === 5 ? .8 : .96); if (v > .74) c = mix(c, [196, 196, 186], .5); if (v < .2 && (y > 40)) c = mix(c, [120, 80, 50], .5);
    if ((y === 1 || y === 62) && x % 8 === 3) return [80, 82, 80]; if (x === 0 || x === 63) c = mul(c, .8); return jit(c, 7); }); };
// concrete stave silo: 76 cm x 25 cm staves in courses, steel hoop band, rain streaks and green-black staining from the top
F.stave = () => { const n = vnoise(8), m = vnoise(32);
  return img((x, y) => { const row = Math.floor(y / 16), py = y % 16, off = row % 2 ? 24 : 0, px = (x + off) % 48, v = n[y * S + x];
    let c = mix([170, 164, 150], [136, 130, 118], v); if (py === 15 || px === 47) c = mul(c, .7);
    const streak = m[(y >> 2) * S + x]; if (streak > .62) c = mix(c, [90, 96, 80], (streak - .62) * 1.6); if (y === 30 || y === 31) return jit([88, 70, 54], 10); // hoop band, rusty
    return jit(c, 10); }); };
// hay bale, square: straw gone grey on the outside, yellow where it is broken open, twine running round it
F.haySide = () => { const n = vnoise(16);
  return img((x, y) => { const v = n[y * S + x]; let c = mix([150, 132, 86], [112, 104, 82], v); if (r() < .3) c = mix(c, [176, 156, 100], .6); if (r() < .12) c = mul(c, .7);
    if (y % 2 === 0 && r() < .4) c = mul(c, .88); if ((x === 18 || x === 46) && r() < .9) return [74, 66, 50]; return jit(c, 14); }); };
F.hayTop = () => { const n = vnoise(16); return img((x, y) => { const v = n[y * S + x]; let c = mix([140, 124, 82], [104, 96, 74], v); const fib = ((x * 3 + y * 7 + Math.floor(r() * 4)) % 9) < 2; if (fib) c = mix(c, [178, 160, 104], .5);
  if ((x === 18 || x === 46)) return [74, 66, 50]; return jit(c, 14); }); };
// old straw on a barn floor: loose stalks over trodden dirt
F.straw = () => { const n = vnoise(8), m = vnoise(32); return img((x, y) => { const v = n[y * S + x] * .6 + m[y * S + x] * .4; let c = mix([96, 76, 52], [70, 56, 40], v);
  if (v > .45 && r() < .55) { const t = r(); c = t < .5 ? [150, 130, 84] : t < .8 ? [126, 110, 74] : [172, 150, 96]; } return jit(c, 12); }); };
// grey fence wood: posts and rails, split and silvered, lichen spots
F.fence = () => { const n = vnoise(16); return img((x, y) => { const v = n[y * S + x], grain = Math.sin(y * .7 + v * 6) * 8; let c = [118 + grain, 112 + grain, 100 + grain * .8];
  if (v > .78) c = mix(c, [138, 140, 96], .5); if (x % 21 === 0) c = mul(c, .7); return jit(c, 10); }); };

// layer name -> image data; called once from buildTextures with the same add() every other block layer goes through
export function farmLayers(add) { seed = 4242;
  add('barnRed', F.boards([136, 50, 38], .76)); add('barnGrey', F.boards(null, 1)); add('barnWhite', F.boards([186, 180, 166], .6));
  add('clapboard', F.clap([214, 210, 198], .78)); add('clapYellow', F.clap([196, 178, 120], .78)); add('clapGreen', F.clap([126, 146, 120], .8));
  add('tinRoof', F.tin(.6)); add('tinRust', F.tin(1.5)); add('galv', F.galv()); add('siloStave', F.stave());
  add('haySide', F.haySide()); add('hayTop', F.hayTop()); add('straw', F.straw()); add('fenceWood', F.fence()); }
