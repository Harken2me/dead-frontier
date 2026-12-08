// Ground plane must not show inside dug holes; double jump toggles flying in the studio.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Dig'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
await ev(G => { const S = __bt.SEL; S.mat = { main: 0 }; S.a = [30, G - 2, 30]; S.b = [33, G, 33]; __bt.fill(); __dbg.t = 13 * 60; __dbg.tp(31.5, G + 3, 36, 0, -.7); }, G);
await wait(2500); await p.screenshot({ path: '/tmp/wt/dig.png' });
ok('far', await ev(async () => { const { scene } = await import('/js/core/render.js'); const m = scene.children.find(o => o.geometry?.type === 'ShapeGeometry'); return !!m; }));
ok('st', await ev(() => [__wd.state.studio, __wd.state.playtest, __wd.state.playing, typeof __wd.state.onDoubleJump])); const f0 = await ev(() => __wd.state.fly);
await p.keyboard.press('Space'); await wait(120); await p.keyboard.press('Space'); await wait(600); const f1 = await ev(() => __wd.state.fly);
await p.keyboard.press('Space'); await wait(120); await p.keyboard.press('Space'); await wait(600); const f2 = await ev(() => __wd.state.fly);
await p.keyboard.press('Space'); await wait(900); await p.keyboard.press('Space'); await wait(600); const f3 = await ev(() => __wd.state.fly);
const dj = () => ev(() => { for (let i = 0; i < 2; i++) { dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); } return __wd.state.fly; });
const g1 = await dj(); await wait(500); const g2 = await dj();
ok('fly', [f0, f1, f2, f3, g1, g2]); ok('errors', errs.slice(0, 5));
console.log('DIG ' + JSON.stringify(R));
