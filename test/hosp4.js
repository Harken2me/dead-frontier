// Hospital step 4: every hospital block in a lit corridor, doors of each style, the Hospital library tab.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a);
await p.waitForTimeout(2000);
await p.click('#studioB'); await p.waitForTimeout(400);
await p.fill('#spName', 'Hosp4'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await p.waitForTimeout(2500);
const G = await ev(() => __wd.Wd.GY);
ok('blocks', await ev(() => __wd.Wd.DEF.filter(d => d.hosp).map(d => d.name)));
// floor samples row, wall samples row
await ev(G => { const W = __wd.Wd, B = W.B, hs = W.DEF.map((d, i) => [d, i]).filter(([d]) => d.hosp);
  const floors = ['vinylWhite', 'vinylFleck', 'terrazzo', 'sealedConcrete', 'rubberFloor', 'morgueTile', 'floorDrain', 'roofGravel'];
  floors.forEach((n, i) => { for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) W.set(4 + i * 3 + x, G, 4 + z, B[n]); });
  const walls = ['drywallGreen', 'drywallCream', 'drywallWhite', 'wallTile', 'wainscot', 'extPanel', 'glassBlock', 'column', 'metalWindow', 'elevator', 'elevatorJam'];
  walls.forEach((n, i) => { W.set(4 + i * 2, G + 1, 12, B[n]); W.set(5 + i * 2, G + 1, 12, B[n]); W.set(4 + i * 2, G + 2, 12, B[n === 'elevator' ? 'elevatorTop' : n === 'elevatorJam' ? 'elevatorJamTop' : n === 'wainscot' ? 'drywallGreen' : n]); W.set(5 + i * 2, G + 2, 12, B[n === 'elevator' ? 'elevatorTop' : n === 'elevatorJam' ? 'elevatorJamTop' : n === 'wainscot' ? 'drywallGreen' : n]); });
  const thin = ['wiredGlass', 'wiredGlassBroken', 'obsWindow', 'obsWindowBroken', 'drywallPanel', 'tilePanel'];
  thin.forEach((n, i) => { W.set(4 + i * 2, G + 1, 15, B[n]); W.set(4 + i * 2, G + 2, 15, B[n]); });
  ['steelBeam', 'duct', 'ceilGrid', 'ceilBroken', 'vinylSlab', 'terrazzoStair'].forEach((n, i) => W.set(18 + i * 2, G + 1, 16, B[n]));
  __tpl.W.showAdded({ doors: [], furniture: [], decor: [], signs: [], cars: [], items: [] }, [0, 0, 0, W.W - 1, 0, W.D - 1]); __dbg.t = 15 * 60; }, G);
await ev(G => __dbg.tp(15, G + 2.2, 21, 0, -.25), G); await p.waitForTimeout(1500);
await p.screenshot({ path: '/tmp/wt/h4_walls.png' });
await ev(G => __dbg.tp(14, G + 4.5, 9, 0, -1.2), G); await p.waitForTimeout(1200);
await p.screenshot({ path: '/tmp/wt/h4_floors.png' });
// doors: place each style facing +x
ok('doors', await ev(async G => { const out = []; __dbg.slots[2] = { k: 'st_door', n: 1 }; __wd.state.sel = 2;
  for (const [i, st] of ['ward', 'fire', 'swing', 'stall'].entries()) { __wd.state.stDoor.style = st; __wd.state.stDoor.double = st === 'swing'; __wd.state.stDoor.st = i === 1 ? 'open' : 'closed';
    __dbg.tp(8.5, G + 1, 20.5 + i * 2.5, -Math.PI / 2, -1); await new Promise(r => setTimeout(r, 300)); __dbg.shoot(); await new Promise(r => setTimeout(r, 200)); out.push(__dbg.doors.filter(d => d.state !== 'gone').length); } return out; }, G));
await ev(G => __dbg.tp(13.5, G + 1.7, 25, Math.PI / 2 + .1, -.1), G); await p.waitForTimeout(1500);
await p.screenshot({ path: '/tmp/wt/h4_doors.png' });
await ev(G => __dbg.tp(4.5, G + 1.7, 25, -Math.PI / 2 - .1, -.1), G); await p.waitForTimeout(1500);
await p.screenshot({ path: '/tmp/wt/h4_doors_back.png' });
// library tab
await ev(() => document.getElementById('stMenu').click()); await p.waitForTimeout(400);
await ev(() => document.querySelector('#stOv .stCats button[data-c="hospital"]').click()); await p.waitForTimeout(2500);
ok('hospTab', await ev(() => [document.querySelectorAll('#stGrid .stCell').length, [...document.querySelectorAll('#stGrid .stHead b')].map(b => b.textContent)]));
await p.screenshot({ path: '/tmp/wt/h4_lib.png' });
console.log('HOSP4 ' + JSON.stringify(R));
