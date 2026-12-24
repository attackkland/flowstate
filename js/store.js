/* Saved data. The account database is the record; localStorage is a fast local copy
   that also covers visitors who cannot save to the database. */
const STORE = (() => {
  const KEY = 'flowstate.v1', subs = new Set();
  /* first version kept one entry a day (game, practice, lift); turn it into training entries */
  function upgrade(m) {
    if (m.week && !(m.tw && m.tw.some(d => d.length))) { const K = { game: ['ball', 3], practice: ['ball', 2], lift: ['gym', 2] }; m.tw = m.week.map(w => K[w.type] ? [{ k: K[w.type][0], l: K[w.type][1], t: w.time || '', x: '' }] : []); }
    if (!Array.isArray(m.tw) || m.tw.length !== 7) m.tw = [[], [], [], [], [], [], []]; m.v = 2; return m;
  }
  const blank = () => ({
    main: {
      at: 0, v: 2, ready: false, lang: '', theme: 'than', name: '', coach: '', look: {}, bl: 10, voice: true, sound: true, bed: 'stream', bv: .5, yt: null, ytl: [], talk: 2, tune: 440, sleep: '23:00', after: '', remind: '', protect: [], rehab: false, block: [], joke: true,
      tw: [[], [], [], [], [], [], []],            /* training on a normal week, Sunday first: [{k kind, t 'HH:MM', l 1-3, x title}] */
      cal: { on: false, at: 0, items: [] }         /* read from Google Calendar: [{date, t, k, l, x}] */
    },
    days: {}, sessions: {}, tests: {}, ft: {}, chat: {}, gone: {}
  });
  let S = blank(), db = null, base = '', status = 'local';
  const dirty = {};                   /* fields changed on this device before the first read answered */
  const LISTS = ['days', 'sessions', 'tests', 'ft', 'chat'];
  try { const raw = localStorage.getItem(KEY); if (raw) { const o = JSON.parse(raw), b = blank(); S = Object.assign(b, o, { main: upgrade(Object.assign(b.main, o.main)) }); } } catch (e) { }
  for (const k in S.gone) if (S.gone[k] === 1) S.gone[k] = Date.now(); /* older copies did not note when something was deleted */
  const hadLocal = S.main.at > 0;
  const local = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  const emit = () => subs.forEach(f => f());

  /* one write at a time per document, newest value wins */
  const queue = new Map();
  function push(path, val) {
    if (!db) return;
    const q = queue.get(path) || { busy: false }; q.val = val; q.has = true; queue.set(path, q);
    if (!q.busy) run(path, q);
  }
  async function run(path, q) {
    q.busy = true;
    while (q.has) {
      const v = q.val; q.has = false;
      for (let n = 0; n < 2; n++) {
        try { v === null ? await db.doc(base + path).delete() : await db.doc(base + path).set(v); status = 'saved'; break; }
        catch (e) {
          if (e && e.code === 'unavailable' && !n) { await new Promise(r => setTimeout(r, 900 + Math.random() * 900)); continue; }
          status = e && e.code === 'quota_exceeded' ? 'full' : 'local'; break;
        }
      }
    }
    q.busy = false; emit();
  }
  const clean = o => JSON.parse(JSON.stringify(o));

  async function connect() {
    if (!(window.claude && claude.use)) return;
    try {
      const [d, u] = await Promise.all([claude.use('db'), claude.use('user')]);
      const id = u && await u.id(); if (!d || !id) return;
      const root = 'data/users/' + id;
      d.doc(root + '/main').onSnapshot(s => {
        if (s.metadata.fromCache) return;
        const first = !db; if (first) { db = d; base = root + '/'; status = 'saved'; }
        const v = s.exists && s.data();
        if (first && v && !hadLocal) { S.main = upgrade(Object.assign(blank().main, clean(v), dirty)); local(); emit(); if (Object.keys(dirty).length) push('main', clean(S.main)); }
        else if (v && (v.at || 0) > (S.main.at || 0)) { S.main = upgrade(Object.assign(blank().main, clean(v))); local(); emit(); }
        else if (S.main.at && (!v || (v.at || 0) < S.main.at) && first) push('main', clean(S.main));
        if (first) { lists(d, root); emit(); }
      }, () => { status = 'local'; emit(); });
    } catch (e) { }
  }
  function lists(d, root) {
    for (const L of LISTS) {
      let first = true;
      d.collection(root + '/lists/' + L).onSnapshot(q => {
        if (q.metadata.fromCache) return;
        let ch = false; const seen = {};
        for (const x of q.docs) {
          seen[x.id] = 1; const v = x.data(), k = L + '/' + x.id;
          if (S.gone[k]) { if (first) push('lists/' + k, null); continue; }
          if (!S[L][x.id] || (v.at || 0) > (S[L][x.id].at || 0)) { S[L][x.id] = clean(v); ch = true; }
        }
        if (first) { for (const id in S[L]) if (!seen[id]) push('lists/' + L + '/' + id, clean(S[L][id])); }
        else for (const c of q.docChanges()) if (c.type === 'removed' && S[L][c.doc.id]) { delete S[L][c.doc.id]; ch = true; }
        first = false; if (ch) { local(); emit(); }
      }, () => { });
    }
  }
  return {
    get s() { return S; }, get status() { return db ? status : 'local'; },
    on: f => { subs.add(f); }, connect,
    main(patch) { Object.assign(S.main, patch, { at: Date.now() }); if (!db) Object.assign(dirty, patch, { at: S.main.at }); local(); push('main', clean(S.main)); emit(); },
    put(L, id, v) { S[L][id] = Object.assign({}, v, { at: S.gone[L + '/' + id] ? Date.now() : v.at || Date.now() }); delete S.gone[L + '/' + id]; local(); push('lists/' + L + '/' + id, clean(S[L][id])); emit(); },
    del(L, id) { const old = S[L][id]; delete S[L][id]; S.gone[L + '/' + id] = Date.now(); local(); push('lists/' + L + '/' + id, null); emit(); return old; },
    dump: () => JSON.stringify(S, null, 1),
    restore(txt) {
      const o = JSON.parse(txt); if (!o || typeof o !== 'object' || !o.main || !o.sessions) throw new Error('format');
      const b = blank(); S.main = upgrade(Object.assign(b.main, clean(o.main), { at: Date.now() })); push('main', clean(S.main));
      for (const L of LISTS) for (const id in o[L] || {}) { if (!/^[\w.~:@+-]{1,100}$/.test(id)) continue; S[L][id] = clean(o[L][id]); delete S.gone[L + '/' + id]; push('lists/' + L + '/' + id, S[L][id]); }
      local(); emit();
    },
    wipe() { for (const L of LISTS) for (const id in S[L]) push('lists/' + L + '/' + id, null); const g = S.gone, n = Date.now(); for (const L of LISTS) for (const id in S[L]) g[L + '/' + id] = n; S = blank(); S.gone = g; S.main.at = n; local(); push('main', clean(S.main)); emit(); },
    /* used by the Google account on the website: newest version of each entry wins, and a deletion beats anything older than it */
    pack: () => JSON.stringify(S), ping: emit,
    merge(r, first) {
      if (!r || typeof r !== 'object' || !r.main) return; const b = blank();
      if ((first && r.main.ready) || (r.main.at || 0) > (S.main.at || 0)) S.main = upgrade(Object.assign(b.main, clean(r.main)));
      for (const k in r.gone || {}) S.gone[k] = Math.max(S.gone[k] || 0, +r.gone[k] || 0);
      for (const L of LISTS) { for (const id in r[L] || {}) { const v = r[L][id]; if (v && /^[\w.~:@+-]{1,100}$/.test(id) && (!S[L][id] || (v.at || 0) > (S[L][id].at || 0))) S[L][id] = clean(v); } for (const id in S[L]) if ((S.gone[L + '/' + id] || 0) >= (S[L][id].at || 0) && S.gone[L + '/' + id]) delete S[L][id]; }
      local(); emit();
    },
    /* someone else signed in on this device: put the previous person's copy aside, never mix two people */
    swap(id) { try { localStorage.setItem(KEY + '.' + id, JSON.stringify(S)); } catch (e) { } S = blank(); local(); }
  };
})();
