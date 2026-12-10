// Timed actions with tools (progress bar, tool animation, cancel rules).
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import '../world/doors.js';
import { hooks } from '../core/state.js';
import { $, rnd } from '../core/util.js';
import { itemLabel } from '../data/items.js';
import { countOf } from './inventory.js';
import { P } from './player.js';
import { zombies } from './zombies.js';
import { arm, holder, updateVM } from '../core/viewmodel.js';
import { STR, att, toast } from '../ui/hud.js';
import { sfx } from '../core/audio.js';
import { burst } from './combat.js';

// ---------- timed actions with real tools (Lucas: prying, skinning, sawing take time, show the tool working, and need the right tool) ----------
let task = null;
const TOOLN = { knife: 'knife', saw: 'saw', shovel: 'shovel', crowbar: 'crowbar', hammer: 'hammer', wrench: 'wrench', lighter: 'lighter', sewkit: 'sewing kit', hatchet: 'hatchet', machete: 'machete', fireaxe: 'fire axe', cloth: 'rag', paint: 'paint' };
const haveAny = list => list.find(k => countOf(k)), orList = list => list.map(k => TOOLN[k] || itemLabel(k).toLowerCase()).join(' or ');
const noiseAt = (r, t = 5) => { if (hooks.noise) hooks.noise(P.pos, r); for (const z of zombies) if (!z.dead && z.pos.distanceTo(P.pos) < r) { z.state = 'chase'; z.alert = t; } };
function startTask(o) { if (task || P.dead) return false; if (P.carry) { toast('Put down what you are carrying first'); return false; }
  task = { t: 0, snd: .15, from: P.pos.clone(), hp: P.hp, ...o }; task.dur *= o.skill === 'str' ? 1 / STR() : o.skill === 'agi' ? 1 - .04 * att('agility') : 1;
  $('task').classList.add('show'); $('taskL').textContent = o.label; $('taskF').style.width = '0%'; updateVM(); return true; }
function endTask(ok) { const t = task; if (!t) return; task = null; $('task').classList.remove('show'); updateVM(); if (ok) t.done(); else toast(t.label.replace(/…$/, '') + ': stopped'); }
const TSND = { pry: [.75, () => sfx.creak()], cut: [.45, () => sfx.cut()], saw: [.21, () => sfx.saw()], work: [.36, () => sfx.chop()], hands: [.7, () => sfx.rustle()], eat: [.55, () => sfx.rustle()], light: [1.2, () => sfx.click()] };
function updateTask(dt) { const T = task; if (!T) return; T.t += dt; const [ev, fn] = TSND[T.anim] || TSND.hands; T.snd -= dt; if (T.snd <= 0) { T.snd = ev * (.85 + rnd() * .3); fn(); if (T.at && T.anim !== 'eat' && T.anim !== 'light') burst(T.at.clone(), T.col ?? 0x8a8a84, T.anim === 'cut' ? 3 : 2, 1.2); }
  if (!T.walk && Math.hypot(P.pos.x - T.from.x, P.pos.z - T.from.z) > .7) return endTask(false); if (P.hp < T.hp - 4) return endTask(false);
  $('taskF').style.width = Math.min(100, T.t / T.dur * 100) + '%'; if (T.t >= T.dur) endTask(true); }
function taskVM(dt) { if (!task) return; const t = task.t, A = task.anim; let rx = 0, ry = 0, rz = 0, px = .2, py = -.2, pz = -.62, ar = 0;
  if (A === 'pry') { const l = Math.pow(Math.sin(t * 4.2) * .5 + .5, 2), j = Math.sin(t * 31) * .01 * l; rx = -.35 - l * .55; rz = .45; py = -.21 + l * .06 + j; pz = -.6 - l * .05; ar = -l * .5; }
  else if (A === 'cut') { const s = (t * 2.2) % 1, e = s < .6 ? Math.sin(s / .6 * Math.PI / 2) : 1 - (s - .6) / .4; rx = -.35 - e * .45; ry = -.25 + e * .1; rz = .35; px = .13 - e * .05; py = -.15 - e * .08; pz = -.6 - e * .1; ar = -e * .5; }
  else if (A === 'saw') { const s = Math.sin(t * 13); rx = -.75; ry = -.35; rz = 0; px = .14; py = -.17 - s * .04; pz = -.6 + s * .08; ar = s * .25; }
  else if (A === 'work') { const s = Math.pow(Math.abs(Math.sin(t * 5.2)), .6); rx = .15 - s * 1.15; rz = .1; py = -.2 + s * .06; ar = -s * .8; }
  else if (A === 'light') { rx = .2; ry = .5; px = .1; py = -.17 + Math.sin(t * 2) * .01; pz = -.48; ar = .3; }
  else { const s = Math.sin(t * (A === 'eat' ? 6 : 7)); rx = .3 + s * .12; ry = .45; px = .1 + s * .02; py = A === 'eat' ? -.13 + Math.abs(s) * .04 : -.2; pz = A === 'eat' ? -.42 : -.52; ar = .2 + s * .18; }
  holder.rotation.set(rx, ry, rz); holder.position.set(px, py, pz); arm.rotation.x = ar; }

export { task, TOOLN, haveAny, orList, noiseAt, startTask, endTask, updateTask, taskVM };
