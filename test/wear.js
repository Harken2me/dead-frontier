// Wear layer + decal sprayer + gore setting check in the studio. Builds a little ward corner, paints each wear level, sticks decals.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a);
await p.waitForTimeout(2000);
await p.click('#studioB'); await p.waitForTimeout(400);
await p.fill('#spName', 'Wear Test'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P, null, { timeout: 120000 });
await p.waitForTimeout(2500);
// build: concrete floor 12x8, back wall of plaster 12 wide 4 high, side wall of wallpaper, ceiling of plaster
const built = await ev(() => { const { Wd } = __wd, B = Wd.B, G = Wd.GY, x0 = 10, z0 = 10;
  for (let x = x0; x < x0 + 12; x++) for (let z = z0; z < z0 + 8; z++) { Wd.set(x, G, z, B.tile); Wd.set(x, G + 5, z, B.plaster); }
  for (let x = x0; x < x0 + 12; x++) for (let y = G + 1; y <= G + 4; y++) Wd.set(x, y, z0, B.plaster);
  for (let z = z0; z < z0 + 8; z++) for (let y = G + 1; y <= G + 4; y++) Wd.set(x0, y, z, B.wallpaper);
  // wear: back wall columns by level, 3 wide each (clean, worn, abandoned, severe) + ruined on side wall, floor and ceiling abandoned
  for (let x = x0 + 1; x < x0 + 12; x++) for (let y = G + 1; y <= G + 4; y++) Wd.setWear(x, y, z0, Math.min(4, Math.floor((x - x0 - 1) / 2.2)));
  for (let z = z0; z < z0 + 8; z++) for (let y = G + 1; y <= G + 4; y++) Wd.setWear(x0, y, z, 4);
  for (let x = x0; x < x0 + 12; x++) for (let z = z0; z < z0 + 8; z++) { Wd.setWear(x, G, z, 3); Wd.setWear(x, G + 5, z, 3); }
  for (let cz = 0; cz < 2; cz++) for (let cx = 0; cx < 2; cx++) __wd.state && 0; return Wd.wear.size; });
ok('wearCells', built);
await ev(() => { const { Wd } = __wd; for (let x = 8; x < 26; x += 2) for (let z = 8; z < 22; z += 2) window.__md && __md(x, z); });
// remesh via a template round trip helper: mark chunks dirty through the studio wear brush path
await ev(() => { const D = __dbg; D.tp(16.5, __wd.Wd.GY + 1, 16.5, 0, 0); });
await p.waitForTimeout(300);
// use the real wear brush on one block to mark dirty and check the hook
await ev(() => { __wd.state.stWear.lvl = 4; __wd.state.stWear.mask = 0; const i = __dbg.slots.findIndex(s => !s); __dbg.slots[8] = { k: 'st_wear', n: 1 }; __dbg.sel(8); });
await ev(() => { __dbg.tp(16.5, __wd.Wd.GY + 1, 12.6, 0, 0); });
await p.waitForTimeout(400);
ok('target', await ev(() => __dbg.target && [__dbg.target.x, __dbg.target.y, __dbg.target.z]));
await ev(() => __dbg.shoot()); await p.waitForTimeout(200);
ok('painted', await ev(() => { const t = __dbg.target; return t && __wd.Wd.getWear(t.x, t.y, t.z); }));
// force a full remesh so all scripted wear shows
await ev(() => { const { Wd } = __wd; for (let x = 0; x < Wd.W; x += 16) for (let z = 0; z < Wd.D; z += 16) __tpl.W.showAdded({ doors: [], furniture: [], decor: [], signs: [], cars: [], items: [] }, [0, 0, 0, Wd.W - 1, 0, Wd.D - 1]); });
await p.waitForTimeout(800);
// decals: blood on the floor, water on the wall, mold on the ceiling with the sprayer
const dec = await ev(async () => { const D = __dbg, st = __wd.state, P = D.P, w = ms => new Promise(r => setTimeout(r, ms)); D.slots[7] = { k: 'st_decal', n: 1 }; D.sel(7);
  const n0 = __wd.Wd.decor.length; st.stDecal.kind = 'blood'; P.pitch = -1.0; await w(200); D.shoot();
  st.stDecal.kind = 'water'; st.stDecal.w = st.stDecal.h = 2; P.pitch = .25; await w(200); D.shoot();
  st.stDecal.kind = 'mold'; P.pitch = 1.1; await w(200); D.shoot();
  const added = __wd.Wd.decor.slice(n0).map(o => [o.kind, o.floor ? 'floor' : o.ceil ? 'ceil' : 'wall']);
  P.pitch = .25; await w(150); D.place(); const afterRemove = __wd.Wd.decor.length - n0; return { added, afterRemove }; });
ok('decals', dec);
await ev(() => { const D = __dbg, st = __wd.state, P = D.P; st.stDecal.kind = 'water'; P.pitch = .25; D.shoot(); P.pitch = -.05; D.sel(0); });
await p.waitForTimeout(600);
await p.screenshot({ path: '/tmp/wt/wall.png' });
await ev(() => { __dbg.tp(20.5, __wd.Wd.GY + 1, 16.5, Math.PI * .75, .05); });
await p.waitForTimeout(800); await p.screenshot({ path: '/tmp/wt/corner.png' });
await ev(() => { __dbg.P.pitch = 1.2; }); await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/wt/ceiling.png' });
await ev(() => { __dbg.P.pitch = -1.2; }); await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/wt/floor.png' });
// gore setting: off hides blood decals
ok('gore', await ev(() => { __dbg.openSettings('graphics'); const btns = [...document.querySelectorAll('#setL .sbtn button')].map(b => b.textContent); [...document.querySelectorAll('#setL .sbtn button')].find(b => b.textContent === 'Off').click(); document.querySelector('#setOvClose').click();
  const blood = __wd.Wd.decor.filter(o => o.kind === 'blood' && o.g); return { btns, hidden: blood.every(o => !o.g.visible), st: __wd.state.gore }; }));
// save + reload: wear kept
await ev(() => document.getElementById('stSave').click()); await p.waitForTimeout(1500);
const nW = await ev(() => __wd.Wd.wear.size);
await ev(() => location.reload()); await p.waitForTimeout(1500);
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__wd && __dbg.P, null, { timeout: 120000 }); await p.waitForTimeout(3000);
ok('afterReload', { before: nW, after: await ev(() => __wd.Wd.wear.size), decals: await ev(() => __wd.Wd.decor.filter(o => o.type === 'decal').length) });
// library tools tab renders
await ev(() => document.getElementById('stMenu').click()); await p.waitForTimeout(400);
await ev(() => document.querySelector('#stOv .stCats button[data-c="tools"]').click()); await p.waitForTimeout(600);
ok('toolsTab', await ev(() => ({ levels: document.querySelectorAll('[data-lv]').length, decals: document.querySelectorAll('#stDecals .stCell').length })));
await p.screenshot({ path: '/tmp/wt/tools.png' });
await ev(() => { __dbg.openSettings('graphics'); [...document.querySelectorAll('#setL .sbtn button')].find(b => b.textContent === 'Full').click(); document.querySelector('#setOvClose').click(); });
console.log(JSON.stringify(R));
