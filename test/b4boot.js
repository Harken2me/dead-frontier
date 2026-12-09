const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
await wait(1500); await ev(() => sessionStorage.setItem('df_boot_gen', 'foothills_test')); await p.reload();
await p.waitForFunction(() => !document.getElementById('play').disabled && window.__dbg, null, { timeout: 300000 }); await wait(1500);
await p.click('#play'); await wait(500); await p.fill('#wName', 'W' + Date.now() % 1000); await p.selectOption('#wGen', 'foothills_test'); await p.click('#wCreate'); await wait(2500);
if (await ev(() => document.getElementById('charOv').classList.contains('show'))) { await p.click('#ccGo'); await wait(2500); }
await p.waitForFunction(() => window.__wd && __wd.state.playing, null, { timeout: 300000 });
await ev(() => { const W = __wd.Wd; window.__top = (a, c) => { for (let y = W.H - 1; y > 0; y--) { const v = W.get(a, y, c); if (v && !W.isPlant(v) && W.DEF[v].solid) return y; } return 0; }; });
