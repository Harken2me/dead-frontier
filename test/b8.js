// Phase B8: farmsteads on the foothills map. Boots the 2 km map (SIZE, SEED), lists the farmsteads, flies to one (STEAD index or
// the first with LAYOUT=classic|dairy|small, else the nearest to the spawn) and checks its blocks, furniture, doors and letters
// are there once its columns load; then takes shots: aerial, the yard from the lane, the house front, the barn, inside the house,
// inside the barn. QUICK=1 skips shots, ONLY=a,b picks shots, PRE= name prefix. Shots in /tmp/wt/b8_*.png.
const R = {}; const ok = (k, v) => { R[k] = v; console.log(k, JSON.stringify(v)); }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
const SIZE = process.env.SIZE || '2048', ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null, want = n => !ONLY || ONLY.includes(n), PRE = process.env.PRE || '';
await wait(1000); await ev(([s, seed]) => { sessionStorage.setItem('df_boot_gen', 'foothills'); sessionStorage.setItem('df_boot_size', s); if (seed) sessionStorage.setItem('df_boot_seed', seed); }, [SIZE, process.env.SEED || '']); await p.reload();
await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 });
await p.click('#play'); await wait(500); await p.fill('#wName', 'B8' + (Date.now() % 1000)); await p.selectOption('#wGen', SIZE === '2048' ? 'foothills_s' : 'foothills'); await p.click('#wCreate'); await wait(2500);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) { await p.click('#ccGo'); }
await p.waitForFunction(() => window.__wd && __wd.state.playing, null, { timeout: 300000 });
const I = await ev(async ([want, lay]) => { const F = await import('/js/world/foothills.js'), M = F.M, [sx, sz] = M.spawn;
  const list = M.steads.map(S => ({ i: S.i, side: S.side, layout: S.layout, story: S.story, orchard: S.orchard, h: S.h, ox: S.ox, oz: S.oz, U: S.U, W: S.W, d: Math.round(Math.hypot(S.ox - sx, S.oz - sz)) }));
  let pick = want !== '' ? list[+want] : lay ? list.find(s => s.layout === lay) : list.slice().sort((a, b) => a.d - b.d)[0];
  return { n: list.length, list: list.map(s => `${s.i}:${s.layout}/${s.story}${s.orchard ? '/orchard' : ''} ${s.d}m`), pick, stats: F.fhStats.farmMs, furn: __wd.Wd.furniture.length, doors: __wd.Wd.doors.length, letters: __wd.Wd.letters.length }; }, [process.env.STEAD || '', process.env.LAYOUT || '']);
ok('steads', I);
const S = I.pick, L = (u, w) => [S.ox + .5 + (u - .5) * S.U[0] + (w - .5) * S.W[0], S.oz + .5 + (u - .5) * S.U[1] + (w - .5) * S.W[1]];
const HOUSE = { classic: [-23, 5, 15, 12], dairy: [8, 5, 15, 12], small: [-15, 5, 12, 10] }[S.layout], BARN = { classic: [5, 22, 12, 16], dairy: [-17, 18, 12, 24], small: [4, 20, 10, 12] }[S.layout];
const hm = HOUSE[0] + (HOUSE[2] >> 1), bm = BARN[0] + (BARN[2] >> 1);
// camera at local (u, w), height above the yard, looking at local (tu, tw)
const goTo = async (u, w, tu, tw, up = 1.6, pitch = -.05, t = 10 * 60) => { const [x, z] = L(u, w), [tx, tz] = L(tu, tw);
  await ev(async ([x, z, tx, tz, y, pitch, t]) => { const { state } = await import('/js/core/state.js'); state.fly = true; state.weatherLock = 'clear'; __dbg.t = t; __dbg.tp(x, y, z, Math.atan2(-(tx - x), -(tz - z)), pitch); }, [x, z, tx, tz, S.h + 1 + up, pitch, t]);
  for (let i = 0; i < 25; i++) { await wait(1000); const left = await ev(async () => { const Rr = await import('/js/core/render.js'); return Rr.streamChunks(__dbg.P.pos.x, __dbg.P.pos.z, 4); }); if (!left && i > 2) break; } };
const shot = async (name, ...a) => { if (!want(name)) return; await goTo(...a); if (process.env.HIDEFAR) await ev(async () => { const R = await import('/js/core/render.js'); R.scene.traverse(o => { if (o.userData && o.userData.far) o.visible = false; }); }); await wait(1500); await p.screenshot({ path: '/tmp/wt/b8_' + PRE + name + '.png' }); };
const probe = async () => ok('probe', await ev(async () => { const THREE = await import('three'); const R = await import('/js/core/render.js'); const cam = R.camera.position, out = [], m = new THREE.Matrix4(), v = new THREE.Vector3();
  R.scene.traverse(o => { if (!o.visible || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return; try { const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const gs = g.boundingBox.getSize(new THREE.Vector3());
    const path = []; let p = o; while (p && path.length < 4) { path.push((p.name || p.type) + (p.userData && Object.keys(p.userData).length ? JSON.stringify(p.userData).slice(0, 60) : '')); p = p.parent; }
    if (o.isInstancedMesh) { let near = 0; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld); if (Math.hypot(v.x - cam.x, v.z - cam.z) < 10) near++; } if (near) out.push({ inst: near, path, gsize: [gs.x, gs.y, gs.z].map(q => +q.toFixed(2)), mat: o.material.type }); return; }
    const b = new THREE.Box3().setFromObject(o), s2 = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    if (Math.hypot(c.x - cam.x, c.z - cam.z) > 14 || s2.y < 2.5) return; out.push({ path, size: [s2.x, s2.y, s2.z].map(q => +q.toFixed(2)), c: [c.x, c.y, c.z].map(q => +q.toFixed(1)), mat: o.material && o.material.type }); } catch (e) { } });
  return { cam: [cam.x, cam.y, cam.z], out: out.slice(0, 40) }; }));
await goTo(0, -6, 0, 20, 2);
ok('loaded', await ev(async ([hx, hz, bx, bz, y]) => { const F = await import('/js/world/foothills.js'), W = __wd.Wd, B = W.B, cnt = {}; for (const n of ['barnRed', 'barnGrey', 'barnWhite', 'clapboard', 'clapYellow', 'clapGreen', 'sidingBlue', 'siding', 'tinRoof', 'roofStair', 'rustStair', 'siloStave', 'galvanized', 'hayBale', 'fenceRail', 'fencePost', 'furn', 'doorC', 'doorO', 'crate', 'ladder']) cnt[n] = 0;
  const ids = new Map(Object.keys(cnt).map(n => [B[n], n])); for (let x = Math.min(hx, bx) - 40; x <= Math.max(hx, bx) + 40; x++) for (let z = Math.min(hz, bz) - 40; z <= Math.max(hz, bz) + 40; z++) for (let yy = y - 1; yy < y + 22; yy++) { const v = W.get(x, yy, z); if (ids.has(v)) cnt[ids.get(v)]++; }
  const near = o => Math.hypot(o.x - hx, o.z - hz) < 60; return { blocks: cnt, farm: F.farmInfo(), furnNear: W.furniture.filter(near).length, furnShown: W.furniture.filter(f => near(f) && f.g && f.g.parent).length, doorsNear: W.doors.filter(near).length, doorsShown: W.doors.filter(d => near(d) && d.g && d.g.parent).length,
    decorNear: W.decor.filter(near).length, types: [...new Set(W.decor.filter(near).map(o => o.type))].join(','), lettersNear: W.letters.filter(near).length }; }, [...L(hm, HOUSE[1] + 4), ...L(bm, BARN[1] + 6), S.h]));
if (!process.env.QUICK) {
  await shot('aerial', -30, -34, 2, 22, 34, -.55);
  await shot('lane', 0, -9, 0, 20, 0, -.02);
  await shot('house', hm + (S.layout === 'dairy' ? -4 : 4), HOUSE[1] - 9, hm, HOUSE[1] + 3, 0, .08);
  await shot('barn', bm - 6, BARN[1] - 12, bm, BARN[1] + 4, 0, .14);
  await shot('inside', HOUSE[0] + 5.5, HOUSE[1] + 1.5, HOUSE[0] + 1, HOUSE[1] + 3, 1, -.15);
  await shot('kitchen', HOUSE[0] + 5.5, HOUSE[1] + 5.5, HOUSE[0] + 1, HOUSE[1] + 7.5, 1, -.15);
  await shot('upstairs', HOUSE[0] + 8.5, HOUSE[1] + 6.5, HOUSE[0] + 1, HOUSE[1] + 2, 5, -.15);
  await shot('barnin', bm + .5, BARN[1] + 1.5, bm, BARN[1] + BARN[3], 0, .1);
  await shot('back', bm + 4, BARN[1] + BARN[3] + 8, HOUSE[0], HOUSE[1], 4, -.1);
  await shot('far', 0, -240, 0, 20, 45, -.14);
  await shot('porch', HOUSE[0] - 3, HOUSE[1] - 4, HOUSE[0] + 4, HOUSE[1] - 1, 0, .25);
  if (process.env.PROBE) await probe();
  await shot('porch2', HOUSE[0] + 2, HOUSE[1] - 2, HOUSE[0] - 4, HOUSE[1] - 6, 0, .2);
}
ok('perf', await ev(async () => { const t = []; let last = performance.now(); for (let i = 0; i < 20; i++) { await new Promise(r => requestAnimationFrame(r)); const n = performance.now(); t.push(n - last); last = n; } t.sort((a, b) => a - b); return { med: +t[10].toFixed(1), heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1 }; }));
console.log('ERRS', JSON.stringify(errs.slice(0, 10)));
