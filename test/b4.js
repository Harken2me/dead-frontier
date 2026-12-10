// Phase B4: water. Boots the foothills, counts water (river, creeks, pond, swamp pools, ditch), checks every water cell is held in
// (no open side into air except creek steps), then takes shots: river, bridge log jam, a creek with its steps, the farm pond, a swamp
// pool, the flipped car, sunset on the river and underwater. QUICK=1 skips shots. Shots in /tmp/wt/b4_*.png.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
await wait(1500); await ev(() => sessionStorage.setItem('df_boot_gen', 'foothills_test')); await p.reload();
await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 }); await wait(1500);
await p.click('#play'); await wait(500); await p.fill('#wName', 'B4' + (Date.now() % 1000)); await p.selectOption('#wGen', 'foothills_test'); await p.click('#wCreate'); await wait(2500);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) { await p.click('#ccGo'); await wait(2500); }
await p.waitForFunction(() => window.__wd && __wd.state.playing, null, { timeout: 300000 });
// the world the game booted (so cars, props and their visuals are the real ones); SEED=n regenerates another seed instead (props without visuals)
const SEED = process.env.SEED ? +process.env.SEED : await ev(async () => (await import('/js/core/state.js')).state.manifest.seed >>> 0);
if (process.env.SEED) ok('gen', await ev(async S => { const M = await import('/js/world/manifest.js'); const t = performance.now(); await M.runGenerator({ gen: 'foothills_test', seed: S }); (await import('/js/core/render.js')).rebuildLoaded(); return Math.round(performance.now() - t); }, SEED));
ok('seed', SEED);
ok('water', await ev(async S => { const T = await import('/js/world/terrain.js'), W = __wd.Wd, P = T.planFoothills(S); window.__P = P; const c = [0, 0, 0, 0], leaks = [], steps = { n: 0 };
  for (let z = 0; z < P.D; z++) for (let x = 0; x < P.W; x++) { const L = P.wlev[z * P.W + x]; if (L < 0) continue; for (let y = L; y >= 0; y--) { const id = W.get(x, y, z); if (!W.isLiquid(id)) break; c[W.DEF[id].liquid]++;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (!W.inb(x + a, y, z + b)) continue; const n = W.get(x + a, y, z + b); if (W.isLiquid(n) || W.solid(x + a, y, z + b)) continue;
      let st = false; for (let k = 1; k <= 4 && !st; k++) { const q = W.get(x + a, y - k, z + b); if (W.isLiquid(q)) st = true; else if (q) break; } if (st || W.solid(x, y - 1, z)) steps.n++; else if (leaks.length < 12) leaks.push([x, y, z, a, b, W.DEF[n].name]); } } }
  return { river: c[1], still: c[2], swamp: c[3], creeks: P.creeks.map(k => [k.pts.length, k.lev[0] - k.lev[k.lev.length - 1], k.pts[0].map(Math.round), k.pts[Math.floor(k.pts.length / 2)].map(Math.round)]), pond: P.pond, steps: steps.n, leaks, shares: T.biomeShares(P) }; }, SEED));
ok('mesh', await ev(async () => { const W = __wd.Wd; let tris = 0, ms = 0, n = 0, worst = 0; const P = __P; const cx = Math.floor(P.roadX(Math.round(P.riverZ(200))) / 16), cz = Math.floor(P.riverZ(200) / 16);
  for (let a = 0; a < 32; a++) for (let b = 0; b < 32; b++) { let has = false; for (let z = b * 16; z < b * 16 + 16 && !has; z += 4) for (let x = a * 16; x < a * 16 + 16; x += 4) if (P.wlev[z * P.W + x] >= 0) { has = true; break; } if (!has) continue;
    const t = performance.now(), g = W.buildChunk(a, b), d = performance.now() - t; ms += d; worst = Math.max(worst, d); n++; tris += g[2].index ? g[2].index.count / 3 : 0; g.forEach(q => q.dispose()); }
  let dm = 0, dn = 0, dw = 0; for (let a = 0; a < 32 && dn < 60; a += 3) for (let b = 0; b < 32 && dn < 60; b += 3) { let has = false; for (let z = b * 16; z < b * 16 + 16 && !has; z += 2) for (let x = a * 16; x < a * 16 + 16; x += 2) if (P.wlev[z * P.W + x] >= 0) { has = true; break; } if (has) continue;
    const t = performance.now(), g = W.buildChunk(a, b), d = performance.now() - t; dm += d; dw = Math.max(dw, d); dn++; g.forEach(q => q.dispose()); }
  return { waterChunks: n, avgMs: +(ms / n).toFixed(1), worstMs: +worst.toFixed(1), waterTris: tris, dryChunks: dn, dryAvgMs: +(dm / dn).toFixed(1), dryWorstMs: +dw.toFixed(1) }; }));
// gameplay: drink from the bank; dig a trench from the river and watch it fill; set a block into the water
/* swimming is checked in test/b4swim.js: on this page (whole map meshed) headless frames are too slow for timed movement */
ok('drink', await ev(async () => { const I = await import('/js/game/interact.js'), PL = await import('/js/game/player.js'), P = PL.P, W = __wd.Wd, Pl = __P, { camera } = await import('/js/core/render.js'), sleep = ms => new Promise(r => setTimeout(r, ms));
  const x = 200; let z = Math.round(Pl.riverZ(x)) - 9; while (!W.isLiquid(W.get(x, 36, z + 1))) z++; while (W.isLiquid(W.get(x, 36, z))) z--; let top = 60; while (!W.solid(x, top, z)) top--; P.pos.set(x + .5, top + 1, z + .5); P.vel.set(0, 0, 0); P.yaw = Math.PI; P.pitch = -.75; P.water = 30; await sleep(800); I.aim();
  const pr = I.promptText(); const w0 = P.water; I.interact(); return { at: [x, top, z], prompt: pr, water: [w0, Math.round(P.water)] }; }));
ok('dig', await ev(async () => { const I = await import('/js/game/interact.js'), W = __wd.Wd, Pl = __P;
  const x = 230; let z = Math.round(Pl.riverZ(x)) - 9; while (!W.isLiquid(W.get(x, 36, z + 1))) z++; /* z = first dry cell north of the water at y 36 */
  const before = W.get(x, 36, z), name = W.DEF[before].name; I.breakBlock({ x, y: 36, z, id: before }); const filled = W.isLiquid(W.get(x, 36, z));
  // a 4-long trench inland at the same height: break each in turn, each fills from the one before
  let n = 0; for (let k = 1; k <= 4; k++) { for (let y = 40; y >= 36; y--) { const id = W.get(x, y, z - k); if (id) I.breakBlock({ x, y, z: z - k, id }); } if (W.isLiquid(W.get(x, 36, z - k))) n++; }
  const high = (() => { const id = W.get(x, 37, z - 4); return id ? W.DEF[id].name : 'air'; })(); /* above the river level stays dry */
  // place a block into the water: it takes the cell
  I.setBlock(x, 36, z - 2, W.B.dirt); const placed = W.DEF[W.get(x, 36, z - 2)].name;
  return { first: name, filled, trench: n, above: high, placed }; }));
ok('pour', await ev(async () => { const I = await import('/js/game/interact.js'), W = __wd.Wd, Pl = __P, sleep = ms => new Promise(r => setTimeout(r, ms));
  const x = 260; let z = Math.round(Pl.riverZ(x)); while (W.isLiquid(W.get(x, 36, z)) || W.isLiquid(W.get(x - 1, 36, z)) || W.isLiquid(W.get(x + 1, 36, z))) z--; /* z = the dry wall at the north edge */ /* a 3 x 3, 3 deep pit behind a 1-cell wall at the water's edge, then open the wall */
  for (let dz = 1; dz <= 3; dz++) for (let dx = -1; dx <= 1; dx++) for (let y = 40; y >= 34; y--) { const id = W.get(x + dx, y, z - dz); if (id && !W.isLiquid(id)) W.set(x + dx, y, z - dz, 0); }
  const cnt = () => { let n = 0; for (let dz = 1; dz <= 3; dz++) for (let dx = -1; dx <= 1; dx++) for (let y = 34; y <= 36; y++) n += W.isLiquid(W.get(x + dx, y, z - dz)) ? 1 : 0; return n; };
  const t0 = cnt(); I.breakBlock({ x, y: 36, z, id: W.get(x, 36, z) }); const t = [cnt()]; for (let k = 0; k < 8; k++) { await sleep(150); t.push(cnt()); } await sleep(3000); t.push(cnt()); return { before: t0, wall: W.DEF[W.get(x, 36, z)].name, pitFilledOverTime: t, of: 27 }; }));
ok('errors', errs.slice(0, 5)); console.log('B4 ' + JSON.stringify(R));
if (!process.env.QUICK) {
  // shot(name, camera x/z, target x/z, height above the ground (or water) under the camera, pitch, time, weather)
  const shot = async (name, x, z, tx, tz, up = 3, pitch = -.25, t = 11 * 60, wx = 'clear') => { await ev(async ([x, z, tx, tz, up, pitch, t, wx]) => { const { state } = await import('/js/core/state.js'), Rr = await import('/js/core/render.js'); state.fly = true; state.weatherLock = wx; __dbg.t = t;
      const W = __wd.Wd; let top = 0; for (let y = W.H - 1; y > 0; y--) { const v = W.get(Math.floor(x), y, Math.floor(z)); if (v && (W.DEF[v].solid || W.isLiquid(v)) && !/eaves|Thin|Tuft/.test(W.DEF[v].name)) { top = y; break; } }
      __dbg.tp(x, top + up, z, Math.atan2(-(tx - x), -(tz - z)), pitch); Rr.streamChunks(x, z, 99, true); }, [x, z, tx, tz, up, pitch, t, wx]); await wait(5000); await p.screenshot({ path: '/tmp/wt/b4_' + name + '.png' }); };
  const I = await ev(() => { const P = __P, bz = Math.round(P.riverZ(Math.round(P.roadX(266)))); return { bx: Math.round(P.roadX(bz)), bz, creeks: P.creeks.map(k => k.pts.map(q => [+q[0].toFixed(1), +q[1].toFixed(1)])), pond: P.pond, cars: __wd.Wd.cars.map(c => [c.x, c.z]),
    sw: (() => { for (let i = 0; i < P.wkind.length; i += 7) if (P.wkind[i] === 3) { let n = 0; for (let k = -3; k <= 3; k++) n += P.wkind[i + k] === 3; if (n >= 6) return [i % P.W, Math.floor(i / P.W)]; } return null; })() }; });
  const rz = x => ev(x => __P.riverZ(x), x), only = process.env.ONLY ? process.env.ONLY.split(',') : null, want = n => !only || only.includes(n);
  const z200 = await rz(200);
  if (want('river')) await shot('river', 200.5, z200 - 18, 214, z200, 3, -.2);
  if (want('bridge')) await shot('bridge', I.bx - 22, I.bz - 16, I.bx, I.bz, 4, -.22);
  if (want('car') && I.cars.length) { const [cx, cz] = I.cars[I.cars.length - 1]; await shot('car', cx - 7, cz - 5, cx, cz, 2.5, -.3); }
  for (let k = 0; k < I.creeks.length; k++) { if (!want('creek' + k)) continue; const c = I.creeks[k], m = Math.floor(c.length * .55), [x, z] = c[m], [x2, z2] = c[Math.min(c.length - 1, m + 18)]; await shot('creek' + k, x - (x2 - x) * .4 + 3, z - (z2 - z) * .4 + 3, x2, z2, 3, -.35); }
  if (want('pond') && I.pond) await shot('pond', I.pond.x - 16, I.pond.z - 12, I.pond.x, I.pond.z, 3, -.22);
  if (want('swamp') && I.sw) await shot('swamp', I.sw[0] - 9, I.sw[1] - 9, I.sw[0], I.sw[1], 3, -.3);
  if (want('sunset')) await shot('sunset', 260.5, (await rz(260)) - 16, 230, await rz(230), 3, -.1, 19 * 60 + 10);
  if (want('under')) await shot('under', 200.5, z200 + .5, 230, z200, -1.6, .05);
}
