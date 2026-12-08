// Realism details + radio: contact shadows, hanging tile, leaks (drops, ripples, puddle), wear marks, survivor camp, the radio item, placed radio and the radio interface.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Realism'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
ok('built', await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; __dbg.t = 23 * 60;
  S.mat = { main: B.drywallGreen, floor: B.vinylFleck, ceil: B.ceilTile }; S.a = [2, G, 2]; S.b = [30, G + 4, 16]; __bt.room();
  const put = o => { W.decor.push(o); __bt.decorVisual(o); return o; };
  put({ type: 'light', kind: 'panel', mode: 'on', x: 9, y: G + 4, z: 8, ry: 0, sd: 1, cond: 2 }); put({ type: 'light', kind: 'tube', mode: 'buzz', x: 20, y: G + 4, z: 8, ry: 0, sd: 2, cond: 2 });
  // camp in the corner
  put({ type: 'bedroll', v: 0, x: 6, y: G + 1, z: 12, ry: .3, sd: 3, cond: 3 }); put({ type: 'firetin', v: 1, x: 9, y: G + 1, z: 13.5, ry: 0, sd: 4, cond: 3 }); put({ type: 'canpile', x: 8, y: G + 1, z: 11, ry: 0, sd: 5, cond: 3 });
  put({ type: 'campstove', v: 0, x: 10.5, y: G + 1, z: 11.5, ry: 0, sd: 6, cond: 3 }); put({ type: 'candles', x: 7.2, y: G + 1, z: 14, ry: 0, sd: 7, cond: 3 }); put({ type: 'eradio', x: 4.6, y: G + 1, z: 13.5, ry: .6, sd: 8, cond: 2 });
  put({ type: 'decal', kind: 'tally', w: 1.2, h: 1.2, x: 6, y: G + 2.2, z: 15.98, ry: Math.PI, sd: 9 });
  // corridor wear: scuffs, prints, gurney tracks, ceiling rings, a hanging tile, two leaks
  put({ type: 'decal', kind: 'scuff', w: 2, h: 2, x: 16, y: G + 1.012, z: 9, ry: 0, floor: true, sd: 10 }); put({ type: 'decal', kind: 'dustprints', w: 1.4, h: 2.4, x: 19, y: G + 1.013, z: 10, ry: .4, floor: true, sd: 11 });
  put({ type: 'decal', kind: 'wheeltrack', w: 1.6, h: 3, x: 22, y: G + 1.012, z: 9, ry: -.2, floor: true, sd: 12 }); put({ type: 'decal', kind: 'ceilring', w: 1.6, h: 1.6, x: 17, y: G + 3.988, z: 7, ry: 0, ceil: true, sd: 13 });
  put({ type: 'hangtile', v: 0, x: 14, y: G + 3, z: 6, ry: 0, sd: 14, cond: 3 }); const lk = put({ type: 'leak', v: 0, x: 17, y: G + 4 - .0625, z: 7, ry: 0, sd: 15, cond: 3 }); put({ type: 'leak', v: 1, x: 24, y: G + 3.625, z: 6, ry: 0, sd: 16, cond: 3 });
  // floor props to show contact shadows
  put({ type: 'wireshelf', v: 1, x: 27, y: G + 1, z: 14, ry: Math.PI, sd: 17, cond: 3 }); put({ type: 'isocart', v: 1, x: 24, y: G + 1, z: 13, ry: 0, sd: 18, cond: 3 });
  window.__lk = lk; return { decor: W.decor.length, contact: W.decor.filter(o => o.g && o.g.userData.contact).map(o => o.type) }; }, G));
await ev(G => __dbg.tp(19, G + 1.7, 3.5, Math.PI + .25, -.3), G); await wait(7000);
ok('leak', await ev(() => ({ fy: __lk._fy, pud: +(__lk.pud || 0).toFixed(3), hasPud: !!__lk.g.userData.pud })));
await ev(() => { __dbg.t = 13 * 60; }); await wait(1500); await p.screenshot({ path: '/tmp/wt/re_corridor.png' }); await ev(() => { __dbg.t = 23 * 60; });
await ev(G => __dbg.tp(8, G + 1.7, 9.6, Math.PI, -.6), G); await wait(2500); await p.screenshot({ path: '/tmp/wt/re_camp.png' });
await ev(G => { __dbg.t = 13 * 60; __dbg.tp(16, G + 1.5, 4, Math.PI, .45); }, G); await wait(2500); await p.screenshot({ path: '/tmp/wt/re_ceiling.png' });
// radio: item, interface, tuning, stations by time, scan, presets, save
ok('radio', await ev(async () => { const I = await import('/js/game/inventory.js'); I.give('radio', 1); const r = window.__radio; r.open('hand'); const R2 = r.R; R2.on = true; R2.band = 'FM'; R2.freq.FM = 91.3;
  await new Promise(res => setTimeout(res, 600)); const a = r.tuned(); R2.freq.FM = 91.7; await new Promise(res => setTimeout(res, 300)); const off = r.tuned();
  __dbg.t = 23 * 60; R2.band = 'AM'; R2.freq.AM = 1180; await new Promise(res => setTimeout(res, 300)); const ray = r.tuned(); __dbg.t = 12 * 60; await new Promise(res => setTimeout(res, 300)); const rayDay = r.tuned();
  R2.band = 'FM'; R2.freq.FM = 88; document.getElementById('rdScan').click(); const scanned = R2.freq.FM;
  return { eoc: a && [a.st.id, +a.s.toFixed(2)], detuned: off && +off.s.toFixed(2), ray: ray && ray.st.id, rayDay: rayDay && rayDay.st.id, scanned }; }));
await ev(() => { const R2 = window.__radio.R; R2.band = 'FM'; R2.freq.FM = 91.3; window.__radio.open('hand'); }); await wait(2500);
ok('found', await ev(() => window.__radio.R.found.slice()));
await p.screenshot({ path: '/tmp/wt/re_radio.png' });
ok('save', await ev(async () => { const S = await import('/js/core/state.js'); return S.hooks.radioSave(); }));
await ev(() => window.__radio.close()); await wait(300);
// placed radio: walk up and tune it
await ev(G => __dbg.tp(5.4, G + 1.6, 12.2, Math.PI * .8, -.6), G); await wait(1500);
ok('prompt', await ev(async () => { const M = await import('/js/game/interact.js'); M.aim(); return M.promptText(); }));
await p.screenshot({ path: '/tmp/wt/re_eradio.png' });
ok('errors', errs.slice(0, 5));
console.log('REALISM ' + JSON.stringify(R));
