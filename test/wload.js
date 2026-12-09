// World load wait: a new foothills world only starts once the ground and the trees around the spawn are built (or after 40 s).
const R = {}; const ok = (k, v) => { R[k] = v; console.log('STEP ' + k + ' ' + JSON.stringify(v)); }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
await wait(1500); await ev(() => sessionStorage.setItem('df_boot_gen', 'foothills_test')); await p.reload();
await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 }); await wait(1000);
await p.click('#play'); await wait(500); await p.fill('#wName', 'Load'); await p.selectOption('#wGen', 'foothills_test'); await p.click('#wCreate'); await wait(2000);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) await p.click('#ccGo');
const t0 = Date.now(); const seen = await ev(() => { const c = document.getElementById('wload'); return c && c.style.display !== 'none' ? document.getElementById('wloadT').textContent : null; }); ok('cover', seen); await wait(3000); await p.screenshot({ path: '/tmp/wt/wload_cover_' + (process.env.TAG || 'd') + '.png' });
await p.waitForFunction(() => document.getElementById('wload') && document.getElementById('wload').style.display === 'none', null, { timeout: 120000, polling: 500 });
ok('started', { s: Math.round((Date.now() - t0) / 1000), cover: await ev(() => document.getElementById('wload').style.display), forest: await ev(async () => (await import('/js/world/forest.js')).forestStats()) });
await ev(() => { const st = document.createElement('style'); st.textContent = 'body > *:not(#gl) { visibility: hidden !important }'; document.head.appendChild(st); }); await wait(1500); await p.screenshot({ path: '/tmp/wt/wload.png' });
ok('errors', errs);
