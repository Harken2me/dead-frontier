import * as T from '/home/user/game/js/world/template.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
function mk(id, SX, SY, SZ, seed) { const t = T.blank({ id }); t.size = [SX, SY, SZ]; t.ground = 0; t.palette = ['air', 'brick', 'planks', 'glass'];
  const a = new Uint16Array(SX * SY * SZ); let s = seed; for (let i = 0; i < a.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; a[i] = s % 7 < 3 ? s % 4 : 0; } t.blocks = T.encodeBlocks(a);
  t.groundLayers = [[1, 2, 3, -1, 5]];
  t.doors = [{ id: 'd1', x: 0, y: 1, z: 2, axis: 'x', b: 0, sIn: 1, style: 'wood', state: 'closed', num: 0 }, { x: 3, y: 1, z: 0, axis: 'z', b: 1, sIn: -1, style: 'glass', state: 'open', num: 0, pair: 0 }];
  t.furniture = [{ id: 'bed1', type: 'couch', cells: [[1, 1, 1], [2, 1, 1]], x: 2, y: 1, z: 1.5, ry: 0.3, cond: 2 }];
  t.decor = [{ type: 'bed', x: 1, y: 1, z: 3, ry: Math.PI / 2, cells: [[1, 3], [2, 3]] }, { type: 'rug', x: 1.25, y: 1, z: .75, ry: 1, w: 2, d: 3 }];
  t.items = [{ k: 'beans', n: 1, x: .4, y: 1, z: .9, ry: 2 }]; t.markers = [{ id: 'spawn', kind: 'player_spawn', x: 1.5, y: 1, z: 2.5, ry: 0 }];
  t.connections = [{ id: 'front', kind: 'entrance', x: 0, y: 1, z: 2.5, dir: 'w' }]; t.crates = [[3, 1, 3]]; t.letters = [{ x: 1, y: 2, z: 1, title: 'a', text: 'b' }]; t.wear = [[0, 1, 0, 4], [2, 0, 3, 2 + 8 * 5]]; t.states = [[1, 0, 0, 0], [3, 2, 1, 1 | 4]]; return t; }
const p = mk('room', 5, 3, 4, 7);
const C = T.canonical;
ok(C(T.transform(p, 4)) === C(p), 'four turns = identity');
ok(C(T.transform(T.transform(p, 0, true), 0, true)) === C(p), 'mirror twice = identity');
ok(C(T.transform(T.transform(p, 1), 3)) === C(p), 'turn 1 then 3 = identity');
// mirror then rotate 1 == rotate 3 then mirror
ok(C(T.transform(p, 1, true)) === C(T.transform(T.transform(p, 3), 0, true)), 'M R = R^-1 M relation');
ok(C(T.transform(p, 1)) !== C(p), 'a turn changes it');
ok(T.validate(p).ok, 'validates: ' + JSON.stringify(T.validate(p)));
// nesting: parent with a rotated, mirrored child; flatten after transform == transform after flatten
const child = mk('child', 3, 2, 2, 3); child.id = 'child';
const par = mk('parent', 9, 4, 8, 11); par.children = [{ template: 'child', version: 1, at: [2, 1, 3], size: [2, 2, 3], rot: 1, mirror: true, id: 'c1' }];
const lib = id => id === 'child' ? child : null;
for (let r = 0; r < 4; r++) for (const m of [false, true]) ok(C(T.flatten(T.transform(par, r, m), lib)) === C(T.transform(T.flatten(par, lib), r, m)), `nested child consistent under rot ${r} mirror ${m}`);
const f = T.flatten(par, lib); ok(f.furniture.some(q => q.id === 'c1/bed1'), 'child ids get the child prefix');
ok(T.encodeBlocks([1,1,1,2]).join() === '3,1,1,2', 'rle');

// wear layer cells move with their blocks
{ const r = T.transform(p, 1); const [SX, , SZ] = p.size; ok(JSON.stringify(r.wear.find(w => w[3] === 4)) === JSON.stringify([SZ - 1 - 0, 1, 0, 4]), 'wear cell follows a turn');
  const m = T.transform(p, 0, true); ok(m.wear.some(w => w[0] === SX - 1 && w[2] === 0 && w[3] === 4), 'wear cell follows a mirror');
  const big = T.blank({ id: 'big' }); big.size = [10, 4, 10]; big.blocks = T.encodeBlocks(new Uint16Array(400)); const mg = T.merge(big, p, [3, 0, 2]); ok(mg.wear.some(w => w[0] === 3 && w[2] === 2 && w[3] === 4), 'wear merges at the offset'); }

// block states (stairs) turn with the template: north-facing stair becomes east-facing after one turn, mirror swaps west/east
{ const r = T.transform(p, 1); ok(r.states.find(w => w[1] === 0)[3] === 3, 'stair state turns n -> e');
  const m = T.transform(p, 0, true); ok(m.states.find(w => w[1] === 2)[3] === (3 | 4), 'mirror flips w -> e and keeps upside down'); }
