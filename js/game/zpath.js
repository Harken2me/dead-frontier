// Infected pathfinding between floors: a bounded breadth-first search over cells an infected can stand in (two clear cells over
// something solid, or a stair or slab). Steps of one block up (they hop) and drops of up to three. No ladders and no closed doors:
// they can't use them, so ladders and shut doors are how a survivor stays out of reach.
import * as Wd from '../world.js';
const { DEF, B } = Wd;
const full = (x, y, z) => { const v = Wd.get(x, y, z); return v !== 0 && DEF[v].solid && !DEF[v].shape; };
const STAIRS = new Set(['stair']);
const blocks = (x, y, z) => { const v = Wd.get(x, y, z); return v !== 0 && DEF[v].solid && DEF[v].shape !== 'slab' && !STAIRS.has(DEF[v].shape) && DEF[v].shape !== 'ceil'; };
const shapedFloor = (x, y, z) => { const v = Wd.get(x, y, z); return v !== 0 && (DEF[v].shape === 'slab' || STAIRS.has(DEF[v].shape)); };
const head = (x, y, z) => { const v = Wd.get(x, y, z); return v !== 0 && DEF[v].solid && DEF[v].shape !== 'ceil'; }; // a stair or slab at head height still blocks
export const standable = (x, y, z) => Wd.inb(x, y, z) && !blocks(x, y, z) && !head(x, y + 1, z) && Wd.get(x, y, z) !== B.collide && (full(x, y - 1, z) || shapedFloor(x, y, z) || shapedFloor(x, y - 1, z));
// a stair can only be walked along its run: returns the run axis or null for anything else
const stairAxis = (x, y, z) => { const v = Wd.get(x, y, z); if (!v || !STAIRS.has(DEF[v].shape)) return null; const t = Wd.getState(x, y, z) & 3; return t % 2 ? 'x' : 'z'; };
const alongRun = (ax, dx) => ax === null || (ax === 'x' ? dx !== 0 : dx === 0);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]], DYS = [0, 1, -1, -2, -3];
// returns the cells to walk through (start excluded), or null when there is no way within reach
export function findPath(sx, sy, sz, gx, gy, gz, R = 26, maxN = 7000) {
  const key = (x, y, z) => ((x - sx + 64) * 256 + (y - sy + 64)) * 256 + (z - sz + 64), prev = new Map(), q = [[sx, sy, sz]]; prev.set(key(sx, sy, sz), null);
  let n = 0, best = null, bd = 1e9;
  while (q.length && n < maxN) { const [x, y, z] = q.shift(); n++;
    const d = Math.abs(x - gx) + Math.abs(z - gz) + Math.abs(y - gy) * 3; if (d < bd) { bd = d; best = [x, y, z]; } if (Math.abs(x - gx) + Math.abs(z - gz) <= 1 && Math.abs(y - gy) <= 1) { best = [x, y, z]; bd = 0; break; }
    for (const [dx, dz] of DIRS) { const nx = x + dx, nz = z + dz; if (Math.abs(nx - sx) > R || Math.abs(nz - sz) > R) continue;
      for (const dy of DYS) { const ny = y + dy; if (dy > 0 && head(x, y + 2, z)) continue; if (dy < 0 && (blocks(nx, y, nz) || blocks(nx, y + 1, nz))) break; // a drop needs the cell beside to be open first
        if (!standable(nx, ny, nz)) continue; if (shapedFloor(nx, ny, nz) && (head(nx, ny + 2, nz) || head(x, y + 2, z))) break; /* stepping up a stair raises the head: both cells need headroom */ if (!alongRun(stairAxis(x, y, z), dx) || !alongRun(stairAxis(nx, ny, nz), dx)) break; const k = key(nx, ny, nz); if (!prev.has(k)) { prev.set(k, [x, y, z]); q.push([nx, ny, nz]); } break; } } }
  if (!best || (best[0] === sx && best[1] === sy && best[2] === sz) || bd > 6) return null;
  const path = []; let c = best; while (c && !(c[0] === sx && c[1] === sy && c[2] === sz)) { path.unshift(c); c = prev.get(key(c[0], c[1], c[2])); } return path; }
