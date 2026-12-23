/* Everything you hear. Three layers that know about each other:
   the bed (water, sea, rain, night, a low drone, or nothing), the bells, and the voice.
   The bed steps back when someone speaks and almost disappears in the long silences. */
const BEDS = {
  stream: ['Suối', 'Stream'], sea: ['Sóng', 'Sea'], rain: ['Mưa', 'Rain'], night: ['Đêm', 'Night'], warm: ['Tông trầm', 'Low tone'], none: ['Im lặng', 'Silence']
};
const AUDIO = (() => {
  let ac, tts = null, asked = false, vi = null, G = null, cur = null, seq = 0, timer = 0, arcV = 1;
  const buf = {}, M = () => STORE.s.main, ok = () => ac && ac.state === 'running', vol = v => 2 * Math.pow(Math.max(0, Math.min(1, v)), 1.7);
  function wake() {
    try {
      if (!ac) {
        /* on an iPhone this lets the sound play with the silent switch on, as a guided practice should */
        try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
        ac = new (window.AudioContext || window.webkitAudioContext)(); const g = v => { const n = ac.createGain(); n.gain.value = v; return n; };
        G = { arc: g(0), duck: g(1), vol: g(vol(M().bv)), wave: g(1), bell: g(1), out: ac.createDynamicsCompressor() };
        G.out.threshold.value = -10; G.out.ratio.value = 8; G.wave.connect(G.arc).connect(G.duck).connect(G.vol).connect(G.out).connect(ac.destination); G.bell.connect(G.out);
        ac.onstatechange = () => { if (ac.state === 'interrupted') setTimeout(() => ac.resume().catch(() => { }), 400); };
      } if (ac.state !== 'running') ac.resume().catch(() => { });
    } catch (e) { }
    if (!asked) { asked = true; try { speechSynthesis && speechSynthesis.getVoices(); } catch (e) { } try { window.claude && claude.use && claude.use('tts').then(async x => { tts = x; if (x && x.languages) { const l = await x.languages().catch(() => null); vi = l ? l.includes('vi') : null; } }, () => { }); } catch (e) { } }
  }
  const to = (p, v, secs) => { const n = ac.currentTime; p.cancelScheduledValues(n); p.setTargetAtTime(v, n, Math.max(.02, secs / 3)); };

  /* ---- the bed ---- */
  const load = k => buf[k] || (buf[k] = fetch('sound/' + k + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((y, n) => ac.decodeAudioData(b, y, n))).catch(e => { delete buf[k]; throw e; }));
  /* a recording never loops on a hard edge: each pass fades in over the end of the one before */
  function passes(b, layer) {
    const X = 6, n0 = ac.currentTime + .05; let next = n0, off = Math.random() * Math.max(0, b.duration - 4 * X);
    const one = () => { const s = ac.createBufferSource(), g = ac.createGain(), d = b.duration - off, f = next === n0 ? .05 : X; s.buffer = b; g.gain.setValueAtTime(0, next); g.gain.setValueCurveAtTime(Float32Array.from({ length: 33 }, (_, i) => Math.sin(i / 32 * Math.PI / 2)), next, f); g.gain.setValueCurveAtTime(Float32Array.from({ length: 33 }, (_, i) => Math.cos(i / 32 * Math.PI / 2)), next + d - X, X - .01); s.connect(g).connect(layer.g); s.start(next, off); s.stop(next + d); layer.src.push(s); s.onended = () => { layer.src = layer.src.filter(x => x !== s); }; next += d - X; off = 0; };
    one(); layer.more = () => { if (next < ac.currentTime + 4) one(); };
  }
  /* a soft low drone. A is 440 or 432; that is a matter of taste, and the app says so */
  function drone(layer) {
    const A = M().tune === 432 ? 432 : 440, f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 950; f.Q.value = .2; f.connect(layer.g);
    [[.25, .085, 0], [.375, .05, -.3], [.5, .085, .35], [.5, .06, -.5], [.75, .04, .6], [1, .03, -.7], [1.5, .012, .2]].forEach(([r, v, pan], i) => {
      const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), d = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (p.pan) p.pan.value = pan;
      o.frequency.value = A * r + (i % 2 ? .13 : -.09) * (1 + r); o.type = r < .4 ? 'triangle' : 'sine'; v *= .8; g.gain.value = v; l.frequency.value = .031 + i * .0113; d.gain.value = v * .55; l.connect(d).connect(g.gain); o.connect(g).connect(p).connect(f); o.start(); l.start(); layer.src.push(o, l);
    });
  }
  function drop(l, secs) { if (!l) return; to(l.g.gain, 0, secs); setTimeout(() => { l.src.forEach(s => { try { s.stop(); } catch (e) { } }); l.g.disconnect(); }, secs * 1600 + 300); }
  async function bed(k = M().bed) {
    if (!ac) return; const me = ++seq; if (cur && cur.k === k + (k === 'warm' ? M().tune : '')) return; const old = cur; cur = null; if (!BEDS[k] || k === 'none') { drop(old, 3); return; }
    const layer = { k: k + (k === 'warm' ? M().tune : ''), g: ac.createGain(), src: [], more: null }; layer.g.gain.value = 0; layer.g.connect(G.wave);
    try { if (k === 'warm') drone(layer); else { const b = await load(k); if (me !== seq) { drop(old, 1); return; } passes(b, layer); } } catch (e) { drop(old, 2); return; }
    cur = layer; to(layer.g.gain, 1, old ? 3 : 8); drop(old, 3); clearInterval(timer); timer = setInterval(() => cur && cur.more && ok() && cur.more(), 1000);
  }
  function still(secs = 4) { seq++; const o = cur; cur = null; clearInterval(timer); if (ac) drop(o, secs); }
  /* how present the bed is right now, 0 to 1 */
  function arc(v, secs = 4) { if (!G || (Math.abs(v - arcV) < .01 && arc.set)) return; arc.set = 1; arcV = v; to(G.arc.gain, v, secs); }
  const level = () => { if (G) to(G.vol.gain, hushed ? 0 : vol(M().bv), .3); }; let hushed = false; const quiet = v => { hushed = !!v; level(); };
  /* the bed rises a little with the breath in and sinks with the breath out */
  const breath = v => { if (ok()) G.wave.gain.setTargetAtTime(.8 + .4 * v, ac.currentTime, .35); };
  let talking = 0; const duck = on => { if (on) talking++; else talking = Math.max(0, talking - 1); if (G) to(G.duck.gain, talking ? .42 : 1, talking ? .5 : 2.2); };

  /* ---- bells and breath ---- */
  /* the set is done: two soft notes that rise and settle, quiet enough for a dark room */
  function won() { if (!ok() || !M().sound) return; const n = ac.currentTime, A = (M().bed === 'warm' && M().tune === 432 ? 432 : 440) / 2; for (const [r, at, g] of [[1.5, 0, .05], [2, .42, .07], [4, .42, .012]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = A * r; a.gain.setValueAtTime(.0001, n + at); a.gain.exponentialRampToValueAtTime(g, n + at + .05); a.gain.exponentialRampToValueAtTime(.0001, n + at + 2.8); o.connect(a).connect(G.bell); o.start(n + at); o.stop(n + at + 2.9); } }
  /* a change is coming: two soft notes, rising if the next shape is higher (standing up), falling if it is lower, level if it stays near the floor */
  function ahead(dir) { if (!ok() || !M().sound) return; const n = ac.currentTime, A = (M().bed === 'warm' && M().tune === 432 ? 432 : 440) / 2, R = dir > 0 ? [1, 1.5] : dir < 0 ? [1.5, 1] : [1.25, 1.25]; R.forEach((r, i) => { const o = ac.createOscillator(), a = ac.createGain(), at = n + i * .55; o.type = 'sine'; o.frequency.value = A * r * 2; a.gain.setValueAtTime(.0001, at); a.gain.exponentialRampToValueAtTime(.055, at + .04); a.gain.exponentialRampToValueAtTime(.0001, at + 2.2); o.connect(a).connect(G.bell); o.start(at); o.stop(at + 2.3); }); }
  /* a small singing bowl: a few uneven partials that fade slowly, in tune with the drone */
  function bowl(v = 1) { if (!ok() || !M().sound) return; const n = ac.currentTime, A = (M().bed === 'warm' && M().tune === 432 ? 432 : 440) / 2; for (const [r, g, d] of [[1, .13, 7], [1.003, .06, 6], [2.004, .05, 4.6], [2.76, .03, 3.2], [4.07, .01, 1.8]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = A * r; a.gain.setValueAtTime(.0001, n); a.gain.exponentialRampToValueAtTime(g * v, n + .06); a.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(a).connect(G.bell); o.start(n); o.stop(n + d + .1); } }
  /* the sound of air: a breath you can follow with the eyes closed */
  let air0; function air(inn, d) {
    if (!ok() || !M().sound) return; const n = ac.currentTime; if (!air0) { air0 = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const x = air0.getChannelData(0); let a = 0; for (let i = 0; i < x.length; i++) { a = .97 * a + .03 * (Math.random() * 2 - 1); x[i] = a * 6; } }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = air0; s.loop = true; f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(inn ? 420 : 900, n); f.frequency.exponentialRampToValueAtTime(inn ? 1050 : 330, n + d); a.gain.setValueAtTime(.0001, n); a.gain.linearRampToValueAtTime(.085, n + d * (inn ? .6 : .25)); a.gain.linearRampToValueAtTime(.0001, n + d); s.connect(f).connect(a).connect(G.bell); s.start(n); s.stop(n + d + .05);
  }

  /* ---- the voice ---- */
  /* A teacher's own recordings, if there are any: voice/vi.json or voice/en.json maps each line to a file.
     They are used only when they cover nearly the whole practice, so two voices never take turns. */
  const REC = {}; let rec = null, live = [];
  const takes = L => REC[L] || (REC[L] = fetch('voice/' + L + '.json').then(r => r.ok ? r.json() : null).catch(() => null));
  let casting = null; const cast = lines => casting = find(lines).catch(() => { });
  async function find(lines) { rec = null; const L = LANG.k, m = await takes(L); if (!m || !lines.length) return; const have = lines.filter(x => m[x]); if (have.length >= lines.length * .9) { rec = { m, L }; have.slice(0, 6).forEach(x => clip(m[x]).catch(() => { })); } }
  const clips = {}, clip = f => clips[f] || (clips[f] = fetch('voice/' + f).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((y, n) => ac.decodeAudioData(b, y, n))).catch(e => { delete clips[f]; throw e; }));
  async function recorded(lines) { const k = turn; for (const x of lines) { const f = rec.m[x]; if (!f || !ok()) continue; let b; try { b = await clip(f); } catch (e) { continue; } if (k !== turn) return; await new Promise(r => { const s = ac.createBufferSource(); s.buffer = b; s.connect(G.out); s.onended = r; live.push(s); s.start(); }); live = []; await new Promise(r => setTimeout(r, 700)); if (k !== turn) return; } }
  let turn = 0, line = Promise.resolve();
  const secs = x => String(x).split(/\s+/).length / 2.5 + .6;
  /* a later line waits for the one before it; anything else starts at once */
  function say(lines, wait) { if (!wait) turn++; const k = turn, go = () => k === turn ? speak(lines, wait) : null; return line = wait ? line.then(go, go) : go(); }
  async function speak(lines, wait) {
    if (!M().voice) return; lines = [].concat(lines).filter(Boolean); if (!lines.length) return; duck(1); try { await voice(lines, wait); } finally { duck(0); }
  }
  async function voice(lines, wait) {
    const k0 = turn; await casting; if (k0 !== turn) return; if (rec && rec.L === LANG.k) return recorded(lines); const L = LANG.k, S = window.speechSynthesis, own = S && S.getVoices().find(v => v.lang.toLowerCase().startsWith(L));
    if (tts && (L === 'en' || vi !== false || !own)) { try { await tts.speak(lines.map(x => ({ text: x, language: L, gapBeforeMs: 900 })), { rate: .84, language: L }); return; } catch (e) { const c = e && e.code; if (c === 'not_granted') { tts = null; return; } if (c !== 'unavailable' && c !== 'upstream_error') return; } }
    if (!S || (L === 'vi' && !own && S.getVoices().length)) return;
    try { if (!wait) S.cancel(); await Promise.race([Promise.all(lines.map(x => new Promise(r => { const u = new SpeechSynthesisUtterance(x); u.lang = L === 'vi' ? 'vi-VN' : 'en-US'; if (own) u.voice = own; u.rate = .82; u.onend = u.onerror = r; S.speak(u); }))), new Promise(r => setTimeout(r, lines.reduce((a, x) => a + secs(x), 0) * 1700 + 1500))]); } catch (e) { }
  }
  const hush = () => { turn++; live.forEach(s => { try { s.stop(); } catch (e) { } }); live = []; try { tts && tts.stop().catch(() => { }); } catch (e) { } try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { } };
  const canSpeak = () => { if (!M().voice || rec) return true; if (tts && vi !== false) return true; const S = window.speechSynthesis, v = S ? S.getVoices() : []; return !!S && (!v.length || v.some(x => x.lang.toLowerCase().startsWith(LANG.k))); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ac && cur && ac.state !== 'running') ac.resume().catch(() => { }); });

  /* ---- one small panel, used in the practice and in settings ---- */
  const talk = () => M().voice ? M().talk : 0;
  function panel() {
    const m = M(), c = (a, o, on) => `<div class="chips">${o.map(([v, n]) => `<button data-s="${a}" data-v="${v}" aria-pressed="${String(v) === String(on)}">${n}</button>`).join('')}</div>`;
    return `<div class="snd"><section><h3>${t('Nền', 'Background')}</h3>${c('bed', Object.entries(BEDS).map(([k, n]) => [k, tx(n)]), m.bed)}${m.bed === 'warm' ? c('tune', [[440, t('440 Hz, thường gặp', '440 Hz, the usual')], [432, t('432 Hz, trầm hơn một chút', '432 Hz, slightly lower')]], m.tune) + `<p class="soft">${t('Chọn theo tai bạn. Chưa có bằng chứng chắc chắn là tần số nào chữa lành hơn.', 'Let your ear choose. There is no solid evidence that either one heals.')}</p>` : ''}
      ${m.bed === 'none' && !m.yt ? '' : `<label class="rng" for="bv"><span>${t('Độ to của nền', 'Background level')}</span><input type="range" id="bv" min="0" max="100" step="5" value="${Math.round(m.bv * 100)}"></label>`}</section>
      <section class="ytp"></section><section><h3>${t('Lời dẫn', 'Guidance')}</h3>${c('talk', [[0, t('Không', 'None')], [1, t('Ít', 'A little')], [2, t('Vừa', 'Some')], [3, t('Nhiều', 'More')]], talk())}<p class="soft">${[t('Chỉ có chữ trên màn hình.', 'Only words on the screen.'), t('Vào thế, một câu, rồi im.', 'Into the posture, one line, then silence.'), t('Lời ở đầu mỗi thế, rồi im lâu.', 'Words early in each posture, then a long silence.'), t('Thêm vài câu nhắc trong lúc im.', 'A few reminders inside the silence.')][talk()]}</p></section>
      <section><h3>${t('Chuông khi đổi thế', 'Bell between postures')}</h3>${c('bell', [[1, t('Có', 'On')], [0, t('Không', 'Off')]], m.sound ? 1 : 0)}</section></div>`;
  }
  /* host: the element holding the panel. after: called when something changed */
  function wire(host, after) {
    const tube = () => MUSIC.mount(host.querySelector('.ytp'), () => { bed(); redraw(); after && after('yt'); }), redraw = () => { const a = document.activeElement, k = a && a.dataset ? [a.dataset.s, a.dataset.v] : []; host.innerHTML = panel(); tube(); const f = k[0] && host.querySelector(`[data-s="${k[0]}"][data-v="${k[1]}"]`); if (f) f.focus(); };
    host.innerHTML = panel(); tube(); wake();
    host.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; const v = b.dataset.v; e.stopPropagation(); wake(); ({ bed: () => { STORE.main({ bed: v }); bed(); arc(1, 2); }, tune: () => { STORE.main({ tune: +v }); bed(); }, talk: () => { STORE.main(+v ? { voice: true, talk: +v } : { voice: false }); if (!+v) hush(); }, bell: () => { STORE.main({ sound: !!+v }); if (+v) bowl(.6); } })[b.dataset.s](); redraw(); after && after(b.dataset.s); });
    host.addEventListener('input', e => { if (e.target.id !== 'bv') return; M().bv = e.target.value / 100; level(); MUSIC.level(); }); host.addEventListener('change', e => { if (e.target.id === 'bv') STORE.main({ bv: e.target.value / 100 }); });
  }
  return { quiet, wake, cast, say, hush, bowl, won, ahead, air, canSpeak, bed, still, arc, level, breath, secs, talk, wire, get talking() { return talking > 0; }, _: () => ({ ac, G, cur, arcV }) };
})();
