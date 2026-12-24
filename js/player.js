/* The practice itself. Each posture has four parts: moving in (shown and spoken), settling, staying for a number of breaths, leaving.
   Nothing counts down in seconds. Tap anywhere to pause. */
const ICON = { list: 'M4 4.500h7v7H4zM13.500 4.500H20v7h-6.500zM4 14h7v5.500H4zM13.500 14H20v5.500h-6.500z', me: 'M12 12.500a4 4 0 100-8 4 4 0 000 8zM4.500 20c.8-3.600 3.800-5.200 7.500-5.200s6.700 1.600 7.500 5.200', x: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', sound: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11', mute: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', today: 'M12 3.500a8.500 8.500 0 100 17 8.500 8.500 0 000-17zM12 8v4.500l3 1.800', week: 'M4 6.500h16v13H4zM4 10.500h16M8.500 4v4M15.500 4v4', coach: 'M4 5.500h16v10.500h-9l-4.500 3.500V16H4z', book: 'M5 4.500h11.500a2.500 2.500 0 012.500 2.500v12.500H7.500A2.500 2.500 0 015 17zM5 17a2.500 2.500 0 012.500-2.500H19', lock: 'M6.500 11h11v9h-11zM8.500 11V8a3.500 3.500 0 017 0v3', tv: 'M3.500 5h17v11h-17zM8.500 20h7M12 16v4', note: 'M9 18V5.500l10-2V16M9 18a2.800 2.800 0 11-5.600 0A2.800 2.800 0 019 18zM19 16a2.800 2.800 0 11-5.600 0 2.800 2.800 0 015.600 0z', noteoff: 'M9 18V5.500l10-2V16M9 18a2.800 2.800 0 11-5.600 0A2.800 2.800 0 019 18zM19 16a2.800 2.800 0 11-5.600 0 2.800 2.800 0 015.600 0zM3 3l18 18', cal: 'M4 6.500h16v13H4zM4 10.500h16M8.500 4v4M15.500 4v4M9 15l2 2 4-4' };
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;

const PLAYER = (() => {
  const dlg = document.getElementById('player'), $ = s => dlg.querySelector(s), RUN = 'flowstate.run2'; let P = null, timer = 0, lock = null, nap = 0;
  const st = () => P.s.steps[P.i], W = () => WORDS[st().id], bl = () => P.s.bl || 10;
  const state = () => P && !P.over ? { s: P.s, i: P.i, done: P.done, from: P.from, at: Date.now() } : null, keep = () => { try { const v = state(); v ? localStorage.setItem(RUN, JSON.stringify(v)) : localStorage.removeItem(RUN); } catch (e) { } };
  const saved = () => { try { const r = JSON.parse(localStorage.getItem(RUN)); return r && r.s.steps.every(x => POSE[x.id]) && Date.now() - r.at < 3 * 36e5 && r.i > 0 ? r : null; } catch (e) { return null; } };
  const side = s => s.side === 'R' ? t('bên phải', 'right side') : s.side === 'L' ? t('bên trái', 'left side') : '';
  const week = () => { const d = new Date(), j = new Date(d.getFullYear(), 0, 1); return ETHICS[Math.floor(((d - j) / 864e5 + j.getDay()) / 7) % ETHICS.length]; };
  const pat = s => s.pat === 'even' ? [bl() / 2, 0, bl() / 2, 0] : s.pat === 'long' ? [bl() * .36, 0, bl() * .64, 0] : BREATH.of(bl());

  /* before the first breath: what to have near, and where the phone goes */
  function prep() {
    const ids = P.s.steps.map(x => x.id), need = []; if (ids.some(i => POSE[i].a.prop)) need.push(t('gối ôm hoặc hai gối ngủ', 'a bolster or two bed pillows')); if (ids.includes('wall')) need.push(t('một khoảng tường trống', 'a clear bit of wall')); if (P.s.m !== 'w') need.push(t('khăn để đắp', 'a blanket'));
    return [t('Đặt máy ở chỗ nhìn được khi ngồi và nằm.', 'Put the screen where you can see it sitting and lying down.'), need.length ? t('Lấy sẵn: ', 'Have ready: ') + need.join(', ') + '.' : '', !STORE.s.main.sound && !STORE.s.main.voice ? t('Đang tắt chuông và lời dẫn. Nhìn màn hình khi cần đổi thế.', 'Bells and guidance are off. Look at the screen when it is time to change.') : AUDIO.canSpeak() ? t('Nhắm mắt được. Nghe chuông thì đổi thế.', 'Eyes closed is fine. The bell means change.') : t('Máy này chưa có giọng đọc tiếng Việt. Mỗi tiếng chuông là lúc đổi thế.', 'This device has no voice for this language. Each bell means a change.')].filter(Boolean);
  }
  const leaving = (prev, s) => prev && prev.k === 'pose' && !(prev.id === s.id) ? tx(WORDS[prev.id].out) : prev && prev.id === s.id && s.k === 'pose' && s.side ? t('Về giữa. Một hơi. Đổi bên.', 'Back to centre. One breath. Other side.') : prev && prev.k === 'rest' ? tx(WORDS.rest.out) : '';
  const naming = s => s.k === 'pose' ? tx(WORDS[s.id].n) + (s.side ? ', ' + side(s) : '') + '.' : '';
  /* every line a practice will say, in order: used to check whether a recorded voice covers it */
  function spoken(s, from = '') {
    const was = P; P = { s, i: 0, from, mean: GUIDE.meaning(s.steps) }; const L = prep(); s.steps.forEach((x, i) => { P.i = i; const pv = s.steps[i - 1], w = WORDS[x.id]; if (pv) L.push(leaving(pv, x), ...ENGINE.path(pv, x).say.map(tx), naming(x), x.k === 'pose' && pv.id !== x.id ? tx(w.in) : ''); const C = GUIDE.cues(P, x, ENGINE.staySecs(x, bl()), w); L.push(GUIDE.entry(x, w), ...C.map(c => c.x)); }); P = was; return [...new Set(L.filter(Boolean))];
  }
  /* shapes to travel through on the way in */
  function plan() {
    const s = st(), prev = P.i ? P.s.steps[P.i - 1] : null, r = STAGE.rig(s.id, s.side), pth = ENGINE.path(prev, s), prevR = prev && STAGE.rig(prev.id, prev.side);
    const { keys, part } = WAY(P.poseNow || (prevR ? prevR.B : r.A), prevR, r, pth.via); P.r = r; P.keys = keys; P.cam0 = P.camNow; P.mv = ENGINE.moveSecs(prev, s); P.say = prev ? pth.say.map(tx) : prep(); route(keys, part); P.stay = ENGINE.staySecs(s, bl()); if (P.mean == null) P.mean = GUIDE.meaning(P.s.steps); P.cues = GUIDE.cues(P, s, P.stay, W()); P.entry = GUIDE.entry(s, W()) || (P.cues[0] || {}).x || ''; P.set = s.k === 'pose' ? ENGINE.settle * bl() : 0; P.turn = 0; if (P.live) P.live.turn = 0;
P.outLine = leaving(prev, s);
  }
  /* each part of the way gets its own moment: the instruction comes, the body moves at a natural pace, then waits for you */
  function route(keys, part) {
    const n = keys.length - 1, go = []; for (let i = 0; i < n; i++) { const a = FIG.state(keys[i]), b = FIG.state(keys[i + 1]), d = FIG.apart(a, b); go.push(d < .02 ? .4 : Math.min(5.4, 2.3 + d * 1.5) + (FIG.steps(a, b) > 1 ? 1 : 0)); }
    const tail = P.r.m.still ? 3 : 1.2, wait = part.map((p, i) => part[i + 1] === p ? .1 : 1.1), need = go.reduce((a, v) => a + v, 0) + wait.reduce((a, v) => a + v, 0) + tail, k = P.mv < need ? P.mv / need : 1, rest = Math.max(0, P.mv - need) / (n || 1); let t = 0;
    P.way = go.map((g, i) => { const o = { t0: t + (i && part[i] === part[i - 1] ? 0 : .9 * k), d: g * k, part: part[i], f: null, a: keys[i], b: keys[i + 1] }; t = o.t0 + o.d + (part[i + 1] === part[i] ? .1 * k : .2 * k + rest); return o; });
  }
  const wayAt = u => { let i = 0; while (i < P.way.length - 1 && u >= P.way[i + 1].t0) i++; return P.way[i]; };
  function open(s, from) {
    AUDIO.wake(); AUDIO.cast(spoken(s, from && from.from)); AUDIO.still(.5); AUDIO.arc(1, .5); AUDIO.bed(); P = { s, i: 0, from: (from && from.from) || '', done: 0, ph: 'in', u: 0, on: true, last: performance.now(), said: -1 }; if (from) { P.i = Math.min(from.i, s.steps.length - 1); P.done = from.done || 0; }
    dlg.setAttribute('aria-label', t('Buổi tập', 'Practice'));
    /* like a film: the body, one line of subtitles, and controls that appear when you touch the screen */
    dlg.innerHTML = `<div class="pl" tabindex="-1"><h2 class="vh"></h2><div class="pl-fig"><div class="yth"></div><canvas></canvas></div><div class="veil"></div><div class="nxg" aria-hidden="true"></div><div class="nx" role="status"><canvas width="168" height="168" aria-hidden="true"></canvas><span><small></small><b></b></span></div><button class="ic mut" data-p="mute"></button><div class="pl-top"><button class="ic" data-p="quit" aria-label="${t('Dừng buổi tập', 'End practice')}">${icon('x')}</button><div class="bar" aria-hidden="true"><i></i></div><button class="ic" data-p="sound"></button></div>
      <div class="pl-low"><p class="cue" aria-live="polite"></p><div class="pl-ctl"><div><div class="from"></div><div class="row"><button class="ic big" data-p="back" aria-label="${t('Thế trước', 'Previous posture')}">${icon('back')}</button><button class="btn main" data-p="main"></button><button class="ic big" data-p="next" aria-label="${t('Thế tiếp', 'Next posture')}">${icon('next')}</button></div><button class="lnk" data-p="ease">${t('Hạ mức', 'Dial it down')}</button><p class="hint">${t('Màn hình sẽ tối dần. Chạm để hiện nút.', 'The screen will dim. Tap for controls.')}</p></div></div></div></div>`;
    if (!dlg.open) dlg.showModal(); document.documentElement.classList.add('in-practice'); THEME.cinema = true; THEME.apply(); bind(); P.hush = false; AUDIO.quiet(false); MUSIC.start($('.yth')); snd(); begin(); gate(); clearInterval(timer); timer = setInterval(tick, 100);
    try { navigator.wakeLock && navigator.wakeLock.request('screen').then(l => { lock = l; }, () => { }); } catch (e) { } $('.pl').focus({ preventScroll: true });
  }
  /* a practice is watched lying the phone on its side. Until it is turned, everything waits behind frosted glass.
     A phone with its rotation locked cannot turn by itself, so there is a button that turns the picture instead. */
  const tall = matchMedia('(orientation:portrait)');
  function gate() {
    if (!P || P.over) return; const up = tall.matches, x = $('.turn'); dlg.classList.toggle('turned', up && !!P.flip); if (!up) P.flip = false;
    if (up && !P.flip) {
      if (x) return; if (P.on) { P.waits = true; P.on = false; AUDIO.hush(); sound(); MUSIC.pause(); } const d = document.createElement('div'); d.className = 'turn'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', t('Xoay ngang máy', 'Turn your phone sideways'));
      d.innerHTML = `<button class="ic" data-p="quit" aria-label="${t('Thoát', 'Leave')}">${icon('x')}</button><div class="glass"><svg viewBox="0 0 240 240" aria-hidden="true"><defs><filter id="goo" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b"/><feColorMatrix in="b" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -9"/></filter><linearGradient id="lq" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#ffd9bd"/><stop offset="1" stop-color="#ff8f7a"/></linearGradient></defs>
        <g class="liquid" filter="url(#goo)" fill="url(#lq)"><path class="flow" d="M44 92A82 82 0 0 1 188 74" fill="none" stroke="url(#lq)" stroke-width="13" stroke-linecap="round" pathLength="100"/><path class="tip" d="M170 80L200 88L200 54" fill="none" stroke="url(#lq)" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>${[0, 1, 2].map(i => `<circle r="${10 - i * 2}"><animateMotion dur="2.6s" begin="${(i * .16).toFixed(2)}s" repeatCount="indefinite" calcMode="spline" keyTimes="0;1" keySplines=".6 0 .2 1" path="M44 92A82 82 0 0 1 192 80"/></circle>`).join('')}</g>
        <g class="ph"><rect x="86" y="78" width="68" height="124" rx="15"/><path d="M111 89h18"/></g></svg><h2>${t('Xoay ngang để vào hiệp', 'Turn sideways to begin')}</h2><p>${t('Căn phòng mở ra khi máy nằm ngang.', 'The room opens up when your phone lies on its side.')}</p><button class="gb" data-p="flip">${t('Máy khoá xoay? Xoay giúp mình', 'Rotation locked? Turn it for me')}</button></div>`;
      $('.pl').append(d);
    } else if (x) { x.classList.add('go'); setTimeout(() => x.remove(), 520); if (P.waits) { P.waits = false; if (!$('.ask')) { P.on = true; P.last = performance.now(); MUSIC.play(); if (P.ph === 'in' && P.u < 2) AUDIO.say(P.say); } paint(); } }
  }
  tall.addEventListener('change', gate);
  function snd() { const b = $('[data-p=sound]'), m = STORE.s.main, on = m.voice || m.sound || m.bed !== 'none' || m.yt; b.innerHTML = icon(on ? 'sound' : 'mute'); b.setAttribute('aria-label', t('Âm thanh và lời dẫn', 'Sound and guidance')); const u = $('.mut'); u.hidden = !MUSIC.live && m.bed === 'none'; u.innerHTML = icon(P.hush ? 'noteoff' : 'note'); u.setAttribute('aria-label', P.hush ? t('Bật nhạc', 'Music on') : t('Tắt nhạc', 'Music off')); u.setAttribute('aria-pressed', !!P.hush); }
  function begin() {
    P.ph = 'in'; P.u = 0; P.said = -1; P.k = ''; P.nx = 0; const pl = $('.pl'); if (pl) pl.classList.remove('peek', 'soon'); plan(); const s = st(), w = W(), head = P.s.steps.slice(0, P.i + 1);
    const same = P.i && P.s.steps[P.i - 1].id === s.id, called = naming(s);
    /* one line for each part of the way: leaving, each shape between, arriving */
    P.script = P.i ? [P.outLine, ...P.say, s.k !== 'pose' ? P.entry : same ? called : tx(w.in)] : P.say; P.call = same ? '' : called; P.sp = -1; if (P.i) AUDIO.bowl(.5); else AUDIO.say(P.say); try { P.i && navigator.vibrate && navigator.vibrate(25); } catch (e) { } paint(); keep();
  }
  function tick() {
    if (!P || P.over) return; const n = performance.now(), dt = (n - P.last) / 1000; P.last = n; if (!P.on) return; if (dt > 6) { toggle(); return; }
    P.u += dt; P.done += dt; P.age = (P.age || 0) + dt;
    if (P.ph === 'in' && P.i && P.sp < P.script.length - 1) { const k = part(); if (k > P.sp) { P.sp = k; AUDIO.say(k === P.script.length - 1 ? [P.call, P.script[k]] : P.script[k], k > 0); } }
    if (P.ph === 'in' && P.u >= P.mv) enter(); else if (P.ph === 'set' && P.u >= P.set) { P.ph = 'stay'; P.u = 0; P.said = -1; paint(); }
    else if (P.ph === 'stay') {
      const s = st(), C = P.cues; let i = P.said; while (i < C.length - 1 && C[i + 1].u <= P.u) i++; if (i !== P.said) { P.said = i; if (C[i].x && !(i === 0 && P.heard === C[i].x)) AUDIO.say(C[i].x, AUDIO.talking); P.heard = ''; cue(); if (C[i].k !== (C[i - 1] || {}).k) paint(); }
      const b = BREATH.at(pat(s), P.u); if (s.k === 'breath' && !s.quiet && b.k !== P.k) { P.k = b.k; if (b.k === 'in') AUDIO.air(1, pat(s)[0]); if (b.k === 'out') AUDIO.air(0, pat(s)[2]); }
      /* eyes closed: the next shape is announced before the change, the screen warms so the light reaches closed eyelids, and the card is there when you peek */
      const nx = P.s.steps[P.i + 1], left = P.stay - P.u; if (nx) { if (!P.nx && left <= Math.min(20, P.stay * .6)) { P.nx = 1; peek(nx); } if (P.nx === 1 && left <= Math.min(9, P.stay * .4)) { P.nx = 2; soon(nx); } }
      if (P.u >= P.stay) { go(1); return; }
    }
    sound(); settle();
    face();
  }
  /* the background follows the practice: full when you arrive, lower as you stay, gone in the long rest */
  function sound() { const [v, secs] = GUIDE.bed(P, st()); AUDIO.arc(v, secs); if (P.on) AUDIO.breath(BREATH.at(P.ph === 'stay' ? pat(st()) : BREATH.of(bl()), P.ph === 'stay' ? P.u : P.age || 0).v); }
  const nxName = n => n.k === 'pose' ? (n.id === st().id && n.side ? t('Đổi bên', 'Other side') + ', ' + tx(WORDS[n.id].n).toLowerCase() : tx(WORDS[n.id].n)) : WORDS[n.id] ? tx(WORDS[n.id].n) : t('Nằm yên và thở', 'Lie still and breathe');
  function nxDir(n) { try { const h1 = FIG.state(P.r.B).p[1]; if (n.k !== 'pose') return h1 > .3 ? -1 : 0; const h2 = FIG.state(STAGE.rig(n.id, n.side || '').A).p[1]; return h2 - h1 > .12 ? 1 : h2 - h1 < -.12 ? -1 : 0; } catch (e) { return 0; } }
  function peek(n) {
    const c = $('.nx'); if (!c) return; c.querySelector('small').textContent = t('Tiếp theo', 'Next'); c.querySelector('b').textContent = nxName(n); const cv = c.querySelector('canvas'); cv.hidden = n.k !== 'pose';
    if (n.k === 'pose') try { const r = STAGE.rig(n.id, n.side || ''), x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); FIG.draw(cv, r.B, STAGE.cam(r, 1, 1.08, false), { matBox: r.box, eyes: .2 }); } catch (e) { cv.hidden = true; }
    $('.pl').classList.add('peek');
  }
  function soon(n) {
    const d = nxDir(n); AUDIO.ahead(d); AUDIO.say(t('Chuẩn bị. Tiếp theo: ', 'Get ready. Next: ') + nxName(n) + '.', true); try { navigator.vibrate && navigator.vibrate([30, 120, 30]); } catch (e) { } $('.pl').classList.add('soon');
  }
  function enter() { const s = st(); if (!P.i) P.till = performance.now() + 1500; P.u = 0; P.ph = P.set ? 'set' : 'stay'; P.said = -1; if (!P.i) AUDIO.bowl(.8); P.heard = P.i && st().k !== 'pose' ? P.entry : ''; paint(); }
  function go(d) { const n = P.i + d; if (n >= P.s.steps.length) return finish(); if (d < 0 && P.ph !== 'in') { begin(); return; } P.i = Math.max(0, n); if (d < 0) { P.poseNow = P.camNow = null; } begin(); }
  function toggle() { P.on = !P.on; P.last = performance.now(); if (!P.on) { AUDIO.hush(); sound(); MUSIC.pause(); } else MUSIC.play(); paint(); keep(); }

  /* ---- drawing ---- */
  const E = x => x * x * (3 - 2 * x), mixCam = (a, b, k) => { const y = ((b.yaw - a.yaw + 540) % 360) - 180, l = (p, q) => p + (q - p) * k; return { yaw: a.yaw + y * k, el: l(a.el, b.el), dist: l(a.dist, b.dist), fov: a.fov, at: a.at.map((v, i) => l(v, b.at[i])) }; };
  function frame() {
    MUSIC.light(); const c = P.c, s = st(), asp = c.width / c.height, room = FIG.room, w0 = !P.i && !!FIG.tv, base = STAGE.cam(P.r, asp, 1.14, room, w0), cm = Object.assign({}, base, { yaw: base.yaw + P.live.turn }), b0 = BREATH.at(BREATH.of(bl()), P.age || 0); let q, cam = cm, b = b0;
    if (P.ph === 'in') {
      const w = wayAt(P.u); if (!w.f) w.f = FIG.tween(w.a, w.b); const nx = P.way[P.way.indexOf(w) + 1]; if (nx && !nx.f && P.u > w.t0 + w.d) nx.f = FIG.tween(nx.a, nx.b); const x = Math.min(1, Math.max(0, (P.u - w.t0) / w.d)); q = w.f(STAGE.still.matches ? 1 : x); if (!STAGE.still.matches) { /* the body arrives, gives a little, and comes back up: nothing with weight stops dead */ const a = P.u - w.t0 - w.d; w.far = w.far || Math.min(1, FIG.apart(FIG.state(w.a), FIG.state(w.b)) / .8); q = FIG.alive(q, P.age || 0, b0.v, 1, a > 0 ? .012 * w.far * Math.exp(-2.6 * a) * Math.sin(Math.min(Math.PI * 4, 4.2 * a)) : 0); } /* the camera goes along with the body and always holds both the shape it leaves and the one it goes to */
      const i = P.way.indexOf(w), e = E(Math.min(1, P.u / Math.max(2, P.mv * .8))), key = asp.toFixed(2) + FIG.look.body + room + !!FIG.tv, c0 = P.cam0 || base, yaw = c0.yaw + (((base.yaw - c0.yaw + 540) % 360) - 180) * e, el = c0.el + (base.el - c0.el) * e;
      if (!w.cam || w.ck !== key) { const s0 = n => { const k = n / (P.way.length || 1); return { yaw: c0.yaw + (((base.yaw - c0.yaw + 540) % 360) - 180) * k, el: room ? 5.5 : 12 }; }; P.way.forEach((v, n) => { v.ck = key; const s1 = s0(n + .6); v.cam = FIG.fit([v.a, v.b], s1, asp, FIG.tv ? 1.06 : 1.16, room && FIG.tv ? FIG.tvPts(s1.yaw) : null); }); }
      const prev = i ? P.way[i - 1].cam : P.cam0 || w.cam, f = E(Math.min(1, Math.max(0, (P.u - w.t0 + 1) / (w.d * .8 + 1)))), last = i === P.way.length - 1, to = last ? mixCam(w.cam, cm, E(Math.min(1, Math.max(0, (P.u - w.t0 - w.d * .35) / Math.max(1.5, w.d))))) : w.cam;
      cam = Object.assign(mixCam(prev, to, f), { yaw: yaw + P.live.turn, el, fov: base.fov });
    } else { b = STAGE.still.matches ? { v: .5 } : BREATH.at(pat(s), P.ph === 'set' ? P.u : P.u + P.set); q = STAGE.pose(P.r, STAGE.still.matches && P.r.m.kind === 'flow' ? { v: P.r.m.out ? 0 : 1 } : b, P.ph === 'set' ? P.u : P.u + P.set); P.settled = 1;
      /* shown from the front first; once you are in, the camera walks round so the screen comes into view */ if (room && FIG.tv && !w0 && FIG.tvFront(P.r.yaw) > 40) { const w = Object.assign({}, STAGE.cam(P.r, asp, 1.14, room, true)); w.yaw += P.live.turn; cam = mixCam(cm, w, STAGE.still.matches ? 1 : E(Math.min(1, Math.max(0, (P.u + (P.ph === 'set' ? 0 : P.set) - 12) / 10)))); } }
    P.poseNow = q; P.camNow = cam; if (MUSIC.live) MUSIC.place(room ? FIG.tvBox(cam, c.clientWidth, c.clientHeight) : null); THEME.apply(); if (room) THEME.room(1); FIG.draw(c, q, cam, { room, matBox: P.r.box && P.ph !== 'in' ? P.r.box : undefined, breath: b.v, ring: P.ph === 'in' ? null : b.v, eyes: STAGE.eyes(s.id, P.age || 0, P.ph === 'in') });
  }
  function bind() { P.c = $('canvas'); if (!FIG.ok) { P.c.remove(); return; } P.live = { c: P.c, turn: 0, modal: dlg, frame: () => P && !P.over && P.keys && !(P.shown && $('.turn:not(.go)')) && (frame(), P.shown = !!FIG.room), tap: touched }; FIG.mount(P.c); STAGE.drag(P.c, P.live); P.c.setAttribute('role', 'img'); P.c.setAttribute('aria-label', t('Người mẫu 3D. Chạm để hiện nút, vuốt ngang để xoay.', '3D body. Tap to show the controls, swipe sideways to turn.')); STAGE.live.add(P.live); }
  const part = () => { let k = 0; for (const w of P.way) if (P.u >= w.t0 - .9) k = w.part; return k; };
  /* ---- subtitles: one or two short lines at a time, gone soon after they are said ---- */
  const bits = {}, split = x => bits[x] || (bits[x] = (x.match(/[^.?!]+[.?!]*\s*/g) || [x]).reduce((o, p) => { const k = o.length - 1; if (k >= 0 && (o[k] + p).length <= 62) o[k] += p; else o.push(p); return o; }, []).map(p => p.trim()));
  function words() {
    if (P.soft && P.soft.i === P.i && P.age < P.soft.till) return [P.soft.x, 0]; if (P.ph === 'set') return [P.subX || '', 0];
    if (P.ph === 'stay') return [(P.cues[Math.max(0, P.said)] || {}).x || '', 0];
    if (!P.i) { const n = P.say.length; return [P.say[Math.min(n - 1, Math.floor(P.u / Math.max(1, P.mv) * n))], 0]; }
    const k = part(), x = P.script[k] || P.script.slice(0, k).reverse().find(Boolean) || P.entry; return [x, k === P.script.length - 1 && P.call && AUDIO.talk() ? AUDIO.secs(P.call) + .9 : 0];
  }
  function cue() {
    const c = $('.cue'), [x, wait] = words(), now = P.age || 0; if (x !== P.subX) { P.subX = x; P.subAt = now; P.subWait = wait; } if (!x) { c.classList.add('off'); return; }
    const heard = AUDIO.talk() > 0, L = heard ? split(x) : [x], all = AUDIO.secs(x) * 1.15 + .8; let u = now - P.subAt - P.subWait, i = 0; for (let n = 0; i < L.length - 1 && u > (n += AUDIO.secs(L[i]) * 1.15 + .4); i++);
    /* with the controls up, or while moving, the line stays; otherwise it leaves once it has been said and read */
    const gone = P.ph !== 'in' && P.on && P.calm && now - P.subAt - P.subWait > all + (heard ? 3 : 14); c.classList.toggle('off', gone || (u < 0 && P.calm)); const y = P.calm || heard && P.on ? L[i] : x; if (c.textContent !== y) c.textContent = y;
  }
  /* how dark: light enough to follow while you move, darker as you stay, almost black when you lie down */
  function dim() {
    const s = st(), k = (P.cues[P.said] || {}).k; let v = !P.calm ? .1 : P.ph === 'in' ? .22 : P.ph === 'set' ? .4 : s.k === 'rest' || s.k === 'nidra' ? (k === 'back' ? .72 : Math.min(.94, .5 + P.u / 60)) : k === 'hush' ? .68 : .52; if (!AUDIO.talk() && P.ph !== 'in') v *= .75; $('.veil').style.opacity = v.toFixed(2); $('.pl').style.setProperty('--lum', v > .65 ? .74 : 1);
  }
  function light(secs = 5) { P.calm = false; P.till = performance.now() + secs * 1000; $('.pl').classList.remove('calm'); dim(); cue(); }
  function rest() { P.calm = true; $('.pl').classList.add('calm'); dim(); cue(); }
  function touched(e) { if (!P || P.over || $('.ask,.turn')) return; if (e && MUSIC.hit(e)) { MUSIC.front(9); light(9); return; } P.calm ? light() : P.on && (P.i || P.ph !== 'in') ? rest() : 0; }
  /* the controls leave by themselves, except before you begin, when paused, or with a panel open */
  function settle() { if (!P.calm && P.on && (P.i || P.ph !== 'in') && performance.now() > (P.till || 0) && !$('.ask')) rest(); }
  function face() {
    cue(); dim(); const T = P.total || (P.total = ENGINE.time(P.s.steps, bl())), i = $('.bar i'); i.style.width = Math.min(100, 100 * (ENGINE.time(P.s.steps.slice(0, P.i), bl()) + (P.ph === 'in' ? 0 : P.mv) + (P.ph === 'stay' ? P.set : 0) + P.u) / T) + '%';
  }
  function paint() {
    const s = st(), w = W(); if (!P.on) light();
    const N = { arrive: t('Đến thảm', 'Arrive'), close: t('Khép lại', 'Close'), nidra: 'Yoga nidra', breath: t('Thở', 'Breath') }, name = N[s.k] || tx(w.n) + (s.side ? ', ' + side(s) : ''); if ($('h2').textContent !== name) $('h2').textContent = name; /* read by screen readers, not shown */
    $('[data-p=main]').textContent = !P.on ? t('Tiếp tục', 'Continue') : P.ph === 'in' ? P.i ? t('Vào thế rồi', 'I am in') : t('Bắt đầu', 'Start') : t('Tạm dừng', 'Pause');
    ask0(); $('[data-p=ease]').hidden = s.k !== 'pose'; $('.hint').hidden = P.i > 0 || P.ph !== 'in'; face();
  }

  /* one question at the door. Nobody has to answer it */
  function ask0() { const d = $('.from'), show = !P.i && P.ph === 'in'; if (!show) { d.innerHTML = ''; return; } const h = `<p>${t('Vào hiệp với tình trạng gì?', 'What state are you in?')}</p><div class="chips">${Object.entries(FROM).map(([k, f]) => `<button data-p="from" data-v="${k}" aria-pressed="${P.from === k}">${tx(f[0])}</button>`).join('')}</div>`; if (d.dataset.h !== h || !d.innerHTML) { d.innerHTML = h; d.dataset.h = h; } }

  /* ---- panels ---- */
  function ask(h) { P.on = false; AUDIO.hush(); sound(); paint(); const d = document.createElement('div'); d.className = 'ask'; d.innerHTML = h; $('.pl').append(d); STAGE.scan(d); const f = d.querySelector('button'); f && f.focus(); }
  function unask() { const d = $('.ask'); d && d.remove(); P.on = true; P.last = performance.now(); light(3); paint(); }
  const first = () => { let j = P.i; while (j > 0 && P.s.steps[j - 1].id === st().id && P.s.steps[j - 1].k === 'pose') j--; return j; };
  function replace(map) { P.mean = null; const j = first(), head = P.s.steps.slice(0, j), out = [], seen = {}; for (const s of P.s.steps.slice(j)) { if (s.k !== 'pose') { out.push(s); continue; } if (seen[s.id]) continue; seen[s.id] = 1; const id = map(s.id); if (!id) continue; const m = POSE[id]; m.s ? out.push({ k: 'pose', id, side: 'R', br: s.br }, { k: 'pose', id, side: 'L', br: s.br }) : out.push({ k: 'pose', id, side: '', br: s.br }); } P.s = Object.assign({}, P.s, { steps: head.concat(out) }); P.total = 0; P.i = Math.min(j, P.s.steps.length - 1); P.soft = 0; const d = $('.ask'); d && d.remove(); P.on = true; P.last = performance.now(); begin(); }
  const used = () => P.s.steps.map(s => s.id), A = {
    flip: () => { P.flip = true; gate(); },
    main: () => { if (!P.on) toggle(); else if (P.ph === 'in') { AUDIO.hush(); enter(); } else toggle(); }, next: () => go(1), back: () => go(-1),
    from: b => { P.from = P.from === b.dataset.v ? '' : b.dataset.v; const u = P.ph === 'stay' ? P.u : 0; P.cues = GUIDE.cues(P, st(), P.stay, W()); if (u) P.said = P.cues.filter(c => c.u <= u).length - 1; dlg.querySelectorAll('[data-p=from]').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === P.from)); keep(); },
    sound: () => { ask(`<h2>${t('Âm thanh', 'Sound')}</h2><div id="psnd"></div><button class="btn main" data-p="snd-ok">${t('Xong', 'Done')}</button>`); AUDIO.arc(1, 2); AUDIO.wire($('#psnd'), k => { if (k === 'talk') { P.cues = GUIDE.cues(P, st(), P.stay, W()); if (P.ph === 'stay') P.said = P.cues.filter(c => c.u <= P.u).length - 1; } }); },
    mute: () => { P.hush = !P.hush; MUSIC.mute(P.hush); AUDIO.quiet(P.hush); snd(); },
    'snd-ok': () => { unask(); if (MUSIC.stale) { MUSIC.start($('.yth')); MUSIC.mute(P.hush); } snd(); },
    ease: () => { const w = W(), o = ENGINE.swaps(st().id, APP.ctx(), used()).slice(0, 2); ask(`<h2>${t('Hạ mức', 'Dial it down')}</h2><p><b>${t('Cách làm', 'How')}.</b> ${esc(tx(w.easy))}</p><button class="btn main" data-p="softer">${t('Giữ thế, hạ mức', 'Same posture, less load')}</button>${o.map(i => `<button class="btn wash" data-p="to" data-id="${i}">${t('Đổi sang ', 'Change to ')}${esc(tx(WORDS[i].n))}</button>`).join('')}<button class="btn wash" data-p="hurt">${t('Có chỗ bị đau', 'Something hurts')}</button><button class="lnk" data-p="stay">${t('Ổn, tiếp tục', 'I am good, go on')}</button>`); },
    softer: () => { const x = t('Hạ mức: ', 'Dial down: ') + tx(W().easy).charAt(0).toLowerCase() + tx(W().easy).slice(1); P.soft = { i: P.i, x, till: (P.age || 0) + 16 }; unask(); AUDIO.say(x); }, to: b => { const was = st().id; replace(id => id === was ? b.dataset.id : id); }, stay: unask,
    hurt: () => { const d = $('.ask'), m = POSE[st().id]; d.remove(); ask(`<h2>${t('Ra khỏi thế thật chậm. Đau ở đâu?', 'Come out slowly. Where does it hurt?')}</h2><p>${t('Phần còn lại sẽ tránh chỗ đó. Đau nhói, sưng, kẹt khớp hoặc khớp bị khuỵu thì dừng hôm nay và đi khám.', 'The rest will avoid that place. Sharp pain, swelling, locking or a joint giving way: stop for today and have it checked.')}</p><div class="chips">${AREA_IDS.slice().sort((a, b) => ((m.sx[b] || 0) + (m.ar[b] || 0)) - ((m.sx[a] || 0) + (m.ar[a] || 0))).map(a => `<button data-p="spot" data-a="${a}">${esc(tx(AREAS[a]))}</button>`).join('')}</div><button class="btn" data-p="rest">${t('Chuyển sang nằm nghỉ', 'Go to final rest')}</button><button class="lnk" data-p="stay">${t('Hết rồi, tiếp tục', 'It has passed, go on')}</button>`); },
    spot: b => { const was = st().id; APP.mark(b.dataset.a, 'hurt'); const c = APP.ctx(), got = used(); replace(id => { if (id !== was && !ENGINE.blocked(id, c)) return id; const n = ENGINE.swaps(id, c, got).find(i => !POSE[i].sx[b.dataset.a]); if (n) got.push(n); return n || ''; }); },
    rest: () => { let i = P.s.steps.findIndex((s, k) => k >= P.i && s.k === 'rest'); const d = $('.ask'); d && d.remove(); P.on = true; P.last = performance.now(); if (i < 0) return finish(); P.i = i; begin(); },
    quit: () => { if (P.done < 40) return close(); ask(`<h2>${t('Dừng ở đây?', 'Stop here?')}</h2><p>${t('Dừng cũng được. Nằm yên một phút rồi hãy đứng dậy.', 'Fine. Lie still for a minute before you get up.')}</p><button class="btn main" data-p="rest">${t('Nằm nghỉ rồi kết thúc', 'Rest, then end')}</button><button class="btn wash" data-p="end">${t('Kết thúc luôn', 'End now')}</button><button class="lnk" data-p="stay">${t('Tiếp tục tập', 'Keep practising')}</button>`); },
    end: () => finish(), where: b => { P.rec.place = b.dataset.v; dlg.querySelectorAll('[data-p=where]').forEach(x => x.setAttribute('aria-pressed', x === b)); const h = $('.how'); h.hidden = P.rec.place === 'none'; if (h.hidden) P.rec.how = ''; h.querySelector('p').textContent = t('Ở đó thế nào?', 'What is it like there?'); APP.save(P.rec); said(); }, how: b => { P.rec.how = b.dataset.v; dlg.querySelectorAll('[data-p=how]').forEach(x => x.setAttribute('aria-pressed', x === b)); APP.save(P.rec); said(); }, done: () => { const n = $('#note'); P.rec.note = n ? n.value.trim().slice(0, 800) : ''; APP.save(P.rec); close(); }
  };
  const said = () => { const e = $('.echo'), x = APP.echo(P.rec); $('.more').hidden = !P.rec.how && P.rec.place !== 'none'; if (e.textContent !== x) { e.textContent = x; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; } };
  function finish() {
    P.over = true; FIG.mount(null); dlg.classList.remove('turned'); MUSIC.stop(); clearInterval(timer); try { localStorage.removeItem(RUN); } catch (e) { } const e = week(), ids = [...new Set(P.s.steps.slice(0, P.i + 1).filter(s => s.k === 'pose').map(s => s.id))];
    P.rec = { id: Date.now().toString(36), m: P.s.m, n: tx(METHODS[P.s.m].n), secs: Math.round(P.done), poses: ids, place: '', how: '', from: P.from, note: '', q: ETHICS.indexOf(e), last: P.s.last ? 1 : 0 }; APP.save(P.rec); AUDIO.bowl(.8); AUDIO.still(12); const late = new Date().getHours() >= 20 || new Date().getHours() < 4, C = (a, o) => `<div class="chips">${Object.entries(o).map(([v, n]) => `<button data-p="${a}" data-v="${v}" aria-pressed="false">${esc(tx(n))}</button>`).join('')}</div>`;
    try { lock && lock.release(); } catch (x) { } lock = null; clearTimeout(nap); nap = setTimeout(() => { const a = $('.after'); if (a && P && P.over && !P.rec.place) a.classList.add('nap'); }, 45000);
    const W7 = APP.won(P.rec), nx = late ? APP.next() : ''; P.rec.won = W7.k; APP.save(P.rec); setTimeout(() => AUDIO.won(), 900);
    /* reward first, then the question: the night fills in, one true thing about you, and what tomorrow holds */
    dlg.innerHTML = `<div class="after"><canvas class="fin" aria-hidden="true"></canvas><div><p class="big">${t('Buông được rồi.', 'You can let go now.')}</p><div class="nights win" aria-hidden="true">${W7.w.L.map(x => `<span class="${x.on || x.now ? 'on ' : ''}${x.now ? 'now' : ''}"><i></i></span>`).join('')}</div><p class="one">${esc(W7.x)}</p>
      <div class="feel"><p><b>${t('Chỗ nào rõ nhất lúc này?', 'What do you feel most right now?')}</b></p>${C('where', WHERE)}<div class="how" hidden><p></p>${C('how', HOW)}</div><p class="echo" aria-live="polite"></p><label class="f more" for="note" hidden>${esc(tx(e[3]))}<textarea id="note" maxlength="800" placeholder="${t('Một dòng cho bạn của đêm mai, hoặc bỏ trống', 'A line for tomorrow night’s you, or leave it')}"></textarea></label></div>${P.from === 'heavy' ? `<p class="soft">${t('Nằm yên mà cảm xúc kéo tới là bình thường. Nặng quá thì gọi cho một người bạn tin.', 'Emotion showing up when you go still is normal. If it is too heavy, call someone you trust.')}</p>` : ''}${nx ? `<p class="soft">${esc(nx)}</p>` : ''}<button class="btn main calm" data-p="done">${late ? t('Cất máy. Ngủ ngon', 'Phone down. Good night') + (STORE.s.main.name ? ', ' + esc(STORE.s.main.name.split(' ').pop()) : '') + '.' : t('Xong', 'Done')}</button></div></div>`; if (typeof SILK !== 'undefined') { const f = SILK.make($('.fin'), { load: 3, mask: l => l ? [1, .16, 1, .34, .74, 8, 9] : [1, .10, .72, .30, .88, 8, 9], at: l => l ? [.80, .5, 1.12] : [.60, .5, 1.12] }); setTimeout(() => f.to({ done: 1 }), 500); } $('.big').tabIndex = -1; $('.big').focus();
  }
  function close() { FIG.mount(null); clearInterval(timer); MUSIC.stop(); dlg.classList.remove('turned'); AUDIO.hush(); AUDIO.still(3); P = null; try { localStorage.removeItem(RUN); lock && lock.release(); } catch (e) { } lock = null; document.documentElement.classList.remove('in-practice'); THEME.cinema = false; dlg.close(); dlg.innerHTML = ''; APP.render(); }
  dlg.addEventListener('pointerdown', e => { const a = $('.after.nap'); if (a) { a.classList.remove('nap'); } }, true);
  dlg.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b && P && A[b.dataset.p]) { e.preventDefault(); A[b.dataset.p](b); if (b.dataset.p === 'mute') return; if (P && !P.over && !$('.ask')) light(b.dataset.p === 'main' && P.on ? 1.5 : 5); return; } if (P && !P.over && e.target.tagName !== 'CANVAS' && !e.target.closest('.ask,.turn,.yt,button,.pl-ctl')) touched(); });
  /* keyboard and screen reader: reaching a control brings it back */
  dlg.addEventListener('focusin', e => { if (P && !P.over && P.calm && e.target.closest('.pl-top,.pl-ctl')) light(8); });
  dlg.addEventListener('cancel', e => { e.preventDefault(); if (!P || P.over) return; $('.ask') ? unask() : A.quit(); });
  dlg.addEventListener('keydown', e => { if (!P || P.over || $('.ask,.turn')) return; if ((e.key === ' ' || e.key === 'Enter') && e.target.tagName !== 'BUTTON') { e.preventDefault(); toggle(); light(P.on ? 1.5 : 5); } if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); });
  addEventListener('pagehide', keep);
  return { open, saved, state, week, spoken, clear: () => { try { localStorage.removeItem(RUN); } catch (e) { } }, get busy() { return !!P; }, _: () => P };
})();
