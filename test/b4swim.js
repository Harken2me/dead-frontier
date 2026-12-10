// Phase B4 swimming check (light page, so frames are quick): float, then swim north to the bank and wade out. Needs boot.js-style start; run with gshot like b4.js.
await new (Object.getPrototypeOf(async function(){}).constructor)('p', (await import('fs')).readFileSync(new URL('./b4boot.js', 'file://' + process.env.TESTDIR + '/').pathname, 'utf8'))(p);
await p.evaluate(async () => { const M = await import('/js/world/manifest.js'); await M.runGenerator({ gen: 'foothills_test', seed: 20261209 }); (await import('/js/core/render.js')).rebuildLoaded(); });
const r = await p.evaluate(async () => { const { state } = await import('/js/core/state.js'), PL = await import('/js/game/player.js'), P = PL.P, W = __wd.Wd, T = await import('/js/world/terrain.js'), Pl = T.planFoothills(20261209), sleep = ms => new Promise(r => setTimeout(r, ms));
  state.fly = false; const x = 200, zc = Math.round(Pl.riverZ(x)); const col = []; for (let y = 30; y < 40; y++) col.push(W.DEF[W.get(x, y, zc)].name);
  P.pos.set(x + .5, 37.5, zc + .5); P.vel.set(0, 0, 0); const log = [];
  for (let k = 0; k < 20; k++) { await sleep(150); log.push([+P.pos.y.toFixed(2), +P.vel.y.toFixed(2), P.ground, state.paused, state.playing]); }
  P.yaw = 0; PL.keys.KeyW = true; PL.keys.Space = true; /* swimming takes effort: hold jump to stay up */ const l2 = []; for (let k = 0; k < 80; k++) { await sleep(200); const f = W.get(Math.floor(P.pos.x), Math.floor(P.pos.y + .15), Math.floor(P.pos.z)); l2.push([+(P.pos.z - zc).toFixed(1), +P.pos.y.toFixed(2), P.ground ? 1 : 0, W.isLiquid(f) ? 1 : 0, +(P.climbT||0).toFixed(2)]); if (!W.isLiquid(f) && P.ground) break; }
  PL.keys.KeyW = false; PL.keys.Space = false; const prof = []; for (let dz = 0; dz >= -14; dz--) { let t = 60; while (t > 0 && !W.solid(x, t, zc + dz)) t--; prof.push([dz, t, W.isLiquid(W.get(x, 36, zc + dz)) ? 'w' : '']); }
  return { col, log, l2, prof }; });
console.log(JSON.stringify(r));
