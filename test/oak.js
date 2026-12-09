// Master oak (Lucas's reference V2) in Developer Studio: validation numbers, one tree on flat ground shot from the front, rear,
// both sides, above and below the canopy, the bare structure, a scale check next to an infected and 1 m blocks, the root flare
// and a junction close-up; then the same tree on a slope (roots following the ground) and a frame-time sample.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Oak'); await p.click('#spPre button[data-k="large"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
ok('report', await ev(async () => { const T = await import('/js/world/treemodel.js'); const t = performance.now(); const r = T.treeReport('oak_master'); return { ...r, ms: Math.round(performance.now() - t) }; }));
// place: the tree, a 2 m block column and a 1 m block for scale, an infected standing at the trunk
ok('place', await ev(async G => { const D = await import('/js/world/decor.js'), W = __wd.Wd, { state } = await import('/js/core/state.js'), Z = await import('/js/game/zombies.js'), S = await import('/js/studio/studio.js').catch(() => null);
  const o = { type: 'mtree', x: 64.5, y: G + 1, z: 64.5, ry: 0, sd: 5, cond: 2, v: 0 }; const t = performance.now(); W.decor.push(o); D.decorVisual(o); const ms = performance.now() - t;
  const cells = (await import('/js/world/treemodel.js')).treeSolidCells(o); for (const [x, y, z] of cells) if (!W.get(x, y, z)) W.set(x, y, z, W.B.collide);
  for (let y = 1; y <= 2; y++) W.set(68, G + y, 67, W.B.brick); W.set(70, G + 1, 67, W.B.planks); (await import('/js/core/render.js')).rebuildLoaded();
  state.enemies = false; let zz = null; try { zz = Z.makeZombie(66.6, 66.2, 'walker'); } catch (e) { zz = String(e); }
  let tris = 0; o.g.levels.forEach((l, i) => { let n = 0; l.object.traverse(m => { if (m.isMesh && m.geometry.index) n += m.geometry.index.count / 3; }); if (i === 0) tris = n; });
  window.__oak = o; return { ms: Math.round(ms), tris, lodTris: o.g.levels.map(l => { let n = 0; l.object.traverse(m => { if (m.isMesh && m.geometry.index) n += m.geometry.index.count / 3; }); return n; }), collide: cells.length, zombie: !!zz }; }, G));
const shot = async (n, x, y, z, yaw, pit, t = 11 * 60) => { await ev(([x, y, z, yaw, pit, t]) => { __dbg.t = t; __dbg.tp(x, y, z, yaw, pit); }, [x, y, z, yaw, pit, t]); await wait(3500); await p.screenshot({ path: '/tmp/wt/oak_' + n + '.png' }); };
await ev(() => { const st = document.createElement('style'); st.textContent = 'body > *:not(#gl) { visibility: hidden !important }'; document.head.appendChild(st); });
await ev(async () => { const { state } = await import('/js/core/state.js'); state.fly = true; state.noclip = true; state.weatherLock = 'clear'; });
await p.keyboard.press('9'); /* empty hand: no held block in the shots */
const C = [64.5, G + 1, 64.5], H = 8.5;
await shot('front', C[0], C[1] + 6, C[2] + 30, 0, -.1);
await shot('rear', C[0], C[1] + 6, C[2] - 30, Math.PI, -.1);
await shot('left', C[0] - 30, C[1] + 6, C[2], -Math.PI / 2, -.1);
await shot('right', C[0] + 30, C[1] + 6, C[2], Math.PI / 2, -.1);
await shot('above', C[0], C[1] + 34, C[2] + 9, 0, -1.3);
await shot('below', C[0] + 2.5, C[1] + 1.6, C[2] + 3.5, .4, 1.05);
await shot('flare', C[0] - 2.2, C[1] + 1.5, C[2] - 4.2, Math.PI + .45, -.45);
await shot('junction', C[0] + 1, C[1] + 2.4, C[2] + 3.6, .25, .62);
await shot('scale', C[0] + 7, C[1] + 1.7, C[2] + 9, .55, .05);
await shot('evening', C[0] - 22, C[1] + 4, C[2] + 20, -.83, -.05, 18 * 60 + 40);
await ev(async () => { const D = await import('/js/world/decor.js'), o = window.__oak; o.v = 1; D.decorVisual(o); });
await shot('bare_front', C[0], C[1] + 6, C[2] + 26, 0, -.05);
await shot('bare_three', C[0] + 18, C[1] + 9, C[2] + 18, Math.PI / 4, -.15);
await shot('bare_roots', C[0] + 3, C[1] + 2.2, C[2] + 4, .6, -.55);
// slope: a second oak on a hillside of 1 m and half steps, roots should follow the ground
ok('slope', await ev(async G => { const D = await import('/js/world/decor.js'), W = __wd.Wd; for (let z = 92; z < 124; z++) for (let x = 40; x < 90; x++) { const h = Math.round((x - 40) * .22); for (let y = 1; y <= h; y++) W.set(x, G + y, z, y === h ? W.B.grass : W.B.dirt); if (((x - 40) * .22) % 1 > .5 && h) W.setState(x, G + h, z, W.HALF); }
  (await import('/js/core/render.js')).rebuildLoaded(); const gx = 64, gz = 108, h = Math.round((gx - 40) * .22); const o = { type: 'mtree', x: gx + .5, y: G + 1 + h, z: gz + .5, ry: .6, sd: 6, cond: 2, v: 1 }; W.decor.push(o); D.decorVisual(o); window.__oak2 = o; return h; }, G));
await shot('slope_bare', 64.5 - 1, G + 1 + R.slope + 2, 108.5 + 9, -.15, -.35);
await ev(async () => { const D = await import('/js/world/decor.js'), o = window.__oak2; o.v = 0; D.decorVisual(o); });
await shot('slope', 64.5 + 14, G + 1 + R.slope + 4, 108.5 + 16, .7, -.15);
// frame time with the oak in view (headless software GL: only for comparing, not a phone number)
ok('frame', await ev(async () => { __dbg.tp(64.5, __wd.Wd.GY + 3, 94.5, 0, 0); const ts = []; let last = performance.now(); for (let i = 0; i < 30; i++) { await new Promise(r => requestAnimationFrame(r)); const n = performance.now(); ts.push(n - last); last = n; } ts.sort((a, b) => a - b); return { median: Math.round(ts[15]), worst: Math.round(ts[29]) }; }));
ok('errors', errs.slice(0, 5)); console.log('OAK ' + JSON.stringify(R));
