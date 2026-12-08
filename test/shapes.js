// Stairs, slabs, panels, railings, ceiling tiles and lights in the studio: build a stairwell, walk up it, place lights at night.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a);
await p.waitForTimeout(2000);
await p.click('#studioB'); await p.waitForTimeout(400);
await p.fill('#spName', 'Shapes'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P, null, { timeout: 120000 });
await p.waitForTimeout(2500);
ok('ids', await ev(() => ['concreteStair', 'concreteSlab', 'steelRail', 'ceilTile', 'plasterPanel'].map(n => __wd.Wd.B[n])));
// stairwell: 4 concrete stairs going north (-z) from z=14 to z=11, landing slab, rails on the west side, a corridor with a ceiling of tiles
await ev(() => { const { Wd, state } = __wd, B = Wd.B, G = Wd.GY; state.rain = state.rainTgt = 0;
  for (let i = 0; i < 4; i++) { for (let x = 14; x < 17; x++) { Wd.set(x, G + 1 + i, 14 - i, B.concreteStair); Wd.setState(x, G + 1 + i, 14 - i, 0); for (let y = G + 1; y < G + 1 + i; y++) Wd.set(x, y, 14 - i, B.concrete); }
    Wd.set(13, G + 1 + i, 14 - i, B.steelRail); Wd.setState(13, G + 1 + i, 14 - i, 3); }
  for (let x = 14; x < 17; x++) for (let z = 8; z < 11; z++) { for (let y = G + 1; y <= G + 4; y++) Wd.set(x, y, z, B.concrete); }
  for (let x = 14; x < 17; x++) { Wd.set(x, G + 5, 10, B.concreteSlab); }
  // corridor: tile floor, plaster walls, ceiling tiles at y G+4, partition, wall facing
  for (let x = 20; x < 28; x++) for (let z = 8; z < 16; z++) { Wd.set(x, G, z, B.tile); Wd.set(x, G + 4, z, B.ceilTile); Wd.set(x, G + 5, z, B.concrete); }
  for (let x = 20; x < 28; x++) for (let y = G + 1; y <= G + 4; y++) { Wd.set(x, y, 8, B.plaster); }
  for (let z = 8; z < 16; z++) for (let y = G + 1; y <= G + 4; y++) { Wd.set(28, y, z, B.plaster); }
  for (let y = G + 1; y <= G + 3; y++) { Wd.set(23, y, 12, B.plasterPanel); Wd.setState(23, y, 12, 1); }
  for (let x = 20; x < 28; x++) { Wd.set(x, G + 1, 9, B.plasterFacing); Wd.setState(x, G + 1, 9, 0); }
  for (let x = 20; x < 28; x++) for (let y = G + 1; y <= G + 3; y++) Wd.setWear(x, y, 8, 2);
  for (let x = 20; x < 28; x++) for (let z = 8; z < 16; z++) Wd.setWear(x, G + 4, z, 3);
  __tpl.W.showAdded({ doors: [], furniture: [], decor: [], signs: [], cars: [], items: [] }, [0, 0, 0, Wd.W - 1, 0, Wd.D - 1]); __dbg.t = 14 * 60; });
// walk up the stairs: start at z=16.5 facing north, hold W
await ev(() => { __dbg.tp(15.5, __wd.Wd.GY + 1, 16.5, 0, -.2); });
await p.waitForTimeout(500);
await p.keyboard.down('KeyW'); await p.waitForTimeout(2600); await p.keyboard.up('KeyW'); await p.waitForTimeout(400);
ok('climbed', await ev(() => [__dbg.P.pos.y.toFixed(2), __dbg.P.pos.z.toFixed(2), __wd.Wd.GY]));
await ev(() => { __dbg.tp(15.5, __wd.Wd.GY + 1, 19.5, 0, -.15); }); await p.waitForTimeout(900); await p.screenshot({ path: '/tmp/wt/stairs.png' });
// placing a stair with the hotbar: faces where the player looks
ok('placeState', await ev(async () => { const D = __dbg, w = ms => new Promise(r => setTimeout(r, ms)); D.slots[8] = { k: __wd.Wd.B.concreteStair, n: 64 }; D.sel(8); D.tp(8.5, __wd.Wd.GY + 1, 20.5, Math.PI / 2, -.7); await w(300);
  const t = D.target; D.place(); await w(100); const x = t.x + t.nx, y = t.y + t.ny, z = t.z + t.nz; return [__wd.Wd.get(x, y, z) === __wd.Wd.B.concreteStair, __wd.Wd.getState(x, y, z)]; }));
// lights at night in the corridor
await ev(() => { __dbg.t = 23 * 60; });
ok('lights', await ev(async () => { const D = __dbg, st = __wd.state, w = ms => new Promise(r => setTimeout(r, ms)); D.slots[7] = { k: 'st_light', n: 1 }; D.sel(7);
  const put = async (kind, mode, x, z, yaw, pitch) => { st.stLight.kind = kind; st.stLight.mode = mode; D.tp(x, __wd.Wd.GY + 1, z, yaw, pitch); await w(150); D.shoot(); };
  await put('panel', 'on', 22.5, 12.5, 0, 1.4); await put('panel', 'flicker', 25.5, 12.5, 0, 1.4); await put('tube', 'dim', 22.5, 14.5, 0, 1.4); await put('bulb', 'on', 26.5, 14.5, 0, 1.4);
  await put('emergency', 'on', 24.5, 10.6, 0, .55); await put('beacon', 'on', 21.5, 10.6, 0, .45); await put('exit', 'on', 26.5, 10.6, 0, .4); await put('worklight', 'on', 21.5, 14.5, 0, -1.2);
  return __wd.Wd.decor.filter(o => o.type === 'light').map(o => o.kind); }));
await ev(() => { __dbg.tp(24.5, __wd.Wd.GY + 1, 15.4, 0, .05); D = null; }).catch(() => {});
await ev(() => { __dbg.tp(24.5, __wd.Wd.GY + 1, 15.4, 0, .05); __dbg.sel(0); });
await p.waitForTimeout(1200); await p.screenshot({ path: '/tmp/wt/lights_night.png' });
await ev(() => { __dbg.t = 14 * 60; }); await p.waitForTimeout(900); await p.screenshot({ path: '/tmp/wt/corridor_day.png' });
// save + reload keeps states and lights
await ev(() => document.getElementById('stSave').click()); await p.waitForTimeout(1500);
const before = await ev(() => [__wd.Wd.bst.size, __wd.Wd.decor.filter(o => o.type === 'light').length]);
await ev(() => location.reload()); await p.waitForTimeout(1500);
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__wd && __dbg.P, null, { timeout: 120000 }); await p.waitForTimeout(3000);
ok('reload', { before, after: await ev(() => [__wd.Wd.bst.size, __wd.Wd.decor.filter(o => o.type === 'light').length]) });
console.log(JSON.stringify(R));
