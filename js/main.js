// Entry point: loads the world, title screen and starts the game.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import './net/net.js';
import { netBoot } from './net/net.js';
import { buildTextures, arrayFromFiles } from './textures.js';
import * as Wd from './world.js';
import { state, hooks } from './core/state.js';
import { $, isTouch } from './core/util.js';
import { NX, NZ, U, applyQuality, canvas, far, rebuild, renderer, setupPost, streamChunks, setViewDist, chunkStats, setChunkGate } from './core/render.js';
import { buildSigns, makeCar } from './world/scenery.js';
import { buildDoors } from './world/doors.js';
import { buildFurniture } from './world/furniture.js';
import { buildDecor, buildNote, buildPoles } from './world/decor.js';
import { countOf, slots } from './game/inventory.js';
import { drawHotbar } from './ui/icons.js';
import { P, hits } from './game/player.js';
import { makeZombie } from './game/zombies.js';
import { addXP, applyTime, drawQuest } from './game/survival.js';
import { applyChar, computeTops, toast } from './ui/hud.js';
import { cc, closeCreator, giveKit, openCreator } from './ui/creator.js';
import { initAudio } from './core/audio.js';
import { addWItem, buildWItems, restAt } from './game/worlditems.js';
import { spawnAnimals } from './game/creatures.js';
import { closeOv, openOv } from './ui/overlays.js';
import { spawnPlayer } from './ui/settings.js';
import { update } from './game/loop.js';
import './game/felling.js';
import { forestStats } from './world/forest.js';
import { GENERATORS, newManifest, runGenerator } from './world/manifest.js';
// session storage can throw in some browsers and embedded views ("The operation is insecure"): never let it stop the game
const ssGet = k => { try { return sessionStorage.getItem(k); } catch (_) { return null; } }, ssSet = (k, v) => { try { sessionStorage.setItem(k, v); } catch (_) {} }, ssDel = k => { try { sessionStorage.removeItem(k); } catch (_) {} };
import { WKEY, applySave, connectDb, deleteWorld, fitView, frame, loadIndex, loadWorldData, nameTaken, saveGame, saveIndex, takeBase } from './game/save.js';
import * as Tpl from './world/template.js';
import * as TplWorld from './world/tplworld.js';
import * as Reg from './data/registry.js';
import { STUDIO, studioBoot, studioTick, openStudioList } from './studio/studio.js';
window.__tpl = { T: Tpl, W: TplWorld, R: Reg };
const { GY, B, DEF } = Wd;

// ---------- boot ----------
async function loadPx(src) { const im = await new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error('Missing ' + src)); i.src = src; });
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 64, 64); return new Uint8Array(g.getImageData(0, 0, 64, 64).data.buffer); }
(async () => {
  try { await Promise.race([document.fonts.load('700 40px Oswald'), new Promise(r => setTimeout(r, 1500))]); } catch (_) {}
  const { tex, names, layers } = await buildTextures(loadPx); state.LAYERS = layers; state.LNAMES = names; { const gl = renderer.getContext(), mx = gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS); state.maxLayers = mx; if (layers.length > mx) console.warn('Texture layers ' + layers.length + ' exceed this device limit ' + mx); } U.uT.value = tex; Wd.setLayers(names);
  U.uOv.value = await arrayFromFiles(loadPx, Array.from({ length: 12 }, (_, i) => `tex/DF_ROAD_005_V${String(i + 1).padStart(2, '0')}_overlay_v2.png`));
  { // road paint: his yellow line (runs along z), the same turned to run along x, and faded white edge lines both ways (Phase B6)
    const y = await loadPx('tex/DF_ROAD_007_V14_v1.png'), turn = px => { const o = new Uint8Array(px.length); for (let r = 0; r < 64; r++) for (let c = 0; c < 64; c++) o.set(px.subarray((c * 64 + 63 - r) * 4, (c * 64 + 63 - r) * 4 + 4), (r * 64 + c) * 4); return o; };
    const wh = y.slice(); for (let i = 0; i < wh.length; i += 4) { const l = (wh[i] * .3 + wh[i + 1] * .59 + wh[i + 2] * .11) / 150; wh[i] = Math.min(255, 206 * l); wh[i + 1] = Math.min(255, 202 * l); wh[i + 2] = Math.min(255, 188 * l); }
    U.uDec.value = await arrayFromFiles(async px => px, [y, turn(y), wh, turn(wh)]); }
  state.colCol = DEF.map(d => { if (!d.top && !d.all && !d.side) return [0, 0, 0]; const n = d.top || d.all || d.side; const L = layers[names[n.endsWith('*') ? n.slice(0, -1) + '1' : n]]; let r = 0, g = 0, b = 0, c = 0;
    for (let i = 0; i < L.length; i += 32) if (L[i + 3] > 0) { r += L[i]; g += L[i + 1]; b += L[i + 2]; c++; } return [r / c, g / c, b / c]; });
  if (STUDIO) $('load').textContent = 'Opening ' + STUDIO.name + '…'; const bootGen = ssGet('df_boot_gen'), bootSeed = ssGet('df_boot_seed'), bootSize = ssGet('df_boot_size'); ssDel('df_boot_gen'); ssDel('df_boot_seed'); ssDel('df_boot_size'); // a world made by another generator reloads the page with it (A7)
  state.manifest = STUDIO ? newManifest({ gen: 'flat', ground: STUDIO.ground, seed: 0, size: 'classic' }) : newManifest(bootGen && GENERATORS[bootGen] ? { gen: bootGen, ...(bootSeed ? { seed: +bootSeed } : {}), ...(GENERATORS[bootGen].lazy ? { size: Wd.W === 2048 ? 'small' : 'medium' } : {}) } : {}); await runGenerator(state.manifest); far.position.y = (Wd.spawns.edgeY ?? Wd.GY) + .98;
  if (Wd.LAZY) { far.visible = false; const F = await import('./world/foothills.js'), L = await import('./world/farland.js'); setChunkGate(F.chunkReady); hooks.worldTick = (x, z) => { F.fhTick(x, z, chunkStats().viewR); L.farTick(x, z); }; L.initFar(); hooks.fhInfo = F.fhInfo; } /* B5: columns are built on a worker as you move; far terrain past the blocks */
  { const sp = Wd.spawns.player || [Wd.W / 2, 0, Wd.D / 2]; setViewDist(hooks.SET?.view || (isTouch ? 6 : 8)); streamChunks(sp[0], sp[2], 0, !Wd.LAZY); } computeTops();
  takeBase(); buildSigns(); Wd.cars.forEach(makeCar); buildDoors(); buildDecor(); buildFurniture(); buildWItems(); if (!STUDIO && GENERATORS[state.manifest.gen]?.life !== false) { spawnAnimals(); buildPoles(); buildNote(); }
  setupPost(); applyQuality(); fitView(true);
  const infM = Wd.markers.filter(m => m.kind === 'infected'); // templates place their infected with markers (A7); Classic Riverside keeps its list
  if (!STUDIO && infM.length) for (const m of infM) for (let i = 0; i < (m.n || 1); i++) makeZombie(m.x + i * .6, m.z, m.zt || undefined, m.y != null ? { y: m.y } : {});
  else if (!STUDIO) for (const [x, z, t] of [[47, 96], [50, 70, 'walker'], [45, 52], [33, 76], [62, 84], [49, 30], [44, 108], [64, 29, 'armored']]) if (!hits(x + .2, GY + 1, z + .2, x + .8, GY + 2.8, z + .8)) makeZombie(x + .5, z + .5, t);
  slots[0] = { k: 'hatchet', n: 1 }; slots[1] = { k: 'pistol', n: 1 }; slots[2] = { k: B.planks, n: 12 }; slots[3] = { k: B.brick, n: 8 }; slots[4] = { k: B.grass, n: 4 }; if (Wd.LAZY || state.manifest?.gen === 'foothills_test') slots[9] = { k: 'shovel', n: 1 };
  spawnPlayer(); drawHotbar(); drawQuest(); addXP(0); applyTime(); update(0); renderer.setAnimationLoop(frame);
  $('load').textContent = ''; if (isTouch) { $('keys').style.display = 'none'; $('touchHelp').style.display = ''; } const pb = $('play'); pb.disabled = false; $('loadB').disabled = false;
  // hold the start until the ground and the trees around the player are built (they stream in over a few seconds, more on
  // phones), behind a plain cover with progress. A real loading screen comes later; this one gives up after 60 s.
  const TIPS = ['Search every building. Ammunition, water and medicine never stay plentiful for long.', 'Keep an eye out for medical supplies. They can be rare, but they keep you alive.',
    'More infected roam at night. Find somewhere safe before dark.', 'Noise carries. Gunshots and a falling tree can draw the infected to you.',
    'Chop a notch on the side you want a tree to fall, then cut from the other side.', 'A crowbar opens locked car trunks, safes and boarded doors.',
    'Eat and drink before it gets urgent. A hungry survivor works slower.', 'A bed lets you sleep through the night and wake up rested.',
    'Buck a felled trunk into logs, then clear the branches for sticks.', 'Carrying too much slows you down. Leave what you can come back for.'];
  // hold the start until the ground and the trees around the player are built (they stream in over a few seconds, more on
  // phones), behind Lucas's loading screen with a live bar and tips. Gives up after 60 s.
  const waitWorld = () => new Promise(res => { if (STUDIO) return res(); let cov = $('wload'); if (!cov) { cov = document.createElement('div'); cov.id = 'wload';
      cov.innerHTML = '<img class="wlArt" src="tex/loading.jpg" alt=""><div class="wlShade"></div><div class="wlUI"><div class="wlHead">Loading World...</div><div class="wlBar"><div id="wloadB"></div><div id="wloadP">0%</div></div><div class="wlTip"><b class="ic">&#9874;</b><span id="wloadT"></span></div></div>'; document.body.appendChild(cov); }
    let tip = Math.floor(Math.random() * TIPS.length), tipT = 0; const showTip = () => { $('wloadT').innerHTML = '<i>Tip:</i> ' + TIPS[tip % TIPS.length]; tip++; }; showTip();
    cov.style.display = 'block'; state.worldLoading = true; const t0 = performance.now(), n0 = forestStats().ticks; let most = 1, calm = 0, shown = 0;
    const step = () => { if (hooks.worldTick) hooks.worldTick(P.pos.x, P.pos.z); const missing = streamChunks(P.pos.x, P.pos.z, 3), fs = forestStats(), left = missing + fs.pendingNear; /* trees further out than 80 m fill in during play */ const counted = fs.trees === 0 || fs.ticks > n0; /* the forest has looked at what it still needs */ 
      { if (counted) most = Math.max(most, fs.pendingNear); const cs = chunkStats(), cp = cs.loaded / Math.max(1, cs.loaded + missing), fp = counted ? 1 - fs.pendingNear / Math.max(1, most) : 0, real = 100 * (cp * .55 + fp * .45), creep = 85 * (1 - Math.exp(-(performance.now() - t0) / 25000)); /* ground chunks, then nearby trees; a slow creep so it never sits still */
        shown = Math.max(shown, Math.min(97, Math.round(Math.max(real, creep)))); } $('wloadB').style.width = shown + '%'; $('wloadP').textContent = shown + '%'; /* the bar never goes backwards */
      if (performance.now() - tipT > 6500) { if (tipT) showTip(); tipT = performance.now(); }
      calm = left === 0 && (fs.trees === 0 || fs.ticks > n0 + 2) ? calm + 1 : 0; /* nothing left for a few frames in a row: the worker has caught up */
      if (calm > 10 || performance.now() - t0 > 60000) { $('wloadB').style.width = '100%'; $('wloadP').textContent = '100%'; setTimeout(() => { cov.style.display = 'none'; state.worldLoading = false; res(); }, 250); } else requestAnimationFrame(step); };
    requestAnimationFrame(step); });
  const startGame = async () => { await waitWorld(); setTimeout(() => fitView(true), 50); initAudio(); $('start').classList.remove('show'); $('start').style.display = 'none'; $('hud').classList.add('on'); state.playing = true; state.paused = false;
    if (!isTouch) { try { const r = canvas.requestPointerLock(); r && r.catch && r.catch(() => {}); } catch (_) {} } };
  hooks.startGame = startGame; hooks.studioTick = studioTick;
  if (STUDIO) { await studioBoot(); $('load').textContent = ''; return; } netBoot();
  $('studioB').onclick = () => openStudioList(); if (ssGet('df_after') === 'studio') { ssDel('df_after'); openStudioList(); }
  const playWorld = async w => { $('load').textContent = 'Loading ' + w.name + '…'; const sv = await loadWorldData(w.id); $('load').textContent = '';
    const gen = sv?.mf?.gen || 'classic_riverside', seeded = gen !== 'classic_riverside' && gen !== 'riverside_dev' && sv?.mf?.seed != null; /* seeded maps must be rebuilt from the save's own seed and size */
    if (sv && GENERATORS[gen] && (gen !== state.manifest.gen || (seeded && ((sv.mf.seed >>> 0) !== (state.manifest.seed >>> 0) || (sv.mf.size || '') !== (state.manifest.size || ''))))) { ssSet('df_boot_gen', gen); if (seeded) ssSet('df_boot_seed', String(sv.mf.seed >>> 0)); if (GENERATORS[gen].lazy) ssSet('df_boot_size', sv.mf.size === 'small' ? '2048' : '4096'); ssSet('df_after', 'play:' + w.id); location.reload(); return; } closeOv('worldsOv', true);
    if (!sv) { toast('That world could not be found on this device'); openWorlds(); return; } state.curWorld = w; applySave(sv); await startGame(); toast(`${w.name} · Day ${state.day}. Welcome back.`); };
  const newWorld = name => { state.pendingWorld = { id: 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), name, created: Date.now() }; closeOv('worldsOv', true); openCreator(); };
  const fmtWhen = t => { if (!t) return ''; const d = new Date(t); return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ', ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
  const fmtClock = c => { const h = Math.floor(c / 60) % 24, m = Math.floor(c % 60); return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  let wSel = null, wDelArm = null, wRen = null;
  window.openWorlds = function openWorlds(focusNew) { $('wNew').innerHTML = ''; drawWorlds(); openOv('worldsOv'); if (focusNew && !isTouch) setTimeout(() => $('wName')?.focus(), 60); };
  function drawWorlds() { const pn = $('wName'); if (pn) { for (let i = state.worldList.length + 1; ; i++) if (!nameTaken('World ' + i)) { pn.placeholder = 'World ' + i; break; } } const L = $('wList'), list = state.worldList.slice().sort((a, b) => (b.t || 0) - (a.t || 0)); L.innerHTML = '';
    const h = document.createElement('div'); h.className = 'dSec'; h.textContent = list.length ? `Saved worlds (${list.length})` : 'Saved worlds'; L.appendChild(h);
    if (!list.length) { const e = document.createElement('div'); e.className = 'dEmpty'; e.style.height = 'auto'; e.innerHTML = 'No worlds yet.<br>Create your first one on the right.'; L.appendChild(e); }
    for (const w of list) { const c = document.createElement('div'); c.className = 'wcard' + (wSel === w.id ? ' on' : '');
      const bgN = w.bg ? (w.bg[0].toUpperCase() + w.bg.slice(1)) : '';
      c.innerHTML = `${w.face ? `<img class="wf" src="${w.face}" alt="">` : '<div class="wf"></div>'}<div>${wRen === w.id ? `<input id="wRenI" maxlength="24" value="${w.name.replace(/"/g, '&quot;')}" style="width:100%;font:600 15px inherit;font-family:inherit;padding:5px 8px;border-radius:7px;border:1px solid #e8a54b;background:#120d09;color:#f2e6d2">` : `<h4></h4>`}<small><b>${(w.who || 'Survivor').replace(/</g, '')}</b>${bgN ? ' · ' + bgN : ''} · Lv ${w.lv || 1}</small><small>Day ${w.day || 1}, ${fmtClock(w.clock ?? 1110)} · played ${fmtWhen(w.t)}</small></div><div class="wbtns"></div>`;
      if (wRen !== w.id) c.querySelector('h4').textContent = w.name;
      const B = c.querySelector('.wbtns'), btn = (t, cls, fn) => { const b = document.createElement('button'); b.textContent = t; if (cls) b.className = cls; b.onclick = e => { e.stopPropagation(); fn(); }; B.appendChild(b); };
      if (wRen === w.id) { const done = () => { const v = $('wRenI').value.trim().slice(0, 24); if (!v) return; if (nameTaken(v, w.id)) { toast('You already have a world with that name'); return; } w.name = v; wRen = null; saveIndex(); drawWorlds(); };
        btn('Save', 'p', done); btn('Cancel', '', () => { wRen = null; drawWorlds(); }); setTimeout(() => { const i = $('wRenI'); if (i) { i.focus(); i.select(); i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') done(); }; } }, 30); }
      else { btn('Play', 'p', () => playWorld(w)); btn('Rename', '', () => { wRen = w.id; drawWorlds(); }); btn(wDelArm === w.id ? 'Tap again to delete' : 'Delete', 'r', () => { if (wDelArm !== w.id) { wDelArm = w.id; drawWorlds(); setTimeout(() => { if (wDelArm === w.id) { wDelArm = null; drawWorlds(); } }, 3500); return; } wDelArm = null; deleteWorld(w.id).then(() => { drawWorlds(); refreshCont(); }); toast(`Deleted ${w.name}`); }); }
      c.onclick = () => { wSel = w.id; drawWorlds(); }; c.ondblclick = () => playWorld(w); L.appendChild(c); }
    const N = $('wNew'); if (N.querySelector('#wName')) return; const def = (() => { for (let i = state.worldList.length + 1; ; i++) if (!nameTaken('World ' + i)) return 'World ' + i; })();
    N.innerHTML = `<div class="wform"><div class="dSec">Create a new world</div><p>A fresh Riverside with its own survivor, gear and progress. Your other worlds stay exactly as you left them.</p><label for="wName">World name</label><input id="wName" maxlength="24" placeholder="${def}" autocomplete="off"><p id="wErr" style="color:#ef8a6a;min-height:1em;margin:4px 0"></p><label for="wGen">Map</label><select id="wGen" style="width:100%;margin-bottom:8px"><option value="classic_riverside">Classic Riverside</option><option value="riverside_dev">Riverside (dev template, for testing)</option><option value="foothills">Foothills, 4 x 4 km (terrain only)</option><option value="foothills_s">Foothills, 2 x 2 km (terrain only)</option><option value="foothills_test">Foothills test region (512 m, terrain only)</option></select><button class="p" id="wCreate" style="width:100%">Create world and make your survivor</button></div>`; { const gs = $('wGen'); if (gs) gs.value = state.manifest.gen === 'foothills' && state.manifest.size === 'small' ? 'foothills_s' : state.manifest.gen; }
    const go = () => { const v = ($('wName').value.trim() || $('wName').placeholder).slice(0, 24); if (nameTaken(v)) { $('wErr').textContent = 'You already have a world called ' + v + '. Pick another name.'; return; }
      const g0 = $('wGen').value, g = g0 === 'foothills_s' ? 'foothills' : g0, sz = g0 === 'foothills_s' ? 'small' : 'medium';
      if (g !== state.manifest.gen || (GENERATORS[g].lazy && sz !== state.manifest.size)) { ssSet('df_boot_gen', g); if (GENERATORS[g].lazy) ssSet('df_boot_size', sz === 'small' ? '2048' : '4096'); ssSet('df_after', 'create:' + v); location.reload(); return; } newWorld(v); };
    $('wCreate').onclick = go; $('wName').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') go(); }; $('wName').oninput = () => { $('wErr').textContent = ''; }; }
  $('worldsClose').onclick = () => closeOv('worldsOv', true);
  const refreshCont = () => { const last = state.worldList.slice().sort((a, b) => (b.t || 0) - (a.t || 0))[0]; const c = $('cont'); c.disabled = !last; c.onclick = last ? () => playWorld(last) : null; c.setAttribute('aria-label', last ? 'Continue ' + last.name : 'Continue'); };
  $('loadB').onclick = () => openWorlds(false);
  try { state.worldList = JSON.parse(localStorage.getItem(WKEY) || '[]'); } catch (_) {} refreshCont();
  { const af = ssGet('df_after') || ''; if (/^(play|create):/.test(af)) { ssDel('df_after'); const v = af.slice(af.indexOf(':') + 1);
    if (af[0] === 'p') { const w = state.worldList.find(q => q.id === v); if (w) playWorld(w); } else newWorld(v); }
    else if (af.startsWith('join:')) { ssDel('df_after'); setTimeout(() => { openWorlds(false); const c = $('wJoinCode'); if (c) { c.value = af.slice(5); $('wJoinGo').click(); } }, 300); } }
  connectDb().then(loadIndex).then(() => { refreshCont(); if ($('worldsOv').classList.contains('show') && !wRen) drawWorlds(); });
  $('setB').onclick = () => $('setP').classList.add('show'); $('setClose').onclick = () => $('setP').classList.remove('show');
  $('quitB').onclick = () => $('quitP').classList.add('show'); $('quitClose').onclick = () => $('quitP').classList.remove('show');
  $('qual2').textContent = $('qual').textContent; $('qual2').onclick = () => { state.quality = 1 - state.quality; applyQuality(); $('qual2').textContent = $('qual').textContent; };
  pb.onclick = () => openWorlds(true); $('ccGo').onclick = () => { if (state.pendingJoin) { P.char = cc; applyChar(); giveKit(); closeCreator(); hooks.joinReady(); return; } if (!state.pendingWorld) { openWorlds(true); return; } state.curWorld = { ...state.pendingWorld }; state.pendingWorld = null; state.manifest = newManifest({ gen: state.manifest.gen, seed: state.manifest.seed, size: state.manifest.size }); /* keep the seed the world on screen was made from, so Continue rebuilds the same land */ P.char = cc; state.clock = 6 * 60; state.day = 1; /* every new world starts at 6:00 AM (Lucas) */ applyChar(); giveKit(); closeCreator(); beginNew(); };
  const beginNew = async () => { await waitWorld(); setTimeout(() => fitView(true), 50); initAudio(); $('start').classList.remove('show'); $('start').style.display = 'none'; $('hud').classList.add('on'); state.playing = true; state.paused = false;
    if (!isTouch) { try { const r = canvas.requestPointerLock(); r && r.catch && r.catch(() => {}); } catch (_) {} } if (!countOf('flashlight') && Wd.spawns.note) { const [nx, ny, nz] = Wd.spawns.note; addWItem('flashlight', 1, nx + .3, restAt(nx + .3, ny + .6, nz), nz + .06, 1.1); } toast(Wd.spawns.note ? `${state.curWorld.name}: find the note on the crate by the bed.` : `${state.curWorld.name}: test region, explore freely.`); setTimeout(() => saveGame(), 300); };
})().catch(e => { $('load').textContent = 'Could not start: ' + e.message; console.error(e); });
