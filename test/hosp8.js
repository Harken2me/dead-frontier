// Hospital step 8: ER, operating room, pharmacy and morgue furniture in every look, props, signs, surgical lamp, preset documents.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'ER'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
const LOOKS = { recdesk: 2, waitrow: 3, vending: 2, examtable: 2, cot: 2, optable: 2, pharmcounter: 3, medshelf: 2, drugcab: 2, supplyshelf: 2, morguefr: 4, autopsy: 2 };
ok('furn', await ev(([G, LOOKS]) => { const W = __wd.Wd, B = W.B, S = __bt.SEL; S.mat = { main: B.drywallGreen, floor: B.vinylFleck, ceil: B.ceilTile }; S.a = [0, G, 0]; S.b = [31, G, 31]; S.mat.main = B.vinylFleck; __bt.fill();
  S.a = [0, G + 1, 31]; S.b = [31, G + 4, 31]; __bt.fill(B.wallTile); __dbg.t = 12 * 60; let n = 0, z = 28;
  for (const [t, nl] of Object.entries(LOOKS)) { const long = W.LONG.has(t); let x = 1; for (let v = 0; v < nl; v++) { if (__bt.putFurn(t, x, G + 1, z, 0, { v })) n++; x += long ? 3 : 2; } if (Object.keys(LOOKS).indexOf(t) % 1 === 0) z -= 2; if (z < 4) z = 4; }
  return n; }, [G, LOOKS]));
const shots = [['h8_a', 6, 22.5, 0, -.18], ['h8_b', 6, 16.5, 0, -.18], ['h8_c', 6, 10.5, 0, -.18], ['h8_d', 6, 6.5, 0, -.18]];
// lineup rows: z 28 recdesk, 26 waitrow, 24 vending, 22 exam, 20 cot, 18 optable, 16 pharm, 14 medshelf, 12 drugcab, 10 supply, 8 morgue, 6 autopsy
for (const [n, x, z, yaw, pitch] of [['h8_1', 5, 31.6, Math.PI, -.12], ['h8_2', 5, 27.2 + 3.2, Math.PI, -.35]]) { }
const view = async (n, x, z, yaw, pitch, y = 1.4) => { await ev(([x, z, yaw, pitch, G, y]) => __dbg.tp(x, G + y, z, yaw, pitch), [x, z, yaw, pitch, G, y]); await wait(1500); await p.screenshot({ path: `/tmp/wt/${n}.png` }); };
// each row seen from the front (+z side looks toward -z: yaw 0), standing one row ahead
await ev(G => { for (const f of __wd.Wd.furniture) if (f.g) f.g.visible = true; }, G);
const rows = [[28, 'recdesk'], [26, 'waitrow'], [24, 'vending'], [22, 'examtable'], [20, 'cot'], [18, 'optable'], [16, 'pharmcounter'], [14, 'medshelf'], [12, 'drugcab'], [10, 'supplyshelf'], [8, 'morguefr'], [6, 'autopsy']];
for (const [z, t] of rows) { await ev(([z, G]) => { for (const f of __wd.Wd.furniture) if (f.g) f.g.visible = Math.abs(f.z - (z + .5)) < .6; }, [z, G]); await view('h8_' + t, z === 28 ? 2.6 : 4, Math.min(z + 4.2, 30.6), 0, z === 28 ? -.45 : -.28, 1); }
await ev(G => { for (const f of __wd.Wd.furniture) if (f.g) f.g.visible = true; }, G);
// props, signs, lamp
const add = (list) => ev(list => { for (const o of list) { __wd.Wd.decor.push(o); __bt.decorVisual(o); } return __wd.Wd.decor.length; }, list);
await ev(G => { const W = __wd.Wd; for (const f of W.furniture) if (f.g) f.g.visible = false; }, G);
ok('decor', await add([
  { type: 'deptsign', x: 3, y: G + 2.6, z: 30.96, ry: Math.PI, sd: 1, v: 0, cond: 2 }, { type: 'deptsign', x: 5, y: G + 2.6, z: 30.96, ry: Math.PI, sd: 2, v: 2, cond: 3 }, { type: 'deptsign', x: 7, y: G + 2.6, z: 30.96, ry: Math.PI, sd: 3, v: 0, cond: 1, text: '< WARD C - SEALED' },
  { type: 'hazsign', x: 9, y: G + 2, z: 30.96, ry: Math.PI, sd: 4, v: 0, cond: 2 }, { type: 'hazsign', x: 10, y: G + 2, z: 30.96, ry: Math.PI, sd: 5, v: 1, cond: 2 }, { type: 'hazsign', x: 11, y: G + 2, z: 30.96, ry: Math.PI, sd: 6, v: 2, cond: 2 }, { type: 'hazsign', x: 9, y: G + 1.1, z: 30.96, ry: Math.PI, sd: 7, v: 3, cond: 2 }, { type: 'hazsign', x: 10, y: G + 1.1, z: 30.96, ry: Math.PI, sd: 8, v: 4, cond: 2 }, { type: 'hazsign', x: 11, y: G + 1.1, z: 30.96, ry: Math.PI, sd: 9, v: 5, cond: 2 },
  { type: 'dirsign', x: 13, y: G + 1.3, z: 30.96, ry: Math.PI, sd: 10, v: 0, cond: 2 }, { type: 'fountain', x: 15, y: G + 1.5, z: 30.7, ry: Math.PI, sd: 11, cond: 2 }, { type: 'qtape', x: 17, y: G + 1, z: 30.97, ry: Math.PI, sd: 12, cond: 2 },
  { type: 'instrtray', x: 3, y: G + 1, z: 26, ry: 0, sd: 13, cond: 2 }, { type: 'ttags', x: 5, y: G + 1, z: 26, ry: 0, sd: 14, cond: 2 }, { type: 'gloveboxes', x: 6.5, y: G + 1, z: 26, ry: 0, sd: 15, cond: 2 },
  { type: 'bodybag', x: 9, y: G + 1, z: 26, ry: 0, sd: 16, v: 0, cond: 2 }, { type: 'bodybag', x: 10.5, y: G + 1, z: 26, ry: 0, sd: 17, v: 1, cond: 2 }, { type: 'bodybag', x: 12, y: G + 1, z: 26, ry: 0, sd: 18, v: 2, cond: 2 }, { type: 'pchart', x: 14, y: G + 1, z: 26, ry: 0, sd: 19, cond: 2 },
  { type: 'light', kind: 'surgical', mode: 'on', x: 16, y: G + 4, z: 26, ry: 0, sd: 20, cond: 2 }]));
await ev(G => { const W = __wd.Wd, B = W.B; for (let x = 14; x < 19; x++) for (let z = 24; z < 29; z++) W.set(x, G + 4, z, B.ceilTile); __bt.putFurn('optable', 15, G + 1, 26, 0, { v: 0 }); }, G);
await view('h8_signs', 9.5, 26.2, Math.PI, .12, 1);
await view('h8_signs2', 14.5, 27.6, Math.PI, -.05, 1);
await view('h8_props', 8.5, 23.4, Math.PI, -.55, 1);
await view('h8_lamp', 16.5, 23.6, Math.PI, -.12, 1);
// preset document placed with the tool (dialogs accept the preset text)
p.on('dialog', d => d.accept(d.defaultValue()));
ok('doc', await ev(async G => { const st = __wd.state; st.stProp.type = 'pchart'; st.stProp.doc = { model: 'pchart', title: 'Patient chart: bed 4, Ward B', text: 'R. Alvarez' }; __dbg.slots[3] = { k: 'st_prop', n: 1 }; st.sel = 3; __dbg.tp(4, G + 1, 20.5, 0, -1.2); await new Promise(r => setTimeout(r, 300)); __dbg.shoot(); await new Promise(r => setTimeout(r, 300)); return __wd.Wd.letters.map(l => l.title); }, G));
// library tab sections
await ev(() => document.getElementById('stMenu').click()); await wait(300);
await ev(() => document.querySelector('#stOv .stCats button[data-c="hospital"]').click()); await wait(4000);
ok('tab', await ev(() => [document.querySelectorAll('#stGrid .stCell').length, [...document.querySelectorAll('#stGrid .stHead b')].map(b => b.textContent)]));
for (const h of ['Furniture', 'Signs', 'Lights']) { await ev(h => [...document.querySelectorAll('#stGrid .stHead')].find(e => e.textContent.startsWith(h))?.scrollIntoView(), h); await wait(1500); await p.screenshot({ path: `/tmp/wt/h8_tab_${h}.png` }); }
console.log('HOSP8 ' + JSON.stringify(R));
