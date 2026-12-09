// Foothills forest of master trees: no old block trees left, trees stream in (near = own object, far = instanced), timing and shots.
const R = {}; const ok = (k, v) => { R[k] = v; console.log('STEP ' + k + ' ' + JSON.stringify(v)); }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
await wait(1500); await ev(() => sessionStorage.setItem('df_boot_gen', 'foothills_test')); await p.reload();
await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 }); await wait(1500);
await p.click('#play'); await wait(500); await p.fill('#wName', 'Forest'); await p.selectOption('#wGen', 'foothills_test'); await p.click('#wCreate'); await wait(4000);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) { await p.click('#ccGo'); await wait(3000); }
ok('count', await ev(() => { const W = __wd.Wd; let leafBlocks = 0, limbs = 0; for (let z = 0; z < W.D; z += 1) for (let x = 0; x < W.W; x++) for (let y = W.GY - 4; y < W.H; y++) { const v = W.get(x, y, z); if (!v) continue; const n = W.DEF[v].name; if (/Leaves|leaves|Green|Autumn/.test(n) && W.DEF[v].nat === 'leaf' && !W.isPlant(v)) leafBlocks++; if (/Limb$|Branch$|Root$|Log$/.test(n) && !/dead/.test(n)) limbs++; }
  const ts = W.decor.filter(o => o.forest), by = {}; for (const o of ts) { const k = o.type + ':' + o.v; by[k] = (by[k] || 0) + 1; } const models = new Set(ts.map(o => o.type + o.v + ':' + o.sd)).size; return { forest: ts.length, models, leafBlocks, limbs, by }; }));
await ev(() => { const st = document.createElement('style'); st.textContent = 'body > *:not(#gl) { visibility: hidden !important }'; document.head.appendChild(st); });
// a spot inside the forest
const spot = await ev(() => { const W = __wd.Wd, ts = W.decor.filter(o => o.forest && o.v === 0); let best = null, bn = 0; for (let k = 0; k < ts.length; k += 7) { const o = ts[k]; let n = 0; for (const q of ts) if (Math.hypot(q.x - o.x, q.z - o.z) < 25) n++; if (n > bn) { bn = n; best = o; } } return best && [best.x + 3, best.y, best.z + 3, bn]; });
ok('spot', spot);
const F = await ev(async () => (await import('/js/world/forest.js')).forestStats());
ok('stats0', F);
await ev(s => { __dbg.tp(s[0], s[1] + 1.7, s[2], .6, 0); }, spot);
const t0 = Date.now(); let st; for (let k = 0; k < 40; k++) { await wait(1500); st = await ev(async () => (await import('/js/world/forest.js')).forestStats()); if (k > 3 && st.own > 0 && st.pending === 0) break; } ok('streamed', { ...st, s: Math.round((Date.now() - t0) / 1000) });
await wait(3000); await p.screenshot({ path: '/tmp/wt/forest_in.png' });
await ev(s => { __dbg.tp(s[0], s[1] + 1.7, s[2], 2.4, -.05); }, spot); await wait(4000); await p.screenshot({ path: '/tmp/wt/forest_in2.png' });
await ev(s => { __dbg.tp(s[0] - 40, s[1] + 30, s[2] + 40, -Math.PI / 4 + Math.PI, -.45); }, spot); await wait(15000); await p.screenshot({ path: '/tmp/wt/forest_air.png' });
ok('statsAir', await ev(async () => ({ ...(await import('/js/world/forest.js')).forestStats(), mem: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : 0, calls: __dbg.renderer ? __dbg.renderer.info.render.calls : null })));
ok('errors', errs);
