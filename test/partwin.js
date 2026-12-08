// Joined partitions (corners, T, free ends, cove base, end caps, a door in a partition) and joined windows (mullions, sills).
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'PartWin'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
ok('built', await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; __dbg.t = 14 * 60; const f = (a, b, id, st) => { S.mat = { main: id }; S.a = a; S.b = b; __bt.fill(); for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) W.setState(x, y, z, st || 0); };
  f([2, G, 2], [30, G, 30], B.vinylFleck);
  // room: lower row green with bumper rail, two cream rows above; L corners, a T wall, a free end
  f([6, G + 1, 6], [16, G + 1, 6], B.partRail); f([6, G + 2, 6], [16, G + 3, 6], B.partCream);
  f([6, G + 1, 7], [6, G + 1, 14], B.partRail, 1); f([6, G + 2, 7], [6, G + 3, 14], B.partCream, 1);
  f([11, G + 1, 7], [11, G + 1, 11], B.partRail, 1); f([11, G + 2, 7], [11, G + 3, 11], B.partCream, 1); // T wall with a free end
  f([7, G + 1, 14], [9, G + 3, 14], B.drywallPanel); f([12, G + 1, 14], [16, G + 3, 14], B.partTile);
  f([10, G + 3, 14], [11, G + 3, 14], B.partCream); // over the door gap
  // exterior wall with a 3 x 2 joined window, and single cracked, taped and smashed windows
  f([18, G + 1, 20], [30, G + 4, 20], B.extPanel); f([19, G + 2, 20], [21, G + 3, 20], B.winJoin); f([23, G + 2, 20], [23, G + 2, 20], B.winJoinCracked);
  f([25, G + 2, 20], [26, G + 3, 20], B.winJoinTaped); f([28, G + 2, 20], [28, G + 3, 20], B.winJoinSmashed);
  const m = (x, y, z) => W.connMask(W.get(x, y, z), x, y, z);
  return { corner: m(6, G + 1, 6), tee: m(11, G + 1, 6), free: m(11, G + 1, 11), upper: m(6, G + 2, 6), win: [m(19, G + 2, 20), m(20, G + 2, 20), m(21, G + 3, 20)], coll: W.boxesAt(6, G + 1, 6).length }; }, G));
ok('door', await ev(async G => { const st = __wd.state; Object.assign(st.stDoor, { style: 'wood', st: 'closed', double: false }); __dbg.slots[3] = { k: 'st_door', n: 1 }; st.sel = 3; __dbg.tp(10.5, G + 1, 16.5, 0, -.6); await new Promise(r => setTimeout(r, 1500)); const n = __wd.Wd.doors.length; __dbg.shoot(); await new Promise(r => setTimeout(r, 1500));
  st.sel = 8; __dbg.slots[3] = null; return __wd.Wd.doors.slice(n).map(d => [d.style, d.x, d.y, d.z]); }, G));
await ev(G => __dbg.tp(14, G + 2.6, 19, -.6, -.35), G); await wait(2500); await p.screenshot({ path: '/tmp/wt/pw_out.png' });
await ev(G => __dbg.tp(9.5, G + 1.7, 12.5, 2.4, -.35), G); await wait(2500); await p.screenshot({ path: '/tmp/wt/pw_in.png' });
await ev(G => __dbg.tp(24, G + 1.7, 26, 0, .05), G); await wait(2500); await p.screenshot({ path: '/tmp/wt/pw_win_out.png' });
await ev(G => __dbg.tp(24, G + 1.7, 17, Math.PI, .05), G); await wait(2500); await p.screenshot({ path: '/tmp/wt/pw_win_in.png' });
ok('errors', errs.slice(0, 5));
console.log('PARTWIN ' + JSON.stringify(R));
