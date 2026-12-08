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
function hits(x0, y0, z0, x1, y1, z1) { for (let y = Math.floor(y0); y <= Math.floor(y1); y++) for (let z = Math.floor(z0); z <= Math.floor(z1); z++) for (let x = Math.floor(x0); x <= Math.floor(x1); x++) if (solid(x, y, z)) return true; return false; }
function moveBody(b, w, h, dt) { // axis-separated sweep against blocks; returns which axes were blocked
  const p = b.pos, v = b.vel; let bx = false, bz = false; b.ground = false;
  p.x += v.x * dt; if (hits(p.x - w, p.y, p.z - w, p.x + w, p.y + h, p.z + w)) { p.x -= v.x * dt; bx = true; v.x = 0; }
  p.z += v.z * dt; if (hits(p.x - w, p.y, p.z - w, p.x + w, p.y + h, p.z + w)) { p.z -= v.z * dt; bz = true; v.z = 0; }
  p.y += v.y * dt; if (hits(p.x - w, p.y, p.z - w, p.x + w, p.y + h, p.z + w)) { if (v.y < 0) { p.y = Math.floor(p.y) + 1; b.ground = true; } else p.y -= v.y * dt; v.y = 0; }
  p.x = clamp(p.x, .5, W - .5); p.z = clamp(p.z, .5, D - .5); return [bx, bz]; }
const keys = {};
state.mouseL = false; state.sprintT = false;
const stick = { x: 0, y: 0 };
state.playing = false; state.paused = true;

export { P, PW, PH, EYE, hits, moveBody, keys, stick };
