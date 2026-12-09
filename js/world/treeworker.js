// Builds master-tree models and their mesh arrays off the main thread (forest streaming): 'prep' sends back the prepared grids,
// 'mesh' sends back vertex arrays for one detail level. Keeps the last few prepared models.
import { prepCore, buildArrays, coarse, arraysTransfer } from './treecore.js';
const keep = new Map(), get = name => { let P = keep.get(name); if (!P) { P = prepCore(name); keep.set(name, P); if (keep.size > 6) keep.delete(keep.keys().next().value); } return P; };
self.onmessage = e => { const m = e.data; try {
  if (m.op === 'prep') { const P = get(m.name), c = { ...P, T: { ...P.T, g: P.T.g.slice() }, e: P.e.slice(), ax: P.ax.slice() }; self.postMessage({ id: m.id, P: c }, [c.T.g.buffer, c.e.buffer, c.ax.buffer]); }
  else if (m.op === 'mesh') { const P = get(m.name), f = m.f, A = buildArrays(f === 1 ? P.T : coarse(P.T, f), { e: f === 1 ? P.e : null, ax: f === 1 ? P.ax : null, noLeaf: m.noLeaf, ...P.mat, ...(m.leaf ? { leaf: m.leaf } : {}), zr: m.zr, Lr: m.Lr }); self.postMessage({ id: m.id, A }, arraysTransfer(A)); }
  else if (m.op === 'own') { const P = get(m.name), T = m.g ? { ...P.T, g: m.g, nz: m.nz } : P.T, n = T.nz * T.nx * T.ny;
    const A = buildArrays(m.g ? T : { ...T, g: T.g.subarray(0, Math.min(T.g.length, (m.zr[1] + 1) * T.nx * T.ny)), nz: Math.min(T.nz, m.zr[1] + 1) }, { e: P.e, ax: P.ax, noLeaf: m.noLeaf, ...P.mat, ...(m.leaf ? { leaf: m.leaf } : {}), zr: m.zr, Lr: m.Lr, lift: m.lift, ring: m.ring }); self.postMessage({ id: m.id, A }, arraysTransfer(A)); }
} catch (err) { self.postMessage({ id: m.id, err: String(err) }); } };
