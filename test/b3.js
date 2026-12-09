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
  const res = []; ['snapped', 'leaning', 'burned', 'fallen', 'rotten', 'broken'].forEach((dmg, i) => { res.push(T.growTree(['oak', 'maple', 'oak', 'hickory', 'oak', 'maple'][i], 20 + i * 14, G, 120, M.rng(9, i), { dmg, la: 0 })); n++; });
  // connectivity check: grow 300 random trees on a clear strip and count pieces that had to be removed
  let removed = 0, cells = 0; for (let k = 0; k < 140; k++) { const sp = sps[k % 7], size = ['young', 'mature', 'old'][k % 3], g = T.growTree(sp, 10 + (k % 14) * 16, G, 160 + Math.floor(k / 14) * 16, M.rng(11, k), { size, dmg: k % 11 === 0 ? 'leaning' : null }); removed += g.removed; cells += g.cells; }
  return { trees: n, ms: Math.round(performance.now() - t0), blocks: W.DEF.length, removed, cells }; }, G));
// every wood block of every tree must be face-connected to the ground: walk from wood touching the ground and look for leftovers
ok('floating', await ev(async G => { const { N18 } = await import('/js/world/trees.js'); const W = __wd.Wd, wood = id => id && !W.DEF[id].plant && (W.DEF[id].nat === 'tree' || W.DEF[id].nat === 'burn'); const seen = new Set(), q = [], all = [];
  for (let x = 0; x < W.W; x++) for (let z = 0; z < W.D; z++) for (let y = G + 1; y < G + 30; y++) if (wood(W.get(x, y, z))) { all.push([x, y, z]); if (y === G + 1) { seen.add(x + ',' + y + ',' + z); q.push([x, y, z]); } }
  while (q.length) { const [a, b, c] = q.pop(); for (const [dx, dy, dz] of N18) { const k = (a + dx) + ',' + (b + dy) + ',' + (c + dz); const v = W.get(a + dx, b + dy, c + dz); if ((dx !== 0) + (dy !== 0) + (dz !== 0) > 1 && !(W.DEF[v]?.conn && W.DEF[W.get(a, b, c)].conn)) continue; if (seen.has(k) || !(wood(v) || (b + dy > G && (v === W.B.dirt || v === W.B.mud)))) continue; /* a root plate's soil carries the roots on top of it */ seen.add(k); q.push([a + dx, b + dy, c + dz]); } }
  const lost = all.filter(([a, b, c]) => !seen.has(a + ',' + b + ',' + c)); return { wood: all.length, floating: lost.length, sample: lost.slice(0, 5) }; }, G));
await ev(async () => { (await import('/js/core/render.js')).rebuildLoaded(); }); await wait(8000);
const shot = async (n, x, y, z, yaw, pit) => { await ev(([G, x, y, z, yaw, pit]) => __dbg.tp(x, G + y, z, yaw, pit), [G, x, y, z, yaw, pit]); await wait(3500); await p.screenshot({ path: '/tmp/wt/b3_' + n + '.png' }); };
await ev(async () => { const { state } = await import('/js/core/state.js'); state.fly = true; __dbg.t = 11 * 60; });
const sps = ['oak', 'maple', 'hickory', 'birch', 'willow', 'pine', 'dead'];
for (let i = 0; i < 7; i++) await shot(sps[i] + '_mature', 14 + i * 16 + .5, 4, 54 + 14, 0, .12);
await shot('oak_old', 14.5, 5, 78 + 22, 0, .14); await shot('pine_old', 14 + 5 * 16 + .5, 5, 78 + 22, 0, .2); await shot('young_row', 60, 2.5, 30 + 12, -.3, .05);
for (let i = 0; i < 6; i++) await shot(['snapped', 'leaning', 'burned', 'fallen', 'rotten', 'broken'][i], 20 + i * 14 + 6, 4, 120 + 9, .6, -.2);
await ev(() => { __dbg.t = 18 * 60 + 50; }); await shot('evening', 14 + 16 + .5, 2, 54 + 14, 0, .15);
ok('errors', errs.slice(0, 5)); console.log('B3 ' + JSON.stringify(R));
