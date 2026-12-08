// Hospital scenes part 3b: curtain wall glass (whole, smashed), spandrel panels, glass balcony railing, sliding glass entrance doors (closed, slid open).
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Glass'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
ok('blocks', await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; S.mat = { main: B.terrazzo, floor: B.terrazzo, ceil: B.terrazzo }; S.a = [2, G, 2]; S.b = [61, G, 61]; __bt.fill(); __dbg.t = 17.5 * 60;
  // a lobby front: 3 storeys of curtain wall at z = 20 from x 8 to 30, spandrels between floors, a few smashed panes, doors in the middle
  const box = (a, b, id) => { S.mat = { main: id, floor: id, ceil: id }; S.a = a; S.b = b; __bt.fill(); };
  box([8, G + 1, 20], [30, G + 9, 20], B.curtainGlass); for (const y of [G + 4, G + 8]) box([8, y, 20], [30, y, 20], B.spandrel);
  for (let x = 8; x <= 30; x++) for (let y = G + 1; y <= G + 9; y++) if ((y - G) % 4 && W.hash(x, y, 5) < .15) box([x, y, 20], [x, y, 20], B.curtainGlassBroken);
  box([18, G + 1, 20], [21, G + 2, 20], 0);
  box([8, G + 4, 26], [30, G + 4, 28], B.concrete); box([8, G + 5, 26], [30, G + 5, 26], B.glassRail);
  __dbg.remeshAll && __dbg.remeshAll(); return [B.curtainGlass, B.curtainGlassBroken, B.spandrel, B.glassRail].map(id => W.DEF[id].label); }, G));
await ev(() => { for (let x = 0; x < 64; x += 16) for (let z = 0; z < 64; z += 16) __wd.hooks && 0; });
// sliding double doors with the door tool
ok('door', await ev(async G => { const st = __wd.state; Object.assign(st.stDoor, { style: 'slide', st: 'closed', double: true }); __dbg.slots[3] = { k: 'st_door', n: 1 }; st.sel = 3; __dbg.tp(19.5, G + 1, 16.5, Math.PI, -.42); await new Promise(r => setTimeout(r, 300)); const n = __wd.Wd.doors.length; __dbg.shoot(); await new Promise(r => setTimeout(r, 200));
  __dbg.tp(19.5, G + 1, 13, Math.PI, -.7); await new Promise(r => setTimeout(r, 200)); const added = __wd.Wd.doors.slice(n).map(d => [d.style, d.x, d.y, d.z, d.state, d.axis || 'x']); st.sel = 8; __dbg.slots[3] = null; return added; }, G));
await ev(G => { for (let x = 0; x < 64; x++) for (let z = 0; z < 64; z++) __wd.Wd.set && 0; __dbg.tp(19.5, G + 1.7, 12, Math.PI, .12); }, G); await wait(3000); await p.screenshot({ path: '/tmp/wt/p4_front.png' });
await ev(() => { const W = __wd.Wd; for (const d of W.doors.filter(d => d.style === 'slide')) { d.state = 'open'; d.tgt = Math.PI / 2; } }); await wait(4000);
ok('open', await ev(() => __wd.Wd.doors.filter(d => d.style === 'slide').map(d => +d.g.children[0].position.z.toFixed(2))));
await ev(G => __dbg.tp(19.5, G + 1.7, 16, Math.PI, .05), G); await wait(1800); await p.screenshot({ path: '/tmp/wt/p4_open.png' });
await ev(G => { __wd.state.fly = true; __dbg.tp(19.5, G + 5.8, 31, 0, -.25); }, G); await wait(2200); await p.screenshot({ path: '/tmp/wt/p4_inside.png' });
ok('errors', errs.slice(0, 5));
console.log('PROPS4 ' + JSON.stringify(R));
