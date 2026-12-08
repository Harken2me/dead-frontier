// Phase A3: chunk meshes stream around the camera; far ones are dropped; edits while away show on return.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'A3'); await p.click('#spPre button[data-k="huge"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 180000 });
await wait(2500);
const RR = () => ev(async () => (await import('/js/core/render.js')).chunkStats());
ok('start', await RR());
ok('short', await ev(async () => { const Rr = await import('/js/core/render.js'); Rr.setViewDist(4); const G = __wd.Wd.GY; __dbg.tp(20, G + 2, 20, 0, 0); await new Promise(r => setTimeout(r, 3000)); return Rr.chunkStats(); }));
// edit far away while its chunk has no mesh, then go there
ok('farEdit', await ev(async () => { const W = __wd.Wd, G = W.GY, Rr = await import('/js/core/render.js'); const S = __bt.SEL; S.a = [230, G + 1, 230]; S.b = [233, G + 4, 233]; __bt.fill(W.B.brick);
  const before = Rr.chunkStats().loaded; __dbg.tp(228, G + 2, 228, 0, 0); await new Promise(r => setTimeout(r, 3000)); const st = Rr.chunkStats();
  let tris = 0; __wd.hooks && 0; const sc = (await import('/js/core/render.js')).scene; sc.traverse(m => { if (m.isMesh && m.geometry && m.geometry.index && m.geometry.boundingSphere && m.geometry.boundingSphere.center.x > 224 && m.geometry.boundingSphere.center.z > 224) tris += m.geometry.index.count / 3; });
  return { before, after: st.loaded, tris, brick: W.get(231, G + 2, 231) === W.B.brick }; }));
await p.screenshot({ path: '/tmp/wt/a3_far.png' });
// frame time while walking a line across the plot at view 8
ok('walk', await ev(async () => { const Rr = await import('/js/core/render.js'); Rr.setViewDist(8); const G = __wd.Wd.GY; let worst = 0, n = 0, last = performance.now(); const t0 = last;
  await new Promise(res => { const f = () => { const now = performance.now(), dt = now - last; last = now; worst = Math.max(worst, dt); n++; const k = (now - t0) / 6000; __dbg.tp(10 + k * 236, G + 2, 128, -Math.PI / 2, 0); if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  return { frames: n, avgMs: +((performance.now() - t0) / n).toFixed(1), worstMs: +worst.toFixed(1), stats: Rr.chunkStats() }; }));
ok('errors', errs.slice(0, 5)); console.log('A3 ' + JSON.stringify(R));
