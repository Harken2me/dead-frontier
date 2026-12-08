// Hospital step 6: prop placer on floor, table and wall, the inspector (doors, props, notes), readable notes, playtest and back.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
await wait(2000);
await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Props'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500);
const G = await ev(() => __wd.Wd.GY);
await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; S.mat = { main: B.drywallGreen, floor: B.vinylFleck, ceil: B.ceilTile }; S.a = [6, G, 6]; S.b = [14, G + 4, 14]; __bt.room();
  for (let x = 7; x <= 13; x++) W.set(x, G + 1, 7, B.wainscot); W.set(10, G + 4, 10, B.ceilGrid); __bt.putFurn('hospbed', 8, G + 1, 9, 0, { v: 0 }); __bt.putFurn('bedcab', 12, G + 1, 8, 0, { v: 0 }); __dbg.t = 11 * 60; }, G);
// props: aim and place with the tool, the way a player does
const place = async (type, x, y, z, yaw, pitch) => ev(async ([type, x, y, z, yaw, pitch]) => { __wd.state.stProp.type = type; __dbg.slots[3] = { k: 'st_prop', n: 1 }; __wd.state.sel = 3; __dbg.tp(x, y, z, yaw, pitch); await new Promise(r => setTimeout(r, 250)); const n = __wd.Wd.decor.length; __dbg.shoot(); return __wd.Wd.decor.length - n; }, [type, x, y, z, yaw, pitch]);
ok('placed', {
  vitals: await place('vitals', 9.5, G + 1, 11.5, 0, .05), headwall: await place('headwall', 8.5, G + 1, 11.5, 0, .05), whiteboard: await place('whiteboard', 11.5, G + 1, 11.5, 0, .12), walltv: await place('walltv', 11.5, G + 1, 10.5, -Math.PI / 2, .35),
  curtain: await place('curtain', 11, G + 1, 11.5, Math.PI, -.7), flowers: await place('dflowers', 12.3, G + 1.3, 8.4, 0, -1.5), cards: await place('cards', 12.75, G + 1.3, 8.6, 0, -1.5), slippers: await place('slippers', 8.3, G + 1, 12.5, Math.PI, -1),
  pbag: await place('pbag', 7.6, G + 1, 12.8, Math.PI, -1), extcab: await place('extcab', 7.6, G + 1, 12.5, Math.PI / 2, .1), sanitizer: await place('sanitizer', 10.3, G + 1, 12.6, Math.PI, .05), bboard: await place('bboard', 9, G + 1, 12, Math.PI, .25),
  callcord: await place('callcord', 10.6, G + 1, 11.5, 0, -.1), roomplate: await place('roomplate', 12.5, G + 1, 12.5, Math.PI, .2), firealarm: await place('firealarm', 12.6, G + 1, 12.3, -Math.PI / 2, .05) });
await ev(G => { __dbg.slots[3] = null; __wd.state.sel = 8; __dbg.tp(12.6, G + 1.2, 13.2, .62, -.22); }, G); await wait(2200);
await p.screenshot({ path: '/tmp/wt/h6_room.png' });
await ev(G => { __dbg.tp(8.6, G + 1.2, 13.3, -.4, .05); }, G); await wait(1800);
await p.screenshot({ path: '/tmp/wt/h6_wall.png' });
// a readable note on the bedside cabinet (prompt answers)
const answers = ['Ward 3 rota', 'Nobody comes in after dark. Keep the doors shut.']; p.on('dialog', d => d.accept(answers.shift() ?? ''));

const noteP = ev(async G => { __wd.state.stProp.type = 'letter'; __dbg.slots[3] = { k: 'st_prop', n: 1 }; __wd.state.sel = 3; __dbg.tp(12.6, G + 1.3, 8.7, 0, -1.55); await new Promise(r => setTimeout(r, 250)); __dbg.shoot(); }, G);
await noteP; await wait(400);
ok('note', await ev(() => __wd.Wd.letters.map(l => [l.title, l.text, +l.y.toFixed(2)])));
// inspector: door state cycle and prop look
ok('inspect', await ev(async G => { const st = __wd.state; __dbg.slots[4] = { k: 'st_inspect', n: 1 }; st.sel = 4; __dbg.tp(11, G + 1.6, 12.6, Math.PI, -.35); await new Promise(r => setTimeout(r, 250)); __dbg.shoot(); await new Promise(r => setTimeout(r, 200));
  const el = document.getElementById('stInsp'); return [el.classList.contains('show'), el.querySelector('b')?.textContent, [...el.querySelectorAll('button')].map(b => b.textContent)]; }, G));
await wait(300); await p.screenshot({ path: '/tmp/wt/h6_inspect.png' });
// playtest: kit, hurt, break a block, then stop -> block back, slots back
ok('playtest', await ev(async G => { const W = __wd.Wd, B = W.B; const before = W.get(6, G + 1, 10); __bt.startPlaytest(); await new Promise(r => setTimeout(r, 500));
  const kit = __dbg.slots.slice(0, 6).map(s => s && s.k); W.set(6, G + 1, 10, 0); __dbg.P.hp = 40; await new Promise(r => setTimeout(r, 600)); const hpDuring = Math.round(__dbg.P.hp);
  __bt.stopPlaytest(); await new Promise(r => setTimeout(r, 300)); return { kit, hpDuring, blockBack: W.get(6, G + 1, 10) === before, slots: __dbg.slots.slice(0, 5).map(s => s && s.k), bar: document.getElementById('stPlay').textContent }; }, G));
// library tab with the props
await ev(() => document.getElementById('stMenu').click()); await wait(300);
await ev(() => document.querySelector('#stOv .stCats button[data-c="hospital"]').click()); await wait(3500);
ok('tab', await ev(() => [document.querySelectorAll('#stGrid .stCell').length, [...document.querySelectorAll('#stGrid .stHead b')].map(b => b.textContent)]));
await ev(() => document.querySelectorAll('#stGrid .stHead')[3]?.scrollIntoView()); await wait(1200);
await p.screenshot({ path: '/tmp/wt/h6_tab.png' });
console.log('HOSP6 ' + JSON.stringify(R));
