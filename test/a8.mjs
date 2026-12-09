// Two-player test: host + guest in one browser (BroadcastChannel transport, ?net=local). Run: node df/test/mp2.mjs [shotPrefix]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
const ROOT = process.env.GAME || '/home/user/game', pre = process.argv[2] || '/tmp/gs/mp';
const b = await chromium.launch({ args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 960, height: 540 } });
const errs = [];
await ctx.route('http://localhost:8124/**', r => { const u = new URL(r.request().url()); let f = ROOT + decodeURIComponent(u.pathname); if (f.endsWith('/')) f += 'index.html'; const ext = f.split('.').pop(); const ct = { html: 'text/html', js: 'application/javascript', png: 'image/png', jpg: 'image/jpeg', json: 'application/json', css: 'text/css' }[ext] || 'application/octet-stream'; try { r.fulfill({ body: fs.readFileSync(f), contentType: ct }); } catch (_) { r.fulfill({ status: 404, body: '' }); } });
await ctx.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', r => { const f = '/home/user/df/vendor/package/' + r.request().url().split('three@0.160.0/')[1]; r.fulfill({ body: fs.readFileSync(f), contentType: 'application/javascript' }); });
await ctx.route('https://fonts.**', r => r.fulfill({ body: '', contentType: 'text/css' }));
const page = async tag => { const p = await ctx.newPage(); p.on('console', m => { if (m.type() === 'error' && !/GPU stall|GL Driver/.test(m.text())) errs.push(tag + ': ' + m.text()); }); p.on('pageerror', e => errs.push(tag + ' PAGEERR ' + e.message));
  await p.goto('http://localhost:8124/index.html?net=local'); await p.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 180000 }); return p; };
const R = {}; const ok = (k, v) => { R[k] = v; console.log(k, JSON.stringify(v)); };
const H = await page('host'), G = await page('guest');
const ev = (p, f, a) => p.evaluate(f, a);
const until = async (p, f, a, ms = 30000) => { try { await p.waitForFunction(f, a, { timeout: ms }); return true; } catch (_) { return false; } };
// Phase A8: a guest on Classic joins a host playing the riverside_dev template: the guest is told the host's map, reloads
// with it, asks again by itself, and ends up with the same world (same generator, same blocks, poles, doors).
const reloaded = async p => { await p.waitForLoadState('load'); await p.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 180000 }); };
await H.click('#play'); await H.waitForTimeout(400); await H.fill('#wName', 'DevShared'); await H.selectOption('#wGen', 'riverside_dev');
await Promise.all([H.waitForNavigation({ timeout: 120000 }), H.click('#wCreate')]); await reloaded(H); await H.waitForTimeout(2500);
ok('hostCreator', await until(H, () => document.getElementById('charOv').classList.contains('show'), null, 20000));
await H.click('#ccGo'); await H.waitForTimeout(2500);
await ev(H, () => { if (document.getElementById('pause').classList.contains('show')) document.getElementById('resume').click(); });
ok('hostGen', await ev(H, async () => (await import('/js/core/state.js')).state.manifest.gen));
await ev(H, () => __net.startHost()); await until(H, () => !!__net.code); const code = await ev(H, () => __net.code); ok('code', code);
ok('guestBootGen', await ev(G, async () => (await import('/js/core/state.js')).state.manifest.gen));
await G.click('#play'); await G.waitForTimeout(400); await G.fill('#wJoinCode', code);
await Promise.all([G.waitForNavigation({ timeout: 60000 }), G.click('#wJoinGo')]).catch(e => ok('navErr', String(e).slice(0, 80))); await reloaded(G);
ok('guestRebooted', await ev(G, async () => (await import('/js/core/state.js')).state.manifest.gen));
ok('requestShown', await until(H, () => document.getElementById('mpReq').classList.contains('show'), null, 40000));
await ev(H, () => document.getElementById('mpReqY').click());
ok('creatorForGuest', await until(G, () => document.getElementById('charOv').classList.contains('show'), null, 40000));
await G.click('#ccGo');
ok('guestSynced', await until(G, () => __net.N.synced && document.getElementById('hud').classList.contains('on'), null, 40000));
const sig = p => ev(p, async () => { const M = await import('/js/world/manifest.js'), W = __wd.Wd, { state } = await import('/js/core/state.js'); return [state.manifest.gen, M.worldHash().split('.')[0], W.poles.length, W.doors.length, W.furniture.length]; });
const hs = await sig(H), gs = await sig(G); ok('hostSig', hs); ok('guestSig', gs); ok('sameWorld', JSON.stringify(hs) === JSON.stringify(gs));
ok('errors', errs.slice(0, 6)); console.log('A8 ' + JSON.stringify(R)); await b.close();
