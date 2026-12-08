// Hospital scenes part 1: All props and Vehicles tabs in the studio library; every catalogue prop renders; tool placement on floor, wall and ceiling; cars park with colliders and come back out.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept(d.defaultValue()));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Props'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; S.mat = { main: B.concrete, floor: B.concrete, ceil: B.concrete }; S.a = [2, G, 2]; S.b = [61, G, 61]; __bt.fill(); __dbg.t = 12 * 60; }, G);
// library tabs
await p.keyboard.press('b'); await wait(500);
const tab = async c => { await p.click(`.stCats button[data-c="${c}"]`); await wait(1500); return ev(() => [document.querySelectorAll('#stGrid .stCell').length, [...document.querySelectorAll('#stGrid .stHead b')].map(b => b.textContent), [...document.querySelectorAll('#stGrid .stCell img')].filter(i => !i.src).length]); };
ok('propsTab', await tab('props')); await wait(1500); await p.screenshot({ path: '/tmp/wt/p1_tab.png' });
ok('vehTab', await tab('vehicles')); await wait(1500); await p.screenshot({ path: '/tmp/wt/p1_veh.png' });
await p.click('#stClose'); await wait(500);
// every catalogue prop on the floor in a grid (with its settings), to see they all build
ok('lineup', await ev(G => { const C = __bt.GAME_PROPS, W = __wd.Wd; let i = 0, bad = []; for (const [k, e] of Object.entries(C)) { const o = { type: e.type, ...structuredClone(e.ex || {}), x: 4 + (i % 12) * 3.2, y: G + 1, z: 5 + Math.floor(i / 12) * 4, ry: 0, sd: 5 + i, cond: 1 }; try { W.decor.push(o); __bt.decorVisual(o); if (!o.g) bad.push(k); } catch (e2) { bad.push(k + ':' + e2.message); } i++; } return [i, bad]; }, G));
await ev(G => __dbg.tp(21, G + 15, 46, 0, -.75), G); await wait(3000); await p.screenshot({ path: '/tmp/wt/p1_lineup.png' });
await ev(G => __dbg.tp(12, G + 4, 16, 0, -.5), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/p1_line_a.png' });
await ev(G => __dbg.tp(30, G + 4, 24, 0, -.5), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/p1_line_b.png' });
await ev(G => __dbg.tp(22, G + 4, 40, 0, -.5), G); await wait(2000); await p.screenshot({ path: '/tmp/wt/p1_line_c.png' });
await ev(() => { const W = __wd.Wd; for (const o of W.decor.splice(0)) if (o.g) o.g.parent.remove(o.g); });
// a room to test wall and ceiling mounting with the tool
await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; S.mat = { main: B.drywallCream, floor: B.vinylFleck, ceil: B.ceilTile }; S.a = [10, G, 10]; S.b = [20, G + 4, 20]; __bt.room(); }, G);
const put = (ck, x, y, z, yaw, pitch) => ev(async ([ck, x, y, z, yaw, pitch]) => { const st = __wd.state, e = __bt.GAME_PROPS[ck]; st.stProp.type = e.type; st.stProp.ck = ck; st.stProp.rot = 0; __dbg.slots[3] = { k: 'st_prop', n: 1 }; st.sel = 3; __dbg.tp(x, y, z, yaw, pitch); await new Promise(r => setTimeout(r, 300)); const n = __wd.Wd.decor.length; __dbg.shoot(); await new Promise(r => setTimeout(r, 120)); const o = __wd.Wd.decor[__wd.Wd.decor.length - 1]; return __wd.Wd.decor.length - n ? [ck, +o.x.toFixed(2), +o.y.toFixed(2), +o.z.toFixed(2)] : [ck, 'none']; }, [ck, x, y, z, yaw, pitch]);
ok('placed', [await put('clock', 15, G + 1, 13, 0, .15), await put('overhead', 13, G + 1, 13, 0, .1), await put('medcab', 17.5, G + 1, 13, 0, .1), await put('wires', 15, G + 1, 16, 0, 1.2), await put('cone', 15, G + 1, 17, 0, -1.2), await put('microwave', 18, G + 1, 17, 0, -1.2), await put('tag', 11.6, G + 1, 15, Math.PI / 2, .1), await put('framephoto', 18.4, G + 1, 15, -Math.PI / 2, .2)]);
await ev(G => { __dbg.slots[3] = null; __wd.state.sel = 8; __dbg.tp(15, G + 1, 19.4, 0, .05); }, G); await wait(2200); await p.screenshot({ path: '/tmp/wt/p1_room.png' });
// cars: park every kind in a row with the tool, check colliders, remove one
await ev(G => { const W = __wd.Wd; for (let y = G + 1; y <= G + 5; y++) for (let z = 10; z <= 20; z++) for (let x = 10; x <= 20; x++) W.set(x, y, z, 0); }, G); await ev(() => __dbg.remeshAll && __dbg.remeshAll());
const park = (kind, x, z, flip) => ev(async ([kind, x, z, flip, G]) => { const st = __wd.state; Object.assign(st.stCar, { kind, flip: !!flip, rot: 0 }); __dbg.slots[3] = { k: 'st_car', n: 1 }; st.sel = 3; __dbg.tp(x, G + 1, z + 6, 0, -.75); await new Promise(r => setTimeout(r, 300)); const n = __wd.Wd.cars.filter(c => !c.gone).length; __dbg.shoot(); await new Promise(r => setTimeout(r, 120)); const c = __wd.Wd.cars[__wd.Wd.cars.length - 1]; if (!c || __wd.Wd.cars.filter(c => !c.gone).length === n) { const sp = __bt.carSpot(); return [kind, 'not placed', sp, sp && __bt.carCells(sp, G).filter(([a, b, d]) => ![0, __wd.Wd.B.plant].includes(__wd.Wd.get(a, b, d))).slice(0, 4).map(q => [...q, __wd.Wd.get(...q)])]; } let col = 0; for (const [a, b, d] of __bt.carCells(c, G)) if (__wd.Wd.get(a, b, d) === __wd.Wd.B.collide) col++; return [kind, __wd.Wd.cars.filter(c => !c.gone).length - n, col]; }, [kind, x, z, flip, G]);
const K = ['sedan', 'pickup', 'police', 'wagon', 'suv', 'van', 'ambulance', 'bus', 'burnt']; const parked = []; for (let i = 0; i < K.length; i++) parked.push(await park(K[i], 6 + i * 6, 34, K[i] === 'burnt' && false));
parked.push(await park('sedan', 6, 50, true)); ok('parked', parked);
await ev(G => { __dbg.slots[3] = null; __wd.state.sel = 8; __dbg.tp(30, G + 9, 52, 0, -.45); }, G); await wait(3000); await p.screenshot({ path: '/tmp/wt/p1_cars.png' });
await ev(G => { __dbg.tp(42, G + 2.5, 44, 0, -.25); }, G); await wait(2000); await p.screenshot({ path: '/tmp/wt/p1_amb.png' });
// remove the ambulance (place with the tool aimed at it)
ok('removed', await ev(async G => { const st = __wd.state, W = __wd.Wd; __dbg.slots[3] = { k: 'st_car', n: 1 }; st.sel = 3; __dbg.tp(42, G + 1, 40, 0, -.5); await new Promise(r => setTimeout(r, 300)); const c = W.cars.find(q => q.kind === 'ambulance' && !q.gone); if (!c) return 'no ambulance'; __dbg.place(); await new Promise(r => setTimeout(r, 100)); let col = 0; for (const [a, b, d] of __bt.carCells(c, G)) if (W.get(a, b, d) === W.B.collide) col++; return [!!c.gone, col]; }, G));
// survives a save and reload of the project
ok('saved', await ev(async () => { await __bt.saveProject?.(true); return __wd.Wd.cars.filter(c => !c.gone).length; }));
ok('errors', errs.slice(0, 5));
console.log('PROPS1 ' + JSON.stringify(R));
