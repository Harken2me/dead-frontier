// Hospital step 7: remains in every pose and outfit, bones, blood decal ages, clutter, remains placed into a chair and a bed with the tool.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
await wait(2000);
await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Remains'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500);
const G = await ev(() => __wd.Wd.GY);
const add = (list) => ev(list => { for (const o of list) { __wd.Wd.decor.push(o); __bt.decorVisual(o); } return __wd.Wd.decor.length; }, list);
await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; S.mat = { main: B.vinylFleck, floor: B.vinylFleck, ceil: B.vinylFleck }; S.a = [1, G, 1]; S.b = [30, G, 30]; __bt.fill(); __dbg.t = 12 * 60; }, G);
// pose lineup: skeletons in a row, corpses in a second row (outfits cycle), recent bodies in a third
const poses = ['back', 'down', 'curled', 'wall', 'chair', 'bed', 'under', 'stairs', 'reach'], outfits = ['patient', 'nurse', 'surgeon', 'doctor', 'security', 'civilian'];
const L = []; poses.forEach((p2, i) => { L.push({ type: 'remains', kind: 'skeleton', outfit: outfits[i % 6], pose: p2, x: 3 + i * 3, y: G + 1, z: 6, ry: 0, sd: 100 + i },
  { type: 'remains', kind: 'corpse', outfit: outfits[i % 6], pose: p2, x: 3 + i * 3, y: G + 1, z: 11, ry: 0, sd: 200 + i }, { type: 'remains', kind: 'fresh', outfit: outfits[(i + 3) % 6], pose: p2, x: 3 + i * 3, y: G + 1, z: 16, ry: 0, sd: 300 + i }); });
ok('decor', await add(L));
await ev(G => __dbg.tp(15, G + 6, 25, 0, -.42), G); await wait(2500);
await p.screenshot({ path: '/tmp/wt/h7_poses.png' });
await ev(G => __dbg.tp(8, G + 2.2, 20, 0, -.35), G); await wait(1800);
await p.screenshot({ path: '/tmp/wt/h7_close.png' });
await ev(G => __dbg.tp(8, G + 2.2, 1.5, Math.PI, -.4), G); await wait(1800);
await p.screenshot({ path: '/tmp/wt/h7_back.png' });
// clear, then blood ages, bones and clutter
await ev(() => { const W = __wd.Wd; for (const o of W.decor.splice(0)) if (o.g) o.g.parent.remove(o.g); });
const kinds = ['bdrops', 'bsplat', 'bsplatL', 'bpool', 'bsmear', 'bstreak', 'bspray', 'bhand', 'bhands', 'bfinger', 'bfoot', 'bboot', 'bdrag', 'bcrawl', 'bsoak', 'bdrip', 'bmist', 'bwipe', 'bpuddleS', 'btrailL'];
const D = []; kinds.forEach((k, i) => D.push({ type: 'decal', kind: k, w: 1.3, h: 1.3, x: 2.5 + (i % 10) * 1.5, y: G + 1.012, z: 3 + Math.floor(i / 10) * 1.6, ry: Math.PI, floor: true, age: 0, sd: i }));
for (let a = 0; a < 6; a++) D.push({ type: 'decal', kind: 'bsplatL', w: 1.3, h: 1.3, x: 2.5 + a * 1.5, y: G + 1.012, z: 7, ry: Math.PI, floor: true, age: a, sd: 50 + a });
const C = ['papers', 'medwaste', 'pillspill', 'biobin', 'wastebin', 'wastebag', 'gowns', 'ivbag', 'sheetbody', 'skull', 'bones', 'bonepile'];
C.forEach((t, i) => D.push({ type: t, x: 2.5 + i * 2, y: G + 1, z: 11, ry: 0, sd: 7 + i, cond: 2, v: t === 'sheetbody' ? i % 3 : undefined }));
D.push({ type: 'sheetbody', x: 6, y: G + 1, z: 14, ry: 0, sd: 3, v: 1 }, { type: 'sheetbody', x: 8, y: G + 1, z: 14, ry: 0, sd: 3, v: 2 }, { type: 'biobin', x: 10, y: G + 1, z: 14, ry: 0, sd: 3, v: 1 }, { type: 'biobin', x: 12, y: G + 1, z: 14, ry: 0, sd: 3, v: 2 });
ok('decor2', await add(D));
await ev(G => __dbg.tp(9.5, G + 5, 7.5, 0, -1.2), G); await wait(2500);
await p.screenshot({ path: '/tmp/wt/h7_blood.png' });
await ev(G => __dbg.tp(9, G + 2, 17.5, 0, -.45), G); await wait(1800);
await p.screenshot({ path: '/tmp/wt/h7_clutter.png' });
// tool: remains into a chair and onto a bed
await ev(() => { const W = __wd.Wd; for (const o of W.decor.splice(0)) if (o.g) o.g.parent.remove(o.g); });
await ev(G => { __bt.putFurn('vchair', 20, G + 1, 20, 0, { v: 0 }); __bt.putFurn('hospbed', 22, G + 1, 24, 0, { v: 0 }); __bt.putFurn('wheelchair', 25, G + 1, 20, Math.PI / 2, { v: 0 }); }, G);
const placeR = (pose, outfit, kind, x, y, z, yaw, pitch) => ev(async ([pose, outfit, kind, x, y, z, yaw, pitch]) => { const st = __wd.state; Object.assign(st.stRemains, { pose, outfit, kind }); st.stProp.type = 'remains'; st.stProp.rot = 0; __dbg.slots[3] = { k: 'st_prop', n: 1 }; st.sel = 3; __dbg.tp(x, y, z, yaw, pitch); await new Promise(r => setTimeout(r, 300)); const n = __wd.Wd.decor.length; __dbg.shoot(); const o = __wd.Wd.decor[__wd.Wd.decor.length - 1]; return [__wd.Wd.decor.length - n, o && +o.y.toFixed(2), o && +o.x.toFixed(2), o && +o.z.toFixed(2)]; }, [pose, outfit, kind, x, y, z, yaw, pitch]);
ok('chair', await placeR('chair', 'patient', 'corpse', 20.5, G + 1, 21.1, 0, -1.1));
ok('bed', await placeR('bed', 'patient', 'skeleton', 23, G + 1, 25.2, 0, -1.1));
ok('wheel', await placeR('chair', 'nurse', 'skeleton', 25.5, G + 1, 21.1, 0, -1.1));
ok('floor', await placeR('wall', 'security', 'corpse', 18, G + 1.2, 27, -Math.PI / 2, -.5));
await ev(G => { __dbg.slots[3] = null; __wd.state.sel = 8; __dbg.tp(23, G + 1.9, 29.5, 0, -.3); }, G); await wait(2200);
await p.screenshot({ path: '/tmp/wt/h7_furn.png' });
for (const [n, x, z, yaw, pitch] of [['chair', 20.5, 22.7, 0, -.3], ['bed', 23, 26.4, 0, -.45], ['wheel', 23.4, 20.5, -Math.PI / 2, -.3], ['bedtop', 23, 27.6, 0, -.62]]) {
  await ev(([x, z, yaw, pitch, G]) => __dbg.tp(x, G + (pitch < -.6 ? 2.6 : 1), z, yaw, pitch), [x, z, yaw, pitch, G]); await wait(1300); await p.screenshot({ path: `/tmp/wt/h7_f_${n}.png`, clip: { x: 240, y: 60, width: 800, height: 500 } }); }
// inspector on a remains: buttons
ok('inspect', await ev(async G => { const st = __wd.state; __dbg.slots[4] = { k: 'st_inspect', n: 1 }; st.sel = 4; __dbg.tp(20.5, G + 1, 21.1, 0, -1.1); await new Promise(r => setTimeout(r, 250)); __dbg.shoot(); await new Promise(r => setTimeout(r, 200));
  const el = document.getElementById('stInsp'); return [el.querySelector('b')?.textContent, el.querySelector('small')?.textContent, [...el.querySelectorAll('button')].map(b => b.textContent)]; }, G));
// gore off hides fresh bodies and blood only

// library tab
await ev(() => document.getElementById('stMenu').click()); await wait(300);
await ev(() => document.querySelector('#stOv .stCats button[data-c="hospital"]').click()); await wait(3500);
ok('tab', await ev(() => [document.querySelectorAll('#stGrid .stCell').length, [...document.querySelectorAll('#stGrid .stHead b')].map(b => b.textContent)]));
await ev(() => [...document.querySelectorAll('#stGrid .stHead')].find(h => h.textContent.startsWith('Remains'))?.scrollIntoView()); await wait(1500);
await p.screenshot({ path: '/tmp/wt/h7_tab.png' });
await ev(() => [...document.querySelectorAll('#stGrid .stHead')].find(h => h.textContent.startsWith('Blood'))?.scrollIntoView()); await wait(1500);
await p.screenshot({ path: '/tmp/wt/h7_tab2.png' });
console.log('HOSP7 ' + JSON.stringify(R));
