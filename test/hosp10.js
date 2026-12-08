// Hospital step 10: markers (place, inspect, playtest acts them out, stop restores) and saved templates (save, list, place, delete).
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const answers = []; p.on('dialog', d => d.accept(answers.length ? answers.shift() : d.defaultValue()));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Markers'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
// a small room to save as a template
await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; __dbg.t = 12 * 60; S.mat = { main: B.drywallGreen, floor: B.vinylFleck, ceil: B.ceilTile }; S.a = [4, G, 4]; S.b = [9, G + 4, 9]; __bt.room();
  W.set(6, G + 1, 4, 0); W.set(6, G + 2, 4, 0); __bt.putFurn('hospbed', 5, G + 1, 7, 0, { v: 0 }); __bt.putFurn('bedcab', 8, G + 1, 8, 0, { v: 0 }); }, G);
// markers with the tool
const mark = (kind, x, z, yaw, pitch, extra = {}) => ev(async ([kind, x, z, yaw, pitch, G, extra]) => { Object.assign(__wd.state.stMarker, { kind, ...extra }); __dbg.slots[3] = { k: 'st_marker', n: 1 }; __wd.state.sel = 3; __dbg.tp(x, G + 1, z, yaw, pitch); await new Promise(r => setTimeout(r, 300)); const n = __wd.Wd.markers.length; __dbg.shoot(); await new Promise(r => setTimeout(r, 100)); return __wd.Wd.markers.length - n; }, [kind, x, z, yaw, pitch, G, extra]);
ok('placed', [await mark('player_spawn', 16, 20, 0, -1.2), await mark('infected', 16, 12, 0, -1.2, { outfit: 'nurse', zt: 'walker', n: 3 }), await mark('loot', 20, 16, 0, -1.2, { loot: 'medshelf', rolls: 3 }), await mark('story', 12, 16, 0, -1.2), await mark('infected', 7, 7, 0, -1.3, { outfit: 'patient', n: 1 })]);
ok('markers', await ev(() => __wd.Wd.markers.map(m => [m.id, m.kind, m.outfit || m.loot || '', m.n || m.rolls || 0])));
await ev(G => { __dbg.slots[3] = null; __wd.state.sel = 8; __dbg.tp(16, G + 3, 25, 0, -.4); }, G); await wait(1800);
await p.screenshot({ path: '/tmp/wt/h10_markers.png' });
// inspector on the infected marker
ok('inspect', await ev(async G => { const st = __wd.state; __dbg.slots[4] = { k: 'st_inspect', n: 1 }; st.sel = 4; __dbg.tp(16, G + 1, 13.6, 0, -.3); await new Promise(r => setTimeout(r, 250)); __dbg.shoot(); await new Promise(r => setTimeout(r, 200));
  const el = document.getElementById('stInsp'); const out = [el.querySelector('b')?.textContent, el.querySelector('small')?.textContent, [...el.querySelectorAll('button')].map(b => b.textContent)]; el.classList.remove('show'); return out; }, G));
// playtest: start at the wake marker, infected and loot appear; stop: gone again
ok('playtest', await ev(async G => { const W = __wd.Wd; __bt.startPlaytest(); await new Promise(r => setTimeout(r, 600)); const P = __dbg.P;
  const during = { pos: [+P.pos.x.toFixed(2), +P.pos.z.toFixed(2)], z: __dbg.zombies.length, outfits: __dbg.zombies.map(z => z.L.outfit), items: __dbg.WITEMS.length, markersShown: __wd.state.playtest };
  __bt.stopPlaytest(); await new Promise(r => setTimeout(r, 400)); return { during, after: { z: __dbg.zombies.length, items: __dbg.WITEMS.length, markers: W.markers.length } }; }, G));
// templates: select the room, save it, place a copy elsewhere
await ev(G => { const S = __bt.SEL; S.a = [4, G, 4]; S.b = [9, G + 4, 9]; }, G);
await ev(() => document.getElementById('stMenu').click()); await wait(300); await ev(() => document.querySelector('#stTabs button[data-t="build"]').click()); await wait(500);
answers.push('Patient room test'); await ev(() => document.getElementById('bTplSave').click()); await wait(1500);
ok('saved', await ev(() => [JSON.parse(localStorage.getItem('df_studio_templates') || '[]').map(e => [e.name, e.size, e.stats.furniture, e.stats.markers]), [...document.querySelectorAll('#bTplList [data-tid] .stLbl')].map(e => e.textContent)]));
await p.screenshot({ path: '/tmp/wt/h10_tpl.png' });
await ev(() => document.querySelector('#bTplList [data-ta="place"]').click()); await wait(1200);
ok('paste', await ev(async G => { const W = __wd.Wd, n = W.furniture.length, mk = W.markers.length; __dbg.tp(20, G + 1, 24, 0, -1.1); await new Promise(r => setTimeout(r, 600)); __dbg.shoot(); await new Promise(r => setTimeout(r, 800)); return { furn: W.furniture.length - n, markers: W.markers.length - mk, mode: __bt.SEL.mode, clipMarkers: (__bt.SEL.clip.markers || []).length, list: W.markers.map(m => [m.id, m.x, m.y, m.z]) }; }, G));
await ev(G => { __dbg.slots[__wd.state.sel] = null; __dbg.tp(16, G + 6, 30, 0, -.5); }, G); await wait(1800);
await p.screenshot({ path: '/tmp/wt/h10_paste.png' });
// delete the template (two taps)
await ev(() => document.getElementById('stMenu').click()); await wait(300); await ev(() => document.querySelector('#stTabs button[data-t="build"]').click()); await wait(400);
await ev(() => document.querySelector('#bTplList [data-ta="del"]').click()); await wait(100); await ev(() => document.querySelector('#bTplList [data-ta="del"]').click()); await wait(800);
ok('deleted', await ev(() => JSON.parse(localStorage.getItem('df_studio_templates') || '[]').length));
console.log('HOSP10 ' + JSON.stringify(R));
