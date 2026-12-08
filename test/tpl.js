// Template system check: capture a Riverside house, stamp it rotated and mirrored, recapture and compare.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a);
await p.waitForTimeout(3500);
await p.click('#play'); await p.waitForTimeout(500); await p.fill('#wName', 'Tpl'); await p.click('#wCreate'); await p.waitForTimeout(800);
await p.click('#ccGo'); await p.waitForTimeout(3000);
await ev(() => { if (document.getElementById('pause').classList.contains('show')) document.getElementById('resume').click(); });
const res = await ev(() => { const { T, W, R } = __tpl, GY = 10, out = {};
  const box = [28, GY, 85, 40, GY + 4, 99];                     // house at (29,86) without its roof
  const t = W.capture(box, { id: 'test_house', name: 'Test house', category: 'residential' });
  out.stats = T.stats(t); out.valid = T.validate(t, R.known());
  out.json = JSON.stringify(t).length;
  W.clearBox([28, GY + 5, 85, 40, GY + 9, 99]);                  // take the original roof off so it can be seen from above
  const spots = [[4, 2], [4, 20], [4, 112], [4, 130], [4, 146 - 15]];
  const cases = [[0, false], [1, false], [2, false], [3, false], [1, true]];
  out.match = cases.map(([r, m], i) => { const [x, z] = spots[i]; const s = W.stamp(t, x, GY, z, { rot: r, mirror: m, prefix: 'h' + i });
    const [SX, SY, SZ] = T.transform(t, r, m).size; const back = W.capture([x, GY, z, x + SX - 1, GY + SY - 1, z + SZ - 1], { id: 'test_house', name: 'Test house', category: 'residential' });
    const want = T.canonical(T.transform(t, r, m)), got = T.canonical(back);
    if (want !== got) { const a = JSON.parse(want), b = JSON.parse(got); const bad = Object.keys(a).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])); return { r, m, bad, a: bad.map(k => JSON.stringify(a[k]).slice(0, 300)), b: bad.map(k => JSON.stringify(b[k]).slice(0, 300)), w: s.warnings }; }
    return { r, m, ok: true, w: s.warnings.length }; });
  window.__T0 = t; return out; });
ok('capture', res.stats); ok('valid', res.valid); ok('jsonBytes', res.json); ok('roundtrip', res.match);
// top-down views: original (roof removed) and the four rotations
await ev(() => { document.getElementById('hud').style.display = 'none'; });
const shot = async (name, x, z) => { await ev(([x, z]) => { __dbg.tp(x, 34, z, 0, -Math.PI / 2 + .001); }, [x, z]); await p.waitForTimeout(250); await p.screenshot({ path: `/tmp/gs/tpl_${name}.png` }); };
await shot('orig', 34.5, 92); await shot('r0', 10.5, 9); await shot('r1', 11.5, 27); await shot('r2', 10.5, 119); await shot('r3', 11.5, 138); await shot('m1', 11.5, 122 + 9);
console.log('TPL', JSON.stringify(R, null, 1));
