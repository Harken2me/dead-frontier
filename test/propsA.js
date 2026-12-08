// Batch A props: corridor details, patient room, bathroom. Every look, at damaged (3) and wrecked (4).
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'PropsA'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
ok('built', await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL, HP = __bt.HOSP_PROPS, out = []; __dbg.t = 13 * 60;
  S.mat = { main: B.wallTile, floor: B.vinylWhite, ceil: B.ceilTile }; S.a = [2, G, 2]; S.b = [40, G + 4, 14]; __bt.room();
  let wx = 4, fx = 4, cx = 4; const put = o => { try { W.decor.push(o); __bt.decorVisual(o); out.push(o.g ? 1 : o.type); } catch (e) { out.push(o.type + ':' + e.message); } };
  for (const t of ['bumper', 'bpcuff', 'examlight', 'grabrail', 'showerseat', 'handshower', 'cguard', 'threshold', 'vase', 'sheet', 'pillow', 'showercurtain', 'sprinkler', 'smokedet', 'accesspanel']) { const M = HP[t], n = M.looks?.length || 1;
    for (let v = 0; v < n; v++) for (const c of (v === n - 1 ? [3, 4] : [3])) {
      if (M.mount === 'wall') { put({ type: t, v, x: wx, y: G + (t === 'bumper' ? 1.85 : t === 'handshower' || t === 'showerseat' || t === 'grabrail' ? 1.2 : 1.5), z: 3 + (M.d || 1) / 32 + .004, ry: 0, sd: 9, cond: c }); wx += t === 'bumper' ? 2.2 : 1; }
      else if (M.mount === 'ceil') { put({ type: t, v, x: cx, y: G + 4 - .02, z: 9, ry: 0, sd: 9, cond: c }); cx += 1; }
      else { put({ type: t, v, x: fx, y: G + 1, z: 7, ry: Math.PI, sd: 9, cond: c }); fx += t === 'sheet' ? 2.2 : 1.2; } } }
  return { bad: out.filter(x => x !== 1), n: out.length, wx, fx, cx }; }, G));
for (let i = 0; i < 12; i++) { const x = 4.5 + i * 2; await ev(([G, x]) => { __wd.state.sel = 8; __dbg.tp(x, G + 1.8, 4.9, 0, -.32); }, [G, x]); await wait(1400); await p.screenshot({ path: `/tmp/wt/pa_cw${i}.png`, clip: { x: 240, y: 60, width: 800, height: 520 } }); }
for (let i = 0; i < 15; i++) { const x = 4.6 + i * 2; await ev(([G, x]) => { __wd.state.sel = 8; __dbg.tp(x, G + 2.0, 8.9, 0, -.85); }, [G, x]); await wait(1400); await p.screenshot({ path: `/tmp/wt/pa_cf${i}.png`, clip: { x: 240, y: 60, width: 800, height: 520 } }); }
for (let i = 0; i < 4; i++) { const x = 4.5 + i * 2; await ev(([G, x]) => { __wd.state.sel = 8; __dbg.tp(x, G + 2.3, 10.4, 0, .95); }, [G, x]); await wait(1400); await p.screenshot({ path: `/tmp/wt/pa_cc${i}.png`, clip: { x: 240, y: 60, width: 800, height: 520 } }); }
if (0) for (const [i, x] of [[0, 9], [1, 19], [2, 29]]) { await ev(([G, x]) => __dbg.tp(x, G + 1.7, 7.5, 0, -.05), [G, x]); await wait(2000); await p.screenshot({ path: `/tmp/wt/pa_wall${i}.png` }); }
for (const [i, x] of [[0, 9], [1, 19], [2, 30]]) { await ev(([G, x]) => __dbg.tp(x, G + 2.2, 11.5, 0, -.5), [G, x]); await wait(2000); await p.screenshot({ path: `/tmp/wt/pa_floor${i}.png` }); }
await ev(G => __dbg.tp(9, G + 1.4, 12.5, 0, .55), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/pa_ceil.png' });
ok('errors', errs.slice(0, 5));
console.log('PROPSA ' + JSON.stringify(R));
