// Roots on slopes (foothills): for the master trees near the player, how many low root cells hang in the air (> .25 m above the
// ground under them) or sink deep into it, with the lift each tree is actually using, and whether its cached lift is stale
// (worked out as "flat" before the ground around it was there). SHOTS=1 takes shots of the worst trees.
const R = {}; const ok = (k, v) => { R[k] = v; console.log(k, JSON.stringify(v)); }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
await wait(1000); await ev(([seed]) => { sessionStorage.setItem('df_boot_gen', 'foothills'); sessionStorage.setItem('df_boot_size', '2048'); if (seed) sessionStorage.setItem('df_boot_seed', seed); }, [process.env.SEED || '']); await p.reload();
await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 });
await p.click('#play'); await wait(500); await p.fill('#wName', 'RT' + (Date.now() % 1000)); await p.selectOption('#wGen', 'foothills_s'); await p.click('#wCreate'); await wait(2500);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) { await p.click('#ccGo'); }
await p.waitForFunction(() => window.__wd && __wd.state.playing, null, { timeout: 300000 }); await wait(8000);
const probe = () => ev(async () => { const W = __wd.Wd, C = await import('/js/world/treecore.js'), TM = await import('/js/world/treemodel.js'), P0 = __dbg.P.pos, cache = new Map();
  const groundAt = (x, z, y0) => { const X = Math.floor(x), Z = Math.floor(z); for (let y = Math.floor(y0) + 4; y > Math.floor(y0) - 6; y--) { const id = W.get(X, y, Z); if (id && id !== W.B.collide && W.DEF[id].solid && !W.DEF[id].plant && W.DEF[id].nat !== 'leaf') return y + (W.halfAt(X, y, Z) ? .5 : 1); } return y0; };
  let trees = 0, slope = 0, stale = 0, hang = 0, sink = 0, cells = 0; const worst = [];
  for (const o of W.decor) { if (!o.type || !o.type.startsWith('mt_') || o.v === 6 || Math.hypot(o.x - P0.x, o.z - P0.z) > 70) continue; trees++;
    const name = TM.treeModelOf(o).name; let P = cache.get(name); if (!P) { P = C.prepCore(name); cache.set(name, P); } const T = P.T, g0 = o.y;
    let flat = true; for (let a = 0; a < 8 && flat; a++) for (const r of [2, 3.5]) if (Math.abs(groundAt(o.x + Math.cos(a * .785) * r, o.z + Math.sin(a * .785) * r, o.y) - g0) > .01) { flat = false; break; }
    if (!flat) slope++; if (!flat && o._lift === null) stale++; const L = o._lift ? C.liftFn(o._lift) : null, c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0);
    let h = 0, k = 0; const zt = Math.min(T.nz, Math.ceil(1.2 / T.vs) - T.off[2]);
    for (let z = 0; z < zt; z++) for (let y = 0; y < T.ny; y++) for (let x = 0; x < T.nx; x++) { if (!C.isW(T.g[(z * T.ny + y) * T.nx + x])) continue; const wx = (x + T.off[0] + .5) * T.vs, wy = (y + T.off[1] + .5) * T.vs, wz = (z + T.off[2]) * T.vs; if (Math.hypot(wx, wy) < .6 || wz > .8) continue;
      const X = o.x + wx * c - wy * s, Z = o.z - wx * s - wy * c, yy = g0 + wz + (L ? L(wx, wy, wz + T.vs * .5) : 0), gr = groundAt(X, Z, o.y); cells++;
      if (yy > gr + .25) { hang++; h++; } else if (yy + T.vs < gr - .6) { sink++; k++; } }
    if (h) worst.push([h, Math.round(o.x * 10) / 10, Math.round(o.y * 10) / 10, Math.round(o.z * 10) / 10, o.type, flat, o._lift === null]); }
  worst.sort((a, b) => b[0] - a[0]); return { trees, slope, stale, cells, hang, sink, worst: worst.slice(0, 8) }; });
const r1 = await probe(); ok('roots', r1);
if (process.env.SHOTS) for (const [i, w] of r1.worst.slice(0, 3).entries()) { await ev(([x, y, z]) => { __wd.state.fly = true; __dbg.t = 10 * 60; __dbg.tp(x + 3.2, y + 1.2, z + 3.2, Math.atan2(3.2, 3.2), -.35); }, [w[1], w[2], w[3]]); await wait(4000); await p.screenshot({ path: '/tmp/wt/roots_' + (process.env.PRE || '') + i + '.png' }); }
console.log('ERRS', JSON.stringify(errs.slice(0, 10)));
