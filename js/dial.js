/* The bedtime dial: a clock face far bigger than the screen turns under a fixed needle.
   Drag it, throw it; while it spins the ticks and hours streak along the arc, and the streak fades as it slows.
   Settles on five minutes. One <div class="dial" data-v="23:00"> is all a screen needs; it mounts itself. */
const DIAL = (() => {
  const DAY = 1440, STEP = 5, TAU = Math.PI * 2, PX = 3.3 /* pixels per minute along the rim */, still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hm = s => { const m = /^(\d\d):(\d\d)$/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : 23 * 60; };
  const fmt = m => { m = ((Math.round(m) % DAY) + DAY) % DAY; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const snap = m => Math.round(m / STEP) * STEP;

  function mount(el) {
    el.dataset.on = 1;
    const pre = el.dataset.pre || '', off = +el.dataset.off || 0, label = el.dataset.label || '';
    el.innerHTML = `<output class="dv" aria-hidden="true"></output>${pre ? `<p class="ds" aria-hidden="true"></p>` : ''}<div class="dw"><canvas></canvas><i class="nd"></i></div>`;
    el.tabIndex = 0; el.setAttribute('role', 'slider'); el.setAttribute('aria-label', label); el.setAttribute('aria-valuemin', 0); el.setAttribute('aria-valuemax', DAY - STEP);
    const cv = el.querySelector('canvas'), x = cv.getContext('2d'), out = el.querySelector('.dv'), sub = el.querySelector('.ds');
    let cur = hm(el.dataset.v), last = cur, v = 0, shown = '', drag = null, raf = 0, aim = null, then = 0, buzz = 0, W = 0, H = 0, R = 0, dpr = 1, col = {};
    const read = () => { const s = getComputedStyle(el); col = { ink: s.getPropertyValue('--ink').trim() || '#fff', soft: s.getPropertyValue('--soft').trim() || '#999', acc: s.getPropertyValue('--acc').trim() || '#d93440' }; };
    function size() { const r = cv.getBoundingClientRect(); dpr = Math.min(3, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); R = Math.max(760, W * 2.4); read(); draw(0); }

    /* ticks every 5 minutes, longer each quarter, longest with the hour; streaked by how far the face moved this frame */
    function draw(sweep) {
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
      const cx = W / 2, cy = 18 + R, k = PX / R, half = Math.asin(Math.min(1, (W / 2 + 40) / R)), span = half / k + 60;
      const blur = still() ? 0 : Math.min(Math.abs(sweep) * k, .5), dir = Math.sign(sweep) || 1;
      for (let t = Math.ceil((cur - span) / STEP) * STEP; t <= cur + span; t += STEP) {
        const a = (t - cur) * k, hr = t % 60 === 0, q = t % 15 === 0, len = hr ? 34 : q ? 20 : 11, wd = hr ? 2.6 : q ? 2 : 1.4, r0 = R, r1 = R - len;
        const near = Math.max(0, 1 - Math.abs(a) / half), base = (hr ? 1 : q ? .7 : .42) * (.25 + .75 * near);
        x.fillStyle = hr || q ? col.ink : col.soft;
        if (blur * r0 < .6) { x.globalAlpha = base; x.save(); x.translate(cx, cy); x.rotate(a); x.fillRect(-wd / 2, -r0, wd, len); x.restore(); }
        else { /* the tick smeared into an arc of the distance it travelled */
          const a0 = a - dir * blur, a1 = a, m = (wd / 2) / r0;
          x.globalAlpha = base * Math.min(1, wd / (wd + blur * r0)) * 1.15;
          x.beginPath(); x.arc(cx, cy, r0, Math.min(a0, a1) - m - Math.PI / 2, Math.max(a0, a1) + m - Math.PI / 2); x.arc(cx, cy, r1, Math.max(a0, a1) + m - Math.PI / 2, Math.min(a0, a1) - m - Math.PI / 2, true); x.closePath(); x.fill();
        }
        if (hr) { /* the hour, written along the face */
          const n = String((t / 60 % 24 + 24) % 24).padStart(2, '0'), smp = blur * (R - 50) < 1 ? 1 : Math.min(12, Math.ceil(blur * (R - 50) / 3));
          x.font = `650 ${18}px ${getComputedStyle(document.documentElement).getPropertyValue('--hd') || 'system-ui'}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col.ink;
          for (let i = 0; i < smp; i++) { const aa = a - dir * blur * (smp === 1 ? 0 : i / (smp - 1)); x.globalAlpha = base * (smp === 1 ? 1 : 1.6 / smp); x.save(); x.translate(cx, cy); x.rotate(aa); x.fillText(n, 0, -R + 52); x.restore(); }
        }
      }
      x.globalAlpha = 1;
      const s = fmt(snap(cur)); if (s !== shown) { shown = s; out.textContent = s; if (sub) sub.textContent = pre + fmt(snap(cur) + off); el.setAttribute('aria-valuenow', ((snap(cur) % DAY) + DAY) % DAY); el.setAttribute('aria-valuetext', s); if (drag || raf) tick(); }
    }
    function tick() { const n = performance.now(); if (n - buzz > 45 && navigator.vibrate && snap(cur) % 15 === 0) { buzz = n; try { navigator.vibrate(4); } catch (e) {} } }

    /* inertia like a thrown wheel, then a soft spring onto the nearest five minutes */
    function loop(n) {
      const dt = Math.min(40, n - (then || n)); then = n; const was = cur;
      if (aim == null) { v *= Math.exp(-dt / 340); cur += v * dt; if (Math.abs(v) < .012) aim = snap(cur + v * 120); }
      if (aim != null) { const d = aim - cur; cur += d * (1 - Math.exp(-dt / 70)); if (Math.abs(d) < .02) { cur = aim; draw(0); raf = 0; return done(); } }
      draw(cur - was); raf = requestAnimationFrame(loop);
    }
    const go = () => { if (still()) { cur = aim != null ? aim : snap(cur); draw(0); return done(); } if (!raf) { then = 0; raf = requestAnimationFrame(loop); } };
    function done() { cur = ((cur % DAY) + DAY) % DAY; const s = fmt(cur); if (s !== fmt(last)) { last = cur; el.dataset.v = s; el.dispatchEvent(new CustomEvent('dial', { bubbles: true, detail: { v: s } })); } }

    const ang = e => { const r = cv.getBoundingClientRect(); return Math.atan2(e.clientX - r.left - W / 2, -(e.clientY - r.top - (18 + R))); };
    cv.addEventListener('pointerdown', e => { cancelAnimationFrame(raf); raf = 0; aim = null; v = 0; drag = { a: ang(e), t: performance.now(), hist: [] }; cv.setPointerCapture(e.pointerId); el.classList.add('held'); });
    cv.addEventListener('pointermove', e => {
      if (!drag) return; const a = ang(e), n = performance.now(), d = -(a - drag.a) / (PX / R), was = cur; cur += d; drag.a = a;
      drag.hist.push([n, cur]); while (drag.hist.length > 2 && n - drag.hist[0][0] > 90) drag.hist.shift(); draw(cur - was);
    });
    const up = () => { if (!drag) return; const h = drag.hist, n = performance.now(); v = h.length > 1 && n - h[h.length - 1][0] < 60 ? (h[h.length - 1][1] - h[0][1]) / Math.max(16, h[h.length - 1][0] - h[0][0]) : 0; v = Math.max(-4, Math.min(4, v)); drag = null; el.classList.remove('held'); aim = null; go(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
    let wt = 0; cv.addEventListener('wheel', e => { e.preventDefault(); const was = cur; cur += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * .12; draw(cur - was); clearTimeout(wt); wt = setTimeout(() => { v = 0; aim = snap(cur); go(); }, 140); }, { passive: false });
    el.addEventListener('keydown', e => { const d = { ArrowRight: STEP, ArrowUp: STEP, ArrowLeft: -STEP, ArrowDown: -STEP, PageUp: 60, PageDown: -60 }[e.key]; if (!d) return; e.preventDefault(); v = 0; aim = snap((aim != null ? aim : cur) + d); go(); });
    new ResizeObserver(size).observe(cv); size();
  }

  const scan = root => (root || document).querySelectorAll('.dial:not([data-on])').forEach(mount);
  new MutationObserver(() => scan()).observe(document.documentElement, { childList: true, subtree: true });
  return { scan, fmt, hm };
})();
