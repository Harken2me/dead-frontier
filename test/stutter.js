// Forest stutter check: main-thread time of the forest streaming step while walking through the woods, of each axe stroke on a
// forest tree, and of decor builds. Headless GL is slow, so only JS time is measured (not frame time).
const R = {}; const ok = (k, v) => { R[k] = v; console.log('STEP ' + k + ' ' + JSON.stringify(v)); }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
await wait(1500); await ev(() => sessionStorage.setItem('df_boot_gen', 'foothills_test')); await p.reload();
await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 }); await wait(1500);
await p.click('#play'); await wait(500); await p.fill('#wName', 'Stutter'); await p.selectOption('#wGen', 'foothills_test'); await p.click('#wCreate'); await wait(4000);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) { await p.click('#ccGo'); await wait(3000); }
await ev(async () => { const D = await import('/js/world/decor.js'); const { state } = await import('/js/core/state.js'); state.enemies = false; window.__dv = []; });
const spot = await ev(() => { const W = __wd.Wd, ts = W.decor.filter(o => o.forest && o.v === 0 && /oak|maple|hickory/.test(o.type)); let best = null, bn = 0; for (let k = 0; k < ts.length; k += 5) { const o = ts[k]; let n = 0; for (const q of W.decor) if (q.forest && Math.hypot(q.x - o.x, q.z - o.z) < 25) n++; if (n > bn) { bn = n; best = o; } } return [best.x, best.y, best.z, bn]; });
ok('spot', spot);
// settle at the start, then walk 90 m east, one metre per step
await ev(s => __dbg.tp(s[0] - 45, s[1] + 1.7, s[2] + 2.5, -Math.PI / 2, 0), spot); for (let k = 0; k < 30; k++) { await wait(1000); if (k > 4 && (await ev(async () => (await import('/js/world/forest.js')).forestStats().pending)) === 0) break; }
await ev(async () => { const F = await import('/js/world/forest.js'); Object.assign(F.forestPerf, { max: 0, slow: 0, n: 0 }); });
const cdp = await p.context().newCDPSession(p); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
const walk = []; if (!process.env.NOWALK) for (let k = 0; k < 90; k += 1) { await ev(([s, k]) => __dbg.tp(s[0] - 45 + k, s[1] + 1.7, s[2] + 2.5, -Math.PI / 2, 0), [spot, k]); await wait(120); }
const prof = async tag => { const { profile } = await cdp.send('Profiler.stop'); const self = new Map(), byId = new Map(profile.nodes.map(n => [n.id, n])); const dt = profile.timeDeltas; const cnt = new Map(); for (let i = 0; i < profile.samples.length; i++) cnt.set(profile.samples[i], (cnt.get(profile.samples[i]) || 0) + (dt[i] || 0)); for (const [id, us] of cnt) { const n = byId.get(id), k = n.callFrame.functionName + ' ' + n.callFrame.url.split('/').pop() + ':' + n.callFrame.lineNumber; self.set(k, (self.get(k) || 0) + us); } ok('prof_' + tag, [...self].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => k + ' ' + Math.round(v / 1000))); };
await prof('walk'); await wait(3000); ok('walk', await ev(async () => (await import('/js/world/forest.js')).forestPerf));
// hit the tree: stand south of it, swing 12 times (the hook directly, timing each stroke)
await cdp.send('Profiler.start');
const hits = await ev(async s => { const I = await import('/js/game/interact.js'), { state, hooks } = await import('/js/core/state.js'); __dbg.give('fireaxe', 1); __dbg.sel(__dbg.slots.findIndex(q => q && q.k === 'fireaxe'));
  const o = __wd.Wd.decor.find(q => q.forest && Math.hypot(q.x - s[0], q.z - s[2]) < .01); const out = [];
  for (let k = 0; k < 12; k++) { __dbg.tp(o.x, o.y + 1.6, o.z + .9, [-.15, 0, .15][k % 3], -.35); await new Promise(r => requestAnimationFrame(r)); I.aim(); state.atkCD = 0; const t0 = performance.now(); hooks.treeHit('fireaxe', .1, true, I.eyeV, I.dirV); out.push(Math.round(performance.now() - t0)); await new Promise(r => setTimeout(r, 400)); if (o.fell) break; }
  const FP = (await import('/js/game/felling.js')).fellPerf; return { ms: out, cut: (o.cut || []).length, fell: !!o.fell, parts: FP }; }, spot);
ok('hits', hits); await prof('hits');
ok('errors', errs);
