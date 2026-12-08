// Player body, collision and movement state.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import '../ui/icons.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { state } from '../core/state.js';
import { clamp } from '../core/util.js';
const { W, D, solid } = Wd;

// ---------- player ----------
const P = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, ground: false, hp: 100, food: 74, water: 62, sleep: 88, am: { ammo: 12 }, mags: { pistol: 12 }, xp: 0, lv: 1, dead: false, hurtT: 0, eq: {} };
const PW = .3, PH = 1.75, EYE = 1.6;
// highest top of any block box overlapping the body box, or -Infinity (full blocks are one box; stairs, slabs, panels have their own)
function topHit(x0, y0, z0, x1, y1, z1) { let top = -Infinity;
  for (let y = Math.floor(y0); y <= Math.floor(y1); y++) for (let z = Math.floor(z0); z <= Math.floor(z1); z++) for (let x = Math.floor(x0); x <= Math.floor(x1); x++) {
    const bx = Wd.boxesAt(x, y, z); if (!bx) continue;
    for (const b of bx) if (x0 < x + b[3] && x1 > x + b[0] && y0 < y + b[4] && y1 > y + b[1] && z0 < z + b[5] && z1 > z + b[2] && y + b[4] > top) top = y + b[4]; }
  return top; }
function hits(x0, y0, z0, x1, y1, z1) { return topHit(x0, y0, z0, x1, y1, z1) > -Infinity; }
const STEP = .55; // stairs and slabs are walked up without jumping
function moveBody(b, w, h, dt) { // axis-separated sweep against blocks; returns which axes were blocked
  const p = b.pos, v = b.vel, wasG = b.ground; let bx = false, bz = false; b.ground = false;
  const stepUp = () => { if (!wasG || v.y > .1) return false; const t = topHit(p.x - w, p.y, p.z - w, p.x + w, p.y + h, p.z + w); if (t - p.y > STEP || t <= p.y) return false;
    if (hits(p.x - w, t + .001, p.z - w, p.x + w, t + h, p.z + w)) return false; b.stepOff = (b.stepOff || 0) - (t - p.y); p.y = t; return true; };
  p.x += v.x * dt; if (hits(p.x - w, p.y, p.z - w, p.x + w, p.y + h, p.z + w) && !stepUp()) { p.x -= v.x * dt; bx = true; v.x = 0; }
  p.z += v.z * dt; if (hits(p.x - w, p.y, p.z - w, p.x + w, p.y + h, p.z + w) && !stepUp()) { p.z -= v.z * dt; bz = true; v.z = 0; }
  const y0 = p.y; p.y += v.y * dt; if (v.y <= 0) { const t = topHit(p.x - w, p.y, p.z - w, p.x + w, p.y + h, p.z + w); if (t > -Infinity) { if (t <= y0 + .001) { p.y = t; b.ground = true; } else p.y = y0; v.y = 0; } }
  else if (hits(p.x - w, p.y, p.z - w, p.x + w, p.y + h, p.z + w)) { p.y -= v.y * dt; v.y = 0; }
  if (b.stepOff) b.stepOff = Math.abs(b.stepOff) < .01 ? 0 : b.stepOff * Math.max(0, 1 - dt * 14);
  p.x = clamp(p.x, .5, W - .5); p.z = clamp(p.z, .5, D - .5); return [bx, bz]; }
const keys = {};
state.mouseL = false; state.sprintT = false;
const stick = { x: 0, y: 0 };
state.playing = false; state.paused = true;

export { P, PW, PH, EYE, hits, topHit, moveBody, keys, stick };
