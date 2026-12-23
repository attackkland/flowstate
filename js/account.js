/* Optional Google account for the website. There is no server: the data is one hidden file in the person's own Google Drive
   (the app-only folder), so the app cannot see any other file. Inside Claude the Claude account does this job instead. */
const ACCOUNT = (() => {
  const on = HOSTED && /\.apps\.googleusercontent\.com$/.test(GOOGLE_CLIENT_ID), KEY = 'flowstate.google', TOK = 'flowstate.token', STATE = 'flowstate.oauth';
  const SCOPE = 'openid email profile https://www.googleapis.com/auth/drive.appdata', API = 'https://www.googleapis.com/';
  const get = (s, k) => { try { return JSON.parse(s.getItem(k) || 'null'); } catch (e) { return null; } }, set = (s, k, v) => { try { v == null ? s.removeItem(k) : s.setItem(k, JSON.stringify(v)); } catch (e) { } };
  let who = on ? get(localStorage, KEY) : null, state = who ? 'wait' : 'out', busy = null, again = false, timer = 0, sent = '';
  const keep = p => { who = Object.assign({}, who, p); set(localStorage, KEY, who); }, token = () => { const x = get(sessionStorage, TOK); return x && x.exp > Date.now() + 30000 ? x.v : ''; };
  const home = () => location.origin + location.pathname.replace(/index\.html$/, '');
  function go(silent, other) {
    const s = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); set(localStorage, STATE, { s, at: Date.now(), hash: /^#\w*$/.test(location.hash) ? location.hash : '', silent: !!silent });
    const q = new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, redirect_uri: home(), response_type: 'token', scope: SCOPE, state: s, include_granted_scopes: 'true' }); if (silent) q.set('prompt', 'none'); else if (!who || other) q.set('prompt', 'select_account'); if (who && who.email && !other) q.set('login_hint', who.email);
    location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + q);
  }
  /* coming back from Google: the answer is in the address, so read it and clean the address before anything else runs */
  let note = '', fresh = false; (function back() {
    const q = new URLSearchParams(location.hash.slice(1)); if (!q.get('state') || !(q.get('access_token') || q.get('error'))) return;
    const w = get(localStorage, STATE); set(localStorage, STATE, null); history.replaceState(null, '', location.pathname + location.search + (w && w.hash || ''));
    if (!on || !w || w.s !== q.get('state') || Date.now() - w.at > 9e5) return;
    if (q.get('error')) { state = who ? 'again' : 'out'; if (!w.silent) note = 'no'; return; }
    if (!/drive\.appdata/.test(q.get('scope') || '')) { note = 'scope'; return; }
    set(sessionStorage, TOK, { v: q.get('access_token'), exp: Date.now() + (+q.get('expires_in') || 3600) * 1000 }); fresh = true;
  })();
  /* the page came back after switching to the person this Google account belongs to: finish signing in there */
  if (on && !who && !fresh && token()) fresh = true;
  async function call(url, o = {}) {
    const r = await fetch(API + url, Object.assign({}, o, { headers: Object.assign({ Authorization: 'Bearer ' + token() }, o.headers) })); if (r.status === 401) { set(sessionStorage, TOK, null); throw new Error('auth'); } if (!r.ok) throw new Error('http ' + r.status); return r;
  }
  const find = async () => ((await (await call('drive/v3/files?spaces=appDataFolder&orderBy=modifiedTime%20desc&fields=files(id)&q=' + encodeURIComponent("name='flowstate.json' and trashed=false"))).json()).files || [])[0];
  async function upload(id, body) {
    if (id) return call('upload/drive/v3/files/' + id + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
    const b = 'flowstate' + Date.now(); return call('upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{"name":"flowstate.json","parents":["appDataFolder"]}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--` });
  }
  async function run() {
    let first = false;
    if (fresh) { const u = await (await call('oauth2/v3/userinfo')).json(); if (!u.sub) throw new Error('user'); if (typeof PEOPLE !== 'undefined' && PEOPLE.google(u)) return new Promise(() => { }); const old = localStorage.getItem(KEY + '.owner'); first = old !== u.sub; if (old && first) STORE.swap(old); localStorage.setItem(KEY + '.owner', u.sub); keep({ sub: u.sub, email: u.email || '', name: u.name || '', given: u.given_name || '' }); fresh = false; }
    const f = await find(), r = f ? await (await call('drive/v3/files/' + f.id + '?alt=media')).json().catch(() => null) : null; if (r) STORE.merge(r, first);
    const x = STORE.pack(); if (!r || JSON.stringify(r) !== x) await upload(f && f.id, x); sent = x; keep({ last: Date.now(), todo: false });
  }
  function sync() {
    if (!on || (!who && !fresh)) return Promise.resolve(); if (!token()) { state = 'wait'; return Promise.resolve(); } if (busy) { again = true; return busy; } state = 'busy'; STORE.ping();
    return busy = run().then(() => { state = 'ok'; }, e => { state = e.message === 'auth' ? 'again' : 'fail'; }).then(() => { busy = null; STORE.ping(); if (again) { again = false; return sync(); } });
  }
  STORE.on(() => { if (!who || busy || STORE.pack() === sent) return; if (!who.todo) keep({ todo: true }); clearTimeout(timer); timer = setTimeout(sync, 2500); });
  addEventListener('online', () => sync());
  return {
    on, get who() { return who; }, get state() { return state; }, get note() { const n = note; note = ''; return n; }, signIn: other => go(false, other), sync,
    /* once a day at most, quietly renew the one-hour pass; never in the middle of a practice */
    start(quiet) { if (!on) return; if (token()) return sync(); if (who && state !== 'again' && navigator.onLine && !quiet && (who.todo || Date.now() - (who.last || 0) > 432e5) && Date.now() - (who.tried || 0) > 36e5) { keep({ tried: Date.now() }); go(true); } },
    signOut() { clearTimeout(timer); who = null; state = 'out'; sent = ''; set(localStorage, KEY, null); set(sessionStorage, TOK, null); STORE.ping(); },
    async erase() { if (!who) return true; if (!token()) return false; try { const f = await find(); if (f) await call('drive/v3/files/' + f.id, { method: 'DELETE' }); sent = ''; return true; } catch (e) { return false; } }
  };
})();
