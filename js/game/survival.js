// Clock, sun and sky colours, quests, XP and passing rain.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import '../core/viewmodel.js';
import * as THREE from 'three';
import { state } from '../core/state.js';
import { $, clamp, lerp, rnd, sm } from '../core/util.js';
import { hemi, scene, skyU, sun, vmHemi, vmSun, U, waterU, MIST } from '../core/render.js';
import { signMeshes } from '../world/scenery.js';
import { P } from './player.js';
import { SHAFT_U } from '../props.js';
import { att, toast } from '../ui/hud.js';
import { sfx } from '../core/audio.js';
import * as Wd from '../world.js';
import { closeOv, openOv } from '../ui/overlays.js';

// ---------- survival, time, quests ----------
state.clock = 6 * 60; state.day = 1; /* new worlds start at 6:00 AM */
const stats = { crates: 0, placed: 0, kills: 0, noteRead: false, sleptOnce: false };
const QUEST = [ { t: 'Read the note in your motel room', done: () => stats.noteRead },
  { t: () => `Search supply crates (${Math.min(stats.crates, 3)}/3)`, done: () => stats.crates >= 3 },
  { t: () => `Build a shelter: place blocks (${Math.min(stats.placed, 20)}/20)`, done: () => stats.placed >= 20 },
  { t: 'Make it to morning', done: () => state.day > 1 && state.clock > 6 * 60 } ];
let questDone = [false, false, false, false];
function drawQuest() { const ul = $('ql'); ul.innerHTML = ''; let shown = 0; if (!Wd.spawns.note && !state.studio) $('quest').style.display = 'none'; // the motel story only exists on Riverside maps
  QUEST.forEach((q, i) => { const max = innerHeight < 430 ? 2 : 3; if (shown >= max) return; if (questDone[i] && QUEST.slice(i + 1).some(d => !d) && max < 3) return;
    const li = document.createElement('li'); li.textContent = typeof q.t === 'function' ? q.t() : q.t; if (questDone[i]) li.className = 'done'; ul.appendChild(li); shown++; }); }
// quest tracker: collapsible (saved per device); the header opens the Quests screen
let qMinOn = false;
try { qMinOn = localStorage.getItem('df_qmin') === '1'; } catch (_) {}
function setQMin(on) { qMinOn = on; $('quest').classList.toggle('min', on); try { localStorage.setItem('df_qmin', on ? '1' : '0'); } catch (_) {} }
const QUEST_INFO = { title: 'Civilization Ended', desc: 'You woke up in a roadside motel outside Riverside with a fever that should have killed you. Someone left a note. Find out what is left of the town, gather what you can and get through your first night.' };
function openQuests() { state.invTab = 'quest'; closeOv('inv', true); closeOv('craftOv', true); drawQuests(); openOv('questOv'); }
function drawQuests() { document.querySelectorAll('.bagTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === 'quest')); const firstOpen = questDone.findIndex(d => !d);
  const done = questDone.filter(Boolean).length, all = done === QUEST.length;
  $('qList').innerHTML = `<div class="qcard"><h3><svg viewBox="0 0 24 24"><path d="M12 1.5l10.5 10.5L12 22.5 1.5 12z" fill="none" stroke="#e8a54b" stroke-width="2"/><path d="M12 6.5v7" stroke="#e8a54b" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="17" r="1.6" fill="#e8a54b"/></svg>${QUEST_INFO.title}</h3><div class="tags" style="margin-bottom:6px"><span class="tag c" style="background:${all ? '#7fb069' : '#e8a54b'}">${all ? 'Complete' : 'Main story · active'}</span><span class="tag">${done} / ${QUEST.length} done</span></div><p>${QUEST_INFO.desc}</p>
    ${QUEST.map((q, i) => `<div class="qobj${questDone[i] ? ' done' : ''}${i === firstOpen ? ' cur' : ''}"><i></i><span>${typeof q.t === 'function' ? q.t() : q.t}</span><b>+50 XP</b></div>`).join('')}</div>
    <div class="qcard" style="opacity:.75"><h3 style="font-size:15px;color:#cbbfa9">More to come</h3><p style="margin:0">Side jobs and faction work will show up here as you meet people.</p></div>`;
  const note = document.querySelector('#noteOv .note');
  $('qDet').innerHTML = stats.noteRead ? `<div class="dSec">The note from the motel</div><div class="qnote">${[...note.querySelectorAll('p')].map(p => p.textContent).join('\n\n')}</div>` : `<div class="dEmpty"><div>You haven't read the note yet.<br>It is on the crate by the motel bed.</div></div>`; }
$('questClose').onclick = () => closeOv('questOv');
$('quest').classList.toggle('min', qMinOn);
$('qMin').addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); setQMin(!qMinOn); });
$('qHead').addEventListener('pointerdown', e => { if (e.target.closest('#qMin')) return; e.preventDefault(); openQuests(); });
function checkQuest() { let ch = false; QUEST.forEach((q, i) => { if (!questDone[i] && q.done()) { questDone[i] = true; ch = true; addXP(50); toast('Objective complete'); sfx.pickup(); } }); if (ch || Math.random() < .05) drawQuest(); }
function addXP(n) { n = Math.round(n * (1 + .08 * att('understanding'))); P.xp += n; while (P.xp >= P.lv * 100) { P.xp -= P.lv * 100; P.lv++; toast('Level ' + P.lv); } $('lv').textContent = 'Lv. ' + P.lv; $('xpb').style.width = (P.xp / (P.lv * 100) * 100) + '%'; $('xpt').textContent = `${P.xp} / ${P.lv * 100} XP`; }
function sunState() { const h = state.clock / 60; const f = (h - 5.5) / 14.25; const el = Math.sin(Math.PI * clamp(f, -.2, 1.2)) * 55 * (f < 0 || f > 1 ? 1 : 1); const az = lerp(Math.PI * .85, -Math.PI * .18, clamp(f, 0, 1));
  const e = el * Math.PI / 180; return { el, dir: new THREE.Vector3(Math.cos(e) * Math.sin(az), Math.sin(e), -Math.cos(e) * Math.cos(az)).normalize() }; }
const C = (r, g, b) => new THREE.Color(r, g, b);
const PAL = { day: [C(.2, .34, .62), C(.5, .62, .8), C(.78, .78, .76)], gold: [C(.13, .13, .26), C(.62, .32, .30), C(.95, .48, .24)], dusk: [C(.04, .05, .12), C(.2, .12, .2), C(.36, .18, .14)], night: [C(.008, .01, .025), C(.015, .022, .045), C(.035, .045, .075)] };
// weather of the day (B3.1): clear, morning mist (thickest low in the valleys, gone by mid-morning), haze, overcast, heavy fog.
// density = exp2 haze; the view-edge fade lives in render.js. state.weatherLock pins one (tests, later a weather menu).
export const WEATHER = { clear: { d: .0022, mist: .5 }, mist: { d: .0035, mist: 1.6 }, haze: { d: .0075, mist: .3, warm: .5 }, overcast: { d: .006, mist: .6, grey: .7 }, fog: { d: .03, mist: 1, grey: .5 } };
const WEATHER_ODDS = [['clear', .34], ['mist', .24], ['haze', .14], ['overcast', .18], ['fog', .1]];
function weatherOf(day) { if (state.weatherLock) return state.weatherLock; let u = ((Math.sin(day * 12.9898 + 4.1) * 43758.5453) % 1 + 1) % 1; for (const [k, p] of WEATHER_ODDS) { if ((u -= p) < 0) return k; } return 'clear'; }
const GREY = new THREE.Color(.56, .58, .62);
const mixPal = (a, b, t) => a.map((c, i) => c.clone().lerp(b[i], t));
function applyTime() { const { el, dir } = sunState(); let p;
  if (el > 12) p = mixPal(PAL.gold, PAL.day, sm(12, 30, el)); else if (el > 0) p = PAL.gold.map(c => c.clone()); else if (el > -7) p = mixPal(PAL.gold, PAL.dusk, sm(0, -7, el)); else p = mixPal(PAL.dusk, PAL.night, sm(-7, -14, el));
  const night = sm(-3, -12, el); skyU.uZen.value.copy(p[0]); skyU.uMid.value.copy(p[1]); skyU.uHor.value.copy(p[2]); skyU.uNight.value = night; skyU.uSunVis.value = sm(-3, 1, el);
  skyU.uSun.value.copy(dir); scene.fog.color.copy(p[2]).multiplyScalar(.82);
  const wk = state.weather = weatherOf(state.day), WX = WEATHER[wk], hr = state.clock / 60, morning = sm(4.5, 6, hr) * (1 - sm(8.5, 10.5, hr)), ey = Wd.spawns.edgeY ?? Wd.GY;
  // B7: morning mist is a height mist lying in the valleys (render.js MIST), not an even fog, so ridges and far hills stand out above it.
  // A light one stays all day: the haze that pools between far ridges. The old even part is small now (it hid the whole far view till 9 AM).
  const big = !!Wd.LAZY, valley = clamp(1 - (P.pos.y - ey - 2) / 14, 0, 1);
  scene.fog.density = WX.d + morning * WX.mist * (big ? .0014 : .006 + valley * .012) + night * .006;
  MIST.y = ey - 1; MIST.x = big ? (morning * WX.mist * .016 + (.0016 + (WX.d - .0022) * .3) * (1 - night * .5)) : 0; MIST.z = lerp(22, 8, clamp(morning * WX.mist * 1.5, 0, 1)); MIST.w = clamp(morning * 1.5, 0, 1) * (1 - night) * .8 + .2;
  if (WX.grey) { const g = WX.grey * (1 - night * .6); for (const k of ['uZen', 'uMid', 'uHor']) skyU[k].value.lerp(GREY.clone().multiplyScalar(lerp(1, .25, night)), g); scene.fog.color.lerp(GREY.clone().multiplyScalar(lerp(.8, .2, night)), g); skyU.uSunVis.value *= 1 - WX.grey * .85; }
  if (WX.warm) scene.fog.color.lerp(C(.86, .78, .66).multiplyScalar(lerp(1, .2, night)), WX.warm * (1 - night));
  const sunUp = sm(-1, 4, el); SHAFT_U.uDay.value = sm(-1, 6, el) * (1 - (state.rain || 0) * .85) * lerp(1.25, 1, sm(8, 30, el)); SHAFT_U.uTime.value = performance.now() / 1000; const moonDir = dir.clone().negate(); moonDir.y = Math.abs(moonDir.y) + .5; moonDir.normalize();
  if (waterU) waterU.uNight.value = 1 - sunUp; const L = sunUp > .01 ? dir : moonDir; sun.userData.dir = L.clone().multiplyScalar(80);
  sun.intensity = (sunUp * lerp(3.1, 2.6, sm(10, 40, el)) + (1 - sunUp) * .35) * (1 - (WX.grey || 0) * .65) * (1 - (WX.warm || 0) * .15); sun.color.setRGB(1, lerp(.62, .92, sm(5, 35, el)), lerp(.36, .82, sm(5, 35, el))).lerp(C(.55, .65, 1), 1 - sunUp);
  hemi.intensity = lerp(1, .14, night) + sm(0, 25, el) * .32 + sunUp * .22; hemi.color.copy(p[1]).lerp(C(.6, .6, .75), .4); hemi.groundColor.setRGB(.28, .2, .14).multiplyScalar(1 - night * .7); // brighter fill on the shade side, already from early morning
  U.uAmb.value = hemi.intensity; U.uLeaf.value = (sunUp * .3 + (1 - night) * .05) * (1 - (state.rain || 0) * .4); vmHemi.intensity = lerp(1.2, .25, night); vmSun.color.copy(sun.color); vmSun.intensity = sun.intensity * .45; // uLeaf: light through leaves
  for (const s of signMeshes) if (s.material.emissiveIntensity > 0) s.material.emissiveIntensity = 1.2 + Math.sin(performance.now() / 90) * (rnd() < .02 ? 1.2 : .15);
  const hh = Math.floor(state.clock / 60) % 24, mm = Math.floor(state.clock % 60); $('time').textContent = `${(hh % 12) || 12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
  $('day').textContent = `Day ${state.day}`; $('temp').textContent = `${Math.round(lerp(74, 56, night))}°F`; $('sunic').style.opacity = el > 0 ? 1 : .35; return night; }
// ---------- weather: passing rain ----------
state.rain = 0; state.rainTgt = 0; let weatherT = 150 + rnd() * 200;
const RN = 1400;
const rainPos = new Float32Array(RN * 6), rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainMat = new THREE.LineBasicMaterial({ color: 0xa8b4c0, transparent: true, opacity: 0, fog: true });
const rainL = new THREE.LineSegments(rainGeo, rainMat);
rainL.frustumCulled = false;
scene.add(rainL);
const drops = Array.from({ length: RN }, () => [(rnd() - .5) * 44, rnd() * 26, (rnd() - .5) * 44]);
function updateWeather(dt) { if (state.studio) weatherT = 1e9; weatherT -= dt; if (weatherT <= 0) { const was = state.rainTgt; state.rainTgt = was ? 0 : (rnd() < .65 ? .55 + rnd() * .45 : 0); weatherT = state.rainTgt ? 70 + rnd() * 120 : 160 + rnd() * 260;
    if (!was && state.rainTgt && state.playing) toast('It is starting to rain'); }
  state.rain += (state.rainTgt - state.rain) * Math.min(1, dt * .25); if (state.rain < .01 && !state.rainTgt) { rainL.visible = false; if (sfx.rainG) sfx.rainG.gain.value = 0; return; }
  rainL.visible = true; rainMat.opacity = .45 * state.rain; scene.fog.density += state.rain * .02; hemi.intensity *= 1 - state.rain * .35; sun.intensity *= 1 - state.rain * .65; if (sfx.rainG) sfx.rainG.gain.value = state.rain * .16;
  const n = Math.floor(RN * state.rain), px = P.pos.x, py = P.pos.y, pz = P.pos.z;
  for (let i = 0; i < RN; i++) { const d = drops[i], o = i * 6; if (i >= n) { rainPos[o + 1] = rainPos[o + 4] = -999; continue; } d[1] -= dt * 19; if (d[1] < -4) { d[1] = 22; d[0] = (rnd() - .5) * 44; d[2] = (rnd() - .5) * 44; }
    const x = px + d[0], y = py + d[1], z = pz + d[2]; rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 2] = z; rainPos[o + 3] = x + .05; rainPos[o + 4] = y + .55; rainPos[o + 5] = z + .03; }
  rainGeo.attributes.position.needsUpdate = true; }

export { stats, questDone, drawQuest, openQuests, checkQuest, addXP, applyTime, updateWeather };
