// Hospital scenes part 3a: building lettering (every style and size, red cross, tool placement with text), hanging corridor signs, dangling cables.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e))); const answers = ['+RIVERSIDE|GENERAL HOSPITAL']; p.on('dialog', d => d.accept(answers.length ? answers.shift() : d.defaultValue()));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Letters'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; S.mat = { main: B.concrete, floor: B.concrete, ceil: B.concrete }; S.a = [2, G, 2]; S.b = [61, G, 61]; __bt.fill(); __dbg.t = 17 * 60;
  S.mat = { main: B.extPanel, floor: B.concrete, ceil: B.concrete }; S.a = [4, G + 1, 10]; S.b = [44, G + 12, 10]; __bt.fill(); S.mat = { main: B.brick || B.extPanel }; S.a = [6, G + 4, 11]; S.b = [40, G + 5, 11]; __bt.fill();
  S.mat = { main: B.drywallCream, floor: B.vinylFleck, ceil: B.ceilTile }; S.a = [4, G, 30]; S.b = [30, G + 4, 38]; __bt.room(); }, G);
// lettering: a big sign on the facade, each style on the wall, the canopy band
ok('letters', await ev(G => { const W = __wd.Wd, out = []; const add = o => { o = { type: 'letters', ry: Math.PI, sd: 3, cond: 2, ...o }; W.decor.push(o); __bt.decorVisual(o); out.push(o.g ? +o.g.children[0].geometry.attributes.position.count : 'none'); };
  add({ text: '+RIVERSIDE|GENERAL HOSPITAL', lh: 1.2, style: 'metal', x: 24, y: G + 8, z: 9.996 });
  add({ text: 'EMERGENCY DEPARTMENT', lh: .7, style: 'white', x: 24, y: G + 4.2, z: 10 + 2 + .004 - 2 });
  ['metal', 'white', 'red', 'bronze', 'painted'].forEach((s, i) => add({ text: 'ER ' + s.toUpperCase(), lh: .5, style: s, x: 8 + i * 7, y: G + 1.5, z: 9.996, cond: i === 4 ? 3 : 2 })); return out; }, G));
await ev(G => __dbg.tp(24, G + 4, -8, Math.PI, .02), G); await wait(2500); await p.screenshot({ path: '/tmp/wt/p3_facade.png' });
await ev(G => __dbg.tp(18, G + 1.7, 3, Math.PI, 0), G); await wait(1800); await p.screenshot({ path: '/tmp/wt/p3_styles.png' });
// hanging signs and cables in the corridor room
ok('hang', await ev(G => { const W = __wd.Wd; const L = [{ type: 'hangsign', v: 0, x: 10, z: 34 }, { type: 'hangsign', v: 2, x: 16, z: 34 }, { type: 'hangsign', v: 5, x: 22, z: 34, cond: 3 }, { type: 'ceilcables', x: 13, z: 32 }, { type: 'ceilcables', x: 19, z: 36, sd: 9 }];
  for (const o of L) { Object.assign(o, { y: G + 4, ry: 0, sd: o.sd || 4, cond: o.cond || 2 }); W.decor.push(o); __bt.decorVisual(o); } return L.map(o => !!o.g); }, G));
await ev(G => __dbg.tp(16, G + 1.6, 37.5, 0, .15), G); await wait(2200); await p.screenshot({ path: '/tmp/wt/p3_hang.png' });
// tool: put up lettering on the facade with a typed text, then a hanging sign under the ceiling
ok('tool', await ev(async G => { const st = __wd.state; Object.assign(st.stLetters, { lh: .8, style: 'red' }); st.stProp.type = 'letters'; st.stProp.ck = null; __dbg.slots[3] = { k: 'st_prop', n: 1 }; st.sel = 3; __dbg.tp(36, G + 1, 4, Math.PI, .25);
  await new Promise(r => setTimeout(r, 300)); const n = __wd.Wd.decor.length; __dbg.shoot(); await new Promise(r => setTimeout(r, 150)); const o = __wd.Wd.decor[__wd.Wd.decor.length - 1];
  st.stProp.type = 'hangsign'; __dbg.tp(26, G + 1, 34, 0, 1.3); await new Promise(r => setTimeout(r, 300)); __dbg.shoot(); await new Promise(r => setTimeout(r, 150)); const h = __wd.Wd.decor[__wd.Wd.decor.length - 1];
  return [__wd.Wd.decor.length - n, o.text, o.style, o.lh, +o.z.toFixed(3), h.type, +h.y.toFixed(2)]; }, G));
await ev(() => { __dbg.slots[3] = null; __wd.state.sel = 8; });
ok('errors', errs.slice(0, 5));
console.log('PROPS3 ' + JSON.stringify(R));
