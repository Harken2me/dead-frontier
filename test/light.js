// Lighting pass: light shafts through a window wall (every look, day and night), polished floor sheen, tool placement onto the floor.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Light'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
ok('built', await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; __dbg.t = 15 * 60;
  S.mat = { main: B.drywallCream, floor: B.terrazzo, ceil: B.concrete }; S.a = [2, G, 2]; S.b = [30, G + 4, 16]; __bt.room();
  S.mat = { main: B.curtainGlass }; S.a = [3, G + 1, 2]; S.b = [29, G + 3, 2]; __bt.fill(); // window wall on the north side
  S.mat = { main: B.vinylWhite }; S.a = [16, G, 3]; S.b = [29, G, 15]; __bt.fill();
  const HP = __bt.HOSP_PROPS, out = []; for (let v = 0; v < 4; v++) { const o = { type: 'shaft', x: 5 + v * 6, y: G + 1, z: 3.004, ry: 0, v, sd: 3 }; W.decor.push(o); __bt.decorVisual(o); out.push(!!o.g); }
  const l = { type: 'light', kind: 'panel', mode: 'on', x: 22, y: G + 4, z: 10, ry: 0, sd: 1, cond: 2 }; W.decor.push(l); __bt.decorVisual(l);
  return [out, W.DEF[B.terrazzo].shine, W.DEF[B.vinylWhite].shine, !!HP.shaft]; }, G));
await ev(G => __dbg.tp(15, G + 1.6, 15, 0, -.15), G); await wait(2500); await p.screenshot({ path: '/tmp/wt/li_day.png' });
await ev(G => __dbg.tp(22, G + 1.6, 15, 0, -.35), G); await wait(1800); await p.screenshot({ path: '/tmp/wt/li_floor.png' });
await ev(G => { __dbg.t = 21.5 * 60; __dbg.tp(15, G + 1.6, 15, 0, -.15); }, G); await wait(2500); await p.screenshot({ path: '/tmp/wt/li_night.png' });
ok('uDay', await ev(async () => (await import('/js/props.js')).SHAFT_U.uDay.value));
await ev(() => { __dbg.t = 15 * 60; });
// tool: aim at the window wall high up; the shaft should land with its base on the floor
ok('tool', await ev(async G => { const st = __wd.state; st.stProp.type = 'shaft'; st.stProp.ck = null; st.stProp.rot = 0; __dbg.slots[3] = { k: 'st_prop', n: 1 }; st.sel = 3; __dbg.tp(9.5, G + 1.6, 8, 0, .25);
  await new Promise(r => setTimeout(r, 1500)); const n = __wd.Wd.decor.length; __dbg.shoot(); await new Promise(r => setTimeout(r, 1500)); const o = __wd.Wd.decor[__wd.Wd.decor.length - 1];
  const th = new (await import('three')).Vector3(); const P = __dbg.P; const d = [-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch)]; const h = __wd.Wd.raycast(new th.constructor(P.pos.x, P.pos.y + 1.6, P.pos.z), new th.constructor(...d), 9, id => id !== 0);
  return [__wd.Wd.decor.length - n, o.type, +o.y.toFixed(2), +o.z.toFixed(2), document.querySelector('#toast')?.textContent, h && [h.x, h.y, h.z, h.nx, h.ny, h.nz, __wd.Wd.DEF[__wd.Wd.get(h.x, h.y, h.z)].name]]; }, G));
await ev(() => { __dbg.slots[3] = null; __wd.state.sel = 8; });
await p.keyboard.press('b'); await wait(500); await p.click('.stCats button[data-c="hospital"]'); await wait(1200);
ok('inLights', await ev(() => [...document.querySelectorAll('#stGrid .stCell, #stGrid button')].some(b => /Light shaft/.test(b.title || b.textContent))));
ok('errors', errs.slice(0, 5));
console.log('LIGHT ' + JSON.stringify(R));
