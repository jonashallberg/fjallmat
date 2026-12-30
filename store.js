// Lagringen. Appen ser alltid samma tre funktioner: set(col, id, data), del(col, id) och en lyssnare per samling.
// Bakom dem finns tre varianter, och openStore() väljer själv:
//   firebase  config.js har en databaseURL       alla med länken ser samma lista direkt
//   claude    sidan visas på claude.ai            demon
//   lokal     annars                              testläge, sparas i webbläsaren
(() => {
  'use strict';
  const COLS = ['settings', 'people', 'dishes', 'votes', 'items', 'extras', 'brings'];
  const clean = x => JSON.parse(JSON.stringify(x));
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
  };
  const newId = (n = 12) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');

  // Två skrivningar till samma dokument får inte springa om varandra.
  const chain = {};
  const inTurn = (key, job) => {
    const p = (chain[key] || Promise.resolve()).catch(() => {}).then(job);
    chain[key] = p;
    return p.finally(() => { if (chain[key] === p) delete chain[key]; });
  };

  function local({ onData, onStatus }) {
    const KEY = 'fjallmat:lokal';
    let mem = {};
    const read = () => (mem = ls.get(KEY) || mem);
    const emit = col => onData(col, clean(read()[col] || {}));
    const write = (col, fn) => {
      const all = read();
      fn(all[col] ||= {});
      ls.set(KEY, mem = all);
      emit(col);
      return Promise.resolve();
    };
    addEventListener('storage', e => { if (e.key === KEY) COLS.forEach(emit); });
    COLS.forEach(emit);
    onStatus('local');
    return { kind: 'local', set: (c, id, d) => write(c, m => { m[id] = clean(d); }), del: (c, id) => write(c, m => { delete m[id]; }) };
  }

  function claudeDb(db, { onData, onStatus }) {
    const live = new Set();
    const slow = setTimeout(() => onStatus('slow'), 10000);
    for (const col of COLS) {
      db.collection(col).onSnapshot(snap => {
        onData(col, Object.fromEntries(snap.docs.map(d => [d.id, d.data()])));
        if (!snap.metadata.fromCache) live.add(col);
        if (live.size === COLS.length) { clearTimeout(slow); onStatus('demo'); }
      }, () => { clearTimeout(slow); onStatus('lost'); });
    }
    return {
      kind: 'claude',
      set: (c, id, d) => inTurn(c + '/' + id, () => db.doc(c + '/' + id).set(clean(d))),
      del: (c, id) => inTurn(c + '/' + id, () => db.doc(c + '/' + id).delete())
    };
  }

  const script = src => new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => no(new Error('Kunde inte ladda ' + src));
    document.head.append(s);
  });

  async function firebaseDb(url, room, { onData, onStatus }) {
    // Senast kända lista visas direkt, även med dålig täckning i affären.
    const CACHE = 'fjallmat:cache:' + room, cache = ls.get(CACHE) || {};
    for (const c of COLS) if (cache[c]) onData(c, cache[c]);
    onStatus('connecting');
    await script('vendor/firebase-app-compat.js');
    await script('vendor/firebase-database-compat.js');
    const db = firebase.initializeApp({ databaseURL: url }).database();
    const at = p => db.ref('trips/' + room + '/' + p);
    let up = false, seen = new Set();
    const tell = () => onStatus(up && seen.size === COLS.length ? 'live' : seen.size === COLS.length ? 'offline' : 'connecting');
    const slow = setTimeout(() => { if (seen.size < COLS.length) onStatus('slow'); }, 10000);
    db.ref('.info/connected').on('value', s => { up = !!s.val(); tell(); });
    for (const c of COLS) {
      at(c).on('value', s => {
        seen.add(c);
        const v = s.val() || {};
        cache[c] = v; ls.set(CACHE, cache);
        onData(c, clean(v));
        if (seen.size === COLS.length) clearTimeout(slow);
        tell();
      }, () => { clearTimeout(slow); onStatus('denied'); });
    }
    return { kind: 'firebase', set: (c, id, d) => at(c + '/' + id).set(clean(d)), del: (c, id) => at(c + '/' + id).remove() };
  }

  // Resans hemliga kod ligger efter # i länken. Den skickas aldrig till webbservern och finns inte i koden på GitHub.
  const ROOM = /^#resa=([a-z0-9]{20})$/;
  const room = {
    current() { return (location.hash.match(ROOM) || [])[1] || null; },
    last() { const r = ls.get('fjallmat:resa'); return typeof r === 'string' && /^[a-z0-9]{20}$/.test(r) ? r : null; },
    enter(code) { ls.set('fjallmat:resa', code); if (room.current() !== code) history.replaceState(null, '', '#resa=' + code); },
    create() { const c = newId(20); room.enter(c); return c; }
  };

  async function openStore(handlers) {
    const url = (window.FJALLMAT_CONFIG?.databaseURL || '').trim().replace(/\/+$/, '');
    if (url) return firebaseDb(url, room.current(), handlers);
    if (window.claude?.use) {
      const db = await window.claude.use('db').catch(() => null);
      if (db) return claudeDb(db, handlers);
    }
    return local(handlers);
  }

  window.Store = { COLS, ls, newId, room, openStore, shared: () => !!window.FJALLMAT_CONFIG?.databaseURL };
})();
