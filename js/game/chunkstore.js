// Phase A6: per-column world saves in IndexedDB. One record per edited 16 x 16 column ("wid|cx,cz" -> cell pairs)
// plus one meta record per world (the rest of the save). A save writes the meta and only the columns changed since the
// last save in ONE transaction, so it lands completely or not at all: a crash or a closed tab never leaves half a save.
const DB = 'df_chunks', V = 1;
let dbP = null;
const open = () => dbP || (dbP = new Promise((res, rej) => { if (!window.indexedDB) { rej(new Error('no indexedDB')); return; }
  const r = indexedDB.open(DB, V); r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('cols')) d.createObjectStore('cols'); if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta'); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })).catch(e => { dbP = null; throw e; });
const done = tx => new Promise((res, rej) => { tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('aborted')); });
const range = wid => IDBKeyRange.bound(wid + '|', wid + '|￿');

// cols: Map("cx,cz" -> pairs); an empty pairs list removes the record (the column is back to how it was generated)
export async function writeWorld(wid, meta, cols, replace) { const d = await open(); const tx = d.transaction(['cols', 'meta'], 'readwrite'), C = tx.objectStore('cols'), fin = done(tx);
  try { tx.objectStore('meta').put(meta, wid); if (replace) C.delete(range(wid));
    for (const [ck, pairs] of cols) { if (pairs && pairs.length) C.put(pairs, wid + '|' + ck); else C.delete(wid + '|' + ck); } }
  catch (e) { try { tx.abort(); } catch (_) {} fin.catch(() => {}); throw e; } // a bad record cancels the whole save, never half of it
  return fin; }

export async function readWorld(wid) { const d = await open(); const tx = d.transaction(['cols', 'meta'], 'readonly'); const cols = {}; let meta = null;
  tx.objectStore('meta').get(wid).onsuccess = e => { meta = e.target.result || null; };
  tx.objectStore('cols').openCursor(range(wid)).onsuccess = e => { const c = e.target.result; if (!c) return; cols[c.key.slice(wid.length + 1)] = c.value; c.continue(); };
  await done(tx); return meta ? { meta, cols } : null; }

export async function dropWorld(wid) { try { const d = await open(); const tx = d.transaction(['cols', 'meta'], 'readwrite'); tx.objectStore('cols').delete(range(wid)); tx.objectStore('meta').delete(wid); await done(tx); } catch (_) {} }

export const available = async () => { try { await open(); return true; } catch (_) { return false; } };
