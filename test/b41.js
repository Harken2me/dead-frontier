// Phase B4.1: rivers, creeks, ponds and wetlands. Boots the foothills, counts water plants and water features, then shots: gravel bar,
// cut bank, riffle, pond (dock, lilies), swamp, marsh, and per creek the stepping stones, log crossing and falls. QUICK=1 = counts only.
// Shots in /tmp/wt/b41_*.png. ONLY=bar,pond,... picks shots.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
await wait(1500); await ev(() => sessionStorage.setItem('df_boot_gen', 'foothills_test')); await p.reload();
await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 }); await wait(1500);
await p.click('#play'); await wait(500); await p.fill('#wName', 'B4' + (Date.now() % 1000)); await p.selectOption('#wGen', 'foothills_test'); await p.click('#wCreate'); await wait(2500);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) { await p.click('#ccGo'); await wait(2500); }
await p.waitForFunction(() => window.__wd && __wd.state.playing, null, { timeout: 300000 });
// the world the game booted (so cars, props and their visuals are the real ones); SEED=n regenerates another seed instead (props without visuals)
const SEED = process.env.SEED ? +process.env.SEED : await ev(async () => (await import('/js/core/state.js')).state.manifest.seed >>> 0);
await ev(async S => { const T = await import('/js/world/terrain.js'); window.__P = T.planFoothills(S); }, SEED);
const I = await ev(() => { const P = __P, W = P.W, far = x => Math.abs(x - P.roadX(Math.round(P.riverZ(x)))) > 45;
  let bx = 0, bb = 0, rx = 0, rr = 0; for (let x = 40; x < W - 40; x++) { if (!far(x)) continue; if (Math.abs(P.bend[x]) > bb) { bb = Math.abs(P.bend[x]); bx = x; } if (P.rifl[x] > rr) { rr = P.rifl[x]; rx = x; } }
  let mw = null; for (let i = 0; i < P.biome.length && !mw; i += 5) if (P.biome[i] === 6) { let n = 0; for (let k = -4; k <= 4; k++) n += P.biome[i + k] === 6 && P.biome[i + k * W] === 6; if (n >= 9) mw = [i % W, Math.floor(i / W)]; }
  const sw = (() => { for (let i = 0; i < P.wkind.length; i += 7) if (P.wkind[i] === 3) { let n = 0; for (let k = -3; k <= 3; k++) n += P.wkind[i + k] === 3; if (n >= 6) return [i % W, Math.floor(i / W)]; } return null; })();
  return { bx, bz: P.riverZ(bx), bs: Math.sign(P.bend[bx]), rx, rz: P.riverZ(rx), pond: P.pond, sw, mw, creeks: P.creeks.map(k => k.pts.map(q => [+q[0].toFixed(1), +q[1].toFixed(1), +q[2].toFixed(2), +q[3].toFixed(2)])) }; });
const counts = await ev(() => { const W = __wd.Wd, c = {}; for (const n of ['lilyPads', 'duckweed', 'pondScum', 'cattails', 'cattailsDead', 'rushes', 'sedge', 'buttonbush']) c[n] = 0; const ids = Object.fromEntries(Object.keys(c).map(n => [W.B[n], n]));
  for (let z = 0; z < 512; z++) for (let x = 0; x < 512; x++) for (let y = 30; y < 80; y++) { const n = ids[W.get(x, y, z)]; if (n) c[n]++; } c.decor = {}; for (const d of W.decor) if (/boulder|roots|fallenlog|tyre/.test(d.type)) c.decor[d.type] = (c.decor[d.type] || 0) + 1; return c; });
console.log('B41 ' + JSON.stringify({ seed: SEED, bend: [I.bx, Math.round(I.bz), I.bs], riffle: [I.rx, Math.round(I.rz)], pond: I.pond, sw: I.sw, mw: I.mw, counts }));
const shot = async (name, x, z, tx, tz, up = 3, pitch = -.25, t = 11 * 60, wx = 'clear') => { await ev(async ([x, z, tx, tz, up, pitch, t, wx]) => { const { state } = await import('/js/core/state.js'), Rr = await import('/js/core/render.js'); state.fly = true; state.weatherLock = wx; __dbg.t = t;
    const W = __wd.Wd; let top = 0; for (let y = W.H - 1; y > 0; y--) { const v = W.get(Math.floor(x), y, Math.floor(z)); if (v && (W.DEF[v].solid || W.isLiquid(v)) && !/eaves|Thin|Tuft/.test(W.DEF[v].name)) { top = y; break; } }
    __dbg.tp(x, top + up, z, Math.atan2(-(tx - x), -(tz - z)), pitch); Rr.streamChunks(x, z, 99, true); }, [x, z, tx, tz, up, pitch, t, wx]); await wait(5000); await p.screenshot({ path: '/tmp/wt/b41_' + name + '.png' }); };
const only = process.env.ONLY ? process.env.ONLY.split(',') : null, want = n => !only || only.includes(n);
if (!process.env.QUICK) { await ev(() => { const st = document.createElement('style'); st.textContent = 'body > *:not(#gl) { visibility: hidden !important }'; document.head.appendChild(st); });
  if (want('bar')) await shot('bar', I.bx + 10, I.bz - I.bs * 14, I.bx - 4, I.bz + I.bs * 7, 6, -.4);
  if (want('cutbank')) await shot('cutbank', I.bx - 6, I.bz + I.bs * 7, I.bx + 3, I.bz - I.bs * 11, 1.8, -.08);
  if (want('riffle')) await shot('riffle', I.rx - 14, I.rz - 13, I.rx + 6, I.rz, 3, -.25);
  if (want('pond') && I.pond) await shot('pond', I.pond.x + 7, I.pond.z - 7, I.pond.x, I.pond.z, 13, -1.05);
  if (want('pond2') && I.pond) await shot('pond2', I.pond.x - I.pond.rx - 5, I.pond.z + 8, I.pond.x + 2, I.pond.z, 7, -.45, 7 * 60 + 20);
  if (want('lily') && I.pond) await shot('lily', I.pond.x + I.pond.rx - 1, I.pond.z + 2, I.pond.x - 3, I.pond.z, 1.6, -.45, 15 * 60);
  if (want('riffle2')) await shot('riffle2', I.rx - 6, I.rz - 6, I.rx, I.rz, 14, -1.0);
  if (want('moon')) await shot('moon', I.rx - 20, I.rz - 9, I.rx + 30, I.rz + 6, 2, -.12, 20 * 60 + 17);
  if (want('moonf')) { await ev(() => { __dbg.t = 20 * 60 + 17; }); await wait(1500); const d = await ev(async () => { const R = await import('/js/core/render.js'); return [R.sun.userData.dir.x, R.sun.userData.dir.z]; });
    const x0 = I.rx - 10, z0 = I.rz - 9; await shot('moonf', x0, z0, x0 + d[0], z0 + d[1], 2, -.12, 20 * 60 + 17); }
  if (want('dusk')) await shot('dusk', I.bx - 4, I.bz - I.bs * 30, I.bx - 20, I.bz - I.bs * 60, 1.8, -.05, 19 * 60 + 30);
  if (want('swamp') && I.sw) await shot('swamp', I.sw[0] - 10, I.sw[1] - 10, I.sw[0], I.sw[1], 2.5, -.2, 9 * 60, 'mist');
  if (want('marsh') && I.mw) await shot('marsh', I.mw[0] - 8, I.mw[1] - 8, I.mw[0] + 4, I.mw[1] + 4, 2, -.15);
  for (let k = 0; k < I.creeks.length; k++) { const c = I.creeks[k], n = c.length;
    if (want('stones' + k)) { const [x, z, dx, dz] = c[Math.floor(n * .35)]; await shot('stones' + k, x - dx * 7 + dz * 3, z - dz * 7 - dx * 3, x, z, 2.2, -.3); }
    if (want('log' + k)) { const [x, z, dx, dz] = c[Math.floor(n * .62)]; await shot('log' + k, x - dx * 7 + dz * 3, z - dz * 7 - dx * 3, x, z, 2, -.2); }
    if (want('fall' + k)) { const m = Math.floor(n * .5), [x, z] = c[m], [x2, z2] = c[Math.min(n - 1, m + 16)]; await shot('fall' + k, x2 + (x2 - x) * .5, z2 + (z2 - z) * .5, x, z, 2.5, -.2); } }
}
console.log('ERR ' + JSON.stringify(errs.slice(0, 5)));
