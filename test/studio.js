// Developer Studio check: create a project, build, fly, use the library, place furniture, save, reload, everything still there.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a);
await p.waitForTimeout(2500);
await p.click('#studioB'); await p.waitForTimeout(400);
ok('listOpen', await ev(() => document.getElementById('studioOv').classList.contains('show')));
await p.fill('#spName', 'Test Hospital'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P, null, { timeout: 120000 });
await p.waitForTimeout(2500);
ok('inStudio', await ev(() => ({ bar: getComputedStyle(document.getElementById('stBar')).display, name: document.getElementById('stName').textContent, start: document.getElementById('start').style.display })));
ok('plot', await ev(() => [__tpl.W && 1, __dbg.P.pos.y.toFixed(1)]));
// build a little wall with the hotbar brick (unlimited)
const build = await ev(async () => { const D = __dbg, P = D.P; const n0 = D.slots[0] && D.slots[0].n; P.yaw = 0; P.pitch = -.6; await new Promise(r => setTimeout(r, 300));
  let placed = 0; for (let i = 0; i < 5; i++) { const okp = D.place ? D.place() : false; if (okp) placed++; await new Promise(r => setTimeout(r, 150)); }
  return { n0, n1: D.slots[0] && D.slots[0].n, placed }; });
ok('build', build);
// library: open, search, pick a block
await ev(() => document.getElementById('stMenu').click()); await p.waitForTimeout(500);
ok('libraryCells', await ev(() => document.querySelectorAll('#stGrid .stCell').length));
await p.fill('#stQ', 'wallpaper'); await p.waitForTimeout(300);
await ev(() => document.querySelector('#stGrid .stCell').click()); await p.waitForTimeout(300);
ok('picked', await ev(() => __dbg.slots.slice(0, 9).map(s => s && s.k)));
// furniture from the library goes into your hands, then set it down
await ev(() => document.getElementById('stMenu').click()); await p.waitForTimeout(300);
await ev(() => document.querySelector('#stOv .stCats button[data-c="furniture"]').click()); await p.waitForTimeout(400);
ok('furnCells', await ev(() => document.querySelectorAll('#stGrid .stCell').length));
await p.fill('#stQ', ''); await p.waitForTimeout(200); ok('furnAll', await ev(() => document.querySelectorAll('#stGrid .stCell').length)); await p.fill('#stQ', 'fridge'); await p.waitForTimeout(300);
await ev(() => document.querySelector('#stGrid .stCell').click()); await p.waitForTimeout(600);
ok('carrying', await ev(() => !!__dbg.P.carry));
await ev(() => { __dbg.P.yaw = Math.PI; __dbg.P.pitch = -.7; }); await p.waitForTimeout(600); ok('carryDbg', await ev(() => { const f = __dbg.P.carry; return f && [f.g && f.g.visible, f.g && f.g.position.toArray().map(v => +v.toFixed(1)), __dbg.P.pos.toArray().map(v => +v.toFixed(1))]; })); await p.keyboard.press('KeyE'); await p.waitForTimeout(400);
ok('furnPlaced', await ev(() => ({ carry: !!__dbg.P.carry, n: __tpl.W.capture([0, 0, 0, 31, 47, 31], { spawns: false }).furniture.length })));
// fly up
await ev(() => document.getElementById('stFly').click()); const y0 = await ev(() => __dbg.P.pos.y);
await p.keyboard.down('Space'); await p.waitForTimeout(1200); await p.keyboard.up('Space');
ok('flyUp', await ev(y0 => +(__dbg.P.pos.y - y0).toFixed(1), y0));
ok('noHunger', await ev(() => [__dbg.P.food, __dbg.P.hp]));
// save, then reload: the project opens again with the same build
const before = await ev(() => __tpl.T.canonical(__tpl.W.capture([0, 0, 0, 31, 47, 31], { spawns: false })));
ok('saved', await ev(async () => { document.getElementById('stSave').click(); await new Promise(r => setTimeout(r, 1500)); return JSON.parse(localStorage.getItem('df_studio_projects'))[0].bytes; }));
await p.reload(); await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && document.getElementById('start').style.display === 'none', null, { timeout: 120000 }); await p.waitForTimeout(2000);
ok('reloadedSame', await ev(b => { const a = JSON.parse(__tpl.T.canonical(__tpl.W.capture([0, 0, 0, 31, 47, 31], { spawns: false }))), o = JSON.parse(b); return Object.keys(a).filter(k => JSON.stringify(a[k]) !== JSON.stringify(o[k])); }, before));
ok('flyKept', await ev(() => document.getElementById('stFly').classList.contains('on')));
await p.screenshot({ path: '/tmp/gs/studio_in.png' });
await ev(() => document.getElementById('stMenu').click()); await p.waitForTimeout(800); await p.screenshot({ path: '/tmp/gs/studio_lib.png' });
await ev(() => document.querySelector('#stTabs button[data-t="world"]').click()); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/gs/studio_world.png' });
// leave the studio: back to the title with the project list open
await ev(() => { document.querySelector('#stTabs button[data-t="project"]').click(); }); await p.waitForTimeout(200);
await ev(() => document.getElementById('stLeave').click());
await p.waitForFunction(() => document.getElementById('studioOv') && document.getElementById('studioOv').classList.contains('show'), null, { timeout: 120000 }); await p.waitForTimeout(800);
ok('backToList', await ev(() => [document.body.classList.contains('studio'), document.querySelectorAll('#spList .wcard').length]));
await p.screenshot({ path: '/tmp/gs/studio_list.png' });
console.log('STUDIO', JSON.stringify(R));
