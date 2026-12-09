// Master tree species (treegen.js): every species x size x damage builds as one wood piece with no loose leaves; then studio shots:
// the six species side by side, young/mature/old per species, damage states, and a close-up per species.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Trees'); await p.click('#spPre button[data-k="large"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
const SP = ['oak', 'maple', 'birch', 'hickory', 'pine', 'willow'];
// validation of every combination (seed 0) and of a few seeds of the mature trees
ok('valid', await ev(async SP => { const T = await import('/js/world/treemodel.js'), out = {}, bad = [];
  for (const sp of SP) for (const size of ['young', 'mature', 'old']) for (const dmg of ['none', 'dead', 'burned', 'snapped', 'fallen']) { const r = T.treeReport(['gen', sp, size, dmg, 0].join('|')), a = r.after;
    out[sp + '|' + size + '|' + dmg] = [a.wood, a.leaf, a.woodPieces, a.looseClumps, r.joined, r.genMs]; if (a.woodPieces !== 1 || a.looseClumps) bad.push(sp + '|' + size + '|' + dmg); }
  for (const sp of SP) for (let s = 1; s < 4; s++) { const a = T.treeReport(['gen', sp, 'mature', 'none', s].join('|')).after; if (a.woodPieces !== 1 || a.looseClumps) bad.push(sp + '|mature|none|' + s); }
  return { bad, out }; }, SP));
if (process.env.QUICK) { ok('errors', errs.slice(0, 5)); console.log('MT ' + JSON.stringify(R)); } else {
await ev(() => { const st = document.createElement('style'); st.textContent = 'body > *:not(#gl) { visibility: hidden !important }'; document.head.appendChild(st); });
await ev(async () => { const { state } = await import('/js/core/state.js'); state.fly = true; state.noclip = true; state.weatherLock = 'clear'; state.enemies = false; }); await p.keyboard.press('9');
const shot = async (n, x, y, z, yaw, pit, t = 11 * 60) => { await ev(([x, y, z, yaw, pit, t]) => { __dbg.t = t; __dbg.tp(x, y, z, yaw, pit); }, [x, y, z, yaw, pit, t]); await wait(3500); await p.screenshot({ path: '/tmp/wt/mt_' + n + '.png' }); };
const place = list => ev(async ([list, G]) => { const D = await import('/js/world/decor.js'), W = __wd.Wd; for (const o of (window.__mt || [])) { D.removeDecorVisual ? D.removeDecorVisual(o) : (o.g && o.g.parent.remove(o.g)); W.decor.splice(W.decor.indexOf(o), 1); }
  window.__mt = list.map(([t, x, z, v, sd, ry]) => { const o = { type: t, x, y: G + 1, z, ry: ry || 0, v, sd, cond: 2 }; W.decor.push(o); D.decorVisual(o); return o; }); }, [list, G]);
// 1: the six species, mature, in a row (and one person-sized infected for scale)
await place(SP.map((s, i) => ['mt_' + s, 10 + i * 21.5, 60, 0, 1]));
await ev(async G => { const Z = await import('/js/game/zombies.js'); try { Z.makeZombie(52, 66, 'walker'); } catch (e) {} }, G);
await shot('species', 64, G + 9, 110, 0, -.08); await shot('species_l', 10 + 21.5 * 1, G + 7, 86, 0, -.05); await shot('species_r', 10 + 21.5 * 4, G + 7, 86, 0, -.05);
// 2: young / mature / old per species
for (const s of SP) { await place([['mt_' + s, 46, 60, 1, 2], ['mt_' + s, 64, 60, 0, 2], ['mt_' + s, 84, 60, 2, 2]]); await shot('sizes_' + s, 64, G + 8, 92, 0, -.08); }
// 3: damage states: dead, snapped, fallen, burned (oak and pine), and bare structure
for (const s of ['oak', 'pine', 'birch']) { await place([['mt_' + s, 34, 60, 4, 1], ['mt_' + s, 52, 60, 5, 1], ['mt_' + s, 70, 58, 6, 1, .5], ['mt_' + s, 92, 60, 7, 1]]); await shot('damage_' + s, 62, G + 7, 88, 0, -.1); }
// 4: close-ups under the crown and of the trunk base
for (const s of SP) { await place([['mt_' + s, 64, 60, 0, 1]]); await shot('close_' + s, 66.5, G + 2, 66, .4, .45); }
await place([['mt_maple', 64, 60, 10, 1], ['mt_maple', 44, 60, 10, 3]]); await shot('autumn', 56, G + 7, 84, 0, -.08);
ok('frame', await ev(async () => { const ts = []; let last = performance.now(); for (let i = 0; i < 20; i++) { await new Promise(r => requestAnimationFrame(r)); const n = performance.now(); ts.push(n - last); last = n; } ts.sort((a, b) => a - b); return Math.round(ts[10]); }));
ok('errors', errs.slice(0, 5)); console.log('MT ' + JSON.stringify(R)); }
