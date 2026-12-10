// Cutting up logs lying on the ground (Lucas 2026-12-10): a fallen-log prop and a storm-fallen tree near spawn on the Foothills map are cut
// up with a saw (prompt, timed task, logs + sticks given), stay gone after their column unloads and reloads, and the save lists them.
const R = {}; const ok = (k, v) => { R[k] = v; console.log(k, JSON.stringify(v)); }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400))); p.on('console', m => { if (m.type() === 'warning' && /terrain|far/i.test(m.text())) errs.push('WARN ' + m.text().slice(0, 300)); });
const SIZE = process.env.SIZE || '4096';
await wait(1000); await ev(([s, seed]) => { sessionStorage.setItem('df_boot_gen', 'foothills'); sessionStorage.setItem('df_boot_size', s); if (seed) sessionStorage.setItem('df_boot_seed', seed); }, [SIZE, process.env.SEED || '']); await p.reload();
const tb = Date.now(); await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 }); ok('bootMs', Date.now() - tb);
ok('boot', await ev(async () => { const { state, hooks } = await import('/js/core/state.js'), W = __wd.Wd; return [state.manifest.gen, state.manifest.size, state.manifest.seed, W.W, W.D, W.LAZY, hooks.fhInfo && hooks.fhInfo()]; }));
await p.click('#play'); await wait(500); await p.fill('#wName', 'B5' + (Date.now() % 1000)); await p.selectOption('#wGen', SIZE === '2048' ? 'foothills_s' : 'foothills'); await p.click('#wCreate'); await wait(2500);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) { await p.click('#ccGo'); }
const tl = Date.now(); await p.waitForFunction(() => window.__wd && __wd.state.playing, null, { timeout: 300000 }); ok('loadMs', Date.now() - tl);

// cut up logs lying on the ground (fallen-log props and storm-fallen trees) with a saw
const T = await ev(async () => { const P = __dbg.P, W = __wd.Wd; let best = {}; for (const o of W.decor) { const k = o.type === 'fallenlog' ? 'prop' : (o.type.startsWith('mt_') && o.v === 6) ? 'tree' : null; if (!k) continue; const d = Math.hypot(o.x - P.pos.x, o.z - P.pos.z); if (!best[k] || d < best[k].d) best[k] = { d, x: o.x, y: o.y, z: o.z, ry: o.ry || 0, type: o.type, v: o.v }; } return best; });
ok('found', T);
for (const kind of ['prop', 'tree']) { const L = T[kind]; if (!L) { ok(kind, 'none near'); continue; }
  const r = await ev(async ([L, kind]) => { const THREE = await import('three'), { hooks } = await import('/js/core/state.js'), I = await import('/js/game/inventory.js'), W = __wd.Wd, P = __dbg.P;
    if (!I.slots.some(s => s && s.k === 'saw')) I.give('saw', 1, true); const sel = I.slots.findIndex(s => s && s.k === 'saw'); if (sel >= 0 && sel < 9) (await import('/js/core/state.js')).state.sel = sel;
    const c = Math.cos(L.ry), s = Math.sin(L.ry), mid = kind === 'prop' ? [L.x, L.z] : [L.x - s * 3, L.z - c * 3], side = kind === 'prop' ? [-s, -c] : [c, -s];
    const ex = mid[0] + side[0] * 1.8, ez = mid[1] + side[1] * 1.8; let y = 92; while (y > 0 && !W.solid(Math.floor(ex), y, Math.floor(ez))) y--;
    const yaw = Math.atan2(-(mid[0] - ex), -(mid[1] - ez)); __dbg.tp(ex, y + 1.05, ez, yaw, -.5);
    await new Promise(r => setTimeout(r, 1500)); const eye = new THREE.Vector3(P.pos.x, P.pos.y + 1.6, P.pos.z), tgt = new THREE.Vector3(mid[0], L.y + .4, mid[1]), dir = tgt.clone().sub(eye).normalize();
    const before = I.slots.reduce((n, s) => n + (s && s.k === W.B.log ? s.n : 0), 0), prompt = hooks.treePrompt(eye, dir), used = hooks.treeUse(eye, dir);
    const has = () => W.decor.some(o => Math.abs(o.x - L.x) < .01 && Math.abs(o.z - L.z) < .01 && o.type === L.type);
    const t0 = Date.now(); while (has() && Date.now() - t0 < 90000) await new Promise(r => setTimeout(r, 500));
    const after = I.slots.reduce((n, s) => n + (s && s.k === W.B.log ? s.n : 0), 0), sticks = I.slots.reduce((n, s) => n + (s && s.k === 'sticks' ? s.n : 0), 0);
    return { prompt, used, gone: !has(), secs: Math.round((Date.now() - t0) / 1000), logs: after - before, sticks, goneKeys: W.decorGone.size }; }, [L, kind]);
  ok(kind, r); }
// it stays gone when its column is dropped and rebuilt, and the save carries it
const back = await ev(async ([T]) => { const W = __wd.Wd, P = __dbg.P, hx = P.pos.x, hz = P.pos.z; __dbg.tp(Math.min(W.W - 40, hx + 700), 90, hz, 0, 0); await new Promise(r => setTimeout(r, 8000)); __dbg.tp(hx, P.pos.y + 4, hz, 0, 0); await new Promise(r => setTimeout(r, 8000));
  const has = L => L && W.decor.some(o => Math.abs(o.x - L.x) < .01 && Math.abs(o.z - L.z) < .01 && o.type === L.type); await __dbg.save(); const s = __dbg.snap();
  return { propBack: has(T.prop), treeBack: has(T.tree), unloads: (await import('/js/core/state.js')).hooks.fhInfo().unloads, saved: s.tr && s.tr._gone }; }, [T]);
ok('afterReload', back);
ok('errors', errs.slice(0, 5)); console.log('LOGS ' + JSON.stringify(R));
