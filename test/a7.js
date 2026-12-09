// Phase A7: Riverside as the template riverside_dev. Built from the template it must match Classic Riverside v11
// (blocks, ground layers, doors, furniture, decor, signs, cars, items, loot, wear, states, spawns, poles), and a world
// made with it plays, saves and reloads on its own generator.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(3500);
ok('same', await ev(async () => { const W = __wd.Wd, M = await import('/js/world/manifest.js');
  const sig = () => { W.ensureIds(); const f = M.fnv, r4 = v => Math.round(v * 1e4); return { hash: M.worldHash(), layers: f(Array.from(W.ovl).join() + '|' + Array.from(W.dec).join() + '|' + Array.from(W.crack).join()),
    counts: [W.doors.length, W.furniture.length, W.decor.length, W.signs.length, W.cars.length, W.witems.length, W.letters.length, W.poles.length, W.loot.size, W.wear.size, W.bst.size],
    decor: f(JSON.stringify(W.decor.map(o => [o.type, r4(o.x), r4(o.y), r4(o.z), o.sd ?? ((o.x * 7 + o.z * 13) | 0)]))), signs: f(JSON.stringify(W.signs.map(o => [o.x, o.y, o.z, o.t || o.text]))), cars: f(JSON.stringify(W.cars.map(o => [o.x, o.z, o.ry]))),
    items: f(JSON.stringify(W.witems.map(o => [o.k, o.n]))), itemPos: W.witems.map(o => [o.x, o.y, o.z, o.ry || 0]), spawns: JSON.stringify([W.spawns.player, W.spawns.note]), poles: f(JSON.stringify(W.poles)) }; };
  await M.runGenerator({ gen: 'classic_riverside', seed: 0 }); const a = sig(); await M.runGenerator({ gen: 'riverside_dev', seed: 0 }); const b = sig();
  const near = (p, q) => p.length === q.length && p.every((v, i) => v.every((x, j) => Math.abs(x - q[i][j]) < 1e-3)); const diff = Object.keys(a).filter(k => k === 'itemPos' ? !near(a[k], b[k]) : JSON.stringify(a[k]) !== JSON.stringify(b[k])); delete a.itemPos; return { diff, a: diff.length ? diff.map(k => [k, a[k], b[k]]) : a.counts }; }));
// create a world on the template: the page reloads with that generator and goes straight to the survivor creator
await p.reload(); await p.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 120000 }); await wait(3000);
await p.click('#play'); await wait(500); await p.fill('#wName', 'A7'); await p.selectOption('#wGen', 'riverside_dev'); await p.click('#wCreate');
await p.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 120000 }); await wait(2500);
ok('creator', await ev(() => document.getElementById('charOv').classList.contains('show')));
await p.click('#ccGo'); await wait(3500);
ok('playing', await ev(async () => { const { state } = await import('/js/core/state.js'); return [__dbg.cur()?.name, state.manifest.gen, __dbg.zombies.length, __wd.Wd.poles.length]; }));
await ev(() => { const W = __wd.Wd; W.set(50, W.GY + 3, 60, W.B.brick); }); await ev(() => __dbg.saveGame(true)); await wait(800);
// back on a Classic boot, continuing that world must switch the page back to the template generator
await p.reload(); await p.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 120000 }); await wait(3000);
ok('bootGen', await ev(async () => (await import('/js/core/state.js')).state.manifest.gen));
await p.click('#cont'); await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg && __dbg.cur && __dbg.cur(), null, { timeout: 120000 }).catch(() => {}); await wait(3500);
ok('continued', await ev(async () => { const { state } = await import('/js/core/state.js'), W = __wd.Wd; return [__dbg.cur()?.name, state.manifest.gen, W.get(50, W.GY + 3, 60) === W.B.brick]; }));
await p.screenshot({ path: '/tmp/wt/a7.png' });
ok('errors', errs.slice(0, 5)); console.log('A7 ' + JSON.stringify(R));
