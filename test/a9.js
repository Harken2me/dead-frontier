// Phase A9: the acceptance tests not covered elsewhere. Persistence across save + reload: broken blocks, builds,
// furniture position/condition, looted containers, placed items (no loss, no duplicates), adopted animal identity + gear.
// Then a long walk on a big studio plot: memory (block sections, meshes, GPU geometries) stays bounded, and chunk loading has no big hitches.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(3500);
await p.click('#play'); await wait(500); await p.fill('#wName', 'A9'); await p.click('#wCreate'); await wait(800); await p.click('#ccGo'); await wait(3500);
await ev(() => { const D = __dbg; for (const z of D.zombies) z.g.parent && z.g.parent.remove(z.g); D.zombies.length = 0; });
const before = await ev(async () => { const W = __wd.Wd, G = W.GY, F = await import('/js/world/furniture.js'), { CONT } = await import('/js/game/containers.js'), D = __dbg;
  // a broken street block and a small build
  W.set(48, G, 62, 0); for (let i = 0; i < 4; i++) W.set(30 + i, G + 1, 40, W.B.brick);
  // furniture: knock one over and damage it
  const f = W.furniture.find(q => !q.gone && q.box); f.tilt = true; f.cond = 4; F.furnVisual(f);
  // loot a container completely
  const k = F.fKey(f); CONT.set(k, { items: [] });
  // drop 3 items
  D.give('beans', 3, true); const i = D.slots.findIndex(s => s && s.k === 'beans'); D.dropItem(true, i); D.dropItem(true, i); D.dropItem(true, i);
  // adopt an animal and give it gear
  const a = D.animals.find(q => !q.dead && (q.sp === 'dog' || q.sp)); a.owned = true; a.trust = 100; a.name = 'Rex'; a.gear = { collar: 1 };
  return { fid: f.id, k, beans: D.WITEMS.filter(w => w.k === 'beans').length, items: D.WITEMS.length, ai: D.animals.indexOf(a), asp: a.sp, aName: a.name }; });
ok('before', before);
await ev(() => __dbg.saveGame(true)); await wait(800);
await p.reload(); await p.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 120000 }); await wait(3500);
await ev(() => document.getElementById('cont').click()); await wait(3000);
ok('after', await ev(async (b) => { const W = __wd.Wd, G = W.GY, { CONT, container } = await import('/js/game/containers.js'), D = __dbg; const f = W.findId(b.fid), a = D.animals[b.ai];
  const c = container(b.k, 'shelf'); // what opening it again does: must not roll new loot
  return { broken: W.get(48, G, 62) === 0, build: [0, 1, 2, 3].every(i => W.get(30 + i, G + 1, 40) === W.B.brick), furn: f ? [f.tilt, f.cond] : null, looted: c.items.length,
    beans: D.WITEMS.filter(w => w.k === 'beans').length, items: D.WITEMS.length, animal: a ? [a.sp, a.name, a.owned, JSON.stringify(a.gear)] : null }; }, before));
// long walk on a big plot with a small view: what is held stays bounded
await p.goto('http://localhost:8765/index.html'); await wait(3000);
await p.click('#studioB'); await wait(400); await p.fill('#spName', 'A9walk'); await p.click('#spPre button[data-k="huge"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 180000 }); await wait(2500);
ok('walk', await ev(async () => { const W = __wd.Wd, Rr = await import('/js/core/render.js'), G = W.GY; Rr.setViewDist(3); const info = Rr.renderer.info.memory;
  // rough a few things up so columns have edits to carry while unloaded
  for (let x = 8; x < 248; x += 24) W.set(x, G + 1, 8, W.B.brick);
  const samples = [], t0 = performance.now(); let worstStream = 0; const orig = Rr.streamChunks;
  for (let lap = 0; lap < 3; lap++) for (let k = 0; k <= 40; k++) { const x = 8 + k * 6, z = lap % 2 ? 248 - k * 6 : 8 + k * 6; __dbg.tp(x, G + 1.1, z, 0, 0);
    const s0 = performance.now(); Rr.streamChunks(x, z, 2); worstStream = Math.max(worstStream, performance.now() - s0); W.unloadFar([[x, z]], 3 + 2);
    if (k % 10 === 0) samples.push([W.blockStats().sections, Rr.chunkStats().loaded, info.geometries]); await new Promise(r => setTimeout(r, 30)); }
  const heap = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
  const edits = [...Array(10)].every((_, i) => W.get(8 + i * 24, G + 1, 8) === W.B.brick);
  const maxSec = Math.max(...samples.map(s => s[0])), maxMesh = Math.max(...samples.map(s => s[1])), maxGeo = Math.max(...samples.map(s => s[2]));
  return { samples: samples.filter((_, i) => i % 3 === 0), maxSec, allSec: 256 * 3, maxMesh, maxGeo, worstStreamMs: +worstStream.toFixed(1), heapMb: heap, editsKept: edits, ms: Math.round(performance.now() - t0) }; }));
ok('errors', errs.slice(0, 5)); console.log('A9 ' + JSON.stringify(R));
