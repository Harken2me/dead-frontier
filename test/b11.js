// Phase B1.1: natural environment test area. Forest, pine wood, meadow, abandoned field, limestone outcrop, muddy riverbank, ivy building, natural objects.
// Shots at sunrise and midday, from ground level and above, plus a short walk-through frame strip.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Nature'); await p.click('#spPre button[data-k="large"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2500); const G = await ev(() => __wd.Wd.GY);
ok('layers', await ev(() => { const W = __wd.Wd, L = W.layerNames(), bad = []; W.DEF.forEach(d => { if (!d.nat) return; for (const f of ['top', 'side', 'bottom', 'all', 'pl']) { let t = d[f]; if (!t) continue; if (t.endsWith('*')) t = t.slice(0, -1) + '1'; if (L[t] === undefined) bad.push(d.name + '.' + f + '=' + t); } });
  return { bad, blocks: W.DEF.length, layers: Object.keys(L).length, maxLayers: __wd.state.maxLayers }; }));
ok('built', await ev(G => { const W = __wd.Wd, B = W.B, st = __wd.state; st.fly = true; __dbg.t = 12 * 60;
  let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const set = (x, y, z, id) => { if (W.inb(x, y, z)) W.set(x, y, z, id); };
  const fillG = (x0, z0, x1, z1, f) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const id = f(x, z); if (id) set(x, G, z, id); } };
  const plant = (x, z, id) => { if (W.get(x, G + 1, z) === 0) set(x, G + 1, z, id); };
  const put = o => { W.decor.push(o); __bt.decorVisual(o); return o; };
  const prop = (type, x, z, v, ry = 0, y = G + 1) => put({ type, v, x, y, z, ry, sd: (x * 13 + z * 7) | 0, cond: 2 });
  const tree = (x, z, log, dense, thin, h, rad) => { for (let y = 1; y <= h; y++) set(x, G + y, z, B[log]); const cy = G + h - 1;
    for (let dx = -rad; dx <= rad; dx++) for (let dy = -2; dy <= rad; dy++) for (let dz = -rad; dz <= rad; dz++) { const d = Math.hypot(dx, dy * 1.3, dz) + (rnd() - .5) * 1.2; if (d > rad + .3) continue; if (dx === 0 && dz === 0 && dy <= 1) continue;
      const shell = d > rad - 1; if (shell && rnd() < .3) continue; set(x + dx, cy + dy, z + dz, B[shell ? thin : dense]); }
    if (h > 5) { set(x + 1, G + h - 2, z, B[log]); set(x - 1, G + h - 1, z + 1, B[log]); } };
  const pine = (x, z, h) => { for (let y = 1; y <= h; y++) set(x, G + y, z, B.pineLog); for (let y = 3; y <= h + 1; y++) { const rad = Math.max(0, Math.round((h + 1 - y) * .4 - ((y & 1) ? .6 : 0)));
      for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) if (Math.hypot(dx, dz) <= rad + .3 && !(dx === 0 && dz === 0 && y <= h) && rnd() < .9) set(x + dx, G + y, z + dz, B.pineLeaves); } };
  // 1 mixed deciduous forest (x 4-44, z 4-44)
  const blob = (x, z, k) => Math.sin(x * .31 + k) * Math.cos(z * .27 - k) + Math.sin((x + z) * .13 + k * 2) * .6; fillG(4, 4, 44, 44, (x, z) => blob(x, z, 1) > .9 ? B.moss : blob(x, z, 4) > .8 ? B.soilDark : B.litter);
  for (const [x, z, s] of [[10, 10, 'oak'], [22, 8, 'maple'], [34, 12, 'hickory'], [14, 24, 'maple'], [28, 26, 'oak'], [40, 30, 'birch'], [8, 38, 'hickory'], [22, 40, 'oak'], [36, 42, 'maple']])
    tree(x, z, s + 'Log', s + 'Leaves', s + 'Thin', 6 + Math.floor(rnd() * 3), 3 + Math.floor(rnd() * 2));
  for (let i = 0; i < 160; i++) { const x = 4 + Math.floor(rnd() * 41), z = 4 + Math.floor(rnd() * 41); plant(x, z, [B.fern, B.fern, B.undergrowth, B.shrub, B.berryBush, B.sapling, B.mushrooms, B.tallGrass][Math.floor(rnd() * 8)]); }
  prop('fallenlog', 18, 17, 0, .3); prop('fallenlog', 31, 35, 4, 1.9); prop('treestump', 26, 18, 0); prop('treestump', 12, 30, 2); prop('branch', 20, 30, 1, .8); prop('deadfall', 38, 20, 1); prop('roots', 30, 23, 0); prop('mosspatch', 16, 34, 1);
  // 2 pine woodland (x 50-86, z 4-40)
  fillG(50, 4, 86, 40, () => rnd() < .8 ? B.needles : B.soilDark);
  for (let i = 0; i < 14; i++) pine(53 + Math.floor(rnd() * 31), 7 + Math.floor(rnd() * 31), 8 + Math.floor(rnd() * 5));
  for (let i = 0; i < 40; i++) plant(50 + Math.floor(rnd() * 37), 4 + Math.floor(rnd() * 37), [B.fern, B.deadBush, B.mushrooms, B.dryGrass][Math.floor(rnd() * 4)]);
  prop('pinecones', 60, 20, 0); prop('pinecones', 72, 30, 0); prop('fallenlog', 66, 12, 1, 1.2); prop('treestump', 78, 24, 1); prop('shelffungi', 77.6, 25, 1, -Math.PI / 2, G + 1.3);
  // 3 meadow (x 4-44, z 52-86)
  fillG(4, 52, 44, 86, () => B.meadow); for (let x = 4; x <= 44; x++) for (let z = 52; z <= 86; z++) { const v = rnd(); if (v < .45) plant(x, z, B.tallGrass); else if (v < .6) plant(x, z, B.tallGrass2); else if (v < .66) plant(x, z, B.wildflowers); else if (v < .7) plant(x, z, B.weeds); else if (v < .72) plant(x, z, B.dryShrub); }
  prop('boulder', 24, 70, 1); prop('stones', 14, 60, 1);
  // 4 abandoned field (x 50-86, z 52-86): furrows, dead corn in rows with gaps, weeds taking over, a strip of dead wheat
  fillG(50, 52, 86, 86, (x, z) => rnd() < .85 ? B.tilled : B.patchy);
  for (let x = 50; x <= 86; x++) for (let z = 52; z <= 72; z++) { if (z % 2) { if (rnd() < .3) plant(x, z, B.cropWeeds); continue; } const v = rnd(); if (v < .62) plant(x, z, B.deadCorn); else if (v < .82) plant(x, z, B.cropWeeds); else if (v < .9) plant(x, z, B.weeds); }
  for (let x = 50; x <= 86; x++) for (let z = 75; z <= 86; z++) { const v = rnd(); if (v < .7) plant(x, z, B.deadWheat); else if (v < .85) plant(x, z, B.cropWeeds); }
  // 5 limestone outcrop (x 92-122, z 4-30): layered beds stepping back, mossy rock, boulders, ledge
  fillG(92, 4, 122, 30, () => rnd() < .6 ? B.patchy : B.dryDirt);
  for (let x = 96; x <= 118; x++) for (let z = 8; z <= 18; z++) { const h = Math.max(0, Math.round(6 - (z - 8) * .7 + Math.sin(x * .5) * 1.2 + (rnd() - .5) * .8)); for (let y = 1; y <= h; y++) set(x, G + y, z, y === h && Math.sin(x * .7 + z) > .3 ? B.mossRock : B.limestone); }
  prop('boulder', 100, 24, 2); prop('boulder', 112, 25, 3); prop('boulder', 106, 27, 0); prop('boulder', 117, 22, 4); for (let i = 0; i < 25; i++) plant(92 + Math.floor(rnd() * 31), 19 + Math.floor(rnd() * 12), [B.dryGrass, B.weeds, B.thorns][Math.floor(rnd() * 3)]);
  // 6 muddy riverbank (x 92-122, z 40-70): bank sloping down to a silt channel (water comes in B4)
  for (let x = 92; x <= 122; x++) for (let z = 40; z <= 70; z++) { const d = z - 40; if (d < 8) set(x, G, z, d < 4 ? B.meadow : B.mud); else if (d < 12) { set(x, G, z, 0); set(x, G - 1, z, d < 10 ? B.wetSand : B.pebbles); } else { set(x, G, z, 0); set(x, G - 1, z, 0); set(x, G - 2, z, B.riverMud); } }
  for (let x = 92; x <= 122; x++) { for (const z of [44, 45, 46, 47]) if (rnd() < .6) plant(x, z, B.reeds); if (rnd() < .25) { const z = 48 + Math.floor(rnd() * 2); if (W.get(x, G, z) === 0 && W.get(x, G - 1, z)) set(x, G, z, B.reeds); } }
  prop('driftwood', 100, 51, 0, .2, G); prop('driftwood', 114, 50, 1, 0, G); prop('roots', 108, 45, 1); prop('stones', 96, 50, 1, 0, G);
  // 7 building with ivy (x 96-104, z 78-86), brick, 5 high: ivy from the ground up one wall, hanging over the roof edge, a corner wrap, dead ivy, patches
  for (let x = 96; x <= 104; x++) for (let z = 78; z <= 86; z++) for (let y = 1; y <= 5; y++) if (x === 96 || x === 104 || z === 78 || z === 86 || y === 5) set(x, G + y, z, B.brick);
  fillG(92, 74, 110, 92, () => B.patchy);
  const ivy = (x, y, z, k, st) => { set(x, G + y, z, B[k]); W.setState(x, G + y, z, st); };
  // south wall faces -z (z = 77 cells, against z = 78): base, climb, top; hang along the roof edge at y 5
  for (const x of [97, 98, 99]) { ivy(x, 1, 77, 'ivyBase', 2); ivy(x, 2, 77, 'ivyClimb', 2); ivy(x, 3, 77, 'ivy', 2); ivy(x, 4, 77, x === 98 ? 'ivy' : 'ivyTop', 2); }
  ivy(100, 1, 77, 'ivyBase', 2); ivy(100, 2, 77, 'ivyTop', 2); ivy(102, 3, 77, 'ivyPatch', 2); ivy(101, 4, 77, 'ivyHang', 2); ivy(102, 4, 77, 'ivyHang', 2); ivy(103, 4, 77, 'ivySparse', 2);
  ivy(95, 1, 77, 'ivyCorner', 2); ivy(95, 2, 77, 'ivyCorner', 2);
  for (const z of [80, 81, 82, 83]) { ivy(105, 1, z, 'ivyDead', 1); if (z < 82) ivy(105, 2, z, 'ivyDead', 1); } ivy(105, 3, 84, 'ivySpread', 1); ivy(105, 3, 85, 'ivySpread', 1);
  for (let i = 0; i < 30; i++) plant(92 + Math.floor(rnd() * 19), 74 + Math.floor(rnd() * 3), [B.weeds, B.tallGrass, B.thorns][Math.floor(rnd() * 3)]);
  return { blocks: W.DEF.length }; }, G));
await ev(async () => { const Rr = await import('/js/core/render.js'); Rr.rebuildLoaded(); });
await wait(8000);
const shot = async (n, x, y, z, yaw, pit) => { await ev(([G, x, y, z, yaw, pit]) => __dbg.tp(x, G + y, z, yaw, pit), [G, x, y, z, yaw, pit]); await wait(3200); await p.screenshot({ path: '/tmp/wt/b11_' + n + '.png' }); };
// camera: yaw 0 looks -z, PI looks +z, -PI/2 looks +x
for (const [tod, t] of [['noon', 12 * 60], ['sunrise', 6 * 60 + 40]]) { await ev(t => { __dbg.t = t; }, t);
  await shot(tod + '_forest', 24, 1.7, 48, 0, -.05); await shot(tod + '_pine', 68, 1.7, 44, 0, 0); await shot(tod + '_meadow', 24, 1.7, 90, 0, -.08); await shot(tod + '_field', 68, 1.7, 90, 0, -.1);
  await shot(tod + '_rock', 107, 2.5, 34, 0, -.12); await shot(tod + '_river', 107, 2.2, 38, Math.PI, -.25); await shot(tod + '_ivy', 100, 2, 70, Math.PI, .02); await shot(tod + '_air', 64, 40, 110, 0, -.55); }
await ev(() => { __dbg.t = 9 * 60; });
for (let i = 0; i < 6; i++) await shot('walk' + i, 26 - i * 1.5, 1.7, 46 - i * 6, -.15, -.05);
ok('errors', errs.slice(0, 5));
console.log('B11 ' + JSON.stringify(R));
