// New building pieces: pipe railings, grating, trench drains, boarded windows, hazard edges, stairs with a side wall; new lights; steel service door.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Pieces'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
ok('built', await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; __dbg.t = 15 * 60; const f = (a, b, id, st) => { S.mat = { main: id }; S.a = a; S.b = b; __bt.fill(); if (st !== undefined) for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) W.setState(x, y, z, st); };
  f([2, G, 2], [40, G, 30], B.sealedConcrete);
  f([4, G + 1, 4], [12, G + 1, 4], B.safetyRail); f([4, G + 1, 7], [12, G + 1, 7], B.rustRail);  // railings
  f([16, G, 4], [22, G, 9], B.terrazzo); f([18, G, 4], [18, G, 9], B.trenchDrainZ); f([16, G, 11], [22, G, 11], B.trenchDrain);   // drains
  f([26, G + 1, 4], [30, G + 1, 4], B.grateSlab); f([26, G + 1, 5], [30, G + 1, 5], B.grateStair, 2);  // grating
  f([4, G + 1, 14], [12, G + 3, 14], B.brick); f([6, G + 2, 14], [7, G + 3, 14], B.boardedWindow); f([10, G + 2, 14], [10, G + 3, 14], B.boardedWindow); // boarded windows in a brick wall
  f([16, G + 1, 16], [24, G + 1, 16], B.hazardSlab); f([16, G + 1, 17], [24, G + 1, 17], B.hazardEdge);
  ['downlight', 'flood', 'parklamp'].forEach((k, i) => { for (let c = 1; c <= 4; c += 1) { const o = { type: 'light', kind: k, mode: 'on', x: 5 + c * 1.5 + i * 8, y: k === 'downlight' ? G + 4 : k === 'flood' ? G + 3 : G + 1, z: k === 'flood' ? 14 + 1.004 : 22, ry: 0, sd: 3, cond: c }; if (k === 'downlight') { o.z = 26; } W.decor.push(o); __bt.decorVisual(o); } });
  f([2, G + 5, 24], [14, G + 5, 30], B.concrete);
  return [B.safetyRail, W.DEF[B.trenchDrain].label]; }, G));
ok('door', await ev(async G => { const st = __wd.state; Object.assign(st.stDoor, { style: 'steel', st: 'closed', double: false }); __dbg.slots[3] = { k: 'st_door', n: 1 }; st.sel = 3; __dbg.tp(16.5, G + 1, 12.5, 0, -.6); await new Promise(r => setTimeout(r, 1500)); const n = __wd.Wd.doors.length; __dbg.shoot(); await new Promise(r => setTimeout(r, 1500));
  st.sel = 8; __dbg.slots[3] = null; return __wd.Wd.doors.slice(n).map(d => [d.style, d.x, d.y, d.z]); }, G));
await ev(G => __dbg.tp(8, G + 2, 11, 0, -.4), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/pc_rails.png' });
await ev(G => __dbg.tp(22, G + 2.5, 14, 0, -.6), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/pc_floor.png' });
await ev(G => __dbg.tp(8, G + 1.7, 20, 0, 0), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/pc_wall.png' });
await ev(G => __dbg.tp(16.5, G + 1.7, 13.5, 0, -.1), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/pc_door.png' });
await ev(G => { __dbg.t = 22 * 60; __dbg.tp(16, G + 2.2, 32, 0, .1); }, G); await wait(2500); await p.screenshot({ path: '/tmp/wt/pc_lights.png' });
ok('errors', errs.slice(0, 5));
console.log('PIECES ' + JSON.stringify(R));
