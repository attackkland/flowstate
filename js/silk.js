/* The band: a length of red silk, wrung as tight as the day was hard and let go when the last set is done.
   It was modelled and lit in Blender (tools/silk.py). At rest it is one large, sharp picture whose threads sway along their own paths, which costs a phone almost nothing.
   Only while it winds or unwinds does it run through twenty smaller pictures, each thread moved along its path from one to the next (silk/flow.png).
   make(canvas, { load 0-3, done, intro, quick, pad, keep, at, mask }) -> to, go, back, stop */
const SILK = (() => {
  const N = 20, REST = [11, 7, 3, 0], OPEN = 19, TIGHT = REST.map(i => i / (N - 1)), MAXF = 80 / 832; /* the longest step a thread takes between two pictures */
  const VS = `#version 300 es
in vec2 a;out vec2 q;void main(){q=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
  const FS = `#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D A,B,F,G;uniform vec2 res,off,tile,tl2;uniform float f,df,sw,t,sz,vis,wide,light,day;uniform mat3 hue;uniform vec4 m1,m2;
vec4 pic(sampler2D s,vec2 u){vec2 e=step(vec2(0.),u)*step(u,vec2(1.));return texture(s,u)*e.x*e.y;}
vec2 way(vec2 c,vec2 k){return (texture(F,(k+c*.96+.02)*vec2(1./8.,1./3.)).rg*255.-128.)/127.*${MAXF.toFixed(6)};}
void main(){vec2 p=vec2(q.x,1.-q.y),u=(p*res-off)/sz;
 /* a slow draught in the room */u+=vec2(sin(u.y*5.2+t*.52)+.5*sin(u.y*9.+u.x*4.-t*.37),cos(u.x*4.6-t*.44))*.0032;
 vec2 c=clamp(u,.004,.996);vec4 k=vec4(0.);
 if(sw<.995){vec2 w=way(c,tile);k=mix(pic(A,u-w*f),pic(B,u+w*(1.-f)),f);}
 if(sw>.005)k=mix(k,pic(G,u-way(c,tl2)*df),sw);
 float fade=mix(1.,smoothstep(.0,.34,u.x),wide);fade*=1.-smoothstep(.80,1.,u.y)*wide*.9;fade*=1.-smoothstep(.80,.99,u.x)*wide;
 /* on paper the folds are red, not black */k.rgb=mix(k.rgb,k.rgb*.80+vec3(.60,.075,.095)*k.a*(.55+.45*smoothstep(.0,.5,k.r)),day);
 float s=m1.x>.5?p.x:p.y;fade*=mix(m1.y,m1.z,clamp((s-m2.x)/max(m2.y-m2.x,1e-4),0.,1.)*(1.-clamp((s-m2.z)/max(m2.w-m2.z,1e-4),0.,1.)));
 k.rgb=clamp(hue*k.rgb,0.,1.);k*=fade*vis;k.rgb*=1.+light*.5*smoothstep(.25,.9,max(k.r,max(k.g,k.b)));o=k;}`;
  const none = { to() { }, go() { }, back() { }, stop() { }, get live() { return false; }, get dead() { return false; }, get still() { return true; } };
  /* pictures are fetched once, unpacked away from the main thread, and shared */
  const pics = new Array(N), large = {}, asked = {}; let flow = null, flowAsked = false, begun = false, left = []; const url = i => 'silk/' + String(i).padStart(2, '0') + '.webp';
  const image = u => new Promise(ok => { const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode ? i.decode() : Promise.resolve()).catch(() => { }).then(() => ok(i)); i.onerror = () => ok(null); i.src = u; });
  async function load(u) { try { if (self.createImageBitmap) { const r = await fetch(u); if (r.ok) return await createImageBitmap(await r.blob(), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' }); } } catch (e) { } return image(u); }
  const flowLoad = () => { if (flowAsked) return; flowAsked = true; image('silk/flow.png').then(x => { flow = x; if (!x) flowAsked = false; }); };
  function sharp(i) { flowLoad(); if (large[i] || asked[i]) return; asked[i] = 1; load('silk/h' + String(i).padStart(2, '0') + '.webp').then(x => { large[i] = x; if (!x) asked[i] = 0; }); }
  function fetchAll(mid) { if (begun) return; begun = true; flowLoad(); left = Array.from({ length: N }, (_, i) => i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid)); const run = async () => { while (left.length) { const i = left.shift(); pics[i] = await load(url(i)); if (!pics[i]) { await new Promise(r => setTimeout(r, 1500)); pics[i] = await load(url(i)); } } }; run(); run(); }
  const near = i => { for (let d = 0; d < N; d++) { if (pics[i - d]) return i - d; if (pics[i + d]) return i + d; } return -1; };
  const look = () => document.documentElement.dataset.look || '', mul = (a, b) => a.map((r, i) => [0, 1, 2].map(j => a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j]));
  const tint = (h, s, l) => { const c = Math.cos(h * Math.PI / 180), n = Math.sin(h * Math.PI / 180), H = [[.213 + c * .787 - n * .213, .715 - c * .715 - n * .715, .072 - c * .072 + n * .928], [.213 - c * .213 + n * .143, .715 + c * .285 + n * .140, .072 - c * .072 - n * .283], [.213 - c * .213 - n * .787, .715 - c * .715 + n * .715, .072 + c * .928 + n * .072]], S = [[.213 + .787 * s, .715 - .715 * s, .072 - .072 * s], [.213 - .213 * s, .715 + .285 * s, .072 - .072 * s], [.213 - .213 * s, .715 - .715 * s, .072 + .928 * s]], M = mul(S, H); return new Float32Array([0, 1, 2].flatMap(j => [0, 1, 2].map(i => M[i][j] * l))); };
  const HUE = { reu: tint(78, .45, 1.5), hoang: tint(14, .8, 1.25), '': tint(0, 1, 1) }, light = () => /giay|bien/.test(look());
  /* where the band gives way to words: [along x, faintest, strongest, in from, in to, out from, out to] */
  const FULL = [0, 1, 1, -2, -1, 8, 9], veil = (land, low) => !light() ? FULL : land ? low ? [1, 0, 1, .28, .37, .41, .48] : [1, 0, 1, .46, .66, 8, 9] : [0, 0, 1, .38, .53, 8, 9];
  function make(cv, o = {}) {
    const rest = () => o.done ? OPEN : REST[Math.max(0, Math.min(3, o.load == null ? 2 : o.load))], goal = () => rest() / (N - 1); sharp(rest()); if (o.intro && !o.quick) fetchAll(5);
    let gl; try { gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); } catch (e) { } if (!gl) return none;
    const sh = (ty, s) => { const x = gl.createShader(ty); gl.shaderSource(x, s); gl.compileShader(x); return x; }, P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(P, 0, 'a'); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { console.warn('silk', gl.getProgramInfoLog(P)); return none; }
    const U = {}; for (const n of ['A', 'B', 'F', 'G', 'res', 'off', 'tile', 'tl2', 'f', 'df', 'sw', 't', 'sz', 'vis', 'wide', 'light', 'day', 'hue', 'm1', 'm2']) U[n] = gl.getUniformLocation(P, n);
    gl.useProgram(P); ['A', 'B', 'F', 'G'].forEach((n, i) => gl.uniform1i(U[n], i));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    /* only a handful of pictures sit on the graphics chip at once */
    const pool = [], tex = (im, raw) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !raw && im instanceof HTMLImageElement); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
    const get = i => { const h = pool.findIndex(p => p.i === i); if (h >= 0) { const p = pool.splice(h, 1)[0]; pool.push(p); return p.x; } if (pool.length > 6) gl.deleteTexture(pool.shift().x); const p = { i, x: tex(pics[i]) }; pool.push(p); return p.x; };
    let ft = null, big = { i: -1, x: null }, sw = 0, raf = 0, dead = false, asleep = false, t0 = performance.now(), last = 0, drawn = 0, seen = 0, p = o.intro && !o.quick ? .55 : goal(), v = 0, tug = 0, hold = false, gone = 0, wait = 0, vis = 0, W = 0, H = 0, cap = 2.25, slow = 0; const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function size() { const d = Math.min(cap, devicePixelRatio || 1), w = Math.max(1, Math.round(cv.clientWidth * d)), h = Math.max(1, Math.round(cv.clientHeight * d)); if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; } }
    const io = x => x * x * (3 - 2 * x), hid = () => o.keep && document.querySelector('#player[open],#hello:not(.bye)');
    function frame(now) {
      if (dead) return; if (!cv.isConnected) { if (o.keep) { asleep = true; return; } if (seen++ > 4 || t0 + 4000 < now) return api.stop(); raf = requestAnimationFrame(frame); return; } seen = 9;
      /* nothing is drawn behind the greeting or the practice */ if (hid()) { last = 0; setTimeout(() => { if (!dead && !asleep) raf = requestAnimationFrame(frame); }, 180); return; }
      const calm = sw > .995 && vis > .99; if (calm && now - drawn < 30 && !still) { raf = requestAnimationFrame(frame); return; } drawn = now; size();
      const t = still ? 4 : (now - t0) / 1000, dt = last ? Math.min(.05, (now - last) / 1000) : .016; if (last && !calm && cap > 1.5) { slow += ((now - last) - slow) * .06; if (slow > 30 && t > 1) cap = 1.5; } last = now;
      const c = (t % 11) / 11, br = c < .4 ? io(c / .4) : 1 - io((c - .4) / .6); const hi = rest(); let aim = o.intro && !o.quick && t < .25 ? .55 : goal(); if (gone) { aim = 1; gone += dt; }
      if (!begun && (t > 2.2 || tug) && !left.length) fetchAll(hi);
      const kf = gone ? 9 : o.done ? 1.5 : o.intro ? 3.4 : 5, cf = gone ? 5 : o.done ? 2.3 : o.intro ? 3 : 3.4; if (still) { p = aim; v = 0; } else if (t > wait || gone) { v += ((aim + tug - p) * kf - v * cf) * dt; p += v * dt; } if (!hold) tug *= Math.exp(-dt * 4);
      const sway = still ? 0 : (br - .35) * .055 * (1 - .4 * p), s = Math.max(0, Math.min(1, p + sway)) * (N - 1); let i = Math.min(N - 2, Math.floor(s)), f = s - i;
      if (!pics[i] || !pics[i + 1]) { i = near(i); f = 0; } if (!ft && flow) ft = tex(flow, 1);
      sharp(hi); if (large[hi] && ft && big.i !== hi) { if (big.x) gl.deleteTexture(big.x); big = { i: hi, x: tex(large[hi]) }; if (sw > .01 || i < 0) sw = i < 0 ? 1 : 0; }
      const has = big.i === hi && ft, set = has && !hold && Math.abs(p - hi / (N - 1)) < .016 && Math.abs(v) < .05 && !gone; if (i < 0) sw = has ? 1 : 0; else if (still) sw = has ? 1 : 0; else sw += ((set ? 1 : 0) - sw) * (1 - Math.exp(-dt * (set ? 3.2 : 16))); if (sw > .993 && set) sw = 1;
      if (i < 0 && !has) { raf = requestAnimationFrame(frame); return; }
      vis += ((gone > .28 ? 0 : 1) - vis) * (1 - Math.exp(-dt * (gone ? 6 : 2.6))); if (still) vis = 1;
      const land = W > H * 1.1, at = o.at ? o.at(land, W / H) : land ? [.60, .5, 1.12] : [.5, .5, 1], z = (land ? Math.max(H, W * .52) : Math.max(H, W * 1.9)) * at[2] * (1 + (o.intro ? .10 * (1 - io(Math.min(1, t / 2.8))) : 0) + gone * gone * .5), m = o.mask ? o.mask(land) : o.pad ? veil(land, innerHeight <= 560) : FULL, bind = (n, x) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, x); };
      const j = Math.min(N - 1, i + 1), a = sw < .995 && i >= 0 ? get(i) : big.x, b = sw < .995 && i >= 0 ? get(pics[j] ? j : i) : big.x; gl.viewport(0, 0, W, H); gl.useProgram(P); bind(0, a); bind(1, b); bind(2, ft); bind(3, has ? big.x : a);
      gl.uniform2f(U.res, W, H); gl.uniform2f(U.off, W * at[0] - z / 2, H * at[1] - z / 2); gl.uniform2f(U.tile, Math.max(0, i) % 8, Math.floor(Math.max(0, i) / 8)); const h2 = Math.min(N - 2, hi); gl.uniform2f(U.tl2, h2 % 8, Math.floor(h2 / 8)); gl.uniform1f(U.f, ft ? f : 0); gl.uniform1f(U.df, sway * (N - 1)); gl.uniform1f(U.sw, sw); gl.uniform1f(U.t, still ? 0 : t); gl.uniform1f(U.sz, z); gl.uniform1f(U.vis, vis); gl.uniform1f(U.wide, land ? 1 : 0); gl.uniform1f(U.day, !o.intro && light() ? 1 : 0); gl.uniformMatrix3fv(U.hue, false, o.intro ? HUE[''] : HUE[look()] || HUE['']); gl.uniform4f(U.m1, m[0], m[1], m[2], 0); gl.uniform4f(U.m2, m[3], m[4], m[5], m[6]); gl.uniform1f(U.light, o.intro ? Math.exp(-Math.pow((t - 1.5) * 2, 2)) : 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!still || !has || vis < .99) raf = requestAnimationFrame(frame);
    }
    let px = null; const pad = o.pad, dn = e => { if (asleep || !cv.isConnected || e.target.closest('button,a,input,dialog')) return; px = e.clientX; hold = true; if (!begun) fetchAll(rest()); }, mv = e => { if (px == null) return; tug = Math.max(-.5, Math.min(.8, tug + (e.clientX - px) * .0026)); px = e.clientX; }, up = () => { px = null; hold = false; };
    if (pad && !still) { pad.addEventListener('pointerdown', dn); pad.addEventListener('pointermove', mv, { passive: true }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) pad.addEventListener(k, up); }
    const again = () => { cancelAnimationFrame(raf); last = 0; if (!document.hidden && !dead && !asleep) raf = requestAnimationFrame(frame); }, wake = () => { asleep = false; again(); }; document.addEventListener('visibilitychange', again); const rs = still ? new ResizeObserver(again) : null; if (rs) rs.observe(cv); raf = requestAnimationFrame(frame);
    const api = { to(n) { if (n.done && !o.done) { wait = (performance.now() - t0) / 1000 + 1; fetchAll(OPEN); } Object.assign(o, n); sharp(rest()); wake(); }, go() { gone = .001; }, back() { gone = 0; p = goal(); v = 0; vis = 0; wake(); }, get live() { return !dead; }, get dead() { return dead; }, get still() { return still; }, get p() { return p; }, get sharp() { return sw; },
      stop() { if (dead) return; dead = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', again); if (rs) rs.disconnect(); if (pad) { pad.removeEventListener('pointerdown', dn); pad.removeEventListener('pointermove', mv); } const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } };
    return api;
  }
  return { make, url, TIGHT, N };
})();
