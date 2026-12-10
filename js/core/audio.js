// Synthesized sound effects.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import '../ui/creator.js';
import { SET } from '../ui/settings.js';

// ---------- audio (synthesized) ----------
let AC = null, master;
const sfx = {};
function initAudio() { if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = SET.sfxOn ? SET.vol : 0; master.connect(AC.destination);
  const nb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  { const rs = AC.createBufferSource(); rs.buffer = nb; rs.loop = true; const rf = AC.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 1500; const rg = AC.createGain(); rg.gain.value = 0; rs.connect(rf); rf.connect(rg); rg.connect(master); rs.start(); sfx.rainG = rg; }
  const noise = (dur, f, q, vol, type = 'lowpass', at = 0) => { const s = AC.createBufferSource(); s.buffer = nb; const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = AC.createGain(); const t = AC.currentTime + at;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(fl).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur); };
  const tone = (f0, f1, dur, vol, type = 'sine') => { const o = AC.createOscillator(); o.type = type; const g = AC.createGain(); const t = AC.currentTime; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur); };
  sfx.shot = () => { noise(.35, 2200, .7, .9); tone(140, 40, .25, .6, 'triangle'); noise(1.2, 500, .5, .12, 'lowpass', .05); };
  sfx.boom = () => { noise(.5, 1400, .5, 1); tone(90, 30, .35, .8, 'triangle'); noise(1.6, 400, .4, .18, 'lowpass', .05); }; sfx.burst = () => { noise(.18, 2600, .9, .7); tone(160, 60, .12, .4, 'triangle'); };
  sfx.bow = () => { tone(220, 90, .12, .25, 'triangle'); noise(.15, 3200, 1.5, .15, 'highpass'); }; sfx.reload = () => { noise(.05, 2400, 2, .25, 'highpass'); setTimeout(() => noise(.06, 1800, 2, .3, 'highpass'), 220); };
  sfx.scream = v => { tone(700, 1500, .9, .5 * v, 'sawtooth'); tone(1100, 600, 1.2, .3 * v, 'square'); noise(1.1, 2400, 1, .3 * v, 'bandpass'); }; sfx.pop = () => { noise(.6, 300, .6, .9); tone(80, 30, .4, .6, 'sine'); noise(.9, 900, 1, .25, 'bandpass', .05); };
  sfx.roar = v => { tone(120, 60, 1.4, .8 * v, 'sawtooth'); tone(180, 90, 1.2, .4 * v, 'square'); noise(1.3, 500, 1, .5 * v); }; sfx.spit = () => { noise(.25, 1400, 1.5, .3, 'bandpass'); tone(300, 120, .2, .15, 'triangle'); };
  sfx.blast = () => { noise(1.4, 260, .5, 1.2); tone(60, 25, .9, .9, 'sine'); noise(2.2, 900, .7, .35, 'lowpass', .1); }; sfx.flame = () => noise(.12, 700, .6, .14, 'lowpass');
  sfx.hit = () => { noise(.12, 900, 1, .5); tone(120, 60, .1, .3); }; sfx.chop = () => { noise(.08, 1600, 2, .35, 'bandpass'); };
  sfx.brk = () => { noise(.25, 700, 1, .5); }; sfx.place = () => { noise(.1, 400, 1, .45); tone(160, 90, .08, .2); };
  sfx.step = () => noise(.07, 300 + Math.random() * 200, 1, .12); sfx.hurt = () => { tone(220, 110, .25, .4, 'sawtooth'); noise(.15, 500, 1, .3); };
  sfx.pickup = () => { tone(520, 780, .12, .18, 'triangle'); };
  const vtone = (f0, f1, dur, vol, type, at = 0, q = 0) => { const o = AC.createOscillator(); o.type = type; const g = AC.createGain(), fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = q || 2200; const t = AC.currentTime + at; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(fl).connect(g).connect(master); o.start(t); o.stop(t + dur + .02); };
  sfx.bark = (v = 1) => { const n = 1 + (Math.random() < .5 ? 1 : 0); for (let i = 0; i < n; i++) { const at = i * .22, f = 420 + Math.random() * 120; vtone(f, f * .55, .14, .5 * v, 'sawtooth', at, 1600); vtone(f * 1.5, f * .7, .1, .2 * v, 'square', at, 2400); noise(.08, 900, 1.2, .25 * v, 'bandpass', at); } };
  sfx.growl = (v = 1) => { vtone(95 + Math.random() * 20, 80, .7, .4 * v, 'sawtooth', 0, 420); noise(.7, 260, 2, .25 * v, 'bandpass'); };
  sfx.snarl = (v = 1) => { vtone(140, 70, .6, .45 * v, 'sawtooth', 0, 700); vtone(560, 260, .25, .25 * v, 'square', .05, 1300); noise(.5, 600, 1.5, .35 * v, 'bandpass'); };
  sfx.whine = (v = 1) => { vtone(900, 1300, .35, .14 * v, 'sine'); vtone(1250, 800, .45, .12 * v, 'sine', .3); };
  sfx.hiss = (v = 1) => noise(.5, 4200, 1, .25 * v, 'highpass');
  sfx.purr = (v = 1) => { for (let i = 0; i < 10; i++) noise(.08, 160, 1.5, .25 * v, 'lowpass', i * .11); };
  sfx.creak = () => { vtone(180 + Math.random() * 60, 120, .35, .12, 'sawtooth', 0, 700); noise(.25, 1400, 3, .1, 'bandpass'); }; sfx.cut = () => noise(.16, 900, 1.5, .22, 'bandpass'); sfx.saw = () => noise(.14, 3200 + Math.random() * 800, 2.5, .2, 'bandpass'); sfx.rustle = () => noise(.22, 2400, .8, .12, 'highpass');
  sfx.snort = (v = 1) => { noise(.22, 700, .8, .45 * v, 'bandpass'); noise(.18, 500, .6, .35 * v, 'bandpass', .25); }; sfx.yip = (v = 1) => { for (let i = 0; i < 3; i++) vtone(900 + Math.random() * 200, 1500, .09, .18 * v, 'sawtooth', i * .16, 2600); }; sfx.squeak = (v = 1) => vtone(1800, 2600, .07, .12 * v, 'triangle', 0, 4000); sfx.thud = (v = 1) => noise(.12, 260, .8, .3 * v);
  sfx.meow = (v = 1) => { vtone(560, 820, .18, .2 * v, 'sawtooth', 0, 1800); vtone(820, 480, .3, .2 * v, 'sawtooth', .16, 1800); }; sfx.click = () => noise(.04, 3000, 2, .2, 'highpass');
  sfx.groan = (vol) => { const o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(), fl = AC.createBiquadFilter(); const t = AC.currentTime, f = 70 + Math.random() * 40;
    o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * .7, t + 1.2); o2.frequency.setValueAtTime(f * 1.5, t); o2.frequency.linearRampToValueAtTime(f, t + 1.2);
    fl.type = 'lowpass'; fl.frequency.value = 500; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * .25, t + .2); g.gain.exponentialRampToValueAtTime(.001, t + 1.3); o.connect(fl); o2.connect(fl); fl.connect(g).connect(master); o.start(t); o2.start(t); o.stop(t + 1.4); o2.stop(t + 1.4); };
  const wind = AC.createBufferSource(); wind.buffer = nb; wind.loop = true; const wf = AC.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 380; const wg = AC.createGain(); wg.gain.value = .05; wind.connect(wf).connect(wg).connect(master); wind.start();
} catch (e) { AC = null; } }
for (const k of ['creak', 'cut', 'saw', 'rustle', 'snort', 'yip', 'squeak', 'thud', 'bark', 'growl', 'snarl', 'whine', 'hiss', 'purr', 'meow', 'shot', 'hit', 'chop', 'brk', 'place', 'step', 'hurt', 'pickup', 'click', 'groan', 'scream', 'pop', 'roar', 'spit', 'blast', 'flame', 'boom', 'burst', 'bow', 'reload',
  'splash', 'swim', 'wade', 'drink', 'waterAmb']) sfx[k] = () => {}; /* B4 water sounds stay silent until Lucas's recordings come in (sound list doc): splash(size), swim, wade, drink, waterAmb(river, creek) volumes 0-1 each frame */

export { master, sfx, initAudio };
