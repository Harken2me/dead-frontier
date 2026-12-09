// Phase B1: biome blocks. Every new block resolves all its faces to real texture layers; plants use their own sprites;
// ivy climbs; a showcase plot of grounds, trees, plants and ivy is photographed at golden hour.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Biomes'); await p.click('#spPre button[data-k="building"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
const NEW = ['soilDark', 'dryDirt', 'mud', 'riverMud', 'clay', 'tilled', 'meadow', 'patchy', 'litter', 'needles', 'moss', 'limestone', 'rock', 'mossRock', 'sand', 'wetSand', 'pebbles', 'ash', 'scorched',
  'oakLog', 'mapleLog', 'birchLog', 'pineLog', 'deadLog', 'charredLog', 'oakLeaves', 'mapleLeaves', 'birchLeaves', 'pineLeaves', 'willowLeaves', 'deadLeaves',
  'tallGrass', 'tallGrass2', 'fern', 'reeds', 'deadWheat', 'deadCorn', 'weeds', 'thorns', 'wildflowers', 'mushrooms', 'sapling', 'deadBush', 'ivy'];
ok('layers', await ev(NEW => { const W = __wd.Wd, L = W.layerNames(), bad = [];
  for (const n of NEW) { const id = W.B[n]; if (id === undefined) { bad.push(n + ':nodef'); continue; } const d = W.DEF[id];
    for (const f of ['top', 'side', 'bottom', 'all', 'pl']) { let t = d[f]; if (!t) continue; if (t.endsWith('*')) t = t.slice(0, -1) + '1'; if (L[t] === undefined) bad.push(n + '.' + f + '=' + t); } }
  return { bad, count: W.DEF.length, layers: Object.keys(L).length }; }, NEW));
ok('built', await ev(G => { const W = __wd.Wd, B = W.B, S = __bt.SEL; __dbg.t = 18 * 60; __wd.state.fly = true;
  const f = (a, b, id, st) => { S.mat = { main: id }; S.a = a; S.b = b; __bt.fill(); if (st) for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) W.setState(x, y, z, st); };
  // ground swatches 3 x 3, raised one block so side faces show
  const gr = ['soilDark', 'dryDirt', 'mud', 'riverMud', 'clay', 'tilled', 'meadow', 'patchy', 'litter', 'needles', 'moss', 'limestone', 'rock', 'mossRock', 'sand', 'wetSand', 'pebbles', 'ash', 'scorched', 'grass'];
  gr.forEach((n, i) => { const x = 4 + (i % 10) * 4, z = 4 + Math.floor(i / 10) * 4; f([x, G + 1, z], [x + 2, G + 1, z + 2], B[n]); });
  // trees: trunk 5 high + a leaf crown
  const tr = [['oakLog', 'oakLeaves'], ['mapleLog', 'mapleLeaves'], ['birchLog', 'birchLeaves'], ['pineLog', 'pineLeaves'], ['oakLog', 'willowLeaves'], ['deadLog', 'deadLeaves']];
  tr.forEach(([lg, lv], i) => { const x = 6 + i * 8, z = 22; f([x - 2, G + 4, z - 2], [x + 2, G + 6, z + 2], B[lv]); f([x - 1, G + 7, z - 1], [x + 1, G + 7, z + 1], B[lv]); f([x, G + 1, z], [x, G + 6, z], B[lg]); });
  f([54, G + 1, 22], [54, G + 4, 22], B.charredLog); f([52, G, 20], [56, G, 24], B.ash);
  // plant beds on meadow / tilled / mud
  const pl = [['tallGrass', 'meadow'], ['tallGrass2', 'meadow'], ['fern', 'litter'], ['reeds', 'mud'], ['deadWheat', 'tilled'], ['deadCorn', 'tilled'], ['weeds', 'patchy'], ['thorns', 'patchy'], ['wildflowers', 'meadow'], ['mushrooms', 'moss'], ['sapling', 'litter'], ['deadBush', 'dryDirt']];
  pl.forEach(([n, g], i) => { const x = 4 + (i % 6) * 6, z = 32 + Math.floor(i / 6) * 6; f([x, G, z], [x + 3, G, z + 3], B[g]); f([x, G + 1, z], [x + 3, G + 1, z + 3], B[n]); });
  // limestone outcrop with ivy on its south face
  f([42, G + 1, 34], [50, G + 4, 36], B.limestone); f([42, G + 5, 35], [47, G + 5, 36], B.mossRock); f([42, G + 1, 37], [49, G + 4, 37], B.ivy, 0); f([42, G + 1, 33], [49, G + 4, 33], B.ivy, 2); f([43, G + 1, 32], [45, G + 1, 32], B.fern); f([47, G + 1, 31], [49, G + 1, 32], B.mushrooms);
  const pick = n => W.DEF[W.get(...n)].name;
  return { plant: W.isPlant(W.get(4, G + 1, 32)), notPlant: W.isPlant(W.get(4, G + 1, 4)), ivy: pick([44, G + 2, 37]), climb: !!W.DEF[W.B.ivy].climb }; }, G));
await wait(3000);
const shot = async (n, x, y, z, yaw, pit) => { await ev(([G, x, y, z, yaw, pit]) => __dbg.tp(x, G + y, z, yaw, pit), [G, x, y, z, yaw, pit]); await wait(2600); await p.screenshot({ path: '/tmp/wt/b1_' + n + '.png' }); };
await shot('over', 26, 16, -8, Math.PI, -.55); await shot('ground', 22, 5, -1, Math.PI, -.7); await shot('trees', 27, 3, 11, Math.PI, .08);
await shot('plants', 20, 2.6, 25, Math.PI, -.3); await shot('ivy', 46, 2.2, 26, Math.PI, 0); await shot('back', 26, 4, 60, 0, -.15);
ok('errors', errs.slice(0, 5));
console.log('B1 ' + JSON.stringify(R));
