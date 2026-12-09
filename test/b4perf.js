// Phase B4 phone cost check: at a phone viewport, stand on the river bank and compare draw calls, triangles and GPU-side frame time
// with water shown vs hidden, then walk 80 m along the river timing the chunk streaming step (JS only; headless GL is software).
const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
await new (Object.getPrototypeOf(async function () {}).constructor)('p', (await import('fs')).readFileSync(process.env.TESTDIR + '/b4boot.js', 'utf8'))(p);
const R = await ev(async () => { const { state } = await import('/js/core/state.js'), Rr = await import('/js/core/render.js'), T = await import('/js/world/terrain.js'), W = __wd.Wd, P = T.planFoothills(state.manifest.seed >>> 0), sleep = ms => new Promise(r => setTimeout(r, ms));
  const frames = async n => { const t = []; let last = performance.now(); for (let k = 0; k < n; k++) { await new Promise(r => requestAnimationFrame(r)); const now = performance.now(); t.push(now - last); last = now; } t.sort((a, b) => a - b); return +t[Math.floor(n / 2)].toFixed(1); };
  state.fly = true; state.weatherLock = 'clear'; const x = 200, z = Math.round(P.riverZ(x)) - 14; let top = 60; while (top > 0 && !W.solid(x, top, z)) top--; __dbg.tp(x + .5, top + 2, z + .5, Math.PI, -.2); Rr.streamChunks(x, z, 99, true); await sleep(4000);
  const info = Rr.renderer.info.render, out = {}; await frames(10); out.withWater = { calls: info.calls, tris: info.triangles, frameMs: await frames(30) };
  Rr.matW.visible = false; await frames(10); out.noWater = { calls: info.calls, tris: info.triangles, frameMs: await frames(30) }; Rr.matW.visible = true;
  // walk along the river: time each streaming step that builds chunks
  const steps = []; for (let k = 0; k < 80; k += 2) { const zz = Math.round(P.riverZ(x + k)) - 14; __dbg.tp(x + k + .5, top + 2, zz + .5, -Math.PI / 2, -.2); const t = performance.now(); Rr.streamChunks(x + k, zz, 1); steps.push(performance.now() - t); await new Promise(r => requestAnimationFrame(r)); }
  steps.sort((a, b) => a - b); out.stream = { median: +steps[steps.length >> 1].toFixed(1), worst: +steps[steps.length - 1].toFixed(1) }; return out; });
console.log('B4PERF ' + JSON.stringify(R));
