// Broken versions: every light at condition 1 (clean), 2 (worn), 3 (damaged), 4 (wrecked: no glow, no light); then props.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Broken'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
ok('built', await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; __dbg.t = 22 * 60;
  S.mat = { main: B.drywallCream, floor: B.terrazzo, ceil: B.concrete }; S.a = [2, G, 2]; S.b = [44, G + 4, 22]; __bt.room();
  const K = ['panel', 'tube', 'bulb', 'surgical', 'pendant', 'emergency', 'beacon', 'exit', 'sconce', 'worklight'], out = [];
  K.forEach((k, i) => { for (let c = 1; c <= 4; c++) { const M = __bt.LIGHT_KINDS ? __bt.LIGHT_KINDS[k] : null; const wall = ['emergency', 'beacon', 'exit', 'sconce'].includes(k), floor = k === 'worklight';
    const o = { type: 'light', kind: k, mode: 'on', x: 4.5 + i * 4, y: wall ? G + 2.5 : floor ? G + 1 : G + 4, z: wall ? 3 : 5 + c * 3.5, ry: 0, sd: 7 + c, cond: c }; if (wall) o.x += (c - 2.5) * .9;
    W.decor.push(o); __bt.decorVisual(o); out.push(o.dead ? 'D' : '.'); } });
  return out.join(''); }, G));
await ev(() => { __dbg.t = 13 * 60; });
for (const [i, k] of [[0, 'panel'], [1, 'tube'], [2, 'bulb'], [3, 'surgical'], [4, 'pendant'], [9, 'worklight']]) {
  await ev(([G, i, k]) => { for (const o of __wd.Wd.decor) if (o.type === 'light' && o.g) o.g.visible = o.kind === k || ['emergency', 'beacon', 'exit', 'sconce'].includes(o.kind); __dbg.tp(4.5 + i * 4 + 4.5, G + (k === 'worklight' ? 1.6 : 2.3), 13.7, Math.PI / 2, k === 'worklight' ? -.2 : .3); }, [G, i, k]); await wait(1800); await p.screenshot({ path: `/tmp/wt/br_${k}.png` }); }
await ev(() => { for (const o of __wd.Wd.decor) if (o.g) o.g.visible = true; });
await ev(G => __dbg.tp(30, G + 1.8, 8, 0, .15), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/br_wall.png' });
await ev(G => { __dbg.t = 22 * 60; __dbg.tp(30, G + 1.8, 8, 0, .15); }, G); await wait(2000); await p.screenshot({ path: '/tmp/wt/br_wall_n.png' });
ok('props', await ev(G => { const W = __wd.Wd, out = []; __dbg.t = 13 * 60;
  const S = __bt.SEL, B = W.B; S.mat = { main: B.drywallGreen, floor: B.vinylWhite, ceil: B.concrete }; S.a = [2, G, 26]; S.b = [44, G + 4, 40]; __bt.room();
  const T = [['hclock', 'wall', 2.2], ['poster', 'wall', 1.3], ['towelpaper', 'wall', 1.2], ['switchplate', 'wall', 1.2], ['scrubsink', 'wall', 1], ['pscreen', 'floor'], ['desklamp', 'floor'], ['cplanter', 'floor'], ['pcmonitor', 'floor'], ['vitals', 'floor']];
  T.forEach(([t, m, h], i) => { for (let c = 1; c <= 4; c++) { const o = m === 'wall' ? { type: t, x: 4 + i * 4 + c * .85, y: G + h, z: 27.004 + (t === 'scrubsink' ? 11 / 32 : t === 'towelpaper' ? 5 / 32 : 1 / 32), ry: 0, v: 0, sd: 5, cond: c } : { type: t, x: 4 + (i - 5) * 7 + c * 1.6, y: G + 1, z: 33, ry: 0, v: 0, sd: 5, cond: c };
    try { W.decor.push(o); __bt.decorVisual(o); out.push(o.g ? 1 : t); } catch (e) { out.push(t + ':' + e.message); } } });
  return out.filter(x => x !== 1); }, G));
for (const [x, n] of [[8, 'a'], [20, 'b']]) { await ev(([G, x]) => __dbg.tp(x, G + 1.6, 31.5, 0, 0), [G, x]); await wait(1800); await p.screenshot({ path: `/tmp/wt/brp_wall_${n}.png` }); }
for (const [x, n] of [[8, 'a'], [22, 'b'], [36, 'c']]) { await ev(([G, x]) => __dbg.tp(x, G + 1.9, 37.5, 0, -.35), [G, x]); await wait(1800); await p.screenshot({ path: `/tmp/wt/brp_floor_${n}.png` }); }
ok('errors', errs.slice(0, 5));
console.log('BROKEN ' + JSON.stringify(R));
