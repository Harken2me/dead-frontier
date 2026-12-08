// Location templates: the portable, versioned file format for handcrafted places (rooms, floors, buildings, regions).
// Pure data code: no three.js, no world access, so it runs the same in the game, the studio and node tests.
// See TEMPLATE_FORMAT.md in the game folder for the field reference.
//
// Coordinates are local: (0,0,0) is the template's min corner. Blocks are cells [x, x+1); objects use floats in the same space.
// Rotation r = number of 90 degree turns. One turn maps (x, z) -> (SZ - z, x) and an object's ry -> ry - PI/2
// (compass n -> e -> s -> w). Mirror flips x: x -> SX - x, ry -> PI - ry. A transform is "mirror first, then rotate".

export const FORMAT = 'dft', FV = 1;
const PI = Math.PI, TAU = PI * 2;
const normA = a => { a %= TAU; if (a > PI) a -= TAU; if (a <= -PI) a += TAU; return Math.round(a * 1e6) / 1e6; };
const r6 = v => Math.round(v * 1e6) / 1e6;
const clone = o => JSON.parse(JSON.stringify(o));
const COMPASS = ['n', 'e', 's', 'w'];

// ---- blocks: palette of stable names + run-length encoded indices (order: y, then z, then x) ----
export function encodeBlocks(arr) { const out = []; let i = 0; while (i < arr.length) { const v = arr[i]; let n = 1; while (i + n < arr.length && arr[i + n] === v) n++; out.push(n, v); i += n; } return out; }
export function decodeBlocks(rle, len) { const a = new Uint16Array(len); let p = 0; for (let i = 0; i < rle.length; i += 2) { a.fill(rle[i + 1], p, p + rle[i]); p += rle[i]; } if (p !== len) throw new Error(`block data has ${p} cells, expected ${len}`); return a; }
export const cellIndex = (t, x, y, z) => (y * t.size[2] + z) * t.size[0] + x;

export function blank(meta = {}) {
  return { format: FORMAT, fv: FV, id: meta.id || 'untitled', version: meta.version || 1, name: meta.name || meta.id || 'Untitled', category: meta.category || 'misc', tags: meta.tags || [],
    size: [0, 0, 0], ground: null, palette: ['air'], blocks: [], groundLayers: [], doors: [], furniture: [], decor: [], signs: [], cars: [], items: [], letters: [], crates: [],
    markers: [], connections: [], children: [], wear: [], states: [], rules: meta.rules || {} };
}

// ---- transforms ----
function rotPoint(x, z, SZ) { return [r6(SZ - z), r6(x)]; }
function rotCell(x, z, SZ) { return [SZ - 1 - z, x]; }
function rotDir(d) { const i = COMPASS.indexOf(d); return i < 0 ? d : COMPASS[(i + 1) % 4]; }
function mirDir(d) { return d === 'e' ? 'w' : d === 'w' ? 'e' : d; }

// one 90 degree turn
function rot1(t) {
  const [SX, SY, SZ] = t.size, o = clone(t); o.size = [SZ, SY, SX];
  const src = decodeBlocks(t.blocks, SX * SY * SZ), dst = new Uint16Array(src.length);
  for (let y = 0; y < SY; y++) for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) { const [nx, nz] = rotCell(x, z, SZ); dst[(y * SX + nz) * SZ + nx] = src[(y * SZ + z) * SX + x]; }
  o.blocks = encodeBlocks(dst);
  o.groundLayers = t.groundLayers.map(([x, z, ...v]) => [...rotCell(x, z, SZ), ...v]);
  const pt = q => { const [x, z] = rotPoint(q.x, q.z, SZ); q.x = x; q.z = z; if (q.ry !== undefined) q.ry = normA(q.ry - PI / 2); return q; };
  o.doors.forEach(d => { [d.x, d.z] = rotCell(d.x, d.z, SZ); if (d.axis === 'z') { d.axis = 'x'; d.sIn = -d.sIn; } else { d.axis = 'z'; d.b = d.b ? 0 : 1; } });
  o.furniture.forEach(f => { pt(f); f.cells = f.cells.map(([x, y, z]) => { const [a, c] = rotCell(x, z, SZ); return [a, y, c]; }); });
  o.decor.forEach(d => { pt(d); if (d.cells) d.cells = d.cells.map(([x, z]) => rotCell(x, z, SZ)); });
  for (const k of ['signs', 'cars', 'items', 'letters', 'markers']) o[k].forEach(pt);
  o.crates = t.crates.map(([x, y, z]) => { const [a, c] = rotCell(x, z, SZ); return [a, y, c]; });
  o.wear = (t.wear || []).map(([x, y, z, v]) => { const [a, c] = rotCell(x, z, SZ); return [a, y, c, v]; });
  // block states: turn index 0 n, 1 w, 2 s, 3 e; a template turn sends n to e, so the index goes 0 -> 3 -> 2 -> 1
  o.states = (t.states || []).map(([x, y, z, v]) => { const [a, c] = rotCell(x, z, SZ); return [a, y, c, (v & ~3) | (((v & 3) + 3) % 4)]; });
  o.connections.forEach(c => { const [x, z] = rotPoint(c.x, c.z, SZ); c.x = x; c.z = z; c.dir = rotDir(c.dir); });
  o.children.forEach(c => { const cs = c.size; // child box: at = min corner, size already includes the child's own rotation
    const [x0, z0] = rotPoint(c.at[0], c.at[2] + cs[2], SZ); c.at = [x0, c.at[1], z0]; c.size = [cs[2], cs[1], cs[0]]; c.rot = ((c.rot || 0) + 1) % 4; });
  return o;
}
function mirror1(t) {
  const [SX, SY, SZ] = t.size, o = clone(t), src = decodeBlocks(t.blocks, SX * SY * SZ), dst = new Uint16Array(src.length);
  for (let y = 0; y < SY; y++) for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) dst[(y * SZ + z) * SX + (SX - 1 - x)] = src[(y * SZ + z) * SX + x];
  o.blocks = encodeBlocks(dst);
  o.groundLayers = t.groundLayers.map(([x, z, ...v]) => [SX - 1 - x, z, ...v]);
  const pt = q => { q.x = r6(SX - q.x); if (q.ry !== undefined) q.ry = normA(PI - q.ry); return q; };
  o.doors.forEach(d => { d.x = SX - 1 - d.x; if (d.axis === 'z') d.b = d.b ? 0 : 1; else d.sIn = -d.sIn; });
  o.furniture.forEach(f => { pt(f); f.cells = f.cells.map(([x, y, z]) => [SX - 1 - x, y, z]); });
  o.decor.forEach(d => { pt(d); if (d.cells) d.cells = d.cells.map(([x, z]) => [SX - 1 - x, z]); });
  for (const k of ['signs', 'cars', 'items', 'letters', 'markers']) o[k].forEach(pt);
  o.crates = t.crates.map(([x, y, z]) => [SX - 1 - x, y, z]);
  o.wear = (t.wear || []).map(([x, y, z, v]) => [SX - 1 - x, y, z, v]);
  o.states = (t.states || []).map(([x, y, z, v]) => [SX - 1 - x, y, z, (v & ~3) | ((4 - (v & 3)) % 4)]);
  o.connections.forEach(c => { c.x = r6(SX - c.x); c.dir = mirDir(c.dir); });
  o.children.forEach(c => { c.at = [SX - c.at[0] - c.size[0], c.at[1], c.at[2]]; c.mirror = !c.mirror; c.rot = (4 - (c.rot || 0)) % 4; });
  return o;
}
// mirror first (if asked), then rotate r quarter turns
export function transform(t, rot = 0, mirror = false) { let o = mirror ? mirror1(t) : clone(t); for (let i = 0; i < ((rot % 4) + 4) % 4; i++) o = rot1(o); return o; }

// ---- nesting: children are other templates placed inside this one ----
// lib(id, version) returns the child template. flatten() bakes every child in, so the result has no children.
export function flatten(t, lib, depth = 0) {
  if (!t.children || !t.children.length) return clone(t);
  if (depth > 12) throw new Error('templates nested too deep (loop?)');
  let o = clone(t); const kids = o.children; o.children = [];
  for (const c of kids) { const ct = lib(c.template, c.version); if (!ct) throw new Error(`missing child template ${c.template}`);
    const placed = transform(flatten(ct, lib, depth + 1), c.rot || 0, !!c.mirror); o = merge(o, placed, c.at, { air: c.air || 'keep', prefix: c.id || c.template }); }
  return o;
}
// copy template s into t with its min corner at local position at. air: 'keep' leaves t's blocks where s has air.
export function merge(t, s, at, opt = {}) {
  const o = clone(t), [SX, SY, SZ] = o.size, [ax, ay, az] = at, dst = decodeBlocks(o.blocks, SX * SY * SZ), src = decodeBlocks(s.blocks, s.size[0] * s.size[1] * s.size[2]);
  const map = s.palette.map(n => { let i = o.palette.indexOf(n); if (i < 0) { o.palette.push(n); i = o.palette.length - 1; } return i; });
  const keepAir = (opt.air || 'keep') === 'keep';
  for (let y = 0; y < s.size[1]; y++) for (let z = 0; z < s.size[2]; z++) for (let x = 0; x < s.size[0]; x++) { const v = src[(y * s.size[2] + z) * s.size[0] + x], n = s.palette[v];
    if (n === 'void' || (keepAir && n === 'air')) continue; const X = x + ax, Y = y + ay, Z = z + az; if (X < 0 || Y < 0 || Z < 0 || X >= SX || Y >= SY || Z >= SZ) continue; dst[(Y * SZ + Z) * SX + X] = map[v]; }
  o.blocks = encodeBlocks(dst);
  const pre = opt.prefix ? opt.prefix + '/' : '', id = q => { if (q.id) q.id = pre + q.id; return q; };
  const mv = q => { q.x = r6(q.x + ax); if (q.y !== undefined) q.y = r6(q.y + ay); q.z = r6(q.z + az); return id(q); };
  const base = o.doors.length;
  for (const d of s.doors) { const n = mv(clone(d)); if (n.pair !== undefined) n.pair += base; o.doors.push(n); }
  for (const f of s.furniture) { const n = mv(clone(f)); n.cells = n.cells.map(([x, y, z]) => [x + ax, y + ay, z + az]); o.furniture.push(n); }
  for (const d of s.decor) { const n = mv(clone(d)); if (n.cells) n.cells = n.cells.map(([x, z]) => [x + ax, z + az]); o.decor.push(n); }
  for (const k of ['signs', 'cars', 'items', 'letters', 'markers', 'connections']) for (const q of s[k] || []) o[k].push(mv(clone(q)));
  for (const [x, y, z] of s.crates) o.crates.push([x + ax, y + ay, z + az]);
  for (const k of ['wear', 'states']) if (s[k] && s[k].length) { const key = (x, y, z) => x + ',' + y + ',' + z, M = new Map((o[k] || []).map(w => [key(w[0], w[1], w[2]), w]));
    for (const [x, y, z, v] of s[k]) { const X = x + ax, Y = y + ay, Z = z + az; if (X < 0 || Y < 0 || Z < 0 || X >= SX || Y >= SY || Z >= SZ) continue; M.set(key(X, Y, Z), [X, Y, Z, v]); } o[k] = [...M.values()]; }
  if (s.ground !== null && s.ground !== undefined) for (const [x, z, ...v] of s.groundLayers) o.groundLayers.push([x + ax, z + az, ...v]);
  return o;
}

// ---- checks ----
export function validate(t, known = {}) {
  const errs = [], warn = [];
  if (t.format !== FORMAT) errs.push('not a Dead Frontier template'); if (t.fv > FV) errs.push(`made by a newer game (format ${t.fv})`);
  if (!t.id || !/^[a-z0-9_\-.]+$/.test(t.id)) errs.push('template id must be lowercase letters, digits, _ - .');
  const [SX, SY, SZ] = t.size || []; if (!(SX > 0 && SY > 0 && SZ > 0)) errs.push('size missing');
  try { decodeBlocks(t.blocks, SX * SY * SZ); } catch (e) { errs.push(e.message); }
  if (known.blocks) for (const n of t.palette) if (n !== 'void' && !known.blocks.has(n)) errs.push(`unknown block "${n}"`);
  if (known.furniture) for (const f of t.furniture) if (!known.furniture.has(f.type)) warn.push(`unknown furniture "${f.type}"`);
  const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x <= SX && y <= SY && z <= SZ;
  for (const k of ['doors', 'furniture', 'decor', 'items', 'letters', 'markers', 'connections']) for (const q of t[k] || []) if (!inside(q.x, q.y ?? 0, q.z)) warn.push(`${k} entry outside the template box`);
  const ids = new Set(); for (const k of ['doors', 'furniture', 'letters', 'markers', 'connections']) for (const q of t[k] || []) if (q.id) { if (ids.has(q.id)) errs.push(`duplicate id "${q.id}"`); ids.add(q.id); }
  for (const c of t.children || []) if (!c.template || !c.at || !c.size) errs.push('child entry needs template, at and size');
  return { ok: !errs.length, errs, warn };
}

// canonical form for comparing two templates (sorted object lists, decoded blocks as names)
export function canonical(t) {
  const [SX, SY, SZ] = t.size, b = decodeBlocks(t.blocks, SX * SY * SZ), names = Array.from(b, v => t.palette[v]);
  const R = v => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v, rr = q => JSON.stringify(Object.keys(q).filter(k => k !== 'g' && k !== 'sd').sort().map(k => [k, Array.isArray(q[k]) ? JSON.stringify(q[k]) : R(k === 'ry' ? normA(q[k]) : q[k])]));
  const list = k => (t[k] || []).map(rr).sort();
  return JSON.stringify({ size: t.size, names, gl: t.groundLayers.map(a => a.join(',')).sort(), doors: (t.doors || []).map(d => { const q = { ...d }; delete q.pair; return rr(q); }).sort(),
    furniture: list('furniture'), decor: list('decor'), signs: list('signs'), cars: list('cars'), items: list('items'), letters: list('letters'), crates: t.crates.map(a => a.join(',')).sort(), wear: (t.wear || []).map(a => a.join(',')).sort(), states: (t.states || []).map(a => a.join(',')).sort(), markers: list('markers'), connections: list('connections') });
}

export function stats(t) { return { size: t.size.join(' x '), blocks: t.palette.length, doors: t.doors.length, furniture: t.furniture.length, decor: t.decor.length, items: t.items.length, markers: t.markers.length, children: t.children.length }; }
