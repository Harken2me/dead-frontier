// Wear comparison wall: 5 levels side by side for plaster, wallpaper, concrete and brick, outdoors in daylight.
const ev = (f, a) => p.evaluate(f, a);
await p.waitForTimeout(2000);
await p.click('#studioB'); await p.waitForTimeout(400);
await p.fill('#spName', 'Wear Wall'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P, null, { timeout: 120000 });
await p.waitForTimeout(2500);
await ev(() => { const { Wd, state } = __wd, B = Wd.B, G = Wd.GY, z0 = 8; state.rain = state.rainTgt = 0; const mats = [B.plaster, B.wallpaper, B.concrete, B.brick];
  for (let lv = 0; lv < 5; lv++) for (let i = 0; i < 4; i++) for (let y = G + 1; y <= G + 3; y++) for (let dx = 0; dx < 1; dx++) { const x = 4 + lv * 5 + i; Wd.set(x, y, z0, mats[i]); Wd.setWear(x, y, z0, lv); }
  for (let lv = 0; lv < 5; lv++) for (let x = 4 + lv * 5; x < 8 + lv * 5; x++) for (let z = z0 + 1; z < z0 + 4; z++) { Wd.set(x, G, z, B.tile); Wd.setWear(x, G, z, lv); }
  __tpl.W.showAdded({ doors: [], furniture: [], decor: [], signs: [], cars: [], items: [] }, [0, 0, 0, Wd.W - 1, 0, Wd.D - 1]); __dbg.t = 15 * 60; });
await ev(() => __dbg.tp(15.5, __wd.Wd.GY + 2.2, 17.5, 0, -.18));
await p.waitForTimeout(1500); await p.screenshot({ path: '/tmp/wt/levels.png' });
await ev(() => __dbg.tp(20.5, __wd.Wd.GY + 2, 11.5, 0, -.05)); await p.waitForTimeout(900); await p.screenshot({ path: '/tmp/wt/close.png' });
