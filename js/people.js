/* Several people on one device, website only. Each person has their own copy of everything (schedule, journal, look,
   Google link); only the person in use sits in the usual places, the others are put aside under their own names.
   A PIN is a lock against a housemate opening the wrong journal, not real security: the data is on this device. */
const PEOPLE = (() => {
  const on = HOSTED, K = 'flowstate.people', MOVE = ['flowstate.v1', 'flowstate.google', 'flowstate.google.owner'], LS = localStorage;
  const rd = k => { try { return JSON.parse(LS.getItem(k) || 'null'); } catch (e) { return null; } }, wr = v => { try { LS.setItem(K, JSON.stringify(v)); } catch (e) { } };
  const nid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), slot = (id, k) => 'flowstate.p.' + id + '.' + k;
  let P = on ? rd(K) : null;
  if (on && (!P || !Array.isArray(P.list) || !P.list.some(x => x.id === P.cur))) { const id = nid(); P = { cur: id, list: [{ id, name: '', at: Date.now() }] }; wr(P); }
  const me = () => P && P.list.find(x => x.id === P.cur);
  const move = (id, out) => { for (const k of MOVE) { const a = out ? k : slot(id, k), b = out ? slot(id, k) : k, v = LS.getItem(a); try { v == null ? LS.removeItem(b) : LS.setItem(b, v); } catch (e) { } } };
  function go(id, keep) {
    if (!P || id === P.cur || !P.list.some(x => x.id === id)) return; move(P.cur, true); move(id, false); P.cur = id; wr(P);
    try { if (!keep) sessionStorage.removeItem('flowstate.token'); sessionStorage.setItem('flowstate.picked', '1'); } catch (e) { } location.reload();
  }
  /* People are kept by their Gmail: signing in with a Google account opens that person's own space, making one the first time.
     Returns true when the page is about to reload into another person. */
  function google(u) {
    if (!P) return false; const add = (() => { try { const v = sessionStorage.getItem('flowstate.addnew'); sessionStorage.removeItem('flowstate.addnew'); return !!v; } catch (e) { return false; } })(), mine = me(), hit = P.list.find(x => x.sub === u.sub), nm = u.given_name || (u.name || '').split(' ')[0] || (u.email || '').split('@')[0];
    if (hit && hit.id !== P.cur) { go(hit.id, true); return true; }
    if (hit) { hit.email = u.email || hit.email; if (!hit.name) hit.name = nm; wr(P); return false; }
    if (!add && mine && !mine.sub) { Object.assign(mine, { sub: u.sub, email: u.email || '' }); if (!mine.name) mine.name = nm; wr(P); return false; }
    const id = nid(); P.list.push({ id, name: nm, sub: u.sub, email: u.email || '', at: Date.now() }); wr(P); try { LS.setItem(slot(id, 'flowstate.v1'), JSON.stringify({ main: { name: nm, lang: (rd('flowstate.v1') || { main: {} }).main.lang || '' } })); } catch (e) { } go(id, true); return true;
  }
  async function hash(pin, salt) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin)); return Array.from(new Uint8Array(d), b => b.toString(16).padStart(2, '0')).join(''); }
  return {
    on, get list() { return P ? P.list : []; }, get cur() { return P ? P.cur : ''; }, get me() { return me(); },
    get picked() { try { return !!sessionStorage.getItem('flowstate.picked'); } catch (e) { return true; } }, pick() { try { sessionStorage.setItem('flowstate.picked', '1'); } catch (e) { } },
    /* the name shown in the list follows the name the person gave the app */
    name(n) { const m = me(); if (m && n && m.name !== n) { m.name = n; wr(P); } },
    go, google, addGoogle() { try { sessionStorage.setItem('flowstate.addnew', '1'); } catch (e) { } }, async add(name, lang, pin) { const id = nid(), x = { id, name, at: Date.now() }; if (pin) { const k = Math.random().toString(36).slice(2, 10); x.pin = { s: k, h: await hash(pin, k) }; } P.list.push(x); wr(P); try { LS.setItem(slot(id, 'flowstate.v1'), JSON.stringify({ main: { name, lang: lang || '' } })); } catch (e) { } go(id); },
    remove(id) { if (!P || id === P.cur) return; for (const k of MOVE) LS.removeItem(slot(id, k)); P.list = P.list.filter(x => x.id !== id); wr(P); },
    async lock(pin) { const m = me(); if (!m) return; if (!pin) delete m.pin; else { const s = Math.random().toString(36).slice(2, 10); m.pin = { s, h: await hash(pin, s) }; } wr(P); },
    async open(id, pin) { const x = P.list.find(p => p.id === id); return !!x && (!x.pin || (await hash(pin, x.pin.s)) === x.pin.h); }
  };
})();
