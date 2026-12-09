// Phase A2: sparse sections. Key round trip incl. negatives, empty sky costs nothing, diff/apply round trip, timing.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'A2'); await p.click('#spPre button[data-k="large"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2000);
ok('a2', await ev(() => { const W = __wd.Wd, out = {};
  out.stats = W.blockStats();
  const base = W.copyBlocks(); const t0 = performance.now(); let n = 0; for (let i = 0; i < 2e6; i++) n += W.get(i % 128, 20 + (i >> 14) % 40, (i >> 7) % 128); out.getMs = +(performance.now() - t0).toFixed(1);
  W.set(5, 100, 5, W.B.brick); W.set(6, W.GY, 6, 0); W.set(127, 127, 127, W.B.stone); out.after = W.blockStats().sections;
  const d = W.diffBlocks(base); out.diff = d.length / 2;
  // apply the diff to the base copy through setCell, as a save load does
  const keep = W.copyBlocks(); W.clearBlocks(); for (const [k, s] of base) W.sections.set(k, s.slice()); for (let i = 0; i < d.length; i += 2) W.setCell(d[i], d[i + 1]);
  out.roundtrip = W.get(5, 100, 5) === W.B.brick && W.get(6, W.GY, 6) === 0 && W.get(127, 127, 127) === W.B.stone && W.diffBlocks(keep).length === 0;
  out.outside = [W.get(-1, 5, 5), W.get(5, -1, 5) === W.B.bedrock, W.get(500, 5, 5)];
  return out; }));
ok('errors', errs.slice(0, 5)); console.log('A2 ' + JSON.stringify(R));
