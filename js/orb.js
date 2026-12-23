/* The opening picture: a ball of light drawn by streaks that circle it, like long-exposure lines round a lamp.
   Plain 2D canvas, one pass a frame. Streaks are grouped by brightness so a frame needs a few dozen strokes, not a thousand. */
const ORB = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a);
  function make(c, o = {}) {
    const x = c.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches, N = o.n || 140, S = 14, BIN = 4;
    /* each streak runs along a circle on (or just off) the ball: a tilted ring at some height, with its own speed and length */
    const L = Array.from({ length: N }, (_, i) => {
      const tilt = rnd(-.55, .55), az = rnd(0, Math.PI * 2), n = [Math.sin(tilt) * Math.cos(az), Math.cos(tilt), Math.sin(tilt) * Math.sin(az)];
      const a = Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], u0 = [a[1] * n[2] - a[2] * n[1], a[2] * n[0] - a[0] * n[2], a[0] * n[1] - a[1] * n[0]], ul = Math.hypot(...u0), u = u0.map(v => v / ul), v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      const h = rnd(-.82, .82) * (i % 5 ? 1 : .4), r = Math.sqrt(1 - h * h) * rnd(.98, i % 7 ? 1.12 : 1.38);
      return { n, u, v, h, r, th: rnd(0, 6.283), w: rnd(.45, 1.05) * (Math.random() < .5 ? 1 : 1.15), len: rnd(.5, 2.1), b: rnd(.35, 1), lw: Math.random() < .22 ? 2 : 1, warm: Math.random() < .09 };
    });
    /* dust that drifts in from the dark and is drawn into the ball */
    const D = Array.from({ length: o.dust == null ? 170 : o.dust }, () => ({ a: rnd(0, 6.283), y: rnd(-1, 1), r: rnd(1.5, 5), s: rnd(.04, .14), z: rnd(.3, 1), tw: rnd(0, 6.283), f: rnd(1.2, 3.2) }));
    let raf = 0, t0 = performance.now(), W = 0, H = 0, dpr = 1;
    const size = () => { const r = c.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr); if (w !== W || h !== H) { W = c.width = w; H = c.height = h; } };
    const ease = k => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
    function draw(t) {
      size(); if (!W || !H) return; x.clearRect(0, 0, W, H);
      const land = W > H * 1.15, R = (land ? Math.min(H * .34, W * .22) : Math.min(W * .37, H * .24)) * (.86 + .14 * ease(t / 1.6)), cx = W * (o.x != null ? o.x : land ? .7 : .52), cy = H * (o.y != null ? o.y : land ? .52 : .6), on = ease(t / 1.3);
      const tx = -.32 + .05 * Math.sin(t * .21), cs = Math.cos(tx), sn = Math.sin(tx), yaw = t * .06, cy2 = Math.cos(yaw), sy2 = Math.sin(yaw);
      /* the ball itself: a dim glassy body, lit from the upper left */
      let g = x.createRadialGradient(cx - R * .35, cy - R * .4, R * .05, cx, cy, R * 1.02); g.addColorStop(0, `rgba(185,205,245,${.42 * on})`); g.addColorStop(.55, `rgba(70,100,180,${.26 * on})`); g.addColorStop(1, 'rgba(20,40,100,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R * 1.02, 0, 6.283); x.fill();
      g = x.createRadialGradient(cx, cy, R * .9, cx, cy, R * 2.1); g.addColorStop(0, `rgba(90,130,230,${.10 * on})`); g.addColorStop(1, 'rgba(90,130,230,0)'); x.fillStyle = g; x.fillRect(cx - R * 2.2, cy - R * 2.2, R * 4.4, R * 4.4);
      /* project every streak into buckets of [segment][depth][width] */
      /* dust: spirals slowly inward, twinkles, brighter nearer the ball */
      x.globalCompositeOperation = 'lighter';
      for (const p of D) { const rr = 1.02 + ((p.r - .2 - p.s * t * .9) % 4.4 + 4.4) % 4.4, a = p.a + t * p.s * 1.6 / rr, X = Math.cos(a) * rr * Math.sqrt(1 - p.y * p.y * .6), Y = p.y * rr * .62, Z = Math.sin(a) * rr, f = 1 / (1 - Z * .06), al = on * p.z * (.35 + .65 * Math.sin(t * p.f + p.tw) ** 2) * Math.min(1, (4.6 - rr) / 1.2) * Math.min(1, (rr - 1.02) * 3) * .75; if (al <= .01) continue; x.fillStyle = `rgba(200,218,255,${al})`; const sz = (.7 + p.z * 1.3) * dpr * f; x.fillRect(cx + X * R * f - sz / 2, cy - Y * R * f - sz / 2, sz, sz); }
      x.globalCompositeOperation = 'source-over';
      const P = Array.from({ length: S * BIN * 2 * 2 }, () => []), heads = [], grow = ease(t / 2.2);
      for (const s of L) {
        const head = s.th + s.w * (t + 2.8 * (1 - Math.exp(-1.6 * t))), len = s.len * (.15 + .85 * grow); let px = 0, py = 0;
        for (let j = 0; j <= S; j++) {
          const a = head - len * j / S, ca = Math.cos(a), sa = Math.sin(a);
          let X = s.n[0] * s.h + s.r * (ca * s.u[0] + sa * s.v[0]), Y = s.n[1] * s.h + s.r * (ca * s.u[1] + sa * s.v[1]), Z = s.n[2] * s.h + s.r * (ca * s.u[2] + sa * s.v[2]);
          const X2 = X * cy2 + Z * sy2, Z2 = -X * sy2 + Z * cy2, Y3 = Y * cs - Z2 * sn, Z3 = Y * sn + Z2 * cs, f = 1 / (1 - Z3 * .16), qx = cx + X2 * R * f, qy = cy - Y3 * R * f;
          if (j) { const d = Math.min(BIN - 1, Math.max(0, Math.floor((Z3 + 1) / 2 * BIN))); P[(((j - 1) * BIN + d) * 2 + (s.lw - 1)) * 2 + (s.warm ? 1 : 0)].push(px, py, qx, qy, s.b); } else if (Z3 > -.2) heads.push(qx, qy, s.b * f);
          px = qx; py = qy;
        }
      }
      x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
      for (let j = 0; j < S; j++) for (let d = 0; d < BIN; d++) for (let w = 0; w < 2; w++) for (let k = 0; k < 2; k++) {
        const q = P[((j * BIN + d) * 2 + w) * 2 + k]; if (!q.length) continue;
        const fade = Math.pow(1 - j / S, 1.7), depth = .22 + .78 * (d + .5) / BIN, col = k ? '255,214,170' : '214,228,255';
        for (const [wide, al] of j < 5 ? [[5.5, .07], [1, 1]] : [[1, 1]]) {
          x.lineWidth = (w ? 2.1 : 1.1) * wide * dpr * (.7 + .3 * depth); x.strokeStyle = `rgba(${col},${Math.min(1, fade * depth * al * .95 * on)})`; x.beginPath();
          for (let i = 0; i < q.length; i += 5) { x.moveTo(q[i], q[i + 1]); x.lineTo(q[i + 2], q[i + 3]); } x.stroke();
        }
      }
      x.fillStyle = `rgba(240,246,255,${.85 * on})`; for (let i = 0; i < heads.length; i += 3) if (heads[i + 2] > .7) { x.beginPath(); x.arc(heads[i], heads[i + 1], 1.3 * dpr * heads[i + 2], 0, 6.283); x.fill(); }
      /* the moment it forms: the core blooms once and a thin flare crosses it */
      const fl = Math.exp(-(((t - (o.flash || 2.3)) / .42) ** 2)); if (fl > .01) { x.globalCompositeOperation = 'lighter'; let g2 = x.createRadialGradient(cx, cy, 0, cx, cy, R * 1.3); g2.addColorStop(0, `rgba(235,242,255,${.55 * fl})`); g2.addColorStop(.35, `rgba(150,180,255,${.22 * fl})`); g2.addColorStop(1, 'rgba(90,130,255,0)'); x.fillStyle = g2; x.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);
        const hw = W * .9 * (.4 + .6 * fl); g2 = x.createLinearGradient(cx - hw, 0, cx + hw, 0); g2.addColorStop(0, 'rgba(150,180,255,0)'); g2.addColorStop(.5, `rgba(225,236,255,${.7 * fl})`); g2.addColorStop(1, 'rgba(150,180,255,0)'); x.fillStyle = g2; x.fillRect(cx - hw, cy - 1.2 * dpr, hw * 2, 2.4 * dpr); }
      x.globalCompositeOperation = 'source-over';
    }
    const loop = n => { if (!c.isConnected) return; draw((n - t0) / 1000); raf = requestAnimationFrame(loop); };
    if (still) { t0 -= 6000; draw(6); addEventListener('resize', () => draw(6)); } else raf = requestAnimationFrame(loop);
    return { stop: () => cancelAnimationFrame(raf) };
  }
  return { make };
})();
