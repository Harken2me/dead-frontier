// Phase B2: 512 x 512 m foothills test region. Boots the foothills generator, checks biome shares, determinism, timing and
// memory, draws a top-down biome map and takes shots of the river valley, bridge, farm, ridge, forest, pine wood and wetland.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
await wait(1500); await ev(() => sessionStorage.setItem('df_boot_gen', 'foothills_test')); await p.reload();
await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 }); await wait(1500);
await p.click('#play'); await wait(500); await p.fill('#wName', 'B2'); await p.selectOption('#wGen', 'foothills_test'); await p.click('#wCreate'); await wait(2500);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) { await p.click('#ccGo'); await wait(2500); }
ok('playing', await ev(async () => { const { state } = await import('/js/core/state.js'); return [state.playing, __dbg.cur()?.name, __dbg.zombies.length, __dbg.animals.length]; }));
ok('boot', await ev(async () => { const { state } = await import('/js/core/state.js'), W = __wd.Wd; return [state.manifest.gen, W.W, W.D, W.H, W.GY, W.markers.length]; }));
const SEED = 20261209;
ok('gen', await ev(async S => { const M = await import('/js/world/manifest.js'), T = await import('/js/world/terrain.js');
  let t = performance.now(); await M.runGenerator({ gen: 'foothills_test', seed: S }); const ms1 = performance.now() - t, h1 = M.worldHash(), dec1 = __wd.Wd.decor.length;
  t = performance.now(); await M.runGenerator({ gen: 'foothills_test', seed: S }); const ms2 = performance.now() - t, h2 = M.worldHash();
  await M.runGenerator({ gen: 'foothills_test', seed: S + 1 }); const h3 = M.worldHash(); await M.runGenerator({ gen: 'foothills_test', seed: S });
  const P = T.planFoothills(S); let lo = 1e9, hi = -1e9; for (const h of P.hgt) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
  return { ms: [Math.round(ms1), Math.round(ms2)], same: h1 === h2, differs: h1 !== h3, decor: dec1, shares: T.biomeShares(P), height: [Math.round(lo), Math.round(hi)], farm: P.farm, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null }; }, SEED));
// top-down map: biome colours with hill shading, river line and road
const map = await ev(async S => { const T = await import('/js/world/terrain.js'), P = T.planFoothills(S), W = P.W, D = P.D;
  const col = { forest: [62, 92, 48], pine: [38, 70, 52], meadow: [150, 160, 88], farm: [168, 140, 82], river: [70, 96, 120], bank: [150, 134, 104], wetland: [86, 110, 90], hills: [150, 146, 132], scrub: [128, 122, 80], road: [60, 60, 62] };
  const c = document.createElement('canvas'); c.width = W; c.height = D; const g = c.getContext('2d'), im = g.createImageData(W, D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const i = z * W + x, k = col[T.BIOME_NAMES[P.biome[i]]], sh = x > 0 && z > 0 ? (P.hgt[i] - P.hgt[i - 1 - W]) * .25 : 0, l = Math.max(.55, Math.min(1.35, 1 + sh));
    const o = i * 4; im.data[o] = k[0] * l; im.data[o + 1] = k[1] * l; im.data[o + 2] = k[2] * l; im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0); return c.toDataURL('image/png'); }, SEED);
{ const pg = await ctx.newPage(); await pg.setViewportSize({ width: 1024, height: 1024 }); await pg.setContent('<body style="margin:0;background:#000"><img src="' + map + '" style="width:1024px;height:1024px;image-rendering:pixelated"></body>'); await pg.waitForTimeout(300); await pg.screenshot({ path: '/tmp/wt/b2_map.png' }); await pg.close(); }
ok('spawn', await ev(() => __wd.Wd.spawns.player));
await ev(async () => { (await import('/js/core/render.js')).rebuildLoaded(); });
// look points from the plan: bridge, farm centre, highest ridge cell, a forest, pine and wetland cell
const pts = await ev(async S => { const T = await import('/js/world/terrain.js'), P = T.planFoothills(S), W = P.W, D = P.D, find = (b, pick) => { let best = null; for (let z = 40; z < D - 40; z += 3) for (let x = 40; x < W - 40; x += 3) { const i = z * W + x; if (P.biome[i] !== T.BIOME[b]) continue; const s = pick(x, z, i); if (!best || s > best[0]) best = [s, x, z]; } return best && [best[1], best[2], P.hgt[best[2] * W + best[1]]]; };
  const nb = (b, x, z) => { let n = 0; for (let dz = -12; dz <= 12; dz += 4) for (let dx = -12; dx <= 12; dx += 4) n += P.biome[(z + dz) * W + x + dx] === T.BIOME[b]; return n; };
  const bz = (() => { const x = Math.round(P.roadX(256)); let best = 0, bd = 1e9; for (let z = 0; z < D; z++) { const d = P.rivD[z * W + Math.round(P.roadX(z))]; if (d < bd) { bd = d; best = z; } } return best; })();
  return { bridge: [Math.round(P.roadX(bz)), bz, P.roadH[bz]], farm: P.farm && [(P.farm.x0 + P.farm.x1) >> 1, (P.farm.z0 + P.farm.z1) >> 1, P.hgt[((P.farm.z0 + P.farm.z1) >> 1) * W + ((P.farm.x0 + P.farm.x1) >> 1)]],
    ridge: find('hills', (x, z, i) => P.hgt[i]), forest: find('forest', (x, z) => nb('forest', x, z) + Math.random() * .1), pine: find('pine', (x, z) => nb('pine', x, z)), wetland: find('wetland', (x, z) => nb('wetland', x, z)), meadow: find('meadow', (x, z) => nb('meadow', x, z)), scrub: find('scrub', (x, z) => nb('scrub', x, z)) }; }, SEED);
ok('pts', pts);
// ground-relative camera: find a clear standing spot near (x, z) (no trunk or leaves at head height), then rise dy above the ground
const shot = async (n, x, z, dy, yaw, pit, clear = true) => { await ev(async ([x, z, dy, yaw, pit, clear]) => { const W = __wd.Wd, T = await import('/js/world/terrain.js'), top = (a, c) => { for (let y = W.H - 1; y > 0; y--) { const v = W.get(a, y, c); if (v && !W.isPlant(v) && !W.DEF[v].name.includes('eaves') && !W.DEF[v].name.includes('Thin')) return y; } return 0; };
    let bx = x, bz = z; if (clear) { let found = false; for (let r = 0; r < 40 && !found; r++) for (let dz = -r; dz <= r && !found; dz++) for (let dx = -r; dx <= r && !found; dx++) { const a = x + dx, c = z + dz, h = top(a, c); let ok = true; for (let y = h + 1; y <= h + Math.max(4, dy + 2); y++) { const v = W.get(a, y, c); if (v && !W.isPlant(v)) ok = false; }
      const ey = h + 1 + dy; for (let t = 1; t < 16 && ok; t++) { const q = W.get(Math.floor(a + .5 - Math.sin(yaw) * t), Math.floor(ey + Math.sin(pit) * t), Math.floor(c + .5 - Math.cos(yaw) * t)); if (q && !W.isPlant(q)) ok = false; } if (ok) { bx = a; bz = c; found = true; } } }
    __dbg.tp(bx + .5, top(bx, bz) + 1 + dy, bz + .5, yaw, pit); }, [x, z, dy, yaw, pit, clear]); await wait(4500); await p.screenshot({ path: '/tmp/wt/b2_' + n + '.png' }); };
await ev(async () => { const { state } = await import('/js/core/state.js'); state.fly = true; __dbg.t = 9 * 60 + 30; });
const B = pts.bridge; await shot('bridge', B[0] + 22, B[1] - 22, 5, Math.PI * .75, -.2);
await shot('valley', B[0], B[1] - 45, 1.7, Math.PI, -.12);
if (pts.farm) await shot('farm', pts.farm[0] - 80, pts.farm[1], 3, -Math.PI / 2, -.12);
await shot('ridge', pts.ridge[0], pts.ridge[1], 3, Math.PI * .8, -.18);
for (const k of ['forest', 'pine', 'wetland', 'meadow', 'scrub']) if (pts[k]) await shot(k, pts[k][0], pts[k][1], 1.7, 0.6, -.06);
await shot('air', B[0] - 30, B[1] - 70, 18, Math.PI * .85, -.35, false); await ev(() => { __dbg.t = 18 * 60 + 40; }); await shot('dusk', B[0], B[1] - 45, 1.7, Math.PI, -.12);
// lighting checks Lucas asked for: forest at sunrise and evening, the night sky from a hill, the map edge
await ev(() => { __dbg.t = 5 * 60 + 50; }); await shot('morning_forest', pts.forest[0], pts.forest[1], 1.7, 0.6, -.06);
await ev(() => { __dbg.t = 19 * 60 + 15; }); await shot('evening_forest', pts.forest[0], pts.forest[1], 1.7, 2.2, -.06);
await ev(() => { __dbg.t = 45; }); await shot('night_sky', pts.ridge[0], pts.ridge[1], 2, 2.4, .35);
await ev(() => { __dbg.t = 5 * 60 + 37; }); await shot('dawn_sky', pts.ridge[0], pts.ridge[1], 2, 0.9, .3);
await ev(() => { __dbg.t = 10 * 60; }); await shot('edge', 470, 60, 10, -Math.PI / 2, -.15, false);
ok('quest', await ev(() => document.getElementById('quest').style.display));
ok('errors', errs.slice(0, 5)); console.log('B2 ' + JSON.stringify(R));
