// Hospital step 9: infected in hospital outfits (look, label, loot), hospital medicine items (models, use, craft).
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Ward'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
const OUT = ['patient', 'nurse', 'surgeon', 'doctor', 'security'];
ok('spawn', await ev(([G, OUT]) => { const W = __wd.Wd, B = W.B, S = __bt.SEL; S.mat.main = B.vinylFleck; S.a = [0, G, 0]; S.b = [31, G, 31]; __bt.fill(); __dbg.t = 12 * 60;
  const zs = OUT.map((o, i) => { const z = __dbg.makeZombie(10 + i * 1.6, 12, 'walker', { outfit: o, seed: 40 + i }); z.g.rotation.y = 0; z.speed = 0; return z; }); window.__zs = zs; return zs.map(z => [z.L.outfit, z.of]); }, [G, OUT]));
await ev(G => { __dbg.tp(13.2, G + 1, 15.6, 0, -.08); for (const z of window.__zs) { z.pos.z = 12; z.g.rotation.y = Math.PI; } }, G); await wait(700);
await ev(G => { for (const z of window.__zs) { z.pos.z = 12; } }, G);
await p.screenshot({ path: '/tmp/wt/h9_infected.png' });
// kill the nurse and search her
ok('body', await ev(async () => { const z = window.__zs[1]; __dbg.hurtZombie(z, 999, 'body'); await new Promise(r => setTimeout(r, 1500)); const lab = __dbg.zLabel ? __dbg.zLabel(z) : null; __dbg.searchBody(z); await new Promise(r => setTimeout(r, 300)); return [lab, document.querySelector('#lootOv h2, #lootOv .title, #lootOv b')?.textContent, __dbg.CONT.get('z' + z.zid)?.items?.length ?? null]; }));
await ev(() => { document.querySelectorAll('.ov.show').forEach(o => o.classList.remove('show')); __wd.state.paused = false; }); await wait(300);
ok('overlays', await ev(() => [...document.querySelectorAll('.show')].map(e => e.id)));
// medicine: use painkillers and a syringe
ok('use', await ev(async () => { for (const z of __dbg.zombies) z.g.parent && z.g.parent.remove(z.g); __dbg.zombies.length = 0; const P = __dbg.P; P.hp = 40; __dbg.slots[2] = { k: 'painkillers', n: 1 }; __wd.state.sel = 2; const used = __dbg.useItem ? __dbg.useItem(2) : null; await new Promise(r => setTimeout(r, 4000)); return [used, Math.round(P.hp), __dbg.slots[2], __dbg.getTask()]; }));
ok('items', await ev(() => ['painkillers', 'antibiotics', 'syringe', 'saline', 'splint', 'gloves', 'scalpel'].map(k => [k, !!__dbg.iconFor && !!__dbg.iconFor(k)])));
// library: loot items section
await ev(() => document.getElementById('stMenu').click()); await wait(300);
await ev(() => document.querySelector('#stOv .stCats button[data-c="hospital"]').click()); await wait(4000);
await ev(() => [...document.querySelectorAll('#stGrid .stHead')].find(e => e.textContent.startsWith('Loot'))?.scrollIntoView()); await wait(2500);
ok('tab', await ev(() => [...document.querySelectorAll('#stGrid .stHead b')].map(b => b.textContent)));
await p.screenshot({ path: '/tmp/wt/h9_items.png' });
console.log('HOSP9 ' + JSON.stringify(R));
