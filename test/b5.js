// Phase B5: the large foothills world (4 x 4 km, SIZE=2048 for small). Boots it, creates a world, checks the columns come from the
// worker (few built on the main thread), the far terrain rings fill, memory stays bounded on a long walk (columns and objects
// unloaded behind), save + reload keeps an edit and the seed, and takes shots. QUICK=1 skips shots. Shots in /tmp/wt/b5_*.png.
const R = {}; const ok = (k, v) => { R[k] = v; console.log(k, JSON.stringify(v)); }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400))); p.on('console', m => { if (m.type() === 'warning' && /terrain|far/i.test(m.text())) errs.push('WARN ' + m.text().slice(0, 300)); });
const SIZE = process.env.SIZE || '4096';
await wait(1000); await ev(([s, seed]) => { sessionStorage.setItem('df_boot_gen', 'foothills'); sessionStorage.setItem('df_boot_size', s); if (seed) sessionStorage.setItem('df_boot_seed', seed); }, [SIZE, process.env.SEED || '']); await p.reload();
const tb = Date.now(); await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 }); ok('bootMs', Date.now() - tb);
ok('boot', await ev(async () => { const { state, hooks } = await import('/js/core/state.js'), W = __wd.Wd; return [state.manifest.gen, state.manifest.size, state.manifest.seed, W.W, W.D, W.LAZY, hooks.fhInfo && hooks.fhInfo()]; }));
await p.click('#play'); await wait(500); await p.fill('#wName', 'B5' + (Date.now() % 1000)); await p.selectOption('#wGen', SIZE === '2048' ? 'foothills_s' : 'foothills'); await p.click('#wCreate'); await wait(2500);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) { await p.click('#ccGo'); }
const tl = Date.now(); await p.waitForFunction(() => window.__wd && __wd.state.playing, null, { timeout: 300000 }); ok('loadMs', Date.now() - tl);
const info = () => ev(async () => { const { hooks } = await import('/js/core/state.js'), Rr = await import('/js/core/render.js'), F = await import('/js/world/farland.js'), W = __wd.Wd;
  return { fh: hooks.fhInfo(), chunks: Rr.chunkStats().loaded, decor: W.decor.length, sections: W.sections.size, bst: W.bst.size, unloaded: W.unloaded.size, far: F.farStats, farDist: F.farDist(), heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1, pos: [__dbg.P.pos.x, __dbg.P.pos.y, __dbg.P.pos.z].map(v => +v.toFixed(1)) }; });
ok('start', await info());
ok('spawnGround', await ev(() => { const P = __dbg.P, W = __wd.Wd; const x = Math.floor(P.pos.x), z = Math.floor(P.pos.z); let y = Math.floor(P.pos.y); while (y > 0 && !W.solid(x, y, z)) y--; return [y, W.DEF[W.get(x, y, z)].name, P.pos.y.toFixed(2)]; }));
// an edit, then a save
const ed = await ev(() => { const P = __dbg.P, W = __wd.Wd, x = Math.floor(P.pos.x) + 3, z = Math.floor(P.pos.z) + 2; let y = 90; while (y > 0 && !W.solid(x, y, z)) y--; W.set(x, y + 1, z, W.B.brick); W.set(x, y + 2, z, W.B.brick); return [x, y + 1, z]; });
ok('edit', ed);
// long walk (teleport along a line, 40 m steps, 1.6 km) letting the world stream; memory and object counts must stay bounded
const walk = [];
for (let k = 1; k <= 40; k++) { await ev(([k]) => { const P = __dbg.P, W = __wd.Wd, x = Math.min(W.W - 40, P.pos.x + 40), z = P.pos.z; let y = 92; while (y > 0 && !W.solid(Math.floor(x), y, Math.floor(z))) y--; __dbg.tp(x, y + 1.2, z, P.yaw, 0); }, [k]); await wait(k % 8 === 0 ? 2500 : 700); if (k % 8 === 0) walk.push(await info()); }
ok('walk', walk.map(w => ({ pos: w.pos, heap: w.heapMB, loaded: w.fh.loaded, sync: w.fh.sync, worker: w.fh.worker, decor: w.decor, sections: w.sections, bst: w.bst, chunks: w.chunks, unloaded: w.unloaded, far: w.far.built })));
// back home: the edit is still there (its column was unloaded and rebuilt)
await ev(([x, y, z]) => __dbg.tp(x + .5, y + 3, z - 3.5, 0, 0), ed); await wait(3000);
ok('editKept', await ev(([x, y, z]) => [__wd.Wd.DEF[__wd.Wd.get(x, y, z)].name, __wd.Wd.DEF[__wd.Wd.get(x, y + 1, z)].name], ed));
ok('saved', await ev(async () => { await __dbg.save(); const s = __dbg.snap(); return { cd: Object.keys(s.cd).length, bs: s.bs.length, seed: s.mf.seed, size: s.mf.size, json: JSON.stringify(s).length }; }));
ok('errors', errs.slice(0, 5));
if (!process.env.QUICK) {
  const shot = async (name, x, z, tx, tz, up = 3, pitch = -.2, t = 11 * 60, wx = 'clear') => { await ev(async ([x, z, tx, tz, up, pitch, t, wx]) => { x = Math.max(20, Math.min(__wd.Wd.W - 20, x)); z = Math.max(20, Math.min(__wd.Wd.D - 20, z)); const { state } = await import('/js/core/state.js'); state.fly = true; state.weatherLock = wx; __dbg.t = t;
      const W = __wd.Wd; let top = 0; for (let y = W.H - 1; y > 0; y--) { const v = W.get(Math.floor(x), y, Math.floor(z)); if (v && (W.DEF[v].solid || W.isLiquid(v)) && !/eaves|Thin|Tuft/.test(W.DEF[v].name)) { top = y; break; } }
      __dbg.tp(x, top + up, z, Math.atan2(-(tx - x), -(tz - z)), pitch); }, [x, z, tx, tz, up, pitch, t, wx]);
    for (let i = 0; i < 14; i++) { await wait(1000); const left = await ev(async () => { const Rr = await import('/js/core/render.js'); return Rr.streamChunks(__dbg.P.pos.x, __dbg.P.pos.z, 4); }); if (!left && i > 4) break; }
    if (process.env.DBGCH) console.log('chdbg ' + name, JSON.stringify(await ev(async () => { const Rr = await import('/js/core/render.js'); let n = 0, empty = 0, noSph = 0; const ys = []; for (const c of Rr.chunks.values()) { n++; const g = c.ms[0].geometry; if (!g.attributes.position || !g.attributes.position.count) empty++; g.computeBoundingBox(); if (g.boundingBox) ys.push(Math.round(g.boundingBox.max.y)); if (window.__nocull) c.ms.forEach(m => m.frustumCulled = false); } return { n, empty, ys: ys.slice(0, 80) }; })));
    await wait(1500); await p.screenshot({ path: '/tmp/wt/b5_' + name + '.png' }); if (process.env.RINGS) console.log('rings ' + name, JSON.stringify(await ev(async () => [(await import('/js/world/farland.js')).dbgRings(), (await import('/js/world/foothills.js')).fhInfo()]))); };
  if (process.env.FARDBG) await ev(async (k) => { (await import('/js/world/farland.js')).farDbg[k] = true; }, process.env.FARDBG);
  if (process.env.BGM) await ev(async () => { const Rr = await import('/js/core/render.js'); Rr.sky.visible = false; Rr.scene.background = new (await import('three')).Color(1, 0, 1); window.__bgm = setInterval(() => { Rr.sky.visible = false; }, 50); });
  const I = await ev(async () => { const F = await import('/js/world/foothills.js'), M = F.M; return { sp: M.spawn, bz: Math.round(M.bridgeZ), bx: Math.round(M.roadX(M.bridgeZ)), farm: M.farms[0], ridge: M.ridges[0], creek: M.creeks[0] && M.creeks[0].pts[Math.floor(M.creeks[0].pts.length / 2)].slice(0, 2).map(Math.round) }; });
  ok('places', I); const [sx, sz] = I.sp, only = process.env.ONLY ? process.env.ONLY.split(',') : null, want = n => !only || only.includes(n);
  if (want('spawn')) await shot('spawn', sx + .5, sz + .5, sx + .5, sz + 60, 0.6, -.05);
  if (want('bridge')) await shot('bridge', I.bx - 40, I.bz - 25, I.bx, I.bz, 6, -.15);
  if (want('morning')) await shot('morning', sx + .5, sz - 60, sx + 200, sz + 300, 30, -.12, 7 * 60 + 30);
  if (want('ground')) await shot('ground', sx + 60, sz - 120, sx + 600, sz + 400, 1.6, -.02);
  if (want('valley')) await shot('valley', sx + .5, sz - 60, sx + 200, sz + 300, 30, -.12);
  if (want('aerial')) await shot('aerial', sx + .5, sz - 150, sx + 400, sz + 600, 70, -.2);
  if (want('far')) await shot('far', sx + 300, sz + 200, sx + 1300, sz + 300, 12, -.04);
  if (want('farm') && I.farm) await shot('farm', I.farm.x0 - 20, I.farm.z0 - 20, (I.farm.x0 + I.farm.x1) / 2, (I.farm.z0 + I.farm.z1) / 2, 6, -.2);
  if (want('ridge') && I.ridge) await shot('ridge', I.ridge.x - 160, I.ridge.z - 120, I.ridge.x, I.ridge.z, 30, -.08);
  if (want('creek') && I.creek) await shot('creek', I.creek[0] - 8, I.creek[1] - 8, I.creek[0], I.creek[1], 4, -.3);
  if (want('sunset')) await shot('sunset', sx + .5, sz - 40, sx - 500, sz + 300, 20, -.06, 19 * 60 + 5);
  ok('afterShots', await info());
}
ok('errors2', errs.slice(0, 8)); console.log('B5 ' + JSON.stringify(R));
