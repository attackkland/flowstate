/* The knot. Bands of light strung between two rings; one ring is turned against the other, so together they twist to a waist.
   How tight it is wound says how hard the day was: rest hangs open, a hard day pulls it into a knot. Finish the last set and it comes undone.
   It breathes on an eleven-second cycle, about five and a half breaths a minute. Drag it and it winds up, let go and it springs back.
   RIBBON.make(canvas, { intro }) for the opening screens, { load: 0..3, done, from, text } behind Tonight. Returns { stop, to, go }. */
const RIBBON = (() => {
  const VS = `#version 300 es
precision highp float;
in vec3 a; uniform float t,k,w,asp,f,rx,ry,rz,spin,flow,rev,open,H,pull; uniform vec2 off; out vec3 vn,vp,vt; out float vu,vs,vd,vz,vr;
const float PI=3.14159265;
/* a point on band s, u of the way along it */
vec3 at(float s,float u,float side){ float th=s*2.*PI+spin+side, th2=th+k, al=(u+1.)*.5;
  float R=1.02*(1.+.05*sin(s*2.*PI*2.+t*.31)), R2=1.12*(1.+.05*sin(s*2.*PI*3.-t*.27)); R*=1.+open; R2*=1.+open;
  vec3 P=vec3(R*cos(th),R*sin(th),-H), Q=vec3(R2*cos(th2),R2*sin(th2),H); vec3 p=mix(P,Q,al);
  float b=sin(al*PI); p.xy+=flow*b*vec2(sin(s*2.*PI+t*.42+u*1.7),cos(s*4.*PI-t*.36+u*2.1))*.34;
  p.x+=.20*sin(u*1.5+t*.19); p.y+=.12*cos(u*1.9-t*.16); p.xy*=1.+pull*b; return p; }
vec3 turn(vec3 p){ float c=cos(ry),n=sin(ry); p.xz=mat2(c,n,-n,c)*p.xz; c=cos(rx); n=sin(rx); p.yz=mat2(c,n,-n,c)*p.yz; c=cos(rz); n=sin(rz); p.xy=mat2(c,n,-n,c)*p.xy; return p; }
void main(){ float u=a.x,s=a.y; vec3 p=turn(at(s,u,a.z*w)), q=turn(at(s,u,(a.z+.5)*w+.004)), e=turn(at(s,min(u+.03,1.03),a.z*w));
  vt=normalize(e-p); vn=normalize(cross(vt,q-p)); vz=p.z; p.xy+=off; p.z-=5.2; vp=p; vu=u; vs=s; vd=a.z;
  vr=clamp((rev*1.7-abs(u)*.5-fract(s*7.)*.45)*2.6,0.,1.);
  gl_Position=vec4(p.x*f/asp,p.y*f,(-p.z-1.)/5.5-1.,-p.z); }`;
  const FS = `#version 300 es
precision highp float; in vec3 vn,vp,vt; in float vu,vs,vd,vz,vr; uniform float t,fl,glow,heat,dark,breath; uniform vec3 acc,base,hi,bg; uniform vec2 res; uniform sampler2D mask; uniform float masked; layout(location=0) out vec4 o;
float h(float x){return fract(sin(x*91.17)*43758.5);}
void main(){ vec3 n=normalize(vn), V=normalize(-vp), T=normalize(vt); if(dot(n,V)<0.) n=-n;
  vec3 K=normalize(vec3(-.55,.80,.45)), R=normalize(vec3(.75,.15,-.75)); float id=floor(vs*200.+.5);
  float di=max(dot(n,K),0.), wrap=max((dot(n,K)+.5)/1.5,0.);
  /* satin: the light slides along the threads, not across them */
  vec3 Hk=normalize(K+V), Hr=normalize(R+V); float tk=dot(T,Hk), tr=dot(T,Hr), s1=pow(sqrt(max(0.,1.-tk*tk)),260.)*pow(max(dot(n,Hk),0.),5.), s2=pow(sqrt(max(0.,1.-tr*tr)),34.);
  float fr=pow(1.-abs(dot(n,V)),3.);
  /* warmth gathers at the waist, where it is wound tightest */
  float waist=exp(-vu*vu*5.5), far=smoothstep(1.3,-1.5,vz);
  /* breath: light runs in to the waist as you breathe in, and out along the bands as you breathe out */
  float d=abs(vu)-(1.12-1.12*breath)-.05*(h(id)-.5), pulse=exp(-d*d*42.);
  float spark=fract(h(id+3.)+t*(.035+.03*h(id))), sp=exp(-pow((vu*.5+.5-spark)*16.,2.))*step(.72,h(id+9.));
  vec3 deep=vec3(acc.r*.60,acc.g*.35,acc.b*.42); vec3 c=base*(.06+.38*wrap*wrap)+deep*(.10+.55*waist*heat)*(.3+.7*wrap);
  c+=acc*(di*di*.26+fr*.34+s2*.22)*(.40+.80*waist*heat); c+=hi*(s1*(.35+.70*heat)+.03*s2*s2);
  c+=mix(acc,hi,.22)*pulse*glow*(.2+.8*wrap)*.62; c+=hi*sp*glow*.75;
  c*=mix(1.55,.13,far)*mix(.52,1.,clamp(heat*1.15,0.,1.)); c+=hi*fl*.9*waist;
  float a=smoothstep(1.,.62,abs(vd))*smoothstep(1.,.70,abs(vu))*vr*mix(1.,.72,far);
  if(masked>.5) a*=1.-texture(mask,gl_FragCoord.xy/res).a*(1.-.80*smoothstep(.10,.32,vz));
  if(a<.01) discard; if(dark<.5){ c=mix(bg,clamp(c*.8+bg*.25,0.,1.),.85); a*=mix(.62,.18,far); } o=vec4(c*a,a); }`;
  const QV = `#version 300 es
out vec2 q; void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; gl_Position=vec4(q*2.-1.,0.,1.); }`;
  const BL = `#version 300 es
precision highp float; in vec2 q; uniform sampler2D s; uniform vec2 d; uniform float cut; out vec4 o;
void main(){ vec3 c=vec3(0.); float w=0.; for(int i=-6;i<=6;i++){ float g=exp(-float(i*i)/13.); vec3 x=texture(s,q+d*float(i)).rgb; if(cut>0.) x*=smoothstep(cut,cut+.35,max(x.r,max(x.g,x.b))); c+=x*g; w+=g; } o=vec4(c/w,1.); }`;
  const CP = `#version 300 es
precision highp float; in vec2 q; uniform sampler2D s,b1,b2,mask; uniform float t,dark,masked; uniform vec2 res; out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){ vec4 c=texture(s,q); float m=masked>.5?texture(mask,q).a:0.; vec3 g=(texture(b1,q).rgb*.55+texture(b2,q).rgb*.85)*dark*(1.-.8*m);
  vec3 x=c.rgb+g; x=x*(1.+x*.10)/(1.+x*.42); float a=clamp(max(c.a,max(g.r,max(g.g,g.b))),0.,1.); x+=(h(gl_FragCoord.xy+fract(t)*97.)-.5)*.020*a; o=vec4(clamp(x,0.,a),a); }`;
  const hex = s => { s = (s || '').trim(); const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(s); if (m) return [1, 2, 3].map(i => parseInt(m[i], 16) / 255); const r = /rgba?\(([^)]+)\)/.exec(s); return r ? r[1].split(/[ ,]+/).slice(0, 3).map(v => +v / 255) : [.85, .2, .25]; };
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), ease = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3), io = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (10 - 15 * x + 6 * x * x);
  /* load -> turn of one ring against the other. At a half turn the bands all meet in the middle. */
  const TWIST = [1.05, 1.75, 2.30, 2.72], OPEN = .42;

  function make(cv, o = {}) {
    const gl = cv.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false, depth: false }), none = { stop() {}, to() {}, go() {}, back() {}, live: false };
    if (!gl) return none;
    const prog = (v, f) => { const p = gl.createProgram(); for (const [ty, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('ribbon', gl.getProgramInfoLog(p)); return null; } const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); } return { p, u }; };
    const A = prog(VS, FS), B = prog(QV, BL), C = prog(QV, CP); if (!A || !B || !C) return none;
    const N = 72, M = 44, v = [], ix = [];
    for (let i = 0; i < N; i++) for (let j = 0; j <= M; j++) { const u = -1 + 2 * j / M; v.push(u, i / N, -1, u, i / N, 1); if (j) { const b = (i * (M + 1) + j) * 2; ix.push(b - 2, b - 1, b, b - 1, b + 1, b); } }
    const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null); const vq = gl.createVertexArray();
    /* the app's own colours: its accent for the rim and the running light, a stone grey for the bands */
    const st = getComputedStyle(cv), acc = hex(o.acc || st.getPropertyValue('--acc')), ink = hex(st.getPropertyValue('--ink') || '#fff'), bg = hex(o.bg || st.getPropertyValue('--bg') || '#000'), dark = (bg[0] + bg[1] + bg[2]) / 3 < .5, lin = c => c.map(x => Math.pow(x, 1.35));
    const base = dark ? [.17, .165, .175] : mix(bg, ink, .20), hi = dark ? mix([1, .90, .84], acc, .16) : mix([1, 1, 1], acc, .25), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0, t0 = performance.now(), W = 0, H = 0, dead = false, q = 1, slow = 0, last = 0, tg = null, away = 0;
    const tex = (w, h) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, z] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, z); return x; };
    const target = (w, h) => { const x = tex(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); return { x, f, w, h }; };
    const mk = tex(1, 1); gl.bindTexture(gl.TEXTURE_2D, mk); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); let mkey = '', masked = 0;
    function size() {
      const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1) * q, w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d)); if (w === W && h === H && tg) return; W = w; H = h; cv.width = w; cv.height = h; mkey = '';
      if (tg) { gl.deleteFramebuffer(tg.ms); gl.deleteRenderbuffer(tg.c); gl.deleteRenderbuffer(tg.d); for (const k of ['full', 'a', 'b', 'e', 'g']) { gl.deleteTexture(tg[k].x); gl.deleteFramebuffer(tg[k].f); } }
      const S = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), rb = f => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, S, f, w, h); return b; }; const c = rb(gl.RGBA8), dp = rb(gl.DEPTH_COMPONENT24), ms = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, dp);
      const f = (n) => target(Math.max(1, Math.round(w / n)), Math.max(1, Math.round(h / n))); tg = { ms, c, d: dp, full: f(1), a: f(4), b: f(4), e: f(10), g: f(10) };
    }
    /* the big time on Tonight stands inside the knot: bands behind it are hidden by the figures, bands in front pass over them */
    function letters() {
      const el = o.text && document.querySelector(o.text); if (!el || !el.isConnected) { masked = 0; return; } const nd = el.firstChild; if (!nd || nd.nodeType !== 3) { masked = 0; return; } const r0 = cv.getBoundingClientRect(), s = nd.data, rg = document.createRange(), box = [], cs = getComputedStyle(el); for (let i = 0; i < s.length; i++) { rg.setStart(nd, i); rg.setEnd(nd, i + 1); const b = rg.getBoundingClientRect(); box.push([b.left - r0.left, b.top - r0.top, b.width, b.height]); }
      const key = s + cs.fontSize + W + box.map(b => b.map(x => x.toFixed(1))).join(); if (key === mkey) return; mkey = key; const c = document.createElement('canvas'), kx = W / r0.width; c.width = W; c.height = H; const x = c.getContext('2d'); x.scale(kx, kx); x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; x.textBaseline = 'alphabetic'; try { x.fontVariantNumeric = 'tabular-nums'; } catch (e) {}
      const m = x.measureText('0'), as = m.fontBoundingBoxAscent, ds = m.fontBoundingBoxDescent, ls = parseFloat(cs.letterSpacing) || 0; for (let i = 0; i < s.length; i++) { const [l, tp, w, h] = box[i], g = x.measureText(s[i]).width; x.fillText(s[i], l + (w - ls - g) / 2, tp + (h - as - ds) / 2 + as); }
      gl.bindTexture(gl.TEXTURE_2D, mk); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); masked = 1;
    }
    const pass = (P, to, src, dx, dy, cut) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, to.w, to.h); gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(P.u.s, 0); gl.uniform2f(P.u.d, dx, dy); gl.uniform1f(P.u.cut, cut || 0); gl.drawArrays(gl.TRIANGLES, 0, 3); };

    /* ---- how it moves: the wind has weight and spring, so nothing ever snaps */
    const goal = () => o.done ? OPEN : TWIST[Math.max(0, Math.min(3, o.load == null ? 2 : o.load))]; let wind = o.from != null ? o.from : o.intro ? .3 : goal(), wv = 0, spin = 0, sv = 0, tug = 0, hold = false, gone = 0, seen = 0, asleep = false, heat = o.done ? .15 : 1, wait = 0;
    function frame(now) {
      if (dead) return; if (!cv.isConnected) { if (o.keep) { asleep = true; return; } if (seen++ > 4 || t0 + 4000 < now) return api.stop(); raf = requestAnimationFrame(frame); return; } seen = 9; size(); if (o.text && (away++ % 20 === 0)) letters();
      const t = o.clock ? o.clock() : still ? 5.2 : (now - t0) / 1000, dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
      if (!o.clock && !still && !window.__full) { slow = slow * .95 + dt * .05; if (slow > .026 && q > .7 && t > 3) { q = Math.max(.7, q * .85); slow = .016; } }
      /* breathing: four parts in, six parts out */
      const c = (t % 11) / 11, breath = c < .4 ? io(c / .4) : 1 - io((c - .4) / .6);
      let aim = goal(); if (o.intro) aim = t < .5 ? .3 : 2.5; if (gone) aim = .15; const kf = o.done || gone ? 1.6 : o.intro ? 3.2 : 5, cf = o.done ? 2.3 : o.intro ? 2.5 : 1.9;
      if (t > wait || gone) { const n = still ? 60 : 1; for (let i = 0; i < n; i++) { wv += ((aim + tug - wind) * kf - wv * cf) * dt; wind += wv * dt; } if (still) { wind = aim; wv = 0; } }
      if (!hold) tug *= Math.exp(-dt * 5); sv += ((gone ? 5 : .055) - sv) * (1 - Math.exp(-dt * (gone ? 2.5 : 1.1))); spin += sv * dt; heat += ((o.done ? .15 : 1) - heat) * (1 - Math.exp(-dt * .7));
      const land = W > H * 1.15, tight = Math.max(0, Math.min(1, (wind - .4) / 2.4)), k = wind + (breath - .5) * (.16 + .10 * (1 - tight)), rev = still ? 1 : ease(t / (o.intro ? 2.0 : 1.5)), fl = o.intro ? Math.exp(-Math.pow((t - 2.25) * 3.1, 2)) : gone ? Math.min(1, gone * 1.2) : 0; if (gone) gone += dt;
      let rx = .50 + .05 * Math.sin(t * .13), ry = 1.22 + .10 * Math.sin(t * .09), rz = .98 + .05 * Math.sin(t * .11), z = o.zoom || 1, ox = 0, oy = 0; if (land) { rz -= .62; }
      if (o.intro) { ry += .30 * (1 - ease(t / 2.4)); z *= 1 + .25 * (1 - ease(t / 2.6)); } if (o.at) { const p = o.at(land, W / H); ox = p[0]; oy = p[1]; z *= p[2] || 1; }
      if (!o.intro && !gone) { const l = 1 - tight; z *= 1 - .20 * l; ox += (land ? .3 : .62) * l; }
      const P = o.clock && window.__P; if (P) { if (P.rx != null) rx = P.rx; if (P.ry != null) ry = P.ry; if (P.rz != null) rz = P.rz; if (P.ox != null) ox = P.ox; if (P.oy != null) oy = P.oy; if (P.z) z = P.z; }
      const kk = P && P.k != null ? P.k : k, f = (land ? 3.0 : 2.55 * Math.max(.72, Math.min(1, W / H / .46))) * z * (1 + gone * gone * 1.6), U = A.u;
      gl.disable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, tg.ms); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(A.p); gl.bindVertexArray(va);
      for (const [n, x] of [['t', t], ['k', kk], ['w', Math.PI / N * .56], ['asp', W / H], ['f', f], ['rx', rx], ['ry', ry], ['rz', rz], ['spin', spin], ['flow', .10 + .75 * (1 - tight) + (gone ? gone * .6 : 0)], ['rev', rev], ['open', gone * .5], ['H', 2.05], ['pull', 0], ['fl', fl], ['glow', (dark ? 1 : .55) * (o.done ? .45 : 1)], ['heat', heat * (.35 + .85 * tight)], ['dark', dark ? 1 : 0], ['breath', breath], ['masked', gone ? 0 : masked]]) if (U[n]) gl.uniform1f(U[n], x);
      gl.uniform2f(U.off, ox, oy); gl.uniform2f(U.res, W, H); gl.uniform3fv(U.acc, lin(acc)); gl.uniform3fv(U.base, base); gl.uniform3fv(U.hi, hi); gl.uniform3fv(U.bg, bg); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, mk); gl.uniform1i(U.mask, 3); gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_SHORT, 0);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, tg.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, tg.full.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(vq);
      if (dark) { const { a, b, e, g } = tg; pass(B, a, tg.full.x, 1.2 / a.w, 0, .34); pass(B, b, a.x, 0, 1.2 / a.h); pass(B, e, b.x, 1.5 / e.w, 0); pass(B, g, e.x, 0, 1.5 / e.h); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(C.p); [['s', tg.full.x], ['b1', tg.b.x], ['b2', tg.g.x], ['mask', mk]].forEach(([n, x], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(C.u[n], i); }); gl.uniform1f(C.u.t, t); gl.uniform1f(C.u.dark, dark ? 1 : 0); gl.uniform1f(C.u.masked, gone ? 0 : masked); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!still || o.clock) raf = requestAnimationFrame(frame);
    }
    /* a hand on it: sideways winds and turns it, and it springs back when you let go */
    let px = null; const pad = o.pad, dn = e => { if (asleep || !cv.isConnected || e.target.closest('button,a,input,dialog')) return; px = e.clientX; hold = true; }, mv = e => { if (px == null) return; const d = e.clientX - px; px = e.clientX; tug = Math.max(-1.1, Math.min(.9, tug + d * .006)); sv = Math.max(-3, Math.min(3, sv + d * .02)); }, up = () => { px = null; hold = false; };
    if (pad && !still) { pad.addEventListener('pointerdown', dn); pad.addEventListener('pointermove', mv); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) pad.addEventListener(k, up); }
    const vis = () => { cancelAnimationFrame(raf); last = 0; if (!document.hidden && !dead && !asleep) raf = requestAnimationFrame(frame); };
    document.addEventListener('visibilitychange', vis); raf = requestAnimationFrame(frame); const rs = still ? new ResizeObserver(vis) : null; if (rs) rs.observe(cv);
    const wake = () => { asleep = false; last = 0; mkey = ''; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); };
    const api = { to(n) { if (n.done && !o.done) wait = (performance.now() - t0) / 1000 + 1.1; Object.assign(o, n); wake(); }, back() { if (gone) { gone = 0; wind = .3; wv = 0; sv = .055; t0 = performance.now(); } }, get live() { return !dead; }, get dead() { return dead; }, stop() { if (dead) return; dead = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); if (rs) rs.disconnect(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }, go() { gone = .001; }, get wind() { return wind; }, get still() { return still; } };
    return api;
  }
  return { make, TWIST, OPEN };
})();
