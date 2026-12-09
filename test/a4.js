// Phase A4: doors and furniture get stable ids; containers and MP messages use them; old 'f<n>' container keys migrate.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(3500);
await p.click('#play'); await wait(500); await p.fill('#wName', 'A4'); await p.click('#wCreate'); await wait(800); await p.click('#ccGo'); await wait(3500);
const ids = () => ev(() => { const W = __wd.Wd; return { d: W.doors.map(d => d.id), f: W.furniture.map(f => f.id) }; });
const a = await ids();
ok('counts', [a.d.length, a.f.length]);
ok('allHaveIds', a.d.every(Boolean) && a.f.every(Boolean));
ok('unique', new Set([...a.d, ...a.f]).size === a.d.length + a.f.length);
ok('findId', await ev(() => { const W = __wd.Wd, f = W.furniture[3], d = W.doors[2]; return W.findId(f.id) === f && W.findId(d.id) === d && W.findId('nope') === null; }));
// loot a container by id, then an old-style save key migrates
ok('contKey', await ev(async () => { const F = await import('/js/world/furniture.js'), W = __wd.Wd; return F.fKey(W.furniture[5]); }));
ok('migrate', await ev(async () => { const S = await import('/js/game/save.js'), W = __wd.Wd, { CONT } = await import('/js/game/state.js').catch(() => ({})) ;
  const s = S.snapshot(); s.cont = [JSON.stringify(['f7', [['bandage', 2]]])]; S.applySave(s); const C = CONT || __dbg.CONT; const k = 'f:' + W.furniture[7].id; return C ? !!C.get(k) && C.get(k).items[0].k === 'bandage' : 'no CONT'; }));
// same ids after save + reload
await ev(() => __dbg.saveGame(true)); await wait(800);
await p.reload(); await p.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 120000 }); await wait(3500);
await p.click('#cont'); await wait(3000);
const a2 = await ids();
ok('stableAfterReload', JSON.stringify(a) === JSON.stringify(a2));
ok('errors', errs.slice(0, 5)); console.log('A4 ' + JSON.stringify(R));
