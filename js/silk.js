/* The band: a length of red silk, wrung as tight as the day was hard and let go when the last set is done.
   It was modelled and lit in Blender (tools/silk.py) as forty pictures from tight to loose. Here they are one piece of cloth again:
   between two pictures every thread is moved along its own path (img/flow), so it can be wound, breathe and be pulled by hand at any speed.
   make(canvas, { load 0-3, done, intro, pad, keep, at }) -> to, go, back, stop */
const SILK = (() => {
  const N = 40, TIGHT = [.60, .40, .19, .02], MAXF = 40 / 832; /* the longest step a thread takes between two pictures */
  const VS = `#version 300 es
in vec2 a;out vec2 q;void main(){q=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
  const FS = `#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D A,B,F;uniform vec2 res,off,tile;uniform float f,t,sz,vis,wide,light,day;
vec4 pic(sampler2D s,vec2 u){vec2 e=step(vec2(0.),u)*step(u,vec2(1.));return texture(s,vec2(u.x,u.y))*e.x*e.y;}
void main(){vec2 px=vec2(q.x,1.-q.y)*res,u=(px-off)/sz;
 /* a slow draught in the room */u+=vec2(sin(u.y*5.2+t*.52)+.5*sin(u.y*9.+u.x*4.-t*.37),cos(u.x*4.6-t*.44))*.0032;
 vec2 c=clamp(u,.004,.996);vec2 w=(texture(F,(tile+c*.96+.02)*vec2(1./8.,1./5.)).rg*255.-128.)/127.*${MAXF.toFixed(6)};
 vec4 x=pic(A,u-w*f),y=pic(B,u+w*(1.-f)),k=mix(x,y,f);
 float fade=mix(1.,smoothstep(.0,.34,u.x),wide);fade*=1.-smoothstep(.80,1.,u.y)*wide*.9;fade*=1.-smoothstep(.80,.99,u.x)*wide;
 /* on paper the folds are red, not black */k.rgb=mix(k.rgb,k.rgb*.80+vec3(.60,.075,.095)*k.a*(.55+.45*smoothstep(.0,.5,k.r)),day);
 k*=fade*vis;k.rgb*=1.+light*.5*smoothstep(.25,.9,max(k.r,max(k.g,k.b)));o=k;}`;
  const none = { to() { }, go() { }, back() { }, stop() { }, get live() { return false; }, get dead() { return false; }, get still() { return true; } };
  /* pictures are fetched once and shared; the one that fits the day comes first, the rest follow outwards from it */
  const pics = new Array(N); let flow = null, begun = false, left = []; const url = i => 'silk/' + String(i).padStart(2, '0') + '.webp';
  const load = u => new Promise(ok => { const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode ? i.decode() : Promise.resolve()).catch(() => { }).then(() => ok(i)); i.onerror = () => ok(null); i.src = u; });
  function fetchAll(mid) { if (begun) return; begun = true; left = Array.from({ length: N }, (_, i) => i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid)); const run = async () => { while (left.length) { const i = left.shift(); pics[i] = await load(url(i)); if (!pics[i]) { await new Promise(r => setTimeout(r, 1500)); pics[i] = await load(url(i)); } } }; load('silk/flow.png').then(x => { flow = x; }); for (let k = 0; k < 4; k++) run(); }
  const near = i => { for (let d = 0; d < N; d++) { if (pics[i - d]) return i - d; if (pics[i + d]) return i + d; } return -1; };

  const dayNow = () => /giay|bien/.test(document.documentElement.dataset.look || document.body.dataset.look || '') ? 1 : 0;
  function make(cv, o = {}) {
    const goal = () => o.done ? 1 : TIGHT[Math.max(0, Math.min(3, o.load == null ? 2 : o.load))]; fetchAll(Math.round((o.intro ? .3 : goal()) * (N - 1)));
    let gl; try { gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); } catch (e) { } if (!gl) return none;
    const sh = (ty, s) => { const x = gl.createShader(ty); gl.shaderSource(x, s); gl.compileShader(x); return x; }, P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(P, 0, 'a'); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { console.warn('silk', gl.getProgramInfoLog(P)); return none; }
    const U = {}; for (const n of ['A', 'B', 'F', 'res', 'off', 'tile', 'f', 't', 'sz', 'vis', 'wide', 'light', 'day']) U[n] = gl.getUniformLocation(P, n);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    /* only a handful of pictures sit on the graphics chip at once */
    const pool = [], tex = (im, nearest) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !nearest); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
    const get = i => { const h = pool.findIndex(p => p.i === i); if (h >= 0) { const p = pool.splice(h, 1)[0]; pool.push(p); return p.x; } if (pool.length > 6) gl.deleteTexture(pool.shift().x); const p = { i, x: tex(pics[i]) }; pool.push(p); return p.x; };
    let ft = null, raf = 0, dead = false, asleep = false, t0 = performance.now(), last = 0, seen = 0, p = o.intro ? .55 : goal(), v = 0, tug = 0, hold = false, gone = 0, wait = 0, vis = 0, W = 0, H = 0; const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function size() { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d)); if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; } }
    const io = x => x * x * (3 - 2 * x);
    function frame(now) {
      if (dead) return; if (!cv.isConnected) { if (o.keep) { asleep = true; return; } if (seen++ > 4 || t0 + 4000 < now) return api.stop(); raf = requestAnimationFrame(frame); return; } seen = 9; size();
      const t = still ? 4 : (now - t0) / 1000, dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
      const c = (t % 11) / 11, br = c < .4 ? io(c / .4) : 1 - io((c - .4) / .6); let aim = goal(); if (o.intro) aim = t < .25 ? .55 : TIGHT[3] + .02; if (gone) { aim = 1; gone += dt; }
      const kf = gone ? 9 : o.done ? 1.5 : o.intro ? 3.4 : 5, cf = gone ? 5 : o.done ? 2.3 : o.intro ? 3 : 3.4; if (still) { p = aim; v = 0; } else if (t > wait || gone) { v += ((aim + tug - p) * kf - v * cf) * dt; p += v * dt; } if (!hold) tug *= Math.exp(-dt * 4);
      const s = Math.max(0, Math.min(1, p + (still ? 0 : (br - .35) * .055 * (1 - .4 * p)))) * (N - 1); let i = Math.min(N - 2, Math.floor(s)), f = s - i;
      if (!pics[i] || !pics[i + 1]) { i = near(i); f = 0; } if (i < 0) { raf = requestAnimationFrame(frame); return; } const j = Math.min(N - 1, i + 1);
      vis += ((gone > .28 ? 0 : 1) - vis) * (1 - Math.exp(-dt * (gone ? 6 : 1.9))); if (still) vis = 1; if (!ft && flow) ft = tex(flow, 1);
      const land = W > H * 1.1, at = o.at ? o.at(land, W / H) : land ? [.60, .5, 1.12] : [.5, .5, 1], z = (land ? Math.max(H, W * .52) : Math.max(H, W * 1.9)) * at[2] * (1 + (o.intro ? .10 * (1 - io(Math.min(1, t / 2.8))) : 0) + gone * gone * .5);
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(P); gl.activeTexture(gl.TEXTURE0); const a = get(i), b = get(pics[j] ? j : i); gl.bindTexture(gl.TEXTURE_2D, a); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, ft); gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1); gl.uniform1i(U.F, 2);
      gl.uniform2f(U.res, W, H); gl.uniform2f(U.off, W * at[0] - z / 2, H * at[1] - z / 2); gl.uniform2f(U.tile, i % 8, Math.floor(i / 8)); gl.uniform1f(U.f, ft ? f : 0); gl.uniform1f(U.t, still ? 0 : t); gl.uniform1f(U.sz, z); gl.uniform1f(U.vis, vis); gl.uniform1f(U.wide, land ? 1 : 0); gl.uniform1f(U.day, o.intro ? 0 : dayNow()); gl.uniform1f(U.light, o.intro ? Math.exp(-Math.pow((t - 1.5) * 2, 2)) : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
      if (!still || left.length || vis < .99) raf = requestAnimationFrame(frame);
    }
    let px = null; const pad = o.pad, dn = e => { if (asleep || !cv.isConnected || e.target.closest('button,a,input,dialog')) return; px = e.clientX; hold = true; }, mv = e => { if (px == null) return; tug = Math.max(-.5, Math.min(.8, tug + (e.clientX - px) * .0026)); px = e.clientX; }, up = () => { px = null; hold = false; };
    if (pad && !still) { pad.addEventListener('pointerdown', dn); pad.addEventListener('pointermove', mv); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) pad.addEventListener(k, up); }
    const again = () => { cancelAnimationFrame(raf); last = 0; if (!document.hidden && !dead && !asleep) raf = requestAnimationFrame(frame); }, wake = () => { asleep = false; again(); }; document.addEventListener('visibilitychange', again); const rs = still ? new ResizeObserver(again) : null; if (rs) rs.observe(cv); raf = requestAnimationFrame(frame);
    const api = { to(n) { if (n.done && !o.done) wait = (performance.now() - t0) / 1000 + 1; Object.assign(o, n); wake(); }, go() { gone = .001; }, back() { gone = 0; p = goal(); v = 0; vis = 0; wake(); }, get live() { return !dead; }, get dead() { return dead; }, get still() { return still; }, get p() { return p; },
      stop() { if (dead) return; dead = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', again); if (rs) rs.disconnect(); if (pad) { pad.removeEventListener('pointerdown', dn); pad.removeEventListener('pointermove', mv); } const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } };
    return api;
  }
  return { make, url, TIGHT, N };
})();
