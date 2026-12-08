// Hospital scenes part 3d: infected on upper floors. A two-storey block with a stair run: an infected downstairs finds the stairs and comes up;
// one spawned upstairs stays up there; a roof reached only by ladder keeps them out.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Floors'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
ok('built', await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; const box = (a, b, id) => { S.mat = { main: id, floor: id, ceil: id }; S.a = a; S.b = b; __bt.fill(); };
  box([2, G, 2], [29, G, 29], B.concrete); __dbg.t = 12 * 60;
  box([4, G + 1, 4], [4, G + 6, 20], B.brick || B.concrete); box([20, G + 1, 4], [20, G + 6, 20], B.brick || B.concrete); box([4, G + 1, 4], [20, G + 6, 4], B.brick || B.concrete); box([4, G + 1, 20], [20, G + 6, 20], B.brick || B.concrete);
  box([10, G + 1, 20], [11, G + 2, 20], 0); // a way in on the ground floor
  box([5, G + 3, 5], [19, G + 3, 19], B.concrete); box([6, G + 3, 12], [6, G + 3, 16], 0); // upper floor with a stairwell hole
  for (const [y, z] of [[G + 1, 15], [G + 2, 14], [G + 3, 13]]) { box([6, y, z], [6, y, z], B.concreteStair); W.setState(6, y, z, 0); }
  return [W.get(6, G + 1, 15), W.get(6, G + 3, 13), W.get(6, G + 3, 12)]; }, G));
// markers: wake upstairs, one infected downstairs outside, one upstairs far corner
await ev(G => { const M = __wd.Wd.markers; M.push({ id: 'player_spawn_1', kind: 'player_spawn', x: 16.5, y: G + 4, z: 7.5, ry: 0 }, { id: 'infected_1', kind: 'infected', x: 14.5, y: G + 1, z: 12.5, ry: 0, n: 1, zt: 'walker', outfit: 'patient' }, { id: 'infected_2', kind: 'infected', x: 17.5, y: G + 4, z: 17.5, ry: 0, n: 1, zt: 'walker', outfit: 'nurse' }); }, G);
ok('dbg', await ev(async G => { const Z = await import('/js/game/zpath.js'); const st = (x, y, z) => Z.standable(x, y, z); return [st(14, G + 1, 12), st(7, G + 1, 15), st(6, G + 1, 15), st(6, G + 2, 14), st(6, G + 3, 13), st(5, G + 4, 13), st(16, G + 4, 7), JSON.stringify(Z.findPath(14, G + 1, 12, 16, G + 4, 7))]; }, G));
await ev(() => __bt.startPlaytest()); await wait(2500);
ok('start', await ev(() => [__dbg.P.pos.toArray().map(v => +v.toFixed(1)), __dbg.zombies ? 0 : 0]));
const zs = () => ev(() => (window.__zs = window.__zs || null, __bt.zombies ? __bt.zombies() : null));
const zinfo = () => ev(() => { const Z = __bt.zlist(); return Z.map(z => [z.of, +z.pos.x.toFixed(1), +z.pos.y.toFixed(1), +z.pos.z.toFixed(1), z.state, z.path ? z.path.length : -1]); });
ok('t0', await zinfo());
await ev(G => { __dbg.P.hp = 100000; for (const z of __bt.zlist()) z.speed = 5; }, G);
for (let i = 1; i <= 6; i++) { await wait(10000); ok('t' + i * 10, await zinfo()); await ev(() => { __dbg.P.hp = 100000; }); }
await ev(G => { __wd.state.fly = false; __dbg.tp(9, G + 4, 9, -2.4, -.3); }, G); await wait(1200); await p.screenshot({ path: '/tmp/wt/zf_up.png' });
ok('errors', errs.slice(0, 5));
console.log('ZFLOOR ' + JSON.stringify(R));
