// Phase B3.1: trees and fields on the hilly foothills map in each weather. Clear midday, sunrise mist, sunset, overcast, haze and fog,
// a valley seen from a ridge at dawn (mist sits low), farm details (fence, ruts, ditch, stubble), an uprooted tree and a storm stand.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
await wait(1500); await ev(() => sessionStorage.setItem('df_boot_gen', 'foothills_test')); await p.reload();
await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 }); await wait(1500);
await p.click('#play'); await wait(500); await p.fill('#wName', 'B31S'); await p.selectOption('#wGen', 'foothills_test'); await p.click('#wCreate'); await wait(2500);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) { await p.click('#ccGo'); await wait(2500); }
const SEED = 20261209;
ok('gen', await ev(async S => { const M = await import('/js/world/manifest.js'); const t = performance.now(); await M.runGenerator({ gen: 'foothills_test', seed: S }); (await import('/js/core/render.js')).rebuildLoaded(); return Math.round(performance.now() - t); }, SEED));
await ev(() => { const W = __wd.Wd; window.__top = (a, c) => { for (let y = W.H - 1; y > 0; y--) { const v = W.get(a, y, c); if (v && !W.isPlant(v) && !/eaves|Thin|Tuft|Limb|Branch/.test(W.DEF[v].name)) return y; } return 0; }; });
const pts = await ev(async S => { const T = await import('/js/world/terrain.js'), P = T.planFoothills(S), W = P.W, D = P.D, out = {}, cnt = {};
  for (let z = 60; z < D - 60; z += 2) for (let x = 60; x < W - 60; x += 2) { if (P.biome[z * W + x] !== T.BIOME.forest) continue; let all = true;
    for (let d = -10; d <= 10 && all; d += 5) for (let e = -10; e <= 10; e += 5) if (P.biome[(z + d) * W + x + e] !== T.BIOME.forest) { all = false; break; }
    if (!all) continue; const k = T.debug.fire(x, z) ? 'burned' : T.debug.standAt(x, z); cnt[k] = (cnt[k] || 0) + 1; if (!out[k] || (x * 31 + z * 17) % 97 === 3) out[k] = [x, z]; }
  return { out, cnt }; }, SEED);
ok('stands', pts.cnt);
for (const [k, [x, z]] of Object.entries(pts.out)) { await ev(async ([x, z]) => { const { state } = await import('/js/core/state.js'), R = await import('/js/core/render.js'); state.fly = true; state.weatherLock = 'clear'; __dbg.t = 11 * 60;
  const cx = x - 16, cz = z - 16; __dbg.tp(cx + .5, __top(x, z) + 5, cz + .5, Math.PI * 1.25, -.12); R.streamChunks(cx, cz, 99, true); }, [x, z]); await wait(4000); await p.screenshot({ path: '/tmp/wt/b31s_' + k + '.png' }); }
ok('errors', errs.slice(0, 5)); console.log('B31S ' + JSON.stringify(R));
