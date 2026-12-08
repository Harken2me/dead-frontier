// Hospital scenes part 3c: a steel ladder up a 6 m wall onto a roof; holding forward climbs, letting go holds on, back climbs down; the ladder is placed facing the wall it is on.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Ladder'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; const box = (a, b, id) => { S.mat = { main: id, floor: id, ceil: id }; S.a = a; S.b = b; __bt.fill(); };
  box([2, G, 2], [29, G, 29], B.concrete); box([8, G + 1, 12], [20, G + 6, 20], B.concrete); __dbg.t = 12 * 60; }, G);
// place the ladder with the hand like a player would: aim at the wall face and place, then the cell above, and so on
ok('placed', await ev(async G => { const W = __wd.Wd, B = W.B, st = __wd.state, out = []; __dbg.slots[2] = { k: B.ladder, n: 64 }; st.sel = 2; st.fly = true;
  for (let y = G + 1; y <= G + 3; y++) { __dbg.tp(14.5, G + 1.05, 9.4, Math.PI, -Math.atan2((G + 1.05 + 1.62) - (y + .5), 2.6)); await new Promise(r => setTimeout(r, 250)); __dbg.place(); await new Promise(r => setTimeout(r, 80)); out.push(W.get(14, y, 11) === B.ladder ? W.getState(14, y, 11) : W.get(14, y, 11)); }
  for (let y = G + 1; y <= G + 6; y++) if (W.get(14, y, 11) !== B.ladder) { const S = __bt.SEL; S.mat = { main: B.ladder, floor: B.ladder, ceil: B.ladder }; S.a = [14, y, 11]; S.b = [14, y, 11]; __bt.fill(); W.setState(14, y, 11, 2); }
  for (let x = 8; x <= 20; x++) for (let z = 10; z <= 10; z++) for (let y = G + 1; y <= G + 6; y++) if (W.get(x, y, z) === B.ladder) { const S = __bt.SEL; S.mat = { main: 0, floor: 0, ceil: 0 }; S.a = [x, y, z]; S.b = [x, y, z]; __bt.fill(); }
  st.fly = false; return out; }, G));
await ev(G => __dbg.tp(14.5, G + 1, 10.4, Math.PI, .1), G); await wait(800);
await p.screenshot({ path: '/tmp/wt/ld_bottom.png' });
await p.keyboard.down('w'); await wait(5000); const mid = await ev(() => +__dbg.P.pos.y.toFixed(2)); await wait(30000); await p.keyboard.up('w');
await wait(800); ok('climbed', [G, mid, await ev(() => [+__dbg.P.pos.y.toFixed(2), +__dbg.P.pos.z.toFixed(2)])]);
await ev(G => __dbg.tp(14.5, G + 3.2, 11.4, Math.PI, .1), G); await wait(1500); ok('holds', await ev(() => +__dbg.P.pos.y.toFixed(2)));
await p.keyboard.down('s'); await wait(9000); await p.keyboard.up('s'); await wait(600); ok('down', await ev(() => +__dbg.P.pos.y.toFixed(2)));
await ev(G => { __wd.state.fly = true; __dbg.tp(12, G + 3, 6, Math.PI * .85, -.15); }, G); await wait(1500); await p.screenshot({ path: '/tmp/wt/ld_side.png' });
ok('errors', errs.slice(0, 5));
console.log('LADDER ' + JSON.stringify(R));
