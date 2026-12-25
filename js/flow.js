/* The band: a stream of light that runs from head to foot.
   A hard day jams it: at the sore place the threads tangle into a knot, the light queues up above it, slows and turns white hot, and little gets through below.
   Finishing the last set lets it go: the knot opens, the stream widens and runs evenly.
   Nothing here is a picture. Every thread is drawn on the phone itself, so it is sharp on any screen and weighs almost nothing to load.
   make(canvas, { load 0-3, knot 0-1 (where on the body), done, intro, quick, pad, keep, at, mask }) -> to, go, back, stop */
const FLOW = (() => {
  const JAM = [.08, .34, .74, 1], N = 13, SEG = 112;
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const PH = Array.from({ length: N * 8 }, () => rnd() * 6.2832), WD = Array.from({ length: N }, () => 1 + .28 * rnd());
  /* the camera the first film was shot with */
  const M = (() => { const a = 14 * Math.PI / 180, b = 35 * Math.PI / 180, X = [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]], Y = [[Math.cos(b), 0, Math.sin(b)], [0, 1, 0], [-Math.sin(b), 0, Math.cos(b)]], R = Y.map(r => [0, 1, 2].map(j => r[0] * X[0][j] + r[1] * X[1][j] + r[2] * X[2][j])); return new Float32Array([0, 1, 2].flatMap(j => R.map(r => r[j]))); })();
  const VS = `#version 300 es
precision highp float;in vec4 a,b;uniform vec4 ph[${N * 2}];uniform float wd[${N}];uniform mat3 M;uniform vec2 res,c;uniform float zoom,sec,k,open,wide,px;out vec2 q;out vec2 e;
vec3 at(float V){int i=int(a.x);vec4 p=ph[i*2],r=ph[i*2+1];float T=sec*.55,Q=a.y+.03*sin(V*3.+a.x),s=min(abs(V),1.35),S=min(s,1.),tw=2.3+.7*k-1.6*open+.10*sin(T),waist=.30-.17*k+.40*open+.03*sin(T),R=sqrt(waist*waist+pow(1.25*sin(S*1.461),2.))+max(0.,s-1.)*.5,sq=sqrt(max(0.,1.-pow(R/1.325,2.)));
 float th=6.28318*(a.x+Q*wd[i]*1.12)/${N}.+tw*sin(V*1.5708)*.525+.05*sin(V*2.1+p.x+T)*s,g=1.3*sin(V*1.7+p.z),f=sin(8.4823*Q+p.y+g+.35*sin(T+p.w)),f2=sin(18.2212*Q+r.x+1.1*V+.4*sin(T+r.y));
 float u=R+((.030+.105*sq)*f+(.010+.028*sq)*f2)*(1.-.6*k*exp(-s*s*30.))+.13*pow(2.*abs(Q),3.)*sin(V*2.6+r.z+T)*(.25+.75*s)+.10*pow(s,1.5)*sin(V*2.4+r.w-T)+.05*s*sin(V*4.3+p.w+T);
 th+=.033*sq*cos(8.4823*Q+p.y+g)/max(R,.3);
 /* the knot: threads wind round one another in a small tight ball */
 float n=(1.-smoothstep(.07,.21,s))*k,w=(b.z-.5),ball=sqrt(max(.04,1.-pow(s/.17,2.)));th+=w*10.5*smoothstep(-.17,.17,V)*k;u=mix(u,(.03+.36*pow(b.w,.6)*(.86+.14*sin(T*1.7+b.z*20.)))*ball,n*.94);float z=2.9*V+.10*s*sin(5.0265*Q+r.y+T)+n*ball*.17*sin(b.w*31.+V*17.+T*.6);
 return vec3(u*cos(th),u*sin(th),z);}
vec3 eye(float V){vec3 p=M*at(V)-vec3(.1,-7.,.0);return p;}
vec2 scr(vec3 p){return vec2(p.x,p.z)/p.y*zoom;}
void main(){float side=float(gl_VertexID&1)*2.-1.,v=float(gl_VertexID>>1)/${SEG}.;
 /* more bends where the knot is */float V=v*2.-1.;float lin=mix(.45,.10,k);V=-1.3*(V*abs(V)*(1.-lin)+V*lin);
 vec3 p=eye(V),p2=eye(V-.006);vec2 s=scr(p),d=normalize(scr(p2)-s+1e-6),nn=vec2(-d.y,d.x);float dep=p.y;
 float U=.5-V/2.6,g=fract(U+k*.20*tanh((U-.5)/.045)*(1.-open)-sec*a.z*(.30+.16*open)+a.w),pulse=exp(-(1.-g)/b.y)+exp(-g/.012);
 float K=k*(1.-open),n=exp(-V*V*70.)*K,below=smoothstep(.50,.57,U),q2=mix(1.,.20,K*below)*(1.+.30*K*(1.-below)*smoothstep(.15,.5,U))*mix(1.,.40,n);
 float hot=clamp(pulse*.75*clamp(b.x,.4,1.6)*(1.-.35*open)*mix(1.,.45,K*below)+n*(.28+.5*b.w*b.w),0.,1.3),near=clamp(1.25-(dep-6.1)*.62,.12,1.5);
 float I=min(b.x,3.2)*(.13+.05*sin(V*9.+a.y*20.)+pulse*(1.15-.35*open))*near*q2*(.16+.34*pow(min(pulse,1.6),2.)+n*.10)*(1.+n*.18*sin(sec*1.9));
 float r=(.62+abs(dep-6.6)*1.25)*px;vec2 o=s+nn*side*r*2.;q=vec2(side*2.,0.);e=vec2(I,I*hot)*(.62*px/r);
 gl_Position=vec4((c+vec2(o.x,-o.y))/res*2.-1.,0.,1.);gl_Position.y=-gl_Position.y;}`;
  const FS = `#version 300 es
precision highp float;in vec2 q;in vec2 e;uniform float gain;out vec4 o;void main(){float f=exp(-q.x*q.x*1.1);o=vec4(e*f*gain,0.,1.);}`;
  const QV = `#version 300 es
out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(q*2.-1.,0.,1.);}`;
  const BL = `#version 300 es
precision highp float;in vec2 q;uniform sampler2D A;uniform vec2 d;out vec4 o;void main(){vec4 s=texture(A,q)*.196;s+=(texture(A,q+d*1.41)+texture(A,q-d*1.41))*.297;s+=(texture(A,q+d*3.29)+texture(A,q-d*3.29))*.094;s+=(texture(A,q+d*5.2)+texture(A,q-d*5.2))*.011;o=s;}`;
  const FN = `#version 300 es
precision highp float;in vec2 q;uniform sampler2D A,B,C;uniform vec2 res,kn;uniform float ig,vis,day,jam,sec;uniform mat3 hue;uniform vec4 m1,m2;out vec4 o;
vec3 ramp(float e){vec3 a=vec3(.95,.020,.022),b=vec3(1.,.13,.06),c=vec3(1.,.70,.46);return mix(mix(a,b,clamp(e/.55,0.,1.)),c,clamp((e-.55)/.7,0.,1.));}
void main(){vec2 p=vec2(q.x,1.-q.y);vec2 s=texture(A,q).rg*ig,g=texture(B,q).rg*ig*1.15+texture(C,q).rg*ig*1.5;
 /* the heat of a jam, breathing slowly */float r=length((p*res-kn)/res.y);float h=jam*(.26*exp(-r*r*620.)+.085*exp(-r*r*40.))*(.86+.14*sin(sec*1.9));
 vec3 L=ramp(s.y/max(s.x,1e-4))*s.x*1.25+ramp(g.y/max(g.x,1e-4)*.7)*g.x*.62+vec3(1.,.16,.07)*h;L=pow(1.-exp(-L),vec3(.80));
 float x=m1.x>.5?p.x:p.y,f=mix(m1.y,m1.z,clamp((x-m2.x)/max(m2.y-m2.x,1e-4),0.,1.)*(1.-clamp((x-m2.z)/max(m2.w-m2.z,1e-4),0.,1.)))*vis;
 float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5;
 if(day>.5){/* on paper light becomes ink: the hotter, the deeper */float I=1.-exp(-(s.x*1.9+g.x*.34)),w=clamp(s.y/max(s.x,1e-4),0.,1.2);vec3 ink=mix(vec3(.83,.13,.15),vec3(.52,.02,.05),smoothstep(.2,1.,w));float al=clamp(I+h*.8,0.,1.)*f;o=vec4(ink*al,al);return;}
 L=clamp(hue*L,0.,1.)*f+n/255.;L=max(L,0.);o=vec4(L,max(L.r,max(L.g,L.b)));}`;
  const none = { to() { }, go() { }, back() { }, stop() { }, get live() { return false; }, get dead() { return false; }, get still() { return true; } };
  const look = () => document.documentElement.dataset.look || '', light = () => /giay|bien/.test(look());
  const tint = (h, s, l) => { const c = Math.cos(h * Math.PI / 180), n = Math.sin(h * Math.PI / 180), H = [[.213 + c * .787 - n * .213, .715 - c * .715 - n * .715, .072 - c * .072 + n * .928], [.213 - c * .213 + n * .143, .715 + c * .285 + n * .140, .072 - c * .072 - n * .283], [.213 - c * .213 - n * .787, .715 - c * .715 + n * .715, .072 + c * .928 + n * .072]], S = [[.213 + .787 * s, .715 - .715 * s, .072 - .072 * s], [.213 - .213 * s, .715 + .285 * s, .072 - .072 * s], [.213 - .213 * s, .715 - .715 * s, .072 + .928 * s]]; return new Float32Array([0, 1, 2].flatMap(j => [0, 1, 2].map(i => l * (S[i][0] * H[0][j] + S[i][1] * H[1][j] + S[i][2] * H[2][j])))); };
  const HUE = { reu: tint(70, .62, 1.25), hoang: tint(14, .85, 1.12), '': tint(0, 1, 1) };
  /* where the light gives way to words: [along x, faintest, strongest, in from, in to, out from, out to] */
  const FULL = [0, 1, 1, -2, -1, 8, 9], veil = land => !light() ? land ? FULL : [0, .55, 1, .24, .42, 8, 9] : land ? [1, .25, 1, .10, .40, 8, 9] : [0, .30, 1, .26, .42, 8, 9];
  /* where the knot sits: high for a shoulder, low for an ankle, always clear of the words */
  const spot = (land, r, ky) => land ? r > 1.9 ? [.385, .40 + .16 * ky, .92] : [.74, .38 + .2 * ky, 1] : [.54, .43 + .11 * ky, 1];
  function make(cv, o = {}) {
    let pos = null;
    let gl; try { gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: !!o.shot }); } catch (e) { } if (!gl) return none;
    const half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'), gain = half ? 1 : .3;
    const prog = (v, f, names) => { const p = gl.createProgram(); for (const [ty, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(ty); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); } gl.bindAttribLocation(p, 0, 'a'); gl.bindAttribLocation(p, 1, 'b'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('flow', gl.getProgramInfoLog(p)); return null; } const u = {}; for (const n of names.split(' ')) u[n] = gl.getUniformLocation(p, n); return { p, u }; };
    const L = prog(VS, FS, 'ph wd M res c zoom sec k open wide px gain'), Bl = prog(QV, BL, 'A d'), F = prog(QV, FN, 'A B C res kn ig vis day jam sec hue m1 m2'); if (!L || !Bl || !F) return none;
    const small = Math.min(screen.width, screen.height) < 700, NT = small ? 480 : 820; seed = 77; const D = new Float32Array(NT * 8); for (let i = 0; i < NT; i++) D.set([Math.floor(rnd() * N), rnd() - .5, .25 + .5 * rnd(), rnd(), Math.min(4, Math.pow(1 - rnd(), -1 / 2.2) - 1 + .25), .10 + .22 * rnd(), rnd(), rnd()], i * 8);
    const va = gl.createVertexArray(), empty = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, D, gl.STATIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.useProgram(L.p); gl.uniform4fv(L.u.ph, new Float32Array(PH)); gl.uniform1fv(L.u.wd, new Float32Array(WD)); gl.uniformMatrix3fv(L.u.M, false, M);
    /* one sheet at full size, two small ones for the glow */
    const sheet = (w, h) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); if (half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
    let S = null; const drop = () => { if (S) for (const x of Object.values(S)) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } S = null; };
    const jam = () => o.done ? 0 : JAM[Math.max(0, Math.min(3, o.load == null ? 2 : o.load))], still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0, dead = false, asleep = false, seen = 0, t0 = performance.now(), last = 0, drawn = 0, W = 0, H = 0, cap = 2, slow = 0, share = 1, k = o.intro && !o.quick && !still ? .04 : jam(), vk = 0, open = o.done ? 1 : 0, vo = 0, ky = o.knot == null ? .5 : o.knot, hold = 0, held = false, gone = 0, vis = 0, sec = 40;
    function size() { const d = Math.min(cap, devicePixelRatio || 1), w = Math.max(1, Math.round(cv.clientWidth * d)), h = Math.max(1, Math.round(cv.clientHeight * d)); if (w === W && h === H && S) return; W = cv.width = w; H = cv.height = h; drop(); const a = Math.ceil(w / 4), b = Math.ceil(h / 4), c = Math.ceil(w / 14), e = Math.ceil(h / 14); S = { a: sheet(w, h), b: sheet(a, b), b2: sheet(a, b), c: sheet(c, e), c2: sheet(c, e) }; }
    const io = x => x * x * (3 - 2 * x), hid = () => o.keep && document.querySelector('#player[open],#hello:not(.bye)');
    const place = () => { const land = W > H * 1.1; return o.at ? o.at(land, W / H, ky) : o.intro && land ? [.74, .38 + .2 * ky, 1] : spot(land, W / H, ky); };
    function frame(now) {
      if (dead) return; if (!cv.isConnected) { if (o.keep) { asleep = true; return; } if (seen++ > 4 || t0 + 4000 < now) return api.stop(); raf = requestAnimationFrame(frame); return; } seen = 9;
      /* nothing is drawn behind the greeting or the practice */ if (hid()) { last = 0; setTimeout(() => { if (!dead && !asleep) raf = requestAnimationFrame(frame); }, 180); return; }
      const t = (now - t0) / 1000, calm = !gone && !held && t > 3.4 && Math.abs(vo) < .02 && Math.abs(vk) < .02; if (calm && now - drawn < 30 && !still && !o.shot) { raf = requestAnimationFrame(frame); return; }
      const dt = last ? Math.min(.05, (now - last) / 1000) : .016; if (last && cap > 1.4) { slow += ((now - last) - slow) * .05; if (slow > 42 && t > 1.5) { /* too much for this phone: fewer threads first, then a little less sharp */ if (share > .6) share -= .2; else cap = Math.max(1.4, cap * .85); slow = 30; } } last = drawn = now; size();
      /* a finger on the screen eases the knot, the way a hand on a tight muscle does */ hold += ((held ? 1 : 0) - hold) * (1 - Math.exp(-dt * (held ? 1.1 : 1.8)));
      const aim = o.intro && !o.quick && t < .5 ? .04 : jam(), oa = o.done || gone ? 1 : 0; if (still || o.shot) { k = jam(); open = oa; vis = 1; } else { vk += ((aim - k) * (o.done ? 2 : 4.2) - vk * 3.6) * dt; k += vk * dt; vo += ((oa - open) * (gone ? 9 : 1.7) - vo * (gone ? 5 : 2.4)) * dt; open += vo * dt; if (gone) gone += dt; vis += ((gone > .3 ? 0 : 1) - vis) * (1 - Math.exp(-dt * (gone ? 6 : 2.4))); }
      if (o.knot != null) ky += (o.knot - ky) * (1 - Math.exp(-dt * 3)); if (o.shot) ky = o.knot == null ? .5 : o.knot;
      const J = Math.max(0, Math.min(1, k * (1 - .72 * hold))), O = Math.max(0, Math.min(1.1, open + .25 * hold)); sec += still ? 0 : dt * (1 + .5 * hold);
      const goal = place(); pos = pos && !still && !o.shot && pos.land === W > H * 1.1 ? Object.assign(goal.map((v, i) => pos[i] + (v - pos[i]) * (1 - Math.exp(-dt * 3.2))), { land: pos.land }) : Object.assign(goal.slice(), { land: W > H * 1.1 }); const at = pos, land = W > H * 1.1, z = (land ? Math.max(H, W * .52) : Math.max(H, W * 1.9)) * at[2] * (1 + (o.intro && !still ? .10 * (1 - io(Math.min(1, t / 2.8))) : 0) + gone * gone * .6), x = W * at[0], y = H * at[1], zoom = z * 1.667;
      gl.bindVertexArray(va); gl.useProgram(L.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0); gl.uniform1f(L.u.zoom, zoom); gl.uniform1f(L.u.sec, sec); gl.uniform1f(L.u.k, J); gl.uniform1f(L.u.open, O); gl.uniform1f(L.u.gain, gain * (small ? 1.35 : 1) / share); gl.uniform2f(L.u.res, W, H); gl.uniform2f(L.u.c, x, y);
      const d = W / cv.clientWidth; gl.bindFramebuffer(gl.FRAMEBUFFER, S.a.f); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(L.u.px, Math.max(1, d * .82)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, Math.round(NT * share));
      gl.disable(gl.BLEND); gl.bindVertexArray(empty); gl.useProgram(Bl.p); gl.uniform1i(Bl.u.A, 0); gl.activeTexture(gl.TEXTURE0); const pass = (from, to, dx, dy) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, to.w, to.h); gl.bindTexture(gl.TEXTURE_2D, from.t); gl.uniform2f(Bl.u.d, dx, dy); gl.drawArrays(gl.TRIANGLES, 0, 3); };
      pass(S.a, S.b2, 1 / S.b.w, 0); pass(S.b2, S.b, 0, 1 / S.b.h); pass(S.b, S.c2, 1.5 / S.c.w, 0); pass(S.c2, S.c, 0, 1.5 / S.c.h); pass(S.c, S.c2, 2.4 / S.c.w, 0); pass(S.c2, S.c, 0, 2.4 / S.c.h);
      const m = o.mask ? o.mask(land) : o.pad ? veil(land) : FULL; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(F.p); [S.a, S.b, S.c].forEach((s, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, s.t); }); gl.uniform1i(F.u.A, 0); gl.uniform1i(F.u.B, 1); gl.uniform1i(F.u.C, 2); gl.uniform2f(F.u.res, W, H); gl.uniform2f(F.u.kn, x, y); gl.uniform1f(F.u.ig, 1 / gain); gl.uniform1f(F.u.vis, vis); gl.uniform1f(F.u.day, !o.intro && light() ? 1 : 0); gl.uniform1f(F.u.jam, J * (1 - Math.min(1, O))); gl.uniform1f(F.u.sec, sec); gl.uniformMatrix3fv(F.u.hue, false, o.intro ? HUE[''] : HUE[look()] || HUE['']); gl.uniform4f(F.u.m1, m[0], m[1], m[2], 0); gl.uniform4f(F.u.m2, m[3], m[4], m[5], m[6]); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
      if (!still && !o.shot) raf = requestAnimationFrame(frame);
    }
    const pad = o.pad, dn = e => { if (asleep || !cv.isConnected || e.target.closest('button,a,input,dialog')) return; held = true; }, up = () => { held = false; }; if (pad && !still) { pad.addEventListener('pointerdown', dn); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) pad.addEventListener(n, up); }
    const again = () => { cancelAnimationFrame(raf); last = 0; if (!document.hidden && !dead && !asleep) raf = requestAnimationFrame(frame); }, wake = () => { asleep = false; again(); }; document.addEventListener('visibilitychange', again); const rs = still ? new ResizeObserver(again) : null; if (rs) rs.observe(cv); if (!o.shot) raf = requestAnimationFrame(frame);
    const api = { to(n) { Object.assign(o, n); wake(); }, go() { gone = .001; }, back() { gone = 0; open = o.done ? 1 : 0; vo = 0; vis = 0; wake(); }, shot(n, s) { Object.assign(o, n); if (s) sec = s; frame(performance.now()); }, get live() { return !dead; }, get dead() { return dead; }, get still() { return still; }, get p() { return open; }, get k() { return k; },
      stop() { if (dead) return; dead = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', again); if (rs) rs.disconnect(); if (pad) pad.removeEventListener('pointerdown', dn); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } };
    return api;
  }
  return { make, JAM, spot };
})();
