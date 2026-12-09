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
// host: new world, start hosting
await H.click('#play'); await H.waitForTimeout(400); await H.fill('#wName', 'Shared'); await H.click('#wCreate'); await H.waitForTimeout(600); await H.click('#ccGo'); await H.waitForTimeout(2500);
await ev(H, () => { const D = __dbg; for (const z of D.zombies) z.g.parent && z.g.parent.remove(z.g); D.zombies.length = 0; D.tp(48.2, 11.1, 60, 0, -.75); if (document.getElementById('pause').classList.contains('show')) document.getElementById('resume').click(); });
await ev(H, () => __net.startHost()); await until(H, () => !!__net.code);
const code = await ev(H, () => __net.code); ok('code', code);
// guest: join with the code
await G.click('#play'); await G.waitForTimeout(400); await G.fill('#wJoinCode', code); await G.click('#wJoinGo');
ok('requestShown', await until(H, () => document.getElementById('mpReq').classList.contains('show'), null, 20000));
await ev(H, () => document.getElementById('mpReqY').click());
ok('creatorForGuest', await until(G, () => document.getElementById('charOv').classList.contains('show'), null, 40000));
await G.click('#ccGo');
ok('guestSynced', await until(G, () => __net.N.synced && document.getElementById('hud').classList.contains('on'), null, 40000)); if (!R.guestSynced) { console.log('ERRS', JSON.stringify(errs.slice(0, 15))); process.exit(1); }
await ev(G, () => { const D = __dbg; for (const z of D.zombies) z.g.parent && z.g.parent.remove(z.g); D.zombies.length = 0; if (document.getElementById('pause').classList.contains('show')) document.getElementById('resume').click(); });
ok('guestNearHost', await ev(G, () => Math.hypot(__dbg.P.pos.x - 48.2, __dbg.P.pos.z - 60) < 3));
ok('avatarsBoth', [await until(H, () => [...__net.N.players.values()].some(p => p.av && p.av.have), null, 20000), await until(G, () => [...__net.N.players.values()].some(p => p.av && p.av.have), null, 20000)]);
ok('hostPlayers', await ev(H, () => [...__net.N.players.values()].map(p => [p.peer, p.ok, !!p.av, p.name])));
ok('guestMe', await ev(G, () => [__net.N.t.me, __net.N.hostPeer]));
// look at each other in daylight
await ev(H, () => { __dbg.t = 12 * 60; __dbg.tp(48.2, 11.1, 60, Math.PI, 0); __dbg.sel(1); }); await ev(G, () => __dbg.tp(48.2, 11.1, 63.5, 0, -.05)); await G.waitForTimeout(3000); await G.screenshot({ path: pre + '_face.png' }); await ev(H, () => __dbg.sel(0));
// host places a block -> guest sees it
const hb = await ev(H, () => { const D = __dbg; D.tp(48.2, 11.1, 60, 0, -.75); return new Promise(r => setTimeout(() => { D.slots[2] = { k: 3, n: 12 }; D.sel(2); D.place(); const t = D.target; r(t ? [t.x, t.y, t.z, t.nx, t.ny, t.nz] : null); }, 1500)); });
ok('hostPlaced', hb); if (!hb) ok('hostDbg', await ev(H, () => [document.getElementById('pause').classList.contains('show'), [...document.querySelectorAll('.ov.show')].map(e => e.id), __dbg.P.pos.toArray(), __dbg.P.pitch]));
const spot = hb && [hb[0] + (hb[3] || 0), hb[1] + (hb[4] || 0), hb[2] + (hb[5] || 0)];
ok('guestSeesHostBlock', spot ? await until(G, s => window.__wd && __wd.get(...s) === 3, spot, 15000) : 'no target');
// guest drops an item -> host sees it; host picks it up -> gone for guest
await ev(G, () => { __dbg.give('beans', 3, true); const i = __dbg.slots.findIndex(s => s && s.k === 'beans'); __dbg.dropItem(true, i); });

const dropUid = await ev(G, () => __dbg.WITEMS[__dbg.WITEMS.length - 1].uid);
ok('hostSeesDrop', await until(H, u => __dbg.WITEMS.some(w => w.uid === u), dropUid, 15000));
await ev(H, u => { const w = __dbg.WITEMS.find(w => w.uid === u); if (w) __dbg.pickWItem(w); }, dropUid);
if (R.hostSeesDrop) ok('guestSeesPickup', await until(G, u => !__dbg.WITEMS.some(w => w.uid === u), dropUid, 15000));
// door toggled by guest -> host
const di = await ev(G, () => { const D = __dbg; const i = D.doors.findIndex(d => d.state === 'closed' && !d.locked); D.toggleDoor(D.doors[i]); return [i, D.doors[i].state]; });
ok('guestDoor', di); ok('hostSeesDoor', await until(H, i => __dbg.doors[i].state === 'open', di[0], 15000));
// furniture by id (A4): guest tips a piece over -> host sees the same piece (matched by id, not list position)
const fid = await ev(G, () => { const W = __wd.Wd, f = W.furniture.find(f => !f.tilt && !f.gone); f.tilt = true; return W.idOf(f, 'furn'); });
ok('hostSeesFurn', await until(H, id => __wd.Wd.findId(id)?.tilt === true, fid, 15000));
ok('doorIds', await ev(H, () => __wd.Wd.doors.map(d => d.id).slice(0, 3)));
// container: host rolls a trunk, guest sees same contents, guest takes all -> host empty
const ck = await ev(H, () => { const D = __dbg; D.CONT.set('test1', { items: [{ k: 'beans', n: 2 }, { k: 'cloth', n: 1 }] }); return 'test1'; });
ok('guestSeesCont', await until(G, () => __dbg.CONT.get('test1')?.items.length === 2, null, 15000));
await ev(G, () => { __dbg.CONT.get('test1').items.length = 0; });
ok('hostSeesTaken', await until(H, () => __dbg.CONT.get('test1')?.items.length === 0, null, 15000));
// time follows host
await ev(H, () => { __dbg.t = 22 * 60; }); ok('timeSynced', await until(G, () => __dbg.snap().clock > 21.9 * 60, null, 10000));
ok('dbg', [await ev(H, () => [__dbg.snap().clock, __net.N.t.me, __net.N.role, performance.now()|0]), await ev(G, () => [__dbg.snap().clock, __net.N.hostPeer, __net.N.synced, performance.now()|0, !!__net.N.t])]);
await H.waitForTimeout(2000); ok('dbg2', [await ev(H, () => [__dbg.snap().clock, performance.now()|0]), await ev(G, () => [__dbg.snap().clock, performance.now()|0])]);
// guest record saved at host
await ev(G, () => { __dbg.P.hp = 57; }); await G.waitForTimeout(500); await ev(G, () => __net.N.meT = 99);
ok('hostHasGuestRecord', await until(H, () => Object.values(__net.N.rec).some(r => Math.abs(r.p.hp - 57) < 3), null, 20000));
// ---- shared infected ----
await ev(H, () => { __dbg.t = 12 * 60; });
const zid = await ev(H, () => { const z = __dbg.makeZombie(48.5, 70.5, 'walker'); z.state = 'wander'; return z.zid; });
ok('guestSeesZombie', await until(G, id => __dbg.zombies.some(z => z.zid === id && z.remote), zid, 15000));
await G.waitForTimeout(1500);
ok('zombiePosMatch', [await ev(H, id => __dbg.zombies.find(z => z.zid === id).pos.toArray().map(v => +v.toFixed(1)), zid), await ev(G, id => __dbg.zombies.find(z => z.zid === id).pos.toArray().map(v => +v.toFixed(1)), zid)]);
const hp0 = await ev(H, id => __dbg.zombies.find(z => z.zid === id).hp, zid);
await ev(G, id => { const z = __dbg.zombies.find(z => z.zid === id); __dbg.hurtZombie(z, 30, new (z.pos.constructor)(0, 0, -1), 'body', 1); }, zid);
ok('guestHitReachesHost', await until(H, ([id, h]) => __dbg.zombies.find(z => z.zid === id).hp < h, [zid, hp0], 10000));
const xp0 = await ev(G, () => __dbg.P.xp);
await ev(G, id => { const z = __dbg.zombies.find(z => z.zid === id); __dbg.hurtZombie(z, 999, new (z.pos.constructor)(0, 0, -1), 'body', 1); }, zid);
ok('zombieDiesForGuest', await until(G, id => !!__dbg.zombies.find(z => z.zid === id).dead, zid, 10000));
ok('guestGotKillXP', await until(G, x => __dbg.P.xp > x, xp0, 10000));
// infected attack the guest
const ghp = await ev(G, () => { __dbg.P.hp = 100; return __dbg.P.pos.toArray(); });
await ev(H, p => { const z = __dbg.makeZombie(p[0] + .6, p[2] + .6, 'walker'); z.state = 'chase'; z.alert = 20; }, ghp);
ok('zombieHurtsGuest', await until(G, () => __dbg.P.hp < 100, null, 20000));
// animals
await G.waitForTimeout(1200);
ok('animalPosMatch', [await ev(H, () => __dbg.animals[3].pos.toArray().map(v => +v.toFixed(1))), await ev(G, () => __dbg.animals[3].pos.toArray().map(v => +v.toFixed(1)))]);
const ah0 = await ev(H, () => __dbg.animals[20].hp);
await ev(G, () => __dbg.hurtAnimal(__dbg.animals[20], 5, null));
ok('guestHurtsAnimal', await until(H, h => __dbg.animals[20].hp < h, ah0, 10000));
// PvP
await ev(G, () => __dbg.tp(48.2, 11.1, 63.5, 0, -.05)); await ev(H, () => { __dbg.tp(48.2, 11.1, 60, Math.PI, 0); __dbg.P.hp = 100; for (const z of __dbg.zombies) z.g.parent && z.g.parent.remove(z.g); __dbg.zombies.length = 0; }); await G.waitForTimeout(1500);
ok('pvpOffNoDamage', await ev(G, () => { const p = [...__net.N.players.values()].find(q => q.av); __net.hitPlayer(p.peer, 30, { x: 0, z: -1 }, false); return true; }));
await G.waitForTimeout(1500); ok('hostHpAfterPvpOff', await ev(H, () => Math.round(__dbg.P.hp)));
await ev(H, () => { __net.N.pvp = true; __net.N.t && 0; }); await ev(H, () => document.getElementById('mpOv') && 0);
await ev(H, () => { const N = __net.N; N.pvp = true; }); await ev(H, () => __net.accept && 0);
await ev(H, () => { /* resend roster with pvp */ const N = __net.N; const m = { t: 'roster', pvp: 1, list: [[N.t.me, 'Host'], ...[...N.players.values()].filter(p => p.ok).map(p => [p.peer, p.name])] }; __net.rsendForTest ? __net.rsendForTest(m) : 0; });
ok('guestKnowsPvp', await until(G, () => __net.N.pvp, null, 10000));
ok('guestRaysHost', await ev(G, () => { const D = __dbg; const o = D.P.pos.clone(); o.y += 1.6; const r = __net.rayPlayer(o, new (o.constructor)(0, 0, -1), 20); return r && r.t; }));
await ev(G, () => { const p = [...__net.N.players.values()].find(q => q.av); for (let i = 0; i < 5; i++) __net.hitPlayer(p.peer, 30, { x: 0, z: -1 }, false); });
ok('pvpDamagesHost', await until(H, () => __dbg.P.hp < 100, null, 10000));
ok('killFeed', await until(G, () => [...document.querySelectorAll('.toast')].some(t => /killed/.test(t.textContent)), null, 15000));
await H.screenshot({ path: pre + '_host.png' }); await G.screenshot({ path: pre + '_guest.png' });
// kick
await ev(H, () => { const p = [...__net.N.players.values()][0]; __net.kick(p.peer); });
ok('guestKicked', await until(G, () => !document.getElementById('hud').classList.contains('on'), null, 20000));
console.log('MP2 ' + JSON.stringify(R)); console.log(errs.slice(0, 15).join('\n')); await b.close();
