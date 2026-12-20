/* Up to three YouTube links, kept for every night. The one you pick plays on the television in the room and lends the room its colours. Website only. */
const MUSIC = (() => {
  const on = HOSTED, M = () => STORE.s.main; let api = null, pl = null, box = null, seq = 0, cur = null, muted = false, playing = false, fronted = 0, hues = null, huesOf = '', glow = [.05, .05, .06], side = 0;
  function read(x) {
    x = String(x || '').trim(); if (!/^https?:/.test(x)) x = 'https://' + x; let u; try { u = new URL(x); } catch (e) { return null; } const h = u.hostname.replace(/^(www|m|music)\./, ''); let v = '';
    if (h === 'youtu.be') v = u.pathname.slice(1); else if (h === 'youtube.com' || h === 'youtube-nocookie.com') v = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)/) || [])[1] || ''; else return null;
    v = /^[\w-]{11}$/.test(v) ? v : ''; let l = u.searchParams.get('list') || ''; l = /^(PL|OL|UU|FL)[\w-]{8,}$/.test(l) ? l : ''; return v || l ? { v, l } : null;
  }
  const load = () => api || (api = new Promise((ok, no) => { if (window.YT && YT.Player) return ok(); const was = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { was && was(); ok(); }; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { api = null; s.remove(); no(); }; document.head.append(s); setTimeout(no, 12000); }));
  const same = (a, b) => !!a && !!b && a.v === b.v && a.l === b.l, list = () => { const m = M(); return m.ytl && m.ytl.length ? m.ytl : m.yt ? [m.yt] : []; }, pic = (v, f = 'mqdefault') => `https://i.ytimg.com/vi/${v}/${f}.jpg`;
  const fail = m => { if (box) { box.innerHTML = `<p>${m}</p>`; playing = false; } };
  function start(host) {
    const y = M().yt; stop(); if (!on || !y) return; const me = ++seq; cur = y; muted = false; side = 0; FIG.setTv({ col: [0, 0, 0] }); box = document.createElement('div'); box.className = 'yt'; box.innerHTML = '<div></div>'; if (y.v) { box.style.backgroundImage = `url(${pic(y.v)})`; tint(y.v); } host.append(box);
    load().then(() => { if (me !== seq || !box) return; pl = new YT.Player(box.firstChild, { host: 'https://www.youtube-nocookie.com', width: 640, height: 360, videoId: y.v || undefined, playerVars: Object.assign({ autoplay: 1, playsinline: 1, rel: 0, controls: 1, origin: location.origin }, y.l ? { listType: 'playlist', list: y.l } : y.v ? { loop: 1, playlist: y.v } : {}), events: {
      onReady: e => { if (me !== seq) return; e.target.setVolume(Math.round(M().bv * 100)); muted ? e.target.mute() : e.target.unMute(); e.target.playVideo(); /* some phones only start a video you touch yourself: then the television comes forward so you can */ setTimeout(() => { if (me === seq && !playing && box && !held) front(3600); }, 4500); },
      onStateChange: e => { if (me !== seq) return; const was = playing; playing = e.data === 1 || e.data === 3; if (e.data === 1) { if (!was && fronted > 1000) front(0); try { const v = pl.getVideoData().video_id; if (v) tint(v); } catch (x) { } } },
      onError: () => fail(t('Video này không cho phát ngoài YouTube. Chọn video khác nhé.', 'This video cannot play outside YouTube. Pick another.')) } }); }, () => { if (me === seq) fail(t('Chưa mở được YouTube. Kiểm tra mạng.', 'Could not reach YouTube. Check your connection.')); });
  }
  const call = (f, ...a) => { try { return pl && pl[f] ? pl[f](...a) : undefined; } catch (e) { } };
  let held = false, ft = 0; function stop() { seq++; call('destroy'); pl = null; if (box) box.remove(); box = null; cur = null; playing = held = false; front(0); if (typeof FIG !== 'undefined') FIG.setTv(null); }
  const mute = v => { muted = !!v; call(muted ? 'mute' : 'unMute'); };
  function front(s) { clearTimeout(ft); fronted = s; const h = box && box.parentNode; if (h) h.classList.toggle('front', s > 0); if (s > 0 && s < 1000) ft = setTimeout(() => front(0), s * 1000); }
  const hit = e => { if (!box || !e) return false; const r = box.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; };
  /* lay the player exactly over the screen in the room: the flat picture is bent to the four corners of the set */
  function place(b) {
    if (!box) return; if (!b) { box.style.opacity = 0; return; } const q = b.q, [a0, a1, a2, a3] = q, w = 640, h = 360, sx = a0[0] - a1[0] + a2[0] - a3[0], sy = a0[1] - a1[1] + a2[1] - a3[1], x1 = a1[0] - a2[0], x2 = a3[0] - a2[0], y1 = a1[1] - a2[1], y2 = a3[1] - a2[1], k = x1 * y2 - x2 * y1; if (Math.abs(k) < 1) return;
    const g = (sx * y2 - x2 * sy) / k, i = (x1 * sy - sx * y1) / k, m = [(a1[0] - a0[0] + g * a1[0]) / w, (a1[1] - a0[1] + g * a1[1]) / w, 0, g / w, (a3[0] - a0[0] + i * a3[0]) / h, (a3[1] - a0[1] + i * a3[1]) / h, 0, i / h, 0, 0, 1, 0, a0[0], a0[1], 0, 1];
    box.style.transform = `matrix3d(${m.map(v => +v.toFixed(7)).join()})`; box.style.opacity = 1; side = b.s;
  }
  /* A web page may not look inside YouTube's player. YouTube does publish a few still frames from along each video: the room takes its colours from those, at the place the video has reached. */
  function tint(v) {
    if (v === huesOf) return; huesOf = v; hues = null; Promise.all(['mq1', 'mq2', 'mq3'].map(f => new Promise(ok => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onerror = () => ok(null); i.onload = () => { try { const c = document.createElement('canvas'); c.width = 16; c.height = 9; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, 16, 9); const d = x.getImageData(0, 0, 16, 9).data; let o = [0, 0, 0], W = 0; for (let p = 0; p < d.length; p += 4) { const a = [d[p] / 255, d[p + 1] / 255, d[p + 2] / 255], hi = Math.max(...a), lo = Math.min(...a), w = .05 + hi * (.3 + hi - lo); for (let n = 0; n < 3; n++) o[n] += a[n] ** 2.2 * w; W += w; } o = o.map(n => n / W); const L = .3 * o[0] + .59 * o[1] + .11 * o[2]; o = o.map(n => Math.max(0, L + (n - L) * 1.15)); const g = Math.min(4, Math.max(.35, .30 / Math.max(.02, L))) ** .7; ok(o.map(n => Math.min(1, n * g))); } catch (e) { ok(null); } }; i.src = pic(v, f); }))).then(r => { if (v === huesOf) { r = r.filter(Boolean); hues = r.length ? r : null; } });
  }
  function light() {
    if (!box || !FIG.tv) return; const n = performance.now() / 1000, H = hues || [[.16, .18, .24]], du = call('getDuration') || 0, at = call('getCurrentTime') || 0, f = du > 30 && du < 4 * 3600 ? at / du : (n / 150) % 1, x = Math.min(H.length - 1, Math.max(0, f * 4 - 1)), i = Math.floor(x), k = x - i, A = H[i], B = H[Math.min(H.length - 1, i + 1)], lv = (playing ? 1 : .3) * (1 + .07 * Math.sin(n * .83) + .05 * Math.sin(n * 2.1 + 1));
    glow = glow.map((g, c) => g + ((A[c] + (B[c] - A[c]) * k) * lv - g) * .03); FIG.setTv({ col: glow });
  }

  /* ---- three places to keep a link. Pasting is enough: it is checked, named, saved and chosen at once */
  const named = y => y.t || (y.l && !y.v ? t('Danh sách phát', 'Playlist') : 'YouTube');
  async function title(y) { try { const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(y.v ? 'https://www.youtube.com/watch?v=' + y.v : 'https://www.youtube.com/playlist?list=' + y.l)); if (r.status === 401 || r.status === 403 || r.status === 404 || r.status === 400) return { bad: 1 }; const j = await r.json(), m = /\/vi\/([\w-]{11})\//.exec(j.thumbnail_url || ''); return { t: String(j.title || '').slice(0, 90), p: m ? m[1] : '' }; } catch (e) { return {}; } }
  const panel = () => !on ? `<h3>${t('Video từ YouTube', 'A video from YouTube')}</h3><p class="soft">${t('Tivi chỉ chạy trên website, vì ở đây không mở được YouTube.', 'The TV works on the website only, because YouTube cannot open here.')}</p><a class="lnk" href="https://attackkland.github.io/flowstate/" target="_blank" rel="noopener">${t('Mở website', 'Open the website')}</a>` : `<h3>${t('Video trên tivi', 'On the TV')}</h3><ul class="vids">${list().map((y, i) => `<li><button class="vid" data-y="pick" data-i="${i}" aria-pressed="${same(y, M().yt)}"><span class="vp">${y.v || y.p ? `<img src="${pic(y.v || y.p)}" alt="">` : icon('tv')}</span><span class="vn">${esc(named(y))}</span></button><button class="ic" data-y="del" data-i="${i}" aria-label="${t('Xoá', 'Remove')} ${esc(named(y))}">${icon('x')}</button></li>`).join('')}</ul>
    ${list().length < 3 ? `<div class="paste"><input id="yt" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${t('Link YouTube', 'YouTube link')}" placeholder="${t('Dán link YouTube', 'Paste a YouTube link')}">${navigator.clipboard && navigator.clipboard.readText ? `<button data-y="paste">${t('Dán', 'Paste')}</button>` : ''}</div>` : ''}<p class="err" role="alert"></p><p class="soft">${list().length ? t('Chạm để chọn video cho tối nay, chạm lần nữa để tắt tivi.', 'Tap to choose tonight\u2019s video, tap again to switch the TV off.') : t('Dán là lưu luôn, giữ được 3 video cho các lần sau.', 'Pasting saves it. Keeps 3 videos for next time.')}</p>`;
  function choose(y) { STORE.main({ yt: y, bed: y ? 'none' : M().bed === 'none' ? 'stream' : M().bed }); }
  function mount(h, after) {
    if (!h) return; const draw = () => { h.innerHTML = panel(); }, err = x => { const e = h.querySelector('.err'); if (e) e.textContent = x; }; let busy = false; draw();
    async function add(x, quiet) {
      const y = read(x); if (!y) { if (!quiet) err(t('Cần một link video hoặc playlist của YouTube.', 'That needs to be a YouTube video or playlist link.')); return; } if (busy) return; busy = true; err(''); const L = list(), old = L.find(z => same(z, y)); if (old) { choose(old); busy = false; draw(); after && after(); return; }
      const r = await title(y); busy = false; if (r.bad) { err(t('Video này ở chế độ riêng tư hoặc không cho phát ngoài YouTube.', 'This video is private or cannot play outside YouTube.')); return; } if (r.t) y.t = r.t; if (r.p && !y.v) y.p = r.p; STORE.main({ ytl: [...L, y].slice(0, 3) }); choose(y); draw(); after && after();
    }
    h.oninput = e => { if (e.target.id === 'yt' && e.target.value.trim().length > 10) add(e.target.value, e.inputType === 'insertText'); }; h.onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'yt') { e.preventDefault(); add(e.target.value); } };
    h.onclick = async e => {
      const b = e.target.closest('[data-y]'); if (!b) return; e.stopPropagation(); const L = list(), y = L[+b.dataset.i]; if (b.dataset.y === 'paste') { let x = ''; try { x = await navigator.clipboard.readText(); } catch (z) { } const i = h.querySelector('#yt'); if (x && read(x)) { if (i) i.value = x.trim(); add(x); } else { i && i.focus(); err(x ? t('Trong bộ nhớ tạm chưa có link YouTube. Vào YouTube, bấm Chia sẻ, Sao chép link.', 'No YouTube link copied yet. In YouTube: Share, then Copy link.') : t('Giữ vào ô rồi chọn Dán.', 'Hold the box and choose Paste.')); } return; }
      if (b.dataset.y === 'pick') choose(same(y, M().yt) ? null : y); if (b.dataset.y === 'del') { const was = same(y, M().yt); STORE.main({ ytl: L.filter(z => z !== y) }); if (was || !M().ytl.length) choose(null); } draw(); after && after();
    };
  }
  return { on, read, start, stop, mount, mute, front, hit, place, light, list, pause: () => { held = true; call('pauseVideo'); }, play: () => { held = false; call('playVideo'); }, level: () => call('setVolume', Math.round(M().bv * 100)), get live() { return !!box; }, get stale() { return on && !same(cur, M().yt) && !(!cur && !M().yt); } };
})();
