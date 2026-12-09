// Phase A6: columns unload far from everyone and come back on touch; per-column saves in IndexedDB, written atomically,
// only changed columns after the first save; a world loads from IndexedDB even when the JSON save has no block edits.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(3500);
await p.click('#play'); await wait(500); await p.fill('#wName', 'A6'); await p.click('#wCreate'); await wait(800); await p.click('#ccGo'); await wait(3500);
await ev(() => { const D = __dbg; for (const z of D.zombies) z.g.parent && z.g.parent.remove(z.g); D.zombies.length = 0; for (const a of D.animals) a.pos.set(8, a.pos.y, 8); });
const G = await ev(() => __wd.Wd.GY);
ok('unload', await ev(async () => { const W = __wd.Wd, Rr = await import('/js/core/render.js'), G = W.GY; W.set(88, G + 1, 150, W.B.brick); const before = W.blockStats();
  Rr.setViewDist(2); __dbg.tp(8, G + 1.1, 8, 0, 0); await new Promise(r => setTimeout(r, 2500)); const n = W.unloadFar([[8, 8]], 4); const after = W.blockStats();
  return { before: before.sections, after: after.sections, n, unloaded: after.unloaded, farGone: W.unloaded.has(W.colN(5, 9)) }; }));
ok('touchLoads', await ev(() => { const W = __wd.Wd, G = W.GY, n = W.unloaded.size; const v = W.get(88, G + 1, 150) === W.B.brick; return { brick: v, back: !W.unloaded.has(W.colN(5, 9)), fewer: W.unloaded.size === n - 1 }; }));
ok('setIntoUnloaded', await ev(async () => { const W = __wd.Wd, G = W.GY; W.unloadColumn(5, 9); const was = W.unloaded.has(W.colN(5, 9)); W.set(89, G + 1, 151, W.B.planks);
  return { was, both: W.get(88, G + 1, 150) === W.B.brick && W.get(89, G + 1, 151) === W.B.planks }; }));
ok('noFallThrough', await ev(async () => { const W = __wd.Wd, G = W.GY; W.unloadColumn(3, 3); const was = W.unloaded.has(W.colN(3, 3)); __dbg.tp(48.2, G + 1.05, 60, 0, 0);
  await new Promise(r => setTimeout(r, 1500)); return { was, y: +__dbg.P.pos.y.toFixed(2), ok: __dbg.P.pos.y > G + .9 }; }));
// save: IndexedDB gets meta + edited columns; later saves write only what changed
ok('save', await ev(async () => { const C = await import('/js/game/chunkstore.js'), { state } = await import('/js/core/state.js'), W = __wd.Wd; await __dbg.saveGame(true); await new Promise(r => setTimeout(r, 500));
  const r = await C.readWorld(state.curWorld.id); return { meta: !!r && r.meta.cs === 1 && !r.meta.cd, cols: r ? Object.keys(r.cols).length : 0, far: !!(r && r.cols['5,9']), dirtyAfter: W.dirtyCols.size }; }));
ok('incremental', await ev(async () => { const C = await import('/js/game/chunkstore.js'), { state } = await import('/js/core/state.js'), W = __wd.Wd, G = W.GY;
  W.set(3, G + 1, 3, W.B.brick); const d = [...W.dirtyCols]; await __dbg.saveGame(true); await new Promise(r => setTimeout(r, 500)); const r = await C.readWorld(state.curWorld.id);
  return { dirty: d.map(n => W.colXZ(n).join(',')), saved: !!r.cols['0,0'], clean: W.dirtyCols.size }; }));
ok('atomic', await ev(async () => { const C = await import('/js/game/chunkstore.js'), { state } = await import('/js/core/state.js'); const wid = state.curWorld.id;
  let threw = false; try { await C.writeWorld(wid, { bad: () => 1 }, new Map([['99,99', [1, 2]]])); } catch (_) { threw = true; } const r = await C.readWorld(wid); return { threw, untouched: !r.cols['99,99'] && r.meta.cs === 1 }; }));
// the JSON save without block edits (as for a big world): blocks must come from IndexedDB
await ev(async () => { const { state } = await import('/js/core/state.js'); const k = 'df_world_' + state.curWorld.id, s = JSON.parse(localStorage.getItem(k)); delete s.cd; s.cs = 1; localStorage.setItem(k, JSON.stringify(s)); });
await p.reload(); await p.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 120000 }); await wait(3500);
await p.click('#cont'); await wait(3000);
ok('afterReload', await ev(() => { const W = __wd.Wd, G = W.GY; return [W.get(88, G + 1, 150) === W.B.brick, W.get(89, G + 1, 151) === W.B.planks, W.get(3, G + 1, 3) === W.B.brick]; }));
ok('errors', errs.slice(0, 5)); console.log('A6 ' + JSON.stringify(R));
