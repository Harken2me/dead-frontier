// Phase B6: roads and bridges on the large foothills map (SIZE=2048 small, default 4096). Boots it, creates a world, checks the road
// network made it into the blocks (asphalt with overgrowth and paint in its state, half-block grades, bridge deck, culverts, ditches),
// scrapes overgrowth off one road block (the asphalt stays), and takes shots of the roads. QUICK=1 skips shots, ONLY=a,b picks shots.
// Shots in /tmp/wt/b6_*.png.
const R = {}; const ok = (k, v) => { R[k] = v; console.log(k, JSON.stringify(v)); }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400))); p.on('console', m => { if (m.type() === 'warning' && /terrain|far/i.test(m.text())) errs.push('WARN ' + m.text().slice(0, 300)); });
const SIZE = process.env.SIZE || '4096';
await wait(1000); await ev(([s, seed]) => { sessionStorage.setItem('df_boot_gen', 'foothills'); sessionStorage.setItem('df_boot_size', s); if (seed) sessionStorage.setItem('df_boot_seed', seed); }, [SIZE, process.env.SEED || '']); await p.reload();
await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 });
await p.click('#play'); await wait(500); await p.fill('#wName', 'B6' + (Date.now() % 1000)); await p.selectOption('#wGen', SIZE === '2048' ? 'foothills_s' : 'foothills'); await p.click('#wCreate'); await wait(2500);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) { await p.click('#ccGo'); }
await p.waitForFunction(() => window.__wd && __wd.state.playing, null, { timeout: 300000 });
const I = await ev(async () => { const F = await import('/js/world/foothills.js'), M = F.M, net = M.net, pt = (r, s) => { const q = net.pointAt(r, s); return [Math.round(q.x), Math.round(q.z), +q.h.toFixed(1), +q.dx.toFixed(2), +q.dz.toFixed(2)]; };
  const H = net.H, sp = H.spans[0], old = net.roads.find(r => r.gap), hol = net.roads.find(r => /Hollow|Branch|Pike/.test(r.name)), lane = net.roads.find(r => r.kind === 2 && r.len > 120), jx = net.junctions.find(j => j.cross);
  const cul = []; for (const C of M.creeks) for (const [x, z] of C.pts) { const q = M.near(x, z); if (q.k >= 0 && !q.br && q.d < 3) { cul.push([Math.round(x), Math.round(z)]); break; } }
  return { spawn: M.spawn, roads: net.roads.map(r => [r.name, Math.round(r.len), r.kind]).filter(r => r[2] < 2), lanes: net.roads.filter(r => r.kind === 2).length, fx: M.fx.length, piers: M.piers.length,
    bridge: sp ? [pt(H, sp[0]), pt(H, (sp[0] + sp[1]) / 2), pt(H, sp[1])] : null, check: sp ? pt(H, sp[1] + 30) : null, gap: old ? [pt(old, old.gap[0] - 40), pt(old, (old.gap[0] + old.gap[1]) / 2)] : null,
    hollow: hol ? [pt(hol, 220), pt(hol, 300)] : null, lane: lane ? [pt(lane, 4), pt(lane, lane.len / 2)] : null, cross: jx ? [Math.round(jx.x), Math.round(jx.z)] : null, culvert: cul[0] || null,
    river: pt(net.RR, net.RR.len * .3), grade: (() => { let m = 0; for (let i = 1; i < H.n; i++) m = Math.max(m, Math.abs(H.h[i] - H.h[i - 1]) / 4); return +m.toFixed(3); })() }; });
ok('plan', I);
// load a place and wait for its chunks
const goTo = async (x, z, tx, tz, up = 3, pitch = -.2, t = 9 * 60) => { await ev(async ([x, z, tx, tz, up, pitch, t]) => { x = Math.max(20, Math.min(__wd.Wd.W - 20, x)); z = Math.max(20, Math.min(__wd.Wd.D - 20, z)); const { state } = await import('/js/core/state.js'); state.fly = true; state.weatherLock = 'clear'; __dbg.t = t;
    const W = __wd.Wd; let top = 40; for (let y = W.H - 1; y > 0; y--) { const v = W.get(Math.floor(x), y, Math.floor(z)); if (v && (W.DEF[v].solid || W.isLiquid(v)) && !/eaves|Thin|Tuft|collide/.test(W.DEF[v].name)) { top = y; break; } }
    __dbg.tp(x, top + up, z, Math.atan2(-(tx - x), -(tz - z)), pitch); }, [x, z, tx, tz, up, pitch, t]);
  for (let i = 0; i < 16; i++) { await wait(1000); const left = await ev(async () => { const Rr = await import('/js/core/render.js'); return Rr.streamChunks(__dbg.P.pos.x, __dbg.P.pos.z, 4); }); if (!left && i > 3) break; } };
// blocks along a line across the road at the spawn (what the surface is made of)
await goTo(I.spawn[0] + .5, I.spawn[1] + .5, I.spawn[0] + .5, I.spawn[1] + 60, 1.6, -.05);
ok('across', await ev(([x0, z0]) => { const W = __wd.Wd, out = []; for (let dx = -9; dx <= 9; dx++) { const x = x0 + dx; let y = 90; while (y > 0 && !(W.get(x, y, z0) && W.DEF[W.get(x, y, z0)].solid)) y--; const id = W.get(x, y, z0), s = W.getState(x, y, z0), up = W.get(x, y + 1, z0);
  out.push(W.DEF[id].name + (s ? '/' + s : '') + (up ? '+' + W.DEF[up].name : '')); } return out; }, I.spawn));
ok('roadStats', await ev(() => { const W = __wd.Wd, c = {}; let ov = 0, paint = 0, half = 0, n = 0; const P = __dbg.P, x0 = Math.floor(P.pos.x) - 40, z0 = Math.floor(P.pos.z) - 40;
  for (let z = z0; z < z0 + 80; z++) for (let x = x0; x < x0 + 80; x++) for (let y = 30; y < 70; y++) { const id = W.get(x, y, z); if (!id || !W.DEF[id].road) continue; n++; const s = W.getState(x, y, z); if (s & 15) ov++; if (s & 48) paint++; if (s & 64) half++; }
  return { roadBlocks: n, overgrown: ov, painted: paint, half }; }));
// scrape the overgrowth off one road block: aim straight down at it and hold attack
const scrape = await ev(() => { const W = __wd.Wd, P = __dbg.P, x0 = Math.floor(P.pos.x), z0 = Math.floor(P.pos.z);
  for (let r = 1; r < 30; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const x = x0 + dx, z = z0 + dz; for (let y = 30; y < 70; y++) { const id = W.get(x, y, z); if (id && W.DEF[id].road && (W.getState(x, y, z) & 15) && !W.get(x, y + 1, z)) return [x, y, z, W.getState(x, y, z)]; } } return null; });
if (scrape) { const [x, y, z] = scrape; await ev(([x, y, z]) => { __wd.state.fly = false; __dbg.sel(8); __dbg.tp(x + .5, y + 1.2, z + .5, 0, -1.55); }, scrape); await wait(600); const dbgT = []; await ev(() => { __dbg.mouse = true; }); for (let i = 0; i < 10; i++) { await wait(400); dbgT.push(await ev(() => { const t = __dbg.target; return t && [t.x, t.y, t.z, __wd.state.breakT.toFixed(2)]; })); } await ev(() => { __dbg.mouse = false; }); ok('scrapeAim', dbgT);
  ok('scrape', { before: scrape, after: await ev(([x, y, z]) => [__wd.Wd.DEF[__wd.Wd.get(x, y, z)].name, __wd.Wd.getState(x, y, z)], scrape) }); }
ok('decor', await ev(() => { const c = {}; for (const o of __wd.Wd.decor) if (/guardrail|rsign|wreck|sandbags|jersey|roadblock|remains|cone|barrel/.test(o.type)) c[o.type] = (c[o.type] || 0) + 1; return c; }));
ok('errors', errs.slice(0, 6));
if (!process.env.QUICK) { const only = process.env.ONLY ? process.env.ONLY.split(',') : null, want = n => !only || only.includes(n);
  const shot = async (name, x, z, tx, tz, up, pitch, t) => { if (!want(name)) return; await goTo(x, z, tx, tz, up, pitch, t); await wait(1500); await p.screenshot({ path: '/tmp/wt/b6_' + name + '.png' }); };
  const [sx, sz] = I.spawn; await shot('spawn', sx + .5, sz + .5, sx + .5, sz + 60, 1.6, -.04);
  const back = (p, d, side = 0) => [p[0] - p[3] * d - p[4] * side, p[1] - p[4] * d + p[3] * side]; // d metres back along the road, side metres to the right
  if (I.bridge) { const [b0, bm, b1] = I.bridge, sd = back(bm, 0, 46); await shot('bridgeside', sd[0], sd[1], bm[0], bm[1], 14, -.2); const sd2 = back(bm, -14, -44); await shot('bridgeside2', sd2[0], sd2[1], bm[0], bm[1], 14, -.22);
    const bt = back(b0, 30, 6); await shot('bridgetop', bt[0], bt[1], b1[0], b1[1], 7, -.16); const dk = back(bm, 6, 1); await shot('deck', dk[0], dk[1], b1[0] + b1[3] * 20, b1[1] + b1[4] * 20, 1.6, -.12); }
  if (I.check) { const c = back(I.check, 24, -1); await shot('checkpoint', c[0], c[1], I.check[0], I.check[1], 1.8, -.06); }
  if (I.cross) await shot('crossroads', I.cross[0] + 20, I.cross[1] - 20, I.cross[0], I.cross[1], 6, -.2);
  await shot('riverroad', I.river[0] - I.river[3] * 14, I.river[1] - I.river[4] * 14, I.river[0] + I.river[3] * 30, I.river[1] + I.river[4] * 30, 1.6, -.04);
  if (I.gap) await shot('oldbridge', I.gap[0][0], I.gap[0][1], I.gap[1][0], I.gap[1][1], 2.5, -.12);
  if (I.gap) { const g = back(I.gap[1], 0, 30); await shot('gapside', g[0], g[1], I.gap[1][0], I.gap[1][1], 2.5, -.02); }
  if (I.hollow) { const h = back(I.hollow[1], 28); await shot('hollow', h[0], h[1], I.hollow[1][0], I.hollow[1][1], 1.8, -.04); }
  if (I.lane) await shot('lane', I.lane[0][0], I.lane[0][1], I.lane[1][0], I.lane[1][1], 1.8, -.08);
  if (I.culvert) await shot('culvert', I.culvert[0] + 8, I.culvert[1] + 8, I.culvert[0], I.culvert[1], 3, -.3);
  await shot('aerial', sx + 60, sz - 120, sx, sz + 80, 45, -.45); }
console.log('B6', JSON.stringify(R));
