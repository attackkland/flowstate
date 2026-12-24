/* Language, themes, and live or still views of the body. One WebGL context draws them all in turn. */
/* true on a normal website: no Claude account, so no AI guide, no calendar reading, and data stays in this browser */
const HOSTED = !window.claude && !/claude/.test(location.hostname);
const LANG = { get k() { return STORE.s.main.lang || (/^vi/i.test(navigator.language) || /Ho_Chi_Minh|Saigon/.test(Intl.DateTimeFormat().resolvedOptions().timeZone) ? 'vi' : 'en'); } };
const t = (vi, en) => LANG.k === 'vi' ? vi : en, tx = p => p ? p[LANG.k === 'vi' ? 0 : 1] : '';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const THEMES = {
  than: { n: ['Than chì', 'Charcoal'], sw: ['#0a0b0c', '#d93440'], dark: 1, top: '#565a60', bot: '#34383d', st: { key: [1, .95, .89], keyI: 2.7, fill: [.66, .70, .78], fillI: .50, rim: [1, .92, .88], rimI: 2.4, floor: '#1e2124', mat: '#43474d', prop: '#8d8378', wall: '#34383d', accent: '#d93440' } },
  giay: { n: ['Trắng giấy', 'Paper'], sw: ['#ffffff', '#c2262f'], top: '#8d949b', bot: '#4b5157', st: { key: [1, .97, .93], keyI: 2.7, fill: [.88, .93, 1], fillI: 1.0, rim: [1, 1, 1], rimI: .8, floor: '#ffffff', floorA: .0, mat: '#d3d7da', prop: '#b9a88f', wall: '#eceef0', accent: '#c2262f' } },
  bien: { n: ['Biển sớm', 'Early sea'], sw: ['#c7e1ee', '#7a1a32'], top: '#d9dad4', bot: '#6d1a2f', st: { key: [1, .97, .9], keyI: 2.6, fill: [.74, .88, 1], fillI: .95, rim: [1, 1, 1], rimI: .9, floor: '#c7e1ee', floorA: .0, mat: '#7a1a32', prop: '#e9e2d4', wall: '#e9f4f9', accent: '#7a1a32' } },
  reu: { n: ['Rêu', 'Moss'], sw: ['#17211b', '#c3d27a'], dark: 1, top: '#98a288', bot: '#3f5143', st: { key: [1, .96, .86], keyI: 3.2, fill: [.58, .68, .60], fillI: .55, rim: [.92, 1, .78], rimI: 2.0, floor: '#26332b', mat: '#4b6150', prop: '#b4a27f', wall: '#34443a', accent: '#c3d27a' } },
  hoang: { n: ['Hoàng hôn', 'Dusk'], sw: ['#2a1823', '#f2a071'], dark: 1, top: '#b98877', bot: '#51303f', st: { key: [1, .88, .76], keyI: 3.2, fill: [.68, .55, .72], fillI: .58, rim: [1, .72, .55], rimI: 2.2, floor: '#3b2331', mat: '#6a3d4d', prop: '#c9a58a', wall: '#4a2c3b', accent: '#f2a071' } }
};
/* what the athlete wears until you choose, the same as in the photos: charcoal T-shirt, black training pants */
const OUTFIT = { top: '#3b3a40', bot: '#191a1c' };
const NIGHT = { st: { key: [1, .80, .58], keyI: 2.3, fill: [.62, .60, .72], fillI: .34, rim: [.66, .78, 1], rimI: 1.7, floor: '#1e2124', floorA: 0, mat: '#3a3f46', prop: '#b7a48c', wall: '#5a4c40', accent: '#f0b489' } };
const THEME = { room(on) { if (!on) return this.apply(); FIG.setTheme(NIGHT.st);  }, cinema: false, /* the practice is always shown dark, like a film, whatever the theme */
  get k() { return THEMES[STORE.s.main.theme] ? STORE.s.main.theme : 'than'; }, apply() { const T = THEMES[this.k], k = this.cinema && !T.dark ? 'than' : this.k, l = STORE.s.main.look || {}; document.documentElement.dataset.look = k; document.documentElement.lang = LANG.k; FIG.setTheme(Object.assign({ floorA: .9 }, THEMES[k].st)); FIG.setLook({ body: 'm' + ((l.body || 'm1')[1] || 1), skin: l.skin || 's0', hair: !l.hair || l.hair === 'bun' ? 'side' : l.hair, hairc: l.hairc || '#171312', leg: l.leg || 'long', slv: l.slv || 'top', top: l.top || OUTFIT.top, bot: l.bot || OUTFIT.bot }); } };

const BREATH = (() => {
  const ease = x => .5 - .5 * Math.cos(Math.PI * x), of = bl => [bl * .4, 0, bl * .6, 0];
  const at = (p, s) => { const T = p[0] + p[1] + p[2] + p[3]; let n = Math.floor(s / T); s = ((s % T) + T) % T; if (s < p[0]) return { k: 'in', v: ease(s / p[0]), n }; s -= p[0]; if (s < p[1]) return { k: 'hold', v: 1, n }; s -= p[1]; if (s < p[2]) return { k: 'out', v: 1 - ease(s / p[2]), n }; return { k: 'rest', v: 0, n }; };
  return { at, of, len: p => p[0] + p[1] + p[2] + p[3], ease };
})();

const STAGE = (() => {
  const live = new Set(), still = matchMedia('(prefers-reduced-motion:reduce)'); let cache = {};
  function rig(id, side) { const m = POSE[id], key = id + (side || ''); if (cache[key]) return cache[key]; const f = !!(m.s && side && side !== m.s); return cache[key] = { m, f, A: f ? FIG.mirror(m.A) : m.A, B: f ? FIG.mirror(m.B) : m.B, yaw: f ? 180 - m.yaw : m.yaw, el: m.el || 12, box: m.box, fits: {} }; }
  /* with the television on, the camera stands where both the body and the screen are in view. Postures that need a look from the front get that first; watch asks for the second view. */
  const cam = (r, asp, pad, room, watch) => { const tv = room && FIG.tv && (watch || FIG.tvFront(r.yaw) <= 40), k = FIG.look.body + asp.toFixed(2) + (pad || '') + (room ? 'r' : '') + (tv ? 't' : ''); if (tv) { const yaw = FIG.tvYaw(r.yaw); return r.fits[k] || (r.fits[k] = FIG.fit([r.A, r.B], Object.assign({}, r, { el: low(r.el), yaw }), asp, 1.06, FIG.tvPts(yaw))); } return r.fits[k] || (r.fits[k] = FIG.fit([r.A, r.B], room ? Object.assign({}, r, { el: low(r.el) }) : r, asp, pad)); }, low = e => Math.min(e, 5.5); /* in the room the eye sits low, so the city shows */
  /* the shape at this moment: settling in, moving with the breath, and never frozen */
  const tw = r => { const k = FIG.look.body; r.mo = r.mo || {}; return r.mo[k] || (r.mo[k] = r.A === r.B ? () => r.j0 && r.j0.k === k ? r.j0.j : (r.j0 = { k, j: FIG.solve(r.A) }).j : FIG.tween(r.A, r.B)); };
  function pose(r, b, s) { const m = r.m; let x = 1; if (m.kind === 'flow') x = m.out ? 1 - b.v : b.v; else { const i = Math.min(1, s / 12); x = i * i * (3 - 2 * i) * (.94 + .06 * (1 - b.v)); } const j = tw(r)(x); return still.matches ? j : FIG.alive(j, s, b.v, m.still || m.id === 'rest' ? .35 : 1); }
  /* eyes: closed when resting, soft when still, and a blink now and then */
  const REST = { rest: 1, wall: 1, rbfly: 1, schild: 1, child: 1, twist: .9, sit: .78, puppy: 1 }, eyes = (id, t, moving) => { const n = Math.floor(t / 4.1), at = n * 4.1 + 1.2 + (Math.sin(n * 12.9898) * .5 + .5) * 2.2, d = Math.abs(t - at), bl = d < .11 ? 1 - d / .11 : 0; return Math.max(moving ? .22 : REST[id] || .24, bl); };
  /* sharpness gives way before smoothness does: a slow phone draws fewer pixels */
  const q = { k: 1, ms: 0, n: 0, lock: false }; function pace(ms) { if (q.lock) return; q.ms = q.n++ ? q.ms * .9 + ms * .1 : ms; if (q.n > 24 && q.ms > 26 && q.k > .75) { q.k = Math.max(.75, q.k * .88); q.n = 0; } }
  function size(c) { const d = Math.min(devicePixelRatio || 1, 2) * (c.dataset.fig ? 1 : q.k), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (w && h && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; } return w && h; }
  const top = () => document.querySelector('#player[open]') || document.querySelector('#sheet[open]') || null; let last = 0;
  let ready = false; const has = () => !!BODY.f, get = n => new Promise(ok => { const s = document.createElement('script'); s.src = 'js/' + n + '.js'; s.onload = () => ok(true); s.onerror = () => ok(false); document.head.append(s); });
  /* words first, then the body, then the room; a dropped connection is tried again */
  async function bring(n) { for (let i = 0; i < 6; i++) { if (await get(n)) return true; await new Promise(r => setTimeout(r, 1500 * (i + 1))); } return false; }
  const first = f => document.readyState === 'loading' ? addEventListener('DOMContentLoaded', f) : f(); first(() => requestAnimationFrame(() => setTimeout(async () => { FIG.fabLoad(); if (!has()) await bring('body'); if (!has()) return; ready = true; dispatchEvent(new Event('body')); if (typeof ROOM === 'undefined') await bring('room'); FIG.roomLoad(); if (HOSTED && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { }); }, 30)));
  let fast = !matchMedia('(pointer:coarse)').matches, gap = fast ? 16 : 33; /* a phone starts at thirty: steady beats fast */
  function loop(now) { requestAnimationFrame(loop); if (!ready || document.hidden || now - last < (fast ? 14 : 30)) return; /* sixty pictures a second only while the screen really keeps up with them; the first time it falls behind, thirty for the rest of the visit, which is also cooler in the hand */ if (live.size && now - last < 400) { gap += (now - last - gap) * .08; if (fast && gap > 21) { fast = false; gap = 33; } } last = now; for (const s of live) { if (!s.c.isConnected) { live.delete(s); continue; } if (s.modal !== top()) continue; const r = s.c.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || !size(s.c)) continue; const a = performance.now(); s.frame(now); pace(!fast && gap > 45 ? 30 : performance.now() - a); /* still behind at thirty: draw fewer pixels */ } }
  function drag(c, s) {
    let x = null, moved = 0; const X = e => c.closest('.turned') ? e.clientY : e.clientX; c.addEventListener('pointerdown', e => { x = X(e); moved = 0; c.setPointerCapture(e.pointerId); }); c.addEventListener('pointermove', e => { if (x == null) return; moved += Math.abs(X(e) - x); if (moved > 8) s.turn += (x - X(e)) * .5; x = X(e); });
    for (const k of ['pointerup', 'pointercancel']) c.addEventListener(k, e => { if (k === 'pointerup' && x != null && moved <= 8 && s.tap) s.tap(e); x = null; });
    c.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); s.turn += e.key === 'ArrowLeft' ? -15 : 15; } });
  }
  function show(c, id, o = {}) {
    if (!FIG.ok) { const p = document.createElement('p'); p.className = 'no3d'; p.textContent = t('Trình duyệt này không vẽ được người mẫu 3D. Bạn làm theo lời dẫn nhé.', 'This browser cannot draw the 3D body. Follow the words instead.'); c.replaceWith(p); return {}; }
    const s = { c, turn: 0, modal: c.closest('dialog'), r: rig(id, o.side), pat: o.pat || BREATH.of(STORE.s.main.bl) };
    s.frame = now => { const u = still.matches ? 20 : now / 1000, b = still.matches ? { v: s.r.m.out ? 0 : 1 } : BREATH.at(s.pat, u), room = o.room && FIG.room, k = cam(s.r, c.width / c.height, o.pad, room); THEME.apply(); if (room) THEME.room(1); FIG.draw(c, pose(s.r, b, 20 + (u % 6000)), Object.assign({}, k, { yaw: k.yaw + s.turn }, o.cam), { matBox: s.r.box, breath: b.v, eyes: eyes(id, u), room }); };
    if (!o.fixed) { c.tabIndex = 0; drag(c, s); } c.setAttribute('role', 'img'); c.setAttribute('aria-label', tx(WORDS[id].n) + (o.fixed ? '' : t('. Vuốt ngang để xoay.', '. Swipe sideways to turn.'))); live.add(s); if (ready && size(c)) s.frame(performance.now()); return s;
  }
  const wait = []; let busy = false; const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); wait.push(e.target); pump(); } }, { rootMargin: '300px' });
  function pump() { if (busy) return; busy = true; requestAnimationFrame(function f() { const a = performance.now(); while (wait.length && performance.now() - a < 14) thumb(wait.shift()); if (wait.length) requestAnimationFrame(f); else busy = false; }); }
  function thumb(c) { if (!has() || !c.isConnected || !size(c)) return; const r = rig(c.dataset.fig, ''); const room = c.dataset.room && FIG.room; THEME.apply(); if (room) THEME.room(1); FIG.draw(c, r.B, cam(r, c.width / c.height, room ? 1.12 : 1.04, room), { matBox: r.box, eyes: REST[c.dataset.fig], room }); c.dataset.drawn = 1; }
  requestAnimationFrame(loop);
  return { q, show, scan: root => root.querySelectorAll('canvas[data-fig]:not([data-drawn])').forEach(c => io.observe(c)), rig, cam, low, pose, eyes, live, size, drag, still };
})();
