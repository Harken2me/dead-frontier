// Small shared helpers: $ lookup, touch detection, clamp/lerp, seeded random.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.

const $ = id => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
let rs = 7;
const rnd = () => (rs = (rs * 1664525 + 1013904223) >>> 0) / 4294967296;

export { $, isTouch, clamp, lerp, sm, rnd };
