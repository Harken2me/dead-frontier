// Hospital step 5: a patient room and a corridor with a nurse station, built with the studio tools; every new piece and variant.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a);
await p.waitForTimeout(2000);
await p.click('#studioB'); await p.waitForTimeout(400);
await p.fill('#spName', 'Ward test'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await p.waitForTimeout(2500);
const G = await ev(() => __wd.Wd.GY);
ok('build', await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL;
  // patient room x 6..13, z 6..13 (inside 7..12), corridor south of it z 14..19
  S.mat = { main: B.drywallGreen, floor: B.vinylFleck, ceil: B.ceilTile }; S.a = [6, G, 6]; S.b = [13, G + 4, 13]; __bt.room();
  S.mat = { main: B.drywallCream, floor: B.vinylWhite, ceil: B.ceilTile }; S.a = [3, G, 13]; S.b = [24, G + 4, 19]; __bt.room();
  for (let x = 4; x <= 23; x++) { W.set(x, G + 1, 18, B.wainscot); } for (let x = 7; x <= 12; x++) W.set(x, G + 1, 13, B.wainscot);
  for (let x = 7; x <= 12; x++) W.set(x, G + 1, 7, B.wainscot);
  W.set(10, G + 1, 13, 0); W.set(10, G + 2, 13, 0); W.set(10, G + 3, 13, B.drywallCream); // door opening
  W.set(13, G + 2, 9, B.metalWindow); W.set(13, G + 2, 10, B.metalWindow); W.set(13, G + 3, 9, B.metalWindow); W.set(13, G + 3, 10, B.metalWindow);
  for (let x = 6; x <= 13; x++) W.set(x, G + 4, 13, B.drywallCream);
  W.set(11, G + 4, 9, B.ceilGrid); W.set(8, G + 4, 11, B.ceilBroken); W.set(18, G + 4, 16, B.ceilGrid); W.set(19, G + 4, 16, B.ceilBroken);
  const put = (t, x, z, ry, v) => !!__bt.putFurn(t, x, G + 1, z, ry, { v });
  const r = [put('hospbed', 8, 9, 0, 0), put('bedcab', 7, 11, -Math.PI / 2, 1), put('ivstand', 10, 8, 0), put('otable', 10, 10, 0), put('vchair', 11, 11, Math.PI, 0), put('wheelchair', 12, 7, Math.PI / 2, 0),
    put('nstation', 18, 15, Math.PI, 0), put('nstation', 19, 15, Math.PI, 0), put('nscorner', 20, 15, Math.PI, 0), put('ochair', 19, 14, 0, 0), put('chartrack', 21, 14, -Math.PI / 2),
    put('medcart', 15, 17, 0, 1), put('crashcart', 13, 17, 0, 1), put('linencart', 22, 17, 0, 1), put('gurney', 5, 17, 0, 1), put('wheelchair', 9, 16, 0, 1), put('barricade', 4, 14, Math.PI / 2), put('ochair', 16, 14, 0, 1)];
  return r; }, G));
// door into the patient room
await ev(async G => { __dbg.slots[2] = { k: 'st_door', n: 1 }; __wd.state.sel = 2; __wd.state.stDoor.style = 'ward'; __wd.state.stDoor.double = false; __wd.state.stDoor.st = 'open'; __dbg.tp(10.5, G + 1, 15.5, 0, -1.1); await new Promise(r => setTimeout(r, 300)); __dbg.shoot(); }, G);
await ev(G => { __dbg.slots[2] = null; __wd.state.sel = 8; __dbg.t = 10 * 60; }, G);
await ev(G => __dbg.tp(12.3, G + 1.1, 12.3, .75, -.3), G); await p.waitForTimeout(1800);
await p.screenshot({ path: '/tmp/wt/h5_room.png' });
await ev(G => __dbg.tp(4.6, G + 1.1, 16.4, -1.62, -.2), G); await p.waitForTimeout(1800);
await p.screenshot({ path: '/tmp/wt/h5_corridor.png' });
await ev(G => __dbg.tp(23.3, G + 1.1, 17.7, 1.05, -.3), G); await p.waitForTimeout(1800);
await p.screenshot({ path: '/tmp/wt/h5_station.png' });
// a lineup of every piece and look, in the open
ok('lineup', await ev(G => { const L = [['hospbed', 0], ['hospbed', 1], ['hospbed', 2], ['hospbed', 3], ['hospbed', 4], ['gurney', 0], ['gurney', 1], ['barricade', 0]]; let n = 0;
  L.forEach(([t, v], i) => { if (__bt.putFurn(t, 2 + i * 3, G + 1, 25, 0, { v })) n++; });
  const S2 = [['bedcab', 0], ['bedcab', 1], ['otable', 0], ['vchair', 0], ['vchair', 1], ['ivstand', 0], ['ochair', 0], ['ochair', 1], ['chartrack', 0], ['medcart', 0], ['medcart', 1], ['crashcart', 0], ['crashcart', 1], ['linencart', 0], ['linencart', 1], ['wheelchair', 0], ['wheelchair', 1], ['wheelchair', 2], ['nstation', 0], ['nscorner', 0]];
  S2.forEach(([t, v], i) => { if (__bt.putFurn(t, 1 + i * 1.5 | 0, G + 1, 29, 0, { v })) n++; }); return n; }, G));
await ev(G => __dbg.tp(14, G + 4.5, 20, Math.PI, -.45), G); await p.waitForTimeout(2000);
await p.screenshot({ path: '/tmp/wt/h5_lineup.png' });
// change look from the action menu
ok('lookAction', await ev(() => { const f = __dbg.furniture.find(q => q.type === 'hospbed'); __wd.state.actF = f; const v0 = f.v; __dbg.act('look'); return [v0, f.v]; }));
// library tab lists the furniture
await ev(() => document.getElementById('stMenu').click()); await p.waitForTimeout(300);
await ev(() => document.querySelector('#stOv .stCats button[data-c="hospital"]').click()); await p.waitForTimeout(3500);
ok('tab', await ev(() => [document.querySelectorAll('#stGrid .stCell').length, [...document.querySelectorAll('#stGrid .stHead b')].map(b => b.textContent)]));
await ev(() => document.querySelector('#stGrid .stHead:nth-of-type(3)')?.scrollIntoView()); await p.waitForTimeout(800);
await p.screenshot({ path: '/tmp/wt/h5_tab.png' });
console.log('HOSP5 ' + JSON.stringify(R));
