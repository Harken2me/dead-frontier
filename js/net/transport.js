// Multiplayer transports: how messages travel between players. The game code only sees this small interface:
//   const t = await openTransport(code)  ->  t.me, t.kind, t.send(obj), t.onMsg(fn(peer, by, obj)),
//   t.presence(obj), t.onPresence(fn(peer, obj)), t.onLeft(fn(peer)), t.close()
// Kinds: 'room' = Claude's live rooms (on the claude.ai game page), 'local' = BroadcastChannel (tabs of one browser, used by tests).
// A PeerJS transport for a copy hosted outside Claude can be added here with the same interface.
import '../game/save.js';

const TOPIC = 'net';
let roomNS; // memoized claude.use('room') result (null when not available)
async function roomApi() {
  if (roomNS !== undefined) return roomNS;
  roomNS = null;
  try {
    for (let i = 0; i < 20 && !(window.claude && window.claude.use); i++) await new Promise(r => setTimeout(r, 100));
    if (window.claude && window.claude.use) roomNS = await Promise.race([window.claude.use('room'), new Promise(r => setTimeout(() => r(null), 8000))]);
  } catch (_) { roomNS = null; }
  return roomNS;
}
const forceLocal = () => /[?&#]net=local/.test(location.href) || !!window.__netLocal;
const inClaude = () => /claude\.ai|claudeusercontent|anthropic/.test(location.hostname) || !!window.claude;
async function netAvailable() { if (forceLocal()) return 'local'; if (await roomApi()) return 'room'; if (!inClaude()) return 'peer'; return null; }

// ---- PeerJS (for a copy of the game hosted outside Claude): the host's peer id comes from the invite code; guests connect to the host,
// and the host passes every message on to the other guests (star layout) ----
const PEERJS = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
function loadPeerJS() { if (window.Peer) return Promise.resolve(); return new Promise((res, rej) => { const s = document.createElement('script'); s.src = PEERJS; s.onload = res; s.onerror = () => rej(new Error('Could not load PeerJS')); document.head.appendChild(s); }); }
function iceConfig() { try { const j = localStorage.getItem('df_ice'); if (j) return { iceServers: JSON.parse(j) }; } catch (_) {} return undefined; }
async function openPeer(code, host) {
  await loadPeerJS(); const hostId = 'deadfrontier-' + code.toLowerCase(); const cfg = iceConfig();
  const peer = await new Promise((res, rej) => { const p = new window.Peer(host ? hostId : undefined, { ...(window.__peerOpts || {}), ...(cfg ? { config: cfg } : {}) }); const t = setTimeout(() => rej(new Error('No answer from the connection service')), 15000);
    p.on('open', () => { clearTimeout(t); res(p); }); p.on('error', e => { clearTimeout(t); rej(new Error(e.type === 'unavailable-id' ? 'code-taken' : e.type === 'peer-unavailable' ? 'No game is hosted with that code' : (e.message || e.type))); }); });
  const msgFns = [], presFns = [], leftFns = []; const conns = new Map(); let pres = {}, alive = true;
  const deliver = (d, via) => { if (!d) return; if (d.k === 'm') for (const f of msgFns) f(d.from, null, d.o); else if (d.k === 'p') for (const f of presFns) f(d.from, d.o, null); else if (d.k === 'bye') for (const f of leftFns) f(d.from);
    if (host) for (const [id, c] of conns) if (id !== via && c.open) c.send(d); };
  const wire = c => { c.on('data', d => { if (!alive) return; if (host) d.from = c.peer; deliver(d, c.peer); });
    c.on('close', () => { conns.delete(c.peer); if (alive) deliver({ k: 'bye', from: host ? c.peer : hostId }, c.peer); });
    c.on('open', () => { if (Object.keys(pres).length) c.send({ k: 'p', from: peer.id, o: pres }); if (host) for (const [id, o] of lastPres) if (id !== c.peer) c.send({ k: 'p', from: id, o }); }); conns.set(c.peer, c); };
  const lastPres = new Map(); if (host) presFns.push((id, o) => lastPres.set(id, o)); if (host) leftFns.push(id => lastPres.delete(id));
  if (host) peer.on('connection', c => { if (conns.size >= 3) { c.on('open', () => { c.send({ k: 'm', from: peer.id, o: { t: 'deny', to: c.peer, why: 'The game is full (4 players).' } }); setTimeout(() => c.close(), 500); }); return; } wire(c); });
  else { const c = peer.connect(hostId, { reliable: true }); wire(c); await new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('Could not reach the host. Check the code, or the networks may block direct connections.')), 15000); c.on('open', () => { clearTimeout(t); res(); }); peer.on('error', e => { clearTimeout(t); rej(new Error(e.type === 'peer-unavailable' ? 'No game is hosted with that code' : (e.message || e.type))); }); }); }
  const bcast = d => { for (const c of conns.values()) if (c.open) c.send(d); };
  return { kind: 'peer', me: peer.id,
    send: obj => { if (alive) bcast({ k: 'm', from: peer.id, o: obj }); return Promise.resolve(); },
    presence: obj => { pres = { ...pres, ...obj }; for (const k in obj) if (obj[k] === null) delete pres[k]; if (alive) bcast({ k: 'p', from: peer.id, o: pres }); return Promise.resolve(); },
    onMsg: f => msgFns.push(f), onPresence: f => presFns.push(f), onLeft: f => leftFns.push(f),
    connected: () => alive && !peer.disconnected,
    close: () => { if (!alive) return; alive = false; for (const c of conns.values()) try { c.close(); } catch (_) {} try { peer.destroy(); } catch (_) {} return Promise.resolve(); } };
}

async function openRoom(code) {
  const room = await roomApi(); if (!room) throw new Error('Live rooms are not available in this view');
  const R = await room.join('df-' + code.toLowerCase());
  const msgFns = [], presFns = [], leftFns = []; let me = null; let alive = true;
  const findMe = () => { if (!me) { const p = R.peers().find(q => q.sameTab); if (p) me = p.peer; } return me; };
  const unOn = R.on(TOPIC, m => { if (!alive || m.sameTab) return; for (const f of msgFns) f(m.peer, m.by, m.data); }, e => console.warn('room', e));
  const unPeers = R.onPeers(ch => { if (!alive) return; findMe();
    for (const p of [...ch.joined, ...ch.updated]) if (!p.sameTab && p.kind === 'viewer') for (const f of presFns) f(p.peer, p.presence, p.by);
    for (const p of ch.left) if (!p.sameTab) for (const f of leftFns) f(p.peer); });
  for (let i = 0; i < 30 && !findMe(); i++) await new Promise(r => setTimeout(r, 100));
  if (!me) me = 'me-' + Math.random().toString(36).slice(2, 10);
  return { kind: 'room', get me() { return findMe() || me; },
    send: obj => R.emit(TOPIC, obj).catch(e => { if (e && e.code === 'not_permitted') window.dispatchEvent(new CustomEvent('df-net-denied')); }),
    presence: obj => R.presence(obj).catch(() => {}),
    onMsg: f => msgFns.push(f), onPresence: f => presFns.push(f), onLeft: f => leftFns.push(f),
    connected: () => R.connected(),
    close: () => { alive = false; try { unOn(); unPeers(); } catch (_) {} return R.leave().catch(() => {}); } };
}

function openLocal(code) {
  const bc = new BroadcastChannel('df-net-' + code.toLowerCase());
  const me = 'L' + Math.random().toString(36).slice(2, 10);
  const msgFns = [], presFns = [], leftFns = []; const seen = new Map(); let pres = {}, alive = true;
  bc.onmessage = e => { if (!alive) return; const d = e.data; if (!d || d.from === me) return; seen.set(d.from, performance.now());
    if (d.k === 'm') for (const f of msgFns) f(d.from, null, d.o);
    else if (d.k === 'p') for (const f of presFns) f(d.from, d.o, null);
    else if (d.k === 'bye') { seen.delete(d.from); for (const f of leftFns) f(d.from); } };
  // presence is re-sent every second so newcomers get it; a peer silent for 20 s has left
  const iv = setInterval(() => { if (!alive) return; bc.postMessage({ k: 'p', from: me, o: pres }); const now = performance.now();
    for (const [p, t] of seen) if (now - t > 20000) { seen.delete(p); for (const f of leftFns) f(p); } }, 1000);
  return { kind: 'local', me,
    send: obj => { if (alive) bc.postMessage({ k: 'm', from: me, o: JSON.parse(JSON.stringify(obj)) }); return Promise.resolve(); },
    presence: obj => { pres = { ...pres, ...obj }; for (const k in obj) if (obj[k] === null) delete pres[k]; if (alive) bc.postMessage({ k: 'p', from: me, o: pres }); return Promise.resolve(); },
    onMsg: f => msgFns.push(f), onPresence: f => presFns.push(f), onLeft: f => leftFns.push(f),
    connected: () => alive,
    close: () => { if (!alive) return; bc.postMessage({ k: 'bye', from: me }); alive = false; clearInterval(iv); bc.close(); return Promise.resolve(); } };
}

async function openTransport(code, host) { const k = await netAvailable(); if (k === 'room') return openRoom(code); if (k === 'local') return openLocal(code); if (k === 'peer') return openPeer(code, host); throw new Error('Multiplayer is not available in this view'); }

export { openTransport, netAvailable };
