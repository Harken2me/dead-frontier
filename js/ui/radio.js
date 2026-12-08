// The radio: a hand-crank emergency radio (item 'radio') or a radio placed in the world (decor 'eradio').
// Tune AM, FM, shortwave and weather bands; static, whistles and fading depend on how close you are to a station,
// the band and the time of night. Stations come from js/data/stations.js and play on their own clocks.
// Voiced stations later: give a line `clip` (or the station `clips`) and it plays through the same radio speaker chain.
import { state, hooks } from '../core/state.js';
import { master, initAudio } from '../core/audio.js';
import { camera, canvas } from '../core/render.js';
import { BANDS, BAND_ORDER, STATIONS } from '../data/stations.js';
import { countOf } from '../game/inventory.js';
import { toast } from './hud.js';

const $ = id => document.getElementById(id);
const R = { on: false, band: 'FM', freq: { AM: 1000, FM: 98, SW: 9, WB: 162.4 }, vol: .7, batt: 80, presets: [null, null, null, null, null, null], found: [], src: null };
let open = false, AC = null, chain = null, cur = null, lastLine = -1, foundT = 0, crankHeld = false, clipEl = null;

// ---------- audio: static + heterodyne whistle + program (tones / morse / music / muffled voice), through a small-speaker filter ----------
function build() { if (chain || !master) return; AC = master.context;
  const out = AC.createGain(); out.gain.value = 0; const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = .55; const sh = AC.createWaveShaper(); const c = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 2.2); } sh.curve = c;
  bp.connect(sh); sh.connect(out); out.connect(master);
  const nb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .002 ? 3 : 1);
  const ns = AC.createBufferSource(); ns.buffer = nb; ns.loop = true; const nf = AC.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 2200; nf.Q.value = .3; const ng = AC.createGain(); ng.gain.value = 0; ns.connect(nf); nf.connect(ng); ng.connect(bp); ns.start();
  const wh = AC.createOscillator(); wh.type = 'sine'; const wg = AC.createGain(); wg.gain.value = 0; wh.connect(wg); wg.connect(bp); wh.start();
  const pg = AC.createGain(); pg.gain.value = 0; pg.connect(bp);
  const t1 = AC.createOscillator(), t2 = AC.createOscillator(), tg = AC.createGain(); tg.gain.value = 0; t1.connect(tg); t2.connect(tg); tg.connect(pg); t1.start(); t2.start();
  // talk: a buzzy source through two moving formants, gated syllable by syllable
  const vs = AC.createOscillator(); vs.type = 'sawtooth'; vs.frequency.value = 120; const vn = AC.createBufferSource(); vn.buffer = nb; vn.loop = true; const vng = AC.createGain(); vng.gain.value = .25;
  const f1 = AC.createBiquadFilter(), f2 = AC.createBiquadFilter(); f1.type = f2.type = 'bandpass'; f1.Q.value = 6; f2.Q.value = 8; const vg = AC.createGain(); vg.gain.value = 0;
  vs.connect(f1); vs.connect(f2); vn.connect(vng); vng.connect(f1); vng.connect(f2); f1.connect(vg); f2.connect(vg); vg.connect(pg); vs.start(); vn.start();
  chain = { out, ng, nf, wh, wg, pg, t1, t2, tg, vs, f1, f2, vg, bp }; }

// ---------- signal model ----------
const bandOf = () => BANDS[R.band];
const onAir = (st, clock) => { const h = (clock / 60) % 24, [a, b] = st.hours; return a <= b ? h >= a && h < b : h >= a || h < b; };
const night = clock => { const h = (clock / 60) % 24; return h < 5.5 || h > 20 ? 1 : h < 7 || h > 18.5 ? .5 : 0; };
function tuned() { const B = bandOf(), f = R.freq[R.band]; let best = null, bs = 0; for (const st of STATIONS) { if (st.band !== R.band || !onAir(st, state.clock || 0)) continue;
    const det = Math.abs(f - st.freq) / B.width; if (det > 2.5) continue; const clar = Math.max(0, 1 - det * det * .55);
    let pw = st.power * (1 + (B.night - 1) * night(state.clock || 0)); if (R.src && R.src !== 'hand') pw *= 1.15; // a placed radio has a proper aerial
    const fade = R.band === 'SW' || R.band === 'AM' ? .82 + .18 * Math.sin(performance.now() / 1000 * (.4 + st.freq % .3) + st.freq) : 1;
    const s = Math.min(1, clar * pw * fade); if (s > bs) { bs = s; best = { st, s, det: (f - st.freq) / B.width }; } }
  return best; }
// where a station is in its loop right now (every station has its own clock)
function lineAt(st) { const total = st.lines.reduce((a, l) => a + l.d, 0); let t = (performance.now() / 1000 + (st.freq * 1000 % 97)) % total; for (let i = 0; i < st.lines.length; i++) { if (t < st.lines[i].d) return { i, l: st.lines[i], t }; t -= st.lines[i].d; } return { i: 0, l: st.lines[0], t: 0 }; }
const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' };
const morseKey = (text, t) => { const u = .085; let p = 0; for (const ch of text) { if (ch === ' ') { p += 7 * u; if (t < p) return 0; continue; } for (const s of MORSE[ch] || '') { const on = (s === '.' ? 1 : 3) * u; if (t < p + on) return 1; p += on; if (t < p + u) return 0; p += u; } p += 2 * u; if (t < p) return 0; } return 0; };
const morseOf = text => [...text].map(c => c === ' ' ? '/' : MORSE[c] || '').join(' ');
const TUNE = [0, 4, 7, 12, 11, 7, 4, 2, 0, 4, 7, 9, 7, 4, 2, -1, 0, 2, 4, 5, 4, 2, 0, -3]; // an original little melody for the music segments
const lineText = l => l.live ? l.live(state) : l.s;

// ---------- per-tick update (also while the overlay is closed, so it plays as you walk) ----------
const NOOP = { gain: { setTargetAtTime() {} }, frequency: { value: 0 } }, NC = { out: NOOP, ng: NOOP, nf: NOOP, wh: NOOP, wg: NOOP, pg: NOOP, t1: NOOP, t2: NOOP, tg: NOOP, vs: NOOP, f1: NOOP, f2: NOOP, vg: NOOP };
let lastT = performance.now();
function tick() { const tn = performance.now(), dt = Math.min(1, (tn - lastT) / 1000); lastT = tn; const chain = chainOr(), now = AC ? AC.currentTime : 0, T = (a, v, k = .03) => a.setTargetAtTime(v, now, k);
  if (R.on && R.src === 'hand' && !countOf('radio')) R.on = false;
  if (R.on && R.src === 'hand') { R.batt = Math.max(0, R.batt - .09 * dt); if (R.batt <= 0) { R.on = false; toast('The radio battery is flat. Crank it to charge.'); } }
  if (crankHeld) R.batt = Math.min(100, R.batt + 12 * dt);
  let dist = 1; if (R.on && R.src && R.src !== 'hand') { const d = Math.hypot(camera.position.x - R.src.x, camera.position.y - R.src.y, camera.position.z - R.src.z); dist = Math.max(0, 1 - Math.max(0, d - 1.5) / 22); }
  const vol = R.on ? R.vol * dist * (state.paused && !open ? .6 : 1) : 0; T(chain.out.gain, vol * .9, .05);
  const tu = R.on ? tuned() : null, s = tu ? tu.s : 0; cur = tu;
  T(chain.ng.gain, R.on ? (.22 * (1 - s * .9) + (Math.random() < .04 ? .25 : 0)) : 0, .02); chain.nf.frequency.value = R.band === 'FM' ? 3200 : 1600;
  // heterodyne whistle when a little off an AM or shortwave station
  const wOn = tu && (R.band === 'AM' || R.band === 'SW') && Math.abs(tu.det) > .08; T(chain.wg.gain, wOn ? .05 * tu.st.power : 0); if (tu) chain.wh.frequency.value = 200 + Math.abs(tu.det) * 2600;
  T(chain.pg.gain, s * 1.1, .04);
  let tone = 0, f1 = 0, f2 = 0, talk = 0;
  if (tu) { const { i, l, t } = lineAt(tu.st), k = l.k || 'voice';
    if (k === 'tone') { tone = .3; f1 = tu.st.id === 'wx' ? 1050 : 853; f2 = tu.st.id === 'wx' ? 1050 : 960; }
    else if (k === 'morse') { tone = morseKey(l.s, t) * .32; f1 = f2 = 700; }
    else if (k === 'chime') { const n = Math.floor(t / .55) % 6; const sc = [0, 4, 7, 12, 7, 4]; f1 = f2 = 523 * Math.pow(2, sc[n] / 12); tone = .22 * Math.max(0, 1 - (t % .55) / .5); }
    else if (k === 'music') { const n = Math.floor(t / .32); const note = TUNE[n % TUNE.length]; f1 = 392 * Math.pow(2, note / 12); f2 = f1 * 1.5 * (1 + .003 * Math.sin(t * 5)); tone = .16 * (.6 + .4 * Math.max(0, 1 - (t % .32) / .3)); }
    else if (k === 'voice' && !(l.clip || tu.st.clips?.[i])) { const syl = Math.sin(t * 13 + Math.sin(t * 3.1) * 2) * .5 + .5, word = Math.sin(t * 2.3 + i) > -.55 ? 1 : 0; talk = syl * word * .55;
      chain.vs.frequency.value = (tu.st.host?.match(/woman|Marla/i) ? 200 : 115) * (1 + .08 * Math.sin(t * 2.2)); chain.f1.frequency.value = 500 + 300 * Math.sin(t * 9.3); chain.f2.frequency.value = 1500 + 600 * Math.sin(t * 7.1 + 1); }
    playClip(tu, i, l);
    if (i !== lastLine) { lastLine = i; if (open) showLine(tu, l, true); }
    if (s > .55) { foundT += dt; if (foundT > 2 && !R.found.includes(tu.st.id)) { R.found.push(tu.st.id); toast('New station: ' + tu.st.name); if (open) drawLog(); } } else foundT = 0; }
  else { lastLine = -1; playClip(null); }
  chain.t1.frequency.value = f1 || 440; chain.t2.frequency.value = f2 || 440; T(chain.tg.gain, tone, .008); T(chain.vg.gain, talk * 1.6, .02);
  if (open) drawLive(); }
const chainOr = () => chain || NC;
setInterval(tick, 50);

// recorded voice lines, when they exist: played through the same speaker chain, faded by signal
function playClip(tu, i, l) { const url = AC && tu && (l.clip || tu.st.clips?.[i]); if (!url) { if (clipEl) { clipEl.pause(); clipEl = null; } return; }
  if (clipEl && clipEl.dataset.u === url) { clipEl.volume = Math.min(1, tu.s); return; } if (clipEl) clipEl.pause();
  clipEl = new Audio(url); clipEl.dataset.u = url; clipEl.crossOrigin = 'anonymous'; try { AC.createMediaElementSource(clipEl).connect(chain.pg); } catch (_) {} clipEl.currentTime = 0; clipEl.play().catch(() => {}); }

// ---------- interface ----------
const css = `#radioOv .rdWrap{display:flex;gap:14px;align-items:stretch;flex-wrap:wrap;justify-content:center;max-width:980px}
.rdBody{position:relative;width:min(600px,92vw);padding:26px 22px 18px;border-radius:26px;background:linear-gradient(160deg,#c9662c,#a44a1c 55%,#7c3412);box-shadow:inset 0 2px 0 rgba(255,220,180,.35),inset 0 -6px 14px rgba(0,0,0,.45),0 18px 40px rgba(0,0,0,.6);user-select:none;-webkit-user-select:none;touch-action:none}
.rdBody:before{content:'';position:absolute;inset:6px;border-radius:21px;border:2px solid rgba(30,20,14,.5);pointer-events:none}
.rdBody .bump{position:absolute;width:46px;height:46px;background:#2c2c2e;border-radius:14px;box-shadow:inset 0 2px 3px rgba(255,255,255,.12)}
.rdTopBar{padding:0 34px;display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font:700 11px Oswald,sans-serif;letter-spacing:.18em;color:#2a1a10}
.rdTopBar .brand{font-size:15px;letter-spacing:.22em;color:#f3d9b4;text-shadow:0 1px 0 #5a2a10}
.rdFace{display:grid;grid-template-columns:38% 1fr;gap:14px;background:#2f2f32;border-radius:14px;padding:12px;box-shadow:inset 0 3px 8px rgba(0,0,0,.7)}
.rdGrille{border-radius:10px;background:radial-gradient(circle,#0e0e10 38%,transparent 42%) 0 0/8px 8px,#4a4a4e;box-shadow:inset 0 2px 6px rgba(0,0,0,.8);min-height:150px;position:relative}
.rdGrille .lbl{position:absolute;bottom:6px;left:8px;font:600 9px Oswald,sans-serif;color:#9a9a9a;letter-spacing:.15em}
.rdDial{position:relative;height:92px;border-radius:8px;overflow:hidden;background:#111;border:3px solid #a8aaae;box-shadow:inset 0 0 18px rgba(0,0,0,.9)}
.rdDial canvas{width:100%;height:100%;display:block}
.rdDial .glass{position:absolute;inset:0;background:linear-gradient(170deg,rgba(255,255,255,.16),transparent 40%);pointer-events:none}
.rdLcd{margin-top:8px;display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center;background:#8f9a6a;border-radius:6px;padding:5px 9px;font:700 20px 'Courier New',monospace;color:#1e2414;box-shadow:inset 0 2px 5px rgba(0,0,0,.55)}
.rdLcd.off{background:#4a5038;color:transparent}
.rdLcd .b{font-size:12px;border:2px solid #1e2414;border-radius:3px;padding:0 4px}.rdLcd .u{font-size:11px}
.rdLcd .sig{display:flex;gap:2px;align-items:flex-end;height:18px}.rdLcd .sig i{width:4px;background:#1e2414;opacity:.15}.rdLcd .sig i.on{opacity:1}
.rdLcd .bat{font-size:11px;text-align:right}
.rdCtl{display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center;margin-top:10px}
.knob{width:62px;height:62px;border-radius:50%;background:conic-gradient(from 0deg,#3a3a3c,#1a1a1c,#3a3a3c,#1a1a1c,#3a3a3c,#1a1a1c,#3a3a3c,#1a1a1c,#3a3a3c);box-shadow:0 4px 8px rgba(0,0,0,.6),inset 0 0 0 5px #2a2a2c;position:relative;cursor:grab;touch-action:none}
.knob:after{content:'';position:absolute;left:50%;top:6px;width:4px;height:14px;margin-left:-2px;background:#e8e2d4;border-radius:2px}
.knob.sm{width:48px;height:48px}.knobL{text-align:center;font:600 9px Oswald,sans-serif;color:#c8b8a0;letter-spacing:.15em;margin-top:4px}
.bands{display:flex;gap:4px;justify-content:center;flex-wrap:wrap}
.rdBtn{background:linear-gradient(#4a4a4e,#2c2c2e);color:#e8e2d4;border:0;border-radius:6px;padding:7px 10px;font:700 12px Oswald,sans-serif;letter-spacing:.1em;box-shadow:0 3px 0 #141416,inset 0 1px 0 rgba(255,255,255,.15);cursor:pointer;min-width:42px}
.rdBtn:active,.rdBtn.on{transform:translateY(2px);box-shadow:0 1px 0 #141416,inset 0 1px 0 rgba(255,255,255,.1)}
.rdBtn.on{background:linear-gradient(#5a6a3a,#3a4a24);color:#e8f4c8}
.rdBtn.pw.on{background:linear-gradient(#7a2a20,#521a12)}
.rdRow{display:flex;gap:6px;margin-top:12px;flex-wrap:wrap;justify-content:center}
.rdRow .pre{min-width:62px;font-size:11px;padding:6px 6px}.rdRow .pre small{display:block;font:600 9px Oswald,sans-serif;opacity:.7}
.led{width:10px;height:10px;border-radius:50%;background:#2a3a24;box-shadow:inset 0 1px 2px rgba(0,0,0,.6);display:inline-block;vertical-align:middle;margin-right:5px}
.led.on{background:#7cff6a;box-shadow:0 0 8px #7cff6a}
.rdSide{width:min(330px,92vw);display:flex;flex-direction:column;gap:10px}
.rdSub,.rdLog{background:rgba(20,16,12,.92);border:1px solid #5a4a36;border-radius:10px;padding:12px;color:#e8dcc4}
.rdSub .who{font:700 11px Oswald,sans-serif;letter-spacing:.15em;color:#d8a860;text-transform:uppercase;margin-bottom:4px}
.rdSub .txt{font:15px/1.4 Georgia,serif;min-height:66px}.rdSub .st{font:600 11px Oswald,sans-serif;color:#9a8c74;margin-top:6px}
.rdLog h4{margin:0 0 6px;font:700 12px Oswald,sans-serif;letter-spacing:.15em;color:#d8a860}
.rdLog button{display:block;width:100%;text-align:left;background:none;border:0;border-top:1px solid #3a3026;color:#e8dcc4;padding:6px 2px;font:13px Georgia,serif;cursor:pointer}
.rdLog button b{font:700 12px 'Courier New',monospace;color:#c8d890;margin-right:6px}.rdLog .none{font:13px Georgia,serif;color:#9a8c74}
.rdHelp{font:12px/1.4 Georgia,serif;color:#b8a888}
#rdClose{align-self:flex-end}`;

function ui() { if ($('radioOv')) return; const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const d = document.createElement('div'); d.id = 'radioOv'; d.className = 'ov';
  d.innerHTML = `<div class="rdWrap"><div class="rdBody" id="rdBody"><div class="bump" style="left:-6px;top:-6px"></div><div class="bump" style="right:-6px;top:-6px"></div><div class="bump" style="left:-6px;bottom:-6px"></div><div class="bump" style="right:-6px;bottom:-6px"></div>
    <div class="rdTopBar"><span class="brand">RANGER&nbsp;·&nbsp;RX-7</span><span><span class="led" id="rdTunedL"></span>TUNED</span><span>SOLAR · DYNAMO · LED</span></div>
    <div class="rdFace"><div class="rdGrille"><span class="lbl">EMERGENCY ALERT RECEIVER</span></div>
      <div><div class="rdDial" id="rdDial"><canvas id="rdScale" width="640" height="184"></canvas><div class="glass"></div></div>
        <div class="rdLcd" id="rdLcd"><span class="b" id="rdBand">FM</span><span><span id="rdFreq">98.0</span> <span class="u" id="rdUnit">MHz</span></span><span><span class="sig" id="rdSig">${'<i></i>'.repeat(6)}</span><span class="bat" id="rdBat">80%</span></span></div>
        <div class="rdCtl"><div><div class="knob sm" id="rdVol"></div><div class="knobL">VOLUME</div></div><div class="bands" id="rdBands"></div><div><div class="knob" id="rdTune"></div><div class="knobL">TUNING</div></div></div></div></div>
    <div class="rdRow" id="rdPre"></div>
    <div class="rdRow"><button class="rdBtn" id="rdDown">◀◀</button><button class="rdBtn" id="rdStepD">◀</button><button class="rdBtn pw" id="rdPow">POWER</button><button class="rdBtn" id="rdScan">SCAN</button><button class="rdBtn" id="rdCrank">CRANK ⟳</button><button class="rdBtn" id="rdStepU">▶</button><button class="rdBtn" id="rdUp">▶▶</button></div></div>
  <div class="rdSide"><button class="rdBtn" id="rdClose">CLOSE ✕</button><div class="rdSub"><div class="who" id="rdWho">—</div><div class="txt" id="rdTxt"></div><div class="st" id="rdSt"></div></div>
    <div class="rdLog"><h4>STATION LOG</h4><div id="rdLogL"></div></div>
    <div class="rdHelp">Turn the tuning knob, scroll on the dial or use ◀ ▶. Hold a preset to save the station you're on. Scan stops at the next signal. The radio keeps playing after you close it.</div></div></div>`;
  document.body.appendChild(d);
  $('rdBands').innerHTML = BAND_ORDER.map(b => `<button class="rdBtn" data-b="${b}">${BANDS[b].label}</button>`).join('');
  $('rdBands').onclick = e => { const b = e.target.dataset?.b; if (b) { R.band = b; click(); draw(); } };
  $('rdPow').onclick = () => { if (!R.on && R.src === 'hand' && R.batt <= 0) { toast('Battery flat. Hold CRANK to charge.'); return; } R.on = !R.on; click(); draw(); };
  $('rdClose').onclick = closeRadio; d.onclick = e => { if (e.target === d) closeRadio(); };
  const stepBtn = (id, n) => { $(id).onclick = () => { step(n); click(); }; }; stepBtn('rdStepD', -1); stepBtn('rdStepU', 1); stepBtn('rdDown', -10); stepBtn('rdUp', 10);
  $('rdScan').onclick = scan;
  const cr = $('rdCrank'); const cOn = e => { e.preventDefault(); crankHeld = true; cr.classList.add('on'); }, cOff = () => { crankHeld = false; cr.classList.remove('on'); };
  cr.addEventListener('pointerdown', cOn); addEventListener('pointerup', cOff); cr.addEventListener('pointerleave', cOff);
  knob($('rdTune'), dv => { step(dv); }); knob($('rdVol'), dv => { R.vol = Math.max(0, Math.min(1, R.vol + dv * .03)); draw(); });
  $('rdDial').addEventListener('wheel', e => { e.preventDefault(); step(e.deltaY > 0 ? -1 : 1); }, { passive: false });
  // presets: tap tunes, hold (or right-click) saves
  const pre = $('rdPre'); pre.innerHTML = R.presets.map((_, i) => `<button class="rdBtn pre" data-p="${i}">${i + 1}<small></small></button>`).join('');
  pre.querySelectorAll('[data-p]').forEach(b => { let t = null, saved = false; const i = +b.dataset.p;
    b.addEventListener('pointerdown', () => { saved = false; t = setTimeout(() => { savePreset(i); saved = true; }, 550); });
    b.addEventListener('pointerup', () => { clearTimeout(t); if (!saved) { const p = R.presets[i]; if (p) { R.band = p[0]; R.freq[p[0]] = p[1]; click(); draw(); } else toast('Hold to save this station on ' + (i + 1)); } });
    b.addEventListener('pointerleave', () => clearTimeout(t)); b.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(t); savePreset(i); }); });
  addEventListener('keydown', e => { if (!open) return; const k = e.code; e.stopPropagation();
    if (k === 'Escape' || k === 'KeyE' || k === 'KeyQ') closeRadio(); else if (k === 'ArrowLeft') step(e.shiftKey ? -10 : -1); else if (k === 'ArrowRight') step(e.shiftKey ? 10 : 1);
    else if (k === 'ArrowUp') { R.vol = Math.min(1, R.vol + .05); draw(); } else if (k === 'ArrowDown') { R.vol = Math.max(0, R.vol - .05); draw(); } else if (k === 'KeyB') { R.band = BAND_ORDER[(BAND_ORDER.indexOf(R.band) + 1) % 4]; draw(); }
    else if (k === 'KeyS') scan(); else if (k === 'KeyP') $('rdPow').click(); else if (k === 'KeyC') { crankHeld = true; $('rdCrank').classList.add('on'); } else { const n = /^Digit([1-6])$/.exec(k); if (n) { const p = R.presets[+n[1] - 1]; if (e.shiftKey) savePreset(+n[1] - 1); else if (p) { R.band = p[0]; R.freq[p[0]] = p[1]; draw(); } } } }, true);
  addEventListener('keyup', e => { if (e.code === 'KeyC' && crankHeld) { crankHeld = false; $('rdCrank')?.classList.remove('on'); } }, true); }

function knob(el, onTurn) { let last = null, rot = 0; const ang = e => { const r = el.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); last = ang(e); });
  el.addEventListener('pointermove', e => { if (last === null) return; let a = ang(e), d = a - last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(d) < .12) return; last = a; rot += d; el.style.transform = `rotate(${rot}rad)`; onTurn(Math.sign(d)); click(.4); });
  el.addEventListener('pointerup', () => { last = null; }); el.addEventListener('wheel', e => { e.preventDefault(); rot += e.deltaY > 0 ? -.2 : .2; el.style.transform = `rotate(${rot}rad)`; onTurn(e.deltaY > 0 ? -1 : 1); }, { passive: false }); }
function step(n) { const B = bandOf(); let f = R.freq[R.band] + n * B.step; f = Math.max(B.min, Math.min(B.max, f)); R.freq[R.band] = +f.toFixed(4); draw(); }
function scan() { if (!R.on) { toast('Turn the radio on first'); return; } const B = bandOf(), start = R.freq[R.band]; let f = start;
  for (let n = 0; n < 4000; n++) { f += B.step; if (f > B.max + 1e-9) f = B.min; const hit = STATIONS.find(st => st.band === R.band && onAir(st, state.clock || 0) && Math.abs(f - st.freq) < B.step / 2 + 1e-9); if (hit) { R.freq[R.band] = +f.toFixed(4); break; } if (Math.abs(f - start) < 1e-9) break; }
  click(); draw(); }
function savePreset(i) { R.presets[i] = [R.band, R.freq[R.band]]; toast(`Saved ${BANDS[R.band].label} ${fmt(R.band, R.freq[R.band])} on preset ${i + 1}`); click(); draw(); }
const fmt = (b, f) => f.toFixed(BANDS[b].dp);
function click(v = 1) { if (!AC) return; const o = AC.createOscillator(), g = AC.createGain(); o.type = 'square'; o.frequency.value = 1800; g.gain.value = .02 * v; g.gain.setTargetAtTime(0, AC.currentTime, .006); o.connect(g); g.connect(master); o.start(); o.stop(AC.currentTime + .05); }

function draw() { if (!$('radioOv')) return; const B = bandOf(), f = R.freq[R.band];
  $('rdBand').textContent = B.label; $('rdFreq').textContent = fmt(R.band, f); $('rdUnit').textContent = B.unit; $('rdLcd').classList.toggle('off', !R.on); $('rdPow').classList.toggle('on', R.on);
  $('rdBands').querySelectorAll('[data-b]').forEach(b => b.classList.toggle('on', b.dataset.b === R.band)); $('rdVol').style.transform = `rotate(${(R.vol - .5) * 4.5}rad)`;
  $('rdPre').querySelectorAll('[data-p]').forEach((b, i) => { const p = R.presets[i]; b.querySelector('small').textContent = p ? BANDS[p[0]].label + ' ' + fmt(p[0], p[1]) : 'empty'; });
  drawScale(); drawLive(); drawLog(); }
function drawScale() { const c = $('rdScale'), g = c.getContext('2d'), w = c.width, h = c.height, B = bandOf(), f = R.freq[R.band], X = v => 24 + (v - B.min) / (B.max - B.min) * (w - 48);
  const lit = R.on; const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, lit ? '#3a2a10' : '#141210'); bg.addColorStop(.5, lit ? '#e8c47a' : '#3a362c'); bg.addColorStop(1, lit ? '#3a2a10' : '#141210'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (lit) { const gl = g.createRadialGradient(X(f), h / 2, 10, X(f), h / 2, 220); gl.addColorStop(0, 'rgba(255,230,170,.45)'); gl.addColorStop(1, 'rgba(255,230,170,0)'); g.fillStyle = gl; g.fillRect(0, 0, w, h); }
  g.strokeStyle = g.fillStyle = lit ? '#2a1c0c' : '#6a6458'; g.lineWidth = 2;
  for (let v = Math.ceil(B.min / B.ticks) * B.ticks; v <= B.max + 1e-9; v += B.ticks) { const x = X(v), big = B.nums.some(n => Math.abs(n - v) < B.ticks / 4); g.beginPath(); g.moveTo(x, h * .58); g.lineTo(x, h * .58 - (big ? 26 : 12)); g.stroke(); }
  g.font = '700 26px Oswald, sans-serif'; g.textAlign = 'center'; for (const n of B.nums) g.fillText(R.band === 'AM' ? n / 10 : R.band === 'WB' ? n.toFixed(2).slice(3) : n, X(n), h * .3);
  g.font = '600 15px Oswald, sans-serif'; g.fillText(B.label + (R.band === 'AM' ? '  ×10 kHz' : '  ' + B.unit), w / 2, h * .82);
  // scratch marks and a pencilled circle round stations you've found, like a real survivor's dial
  g.strokeStyle = lit ? 'rgba(120,30,20,.85)' : 'rgba(140,60,50,.5)'; g.lineWidth = 2.5; for (const id of R.found) { const st = STATIONS.find(s => s.id === id); if (st && st.band === R.band) { g.beginPath(); g.ellipse(X(st.freq), h * .66, 9, 6, 0, 0, 6.28); g.stroke(); } }
  g.fillStyle = '#c81e14'; g.fillRect(X(f) - 2, 6, 4, h - 12); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X(f) + 2, 6, 2, h - 12); }
function drawLive() { const s = cur ? cur.s : 0, n = Math.round(s * 6); $('rdSig').querySelectorAll('i').forEach((el, i) => { el.style.height = (5 + i * 2.6) + 'px'; el.classList.toggle('on', R.on && i < n); });
  $('rdBat').textContent = R.src === 'hand' ? Math.round(R.batt) + '%' : 'MAINS'; $('rdTunedL').classList.toggle('on', R.on && s > .55); if (cur) showLine(cur, lineAt(cur.st).l, false); else showLine(null); }
let lastShown = '';
function showLine(tu, l, fresh) { if (!$('rdTxt')) return; if (!R.on) { $('rdWho').textContent = 'OFF'; $('rdTxt').textContent = ''; $('rdSt').textContent = ''; return; }
  if (!tu) { $('rdWho').textContent = 'STATIC'; $('rdTxt').textContent = '…'; $('rdSt').textContent = ''; lastShown = ''; return; }
  const k = l.k || 'voice'; let txt = k === 'morse' ? morseOf(l.s) + '\n' + (tu.s > .6 ? '“' + l.s + '”' : '') : lineText(l);
  if (k === 'voice' && tu.s < .85) { const h = (i) => { const v = Math.sin(i * 91.7 + Math.floor(performance.now() / 700)) * 43758.5; return v - Math.floor(v); }; txt = [...txt].map((c, i) => c !== ' ' && h(i) > tu.s + .15 ? '·' : c).join(''); }
  if (!fresh && txt === lastShown) return; lastShown = txt;
  const known = R.found.includes(tu.st.id); $('rdWho').textContent = l.who || tu.st.host; $('rdTxt').textContent = txt; $('rdSt').textContent = (known ? tu.st.name : 'Unknown station') + ' · ' + BANDS[tu.st.band].label + ' ' + fmt(tu.st.band, tu.st.freq) + (known && tu.st.note ? ' — ' + tu.st.note : ''); }
function drawLog() { const el = $('rdLogL'); if (!el) return; const L = R.found.map(id => STATIONS.find(s => s.id === id)).filter(Boolean);
  el.innerHTML = L.length ? L.map(st => `<button data-id="${st.id}"><b>${BANDS[st.band].label} ${fmt(st.band, st.freq)}</b>${st.name}</button>`).join('') : '<div class="none">Nothing yet. Turn the dial slowly; some stations only come on at night.</div>';
  el.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { const st = STATIONS.find(s => s.id === b.dataset.id); R.band = st.band; R.freq[st.band] = st.freq; click(); draw(); }); }

// ---------- open / close / save ----------
function openRadio(src) { initAudio(); build(); ui(); if (src === 'hand' && !countOf('radio')) { toast('You need a radio'); return; }
  if (R.src !== src) { R.src = src; if (src !== 'hand') R.on = true; } open = true; $('radioOv').classList.add('show'); state.paused = true; if (document.pointerLockElement) document.exitPointerLock(); lastLine = -1; draw(); }
function closeRadio() { open = false; crankHeld = false; $('radioOv').classList.remove('show'); if (!state.playing) return; state.paused = false; if (!('ontouchstart' in window)) try { const r = canvas.requestPointerLock(); r && r.catch && r.catch(() => {}); } catch (_) {} }
hooks.openRadio = openRadio; hooks.radioOpen = () => open;
hooks.radioSave = () => ({ on: R.on && R.src === 'hand', band: R.band, freq: R.freq, vol: R.vol, batt: Math.round(R.batt), presets: R.presets, found: R.found });
hooks.radioLoad = d => { if (!d) return; Object.assign(R, { band: d.band || 'FM', freq: { ...R.freq, ...d.freq }, vol: d.vol ?? .7, batt: d.batt ?? 80, presets: d.presets || R.presets, found: d.found || [] }); if (d.on) { R.src = 'hand'; R.on = true; initAudio(); build(); } };
window.__radio = { R, tuned: () => tuned(), lineAt, STATIONS, open: openRadio, close: closeRadio };
export { openRadio, closeRadio };
