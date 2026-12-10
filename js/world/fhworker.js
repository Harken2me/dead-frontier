// Phase B5 terrain worker: builds columns of the large foothills world and far-view height grids off the main thread.
// 'init' makes the world plan from the seed; 'cols' sends back finished columns (block sections, states, objects, flow);
// 'far' sends back a height / colour / canopy grid for one ring of the far terrain. Keeps the last few 256 m tiles.
import { makeMacro, makeTile, TILE, farSample } from './fhplan.js';
import { genColumn } from './fhcol.js';
let M = null, K = null, gen = 0; const tiles = new Map();
const tile = (tx, tz) => { const k = tx * 1000 + tz; let T = tiles.get(k); if (T) { tiles.delete(k); tiles.set(k, T); return T; } T = makeTile(M, tx, tz); tiles.set(k, T); if (tiles.size > 6) tiles.delete(tiles.keys().next().value); return T; };
self.onmessage = e => { const m = e.data; try {
  if (m.op === 'init') { gen = m.gen; K = m.K; M = makeMacro(m.seed, m.size); tiles.clear(); self.postMessage({ op: 'ready', gen, ms: M.ms }); return; }
  if (!M || m.gen !== gen) return;
  if (m.op === 'cols') { for (const [cx, cz] of m.list) { let c; const t0 = performance.now(); try { c = genColumn(M, tile(Math.floor(cx * 16 / TILE), Math.floor(cz * 16 / TILE)), K, cx, cz); } catch (err) { self.postMessage({ op: 'colerr', gen, cx, cz, err: String(err && err.stack || err) }); continue; } const secs = [...c.secs], tr = secs.map(s => s[1].buffer);
      tr.push(c.st.buffer); if (c.flow) tr.push(c.flow.buffer); self.postMessage({ op: 'col', gen, c: { cx, cz, secs, st: c.st, decor: c.decor, flow: c.flow }, ms: performance.now() - t0 }, tr); } return; }
  if (m.op === 'far') { const n = m.n + 1, N = n * n, h = new Float32Array(N), col = new Uint8Array(N * 3), can = new Float32Array(N), wat = new Uint8Array(N), row = new Uint8Array(N);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, s = farSample(M, m.x0 + i * m.step, m.z0 + j * m.step, Math.max(4, m.step >> 1)); h[k] = s.h; col[k * 3] = s.c[0]; col[k * 3 + 1] = s.c[1]; col[k * 3 + 2] = s.c[2]; can[k] = s.canopy; wat[k] = s.water ? 1 : 0; row[k] = s.rows; }
    self.postMessage({ op: 'far', gen, id: m.id, lvl: m.lvl, x0: m.x0, z0: m.z0, h, col, can, wat, row }, [h.buffer, col.buffer, can.buffer, wat.buffer, row.buffer]); }
} catch (err) { self.postMessage({ op: 'err', err: String(err && err.stack || err) }); } };
