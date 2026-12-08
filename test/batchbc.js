// Batch B and C: radiology, ICU, operating room props, plant room machines, joining pipes and ducts, solid big machines.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'BatchBC'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
ok('built', await ev(async G => { const THREE = await import('three'); const W = __wd.Wd, B = W.B, S = __bt.SEL; __dbg.t = 13 * 60;
  S.mat = { main: B.drywallCream, floor: B.vinylFleck, ceil: B.concrete }; S.a = [2, G, 2]; S.b = [30, G + 5, 30]; __bt.room();
  const put = (type, x, y, z, v = 0, ry = 0, cond = 3) => { const o = { type, v, x, y, z, ry, sd: (x * 13 + z * 7) | 0, cond }; W.decor.push(o); __bt.decorVisual(o); if (__bt.HOSP_PROPS[type]?.solid) __bt.setSolid(o); return o; };
  for (const [x, z] of [[8, 8], [20, 8], [8, 22], [20, 22]]) put('light', x, G + 5, z, 0, 0, 2).kind = 'panel';
  W.decor.filter(o => o.type === 'light').forEach(o => { o.kind = 'panel'; o.mode = 'on'; __bt.decorVisual(o); });
  const top = t => { const o = { type: t, x: 0, y: 0, z: 0, ry: 0, sd: 1, cond: 2 }; __bt.decorVisual(o); const b = new THREE.Box3().setFromObject(o.g); o.g.parent.remove(o.g); return b.max.y; };
  const out = {}, P = [['ctscan', 7, G + 1, 7, 0, 0], ['ctconsole', 12.5, G + 1, 4, 0, 0], ['xraytable', 18, G + 1, 6, 0, 0], ['ctscan', 25, G + 1, 7, 1, 0], ['apronrack', 21.5, G + 2, 3 + 6 / 32 + .004, 0, 0], ['xrayon', 15, G + 3, 3.02, 0, 0],
    ['ventilator', 4.5, G + 1, 13, 0, 0], ['pumptower', 6, G + 1, 13, 0, 0], ['dialysis', 7.5, G + 1, 13, 1, 0], ['ventilator', 9, G + 1, 13, 1, 0], ['pumptower', 10.5, G + 1, 13, 1, 0],
    ['anesthesia', 15, G + 1, 13, 0, 0], ['backtable', 18, G + 1, 13, 0, 0], ['mayostand', 20.5, G + 1, 13, 0, 0], ['kickbucket', 22, G + 1, 13.5, 0, 0], ['suctionstand', 23.5, G + 1, 13, 0, 0], ['instrspill', 19, G + 1, 15, 0, 0],
    ['anesthesia', 26, G + 1, 13, 1, 0], ['backtable', 27.5, G + 1, 15.5, 1, 0], ['mayostand', 24.5, G + 1, 15.5, 1, 0],
    ['boiler', 6, G + 1, 24, 0, 0], ['boiler', 11, G + 1, 24, 1, 0], ['ahu', 20, G + 1, 27.5, 0, Math.PI], ['pumpset', 15, G + 1, 20, 0, 0], ['pumpset', 15, G + 1, 22, 1, 0], ['breaker', 28.5, G + 1, 24, 0, -Math.PI / 2], ['breaker', 28.5, G + 1, 22.5, 1, -Math.PI / 2],
    ['transformer', 26, G + 1, 19, 0, 0], ['fueltank', 23, G + 1, 21, 0, 0], ['exptank', 18, G + 1, 19, 0, 0], ['cylrack', 28.4, G + 1, 27.5, 1, -Math.PI / 2], ['bmspanel', 29 - 7 / 32 - .004, G + 2.2, 19.5, 1, -Math.PI / 2], ['bmspanel', 29 - 7 / 32 - .004, G + 2.2, 20.6, 0, -Math.PI / 2]];
  for (const [t, x, y, z, v, ry] of P) out[t] = !!put(t, x, y, z, v, ry).g;
  out.icuboom = !!put('icuboom', 12, G + 5 - top('icuboom'), 12, 0, 0).g; put('icuboom', 15, G + 5 - top('icuboom'), 11, 1, 0);
  const sb = (x, y, z, id, st = 0) => { S.a = [x, y, z]; S.b = [x, y, z]; __bt.fill(id); if (st) W.setState(x, y, z, st); };
  // pipes under the slab: a lagged run with a drop, a steel run with a valve, a gauge and a tee, a red fire main rising, copper gas lines on the wall
  for (let x = 4; x <= 13; x++) sb(x, G + 4, 19, B.pipeLagged); sb(13, G + 3, 19, B.pipeLagged); sb(13, G + 2, 19, B.pipeLagged);
  for (let x = 4; x <= 12; x++) sb(x, G + 4, 17, x === 7 ? B.pipeValve : x === 10 ? B.pipeGauge : B.pipeSteel); for (let z = 15; z <= 16; z++) sb(9, G + 4, z, B.pipeSteel);
  for (let y = G + 1; y <= G + 4; y++) sb(27, y, 17, B.pipeFire); for (let x = 22; x <= 26; x++) sb(x, G + 4, 17, B.pipeFire);
  for (let x = 23; x <= 28; x++) { sb(x, G + 3, 29, B.pipeCopper); } sb(22, G + 3, 29, B.pipeCopper); sb(22, G + 2, 29, B.pipeCopper);
  // ducts: a galvanized trunk with a grille and a branch, a lagged run that drops to the floor
  for (let x = 3; x <= 12; x++) sb(x, G + 4, 28, x === 7 ? B.ductGrille : B.ductRun); sb(12, G + 4, 27, B.ductRun); sb(12, G + 4, 26, B.ductRun);
  for (let x = 13; x <= 17; x++) sb(x, G + 4, 28, B.ductLagged); for (let y = G + 1; y <= G + 3; y++) sb(17, y, 28, B.ductLagged);
  sb(3, G + 1, 10, B.pipeSteel, 1); // a lone piece placed along z
  const m = (x, y, z) => W.connMask(W.get(x, y, z), x, y, z);
  out.masks = { run: m(6, G + 4, 19), drop: m(13, G + 4, 19), bottom: m(13, G + 2, 19), valve: m(7, G + 4, 17), tee: m(9, G + 4, 17), rise: m(27, G + 2, 17), lone: m(3, G + 1, 10), duct: m(5, G + 4, 28), ductTee: m(12, G + 4, 28), ductDrop: m(17, G + 4, 28) };
  const ct = W.decor.find(o => o.type === 'ctscan'); out.ctCells = ct.cc ? ct.cc.length : 0; out.ctBlocked = W.get(7, G + 1, 7) === B.collide;
  return out; }, G));
const shot = async (n, x, y, z, yaw, pitch, ms = 2200) => { await ev(([x, y, z, yaw, pitch]) => __dbg.tp(x, y, z, yaw, pitch), [x, y, z, yaw, pitch]); await wait(ms); await p.screenshot({ path: '/tmp/wt/bc_' + n + '.png' }); };
await shot('rad', 12, G + 2.4, 12.5, Math.PI + .1 - Math.PI, -.3);
await shot('ct', 7.6, G + 1.8, 11.2, Math.PI - .25 - Math.PI, -.2);
await shot('ctoff', 25.4, G + 1.8, 11, Math.PI + .1 - Math.PI, -.2);
await shot('icu', 7.5, G + 1.7, 16.5, Math.PI - Math.PI, -.25);
await shot('or', 20, G + 1.9, 18, Math.PI + .2 - Math.PI, -.45);
await shot('or2', 25.5, G + 1.8, 18.5, Math.PI - Math.PI, -.4);
await shot('plant', 8, G + 2.2, 14.5, -.15 - Math.PI, -.05);
await shot('plant2', 21, G + 2.2, 15, -.35 - Math.PI, -.05);
await shot('pipes', 8, G + 2.4, 15.5, .1 - Math.PI, .45);
await shot('ducts', 9, G + 2.2, 24, -.3 - Math.PI, .35);
await shot('plant3', 23, G + 1.8, 17.5, -2.6 - Math.PI, -.1);
await shot('elec', 25.5, G + 1.7, 22.5, -Math.PI / 2, -.15);
await shot('ahu', 20, G + 1.7, 23.5, Math.PI, -.1);
await shot('cyl', 25.5, G + 1.7, 27, -Math.PI / 2 - .3, -.15);
await shot('pump', 15, G + 1.7, 17.8, Math.PI, -.55);
ok('remove', await ev(G => { const W = __wd.Wd, o = W.decor.find(q => q.type === 'ctscan'); __bt.removeDecorObj(o); return W.get(7, G + 1, 7); }, G));
ok('errors', errs.slice(0, 5));
console.log('BATCHBC ' + JSON.stringify(R));
