// Riverside General Hospital: creates a "Riverside General" studio project (the generated campus), checks what was stamped
// (unknown names, counts, the Room 214 objects and spawn), then takes shots. QUICK=1 skips shots, ONLY=a,b picks shots, PRE= name prefix.
// Shots in /tmp/wt/rgh_*.png.
const R = {}; const ok = (k, v) => { R[k] = v; console.log(k, JSON.stringify(v)); }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null, want = n => !ONLY || ONLY.includes(n), PRE = process.env.PRE || '';
const errs = []; p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'RGH test'); await p.click('#spPre button[data-k="rgh"]'); await p.click('#spCreate');
const t0 = Date.now();
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__rgh, null, { timeout: 600000 });
ok('bootMs', Date.now() - t0); await wait(3000);
ok('stamp', await ev(async () => { const W = __wd.Wd, R2 = await import('/js/data/registry.js'), H = await import('/js/world/hospital.js'), T = await import('/js/world/template.js'); const t = H.buildHospital();
  const v = T.validate(t, R2.known()); const known = R2.known(); const decorTypes = [...new Set(t.decor.map(d => d.type))];
  const DK = (await import('/js/world/decor.js')).DECAL_KINDS, decals = [...new Set(t.decor.filter(d => d.type === 'decal').map(d => d.kind))].filter(k => !(DK.includes ? DK.includes(k) : DK[k]));
  return { wardCheck: (H.buildHospital.wardCheck || ['no check']).slice(0, 20), warnings: __rgh.warnings.slice(0, 30), valid: v.ok, errs: v.errs.slice(0, 10), warn: v.warn.slice(0, 10), blocks: t.palette.length, doors: t.doors.length, furniture: t.furniture.length, decor: t.decor.length, letters: t.letters.length, markers: t.markers.map(m => m.id),
    noVisual: [...new Set(W.decor.filter(o => !o.g || !o.g.children || (o.g.children.length === 0 && !o.g.isMesh)).map(o => o.type + (o.kind ? ':' + o.kind : '')))].slice(0, 40), badDecals: decals, world: { furn: W.furniture.length, doors: W.doors.length, decor: W.decor.length, nblocks: W.DEF.length }, off: [__rgh.ox, __rgh.oy, __rgh.oz] }; }));
ok('spawn', await ev(() => [__dbg.P.pos.x, __dbg.P.pos.y, __dbg.P.pos.z].map(v => +v.toFixed(1))));
const O = R.stamp.off, G = 9; // local -> world
const goTo = async (x, y, z, tx, ty, tz, clock = 6.5 * 60) => { await ev(async ([x, y, z, tx, ty, tz, clock, O]) => { const { state } = await import('/js/core/state.js'); state.fly = true; state.noclip = true; state.clock = clock;
  const dx = tx - x, dy = ty - y, dz = tz - z, yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(dy, Math.hypot(dx, dz)); __dbg.tp(x + O[0], y + O[1], z + O[2], yaw, pitch); const S = await import('/js/game/survival.js'); S.applyTime && S.applyTime(); }, [x, y, z, tx, ty, tz, clock, O]); await wait(2500); };
const shot = async (name, ...a) => { if (!want(name)) return; await goTo(...a); await wait(2500); await p.screenshot({ path: `/tmp/wt/rgh_${PRE}${name}.png` }); console.log('shot', name); };
if (!process.env.QUICK) {
  // eye height: y passed is feet; tp takes feet position
  await shot('aerial', 230, 60, 10, 130, 10, 100, 10 * 60);
  await shot('aerialw', 10, 55, 200, 110, 10, 90, 10 * 60);
  await shot('brick', 40, 12, 72, 66, 16, 82, 10 * 60);
  await shot('roof', 128, 32, 104, 160, 28, 92, 10 * 60);
  await shot('front', 112, 11, 20, 112, 16, 60, 8 * 60);
  await shot('room214', 163.5, G + 4 + 1.4, 88.9, 159.5, G + 5.8, 93.5, 6.2 * 60); // the wake-up view: down the bed to the door
  await shot('room214b', 160.4, G + 4 + 1.6, 93.4, 165, G + 5, 88.5, 6.2 * 60);
  await shot('ward', 157, G + 4 + 1, 89, 122, G + 5.5, 89, 7 * 60);
  await shot('lobby', 111.5, G + 1, 50, 111.5, G + 3, 66, 9 * 60);
  await shot('fireesc', 178, G + 11, 104, 169, G + 6, 94, 6.2 * 60);
  await shot('fireesc2', 169, G + 9.2, 98.5, 169.5, G + 7, 91, 6.2 * 60);
  await shot('win214', 163, G + 5.6, 91, 168, G + 6.4, 90, 6.2 * 60);
  await shot('giftshop', 109, G + 2.2, 57, 102.5, G + 1, 64.5, 9 * 60);
  await shot('cafeteria', 109.5, G + 2.2, 103, 109.5, G + 1, 110.5, 9 * 60);
  await shot('kitchen', 137, G + 2.4, 120.5, 133, G + 1, 116, 9 * 60);
  await shot('oldward', 80, G + 4 + 1, 60, 80, G + 5.5, 100, 9 * 60);
  await shot('archive', 137, G - 4 + 1.6, 92.5, 147, G - 4 + .8, 98.5, 10 * 60);
  await shot('switchrm', 137, G - 8 + 1.6, 92.5, 147, G - 8 + 1, 99.5, 10 * 60);
  await shot('oldstairs', 74, G + 4 + 1.6, 98, 66, G + 4 + 1, 98, 10 * 60);
  await shot('staffroom', 160.5, G + 1.6, 88.5, 166, G + .6, 92.5, 10 * 60);
  await shot('icu', 150, G + 8 + 1.6, 89, 125, G + 8 + 1, 89, 10 * 60);
  await shot('er', 130, G + 1.6, 60, 165, G + 1, 70, 10 * 60);
  await shot('morgue', 133, G - 4 + 1.6, 85, 122, G - 4 + .8, 82, 10 * 60);
  await shot('rehab', 160.5, G + 12 + 1.6, 82, 166, G + 12 + .4, 92, 10 * 60);
  await shot('rehab2', 166, G + 12 + 1.7, 82.5, 160, G + 12 + .9, 90, 10 * 60);
  await shot('nursery', 160.4, G + 12 + 1.6, 102.6, 165, G + 12 + .4, 99, 10 * 60);
  await shot('nursery2', 165.5, G + 12 + 1.7, 99.6, 161.5, G + 12 + .9, 103.5, 10 * 60);
  await shot('delivery', 160.4, G + 12 + 1.6, 105.4, 166, G + 12 + .4, 109, 10 * 60);
  await shot('lab', 121.3, G + 16 + 1.6, 105.3, 125, G + 16 + .6, 109.6, 10 * 60);
  await shot('chapel', 83.4, G + 1.6, 57.5, 93, G + .6, 65, 10 * 60);
  await shot('erwait', 125.5, G + 1.8, 61, 137, G + .6, 50, 10 * 60);
  await shot('erwait2', 137, G + 1.8, 50, 128, G + 1.6, 61.9, 10 * 60);
  await shot('chapel2', 85, G + 1.7, 68, 88, G + 1.4, 57, 10 * 60);
  await shot('chapel3', 83.6, G + 1.8, 64.3, 94, G + 1.1, 64.3, 10 * 60);
  await shot('chapel4', 89, G + 1.7, 64.3, 86, G + 1, 72, 10 * 60);
  await shot('chapel5', 90.5, G + 1.7, 62, 83, G + 1.5, 66, 10 * 60);
  await shot('chapeldoor', 79.4, G + 1.7, 64.5, 82, G + 1.4, 59.5, 10 * 60);
  await shot('trauma', 125.5, G + 1.7, 67.6, 130.5, G + 1.7, 76, 10 * 60);
  await shot('obsv', 141.5, G + 1.7, 67.6, 146, G + 1.7, 76, 10 * 60);
  await shot('decon', 161.5, G + 1.7, 67.6, 165, G + 1.7, 77, 10 * 60);
  await shot('staffer', 167.5, G + 1.7, 67.6, 170, G + 1.7, 76, 10 * 60);
  await shot('radread', 102.5, G + 1.7, 125.6, 97, G + 1.7, 131, 10 * 60);
  await shot('mri', 118.5, G + 1.7, 125.6, 115, G + 1.7, 136, 10 * 60);
  await shot('filmstore', 124, G + 1.7, 125.6, 124, G + 1.7, 141, 10 * 60);
  await shot('wardb', 100, G + 5.7, 125.6, 104, G + 5.7, 138, 10 * 60);
  await shot('theatre', 113.5, G + 9.7, 125.6, 117, G + 9.7, 140, 10 * 60);
  await shot('overflow', 80, G + 5.7, 95, 80, G + 5.7, 58, 10 * 60);
  await shot('oldwait', 83.5, G + 1.7, 99.5, 94, G + 1.7, 100, 10 * 60);
  await shot('plante', 156, G + -6.3, 102, 164, G + -6.3, 86, 10 * 60);
  await shot('mech', 130, G + 5.7, 114, 148, G + 5.7, 126, 10 * 60);
  await shot('dock', 130, G + 1.7, 125.6, 150, G + 1.7, 132, 10 * 60);
  await shot('laundry', 130, G + -2.3, 128, 155, G + -2.3, 124, 10 * 60);
  await shot('admin', 125.4, G + 16 + 1.7, 85.6, 121.5, G + 16 + .8, 81.5, 10 * 60);
  await shot('oldoffice', 76.5, G + 8 + 1.7, 58, 66, G + 8 + .8, 62, 10 * 60);
  await shot('matroom', 131.4, G + 12 + 1.7, 105.4, 127.5, G + 12 + .8, 109.5, 10 * 60);
  await shot('clinic', 125.4, G + 1.7, 105.4, 121.5, G + .8, 109.5, 10 * 60);
  await shot('ctroom', 103.4, G + 1.7, 118.6, 97.5, G + 1, 113.5, 10 * 60);
  await shot('east', 230, 25, 95, 150, 20, 95, 7 * 60);
}
ok('errs', errs.slice(0, 8));
