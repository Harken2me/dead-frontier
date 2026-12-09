// Tree felling (felling.js): chop a notch on the south side, back cut from the north, the oak falls south onto two infected,
// lands, the stump shows rings; buck it into logs, clear the branches; save and reload the tree state. Shots of each stage.
const R = {}; const ok = (k, v) => { R[k] = v; console.log('STEP ' + k + ' ' + JSON.stringify(v)); }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Fell'); await p.click('#spPre button[data-k="large"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
await ev(() => { const st = document.createElement('style'); st.textContent = 'body > *:not(#gl) { visibility: hidden !important }'; document.head.appendChild(st); });
ok('place', await ev(async G => { const D = await import('/js/world/decor.js'), W = __wd.Wd, TM = await import('/js/world/treemodel.js'), { state } = await import('/js/core/state.js');
  const o = { type: 'mt_oak', x: 64.5, y: G + 1, z: 64.5, ry: 0, v: 0, sd: 1, cond: 2 }; W.decor.push(o); D.decorVisual(o); const cc = TM.treeSolidCells(o); for (const [x, y, z] of cc) if (!W.get(x, y, z)) W.set(x, y, z, W.B.collide);
  for (let x = 60; x <= 69; x++) W.set(x, G + 1, 74, W.B.fence || W.B.planks); (await import('/js/core/render.js')).rebuildLoaded(); window.__o = o; state.enemies = false; state.weatherLock = 'clear';
  const Z = await import('/js/game/zombies.js'); window.__z = [Z.makeZombie(64.6, 71, 'walker'), Z.makeZombie(63.8, 75.5, 'walker')]; for (const z of window.__z) { z.state = 'idle'; z.frozen = true; }
  __dbg.give('fireaxe', 1); const i = __dbg.slots.findIndex(s => s && s.k === 'fireaxe'); __dbg.sel(i); return { cc: cc.length, slot: i, fence: !!W.B.fence }; }, G));
// stand south of the trunk (z + 1.3), facing north (yaw 0 looks -z), chop at waist height
// strokes through the real hook (camera ray, tool table), one per call: headless frames are too slow to swing in real time
const chop = async (x, z, yaw, until, max) => ev(async ([x, y, z, yaw, until, max]) => { const { state, hooks } = await import('/js/core/state.js'), I = await import('/js/game/interact.js'); const o = window.__o; let n0 = (o.cut || []).length, strokes = 0;
  for (; strokes < max; strokes++) { const yy = yaw + [-.22, 0, .22, -.11, .11][strokes % 5]; __dbg.tp(x, y, z, yy, -.25); await new Promise(r => requestAnimationFrame(r)); I.aim(); state.atkCD = 0; hooks.treeHit('fireaxe', .1, true, I.eyeV, I.dirV); if (until === 'fell' ? o.fell : (o.cut || []).length - n0 >= until) { strokes++; break; } }
  return { cut: (o.cut || []).length, fell: !!o.fell, strokes }; }, [x, G + 1, z, yaw, until, max]);
const beside = (G, t, off, h = 1, pitch = -.35) => ev(([G, t, off, h, pitch]) => { const o = window.__o, F = o._F, hg = [o.x + F.hinge[0], o.y + F.hinge[2], o.z - F.hinge[1]], dg = [F.d[0], -F.d[1]], L = F.L;
  const m = [hg[0] + dg[0] * L * t, hg[2] + dg[1] * L * t], n = [-dg[1], dg[0]], x = m[0] + n[0] * off, z = m[1] + n[1] * off, yaw = Math.atan2(-(m[0] - x), -(m[1] - z)); __dbg.tp(x, G + h, z, yaw, pitch); return [x, z, yaw]; }, [G, t, off, h, pitch]);
ok('notch', await chop(64.5, 65.9, 0, 50, 60));
await ev(G => __dbg.tp(66.2, G + 1.6, 66.6, .85, -.2), G); await wait(2500); await p.screenshot({ path: '/tmp/wt/fell_notch.png' });
ok('back', await chop(64.5, 63.1, Math.PI, 'fell', 90));
await ev(() => { const o = window.__o, F = o._F, d = [F.d[0], -F.d[1]]; window.__z.forEach((z, k) => { const t = k ? 8.5 : 5; z.pos.set(o.x + d[0] * t, z.pos.y, o.z + d[1] * t); z.speed = 0; z.vel.set(0, 0, 0); }); });
await wait(1600); await beside(G, .3, -14, 4, -.05); await wait(300); await p.screenshot({ path: '/tmp/wt/fell_falling.png' });
await p.waitForFunction(() => window.__o._F && window.__o._F.done, null, { timeout: 120000 }).catch(() => {});
ok('landed', await ev(() => { const o = window.__o, F = o._F; return { done: !!(F && F.done), ang: F && +F.ang.toFixed(2), d: F && F.d.map(v => +v.toFixed(2)), L: F && +F.L.toFixed(1), stage: o.fell && o.fell.stage, zhp: window.__z.map(z => z.dead ? 'dead' : Math.round(z.hp)), ring: o._ring && o._ring.map(v => +v.toFixed(2)), notch: F && F.notch, com: F && F.com }; }));
await wait(1500); await beside(G, .45, -11, 5, -.3); await wait(2500); await p.screenshot({ path: '/tmp/wt/fell_down.png' });
await ev(G => __dbg.tp(62.8, G + 2.6, 62.6, Math.PI + .75, -.75), G); await wait(2500); await p.screenshot({ path: '/tmp/wt/fell_stump.png' });
await beside(G, .95, 7, 4, -.4); await wait(2500); await p.screenshot({ path: '/tmp/wt/fell_crown.png' });
// buck and clear through the real interaction (E), with a saw
await beside(G, .25, 1.8, 1, -.5);
ok('buck', await ev(async G => { __dbg.give('saw', 1); const o = window.__o; const F = o._F; const { lookFallen } = await import('/js/game/felling.js'); 
  const cam = (await import('/js/core/render.js')).camera; await new Promise(r => setTimeout(r, 300)); const prompt = __dbg.prompt(); __dbg.ix(); const t = __dbg.getTask(); const TK = await import('/js/game/tasks.js'); if (TK.task) TK.task.t = TK.task.dur - .05; /* headless frames are slow: skip to the end of the task */ return { prompt, task: t && t.label, dur: t && +t.dur.toFixed(1) }; }, G));
await p.waitForFunction(() => window.__o.fell && window.__o.fell.stage >= 2, null, { timeout: 240000 }).catch(() => {});
await wait(1000); await beside(G, .45, -9, 4, -.3); await wait(2500); await p.screenshot({ path: '/tmp/wt/fell_bucked.png' }); await beside(G, .25, 1.8, 1, -.5);
ok('clear', await ev(async G => { await new Promise(r => setTimeout(r, 300)); const prompt = __dbg.prompt(); __dbg.ix(); const t = __dbg.getTask(); const TK = await import('/js/game/tasks.js'); if (TK.task) TK.task.t = TK.task.dur - .05; return { prompt, task: t && t.label }; }, G));
await p.waitForFunction(() => window.__o.fell && window.__o.fell.stage >= 3, null, { timeout: 240000 }).catch(() => {});
ok('items', await ev(() => { const c = k => __dbg.slots.reduce((a, s) => a + (s && s.k === k ? s.n : 0), 0); return { logs: c(__wd.Wd.B.log), sticks: c('sticks'), stage: window.__o.fell.stage }; }));
// save / load round trip of the tree state
ok('persist', await ev(async () => { const { hooks } = await import('/js/core/state.js'); const s = hooks.treeSave(); const o = window.__o; const before = { cut: o.cut.length, stage: o.fell.stage, ring: !!o._ring };
  hooks.treeLoad(undefined); const fresh = !o.fell && !o.cut; hooks.treeLoad(JSON.parse(JSON.stringify(s))); return { bytes: JSON.stringify(s).length, before, fresh, after: { cut: o.cut.length, stage: o.fell && o.fell.stage, ring: !!o._ring, top: !!o._top } }; }));
await beside(G, .3, -8, 3, -.3); await wait(2500); await p.screenshot({ path: '/tmp/wt/fell_cleared.png' });
ok('errors', errs.slice(0, 5)); console.log('FELL ' + JSON.stringify(R));
