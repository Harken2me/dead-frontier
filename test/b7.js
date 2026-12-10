// Phase B7: the distant landscape on the large foothills map. Boots it, creates a world, checks the far rings fill, then takes
// view shots: from the highest ridge over the valley, along the river, toward the highway bridge, over farm fields, a low valley view
// in the morning mist (6:30 and 8:00) and a 10:00 one, plus an aerial. QUICK=1 skips shots, ONLY=a,b picks shots, PRE= name prefix.
// Shots in /tmp/wt/b7_*.png.
const R = {}; const ok = (k, v) => { R[k] = v; console.log(k, JSON.stringify(v)); }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
const SIZE = process.env.SIZE || '4096', ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null, want = n => !ONLY || ONLY.includes(n), PRE = process.env.PRE || '';
await wait(1000); await ev(([s, seed]) => { sessionStorage.setItem('df_boot_gen', 'foothills'); sessionStorage.setItem('df_boot_size', s); if (seed) sessionStorage.setItem('df_boot_seed', seed); }, [SIZE, process.env.SEED || '']); await p.reload();
await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 });
await p.click('#play'); await wait(500); await p.fill('#wName', 'B7' + (Date.now() % 1000)); await p.selectOption('#wGen', SIZE === '2048' ? 'foothills_s' : 'foothills'); await p.click('#wCreate'); await wait(2500);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) { await p.click('#ccGo'); }
await p.waitForFunction(() => window.__wd && __wd.state.playing, null, { timeout: 300000 });
const I = await ev(async () => { const F = await import('/js/world/foothills.js'), M = F.M, net = M.net, W = __wd.Wd; let hi = [0, 0, -1];
  for (let x = 200; x < W.W - 200; x += 32) for (let z = 200; z < W.D - 200; z += 32) { const h = M.hC(x, z); if (h > hi[2] && M.rivDAt(x, z) > 300) hi = [x, z, h]; }
  let riv = null; for (let x = 300; x < W.W - 300 && !riv; x += 16) for (let z = 300; z < W.D - 300; z += 16) if (M.rivDAt(x, z) < 3) { riv = [x, z]; break; }
  const H = net.H, sp = H.spans[0], q = sp ? net.pointAt(H, (sp[0] + sp[1]) / 2) : null, fm = M.farms[0];
  return { spawn: M.spawn, hi, riv, bridge: q ? [Math.round(q.x), Math.round(q.z)] : null, farm: fm ? [Math.round((fm.x0 + fm.x1) / 2), Math.round((fm.z0 + fm.z1) / 2)] : null, WL: W.GY }; });
ok('plan', I);
const goTo = async (x, z, tx, tz, up = 3, pitch = -.1, t = 10 * 60) => { await ev(async ([x, z, tx, tz, up, pitch, t, w]) => { x = Math.max(20, Math.min(__wd.Wd.W - 20, x)); z = Math.max(20, Math.min(__wd.Wd.D - 20, z)); const { state } = await import('/js/core/state.js'); state.fly = true; state.weatherLock = w; __dbg.t = t;
    const W = __wd.Wd, F = await import('/js/world/foothills.js'); const top = Math.ceil(F.M.hC(x, z)); __dbg.tp(x, Math.max(top, W.GY) + up, z, Math.atan2(-(tx - x), -(tz - z)), pitch); }, [x, z, tx, tz, up, pitch, t, process.env.W || 'clear']);
  for (let i = 0; i < 20; i++) { await wait(1000); const left = await ev(async () => { const Rr = await import('/js/core/render.js'), F = await import('/js/world/farland.js'); return Rr.streamChunks(__dbg.P.pos.x, __dbg.P.pos.z, 4) + F.dbgRings().filter(r => r.on && r.pend).length; }); if (!left && i > 3) break; } };
const shot = async (name, ...a) => { if (!want(name)) return; await goTo(...a); await wait(1500); await p.screenshot({ path: '/tmp/wt/b7_' + PRE + name + '.png' }); };
await goTo(I.spawn[0] + .5, I.spawn[1] + .5, I.spawn[0] + .5, I.spawn[1] + 60, 1.6);
ok('rings', await ev(async () => { const F = await import('/js/world/farland.js'); return [F.farDist(), F.dbgRings(), F.farStats, F.farRoadStats]; }));
if (!process.env.QUICK) {
  const [hx, hz] = I.hi;
  await shot('ridge', hx, hz, I.riv ? I.riv[0] : 2048, I.riv ? I.riv[1] : 2048, 30, -.08);
  await shot('ridge2', hx, hz, 4096 - hx, 4096 - hz, 1.6, 0);
  if (I.bridge) await shot('bridge', I.bridge[0] - 260, I.bridge[1] - 180, I.bridge[0], I.bridge[1], 45, -.1);
  if (I.farm) await shot('farm', I.farm[0] + 150, I.farm[1] + 150, I.farm[0], I.farm[1], 45, -.14);
  await shot('valley', I.spawn[0] + .5, I.spawn[1] + .5, I.hi[0], I.hi[1], 1.6, 0);
  await shot('mist630', I.spawn[0] + .5, I.spawn[1] + .5, I.hi[0], I.hi[1], 1.6, 0, 6.5 * 60);
  await shot('mist800', I.spawn[0] + .5, I.spawn[1] + .5, I.hi[0], I.hi[1], 1.6, 0, 8 * 60);
  await shot('ridgemist', hx, hz, I.riv ? I.riv[0] : 2048, I.riv ? I.riv[1] : 2048, 30, -.08, 6.5 * 60);
  await shot('aerial', I.spawn[0] - 300, I.spawn[1] - 300, I.spawn[0] + 400, I.spawn[1] + 400, 120, -.25);
}
ok('perf', await ev(async () => { const Rr = await import('/js/core/render.js'); const t = []; let last = performance.now(); for (let i = 0; i < 30; i++) { await new Promise(r => requestAnimationFrame(r)); const n = performance.now(); t.push(n - last); last = n; } t.sort((a, b) => a - b); return { med: +t[15].toFixed(1), heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1 }; }));
console.log('ERRS', JSON.stringify(errs.slice(0, 10)));
