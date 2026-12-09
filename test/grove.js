// Foothills master-tree test grove: the trees are placed near the spawn, have colliders, and a shot of the grove.
const R = {}; const ok = (k, v) => { R[k] = v; console.log('STEP ' + k + ' ' + JSON.stringify(v)); }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
await wait(1500); await ev(() => sessionStorage.setItem('df_boot_gen', 'foothills_test')); await p.reload();
await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 }); await wait(1500);
await p.click('#play'); await wait(500); await p.fill('#wName', 'Grove'); await p.selectOption('#wGen', 'foothills_test'); await p.click('#wCreate'); await wait(4000);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) { await p.click('#ccGo'); await wait(3000); }
ok('grove', await ev(() => { const W = __wd.Wd, ts = W.decor.filter(o => /^mt_/.test(o.type)), P = __dbg.P.pos;
  const cc = ts.map(o => { let n = 0; for (let y = 0; y < 4; y++) if (W.get(Math.floor(o.x), Math.floor(o.y) + y, Math.floor(o.z)) === W.B.collide) n++; return n; });
  return { n: ts.length, types: ts.map(o => o.type + ':' + o.v), dist: ts.map(o => Math.round(Math.hypot(o.x - P.x, o.z - P.z))), collide: cc, player: [P.x, P.y, P.z].map(Math.round) }; }));
await ev(() => { const st = document.createElement('style'); st.textContent = 'body > *:not(#gl) { visibility: hidden !important }'; document.head.appendChild(st); });
const ts = R.grove.n ? await ev(() => { const ts = __wd.Wd.decor.filter(o => /^mt_/.test(o.type)); let x = 0, z = 0; for (const o of ts) { x += o.x; z += o.z; } return [x / ts.length, z / ts.length, Math.max(...ts.map(o => o.y))]; }) : null;
if (ts) { await ev(t => { __dbg.tp(t[0] - 16, t[2] + 4, t[1] + 16, -Math.PI / 4 + Math.PI, -.12); }, ts); await wait(8000); await p.screenshot({ path: '/tmp/wt/grove_1.png' });
  await ev(t => { __dbg.tp(t[0] + 2, t[2] + 1.7, t[1] - 10, Math.PI, -.05); }, ts); await wait(6000); await p.screenshot({ path: '/tmp/wt/grove_2.png' }); }
ok('errors', errs);
