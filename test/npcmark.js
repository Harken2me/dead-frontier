// NPC marker: placed, labelled, edited, saved in a template capture.
const R = {}; const ok = (k, v) => { R[k] = v; }; const ev = (f, a) => p.evaluate(f, a); const wait = ms => p.waitForTimeout(ms);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await wait(2000); await p.click('#studioB'); await wait(400);
await p.fill('#spName', 'Npc'); await p.click('#spPre button[data-k="room"]'); await p.click('#spCreate');
await p.waitForFunction(() => document.body.classList.contains('studio') && window.__dbg && __dbg.P && window.__bt, null, { timeout: 120000 });
await wait(2000);
ok('npc', await ev(() => { const st = __wd.state; st.stMarker.kind = 'npc'; const G = __wd.Wd.GY; const m = __bt.MK.addMarker({ x: 10.5, y: G + 1, z: 10.5, ry: 0 }); __bt.MK.syncMarkers && __bt.MK.syncMarkers(); m.role = 'medic'; m.fac = 'ark'; return [m.id, m.kind, __bt.MK.markerLabel(m)]; }));
await wait(500); ok('errors', errs.slice(0, 5)); console.log('NPC ' + JSON.stringify(R));
