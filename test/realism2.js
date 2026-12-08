// Last realism pass: halos, mist, mood zones, darkness inside, wet floors, rain through broken ceilings, papers, critters, breath, dead screens, new props and decals, settle rust/soot.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Realism2'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
ok('built', await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; __dbg.t = 23 * 60;
  S.mat = { main: B.drywallGreen, floor: B.vinylFleck, ceil: B.ceilTile }; S.a = [2, G, 2]; S.b = [30, G + 4, 16]; __bt.room();
  const put = o => { W.decor.push(o); __bt.decorVisual(o); return o; };
  put({ type: 'light', kind: 'panel', mode: 'on', x: 9, y: G + 4, z: 8, ry: 0, sd: 1, cond: 2 }); put({ type: 'light', kind: 'tube', mode: 'buzz', x: 20, y: G + 4, z: 8, ry: 0, sd: 2, cond: 2 }); put({ type: 'light', kind: 'bulb', mode: 'flicker', x: 26, y: G + 4, z: 12, ry: 0, sd: 3, cond: 2 });
  const P = [['wiring', 14, G + 3, 6, 0, 0], ['deadscreen', 5, G + 1, 4, 0, .3], ['deadscreen', 8, G + 1, 3.05, 1, 0], ['lifttiles', 12, G + 1, 10, 0, 0], ['cellphone', 18, G + 1, 12, 0, 0], ['glasses', 18.4, G + 1, 12.2, 0, 0], ['wallet', 18.8, G + 1, 11.8, 0, 0], ['keys', 19.2, G + 1, 12.1, 0, 0],
    ['photoframe', 19.6, G + 1, 12, 0, 0], ['purse', 20.3, G + 1, 12, 1, 0], ['weeds', 4, G + 1, 10, 1, 0], ['birdnest', 4, G + 1, 12, 0, 0], ['leafpile', 3.3, G + 1, 15.3, 0, 0], ['fungus', 2.98, G + 1.5, 13, 0, Math.PI / 2], ['barricade', 28, G + 1, 15.3, 0, Math.PI],
    ['dropiv', 22, G + 1, 10, 1, 0], ['clipspill', 23, G + 1, 11, 0, 0], ['masks', 24, G + 1, 9.5, 0, 0], ['gloves', 25, G + 1, 10.5, 0, 0], ['evacbag', 21, G + 1, 13, 0, .4], ['wchairtip', 16, G + 1, 13.5, 0, .3], ['pigeons', 10, G + 1, 13, 0, 0], ['rats', 26, G + 1, 4, 0, 0],
    ['notice', 15, G + 2.2, 15.99, 1, Math.PI], ['notice', 17, G + 2.2, 15.99, 4, Math.PI], ['mist', 12, G + 1, 7, 1, 0], ['mood', 24, G + 1, 7, 0, 0], ['firetin', 7, G + 1, 13, 1, 0], ['gasvalve', 20, G + 2, 15.99, 0, Math.PI]];
  const out = {}; for (const [type, x, y, z, v, ry] of P) { const o = put({ type, v, x, y, z, ry, sd: (x * 13 + z * 7) | 0, cond: 3 }); out[type] = !!o.g; }
  for (const [kind, x, z, fl] of [['wet', 13, 9, 1], ['tilegap', 11, 12, 1], ['scratches', 27, 15.98, 0], ['plume', 7, 15.98, 0]]) put({ type: 'decal', kind, w: 1.6, h: 1.6, x, y: fl ? G + 1.012 : G + 2, z, ry: fl ? 0 : Math.PI, floor: !!fl, sd: 5 });
  return out; }, G));
await ev(G => __dbg.tp(15, G + 1.7, 3.5, Math.PI + .2, -.25), G); await wait(5000);
ok('dark', await ev(async () => { const Rr = await import('/js/core/render.js'); return { hemi: +Rr.hemi.intensity.toFixed(3), grade: [+Rr.gradeU.uAmt.value.toFixed(2), +Rr.gradeU.uVig.value] }; }));
await p.screenshot({ path: '/tmp/wt/r2_night.png' });
await ev(() => { __dbg.t = 13 * 60; }); await wait(2500); await p.screenshot({ path: '/tmp/wt/r2_day.png' });
await ev(G => __dbg.tp(20, G + 1.6, 9.5, Math.PI, -.55), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/r2_items.png' });
// mood zone: stand in it
await ev(G => __dbg.tp(24, G + 1.7, 7.5, Math.PI, -.1), G); await wait(3000);
ok('mood', await ev(async () => { const Rr = await import('/js/core/render.js'); return +Rr.gradeU.uAmt.value.toFixed(2); }));
await p.screenshot({ path: '/tmp/wt/r2_mood.png' });
// critters scatter
ok('critters', await ev(async G => { const o = __wd.Wd.decor.find(q => q.type === 'pigeons'); __dbg.tp(10.5, G + 1.7, 11, Math.PI, -.4); await new Promise(r => setTimeout(r, 2500)); return { fled: !!o._fl, y: +o.g.children[0].position.y.toFixed(2) }; }, G));
await p.screenshot({ path: '/tmp/wt/r2_birds.png' });
ok('settle', await ev(() => { const S = __bt.SEL; S.a = [2, __wd.Wd.GY, 2]; S.b = [30, __wd.Wd.GY + 5, 20]; __bt.settleDebris(); const k = {}; for (const o of __wd.Wd.decor) if (o.settled) k[o.kind || o.type] = (k[o.kind || o.type] || 0) + 1; return k; }));
await ev(G => __dbg.tp(9, G + 1.6, 6.5, 0, .1), G); await wait(1500); await p.screenshot({ path: '/tmp/wt/r2_screens.png' });
ok('errors', errs.slice(0, 5));
console.log('REALISM2 ' + JSON.stringify(R));
