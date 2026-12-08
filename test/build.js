// Studio build tools: selection, fill, hollow room, copy and paste turned, undo and redo, single-block undo, floor view.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a);
await p.waitForTimeout(2000);
await p.click('#studioB'); await p.waitForTimeout(400);
await p.fill('#spName', 'Build tools'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await p.waitForTimeout(2500);
const G = await ev(() => __wd.Wd.GY);
// a 7 x 4 x 6 room from corners, plaster walls, tile floor, ceiling tiles
ok('room', await ev(G => { const S = __bt.SEL, B = __wd.Wd.B; S.a = [10, G, 10]; S.b = [16, G + 4, 15]; __bt.room(); const W = __wd.Wd;
  return { wall: W.DEF[W.get(10, G + 2, 12)].name, floor: W.DEF[W.get(12, G, 12)].name, ceil: W.DEF[W.get(12, G + 4, 12)].name, inside: W.get(12, G + 2, 12), undo: __bt.undoCount()[0] }; }, G));
// a bed-sized piece of furniture inside, then copy the room and paste it turned 90 degrees next door
ok('copyPaste', await ev(async G => { const W = __wd.Wd, S = __bt.SEL; W.set(12, G + 1, 12, W.B.crate); __bt.copy(); __bt.turnClip(); S.mode = 'paste';
  __dbg.slots[1] = { k: 'st_select', n: 1 }; __wd.state.sel = 1; __dbg.tp(20.5, G + 1, 13.5, -Math.PI / 2, -.5); await new Promise(r => setTimeout(r, 400));
  __bt.buildTick(); __bt.pasteHere(); const bx = __bt.selBox(); return { box: bx, size: __bt.boxSize(bx), crate: (() => { for (let x = bx[0]; x <= bx[3]; x++) for (let z = bx[2]; z <= bx[5]; z++) if (W.get(x, G + 1, z) === W.B.crate) return [x, z]; return null; })() }; }, G));
// undo the paste, then redo it
ok('undoRedo', await ev(G => { const W = __wd.Wd, bx = __bt.selBox(), n = () => { let c = 0; for (let y = bx[1]; y <= bx[4]; y++) for (let z = bx[2]; z <= bx[5]; z++) for (let x = bx[0]; x <= bx[3]; x++) if (W.get(x, y, z)) c++; return c; };
  const a = n(); __bt.undo(); const b = n(); __bt.redo(); const c = n(); return [a, b, c]; }, G));
// single block placed by hand, undone
ok('cellUndo', await ev(async G => { const W = __wd.Wd, D = __dbg; D.tp(5.5, G + 1, 5.5, 0, -1.2); await new Promise(r => setTimeout(r, 500)); D.slots[0] = { k: W.B.brick, n: 64 }; __wd.state.sel = 0;
  const before = W.get(5, G + 1, 4); const placed = D.place ? D.place() : false; await new Promise(r => setTimeout(r, 200));
  let after = null; for (let z = 2; z < 8; z++) for (let y = G; y < G + 3; y++) if (W.get(5, y, z) === W.B.brick) after = [y, z]; __bt.undo(); let back = null; for (let z = 2; z < 8; z++) for (let y = G; y < G + 3; y++) if (W.get(5, y, z) === W.B.brick) back = [y, z];
  return { placed, after, back }; }, G));
// fill and replace
ok('fillReplace', await ev(G => { const W = __wd.Wd, S = __bt.SEL; S.a = [2, G + 1, 20]; S.b = [4, G + 2, 22]; S.mat.main = W.B.brick; __bt.fill(); const f = W.get(3, G + 2, 21) === W.B.brick; __bt.replace(W.B.brick, W.B.concrete); return [f, W.DEF[W.get(3, G + 2, 21)].name]; }, G));
// floor view: hide the ceiling, aim goes through it
await ev(G => { __dbg.tp(13.5, G + 9, 12.5, 0, -1.5); __bt.setFloorView(G + 4); }, G); await p.waitForTimeout(900);
ok('floorView', await ev(G => { const h = __wd.Wd.raycast(new (__dbg.P.pos.constructor)(13.5, G + 9, 12.5), new (__dbg.P.pos.constructor)(0, -1, 0), 20); return h && [h.y, __wd.Wd.DEF[h.id].name]; }, G));
await p.screenshot({ path: '/tmp/wt/floorview.png' });
await ev(() => __bt.setFloorView(null));
await ev(G => { __dbg.tp(22, G + 6, 24, -2.4, -.45); __bt.SEL.a = [10, G, 10]; __bt.SEL.b = [16, G + 4, 15]; }, G); await p.waitForTimeout(900);
await ev(() => __dbg.slots[1] = { k: 'st_select', n: 1 }); await ev(() => { __wd.state.sel = 1; }); await p.waitForTimeout(600);
await p.screenshot({ path: '/tmp/wt/selection.png' });
// UI: build tab renders
await ev(() => document.getElementById('stSelB').click()); await p.waitForTimeout(500);
ok('buildTab', await ev(() => [document.querySelectorAll('#stBody [data-op]').length, document.querySelector('#stTabs .on').dataset.t]));
await p.screenshot({ path: '/tmp/wt/buildtab.png' });
console.log('BUILD ' + JSON.stringify(R));
