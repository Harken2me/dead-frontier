const ev = (f, a) => p.evaluate(f, a);
await p.waitForTimeout(2000);
await p.click('#studioB'); await p.waitForTimeout(400);
await p.fill('#spName', 'Wear Wall'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P, null, { timeout: 120000 });
await p.waitForTimeout(2500);
const M = process.env.MAT || 'plaster';
await ev(M => { const { Wd, state } = __wd, B = Wd.B, G = Wd.GY, z0 = 8; state.rain = state.rainTgt = 0;
  for (let x = 4; x < 29; x++) for (let y = G + 1; y <= G + 3; y++) { Wd.set(x, y, z0, B[M]); Wd.setWear(x, y, z0, Math.floor((x - 4) / 5)); }
  for (let x = 4; x < 29; x++) for (let z = z0 - 4; z < z0; z++) { Wd.set(x, G, z, B.tile); Wd.setWear(x, G, z, Math.floor((x - 4) / 5)); }
  __tpl.W.showAdded({ doors: [], furniture: [], decor: [], signs: [], cars: [], items: [] }, [0, 0, 0, Wd.W - 1, 0, Wd.D - 1]); __dbg.t = 14 * 60; }, M);
for (const [i, x] of [[0, 9], [1, 19], [2, 26.5]]) { await ev(x => __dbg.tp(x, __wd.Wd.GY + 2.2, 3.6, Math.PI, -.05), x); await p.waitForTimeout(900); await p.screenshot({ path: '/tmp/wt/lv_' + M + i + '.png' }); }
