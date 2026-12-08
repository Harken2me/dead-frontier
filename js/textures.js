// Block textures. Ground tops come from Lucas's DF v2 tiles; everything else is drawn here,
// 64 px per 1 m block, same pixel-noise style. Returns layer names -> index in one texture array.
import * as THREE from 'three';
const S = 64;
let seed = 99; const r = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const cl = v => v < 0 ? 0 : v > 255 ? 255 : v;
function vnoise(cells) { // periodic value noise 0..1
  const g = Array.from({ length: cells * cells }, r), out = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const fx = x * cells / S, fy = y * cells / S, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
    const a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1];
    out[y * S + x] = (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
  } return out;
}
function img(fn) { const d = new Uint8ClampedArray(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = fn(x, y); const i = (y * S + x) * 4; d[i] = cl(c[0]); d[i + 1] = cl(c[1]); d[i + 2] = cl(c[2]); d[i + 3] = c[3] === undefined ? 255 : c[3]; } return d; }
const pal = (stops, t) => { t = Math.max(0, Math.min(.999, t)); const k = stops[Math.floor(t * stops.length)]; return k; };
function noisy(base, amt, n) { const v = (n - .5) * amt + (r() - .5) * amt * .5; return [base[0] + v, base[1] + v, base[2] + v * .9]; }

const T = {};
T.dirt = () => { const n = vnoise(8), m = vnoise(16); return img((x, y) => { const p = pal([[74, 56, 38], [90, 68, 46], [104, 80, 54], [118, 92, 62]], n[y * S + x] * .6 + m[y * S + x] * .4 + (r() - .5) * .2); return r() < .03 ? [130, 118, 100] : p; }); };
T.grassSide = (top) => { const d = T.dirt(), n = vnoise(16); return img((x, y) => { const i = (y * S + x) * 4, edge = 8 + n[x] * 10 + (r() < .3 ? 3 : 0);
  if (y < edge) { const t = top ? top[(y * S + x) * 4] : 0; return top ? [top[(y * S + x) * 4], top[(y * S + x) * 4 + 1], top[(y * S + x) * 4 + 2]] : [80, 94, 50]; }
  return [d[i], d[i + 1], d[i + 2]]; }); };
T.stone = () => { const n = vnoise(8); return img((x, y) => noisy([72, 70, 68], 40, n[y * S + x])); };
T.concrete = (b = [150, 146, 138]) => { const n = vnoise(8), m = vnoise(32); return img((x, y) => { const c = noisy(b, 26, n[y * S + x] * .6 + m[y * S + x] * .4); if (r() < .025) return [b[0] - 40, b[1] - 40, b[2] - 40]; return c; }); };
T.sidewalk = () => { const c = T.concrete([138, 134, 126]); return img((x, y) => { const i = (y * S + x) * 4; if (x === 0 || y === 0 || x === 63 || y === 63) return [96, 92, 86]; if (x === 1 || y === 1) return [160, 156, 148]; return [c[i], c[i + 1], c[i + 2]]; }); };
T.brick = (base = [128, 58, 42], mortar = [140, 132, 118]) => { const n = vnoise(8), tint = Array.from({ length: 64 }, () => (r() - .5) * 34);
  return img((x, y) => { const row = Math.floor(y / 8), off = row % 2 ? 8 : 0, col = Math.floor((x + off) / 16), bx = (x + off) % 16, by = y % 8;
    if (by === 7 || bx === 15) return noisy(mortar, 20, n[y * S + x]);
    const t = tint[(row * 5 + col) % 64]; const c = noisy([base[0] + t, base[1] + t * .5, base[2] + t * .4], 22, n[y * S + x]);
    if (by === 0) return [c[0] + 12, c[1] + 10, c[2] + 8]; if (r() < .04) return [c[0] - 30, c[1] - 18, c[2] - 14]; return c; }); };
T.planks = (base = [120, 88, 56]) => { const n = vnoise(16), t = Array.from({ length: 8 }, () => (r() - .5) * 30);
  return img((x, y) => { const p = Math.floor(y / 16), py = y % 16; if (py === 15) return [52, 38, 26]; const k = t[p];
    const grain = Math.sin((x + p * 13) * .35 + n[y * S + x] * 5) * 8; const c = [base[0] + k + grain, base[1] + k * .8 + grain * .8, base[2] + k * .6 + grain * .5];
    if ((x + p * 23) % 32 === 0 && py > 1 && py < 14) return [60, 44, 30]; if (py === 0) return [c[0] + 14, c[1] + 12, c[2] + 8]; return noisy(c, 12, .5); }); };
T.boards = () => { const p = T.planks([100, 74, 50]); return img((x, y) => { const i = (y * S + x) * 4; const dark = [18, 16, 15];
  const onBoard = Math.abs((x - y)) < 7 || Math.abs((x + y) - 63) < 7 || (y > 26 && y < 38); if (!onBoard) return noisy(dark, 10, .5); return [p[i], p[i + 1], p[i + 2]]; }); };
T.logSide = () => { const n = vnoise(8); return img((x, y) => { const s = Math.sin(x * .9 + n[y * S + x] * 6) * 12; return noisy([84 + s, 62 + s * .8, 42 + s * .6], 16, n[y * S + x]); }); };
T.logTop = () => img((x, y) => { const d = Math.hypot(x - 31.5, y - 31.5); if (d > 29) return [84, 62, 42]; const ring = Math.sin(d * .9) * 12; return [150 + ring, 116 + ring, 74 + ring * .8]; });
T.leaves = () => { const n = vnoise(16); return img((x, y) => { const v = n[y * S + x]; if (r() < .2 + (v < .35 ? .4 : 0)) return [0, 0, 0, 0]; return pal([[38, 50, 24], [52, 66, 30], [66, 80, 34], [86, 96, 40]], v + (r() - .5) * .3); }); };
T.glass = () => img((x, y) => { if (x < 3 || y < 3 || x > 60 || y > 60 || (x > 30 && x < 34)) return noisy([62, 60, 58], 14, .5);
  const shard = (y < 14 && x < 18 + y) || (x > 46 && y > 40 + (63 - x) * .4); if (shard) return [70 + r() * 20, 84 + r() * 20, 92 + r() * 20, 200]; return [0, 0, 0, 0]; });
T.window = (lit) => img((x, y) => { if (x < 4 || y < 4 || x > 59 || y > 59 || x === 31 || x === 32 || y === 31 || y === 32) return noisy([70, 64, 58], 16, .5);
  return lit ? [230 + r() * 20, 150 + r() * 30, 70 + r() * 20] : [26 + r() * 10, 30 + r() * 10, 36 + r() * 12]; });
T.roof = () => { const n = vnoise(8); return img((x, y) => { const row = Math.floor(y / 8), off = row % 2 ? 6 : 0; if (y % 8 === 7) return [26, 24, 24]; if ((x + off) % 12 === 0) return [34, 32, 32]; return noisy([62, 56, 54], 20, n[y * S + x]); }); };
T.siding = (b = [196, 190, 176]) => { const n = vnoise(8); return img((x, y) => { const py = y % 10; if (py === 9) return [b[0] - 70, b[1] - 70, b[2] - 70]; const c = noisy(b, 22, n[y * S + x]);
  if (n[y * S + x] > .7 && r() < .5) return [c[0] - 50, c[1] - 56, c[2] - 60]; return py === 0 ? [c[0] + 10, c[1] + 10, c[2] + 10] : c; }); };
T.trim = () => { const n = vnoise(8), m = vnoise(32); return img((x, y) => { const v = n[y * S + x]; const c = noisy([138, 44, 36], 14, m[y * S + x]); if (v > .78 && m[y * S + x] > .55) return noisy([150, 140, 128], 12, .5); // faded red paint, a few chips
  if (y % 16 === 15) return [c[0] * .75, c[1] * .75, c[2] * .75]; return c; }); };
T.rust = () => { const n = vnoise(8), m = vnoise(16); return img((x, y) => { const v = n[y * S + x] * .6 + m[y * S + x] * .4; return pal([[70, 36, 22], [104, 54, 30], [132, 72, 40], [156, 98, 60], [120, 112, 100]], v + (r() - .5) * .25); }); };
T.crate = () => { const p = T.planks([136, 102, 64]); return img((x, y) => { const i = (y * S + x) * 4; if (x < 5 || y < 5 || x > 58 || y > 58) return [86, 62, 40]; if (Math.abs(x - y) < 4) return [96, 70, 44]; return [p[i], p[i + 1], p[i + 2]]; }); };
T.gravel = () => img((x, y) => { const k = r(); return k < .3 ? [70, 66, 62] : k < .6 ? [98, 92, 86] : k < .85 ? [120, 114, 106] : [58, 54, 50]; });
T.hazard = () => { const n = vnoise(8); return img((x, y) => { const red = Math.floor((x + y) / 16) % 2 === 0; const c = red ? [160, 52, 38] : [208, 200, 186]; if (n[y * S + x] > .74) return [110, 104, 96]; return noisy(c, 22, n[y * S + x]); }); };
T.tile = () => { const n = vnoise(8); return img((x, y) => { if (x % 16 === 15 || y % 16 === 15) return [70, 66, 60]; const w = (Math.floor(x / 16) + Math.floor(y / 16)) % 2 === 0; const c = w ? [168, 160, 146] : [92, 84, 76];
  const d = n[y * S + x]; return noisy([c[0] - d * 30, c[1] - d * 32, c[2] - d * 34], 14, r()); }); };
T.carpet = () => { const n = vnoise(8), m = vnoise(16); return img((x, y) => { const v = n[y * S + x] * .6 + m[y * S + x] * .4; const c = noisy([92, 70, 58], 22, v);
  if ((x + y) % 8 === 0) return [c[0] * .85, c[1] * .85, c[2] * .85]; if (v > .72) return [c[0] * .7, c[1] * .65, c[2] * .6]; return c; }); };
T.wallpaper = () => { const n = vnoise(8), m = vnoise(16); return img((x, y) => { const v = n[y * S + x], w = m[y * S + x];
  if (v > .8 && w > .45) return noisy([150, 142, 126], 14, w); // peeled off, plaster showing
  const stripe = x % 16 < 8; let c = stripe ? [150, 138, 112] : [134, 124, 102]; if ((x % 16 === 12) && (y % 12 === 6)) c = [118, 84, 70]; // faded flowers
  c = noisy(c, 14, w); if (y > 50) { const k = 1 - (y - 50) * .025; c = [c[0] * k, c[1] * k, c[2] * k * .95]; } if (v > .77 && w > .45) return [c[0] - 22, c[1] - 22, c[2] - 20]; return c; }); };
T.bars = () => img((x, y) => { if (y < 4 || y > 59) return noisy([60, 62, 62], 16, .5); if (x % 16 >= 6 && x % 16 <= 9) { const sh = x % 16 === 6 ? 1.2 : x % 16 === 9 ? .7 : 1; return noisy([86 * sh, 88 * sh, 86 * sh], 14, r()); } return [0, 0, 0, 0]; });
T.plaster = () => { const n = vnoise(8), m = vnoise(32); return img((x, y) => { const c = noisy([172, 166, 152], 16, n[y * S + x] * .6 + m[y * S + x] * .4); if (r() < .012) return [c[0] - 26, c[1] - 26, c[2] - 24]; return c; }); };
T.asphaltSide = () => { const n = vnoise(8); return img((x, y) => y < 10 ? noisy([52, 51, 50], 20, n[y * S + x]) : noisy([84, 76, 66], 30, n[y * S + x])); };
T.plant = (k) => { seed = 500 + k * 31; const d = new Uint8ClampedArray(S * S * 4); const cols = k === 2 ? [[150, 128, 80], [176, 152, 96], [124, 104, 66]] : [[66, 80, 30], [86, 98, 38], [108, 112, 46], [130, 126, 56], [56, 68, 26]];
  for (let i = 0; i < (k === 1 ? 14 : 22); i++) { let x = 6 + r() * 52, h = 18 + r() * 40, lean = (r() - .5) * .6; const c = cols[Math.floor(r() * cols.length)];
    for (let j = 0; j < h; j++) { const px = Math.round(x + lean * j), py = 63 - j, w = j < h * .7 ? 2 : 1; for (let q = 0; q < w; q++) { const idx = (py * S + px + q) * 4; if (px + q < 0 || px + q > 63) continue; d[idx] = c[0] * (.8 + .2 * j / h); d[idx + 1] = c[1] * (.8 + .2 * j / h); d[idx + 2] = c[2]; d[idx + 3] = 255; } } }
  return d; };
T.bedrock = () => img(() => { const k = r(); return k < .5 ? [40, 40, 42] : [60, 60, 62]; });
T.shelf = () => { const p = T.planks([96, 72, 48]); const items = []; seed = 4242;
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) if (r() < .32) items.push({ x: 5 + i * 6 + Math.floor(r() * 2), w: 4 + Math.floor(r() * 2), h: 6 + Math.floor(r() * 8), row, fallen: r() < .2,
    c: [[150, 70, 50], [70, 96, 120], [170, 150, 90], [96, 116, 80], [180, 176, 166]][Math.floor(r() * 5)] });
  return img((x, y) => { const i = (y * S + x) * 4; const row = Math.floor(y / 21), base = row * 21 + 20; if (y % 21 >= 18 || x < 3 || x > 60) return [p[i], p[i + 1], p[i + 2]]; // shelf boards and sides
    for (const it of items) { if (it.row !== row) continue; const w = it.fallen ? it.h : it.w, h = it.fallen ? it.w : it.h; if (x >= it.x && x < it.x + w && y < base - 2 && y >= base - 2 - h) { const band = !it.fallen && (y - (base - 2 - h)) > h * .35 && (y - (base - 2 - h)) < h * .7; const c = band ? [226, 218, 200] : it.c; return [c[0] * (x === it.x ? .7 : 1), c[1] * (x === it.x ? .7 : 1), c[2] * (x === it.x ? .7 : 1)]; } }
    return noisy([34, 28, 22], 10, .5); }); };
T.counter = () => { const s = T.siding([170, 60, 50]); return img((x, y) => { const i = (y * S + x) * 4; if (y < 8) return [190, 186, 176]; return [s[i], s[i + 1], s[i + 2]]; }); };
T.door = () => { const p = T.planks([92, 66, 44]); return img((x, y) => { const i = (y * S + x) * 4; if (x < 5 || x > 58) return [56, 40, 28]; if (x > 50 && x < 55 && y > 30 && y < 36) return [180, 160, 90]; return [p[i], p[i + 1], p[i + 2]]; }); };

// suspended ceiling: two 0.5 m acoustic tiles per block in a painted T-bar grid, fissured pinhole pattern, a little sag shading
T.ceilTile = () => { const n = vnoise(8), m = vnoise(32); return img((x, y) => { const gx = x % 32, gy = y % 32;
  if (gx === 0 || gy === 0) return noisy([186, 184, 176], 10, .5); if (gx === 1 || gy === 1) return [128, 126, 120]; if (gx === 31 || gy === 31) return [150, 146, 138];
  const c = noisy([204, 198, 182], 14, n[y * S + x] * .5 + m[y * S + x] * .5); if (r() < .09) return [c[0] - 46, c[1] - 46, c[2] - 44]; // pinholes
  if (m[y * S + x] > .62 && r() < .25) return [c[0] - 22, c[1] - 22, c[2] - 22]; // fissures
  const d = Math.hypot(gx - 16, gy - 16) / 16; return [c[0] - d * 10, c[1] - d * 10, c[2] - d * 12]; }); };
// painted steel (handrails, stair stringers): pale institutional green-grey, scuffed, chipped to dark metal and rust at the edges
T.steel = () => { const n = vnoise(8), m = vnoise(32); return img((x, y) => { const v = n[y * S + x], w = m[y * S + x]; const c = noisy([122, 132, 124], 12, w);
  if (v > .74 && w > .5) return r() < .5 ? noisy([92, 56, 36], 18, .5) : noisy([58, 58, 60], 12, .5); if (v > .7 && w > .42) return [c[0] - 26, c[1] - 26, c[2] - 24];
  if ((y + Math.floor(n[x] * 6)) % 23 === 0 && r() < .5) return [c[0] + 18, c[1] + 18, c[2] + 18]; return c; }); };

export async function buildTextures(load) {
  const layers = [], names = {}; const add = (name, data) => { names[name] = layers.length; layers.push(data); };
  const fromFile = async (name, file) => add(name, await load(file));
  const v = i => String(i).padStart(2, '0');
  // Lucas's v2 ground tiles
  for (let i = 1; i <= 8; i++) await fromFile('grass' + i, `tex/DF_TERR_001_V${v(i)}_v2.png`);
  for (let i = 1; i <= 6; i++) await fromFile('dead' + i, `tex/DF_TERR_003_V${v(i)}_v2.png`);
  for (let i = 1; i <= 8; i++) await fromFile('asphalt' + i, `tex/DF_ROAD_002_V${v(i)}_v2.png`);
  for (let i = 1; i <= 12; i++) await fromFile('crack' + i, `tex/DF_ROAD_003_V${v(i)}_v2.png`);
  seed = 11;
  add('dirt', T.dirt()); add('grassSide', T.grassSide(layers[names.grass1])); add('deadSide', T.grassSide(layers[names.dead1]));
  add('stone', T.stone()); add('bedrock', T.bedrock()); add('concrete', T.concrete()); add('sidewalk', T.sidewalk());
  add('brick', T.brick()); add('brickBrown', T.brick([104, 74, 56], [128, 120, 108])); add('planks', T.planks()); add('boards', T.boards());
  add('logSide', T.logSide()); add('logTop', T.logTop()); add('leaves', T.leaves()); add('glass', T.glass()); add('window', T.window(false)); add('windowLit', T.window(true));
  add('roof', T.roof()); add('siding', T.siding()); add('sidingBlue', T.siding([110, 128, 140])); add('trim', T.trim()); add('rust', T.rust()); add('crate', T.crate());
  add('gravel', T.gravel()); add('hazard', T.hazard()); add('tile', T.tile()); add('carpet', T.carpet()); add('asphaltSide', T.asphaltSide()); add('shelf', T.shelf()); add('counter', T.counter()); add('door', T.door()); add('wallpaper', T.wallpaper()); add('bars', T.bars()); add('plaster', T.plaster());
  add('plant0', T.plant(0)); add('plant1', T.plant(1)); add('plant2', T.plant(2));
  seed = 7311; add('ceilTile', T.ceilTile()); add('steel', T.steel());
  const data = new Uint8Array(S * S * 4 * layers.length); layers.forEach((l, i) => data.set(l, i * S * S * 4));
  const tex = new THREE.DataArrayTexture(data, S, S, layers.length);
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return { tex, names, layers };
}
export async function arrayFromFiles(load, files) {
  const ls = []; for (const f of files) ls.push(await load(f));
  const data = new Uint8Array(S * S * 4 * ls.length); ls.forEach((l, i) => data.set(l, i * S * S * 4));
  const t = new THREE.DataArrayTexture(data, S, S, ls.length); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
