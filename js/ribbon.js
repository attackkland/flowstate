/* The flow ribbon: a few dozen straight bands laid across a saddle, so together they twist like one surface.
   Lit in real time (a warm key from above, the app's red as a rim from behind), light runs along each band,
   and the twist breathes on an eleven-second cycle, about five and a half breaths a minute.
   RIBBON.make(canvas, { intro: true }) for the entry screen, { calm: true } behind Tonight. Returns { stop }. */
const RIBBON = (() => {
  const VS = `attribute vec3 a; uniform float t,k,w,asp,f,rx,ry,rz,amp,c0,ox,oy; varying vec3 vn,vp; varying float vu,vs,vd;
  /* straight lines between two circles, the far circle turned by k: a hyperboloid's rulings, the twist in the picture */
  void main(){ float u=a.x, s=a.y, al=(u+1.)*.5, R=1.05, Hh=1.75;
    float th=c0+s*1.6+amp+a.z*w, th2=th+k;
    vec3 P=vec3(R*cos(th),R*sin(th),-Hh), Q=vec3(R*cos(th2),R*sin(th2),Hh), p=mix(P,Q,al);
    vec3 du=Q-P, dt=mix(vec3(-R*sin(th),R*cos(th),0.),vec3(-R*sin(th2),R*cos(th2),0.),al), n=normalize(cross(du,dt));
    float c=cos(ry),sn=sin(ry); p.xz=mat2(c,sn,-sn,c)*p.xz; n.xz=mat2(c,sn,-sn,c)*n.xz;
    c=cos(rx); sn=sin(rx); p.yz=mat2(c,sn,-sn,c)*p.yz; n.yz=mat2(c,sn,-sn,c)*n.yz;
    c=cos(rz); sn=sin(rz); p.xy=mat2(c,sn,-sn,c)*p.xy; n.xy=mat2(c,sn,-sn,c)*n.xy;
    p.x+=ox; p.y+=oy; p.z-=4.2; vp=p; vn=n; vu=u; vs=s; vd=a.z;
    gl_Position=vec4(p.x*f/asp,p.y*f,(-p.z-1.)/9.,-p.z); }`;
  const FS = `precision highp float; varying vec3 vn,vp; varying float vu,vs,vd; uniform float t,rev,fl,glow; uniform vec3 acc,base,hi;
  float h(float x){return fract(sin(x*91.17)*43758.5);}
  void main(){ vec3 n=normalize(vn), V=normalize(-vp); if(dot(n,V)<0.) n=-n;
    vec3 K=normalize(vec3(-.45,.75,.55)), R=normalize(vec3(.7,-.2,-.65));
    float di=max(dot(n,K),0.), sp=pow(max(dot(reflect(-K,n),V),0.),46.), fr=pow(1.-abs(dot(n,V)),2.6), rim=pow(max(dot(n,R),0.),1.5);
    float id=floor((vs+1.)*40.+.5), d=fract((vu+1.)*.5*.8-t*(.06+.04*h(id))+h(id+3.)), pulse=exp(-pow((d-.5)*10.,2.));
    float band=.55+.45*smoothstep(-1.,1.,vs*.8+vu*.35);
    vec3 c=base*(.25+.55*di)+acc*(di*.5*band+rim*.85+fr*.4)+hi*sp*.9+acc*pulse*glow*(.35+.65*di)+hi*pulse*glow*.25;
    c*=mix(1.15,.3,smoothstep(-1.,1.2,-vp.z-4.2));
    float a=smoothstep(1.,.55,abs(vd))*smoothstep(1.,.8,abs(vu));
    float rv=clamp((rev*1.6-(vs+1.)*.5*.9-(vu+1.)*.18)*3.,0.,1.); a*=rv;
    c+=hi*fl*.7*exp(-abs(vu)*2.);
    gl_FragColor=vec4(c*a,a); }`;
  const hex = s => { s = (s || '').trim(); const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(s); if (m) return [1, 2, 3].map(i => parseInt(m[i], 16) / 255); const r = /rgba?\(([^)]+)\)/.exec(s); return r ? r[1].split(',').slice(0, 3).map(v => +v / 255) : [.85, .2, .25]; };
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

  function make(cv, o = {}) {
    const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
    if (!gl) return { stop() {} };
    const sh = (ty, src) => { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return { stop() {} };
    gl.useProgram(pr);
    /* bands: N strips, each a straight line cut into M pieces so the light can change along it */
    const N = o.calm ? 28 : 32, M = 64, v = [], ix = [];
    for (let i = 0; i < N; i++) { const s = -1 + 2 * i / (N - 1); for (let j = 0; j <= M; j++) { const u = -1 + 2 * j / M; v.push(u, s, -1, u, s, 1); if (j) { const b = (i * (M + 1) + j) * 2; ix.push(b - 2, b - 1, b, b - 1, b + 1, b); } } }
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    const la = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 3, gl.FLOAT, false, 0, 0);
    const U = {}; ['t', 'k', 'w', 'asp', 'f', 'rx', 'ry', 'rz', 'amp', 'c0', 'ox', 'oy', 'rev', 'fl', 'glow', 'acc', 'base', 'hi'].forEach(n => U[n] = gl.getUniformLocation(pr, n));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    /* the app's own colours: its red for the rim and the running light, a stone grey for the bands */
    const st = getComputedStyle(cv), acc = hex(o.acc || st.getPropertyValue('--acc')), ink = hex(st.getPropertyValue('--ink') || '#fff'), bg = hex(o.bg || st.getPropertyValue('--bg') || '#000');
    const dark = (bg[0] + bg[1] + bg[2]) / 3 < .5, base = dark ? [.13, .135, .145] : mix(bg, ink, .28), hi = dark ? mix([1, .93, .9], acc, .3) : mix([1, 1, 1], acc, .25);
    gl.uniform3fv(U.acc, acc); gl.uniform3fv(U.base, base); gl.uniform3fv(U.hi, hi); gl.uniform1f(U.w, 2.5 / (N - 1) * .4);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0, t0 = performance.now(), W = 0, H = 0, dead = false;
    function size() { const d = Math.min(2, devicePixelRatio || 1), r = cv.getBoundingClientRect(); W = Math.max(1, Math.round(r.width * d)); H = Math.max(1, Math.round(r.height * d)); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } gl.viewport(0, 0, W, H); }
    const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3);
    function frame(now) {
      if (dead || !cv.isConnected) { if (!dead) api.stop(); return; } size();
      const t = o.clock ? o.clock() : still ? 6 : (now - t0) / 1000, br = Math.sin(t * Math.PI * 2 / 11);
      let k, rx, ry, rz, rev, fl = 0, amp, glow;
      const land = W > H ? -.65 : 0; let ox = 0;
      if (o.intro) { /* the bands come in loose and flat, wind into the twist, flash once, then settle into the breath */
        const fold = ease((t - .25) / 2.0); rev = ease(t / 1.5); k = .5 + fold * (1.8 + .14 * br); amp = -.9 * (1 - fold) + t * .03;
        rx = .35 + .55 * fold + .04 * Math.sin(t * .2); ry = 1.57 + .4 * (1 - fold) + .05 * Math.sin(t * .15); rz = .8 + land + .5 * (1 - fold) + .04 * Math.sin(t * .17);
        fl = Math.exp(-Math.pow((t - 2.3) * 3.2, 2)); glow = .3 + .7 * fold;
      } else { rev = still ? 1 : ease(t / 1.4); k = 2.3 + .16 * br; amp = t * .03; rx = .85 + .05 * Math.sin(t * .13); ry = 1.57 + .08 * Math.sin(t * .09); rz = 1.15 + land + .04 * Math.sin(t * .11); ox = W > H ? .5 : .35; glow = .85; }
      const P = Object.assign({ c0: 0, ox, oy: 0 }, (o.clock && window.__P) || {}, o.P || {}); gl.uniform1f(U.c0, P.c0); gl.uniform1f(U.ox, P.ox); gl.uniform1f(U.oy, P.oy); if (P.rx != null) { rx = P.rx; ry = P.ry; rz = P.rz; } if (P.k != null) k = P.k;
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(U.t, t); gl.uniform1f(U.k, k); gl.uniform1f(U.asp, W / H); gl.uniform1f(U.f, (W > H ? 2.6 : 3.9) * (o.zoom || 1)); gl.uniform1f(U.rx, rx); gl.uniform1f(U.ry, ry); gl.uniform1f(U.rz, rz);
      gl.uniform1f(U.amp, amp); gl.uniform1f(U.rev, rev); gl.uniform1f(U.fl, fl); gl.uniform1f(U.glow, glow);
      gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_SHORT, 0);
      if (!still) raf = requestAnimationFrame(frame);
    }
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && !dead) raf = requestAnimationFrame(frame); };
    document.addEventListener('visibilitychange', vis); raf = requestAnimationFrame(frame);
    const api = { stop() { dead = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); } };
    return api;
  }
  return { make };
})();
