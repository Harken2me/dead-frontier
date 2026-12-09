// Phase B3: modular trees. A lineup of every species in three ages plus the damage states on a studio plot, shot at midday
// and in the evening; then the foothills region with the new trees (forest, pine wood, riverside willows, burned stand).
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Trees'); await p.click('#spPre button[data-k="large"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
ok('lineup', await ev(async G => { const W = __wd.Wd, T = await import('/js/world/trees.js'), M = await import('/js/world/manifest.js'); let n = 0; const t0 = performance.now();
  const sps = ['oak', 'maple', 'hickory', 'birch', 'willow', 'pine', 'dead'];
  sps.forEach((sp, i) => ['young', 'mature', 'old'].forEach((size, j) => { T.growTree(sp, 14 + i * 16, G, 30 + j * 24, M.rng(7, i, j), { size }); n++; }));
  ['snapped', 'leaning', 'burned', 'fallen'].forEach((dmg, i) => { T.growTree(['oak', 'maple', 'oak', 'hickory'][i], 20 + i * 20, G, 120, M.rng(9, i), { dmg, la: 0 }); n++; });
  return { trees: n, ms: Math.round(performance.now() - t0), blocks: W.DEF.length }; }, G));
await ev(async () => { (await import('/js/core/render.js')).rebuildLoaded(); }); await wait(8000);
const shot = async (n, x, y, z, yaw, pit) => { await ev(([G, x, y, z, yaw, pit]) => __dbg.tp(x, G + y, z, yaw, pit), [G, x, y, z, yaw, pit]); await wait(3500); await p.screenshot({ path: '/tmp/wt/b3_' + n + '.png' }); };
await ev(async () => { const { state } = await import('/js/core/state.js'); state.fly = true; __dbg.t = 11 * 60; });
const sps = ['oak', 'maple', 'hickory', 'birch', 'willow', 'pine', 'dead'];
for (let i = 0; i < 7; i++) await shot(sps[i] + '_mature', 14 + i * 16 + .5, 4, 54 + 14, 0, .12);
await shot('oak_old', 14.5, 5, 78 + 22, 0, .14); await shot('pine_old', 14 + 5 * 16 + .5, 5, 78 + 22, 0, .2); await shot('young_row', 60, 2.5, 30 + 12, -.3, .05);
for (let i = 0; i < 4; i++) await shot(['snapped', 'leaning', 'burned', 'fallen'][i], 20 + i * 20 + 7, 4, 120 + 10, .6, -.15);
await ev(() => { __dbg.t = 18 * 60 + 50; }); await shot('evening', 14 + 16 + .5, 2, 54 + 14, 0, .15);
ok('errors', errs.slice(0, 5)); console.log('B3 ' + JSON.stringify(R));
