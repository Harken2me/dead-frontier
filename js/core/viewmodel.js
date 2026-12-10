// First-person hands and held item.
// Part of the split of the old single main.js. Load order matters: this file runs right after the one imported first.
import '../game/zombies.js';
import * as THREE from 'three';
import * as Wd from '../world.js';
import { gunMesh, GUN_MODELS } from '../guns.js';
import { state } from './state.js';
import { vmScene } from './render.js';
import { boxM, paintMat } from '../world/scenery.js';
import { task } from '../game/tasks.js';
import { isBlock } from '../data/items.js';
import { cur } from '../game/inventory.js';
import { icon, itemObj } from '../ui/icons.js';
const { DEF } = Wd;

// ---------- viewmodel ----------
const vm = new THREE.Group();
vmScene.add(vm);
let vmItem = null;
const sleeve = paintMat([70, 76, 58], .1), skinM = paintMat([186, 140, 108], 0);
const arm = new THREE.Group();
boxM(.12, .12, .46, sleeve, 0, 0, .1, arm);
boxM(.11, .11, .14, skinM, 0, 0, -.2, arm);
arm.position.set(.3, -.34, -.5);
arm.scale.setScalar(.8);
vm.add(arm);
const holder = new THREE.Group();
holder.position.set(.3, -.27, -.7);
holder.scale.setScalar(.75);
vm.add(holder);
const VMC = { dk: [40, 40, 44], bk: [26, 26, 28], st: [150, 152, 158], wd: [118, 72, 40], lw: [150, 104, 60], tn: [150, 128, 90], od: [84, 88, 60], rd: [140, 40, 30], rs: [120, 70, 40], tp: [176, 160, 120], br: [96, 64, 40] };
const vmCache = {}, vmMat = c => vmCache[c] || (vmCache[c] = paintMat(VMC[c], c === 'rs' || c === 'rd' ? .8 : c === 'st' ? .2 : 0)), lensM = new THREE.MeshStandardMaterial({ color: 0x203040, emissive: 0x401810, emissiveIntensity: .6, roughness: .2 });
const VMS = {
  pistol: [[[.07, .09, .3, 'dk', 0, .03, -.05], [.06, .16, .08, 'bk', 0, -.07, .06, .2], [.072, .02, .22, 'bk', 0, .085, -.06], [.01, .02, .02, 'st', 0, .1, -.19]], 0, 0, 0],
  revolver: [[[.06, .08, .12, 'st', 0, .03, .02], [.08, .08, .08, 'st', 0, .03, -.03], [.035, .04, .22, 'st', 0, .05, -.18], [.02, .025, .2, 'st', 0, .085, -.17], [.055, .15, .08, 'wd', 0, -.07, .08, .35], [.02, .04, .03, 'dk', 0, -.02, .02]], 0, 0, 0],
  smg: [[[.07, .1, .34, 'bk', 0, .03, -.02], [.04, .04, .14, 'dk', 0, .04, -.25], [.045, .2, .06, 'dk', 0, -.12, -.06, .12], [.05, .13, .07, 'bk', 0, -.08, .1, .3], [.02, .02, .2, 'st', 0, .05, .22], [.02, .08, .02, 'st', 0, .02, .31], [.03, .03, .05, 'dk', 0, .1, -.02]], -.06, .03, -.04, 0, .05],
  shotgun: [[[.07, .09, .26, 'dk', 0, .03, -.02], [.04, .04, .62, 'dk', 0, .07, -.44], [.035, .035, .44, 'bk', 0, .025, -.36], [.065, .06, .2, 'wd', 0, .025, -.36], [.06, .12, .32, 'wd', 0, -.01, .26, -.12], [.05, .13, .06, 'wd', 0, -.08, .08, .3], [.012, .02, .02, 'st', 0, .1, -.72]], -.07, .03, -.02, 0, .06],
  pipegun: [[[.05, .05, .6, 'rs', 0, .06, -.36], [.065, .065, .1, 'st', 0, .06, -.04], [.07, .1, .38, 'tp', 0, .0, .2, -.08], [.072, .04, .1, 'bk', 0, .01, .08], [.072, .04, .08, 'bk', 0, .0, .28], [.05, .12, .06, 'tp', 0, -.07, .04, .3], [.02, .03, .04, 'st', 0, .1, -.02]], -.07, .03, -.04, 0, .06],
  huntrifle: [[[.065, .08, .28, 'dk', 0, .04, -.02], [.03, .03, .58, 'dk', 0, .06, -.44], [.07, .07, .5, 'wd', 0, .015, -.2], [.065, .13, .34, 'wd', 0, -.005, .28, -.1], [.05, .05, .3, 'bk', 0, .13, -.04], [.068, .068, .07, 'bk', 0, .13, -.21], [.064, .064, .06, 'bk', 0, .13, .12], [.05, .05, .005, 'lens', 0, .13, -.247], [.02, .02, .05, 'st', .045, .05, .06], [.02, .04, .04, 'bk', 0, .09, -.04]], -.07, .0, -.02, 0, .06],
  rifle: [[[.065, .1, .32, 'bk', 0, .04, -.02], [.07, .075, .28, 'tn', 0, .045, -.3], [.03, .03, .2, 'dk', 0, .05, -.52], [.05, .18, .08, 'dk', 0, -.1, -.08, .25], [.05, .13, .06, 'bk', 0, -.07, .1, .3], [.06, .1, .26, 'tn', 0, .02, .28], [.04, .06, .12, 'bk', 0, .13, -.04], [.045, .045, .005, 'lens', 0, .14, -.1], [.03, .07, .03, 'bk', 0, -.02, -.32]], -.07, .01, -.02, 0, .06],
  bow: [[[.04, .3, .05, 'wd', 0, 0, 0], [.03, .3, .04, 'br', 0, .27, .06, -.35], [.03, .3, .04, 'br', 0, -.27, .06, .35], [.006, .8, .006, 'tp', 0, 0, .14], [.012, .012, .7, 'lw', 0, .01, -.1], [.03, .03, .04, 'st', 0, .01, -.46], [.03, .05, .06, 'rd', 0, .01, .23]], -.12, .05, .1, 0, 0, .18],
  hammer: [[[.04, .045, .34, 'wd', 0, 0, .06], [.045, .17, .05, 'st', 0, .03, -.13], [.04, .05, .06, 'st', 0, -.07, -.1, .5], [.042, .047, .08, 'bk', 0, 0, .18]], 0, 0, 0, .9],
  wrench: [[[.04, .03, .36, 'rd', 0, 0, .06], [.05, .11, .06, 'st', 0, .03, -.14], [.05, .03, .09, 'st', 0, .08, -.17], [.045, .02, .05, 'st', 0, .03, -.08]], 0, 0, 0, .9],
  shovel: [[[.035, .035, .62, 'wd', 0, 0, .14], [.1, .03, .03, 'bk', 0, 0, .46], [.03, .045, .09, 'st', 0, 0, -.2], [.17, .012, .2, 'st', 0, -.01, -.33]], 0, -.04, 0, .6],
  saw: [[[.04, .1, .11, 'wd', 0, -.01, .12], [.006, .13, .48, 'st', 0, .0, -.17], [.007, .02, .48, 'dk', 0, -.065, -.17]], 0, 0, 0, .15],
  flashlight: [[[.045, .045, .24, 'bk', 0, 0, 0], [.066, .066, .07, 'st', 0, 0, -.14], [.052, .052, .012, 'lens', 0, 0, -.18], [.02, .014, .03, 'rd', 0, .028, .02]], -.02, -.02, 0],
  lighter: [[[.035, .075, .022, 'rd', 0, 0, 0], [.036, .02, .024, 'st', 0, .047, 0], [.012, .03, .012, 'tp', 0, .07, 0]], -.05, .05, .05],
  sewkit: [[[.12, .035, .08, 'tn', 0, 0, 0], [.004, .004, .1, 'st', .03, .03, 0], [.03, .03, .03, 'rd', -.03, .03, 0]], -.04, 0, .05, .4],
  cloth: [[[.12, .03, .12, 'tp', 0, 0, 0], [.1, .03, .1, 'tn', .01, .02, 0]], -.04, -.02, .06, .4],
  machete: [[[.04, .04, .15, 'bk', 0, 0, .08], [.05, .05, .02, 'st', 0, 0, 0], [.015, .08, .5, 'st', 0, .015, -.26]], 0, 0, 0, .9],
  knife: [[[.035, .04, .12, 'bk', 0, 0, .06], [.06, .02, .02, 'st', 0, 0, 0], [.014, .05, .22, 'st', 0, .008, -.12]], 0, 0, 0, .9],
  fireaxe: [[[.045, .045, .72, 'wd', 0, 0, .05], [.04, .22, .14, 'rd', 0, .06, -.3], [.04, .06, .06, 'st', 0, .19, -.33], [.045, .05, .12, 'bk', 0, 0, .34]], 0, 0, .08, .9],
  bat: [[[.06, .06, .45, 'tn', 0, 0, -.12], [.045, .045, .3, 'tn', 0, 0, .22], [.05, .05, .08, 'bk', 0, 0, .33], [.07, .01, .01, 'st', 0, .03, -.1], [.01, .07, .01, 'st', .03, 0, -.2], [.07, .01, .01, 'st', 0, -.03, -.28], [.065, .065, .02, 'dk', 0, 0, -.16], [.065, .065, .02, 'dk', 0, 0, -.24]], 0, 0, .08, .9],
};
function updateVM() { if (!state.LAYERS) return; holder.clear(); const s = cur(), k = task ? task.tool : s?.k; if (!k) return;
  if (k === 'hatchet') { const g = new THREE.Group(); boxM(.05, .05, .44, paintMat([107, 74, 46], 0), 0, 0, 0, g); boxM(.04, .18, .12, paintMat([140, 144, 150], 0), 0, .07, -.2, g); g.rotation.x = .9; holder.add(g); }
  else if (k === 'crowbar') { const g = new THREE.Group(); const m = paintMat([90, 94, 96], .6); boxM(.035, .035, .5, m, 0, 0, 0, g); boxM(.035, .1, .035, m, 0, .05, -.25, g); boxM(.04, .04, .12, paintMat([120, 36, 30], .2), 0, 0, .18, g); g.rotation.x = .9; holder.add(g); }
  else if (GUN_MODELS[k]) { const m = gunMesh(k), kind = GUN_MODELS[k].kind; const g = new THREE.Group(); g.add(m);
    if (kind === 'pistol') g.position.set(-.02, .02, -.02); else if (kind === 'long') { g.position.set(-.06, .03, .12); g.rotation.y = .04; } else if (kind === 'heavy') { g.position.set(-.1, -.04, .16); g.rotation.y = .06; } else { g.position.set(-.12, -.02, 0); g.rotation.z = .2; }
    holder.add(g); }
  else if (VMS[k]) { const g = new THREE.Group(), [list, gx, gy, gz, rx = 0, ry = 0, rz = 0] = VMS[k];
    for (const [w, h, d, c, x, y, z, r = 0] of list) { const m = boxM(w, h, d, c === 'lens' ? lensM : vmMat(c), x, y, z, g); m.rotation.x = r; }
    if (task && task.anim === 'light' && k === 'lighter') { const fl = new THREE.Mesh(new THREE.BoxGeometry(.018, .04, .018), new THREE.MeshBasicMaterial({ color: 0xffb040 })); fl.position.set(0, .1, 0); g.add(fl); }
    g.position.set(gx, gy, gz); g.rotation.set(rx, ry, rz); holder.add(g); }
  else if (isBlock(k)) { const tex = new THREE.CanvasTexture(icon(k)); tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
    const d = DEF[k], nm = n => n && n.endsWith('*') ? n.slice(0, -1) + '1' : n; const mk = n => { const L = state.LAYERS[state.LNAMES[nm(n)]]; const c = document.createElement('canvas'); c.width = c.height = 64; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(L), 64, 64), 0, 0);
      const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, transparent: d.cutout, alphaTest: .5 }); };
    const side = mk(d.side || d.all || 'plant0'), top = mk(d.top || d.all || 'plant0'); const b = new THREE.Mesh(new THREE.BoxGeometry(.22, .22, .22), [side, side, top, top, side, side]); b.rotation.set(.3, .7, 0); holder.add(b); }
  else { const o = itemObj(k), sz = o.userData.size, sc = Math.min(1.1, .22 / Math.max(sz.x, sz.y, sz.z, .01)); o.scale.setScalar(sc); o.position.set(0, -.06, 0); o.rotation.set(.35, -.5, 0); holder.add(o); } }
state.swing = 0; state.recoil = 0; state.bobT = 0;

export { vm, sleeve, skinM, arm, holder, updateVM };
