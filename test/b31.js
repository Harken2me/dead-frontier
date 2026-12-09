// Phase B3.1: trees and fields on the hilly foothills map in each weather. Clear midday, sunrise mist, sunset, overcast, haze and fog,
// a valley seen from a ridge at dawn (mist sits low), farm details (fence, ruts, ditch, stubble), an uprooted tree and a storm stand.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
await wait(1500); await ev(() => sessionStorage.setItem('df_boot_gen', 'foothills_test')); await p.reload();
await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 }); await wait(1500);
await p.click('#play'); await wait(500); await p.fill('#wName', 'B31'); await p.selectOption('#wGen', 'foothills_test'); await p.click('#wCreate'); await wait(2500);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) { await p.click('#ccGo'); await wait(2500); }
const SEED = 20261209;
ok('gen', await ev(async S => { const M = await import('/js/world/manifest.js'); const t = performance.now(); await M.runGenerator({ gen: 'foothills_test', seed: S }); const t1 = performance.now(); (await import('/js/core/render.js')).rebuildLoaded(); return [Math.round(t1 - t), Math.round(performance.now() - t1)]; }, SEED));
// floating wood check over the whole map: every wood/leaf cell must reach the ground through wood or leaves
ok('floating', await ev(async () => { const { N18 } = await import('/js/world/trees.js'); const W = __wd.Wd, isT = v => v && W.DEF[v].nat && /tree|leaf/.test(W.DEF[v].nat); let lone = 0, n = 0, ex = null;
  for (let z = 1; z < W.D - 1; z += 1) for (let x = 1; x < W.W - 1; x++) for (let y = W.GY - 4; y < W.H - 1; y++) { const v = W.get(x, y, z); if (!v || W.DEF[v].nat !== 'tree') continue; n++;
    let nb = 0; for (const [a, b, c] of N18) { const q = W.get(x + a, y + b, z + c); if (q && !W.isPlant(q) && ((a !== 0) + (b !== 0) + (c !== 0) === 1 || (W.DEF[q].conn && W.DEF[v].conn))) nb++; } if (!nb) { lone++; ex = [x, y, z, W.DEF[v].name, W.DEF[W.get(x, y - 1, z)]?.name]; } } return { wood: n, isolated: lone, ex }; }));
const pts = await ev(async S => { const T = await import('/js/world/terrain.js'), P = T.planFoothills(S), W = P.W, D = P.D;
  const find = (b, pick) => { let best = null; for (let z = 40; z < D - 40; z += 3) for (let x = 40; x < W - 40; x += 3) { const i = z * W + x; if (P.biome[i] !== T.BIOME[b]) continue; const s = pick(x, z, i); if (!best || s > best[0]) best = [s, x, z]; } return best && [best[1], best[2]]; };
  const nb = (b, x, z) => { let n = 0; for (let dz = -12; dz <= 12; dz += 4) for (let dx = -12; dx <= 12; dx += 4) n += P.biome[(z + dz) * W + x + dx] === T.BIOME[b]; return n; };
  const bz = (() => { let best = 0, bd = 1e9; for (let z = 0; z < D; z++) { const d = P.rivD[z * W + Math.round(P.roadX(z))]; if (d < bd) { bd = d; best = z; } } return best; })();
  return { bridge: [Math.round(P.roadX(bz)), bz], farms: P.farms.map(F => [F.x0, F.z0, F.x1, F.z1]), ridge: find('hills', (x, z, i) => P.hgt[i]), forest: find('forest', (x, z) => nb('forest', x, z) + (T.debug.standAt(x, z) === 'mature' && !T.debug.fire(x, z) ? 100 : 0) + (x * 7 % 3) * .01) }; }, SEED);
ok('pts', pts);
// uprooted tree: a mud/dirt cell lifted at least 2 above the ground column next to a lying log
ok('uprooted', await ev(() => { const W = __wd.Wd, B = W.B; for (let z = 30; z < W.D - 30; z += 1) for (let x = 30; x < W.W - 30; x++) for (let y = W.GY + 2; y < W.H - 8; y++) { const v = W.get(x, y, z); if (v !== B.dirt || !/Root$/.test(W.DEF[W.get(x, y + 1, z)]?.name || '')) continue; return [x, y, z]; } return null; }));
await ev(() => { const W = __wd.Wd; window.__top = (a, c) => { for (let y = W.H - 1; y > 0; y--) { const v = W.get(a, y, c); if (v && !W.isPlant(v) && !/eaves|Thin|Tuft|Limb|Branch/.test(W.DEF[v].name)) return y; } return 0; }; });
ok('half', await ev(() => { const W = __wd.Wd; let n = 0; for (const v of W.bst.values()) if (v & W.HALF) n++; return n; }));
if (process.env.QUICK) { console.log('B31 ' + JSON.stringify(R)); return; }
const shot = async (n, x, z, dy, yaw, pit, o = {}) => { await ev(async ([x, z, dy, yaw, pit, o]) => { const W = __wd.Wd, top = window.__top; const { state } = await import('/js/core/state.js'); state.fly = true; if (o.w) state.weatherLock = o.w; if (o.t != null) __dbg.t = o.t;
    let bx = x, bz = z; if (o.clear !== false) { let found = false; for (let r = 0; r < 40 && !found; r++) for (let dz = -r; dz <= r && !found; dz++) for (let dx = -r; dx <= r && !found; dx++) { const a = x + dx, c = z + dz, h = top(a, c); let ok = true; for (let y = h + 1; y <= h + Math.max(4, dy + 2); y++) { const v = W.get(a, y, c); if (v && !W.isPlant(v)) ok = false; }
      const ey = h + 1 + dy; for (let t = 1; t < 14 && ok; t++) { const q = W.get(Math.floor(a + .5 - Math.sin(yaw) * t), Math.floor(ey + Math.sin(pit) * t), Math.floor(c + .5 - Math.cos(yaw) * t)); if (q && !W.isPlant(q)) ok = false; } if (ok) { bx = a; bz = c; found = true; } } }
    __dbg.tp(bx + .5, (o.abs ?? top(bx, bz)) + 1 + dy, bz + .5, yaw, pit); (await import('/js/core/render.js')).streamChunks(bx, bz, 99, true); }, [x, z, dy, yaw, pit, o]); await wait(5000); await p.screenshot({ path: '/tmp/wt/b31_' + n + '.png' }); };
const F = pts.forest, Rg = pts.ridge, Bb = pts.bridge;
// same forest view, 4 weathers / times
await shot('forest_clear', F[0], F[1], 1.7, .6, -.05, { w: 'clear', t: 12 * 60 });
await shot('forest_sunrise', F[0], F[1], 1.7, .6, -.05, { w: 'mist', t: 6 * 60 + 20 });
await shot('forest_sunset', F[0], F[1], 1.7, 2.2, -.05, { w: 'clear', t: 18 * 60 + 45 });
await shot('forest_overcast', F[0], F[1], 1.7, .6, -.05, { w: 'overcast', t: 13 * 60 });
// valley from the ridge: morning mist lies low, then haze, then heavy fog
await shot('ridge_mist', Rg[0], Rg[1], 16, Math.atan2(-(Bb[0] - Rg[0]), -(Bb[1] - Rg[1])), -.12, { w: 'mist', t: 6 * 60 + 40, clear: false });
await shot('ridge_clear', Rg[0], Rg[1], 16, Math.atan2(-(Bb[0] - Rg[0]), -(Bb[1] - Rg[1])), -.12, { w: 'clear', t: 11 * 60, clear: false });
await shot('ridge_haze', Rg[0], Rg[1], 16, Math.atan2(-(Bb[0] - Rg[0]), -(Bb[1] - Rg[1])), -.12, { w: 'haze', t: 15 * 60, clear: false });
await shot('valley_fog', Bb[0], Bb[1] - 40, 1.7, Math.PI, -.08, { w: 'fog', t: 8 * 60 });
// farm details: fence line along the north edge, ruts, ditch on the south edge, aerial overview
for (const [i, f] of pts.farms.entries()) {
  const [x0, z0, x1, z1] = f, w3 = (x1 - x0) / 3;
  await shot('farm' + i + '_fence', x0 + 10, z0 - 10, 1.7, Math.PI * .85, -.1, { w: 'clear', t: 10 * 60 });
  await shot('farm' + i + '_ruts', Math.round(x0 + 1.5 * w3), z1 + 6, 1.8, 0, -.15, { w: 'clear', t: 16 * 60, clear: false });
  await shot('farm' + i + '_air', x0 - 20, (z0 + z1) >> 1, 26, -Math.PI / 2, -.5, { w: 'clear', t: 10 * 60, clear: false });
}
if (R.uprooted) { const [x, y, z] = R.uprooted; await shot('uprooted', x + 7, z + 7, 1.5, Math.PI * .25 - Math.PI, -.15, { w: 'clear', t: 10 * 60 }); }
{ const hs = await ev(async S => { const T = await import('/js/world/terrain.js'), P = T.planFoothills(S), W = __wd.Wd; let best = null;
    for (let z = 40; z < 470; z += 2) for (let x = 40; x < 470; x += 2) { const b = T.BIOME_NAMES[P.biome[z * 512 + x]]; if (b !== 'meadow' && b !== 'scrub') continue; const sl = P.slope(x, z); if (sl < .35 || sl > .9) continue;
      let n = 0; for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) { const y = Math.round(P.hgt[(z + dz) * 512 + x + dx]); n += W.halfAt(x + dx, y, z + dz) ? 1 : 0; } if (!best || n > best[0]) best = [n, x, z, P.hgt[(z + 6) * 512 + x] > P.hgt[(z - 6) * 512 + x] ? 0 : Math.PI]; }
    return best; }, SEED); ok('halfSpot', hs);
  if (hs) { await shot('half_slope', hs[1], hs[2] + (hs[3] ? -8 : 8), 1.4, hs[3], -.25, { w: 'clear', t: 15 * 60 }); await shot('half_slope_side', hs[1] - 9, hs[2], 1.2, -Math.PI / 2, -.18, { w: 'clear', t: 9 * 60 }); } }
await shot('forest_air', F[0] - 40, F[1] - 40, 30, Math.PI * 1.25, -.5, { w: 'clear', t: 10 * 60, clear: false });
ok('weather', await ev(async () => { const { state } = await import('/js/core/state.js'), { scene } = await import('/js/core/render.js'); return [state.weather, +scene.fog.density.toFixed(4), scene.fog.far]; }));
ok('errors', errs.slice(0, 5)); console.log('B31 ' + JSON.stringify(R));
