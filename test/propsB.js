// Realism pass: tube station, gas valves, computer cart, med cabinet, isolation cart, chutes, shelving, patient basics, collapse props, warning signs, spray paint and floor lines, morgue truck.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'PropsB'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
ok('built', await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL, HP = __bt.HOSP_PROPS, out = []; __dbg.t = 13 * 60;
  S.mat = { main: B.wallTile, floor: B.vinylWhite, ceil: B.ceilTile }; S.a = [2, G, 2]; S.b = [40, G + 4, 14]; __bt.room(); S.mat = { main: B.sealedConcrete }; S.a = [2, G, 15]; S.b = [40, G, 40]; __bt.fill();
  let wx = 4, fx = 4, cx = 4; const put = o => { try { W.decor.push(o); __bt.decorVisual(o); out.push(o.g ? 1 : o.type); } catch (e) { out.push(o.type + ':' + e.message); } };
  for (const t of ['tubestation', 'gasvalve', 'maghold', 'nameslot', 'chute', 'hazsign', 'wowcart', 'pyxis', 'isocart', 'wireshelf', 'bedpan', 'basin', 'mealtray', 'restraints', 'sheeting', 'hungsheet', 'sandbags', 'foldtable', 'paspeaker', 'liftrack']) { const M = HP[t], n = M.looks?.length || 1;
    for (let v = 0; v < n; v++) for (const c of (t === 'hazsign' ? (v > 5 ? [3] : []) : v === n - 1 ? [3, 4] : [3])) {
      if (M.mount === 'wall') { put({ type: t, v, x: wx, y: G + (t === 'tubestation' ? 1.3 : t === 'chute' ? 1.6 : 1.9), z: 3 + (M.d || 1) / 32 + .004, ry: 0, sd: 9, cond: c }); wx += 1; }
      else if (M.mount === 'ceil') { put({ type: t, v, x: cx, y: G + 4 - .02, z: 9, ry: 0, sd: 9, cond: c }); cx += 1; }
      else { put({ type: t, v, x: fx, y: G + 1, z: 7, ry: Math.PI, sd: 9, cond: c }); fx += ['hungsheet', 'sandbags', 'foldtable', 'sheeting', 'wireshelf'].includes(t) ? 2.2 : 1.2; } } }
    let dx = 4; for (const k of ['wayRed', 'wayBlue', 'wayGreen']) { const o = { type: 'decal', kind: k, w: 1, h: 3, x: dx, y: G + 1.012, z: 12, ry: 0, floor: true, sd: 2 }; W.decor.push(o); __bt.decorVisual(o); dx += 1.5; }
  dx = 12; for (const k of ['xcode', 'gr_dead', 'gr_meds', 'gr_roof', 'gr_bitten', 'gr_forgive', 'gr_help']) { const o = { type: 'decal', kind: k, w: 1.4, h: 1.4, x: dx, y: G + 2.3, z: 14 - .02, ry: Math.PI, sd: 2 }; W.decor.push(o); __bt.decorVisual(o); dx += 1.6; }
  return { bad: out.filter(x => x !== 1), n: out.length, wx, fx, cx }; }, G));
await ev(async G => { const PR = await import('/js/props.js'); const { scene } = await import('/js/core/render.js'); const m = PR.vehModel('reefer', 3); m.position.set(20, G + 1, 24); scene.add(m); }, G);
for (let i = 0; i < 12; i++) { const x = 4.5 + i * 2; await ev(([G, x]) => { __wd.state.sel = 8; __dbg.tp(x, G + 1.8, 4.9, 0, -.32); }, [G, x]); await wait(1400); await p.screenshot({ path: `/tmp/wt/pb_cw${i}.png`, clip: { x: 240, y: 60, width: 800, height: 520 } }); }
for (let i = 0; i < 14; i++) { const x = 4.6 + i * 2; await ev(([G, x]) => { __wd.state.sel = 8; __dbg.tp(x, G + 2.0, 8.9, 0, -.85); }, [G, x]); await wait(1400); await p.screenshot({ path: `/tmp/wt/pb_cf${i}.png`, clip: { x: 240, y: 60, width: 800, height: 520 } }); }
for (let i = 0; i < 4; i++) { const x = 4.5 + i * 2; await ev(([G, x]) => { __wd.state.sel = 8; __dbg.tp(x, G + 2.3, 10.4, 0, .95); }, [G, x]); await wait(1400); await p.screenshot({ path: `/tmp/wt/pb_cc${i}.png`, clip: { x: 240, y: 60, width: 800, height: 520 } }); }
await ev(G => { __wd.state.sel = 8; __dbg.tp(8, G + 2.2, 9, Math.PI, -.5); }, G); await wait(1500); await p.screenshot({ path: '/tmp/wt/pb_lines.png' });
await ev(G => { __wd.state.sel = 8; __dbg.tp(17, G + 2.1, 10.5, Math.PI, 0); }, G); await wait(1500); await p.screenshot({ path: '/tmp/wt/pb_graf.png' });
await ev(G => { __wd.state.sel = 8; __dbg.tp(20, G + 3.4, 17.5, Math.PI, -.3); }, G); await wait(1500); await p.screenshot({ path: '/tmp/wt/pb_truck.png' });
if (0) for (const [i, x] of [[0, 9], [1, 19], [2, 29]]) { await ev(([G, x]) => __dbg.tp(x, G + 1.7, 7.5, 0, -.05), [G, x]); await wait(2000); await p.screenshot({ path: `/tmp/wt/pb_wall${i}.png` }); }
for (const [i, x] of [[0, 9], [1, 19], [2, 30]]) { await ev(([G, x]) => __dbg.tp(x, G + 2.2, 11.5, 0, -.5), [G, x]); await wait(2000); await p.screenshot({ path: `/tmp/wt/pb_floor${i}.png` }); }
await ev(G => __dbg.tp(9, G + 1.4, 12.5, 0, .55), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/pb_ceil.png' });
ok('errors', errs.slice(0, 5));
console.log('PROPSB ' + JSON.stringify(R));
