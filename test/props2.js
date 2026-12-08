// Hospital scenes part 2: the new props (every look), two new lights and the painted markings; tool placement on wall and ceiling; Hospital tab sections.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Scenes'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; S.mat = { main: B.terrazzo, floor: B.terrazzo, ceil: B.terrazzo }; S.a = [2, G, 2]; S.b = [61, G, 61]; __bt.fill(); __dbg.t = 12 * 60;
  S.mat = { main: B.drywallCream, floor: B.terrazzo, ceil: B.ceilGrid }; S.a = [2, G, 2]; S.b = [40, G + 4, 14]; __bt.room(); }, G);
const NEW = ['blinds', 'poster', 'hclock', 'towelpaper', 'switchplate', 'donorwall', 'hangvines', 'scrubsink', 'pscreen', 'cplanter', 'vent', 'desklamp', 'mug', 'deskset', 'barrier', 'mast', 'dish', 'antenna', 'jugs', 'tarp', 'cases'];
// every look of every new prop: wall ones along the room's back wall, floor ones in rows outside, vents on the ceiling
ok('built', await ev(([G, NEW]) => { const W = __wd.Wd, HP = __bt.HOSP_PROPS, out = []; let wx = 3.5, fx = 4, fz = 20;
  for (const t of NEW) { const M = HP[t], n = M.looks ? M.looks.length : 1; for (let v = 0; v < n; v++) { let o;
      if (M.mount === 'wall') { o = { type: t, x: wx, y: G + (t === 'hangvines' ? 4 : t === 'switchplate' ? 1.8 : 2), z: 3 + (M.d || 1) / 32 + .004, ry: 0, v, sd: 9 + v, cond: 2 }; wx += t === 'donorwall' ? 2 : 1.3; }
      else if (M.mount === 'ceil') { o = { type: t, x: 20 + v * 2, y: G + 4 - .125, z: 8, ry: 0, v, sd: 9, cond: 3 }; }
      else { o = { type: t, x: fx, y: G + 1, z: fz, ry: 0, v, sd: 9 + v, cond: 2 }; fx += t === 'mast' ? 3 : 2.4; if (fx > 58) { fx = 4; fz += 4; } }
      try { W.decor.push(o); __bt.decorVisual(o); out.push(o.g ? 1 : t); } catch (e) { out.push(t + ':' + e.message); } } }
  for (const [k, i] of [['sconce', 0], ['pendant', 1], ['pendant', 2]]) { const o = { type: 'light', kind: k, mode: 'on', x: 30 + i * 3, y: k === 'sconce' ? G + 2.5 : G + 4, z: k === 'sconce' ? 3 : 10, ry: 0, sd: i, cond: 2 }; W.decor.push(o); __bt.decorVisual(o); }
  ['helipad', 'arrow', 'hatch', 'yline', 'crossfloor'].forEach((k, i) => { const o = { type: 'decal', kind: k, w: k === 'helipad' ? 8 : 3, h: k === 'helipad' ? 8 : 3, x: 8 + i * 9, y: G + 1.012, z: 52, ry: Math.PI, floor: true, sd: i }; W.decor.push(o); __bt.decorVisual(o); });
  return out.filter(x => x !== 1); }, [G, NEW]));
await ev(G => __dbg.tp(12, G + 1.6, 12.5, 0, .1), G); await wait(2200); await p.screenshot({ path: '/tmp/wt/p2_wall_a.png' });
await ev(G => __dbg.tp(23, G + 1.6, 12.5, 0, .1), G); await wait(1800); await p.screenshot({ path: '/tmp/wt/p2_wall_b.png' });
await ev(G => { __dbg.t = 21 * 60; __dbg.tp(33, G + 1.6, 12.5, 0, .2); }, G); await wait(2200); await p.screenshot({ path: '/tmp/wt/p2_lights.png' }); await ev(() => { __dbg.t = 12 * 60; });
await ev(G => __dbg.tp(21, G + 1.4, 11, 0, .9), G); await wait(1800); await p.screenshot({ path: '/tmp/wt/p2_vent.png' });
await ev(G => __dbg.tp(16, G + 3, 31, 0, -.35), G); await wait(2200); await p.screenshot({ path: '/tmp/wt/p2_floor_a.png' });
await ev(G => __dbg.tp(42, G + 3, 31, 0, -.35), G); await wait(2200); await p.screenshot({ path: '/tmp/wt/p2_floor_b.png' });
await ev(G => __dbg.tp(28, G + 9, 40, 0, -.25), G); await wait(2200); await p.screenshot({ path: '/tmp/wt/p2_roof.png' });
await ev(G => __dbg.tp(28, G + 16, 63, 0, -.75), G); await wait(2200); await p.screenshot({ path: '/tmp/wt/p2_marks.png' });
// tool: a vent on the ceiling and blinds on the wall through the prop placer
const put = (t, x, y, z, yaw, pitch) => ev(async ([t, x, y, z, yaw, pitch]) => { const st = __wd.state; st.stProp.type = t; st.stProp.ck = null; st.stProp.rot = 0; __dbg.slots[3] = { k: 'st_prop', n: 1 }; st.sel = 3; __dbg.tp(x, y, z, yaw, pitch); await new Promise(r => setTimeout(r, 300)); const n = __wd.Wd.decor.length; __dbg.shoot(); await new Promise(r => setTimeout(r, 120)); const o = __wd.Wd.decor[__wd.Wd.decor.length - 1]; return __wd.Wd.decor.length - n ? [t, +o.x.toFixed(2), +o.y.toFixed(3), +o.z.toFixed(2)] : [t, 'none']; }, [t, x, y, z, yaw, pitch]);
ok('tool', [await put('vent', 10, G + 1, 10, 0, 1.3), await put('blinds', 8, G + 1, 10, Math.PI, .1)]);
await ev(() => { __dbg.slots[3] = null; __wd.state.sel = 8; });
await p.keyboard.press('b'); await wait(500); await p.click('.stCats button[data-c="hospital"]'); await wait(1200);
ok('tab', await ev(() => [...document.querySelectorAll('#stGrid .stHead b')].map(b => b.textContent)));
ok('errors', errs.slice(0, 5));
console.log('PROPS2 ' + JSON.stringify(R));
