// Gap list props: X-ray box, instrument rack, soap, CRT, archive boxes, AED, curtain track, camera, CCTV bank, generator, wheel stops, P sign, parking decals, open ambulance; each at conditions 2 and 4.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Props5'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
ok('built', await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL, HP = __bt.HOSP_PROPS, out = []; __dbg.t = 13 * 60;
  S.mat = { main: B.wallTile, floor: B.vinylWhite, ceil: B.ceilTile }; S.a = [2, G, 2]; S.b = [30, G + 4, 12]; __bt.room();
  S.mat = { main: B.sealedConcrete }; S.a = [2, G, 14]; S.b = [40, G, 40]; __bt.fill();
  let wx = 4, fx = 4; for (const t of ['xray', 'instrack', 'soap', 'aed', 'cctv', 'crt', 'archive', 'cctvmon', 'ctrack']) for (const c of [2, 4]) { const M = HP[t]; let o;
    if (M.mount === 'wall') { o = { type: t, x: wx, y: G + (t === 'cctv' ? 3 : 1.6), z: 3 + (M.d || 1) / 32 + .004, ry: 0, sd: 9, cond: c }; wx += 1.4; }
    else if (M.mount === 'ceil') { o = { type: t, x: 20 + c * 2, y: G + 4 - .02, z: 8, ry: 0, sd: 9, cond: c }; }
    else { o = { type: t, x: fx, y: G + 1, z: 7, ry: Math.PI, sd: 9, cond: c }; fx += 1.6; }
    try { W.decor.push(o); __bt.decorVisual(o); out.push(o.g ? 1 : t); } catch (e) { out.push(t + ':' + e.message); } }
  let ox = 6; for (const t of ['generator', 'wheelstop', 'psign']) for (const c of [2, 4]) { const o = { type: t, x: ox, y: G + 1, z: 20, ry: 0, sd: 4, cond: c }; ox += 3; try { W.decor.push(o); __bt.decorVisual(o); out.push(o.g ? 1 : t); } catch (e) { out.push(t + ':' + e.message); } }
  for (let i = 0; i < 4; i++) { const o = { type: 'decal', kind: i === 1 ? 'pdisabled' : 'pbay', w: 2.6, h: 5, x: 26 + i * 2.6, y: G + 1.012, z: 30, ry: 0, floor: true, sd: i }; W.decor.push(o); __bt.decorVisual(o); }
  const c = __bt.placeCar ? null : null; return out.filter(x => x !== 1); }, G));
ok('amb', await ev(G => { try { const o = { type: 'veh', kind: 'ambopen', x: 12, y: G + 1, z: 32, ry: 0, sd: 3 }; const { vehModel } = window.__props || {}; return true; } catch (e) { return e.message; } }, G));
await ev(async G => { const PR = await import('/js/props.js'); const THREE = await import('three'); const { scene } = await import('/js/core/render.js'); const m = PR.vehModel('ambopen', 3); m.position.set(14, G + 1, 30); m.rotation.y = 0; scene.add(m); }, G);
await ev(G => __dbg.tp(9, G + 1.7, 11, 0, 0), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/p5_wall.png' });
await ev(G => __dbg.tp(11, G + 2, 11, Math.PI, -.5), G); await wait(1500); await ev(G => __dbg.tp(11, G + 1.8, 3.6, Math.PI, -.35), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/p5_floor.png' });
await ev(G => __dbg.tp(24, G + 1.6, 4, Math.PI, .5), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/p5_ceil.png' });
await ev(G => __dbg.tp(12, G + 2.5, 15, Math.PI, -.3), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/p5_out.png' });
await ev(G => __dbg.tp(16, G + 2.4, 24, Math.PI, -.25), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/p5_amb.png' });
ok('errors', errs.slice(0, 5));
console.log('PROPS5 ' + JSON.stringify(R));
