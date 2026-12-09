// Phase A5: world manifest + versioned generators. Same manifest -> same world; seeded rng is stable;
// saves carry the manifest; old saves get a Classic Riverside manifest; a newer generator version starts the town fresh.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(3500);
await p.click('#play'); await wait(500); await p.fill('#wName', 'A5'); await p.click('#wCreate'); await wait(800); await p.click('#ccGo'); await wait(3500);
ok('gen', await ev(async () => { const M = await import('/js/world/manifest.js'), { state } = await import('/js/core/state.js'), m = state.manifest;
  return { gen: m.gen, gv: m.gv, seedOk: Number.isInteger(m.seed), size: m.size, toggles: m.toggles, check: M.checkManifest(m) }; }));
ok('determinism', await ev(async () => { const M = await import('/js/world/manifest.js'), W = __wd.Wd, { state } = await import('/js/core/state.js');
  const base = W.copyBlocks(), h0 = M.worldHash(); await M.runGenerator(state.manifest); const h1 = M.worldHash(); await M.runGenerator({ ...state.manifest, seed: 12345 }); const h2 = M.worldHash();
  // put the original world back exactly (generation reset blocks only; the scene objects are untouched)
  W.clearBlocks(); for (const [k, s] of base) W.sections.set(k, s); return { same: h0 === h1, classicIgnoresSeed: h1 === h2, hash: h0 }; }));
ok('rng', await ev(async () => { const M = await import('/js/world/manifest.js'); const a = M.rng(7, 1, -2), b = M.rng(7, 1, -2), c = M.rng(8, 1, -2);
  const A = [a(), a(), a()], Bv = [b(), b(), b()], C = [c(), c(), c()]; return { same: JSON.stringify(A) === JSON.stringify(Bv), differs: JSON.stringify(A) !== JSON.stringify(C), range: A.every(v => v >= 0 && v < 1) }; }));
ok('flat', await ev(async () => { const M = await import('/js/world/manifest.js'); return [M.checkManifest(M.newManifest({ gen: 'flat' })).ok, M.checkManifest({ gen: 'nope' }).ok, M.checkManifest({ mv: 99, gen: 'flat', gv: 1 }).ok]; }));
ok('saveHasMf', await ev(async () => { const S = await import('/js/game/save.js'); const s = S.snapshot(); return !!s.mf && s.mf.gen === 'classic_riverside'; }));
ok('legacy', await ev(async () => { const S = await import('/js/game/save.js'), { state } = await import('/js/core/state.js'); const keep = state.manifest; const s = S.snapshot(); delete s.mf; S.applySave(s);
  const m = state.manifest; const r = { gen: m.gen, legacy: !!m.legacy, gv: m.gv }; state.manifest = keep; return r; }));
ok('outdated', await ev(async () => { const S = await import('/js/game/save.js'), W = __wd.Wd, { state } = await import('/js/core/state.js'); const keep = state.manifest;
  W.set(40, W.GY + 3, 40, W.B.brick); const s = S.snapshot(); s.mf = { ...s.mf, gv: s.mf.gv - 1 }; W.set(40, W.GY + 3, 40, 0); S.applySave(s);
  const r = { brickNotApplied: W.get(40, W.GY + 3, 40) !== W.B.brick, gvNow: state.manifest.gv }; state.manifest = keep; return r; }));
await ev(() => __dbg.saveGame(true)); await wait(800);
await p.reload(); await p.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 120000 }); await wait(3500);
await p.click('#cont'); await wait(3000);
ok('afterReload', await ev(async () => { const { state } = await import('/js/core/state.js'); return state.manifest && [state.manifest.gen, state.manifest.legacy || false]; }));
ok('errors', errs.slice(0, 5)); console.log('A5 ' + JSON.stringify(R));
