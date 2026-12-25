/* The 3D body. A real human mesh (js/body.js, built in Blender from a CC0 base) posed by two-bone IK
   and drawn with WebGL2: dual-quaternion skinning, one clear key light, soft shadows, matte skin and cloth.
   World units are metres. The body faces +X, up is +Y, its right hand is +Z. */
const FIG = (() => {
  const D = Math.PI / 180;
  const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, t) => a + (b - a) * t, mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  /* 3x3 matrices as three column vectors */
  const mv = (m, v) => [m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2], m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2], m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]];
  const mm = (a, b) => [mv(a, b[0]), mv(a, b[1]), mv(a, b[2])], tr = m => [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]];
  const axis = (k, a) => { const c = Math.cos(a), s = Math.sin(a), t = 1 - c, [x, y, z] = k; return [[t * x * x + c, t * x * y + s * z, t * x * z - s * y], [t * x * y - s * z, t * y * y + c, t * y * z + s * x], [t * x * z + s * y, t * y * z - s * x, t * z * z + c]]; };
  const basis = (d, q) => { const x = nrm(d), y = nrm(sub(q, mul(x, dot(q, x)))); return [x, y, cross(x, y)]; };
  const swing = (a, b) => { const c = clamp(dot(a, b), -1, 1), k = cross(a, b); return len(k) < 1e-5 ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] : axis(nrm(k), Math.acos(c)); };
  function quat(m) {
    const [a, b, c] = m, t = a[0] + b[1] + c[2]; let q;
    if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(b[2] - c[1]) / s, (c[0] - a[2]) / s, (a[1] - b[0]) / s, s / 4]; }
    else if (a[0] > b[1] && a[0] > c[2]) { const s = Math.sqrt(1 + a[0] - b[1] - c[2]) * 2; q = [s / 4, (b[0] + a[1]) / s, (c[0] + a[2]) / s, (b[2] - c[1]) / s]; }
    else if (b[1] > c[2]) { const s = Math.sqrt(1 + b[1] - a[0] - c[2]) * 2; q = [(b[0] + a[1]) / s, s / 4, (c[1] + b[2]) / s, (c[0] - a[2]) / s]; }
    else { const s = Math.sqrt(1 + c[2] - a[0] - b[1]) * 2; q = [(c[0] + a[2]) / s, (c[1] + b[2]) / s, s / 4, (a[1] - b[0]) / s]; }
    const l = Math.hypot(...q); return q.map(v => v / l);
  }
  const slerpM = (A, B, t) => { const R = mm(B, tr(A)), q = quat(R), w = clamp(q[3], -1, 1), an = 2 * Math.acos(w); const an2 = an > Math.PI ? an - 2 * Math.PI : an, k = [q[0], q[1], q[2]]; return len(k) < 1e-5 ? A : mm(axis(nrm(k), an2 * t), A); };

  /* orientation [pitch, yaw, roll, twist] in degrees -> [f,u,r]: pitch + leans forward, yaw + turns left, roll + leans right, twist turns about the spine */
  function frame(o) {
    const [p = 0, y = 0, r = 0, t = 0] = o;
    const rot = v => {
      let [a, b, c] = v, s, k, q;
      s = Math.sin(t * D); k = Math.cos(t * D); q = a * k + c * s; c = -a * s + c * k; a = q;
      s = Math.sin(r * D); k = Math.cos(r * D); q = b * k - c * s; c = b * s + c * k; b = q;
      s = Math.sin(-p * D); k = Math.cos(p * D); q = a * k - b * s; b = a * s + b * k; a = q;
      s = Math.sin(y * D); k = Math.cos(y * D); q = a * k + c * s; c = -a * s + c * k; a = q; return [a, b, c];
    };
    return [rot([1, 0, 0]), rot([0, 1, 0]), rot([0, 0, 1])];
  }
  /* N: the plane the joint bends in, given by its normal, which never loses its sense; ymin: the joint swings aside rather than go through the floor */
  function ik(a, t, l1, l2, pole, N, ymin, most = 1.4) {
    let v = sub(t, a), d = len(v), err = 0; const max = (l1 + l2) * .9985, min = Math.abs(l1 - l2) + .05;
    if (d > max) { err = d - max; d = max; } else if (d < min) d = min;
    v = nrm(v); let q = N ? cross(N, v) : sub(pole, mul(v, dot(pole, v))); if (len(q) < 1e-3) q = cross(v, [0, 0, 1]); q = nrm(q);
    let x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    if (ymin != null && h > .004) { const w = cross(v, q), R = Math.hypot(q[1], w[1]), c = a[1] + v[1] * x, k = (ymin - c) / (h * R || 1); if (c + h * q[1] < ymin && R > 1e-4) { const f = Math.atan2(w[1], q[1]), g = Math.acos(clamp(k, -1, 1)), th = Math.min(most, Math.abs(Math.abs(f) - g)) * clamp(w[1] / R * 2.5, -1, 1); q = nrm(add(mul(q, Math.cos(th)), w, Math.sin(th))); } }
    return { a, m: add(add(a, v, x), q, h), e: add(a, v, d), q, err };
  }

  /* ---- poses: left and right filled in from symmetric shorthand. f foot, t toes, k knee, h wrist, e elbow, d fingers, n palm faces, u instep faces */
  const flip = v => v && [v[0], v[1], -v[2]], PARTS = 'ftkhednu';
  function full(s) {
    const o = Object.assign({ P: [0, 0, 0, 0] }, s); delete o.st; o.C = o.C || o.P; o.H = o.H || o.C;
    for (const k of PARTS) { o['r' + k] = o['r' + k] || o[k]; o['l' + k] = o['l' + k] || flip(o[k]); }
    const p4 = a => [a[0] || 0, a[1] || 0, a[2] || 0, a[3] || 0]; o.P = p4(o.P); o.C = p4(o.C); o.H = p4(o.H);
    const F = frame([0, o.P[1], 0])[0];
    for (const s of 'rl') { o[s + 't'] = o[s + 't'] || F; o[s + 'k'] = o[s + 'k'] || F; o[s + 'e'] = o[s + 'e'] || [-.7, -.5, s == 'r' ? .5 : -.5]; }
    /* how far the fingers relax: flat on the floor, soft in the air */
    o.cu = o.cu || ['r', 'l'].map(s => { const h = o[s + 'h']; return !h ? .7 : h[1] < .12 ? .05 : o[s + 'n'] || o[s + 'd'] ? .32 : .75; }); return o;
  }
  const KEYS = ['p', 'P', 'C', 'H', 'cu']; for (const s of 'rl') for (const k of PARTS) KEYS.push(s + k);
  function blend(a, b, t) { const o = {}; for (const k of KEYS) { const x = a[k] || b[k], y = b[k] || a[k]; if (x) o[k] = x.map((v, i) => lerp(v, y[i], t)); } const c = t < .5 ? a : b; o.wall = c.wall; o.still = c.still; o.prop = c.prop; return o; }
  const mirror = s => {
    const o = Object.assign({}, s); delete o.st; /* the solved shape belongs to the other side: never carry it over */ const m = a => a && [a[0], -a[1], -a[2], -a[3]]; o.p = flip(s.p); o.P = m(s.P); o.C = m(s.C); o.H = m(s.H); o.prop = s.prop && s.prop.map(q => Object.assign({}, q, { p: flip(q.p), yaw: -(q.yaw || 0) }));
    o.cu = s.cu && [s.cu[1], s.cu[0]]; for (const k of PARTS) { o['r' + k] = flip(s['l' + k]); o['l' + k] = flip(s['r' + k]); } return o;
  };

  /* ---- rest skeleton of each body */
  const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a; };
  const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], BI = Object.fromEntries(BODY.bones.map((n, i) => [n, i])), skels = {};
  function skel(k) {
    if (skels[k]) return skels[k]; const J = BODY.bodies[k].J, s = { J, hip: mix(J['l-upper-leg'], J['r-upper-leg'], .5) };
    for (const [n, f] of [['r', 'r-'], ['l', 'l-']]) {
      const j = x => J[f + x], a = s[n] = { hip: j('upper-leg'), knee: j('knee'), ank: j('ankle'), ball: j('foot-1'), cl: j('clavicle'), sh: j('shoulder'), el: j('elbow'), wr: j('hand') };
      a.l1 = len(sub(a.knee, a.hip)); a.l2 = len(sub(a.ank, a.knee)); a.l3 = len(sub(a.el, a.sh)); a.l4 = len(sub(a.wr, a.el));
      a.thigh = basis(sub(a.knee, a.hip), [1, 0, 0]); a.shin = basis(sub(a.ank, a.knee), [1, 0, 0]);
      const fd = sub(a.ball, a.ank); a.foot = basis([fd[0], 0, fd[2]], [0, 1, 0]);
      a.uar = basis(sub(a.el, a.sh), [-1, 0, 0]); a.far = basis(sub(a.wr, a.el), [-1, 0, 0]);
      const hd = nrm(sub(j('hand-3'), a.wr)), th = sub(j('finger-2-1'), j('finger-5-1')); a.hand = basis(hd, th);
      s[n] = a;
    }
    s.up = (s.r.sh[1] - s.hip[1]); return skels[k] = s;
  }

  /* hands and feet that belong on the floor must reach it: the pelvis gives way until they do */
  function solve(s, key) {
    let j = pass(s, key);
    for (let k = 0; k < 4; k++) {
      let d = [0, 0, 0], n = 0; for (const x of 'rl') { if (s[x + 'h'][1] < .1 && j.err[x + 'A'] > .012) { d = add(d, sub(s[x + 'h'], j[x + 'A'].e)); n++; } if (s[x + 'f'][1] < .2 && j.err[x + 'L'] > .02) { d = add(d, sub(s[x + 'f'], j[x + 'L'].e)); n++; } }
      if (!n) break; const m = mul(d, 1 / n), far = len(m), p = add(s.p, m, Math.min(1, .05 / far)); p[1] = Math.max(.1, p[1]); s = Object.assign({}, s, { p }); j = pass(s, key);
    }
    return j;
  }
  function pass(s, key) {
    const S = skel(key || look.body), J = S.J, P = s.PM || frame(s.P), C = s.CM || frame(s.C), H = s.HM || frame(s.H), bones = {}, err = {};
    const set = (n, o, M, ro, RM) => { bones[n] = { o, R: RM ? mm(M, tr(RM)) : M, ro }; }, at = (n, x) => { const b = bones[n]; return add(b.o, mv(b.R, sub(x, b.ro))); };
    set('pelvis', s.p, P, S.hip);
    let prev = 'pelvis'; for (const [n, jn, t] of [['sp1', 'spine-4', .3], ['sp2', 'spine-3', .68], ['chest', 'spine-2', 1]]) { set(n, at(prev, J[jn]), slerpM(P, C, t), J[jn]); prev = n; }
    set('neck', at('chest', J.neck), slerpM(C, H, .5), J.neck); set('head', at('neck', J.head), H, J.head);
    const j = { s, p: s.p, P, C, H, curl: { r: s.cu ? s.cu[0] : .6, l: s.cu ? s.cu[1] : .6 }, err, bones, q: at('chest', mix(S.r.sh, S.l.sh, .5)), mid: at('sp2', J['spine-3']), head: at('head', mix(J.head, J['head-2'], .45)), crown: at('head', J['head-2']) };
    for (const [n, sg] of [['r', 1], ['l', -1]]) {
      const a = S[n];
      /* leg */
      const hip = at('pelvis', a.hip); let td = nrm(s[n + 't']), ft = s[n + 'f'].slice();
      /* foot first: where the ball of the foot sits decides the ankle height when toes are tucked */
      const L0 = ik(hip, ft, a.l1, a.l2, s[n + 'k'], s[n + 'kN']), th0 = nrm(sub(L0.m, L0.a)), shin = nrm(sub(L0.e, L0.m)), q0 = basis(th0, L0.q)[1], a0 = Math.atan2(dot(q0, shin), dot(th0, shin)), front = add(mul(q0, Math.cos(a0)), th0, -Math.sin(a0)), td0 = td, flt = v => sub(v, mul(td0, dot(v, td0))); let up = flt(mul(shin, -1));
      /* a pointed foot keeps its instep on the side of the shinbone: the ankle hinges, it never spins */
      { const w = sm(len(up), .15, .5); if (w < 1) up = add(mul(nrm(flt(add(mul(shin, -dot(td, front)), front, dot(td, shin)))), 1 - w), nrm(up), w); }
      if (len(up) < .15) up = Math.abs(td[1]) > .7 ? [td[1] > 0 ? -1 : 1, 0, 0] : [0, 1, 0];
      let lie = 0, FM = s[n + 'FM']; const raw = !!FM;
      if (!raw && s[n + 'u']) up = nrm(flt(s[n + 'u'])); else if (!raw && ft[1] < .12 && Math.abs(td[1]) < .25) { lie = up[1] < -.2 ? 1 : 0; up = [0, lie ? -1 : 1, 0]; }
      /* instep on the floor: the sole slopes, the toes lie flat behind */
      if (lie) { const h = nrm([td[0], 0, td[2]]), k = 38 * D; td = add(mul(h, Math.cos(k)), [0, -1, 0], Math.sin(k)); up = add(mul(h, -Math.sin(k)), [0, -1, 0], Math.cos(k)); ft[1] = .060; }
      FM = FM || basis(td, up); const off = mv(mm(FM, tr(a.foot)), sub(a.ball, a.ank)), tuck = !raw && !lie && ft[1] < .34 ? sm(-td[1], .3, .7) : 0;
      if (tuck) ft[1] = lerp(ft[1], a.ball[1] - off[1], tuck); else if (!raw && !lie && ft[1] < .13 && up[1] > .9) ft[1] += a.ank[1] - .08;
      const L = ik(hip, ft, a.l1, a.l2, s[n + 'k'], s[n + 'kN'], s[n + 'kY'], .4), d1 = nrm(sub(L.m, L.a)), d2 = nrm(sub(L.e, L.m)), q1 = basis(d1, L.q)[1], al = Math.atan2(dot(q1, d2), dot(d1, d2)), q2 = add(mul(q1, Math.cos(al)), d1, -Math.sin(al));
      set(n + 'thigh', hip, basis(d1, q1), a.hip, a.thigh); set(n + 'shin', L.m, basis(d2, q2), a.knee, a.shin); set(n + 'foot', L.e, FM, a.ank, a.foot);
      const hz = nrm([FM[0][0] + (Math.abs(FM[0][0]) < .05 ? up[0] * .3 : 0), 0, FM[0][2]]), TM = raw ? s[n + 'TM'] : lie ? slerpM(FM, basis(hz, [0, -1, 0]), .85) : tuck ? slerpM(FM, basis(hz, [0, 1, 0]), tuck) : FM; set(n + 'toe', at(n + 'foot', a.ball), TM, a.ball, a.foot); j[n + 'FM'] = FM; j[n + 'TM'] = TM;
      j[n + 'L'] = L; j[n + 't'] = FM[0]; j[n + 'hip'] = hip; j[n + 'TH'] = basis(d1, q1); j[n + 'kn'] = al; err[n + 'L'] = L.err;
      /* arm: the collarbone lifts and reaches before the arm does */
      const sh0 = at('chest', a.sh), to = nrm(sub(s[n + 'h'], sh0)), lift = ((look.body[0] === 'm' ? 20 : 25) * sm(dot(to, C[1]), -.35, 1) - 5 * (1 - sm(dot(to, C[1]), -.95, -.45))) * D, fwd = dot(to, C[0]) * (dot(to, C[0]) > 0 ? 17 : 12) * D;
      const CM = mm(mm(axis(C[0], lift * -sg), axis(C[1], fwd * sg)), C); set(n + 'clav', at('chest', a.cl), CM, a.cl);
      const sh = at(n + 'clav', a.sh), dn = 1 - sm(dot(to, C[1]), -.95, -.35), up_ = sm(dot(to, C[1]), .25, .95), dl = add(add(sh, C[1], -.012 * dn + .004 * up_), C[2], -sg * (.004 * dn + .022 * up_)), A = ik(sh, s[n + 'h'], a.l3, a.l4, s[n + 'e'], s[n + 'eN'], s[n + 'eY']), e1 = nrm(sub(A.m, A.a)), e2 = nrm(sub(A.e, A.m)), p1 = basis(e1, A.q)[1], be = Math.atan2(dot(p1, e2), dot(e1, e2)), p2 = add(mul(p1, Math.cos(be)), e1, -Math.sin(be));
      const UM = basis(e1, p1), zero = mm(mm(swing(mv(CM, a.uar[0]), e1), CM), a.uar), th = Math.atan2(dot(cross(zero[1], UM[1]), e1), dot(zero[1], UM[1]));
      set(n + 'uar', sh, UM, a.sh, a.uar); set(n + 'uar0', dl, mm(axis(e1, th * .4), zero), a.sh, a.uar);
      const EM = basis(e2, p2); set(n + 'far', A.m, EM, a.el, a.far);
      let hd = s[n + 'd']; const flat = A.e[1] < .1; if (!hd) hd = flat ? [C[1][0] * .9 + C[0][0] * .5 || 1, 0, C[1][2] * .9 + C[0][2] * .5] : e2; hd = nrm(hd);
      let pn = s[n + 'n']; if (!pn && flat && Math.abs(hd[1]) < .4) pn = [0, -1, 0];
      const thumb = pn ? mul(cross(hd, nrm(pn)), sg) : mul(p2, -1), HM = s[n + 'HN'] || basis(hd, len(sub(thumb, mul(hd, dot(thumb, hd)))) < .1 ? cross(hd, [0, 1, 0]) : thumb);
      /* forearm roll follows the hand */
      const hr = mm(mm(swing(HM[0], e2), mm(HM, tr(a.hand))), a.far), ro = Math.atan2(dot(cross(EM[1], hr[1]), e2), dot(EM[1], hr[1])); set(n + 'far1', A.m, mm(axis(e2, ro * .75), EM), a.el, a.far);
      set(n + 'hand', A.e, HM, a.wr, a.hand); j[n + 'A'] = A; j[n + 'd'] = HM[0]; j[n + 'HN'] = HM; j[n + 'UM'] = UM; j[n + 'el'] = be; j[n + 'sh'] = sh; err[n + 'A'] = A.err;
    }
    return j;
  }

  /* ---- moving from one shape to another
     Joints turn along arcs, as bones do. Hands and feet that stay on the floor stay exactly where they are; those that
     move are lifted, carried and set down one after another, with the weight going over the side that is holding. */
  const jerk = x => { x = clamp(x); return x * x * x * (10 - 15 * x + 6 * x * x); }, rel = (A, B) => mm(tr(A), B), slerpV = (a, b, t) => { a = nrm(a); b = nrm(b); const c = clamp(dot(a, b), -1, 1); if (c > .9995) return nrm(mix(a, b, t)); let k = cross(a, b); if (len(k) < 1e-4) k = cross(a, Math.abs(a[1]) < .9 ? [0, 1, 0] : [1, 0, 0]); return mv(axis(nrm(k), Math.acos(c) * t), a); };
  const low = { f: .115, h: .085 };
  function state(s) {
    if (s.st && s.st.k === look.body) return s.st; const j = s.bones ? s : solve(s), o = { k: look.body, j, p: j.p, P: j.P, pc: rel(j.P, j.C), ch: rel(j.C, j.H), cu: [j.curl.r, j.curl.l], prop: (j.s || s).prop, wall: (j.s || s).wall, y: contacts(j) };
    for (const n of 'rl') o[n] = { th: rel(j.P, j[n + 'TH']), kn: j[n + 'kn'], l1: len(sub(j[n + 'L'].m, j[n + 'L'].a)), l2: len(sub(j[n + 'L'].e, j[n + 'L'].m)), hip: mv(tr(j.P), sub(j[n + 'hip'], j.p)), an: j[n + 'L'].e, FM: j[n + 'FM'], fs: rel(basis(sub(j[n + 'L'].e, j[n + 'L'].m), j[n + 'TH'][1]), j[n + 'FM']), tf: rel(j[n + 'FM'], j[n + 'TM']), kq: j[n + 'L'].q, kd: j[n + 'L'].m[1] < .10,
      ua: rel(j.C, j[n + 'UM']), el: j[n + 'el'], l3: len(sub(j[n + 'A'].m, j[n + 'A'].a)), l4: len(sub(j[n + 'A'].e, j[n + 'A'].m)), sh: mv(tr(j.C), sub(j[n + 'sh'], j.q)), wr: j[n + 'A'].e, HN: j[n + 'HN'], hf: rel(basis(sub(j[n + 'A'].e, j[n + 'A'].m), j[n + 'UM'][1]), j[n + 'HN']), eq: j[n + 'A'].q, df: j[n + 'L'].e[1] < low.f || (j[n + 'TM'][0][1] > -.3 && j[n + 'FM'][0][1] < -.3 && j[n + 'L'].e[1] < .24), dh: j[n + 'A'].e[1] < low.h };
    return s.bones ? o : s.st = o;
  }
  /* height above the floor of everything that could touch it */
  function contacts(j) { const a = [j.p[1] - .105, j.q[1] - .10, j.head[1] - .088, j.crown[1] - .02, j.mid[1] - .095]; for (const n of 'rl') a.push(j[n + 'L'].m[1] - .05, j[n + 'A'].m[1] - .04, j[n + 'L'].e[1] - .055, j[n + 'A'].e[1] - .04); return a; }
  /* ---- weight. Each part of the body has its share of the mass; what touches the floor is what can carry it.
     A slow move only looks heavy when the centre of mass stays over the parts that are bearing, and goes there before a limb lifts. */
  function com(j) { let x = 0, z = 0, y = 0, w = 0; const m = (k, a, b, t) => { x += k * lerp(a[0], b[0], t); y += k * lerp(a[1], b[1], t); z += k * lerp(a[2], b[2], t); w += k; }; m(.142, j.p, j.p, 0); m(.355, j.p, j.q, .65); m(.081, j.head, j.head, 0); for (const n of 'rl') { const L = j[n + 'L'], A = j[n + 'A']; m(.1, L.a, L.m, .43); m(.0465, L.m, L.e, .43); m(.0145, L.e, L.e, 0); m(.028, A.a, A.m, .44); m(.022, A.m, A.e, .6); } return [x / w, y / w, z / w]; }
  function bearing(j, air = {}) {
    const P = [], f = (o, d, a, b) => P.push([o[0] + d[0] * a, o[2] + d[2] * a], [o[0] + d[0] * b, o[2] + d[2] * b]);
    for (const n of 'rl') { const L = j[n + 'L'], A = j[n + 'A'], b = j.bones[n + 'toe'].o, t = j[n + 'TM'][0]; if (!air[n + 'f']) { if (L.e[1] < .10) f(L.e, j[n + 't'], -.05, .05); if (b[1] < .07) f(b, t, -.01, .06); } if (L.m[1] < .085) f(L.m, [0, 0, 0], 0, 0); if (A.e[1] < .085 && !air[n + 'h']) f(A.e, j[n + 'd'], 0, .16); if (A.m[1] < .08) f(A.m, [0, 0, 0], 0, 0); }
    if (j.p[1] < .17) { const z = j.P[2]; f(j.p, z, -.11, .11); } if (j.q[1] < .17) f(j.q, j.C[2], -.15, .15); return P;
  }
  /* the way back, from the centre of mass to the nearest place that can carry it; nothing when it is already there */
  function tip(c, P) {
    if (!P.length) return [0, 0]; const x = c[0], z = c[2], an = P.map(p => Math.atan2(p[1] - z, p[0] - x)).sort((a, b) => a - b); let g = an[0] + 2 * Math.PI - an[an.length - 1]; for (let i = 1; i < an.length; i++) g = Math.max(g, an[i] - an[i - 1]); if (g < Math.PI) return [0, 0];
    let best = null, bd = 9; for (const a of P) for (const b of P) { const u = b[0] - a[0], v = b[1] - a[1], t = clamp(((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1)), q = [a[0] + u * t - x, a[1] + v * t - z], d = Math.hypot(q[0], q[1]); if (d < bd) { bd = d; best = q; } } return best;
  }
  /* the same shape, somewhere else on the mat */
  function shift(s, x, z) { if (Math.hypot(x, z) < 1e-4) return s; const o = full(s), v = [x, 0, z]; delete o.st; for (const k of ['p', 'rf', 'lf', 'rh', 'lh']) if (o[k]) o[k] = add(o[k], v); return o; }
  /* On the way through, knees and hands should stay where they are put. The shapes in between may stand anywhere on the mat, so place them where the fewest contacts have to shuffle. */
  function align(keys) {
    const n = keys.length; if (n < 3) return keys; const S = keys.map(state), fixed = i => i === 0 || i === n - 1 || !!S[i].prop || S[i].wall != null, D_ = [], w = [];
    for (let i = 0; i < n - 1; i++) { const a = S[i], b = S[i + 1], d = []; for (const k of 'rl') { if (a[k].df && b[k].df && a[k].kd === b[k].kd) d.push(sub(b[k].an, a[k].an)); if (a[k].dh && b[k].dh) d.push(sub(b[k].wr, a[k].wr)); if (a[k].kd && b[k].kd) { const q = sub(b.j[k + 'L'].m, a.j[k + 'L'].m); d.push(q, q); } } const m = c => { const v = d.map(q => q[c]).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : 0; }; D_.push(d.length ? [m(0), m(2)] : [0, 0]); w.push(d.length || .15); }
    const t = keys.map(() => [0, 0]); for (let r = 0; r < 60; r++) for (let i = 1; i < n - 1; i++) { if (fixed(i)) continue; for (const c of [0, 1]) { const L = t[i - 1][c] - D_[i - 1][c], N_ = t[i + 1][c] + D_[i][c], a = w[i - 1] / (.05 + Math.abs(t[i][c] - L)), b = w[i] / (.05 + Math.abs(t[i][c] - N_)); t[i][c] = clamp((L * a + N_ * b) / (a + b), -.5, .5); } }
    return keys.map((k, i) => fixed(i) ? k : shift(k, t[i][0], t[i][1]));
  }
  const K = Object.assign({ rs: .3, rk: .12, g: .5, sm: 16, a: .2, b: .58, c: .96, pre: .06, y: .85, h: .42, w: 1.5 }, globalThis.KK);
  let BAKE = true;
  function tween(a, b, o = {}) {
    const A = state(a), B = state(b), far = {}, legs = [], stand = [A, B].every(q => q.p[1] > .38 && !q.r.kd && !q.l.kd && q.r.df && q.l.df && !q.r.dh && !q.l.dh), moved = [];
    for (const n of ['l', 'r']) { if (A[n].dh && B[n].dh) { const d = len(sub(A[n].wr, B[n].wr)); if (d > .55) far[n + 'h'] = 1; else if (d > .035) moved.push(n + 'h'); } } for (const n of ['r', 'l']) { if (A[n].df && B[n].df) { const d = len(sub(A[n].an, B[n].an)); if (d > (stand ? 1.6 : .5)) far[n + 'f'] = 1; else if (d > .035) moved.push(n + 'f'); } }
    /* which foot first: widening the stance starts with the short step, closing it starts with the long one, so there is always a leg to stand on */
    if (stand && moved.length === 2) { const g = k => len(sub(A[k[0]].an, B[k[0]].an)), wide = len(sub(B.r.an, B.l.an)) > len(sub(A.r.an, A.l.an)); moved.sort((x, y) => wide ? g(x) - g(y) : g(y) - g(x)); }
    const W = {}, m = moved.length, w = m > 1 ? K.w / (m + (K.w > 1.2 ? .7 : 0)) : .8; moved.forEach((k, i) => { const s = m > 1 ? i * (1 - w) / (m - 1) : .1; W[k] = [s, s + w]; });
    /* weight first, then the foot: the hips need time to get over the standing leg before the other one leaves the floor */
    if (stand && m) { const big = Math.max(...moved.map(k => len(sub(A[k[0]].an, B[k[0]].an)))); if (big > .2) moved.forEach((k, i) => { W[k] = m > 1 ? i ? [K.b, K.c] : [K.a, K.b + .02] : [K.a, K.c]; }); }
    /* hands carry the body while a leg comes through, and only then let go */
    const hold = K.h && (far.rf || far.lf) && Math.max(A.p[1], B.p[1]) < .6 && (A.r.dh && A.l.dh ? A.p[1] - B.p[1] : B.p[1] - A.p[1]) > .1;
    /* standing on one leg: the free foot has to be down before the standing one may move, and the other way round on the way in */
    const one = {}; if (Math.min(A.p[1], B.p[1]) > .5) for (const n of 'rl') { const o2 = n === 'r' ? 'l' : 'r', k = n + 'f'; if (!A[n].df || !B[n].df || A[n].dh || (A.r.dh || A.l.dh || B.r.dh || B.l.dh)) continue; if (!A[o2].df && B[o2].df) { one[o2] = 1; if (W[k]) W[k] = [.52, 1]; } else if (A[o2].df && !B[o2].df) { one[o2] = -1; if (W[k]) W[k] = [0, .48]; } }
    const win = (k, u) => { const v = W[k]; return v ? clamp((u - v[0]) / (v[1] - v[0])) : u; };
    const raw = (u, off) => {
      const e = jerk(u), ec = jerk(clamp(u * 1.10 - .06)), eh = jerk(clamp(u * 1.20 - .14)), s = { p: mix(A.p, B.p, e), PM: slerpM(A.P, B.P, e), cu: mix(A.cu, B.cu, e), prop: u < .5 ? A.prop : B.prop, wall: u < .5 ? A.wall : B.wall };
      s.CM = mm(s.PM, slerpM(A.pc, B.pc, ec)); s.HM = mm(s.CM, slerpM(A.ch, B.ch, eh));
      /* a body sinks a little into the leg that takes the load */
      if (moved.length) { let g = 0; for (const k of moved) g = Math.max(g, Math.sin(Math.PI * win(k, u)) ** 2); s.p = [s.p[0], s.p[1] - (stand ? .022 : .008) * g, s.p[2]]; }
      const tol = A.y.map((v, i) => Math.min(0, lerp(v, B.y[i], e))), g0 = Math.max(0, Math.min(...A.y)), g1 = Math.max(0, Math.min(...B.y)), up = lerp(g0, g1, e) + .004;
      const build = () => {
        const q0 = add(s.p, [0, 0, 0]); let j0 = null;
        for (const n of 'rl') {
          const a1 = A[n], b1 = B[n], T = mm(s.PM, slerpM(a1.th, b1.th, e)), kn = lerp(a1.kn, b1.kn, e), hip = add(q0, mv(s.PM, mix(a1.hip, b1.hip, e))), knee = add(hip, T[0], a1.l1), sd = add(mul(T[0], Math.cos(kn)), T[1], Math.sin(kn)), sh = basis(sd, T[1]); let an = add(knee, sd, a1.l2), FM = mm(sh, slerpM(a1.fs, b1.fs, e));
          const x = win(n + 'f', u), ex = jerk(x), d = len(sub(a1.an, b1.an));
          if (a1.df && b1.df && !far[n + 'f']) { const g = add(mix(a1.an, b1.an, ex), [0, W[n + 'f'] ? Math.sin(Math.PI * ex) ** 1.2 * (a1.kd && b1.kd ? Math.min(.04, .012 + .06 * d) : Math.min(.10, .025 + .11 * d)) : 0, 0]); an = g; FM = slerpM(a1.FM, b1.FM, ex); if (stand && W[n + 'f'] && d > .08) { const r = Math.min(1, d / .4) * (Math.sin(Math.PI * clamp(x * 1.5)) * 24 - Math.sin(Math.PI * clamp((x - .55) / .45)) * 9) * D; FM = mm(axis(FM[2], -r), FM); an = add(an, [0, Math.max(0, Math.sin(r)) * .11, 0]); } } else { const O = one[n], wa = a1.df ? 1 - jerk(O === -1 ? (u - .44) / .54 : (u - .02) / .62) : 0, wb = b1.df ? jerk(O === 1 ? (u - .02) / .54 : (u - .36) / .62) : 0; if (wa) { an = mix(an, a1.an, wa); FM = slerpM(FM, a1.FM, wa); } if (wb) { an = mix(an, b1.an, wb); FM = slerpM(FM, b1.FM, wb); } const c = lerp(Math.min(.07, a1.an[1]), Math.min(.07, b1.an[1]), e) + Math.min(.10, d * .17) * Math.sin(Math.PI * e), v = an[1] - c; an = [an[0], c + (v > .03 ? v : .03 * Math.exp((v - .03) / .03)), an[2]]; if (a1.df && b1.df && an[1] > .18) an[1] = .18 + .10 * Math.tanh((an[1] - .18) / .10); if (u < .03 || u > .97) { const k2 = u < .5 ? u / .03 : (1 - u) / .03, E0 = u < .5 ? a1.an : b1.an; an = mix(E0, an, k2); } }
          s[n + 'f'] = an; s[n + 'FM'] = FM; s[n + 'TM'] = mm(FM, slerpM(a1.tf, b1.tf, a1.df && b1.df && !far[n + 'f'] ? ex : e)); s[n + 't'] = FM[0]; s[n + 'k'] = T[1]; s[n + 'kN'] = T[2]; s[n + 'kY'] = .05 + tol[n === 'r' ? 5 : 9];
        }
        const pre = pass(Object.assign({ rh: A.r.wr, lh: A.l.wr, re: [0, 0, 1], le: [0, 0, -1], rd: [1, 0, 0], ld: [1, 0, 0] }, s)), q = pre.q;
        for (const n of 'rl') {
          const a1 = A[n], b1 = B[n], ea = jerk(clamp(a1.dh && !b1.dh ? u * 1.12 : b1.dh && !a1.dh ? u * 1.12 : u * 1.06 - .03)), U = mm(s.CM, slerpM(a1.ua, b1.ua, ea)), el = lerp(a1.el, b1.el, ea), sh = add(q, mv(s.CM, mix(a1.sh, b1.sh, ea))), eb = add(sh, U[0], a1.l3), fd = add(mul(U[0], Math.cos(el)), U[1], Math.sin(el)), fm = basis(fd, U[1]); let wr = add(eb, fd, a1.l4), HN = mm(fm, slerpM(a1.hf, b1.hf, ea));
          const ex = jerk(win(n + 'h', u)), d = len(sub(a1.wr, b1.wr));
          if (a1.dh && b1.dh && !far[n + 'h']) { wr = add(mix(a1.wr, b1.wr, ex), [0, W[n + 'h'] ? Math.sin(Math.PI * ex) ** 1.2 * Math.min(.09, .025 + .12 * d) : 0, 0]); HN = slerpM(a1.HN, b1.HN, ex); } else { const wa = a1.dh ? 1 - jerk(hold && !b1.dh ? (u - K.h) / (.98 - K.h) : (u - .02) / .60) : 0, wb = b1.dh ? jerk(hold && !a1.dh ? (u - .02) / (.98 - K.h) : (u - .36) / .60) : 0; if (wa) { wr = mix(wr, a1.wr, wa); HN = slerpM(HN, a1.HN, wa); } if (wb) { wr = mix(wr, b1.wr, wb); HN = slerpM(HN, b1.HN, wb); } const hv = a1.dh && b1.dh ? jerk((u - .02) / .96) : hold ? a1.dh ? 1 - wa : wb : e; wr = [wr[0], Math.max(wr[1], lerp(Math.min(.06, a1.wr[1]), Math.min(.06, b1.wr[1]), e) + (a1.dh || b1.dh ? Math.min(.11, d * .24) * Math.sin(Math.PI * hv) ** 1.4 : 0)), wr[2]]; }
          /* keep the forearm outside the thighs and the ribs */
          if (off[3]) wr = add(wr, nrm(add([0, .8, 0], s.PM[2], n === 'r' ? .7 : -.7)), off[n === 'r' ? 3 : 4]);
          s[n + 'h'] = wr; s[n + 'HN'] = HN; s[n + 'd'] = HN[0]; s[n + 'e'] = U[1]; s[n + 'eN'] = U[2]; s[n + 'eY'] = .04 + tol[n === 'r' ? 6 : 10];
        }
      };
      /* the body rests on the floor: not through it, not above it */
      s.p = add(s.p, off.slice(0, 3)); build(); if (BAKE && off.bend) 'rl'.split('').forEach((n, q) => { s[n + 'kN'] = off.bend[q]; s[n + 'eN'] = off.bend[q + 2]; }); return { s, tol, up };
    };
    /* where the hips must give way so that the body rests on the floor, not in it or above it, and the hands still reach; found once, then smoothed */
    const N = 36, fix = [[0, 0, 0, 1e-6, 1e-6]]; let d = [0, 0, 0];
    const near = (j, n) => { const a = j[n + 'A'], w = add(a.e, j[n + 'd'], .05); let m = 9; for (const [p0, p1, lim] of [[j.rL.a, j.rL.m, .105], [j.lL.a, j.lL.m, .105], [j.p, j.q, .135]]) for (const h of [0, .35, .7]) { const x = mix(w, a.m, h), B0 = sub(p1, p0), t = clamp(dot(sub(x, p0), B0) / Math.max(1e-5, dot(B0, B0))); m = Math.min(m, len(sub(x, add(p0, B0, t))) - lim); } return m; }, n0 = { r: Math.min(0, near(A.j, 'r'), near(B.j, 'r')), l: Math.min(0, near(A.j, 'l'), near(B.j, 'l')) };
    const airAt = u => { const o = {}; for (const k in W) { const x = win(k, u); if (!stand && x > .10 && x < .90 || stand && u > W[k][0] - K.pre && x < K.y) o[k] = 1; } for (const k in far) if (u > .06 && u < .92) o[k] = 1; return o; }, ta = tip(com(A.j), bearing(A.j)), tb = tip(com(B.j), bearing(B.j)); REACH = stand ? K.rs : K.rk; let d2 = [0, 0];
    for (let i = 1; i < N; i++) {
      d = [d2[0] * .9, 0, d2[1] * .9]; for (let k = 0; k < 12; k++) {
        const { s, tol, up } = raw(i / N, [...d, 0, 0]), j = solve(s), y = contacts(j); let m = sub(j.p, s.p), sink = 0, gap = 9; y.forEach((v, q) => { if (q < 5 || q === 5 || q === 9) sink = Math.max(sink, tol[q] - v); gap = Math.min(gap, v); });
        m = [m[0] * .8, m[1] * .8 + (sink > .002 ? sink : gap > up ? -(gap - up) * .8 : 0), m[2] * .8]; { const u = i / N, e = jerk(u), v = tip(com(j), bearing(j, airAt(u))); for (const [c, q] of [[0, 0], [2, 1]]) m[c] += (v[q] - lerp(ta[q], tb[q], e)) * K.g; } d = add(d, m); { const h = Math.hypot(d[0], d[2]); if (h > REACH) d = [d[0] * REACH / h, d[1], d[2] * REACH / h]; } if (len(m) < .003) break;
      }
      d2 = [d[0], d[2]]; const g = [1e-6, 1e-6]; ['r', 'l'].forEach((n, q) => { if (A[n].dh && B[n].dh && !far[n + 'h']) return; for (let k = 0; k < 12; k++) { const j = pass(raw(i / N, [...d, ...g]).s); if (near(j, n) >= n0[n] - .004) break; g[q] += .02; } }); fix.push([...d, ...g]);
    } fix.push([0, 0, 0, 1e-6, 1e-6]);
    { const c = fix.map(v => v.slice()); for (let i = 1; i < N; i++) for (const k of [3, 4]) fix[i][k] = Math.max(c[i - 1][k], c[i][k], c[i + 1][k]); }
    for (let r = 0; r < K.sm; r++) { const c = fix.map(v => v.slice()); for (let i = 1; i < N; i++) for (let k = 0; k < 5; k++) fix[i][k] = c[i][k] * .5 + (c[i - 1][k] + c[i + 1][k]) * .25; }
    const BN = []; for (let i = 0; i <= N; i++) { const j = i === 0 ? A.j : i === N ? B.j : pass(raw(i / N, fix[i]).s), v = []; for (const k of ['rL', 'lL', 'rA', 'lA']) { const L = j[k]; v.push(nrm(cross(nrm(sub(L.e, L.a)), L.q))); } BN.push(v); }
    for (let r = 0; r < 9; r++) { const c = BN.map(v => v.slice()); for (let i = 1; i < N; i++) for (let k = 0; k < 4; k++) BN[i][k] = nrm(add(add(mul(c[i][k], .5), c[i - 1][k], .25), c[i + 1][k], .25)); }
    const off = u => { const r = off0(u), x = clamp(u) * N, i = Math.min(N - 1, Math.floor(x)); r.bend = [0, 1, 2, 3].map(k => nrm(mix(BN[i][k], BN[i + 1][k], x - i))); return r; };
    const off0 = u => { const x = clamp(u) * N, i = Math.min(N - 1, Math.floor(x)), t = x - i, g = k => fix[clamp(k, 0, N)], [a0, b0, c0, d0] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return [0, 1, 2, 3, 4].map(k => .5 * (2 * b0[k] + (c0[k] - a0[k]) * t + (2 * a0[k] - 5 * b0[k] + 4 * c0[k] - d0[k]) * t * t + (3 * b0[k] - a0[k] - 3 * c0[k] + d0[k]) * t * t * t)); };
    return u => u <= 0 ? A.j : u >= 1 ? B.j : pass(raw(u, off(u)).s);
  }
  /* small signs of life while a shape is held: breath in the ribs, weight that is never quite still */
  function alive(j, t, b, k = 1, land = 0) {
    if (!k) return j; const s0 = state(j), q = (f, o) => Math.sin(t * f + o) * .6 + Math.sin(t * f * 1.73 + o * 2.1) * .4, s = { p: add(j.p, [q(.31, 0) * .0025 * k, .002 * (b - .5) * k - land, q(.27, 2) * .003 * k]), cu: s0.cu.map((v, i) => v + .05 * q(.4, i * 3) * k), prop: s0.prop, wall: s0.wall };
    const tilt = (M, a, c) => mm(axis(M[2], a * D), mm(axis(M[0], c * D), M)); s.PM = tilt(j.P, q(.23, 1) * .25 * k, q(.29, 3) * .25 * k); s.CM = tilt(mm(s.PM, s0.pc), ((b - .5) * 1.5 + q(.33, 4) * .3) * k - land * 130, q(.25, 5) * .35 * k); s.HM = tilt(mm(s.CM, s0.ch), (-(b - .5) * 1.1 + q(.21, 6) * .7) * k, q(.19, 7) * .8 * k);
    for (const n of 'rl') { const a = s0[n], air = a.dh ? 0 : 1, fa = a.df ? 0 : 1; s[n + 'f'] = fa ? add(a.an, sub(s.p, j.p)) : a.an; s[n + 'FM'] = a.FM; s[n + 'TM'] = j[n + 'TM']; s[n + 't'] = a.FM[0]; s[n + 'k'] = j[n + 'TH'][1]; s[n + 'kN'] = j[n + 'TH'][2]; s[n + 'eN'] = j[n + 'UM'][2]; s[n + 'h'] = air ? add(add(a.wr, sub(s.p, j.p)), [q(.37, 1) * .003, (b - .5) * .010 + q(.3, 2) * .002 - land * 1.6, 0], k) : a.wr; s[n + 'HN'] = a.HN; s[n + 'd'] = a.HN[0]; s[n + 'e'] = j[n + 'UM'][1]; }
    return pass(s);
  }

  /* ---- look */
  const SKINS = { clay: '#918d89', s0: '#c2957b', s1: '#cfae9f', s2: '#b48e7c', s3: '#94705f', s4: '#6b4e42', s5: '#45322b' };
  let look = { body: 'f1', skin: 'clay', hair: 'bun', hairc: '#1d1613', top: '#4a4d52', bot: '#2c2f33', leg: 'long', slv: 'tee' };
  const setLook = l => { look = Object.assign({}, look, l); if (!BODY.bodies[look.body]) look.body = 'f1'; };
  let th = { key: [1.0, .95, .88], keyI: 2.6, fill: [.42, .5, .62], fillI: .5, rim: [1, .95, .9], rimI: 1.2, floor: '#2a2d31', floorA: .9, mat: '#4a4d52', prop: '#8d8378', wall: '#3a3d42' };
  const setTheme = t => { th = Object.assign({}, th, t); };
  const hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

  /* ---- shaders */
  let gl, cv, failed = false, PR, SH, FL, sm2, smF, cmp, meshes = {}, propBuf;
  const NBN = BODY.bones.length, CAPN = 11;
  const HEAD = `#version 300 es
precision highp float;precision highp int;
`;
  const SK = `uniform vec4 uB[${NBN * 2}];
void dq(vec4 bi,vec4 bw,out vec4 r,out vec4 d){ivec4 i=ivec4(bi);vec4 a=uB[i.x*2];r=vec4(0.);d=vec4(0.);
for(int k=0;k<4;k++){vec4 q=uB[i[k]*2];float w=bw[k]*(dot(q,a)<0.?-1.:1.);r+=w*q;d+=w*uB[i[k]*2+1];}float l=length(r);r/=l;d/=l;}
vec3 rv(vec4 r,vec3 v){return v+2.*cross(r.xyz,cross(r.xyz,v)+r.w*v);}
vec3 rp(vec4 r,vec4 d,vec3 p){return rv(r,p)+2.*(r.w*d.xyz-d.w*r.xyz+cross(r.xyz,d.xyz));}
/* under a raised arm the blend above puffs outward; a plain average pulls in, as the side of the chest does. The mix is right. */
vec3 arm(vec4 bi,vec4 bw,vec3 q,vec3 P){ivec4 i=ivec4(bi);float a=0.,c=0.;vec3 s=vec3(0.);for(int k=0;k<4;k++){int b=i[k];if((b>=6&&b<=8)||(b>=16&&b<=18))a+=bw[k];else if(b>=1&&b<=4)c+=bw[k];}float m=clamp(a*c*5.,0.,1.);if(m<.01)return P;for(int k=0;k<4;k++)if(bw[k]>0.)s+=bw[k]*rp(uB[i[k]*2],uB[i[k]*2+1],q);return mix(P,s,m*.85);}
`;
  /* A: body ao,hair,-,- | cloth ao,edge,waist,- | hair shell layer.  m: morph, eyelids on the face and finger curl on the hands */
  const VIN = `layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec4 bi;layout(location=3)in vec4 bw;layout(location=4)in vec4 a;layout(location=5)in vec3 tn;layout(location=6)in vec3 m;
uniform float uBreath,uLayer,uThick,uSty;uniform vec3 uMor,uComb;uniform int uPart;
vec3 rest(){if(uPart==7)return p;vec3 q=p+m*(p.y>1.25&&abs(p.z)<.14?uMor.x:p.z>0.?uMor.y:uMor.z);float y=p.y;
q+=vec3(n.x*1.5,n.y*.2,n.z)*uBreath*.008*smoothstep(1.05,1.22,y)*(1.-smoothstep(1.42,1.52,y))*step(abs(p.z),.2);
if(uPart==3){float h=a.y*.0794*2.,g=smoothstep(.0,uLayer<0.?.05:.028,h);vec3 c=normalize(uComb-p);c=normalize(c-n*dot(c,n));
if(uSty>.5){float t=uComb.y-p.y,up=smoothstep(.125,.055,t),fr=smoothstep(-.035,.075,p.x-uComb.x),m=(.20+up*(.72+1.15*fr))*(.35+.65*g),l=uLayer;vec3 d=vec3(-.60+.20*fr,.16*fr,-.85);d-=n*min(dot(d,n),0.);q+=uThick*m*(n*l*(1.-.28*l)+d*l*l*1.15*up);return q;}
q+=n*(uLayer<0.?.0012+.0065*g:uLayer*uThick*(.35+.65*g))-c*(uLayer<0.?0.:uLayer*uLayer*uThick*.55);}return q;}
`;
  const VS = HEAD + SK + VIN + `uniform mat4 uM;uniform vec3 uEye;uniform float uCloth,uPx;uniform vec4 uCa[${CAPN}],uCb[${CAPN}];uniform int uMask[${NBN}];layout(location=7)in vec3 gp;layout(location=8)in vec3 gn;layout(location=9)in vec4 ga;layout(location=10)in vec4 gb;layout(location=11)in vec3 gt;out vec3 vP,vN,vR,vT,vC,vG,vM,vS;out vec4 vA;out float vO;
void main(){vec4 r,d;dq(bi,bw,r,d);vec3 q=rest(),P=arm(bi,bw,q,rp(r,d,q)),N=normalize(rv(r,n));if(uPart==7){/* a single hair: a ribbon turned to the eye, never thinner than most of a pixel; what it gains in width it gives back in strength */vec3 T=N,e=normalize(uEye-P);float w=a.w,m=distance(uEye,P)*uPx,k=max(w,m);vec3 S=normalize(cross(T,e)+1e-5);P+=S*a.x*k;vP=P;vN=normalize(rv(r,tn));vR=p;vA=vec4(a.x,a.y,a.z,pow(w/k,mix(1.25,.62,smoothstep(.00012,.00040,w))));vT=T;vC=S;vG=vec3(0.);vM=vec3(0.);vS=vec3(0.);vO=1.;gl_Position=uM*vec4(P,1.);return;}P.y=max(P.y,.003);vP=P;vN=N;vR=p;vA=a;vT=rv(r,vec3(0,1,0));vC=tn*1.992;vG=gp;vM=gn;vS=vec3(0.);
if(uPart==1){vec3 a=rv(r,cross(gt,n)),b=rv(r,gt);ivec4 j=ivec4(bi);for(int k=0;k<4;k++){vec3 w=rp(uB[j[k]*2],uB[j[k]*2+1],q);a+=ga[k]*w;b+=gb[k]*w;}float la=length(a),lb=length(b);vS=vec3(1.-lb,dot(a,b)/max(la*lb,1e-4),1.-la);vec3 c=cross(b,a);if(dot(c,N)<0.)c=-c;float lc=length(c);if(lc>.12)N=normalize(mix(N,c/lc,.6*smoothstep(.12,.4,lc)*step(0.,dot(c/max(lc,1e-4),N)-.3)));vN=N;vT=normalize(b-N*dot(b,N)+1e-5);}
float o=1.;ivec4 i=ivec4(bi);for(int c=0;c<${CAPN};c++){float f=0.;for(int k=0;k<4;k++)f+=bw[k]*float((uMask[i[k]]>>c)&1);if(f<.02)continue;vec3 A=uCa[c].xyz,B=uCb[c].xyz-A,v=P-A;float t=clamp(dot(v,B)/max(dot(B,B),1e-5),0.,1.);vec3 e=A+B*t-P;float l=length(e),R=mix(uCa[c].w,uCb[c].w,t),x=min(R/max(l,1e-3),1.);o*=1.-f*.85*x*x*smoothstep(-.35,.8,dot(N,e)/max(l,1e-3));}
vO=o;gl_Position=uM*vec4(P,1.);
/* a shirt lies over the trousers: near its hem it wins the depth test by two centimetres, so the edge stays clean where a hip bends */
if(uPart==1&&uCloth<1.5){float h=(1.-smoothstep(1.02,1.16,p.y))*.024;if(h>0.){vec4 c=uM*vec4(P+normalize(uEye-P)*h,1.);gl_Position.z=c.z/c.w*gl_Position.w;}}}`;
  const DS = HEAD + SK + VIN + `uniform mat4 uS;out float vh;void main(){vec4 r,d;dq(bi,bw,r,d);vec3 q=rest(),P=arm(bi,bw,q,rp(r,d,q));P.y=max(P.y,.003);vh=uPart==3?a.y:1.;gl_Position=uS*vec4(P,1.);}`;
  const DF = HEAD + `in float vh;void main(){if(vh<.0)discard;}`;
  const LIT = `uniform highp sampler2DShadow uT;uniform highp sampler2D uD;uniform mat4 uS;uniform vec3 uL,uKey,uFill,uRim,uRL,uEye;uniform float uSat;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float tap(vec3 c,float r,int n){float o=0.,a=ign(gl_FragCoord.xy)*6.2832;for(int i=0;i<n;i++){float t=sqrt((float(i)+.5)/float(n)),g=float(i)*2.39996+a;o+=texture(uT,vec3(c.xy+vec2(cos(g),sin(g))*t*r,c.z));}return o/float(n);}
float shade(vec3 P,vec3 N){vec4 s=uS*vec4(P+N*.011,1.);vec3 c=s.xyz*.5+.5;if(any(lessThan(c.xy,vec2(0)))||any(greaterThan(c.xy,vec2(1))))return 1.;c.z-=.0020;return tap(c,.0034,12);}
float shadeF(vec3 P){vec4 s=uS*vec4(P,1.);vec3 c=s.xyz*.5+.5;if(any(lessThan(c.xy,vec2(0)))||any(greaterThan(c.xy,vec2(1))))return 1.;c.z-=.001;float b=0.,n=0.,a=ign(gl_FragCoord.yx)*6.2832;for(int i=0;i<10;i++){float t=sqrt((float(i)+.5)/10.),g=float(i)*2.39996+a;float z=texture(uD,c.xy+vec2(cos(g),sin(g))*t*.035).r;if(z<c.z){b+=z;n++;}}if(n<.5)return 1.;return tap(c,clamp((c.z-b/n)*.26,.0025,.045),20);}
vec3 film(vec3 x){float L=dot(x,vec3(.3,.59,.11));x=mix(vec3(L),x,mix(.92,.72,smoothstep(.3,1.6,L)));x*=.76;x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);x=mix(vec3(dot(x,vec3(.3,.59,.11))),x,uSat);return pow(clamp(x,0.,1.),vec3(1./2.2));}
`;
  const NOISE = `float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
  /* parts: 0 skin 1 cloth 2 prop 3 hair on the scalp 4 bun 5 eye 6 lashes */
  const FS = HEAD + LIT + NOISE + `in vec3 vG,vM,vS;uniform sampler2D uFab,uFabH;uniform float uFabK;in vec3 vP,vN,vR,vT,vC;in vec4 vA;in float vO;uniform vec3 uCol,uHairC,uComb,uER,uEL,uBunX;uniform vec4 uFold;uniform vec3 uKn,uHp;uniform vec3 uTvP,uTvC;uniform float uEnv,uCloth,uSty,uLayer,uBrow,uLips,uWaist,uAo;uniform int uPart;out vec4 o;
float D(float nh,float r){float a=r*r,b=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*b*b);}
float spec(vec3 n,vec3 v,vec3 l,float r,float f0){vec3 h=normalize(l+v);float nl=max(dot(n,l),0.),nv=max(dot(n,v),.05),k=r*r*.5,vh=max(dot(v,h),0.);float F=f0+(1.-f0)*pow(1.-vh,5.);return D(max(dot(n,h),0.),r)*F*nl/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k))*1.;}
float kk(vec3 t,vec3 v,vec3 l,float e){float a=dot(t,normalize(l+v));return pow(sqrt(max(0.,1.-a*a)),e);}
void main(){vec3 n=normalize(vN),v=normalize(uEye-vP);float ao=1.,sk=0.,A=1.,rg=.5,f0=.03,sheen=0.;float rgc=0.;vec3 b=uCol,hs=vec3(0.),tg=vec3(0.);bool hair=false;float d5=0.,cvS=0.,exS=0.,vOc=vO;vec3 gN=n;
if(uPart==0){if(dot(n,v)<-.3)n=-n;ao=mix(1.,vA.x,uAo);sk=1.;b*=vec3(.74,.70,.68);vec3 t=mix(vec3(1.),vC,.80);b*=t*(.97+.05*ns(vR*38.));{float m1=ns(vR*9.),m2=ns(vR*95.),pr=ns(vR*900.);b*=mix(vec3(.985,1.,1.01),vec3(1.03,.965,.94),m1)*(.975+.05*m2);b*=1.-.07*smoothstep(.62,.9,pr)*smoothstep(.0012,.0004,fwidth(vR.y));}
 vec3 e=vR.z>0.?uER:uEL;float z=(abs(vR.z)-abs(e.z)),x=z/.024,ar=.0034*(1.-pow(abs(x-.22)/1.05,2.));float y=vR.y-(e.y+.0150+ar*1.5-.0022*uBrow),w=.0028*(1.+.45*uBrow)*smoothstep(1.22,.1,x)*smoothstep(-.95,-.45,x)+1e-5;
 float st=ns(vec3(vR.z*1500.+vR.y*900.*sign(vR.z),vR.y*260.,1.)),br=smoothstep(1.5,.2,abs(y)/w+st*.8-.25)*step(e.x-.03,vR.x)*step(-.9,x)*step(x,1.2);b=mix(b,uHairC*1.15,br*mix(.70,.30,uSty));
 b=mix(b,b*vec3(.97,.80,.80),uLips*smoothstep(1.25,1.45,vC.r/max(vC.g,.05)));
 n=normalize(n+(ns(vR*420.)-.5)*.045*vT+(vec3(ns(vR*150.),ns(vR*150.+7.),ns(vR*150.+13.))-.5)*.035);rg=.46;
 float hz=vA.y;if(uSty>.5){float hm=hz*.1588+(ns(vR*210.)-.5)*.006,dn=uComb.y-vR.y,sd=smoothstep(.060,.150,dn);float cv=mix(smoothstep(-.001,.007,hm),smoothstep(-.001,.012,hm)*.97,sd);/* the taper: skin shows through more and more towards the ears and the neck */float fd=smoothstep(.098,.168,dn+(ns(vR*150.)-.5)*.010);cv*=mix(1.,.26,fd)*mix(1.,smoothstep(.0,.020,hm),fd);/* under the fringe: a ragged shade of hair on the forehead, so it stays a fringe when the picture is small */float fg=smoothstep(.055,.085,vR.x-uComb.x)*smoothstep(uER.y+.021,uER.y+.030,vR.y),sk1=ns(vec3((vR.z-vR.y*.55)*330.,vR.y*22.,3.)),sk2=ns(vec3((vR.z-vR.y*.5)*120.,vR.y*9.,7.));cv=max(cv,fg*smoothstep(-.0225,-.0150,hz*.1588+(sk1-.5)*.010+(sk2-.5)*.016)*.93);cvS=clamp(cv,0.,1.);b=mix(b,uHairC*.20,cvS*.97);
 /* a shaved jaw is a little cooler than the cheek */ float jw=smoothstep(.040,.056,e.y-vR.y)*smoothstep(-.035,.0,vR.x-e.x+.055)*(1.-smoothstep(.125,.150,e.y-vR.y))*uBrow;b*=mix(vec3(1.),vec3(.90,.925,.95)*(.96+.08*ns(vR*1100.)),jw*.8);}
else b=mix(b,uHairC*.8,.88*smoothstep(-.05,.12,hz)*step(0.,uLayer));}
else if(uPart==1){float e=vA.y*.1275;bool pants=uCloth>1.5;ao=pants?mix(1.,vA.x,.85):mix(1.,max(vA.x,.42),.75);
 /* where a raised arm folds the cloth over, its far side is still the same shirt: light it as such, not as a hole */
 if(dot(n,v)<0.&&e>.035){float k=smoothstep(.035,.06,e);n=normalize(mix(n,n-2.*dot(n,v)*v,k));gN=n;vOc=mix(vOc,max(vOc,.75),k);}
 /* folds from a cloth simulation (img/cloth.jpg), laid along and around the limb; how strong they are comes from how the posture squeezes and twists the cloth right here */
 vec3 m2=vM*vM;m2=m2*m2;float wx=m2.x/max(m2.x+m2.z,1e-4);vec2 U1=vec2(-vG.z*(vM.x<0.?-1.:1.),vG.y),U2=vec2(vG.x*(vM.z<0.?-1.:1.),vG.y);
 float low=pants?smoothstep(.62,.12,vR.y):0.,cuff=pants?(1.-smoothstep(.044,.052,e))*step(vR.y,.5):0.,stack=pants?exp(-pow((e-.085)/.045,2.))*step(vR.y,.5):0.;
 float hem=pants?0.:exp(-pow((e-.02)/.05,2.));
 float cy=clamp(vS.x,-.4,.75),cx=clamp(vS.z,-.4,.75),sh=clamp(vS.y,-.8,.8);
 float Ay=(pants?.13+.25*low+.70*stack:.17)+1.5*max(cy-.03,0.)-.5*max(-cy,0.),Ax=(pants?.10:.13+.12*hem)+1.1*max(cx-.04,0.)-.35*max(-cx,0.),As=(pants?.16:.24)+1.1*abs(sh);
 Ay=clamp(Ay,.04,1.15)*(1.-cuff);Ax=clamp(Ax,.03,.8)*(1.-cuff);As=clamp(As,.05,.95)*(1.-cuff);float sw=smoothstep(-.10,.10,sh);float fs=pants?.80:.70;
 /* under a raised arm the cloth is crushed past what a pattern of folds can say: let it rest in one soft shadow there */
 if(!pants){exS=smoothstep(.30,.75,max(abs(vS.x),max(abs(vS.y),abs(vS.z))))*smoothstep(1.20,1.30,vR.y)*smoothstep(.10,.15,abs(vR.z));Ay*=1.-.85*exS;Ax*=1.-.85*exS;As*=1.-.85*exS;n=normalize(mix(n,normalize(gN*.4+v*.7+uL*.35),exS*.75));vOc=mix(vOc,.8,exS);ao=mix(ao,.72,exS);}
 vec2 g=vec2(0.);float H=0.;for(int i=0;i<2;i++){float w=i==0?wx:1.-wx;if(w<.02)continue;vec2 u=(i==0?U1:U2)+(i==0?vec2(.13,.0):vec2(.0,.21));
  vec2 ua=u*vec2(1.7,1.55)*fs,uc=u.yx*vec2(1.25,1.9)*fs+.37,ud=u*vec2(1.5,1.35)*fs+.61;vec2 a=texture(uFab,ua).xy*2.-1.,c=texture(uFab,uc).xy*2.-1.,d1=texture(uFab,ud).zw*2.-1.,d2=texture(uFab,ud*vec2(-1.,1.)).zw*2.-1.,f=texture(uFab,u*vec2(3.6,3.9)+.17).xy*2.-1.;
  g+=w*(a*Ay+c.yx*Ax+(d1*sw+d2*vec2(-1.,1.)*(1.-sw))*As+f*Ay*.25);H+=w*((texture(uFabH,ua).x-.5)*Ay+(texture(uFabH,uc).x-.5)*Ax+(mix(texture(uFabH,ud*vec2(-1.,1.)).y,texture(uFabH,ud).y,sw)-.5)*As);}
 vec3 bt=normalize(cross(vT,n)+1e-5);n=normalize(n-(bt*g.x+vT*g.y)*uFabK*(pants?.56:.42));ao*=clamp(1.+H*.5,.5,1.1);
 /* the yarn: melange jersey above, a dry matte weave below; both fade out before they could shimmer */
 vec3 kp=vG*vec3(1500.,620.,1500.);float fk=clamp(1.5-max(fwidth(kp.x+kp.z),fwidth(kp.y))*1.1,0.,1.),kn=mix(.5,ns(kp),fk);vec3 kq=vG*vec3(420.,150.,420.);float fq=clamp(1.5-max(fwidth(kq.x+kq.z),fwidth(kq.y))*1.1,0.,1.),kh=mix(.5,ns(kq),fq);
 b*=pants?.94+.12*kn:.80+.22*kn+.18*kh;b*=.96+.08*ns(vR*22.);rg=pants?.70:.82;sheen=pants?.8:1.15;
 /* ribbed cuffs and collar, stitched hems */
 float q=fwidth(e)+2e-4,ang=(abs(vM.x)>abs(vM.z)?vG.z:vG.x)*1400.,rf=clamp(1.6-fwidth(ang)*.9,0.,1.),band=pants?cuff:(1.-smoothstep(.014,.016,e))*step(1.30,vR.y)*step(abs(vR.z),.13);
 float rb=cos(ang)*rf;n=normalize(n+bt*sin(ang)*rf*.30*band);b*=1.+.16*rb*band;
 float s0=pants&&vR.y<.5?.048:!pants&&band>0.?.0155:.017,s1=1.-smoothstep(.0008,.0008+q,abs(e-s0)),s2=vR.y>.5&&band<=0.?1.-smoothstep(.0008,.0008+q,abs(e-s0+.004)):0.;b*=1.-.42*max(s1,s2)*smoothstep(.004,.0008,q);ao*=1.-.25*exp(-pow((e-s0)/.004,2.));
 n=normalize(n+(kn-.5)*.12*vT);}
else if(uPart==2){b=uCol;rg=.8;sheen=.5;n=normalize(n+(ns(vR*vec3(300.))-.5)*.16);b*=.92+.16*ns(vR*260.);}
else if(uPart==3){float h=vA.y*.1588;vec3 c=normalize(uComb-vR),u=normalize(cross(uBunX,vec3(0,1,0))),w=cross(uBunX,u);float az=atan(dot(c,u),dot(c,w)),rd=length(uComb-vR);
 hair=true;vec3 ct=normalize(c-normalize(vN)*dot(c,normalize(vN)));tg=normalize(cross(n,cross(vT,n)));
 if(uLayer<0.){float s=ns(vec3(az*95.,rd*5.,2.)),s2=ns(vec3(az*260.,rd*9.,5.));float fr=h/.015+(s-.5)*.35+(s2-.5)*.55;if(fr<.02)discard;A=smoothstep(.02,.95,fr);b=uHairC*(.55+.9*s*s2+.25*s);n=normalize(n+dFdx(vP)*0.+((s-.5)*.22+(s2-.5)*.22)*normalize(cross(n,vT)));ao=mix(.6,1.,smoothstep(0.,.02,h));}
 else if(uSty>.5){vec3 d=normalize(vec3(-.50,.30,-.62)),e=normalize(cross(d,vec3(0,1,0))),f=cross(d,e);float t=uComb.y-vR.y,up=smoothstep(.125,.055,t);vec3 w=vec3(dot(vR,e),dot(vR,f),dot(vR,d));w.xy+=.004*(ns(vR*34.)-.5);
float s=ns(vec3(w.xy*820.,w.z*34.)),c2=ns(vec3(w.xy*190.,w.z*16.+3.)),k=ns(vR*620.),dn=mix(k*.75+s*.25,s*.62+c2*.38,up);if(h<.0||dn<uLayer*mix(.80,.62,up)+.12-.25*smoothstep(0.,.012,h)*(1.-uLayer))discard;
A=smoothstep(.0,.030,h+(dn-.5)*.018);if(uLayer<.05)A*=.88;b=uHairC*(.22+.80*uLayer*(.5+.5*up)+.30*s);ao=.35+.65*uLayer;tg=normalize(mix(tg,d,up));n=normalize(n+((s-.5)*.55*e+(c2-.5)*.9*f)*up+(k-.5)*.5*vT*(1.-up));}
else{vec3 g=vR*760.;float s=ns(vec3(az*150.,rd*26.,1.)),s2=ns(g*.55);float d=mix(s2,s,.55);if(h<.0||d<uLayer*.74+.10-.25*smoothstep(0.,.012,h)*(1.-uLayer))discard;A=smoothstep(.0,.020,h+(d-.5)*.012);if(uLayer<.05)A*=.85;b=uHairC*(.35+.75*uLayer+.35*s);ao=.45+.55*uLayer;n=normalize(n+(d-.5)*.7*vT);}}
else if(uPart==4){hair=true;float s=ns(vec3(vA.y*64.,vA.z*7.,3.)),s2=ns(vec3(vA.y*170.,vA.z*9.,3.));b=uHairC*(.55+.9*s*s2+.25*s);tg=normalize(vT);ao=vA.x;n=normalize(n+(s-.5)*.55*cross(n,tg));}
else if(uPart==5){vec3 d=normalize(vA.xyz);d5=d.y;float r=length(d.yz),an=atan(d.y,d.z);float ir=1.-smoothstep(.455,.49,r);vec3 ic=mix(vec3(.026,.013,.008),vec3(.085,.042,.022),ns(vec3(an*9.,r*9.,1.))*(1.-r))*(1.-.65*smoothstep(.36,.48,r));ic=mix(ic,vec3(.004),1.-smoothstep(.17,.2,r));b=mix(vec3(.50,.465,.45)*mix(1.,.60,smoothstep(.5,1.,r)),ic,ir*step(0.,d.x));rg=.1;f0=.05;ao=mix(.35,.95,smoothstep(.55,-.1,d.y));n=normalize(n);}
else if(uPart==7){hair=true;tg=normalize(vT);float h=vA.y;b=uHairC*(.30+.75*vA.z+.22*h);ao=mix(.22,1.,smoothstep(0.,.7,h));n=normalize(normalize(vN)+normalize(vC)*vA.x*.8);A=vA.w*(1.-smoothstep(.80,1.,h)*.8);if(A<.02)discard;}
else{float s=abs(fract(vA.y*34.)-.5)*2.;if(vA.z>.72||s<vA.z*1.25-.25)discard;b=vec3(.012,.009,.008);ao=.6;rg=.6;}
float nv=max(dot(n,v),0.),nl=dot(n,uL),s=uPart==5||uPart==6?1.:mix(shade(vP,gN),.62,exS*.85);float occ=ao*mix(uPart==1?(uCloth<1.5?.66:.52):.30,1.,vOc);
vec3 dif;if(sk>.5){vec3 w=vec3(.42,.20,.12)*mix(1.,.3,1.-uSat);vec3 x=clamp((vec3(nl)+w)/(1.+w),0.,1.);x*=x*(1.6-.6*x);dif=x*mix(vec3(s),vec3(sqrt(s),s,s*(.6+.4*s)),.55*uSat);}else dif=vec3(clamp((nl+.06)/1.06,0.,1.)*s);
float up=.5+.5*n.y,fl=smoothstep(.0,.55,vP.y+.12);vec3 amb=uFill*mix(.50,1.12,up)*mix(.45,1.,max(fl,up));vec3 front=uFill*.40*pow(clamp(dot(n,normalize(v+vec3(0,.25,0)))*.5+.5,0.,1.),2.);
if(uEnv>.5){float wx=clamp(-n.x*.5+.5,0.,1.),wz=abs(n.z);vec3 sky=mix(vec3(.30,.33,.46),vec3(.62,.34,.30),clamp(wx*.7+wz*.4,0.,1.)),flr=vec3(.42,.27,.17);amb=mix(flr*.55,sky,smoothstep(-.7,.6,n.y+wx*.25))*mix(.40,1.,max(fl,up))*(uPart==1?.48:.62)+uFill*.20;front*=.55;}
vec3 mo=occ+(1.-occ)*b*occ*.9;vec3 c=b*(uKey*dif*mix(1.,occ,.35)+(amb+front)*mo);
float rl=max(dot(n,uRL),0.);occ*=1.-.95*cvS;float ro=occ*occ*smoothstep(.0,.35,vP.y+.2);
if(hair){vec3 t2=tg;float k1=kk(normalize(t2+n*.12),v,uL,70.),k2=kk(normalize(t2-n*.10),v,uL,18.),k3=kk(t2,v,uRL,30.);float fz=uPart==7?.46:uLayer>=0.&&uPart==3?(uSty>.5?.25+.55*uLayer:.25):1.;c+=(uKey*s*smoothstep(-.1,.4,nl)*fz*(k1*.045+k2*.09*(uHairC*3.+.08))+uRim*k3*.03*ro*fz+uFill*kk(t2,v,normalize(v+vec3(0,1.2,0)),22.)*(uPart==7?.007:.03))*ao;}
else{c+=uKey*s*spec(n,v,uL,rg,f0)*(sk>.5?.55:1.);if(sk>.5)c+=uKey*s*spec(n,v,uL,.34,.022)*.12;if(cvS>0.)c*=1.-.93*cvS;c+=uFill*spec(n,v,normalize(v+vec3(0,.8,0)),max(rg,.3),f0)*occ*.9;}
c+=uRim*(uEnv>.5?.45:1.)*ro*(hair?b*rl*.75:b*rl*.75+spec(n,v,uRL,max(rg-.05,.12),f0)*(uPart==1?.30:sk>.5?.9:1.4));
if(uEnv>.5)for(int i=0;i<2;i++){vec3 tl=vec3(-2.55,1.62,i==0?2.55:-2.55)-vP;float t2=dot(tl,tl);tl/=sqrt(t2);float tn=clamp((dot(n,tl)+.22)/1.22,0.,1.),fo=15./(1.5+t2)*occ;vec3 lc=mix(vec3(1.,.60,.31),vec3(1.,.71,.49),sk)*fo;c+=lc*(b*tn*tn*.80+(hair?.0:1.)*spec(n,v,tl,max(rg-.05,.26),f0)*(uPart==1?.35:.8));if(hair)c+=lc*(kk(tg,v,tl,24.)*.004+kk(tg,v,tl,90.)*.006)*ao;if(sk>.5&&cvS<.5)c+=lc*b*vec3(.9,.32,.2)*pow(clamp(dot(-v,tl)*.5+.5,0.,1.),3.)*pow(1.-nv,2.)*.35;}
{vec3 tl=uTvP-vP;float t2=dot(tl,tl);tl/=sqrt(t2);float tn=clamp((dot(n,tl)+.30)/1.30,0.,1.),fo=15./(2.+t2)*occ;c+=uTvC*fo*(b*tn*tn*.75+(hair?.10:1.)*spec(n,v,tl,max(rg-.05,.28),f0)*.8);}
if(uPart==5){vec3 g=reflect(-v,n);float k=dot(g,normalize(uL+v*.9+vec3(0,.35,0)));c+=uKey*smoothstep(.972,.990,k)*.55*smoothstep(.9,.35,abs(d5));c*=.92;}float fr=pow(1.-nv,4.);c+=sheen*(b*.9+.012)*fr*(uFill*.9+uKey*s*max(nl,0.)*.35)*occ;if(sk>.5)c+=b*uFill*fr*.45*occ*(1.-cvS);
o=vec4(film(c),A);}`;
  const FV = HEAD + `layout(location=0)in vec3 p;uniform mat4 uM;out vec3 vP;void main(){vP=p;gl_Position=uM*vec4(p,1.);}`;
  const FF = HEAD + LIT + NOISE + `in vec3 vP;uniform vec3 uFloor,uMat;uniform vec4 uBox,uCa[${CAPN}],uCb[${CAPN}];uniform float uA,uRing;uniform vec3 uRingC;uniform vec2 uC;out vec4 o;
void main(){vec2 q=vP.xz-uC;float r=length(q*vec2(.8,1.));vec2 c=abs(vP.xz-uBox.xy)-uBox.zw+.035;float m=length(max(c,0.))+min(max(c.x,c.y),0.)-.035,w=fwidth(m)+1e-4;float im=(1.-smoothstep(-w,w,m))*step(.001,uBox.z);
float s=shadeF(vP),oc=1.;for(int i=0;i<${CAPN};i++){vec3 A=uCa[i].xyz,B=uCb[i].xyz-A,v=vP-A;float t=clamp(dot(v,B)/max(dot(B,B),1e-5),0.,1.);vec3 e=A+B*t-vP;float l=length(e),R=mix(uCa[i].w,uCb[i].w,t)*1.05,x=min(R/l,1.);oc*=1.-.62*x*x*clamp(e.y/l*1.15,0.,1.);}
float pool=1.-smoothstep(.1,2.1,r);float gr=ns(vP*240.);vec3 b=mix(uFloor,uMat*(.95+.1*gr)*(1.-.10*smoothstep(-.022,-.006,m)),im);
vec3 l=uKey*uL.y*.42*s*(.30+.70*pool)+uFill*(.45+.4*pool)*oc;float e=im*(1.-smoothstep(0.,.012,abs(m+.006)));vec3 col=film(b*l*mix(1.,oc,.35)+b*uKey*e*.05*s);
float a=uA*(1.-smoothstep(.45,2.25,r)),AA=max(a,im);
if(uRing>=0.){float R=1.14+.26*uRing,t=abs(length(q)-R);float g=(1.-smoothstep(.0,.006+fwidth(t),t))*(1.-im);col=mix(col,uRingC,g*.75);AA=max(AA,g*.75);}
float dk=1.-mix(1.,s,.62)*mix(1.,oc,.8);float sh=clamp(dk,0.,1.)*.62*(1.-smoothstep(1.1,2.5,r))*(1.-im)*(1.-uA);vec3 pm=col*AA;float T=sh*(1.-AA);o=vec4(pm,AA+T);}`;
  /* the apartment. City first, at infinity; then walls and furniture with their light already baked; the oak floor mirrors the city softly */
  const CV = HEAD + `out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(q,.9999,1.);}`;
  const CITY = `uniform sampler2D uCity;vec3 city(vec3 d,float l){float la=degrees(asin(clamp(d.y,-1.,1.)));return textureLod(uCity,vec2(.5+atan(d.x,-d.z)/6.28318531,clamp(1.-(la+25.)/45.,.004,.996)),max(l-2.,0.)).rgb;}`;
  const CF = HEAD + CITY + `in vec2 q;uniform vec3 uX,uY,uZ;uniform vec2 uT;uniform float uLod,uDim;out vec4 o;void main(){vec3 d=normalize(uX*q.x*uT.x+uY*q.y*uT.y-uZ);vec3 c=city(d,uLod);c=mix(c,city(d,3.5),.35);c=c*c*.35+c*.48+city(d,5.5)*.12;o=vec4(c*vec3(.70,.76,.86)*uDim,1.);}`;
  const RV = HEAD + `layout(location=0)in vec3 p;layout(location=1)in vec2 u;uniform mat4 uM;out vec3 vP;out vec2 vU;void main(){vP=p;vU=u;gl_Position=uM*vec4(p,1.);}`;
  const RF = HEAD + CITY + `in vec3 vP;in vec2 vU;uniform sampler2D uTex;uniform int uFl;uniform vec3 uEye,uTvP,uTvN,uTvC;uniform float uDim;out vec4 o;
void main(){vec3 tvr=vec3(0.);vec3 c=texture(uTex,vU).rgb;if(uFl==1){vec3 v=normalize(vP-uEye),r=vec3(v.x,-v.y,v.z);float tx=r.x<0.?(-3.6-vP.x)/r.x:(4.2-vP.x)/r.x,tz=(sign(r.z)*3.3-vP.z)/(abs(r.z)<1e-4?1e-4:r.z),t=min(tx,tz);vec3 h=vP+r*t;float F=.05+.75*pow(1.-max(r.y,0.),5.),gl=step(h.y,2.76)*(tx<tz&&r.x>0.?0.:1.);
float a=tx<tz?abs(fract((h.z+3.3)/1.65+.5)-.5)*1.65:abs(fract((h.x+3.6)/1.56+.5)-.5)*1.56;gl*=smoothstep(.0,.10+.02*t,a)*smoothstep(.05,.28,h.y)*mix(1.,smoothstep(0.,.16,abs(h.y-1.07)),.5);
vec3 R=mix(vec3(.10,.065,.04),city(r,3.2+.25*t),gl);vec2 L=h.xz-vec2(-2.55,sign(h.z)*2.55);R+=vec3(1.,.55,.25)*exp(-dot(L,L)*1.4-pow((h.y-1.5)/.42,2.))*.9;c+=R*F*smoothstep(.0,.25,max(abs(vP.x)-1.75,abs(vP.z)-1.25));
float nd=dot(r,uTvN);if(nd<0.){float tt=dot(uTvP-vP,uTvN)/nd;vec3 hp=vP+r*tt-uTvP;vec2 q=abs(vec2(dot(hp,vec3(uTvN.z,0.,-uTvN.x)),hp.y))-vec2(.96,.54);float sf=.05+.10*tt;if(tt>0.)tvr=uTvC*(1.-smoothstep(-sf,sf,max(q.x,q.y)))*(.16+.5*F)*smoothstep(.0,.25,max(abs(vP.x)-1.75,abs(vP.z)-1.25));}}
else{vec2 cq=vec2(vP.x+.90,abs(vP.z)-2.72);if(vP.y>.362&&vP.y<.76&&dot(cq,cq)<.04){/* the cup is polished: it picks up the lamps and the city */vec3 v=normalize(vP-uEye),n=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(n,v)>0.)n=-n;float r=length(cq);vec3 g=normalize(vec3(cq.x,0.,(vP.z>0.?1.:-1.)*cq.y)+1e-4);n=r<.127?normalize(n+g*.6):n;vec3 f=reflect(v,n);float sd=vP.z>0.?1.:-1.;vec3 l=normalize(vec3(-2.55,1.5,sd*2.55)-vP),u=normalize(vec3(0.,2.8,0.)-vP);
float k=pow(max(dot(f,l),0.),26.)*1.5+pow(max(dot(f,u),0.),14.)*.55,fr=pow(1.-max(dot(n,-v),0.),3.);c=c*.8+vec3(1.,.70,.28)*(k+.05+.22*fr)+city(f,4.)*vec3(1.,.72,.36)*.5;}
/* the candles are lit: warm wax, brightest under the flame */vec2 ca=vec2(vP.x-(vP.z>0.?.17:.82),abs(vP.z)-2.72),cb=vec2(vP.x+.15,abs(vP.z)-4.15);float wa=dot(ca,ca)<.0017?(vP.y-.31)/.09:dot(cb,cb)<.0022&&vP.y>.421?(vP.y-.42)/.14:-1.;if(wa>.004)c=mix(vec3(.30,.10,.03),vec3(1.25,.66,.26),pow(clamp(wa,0.,1.),1.6));}
vec3 tl=uTvP-vP;float t2=dot(tl,tl);c=c*uDim+(c*2.6+.05)*uTvC*smoothstep(-.15,.75,dot(-tl,uTvN)/sqrt(t2))*3.2/(2.+t2)+tvr;o=vec4(c,1.);}`;
  /* the television stands on the walnut cabinet, straight ahead of the person on the mat, and never moves. Its screen is left see-through and the video sits behind the picture, so the body passes in front of it. */
  const TV = { x: 4.04, y: 1.215, w: .96, h: .54 }; let tv = null, TP, tvm;
  const tvp = [TV.x, TV.y, 0], tvn = [-1, 0, 0], tvr = [0, 0, 1], tvCorner = (x, y) => [TV.x, TV.y + y * TV.h, x * TV.w], CORN = [[-1, 1], [1, 1], [1, -1], [-1, -1]], tvShown = K => K.eye[0] < TV.x - .4;
  /* a camera angle as seen from its own side of the mat: 0 is square to the side, 90 looks the person in the face, -90 is from behind */
  const tvFront = yaw => { let a = ((yaw + 540) % 360) - 180; return Math.cos(a * D) < -1e-6 ? ((180 - a + 540) % 360) - 180 : a; }, tvSees = yaw => { const a = tvFront(yaw); return a <= 0 && a >= -95; };
  const tvPts = yaw => tvSees(yaw) ? CORN.map(([x, y]) => tvCorner(x, y)) : null;
  /* the nearest angle that still shows the posture from the side and has the screen in view */
  const tvYaw = yaw => { const b = tvFront(yaw) > 40 ? -38 : -24; return Math.cos(yaw * D) < -1e-6 ? 180 - b : b; };
  function tvBox(cam, w, h) { const K = camera(cam, w / h), q = []; if (!tvShown(K)) return null; for (const [x, y] of CORN) { const p = tvCorner(x, y), c = [0, 1, 3].map(i => K.m[i] * p[0] + K.m[4 + i] * p[1] + K.m[8 + i] * p[2] + K.m[12 + i]); if (c[2] < .1) return null; q.push([(c[0] / c[2] * .5 + .5) * w, (.5 - c[1] / c[2] * .5) * h]); } return { q }; }
  const TVV = HEAD + `layout(location=0)in vec3 p;layout(location=1)in vec3 c;uniform mat4 uM;uniform vec3 uP,uN;out vec3 vC;void main(){vec3 r=vec3(uN.z,0.,-uN.x);vC=c;gl_Position=uM*vec4(uP+r*p.x+vec3(0,p.y,0)+uN*p.z,1.);}`;
  const TVF = HEAD + `in vec3 vC;uniform vec3 uC;uniform float uOn;out vec4 o;void main(){o=vC.x<0.?mix(vec4(.016,.017,.021,1.),vec4(0.),uOn):vec4(vC+uC*vC*1.5,1.);}`;
  function tvDraw(K) {
    if (!TP) TP = prog(TVV, TVF); if (!tvm) { const A = [], quad = (a, b, c, d, k) => { for (const v of [a, b, c, a, c, d]) A.push(...v, ...k); }, box = (x0, x1, y0, y1, z0, z1, k) => { const s = f => k.map(v => v * f); quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], k); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], s(.5)); quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], s(1.9)); quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], s(.4)); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], s(.8)); quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], s(.8)); };
      const { w, h } = TV, e = .014, k = [.062, .054, .048], g = [.11, .085, .06]; box(-w - e, w + e, h, h + e, -.03, .006, k); box(-w - e, w + e, -h - e * 1.6, -h, -.03, .006, k); box(-w - e, -w, -h, h, -.03, .006, k); box(w, w + e, -h, h, -.03, .006, k); box(-w, w, -h, h, -.035, -.03, k); quad([-w, -h, 0], [w, -h, 0], [w, h, 0], [-w, h, 0], [-1, 0, 0]); for (const x of [-.55, .55]) box(x - .012, x + .012, .622 - TV.y, -h, -.10, .09, g);
      const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(A), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); tvm = { v, n: A.length / 6 }; }
    if (!tvShown(K)) return; gl.useProgram(TP.p); gl.uniformMatrix4fv(TP.u.uM, false, K.m); gl.uniform3fv(TP.u.uC, tv.col); gl.bindVertexArray(tvm.v); gl.uniform3fv(TP.u.uP, tvp); gl.uniform3fv(TP.u.uN, tvn); gl.uniform1f(TP.u.uOn, 1); gl.drawArrays(gl.TRIANGLES, 0, tvm.n);
  }
  let RP, CP, rm = null, want = false;
  function roomLoad() {
    if (want || typeof ROOM === 'undefined') return; want = true; const pic = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => self.createImageBitmap ? createImageBitmap(i).then(ok, () => ok(i)) : ok(i); i.onerror = no; i.src = 'room/' + n + '.jpg'; });
    Promise.all(['walls', 'floor', 'city'].map(pic)).then(I => { roomPics = I; if (gl) roomInit(); dispatchEvent(new Event('room')); }).catch(() => { want = false; });
  }
  /* the folds: two cloth simulations side by side, squeezed on the left and twisted on the right. Stored as heights, turned into slopes here. */
  let fabPic = null, FB = null, fabWant = false;
  function fabLoad() { if (fabWant) return; fabWant = true; const i = new Image(); i.onload = () => { fabPic = i; FB = null; dispatchEvent(new Event('cloth')); }; i.onerror = () => { fabWant = false; }; i.src = 'img/cloth.jpg'; }
  function fabInit() {
    if (FB && (FB.full || !fabPic)) return; const mk = (S, d) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); gl.activeTexture(gl.TEXTURE0); return x; };
    if (!fabPic) { FB = { a: mk(1, new Uint8Array([128, 128, 128, 128])), h: mk(1, new Uint8Array([128, 128, 0, 255])) }; return; }
    const S = fabPic.height, c = document.createElement('canvas'); c.width = S * 2; c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(fabPic, 0, 0); const q = x.getImageData(0, 0, S * 2, S).data, h = (o, i, j) => q[(((j + S) % S) * S * 2 + o * S + (i + S) % S) * 4], a = new Uint8Array(S * S * 4), b = new Uint8Array(S * S * 4), k = 6.5, e = v => clamp(Math.round(v * k + 128), 0, 255);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = (j * S + i) * 4; for (const t of [0, 1]) { a[o + t * 2] = e(h(t, i + 1, j) - h(t, i - 1, j)); a[o + t * 2 + 1] = e(h(t, i, j + 1) - h(t, i, j - 1)); b[o + t] = h(t, i, j); } b[o + 3] = 255; }
    FB = { a: mk(S, a), h: mk(S, b), full: true };
  }
  let roomPics = null; function roomInit() {
    if (!roomPics || rm) return; RP = prog(RV, RF); CP = prog(CV, CF); const max = gl.getParameter(gl.MAX_TEXTURE_SIZE), tex = (i, rep) => { const x = gl.createTexture(); let s = i; if (rep) { s = document.createElement('canvas'); s.width = Math.min(max, i.width / 4); s.height = i.height / 4; const q = s.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(i, 0, 0, s.width, s.height); } gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, s); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return x; };
    const b = bytes(ROOM.d), n = ROOM.n, mk = (d, fn) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); fn(); return v; };
    const q = new Int16Array(b.buffer, b.byteOffset, n * 3), f = new Float32Array(n * 5), u = new DataView(b.buffer, b.byteOffset + n * 6, n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) f[i * 5 + k] = q[i * 3 + k] / 5000; f[i * 5 + 3] = u.getUint16(i * 4, true) / 65535; f[i * 5 + 4] = u.getUint16(i * 4 + 2, true) / 65535; }
    const att = () => { gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); }, v = mk(f, () => { att(); const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.slice(n * 10), gl.STATIC_DRAW); });
    const F = []; for (const [x, z] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) F.push(-3.7 + 8 * x, -.004, -3.4 + 6.8 * z, x, z); const fl = mk(new Float32Array(F), att); gl.bindVertexArray(null); const off = []; ROOM.g.reduce((a, c) => (off.push(a * 2), a + c), 0); rm = { v, fl, off, t: [tex(roomPics[0]), tex(roomPics[1]), tex(roomPics[2], 1)] };
  }
  /* the room does not move while a shape is held: it is drawn once, kept as a picture, and only the body is drawn anew */
  let KP = null, kept = null; function roomShow(K, w, h, fov) {
    const key = tv ? '' : [w, h, fov, ...K.m].map(v => v.toFixed(5)).join(); if (!kept) kept = { key: '', seen: '', w: 0, h: 0 }; const k = kept;
    if (!key || key !== k.key) { if (!key || key !== k.seen) { k.seen = key; roomDraw(K, w / h, fov, h); return; }
      /* the same view twice: keep it, with smooth edges */
      if (k.w !== w || k.h !== h) { for (const x of ['fa', 'fb']) if (k[x]) gl.deleteFramebuffer(k[x]); for (const x of ['ra', 'rd']) if (k[x]) gl.deleteRenderbuffer(k[x]); if (k.t) gl.deleteTexture(k.t); const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); k.fa = gl.createFramebuffer(); k.fb = gl.createFramebuffer(); k.ra = gl.createRenderbuffer(); k.rd = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, k.ra); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, k.rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT16, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, k.fa); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, k.ra); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, k.rd); k.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.activeTexture(gl.TEXTURE2); k.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, k.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const [q, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, q, v); gl.bindFramebuffer(gl.FRAMEBUFFER, k.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, k.t, 0); k.ok = k.ok && gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; k.w = w; k.h = h; }
      if (!k.ok) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); roomDraw(K, w / h, fov, h); return; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, k.fa); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); roomDraw(K, w / h, fov, h); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, k.fa); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, k.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); k.key = key; }
    KP = KP || prog(CV, `#version 300 es
precision highp float;uniform sampler2D uK;out vec4 o;void main(){o=texelFetch(uK,ivec2(gl_FragCoord.xy),0);}`); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(KP.p); gl.uniform1i(KP.u.uK, 2); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, k.t); gl.bindSampler(2, null); gl.bindVertexArray(rm.fl); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE0);
  }
  function roomDraw(K, asp, fov, h) {
    const t = Math.tan(fov * D / 2), px = (fov / h) / (360 / 8192), e = K.eye, on = [1, e[2] > -2.6, e[2] < 2.6, e[0] > -3, e[0] < 3.4, e[1] < 2.85]; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, rm.t[2]); gl.bindSampler(3, null); gl.activeTexture(gl.TEXTURE2); gl.bindSampler(2, null);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.useProgram(CP.p); gl.uniform1i(CP.u.uCity, 3); gl.uniform3fv(CP.u.uX, K.x); gl.uniform3fv(CP.u.uY, K.y); gl.uniform3fv(CP.u.uZ, K.z); gl.uniform2f(CP.u.uT, t * asp, t); gl.uniform1f(CP.u.uLod, Math.max(2.6, Math.log2(px) + 1.6)); gl.uniform1f(CP.u.uDim, 1); gl.bindVertexArray(rm.fl); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.useProgram(RP.p); gl.uniformMatrix4fv(RP.u.uM, false, K.m); gl.uniform1i(RP.u.uTex, 2); gl.uniform1i(RP.u.uCity, 3); gl.uniform3fv(RP.u.uEye, e); gl.uniform1f(RP.u.uDim, tv ? .54 : .60); { gl.uniform3fv(RP.u.uTvP, tvp); gl.uniform3fv(RP.u.uTvN, tvn); gl.uniform3fv(RP.u.uTvC, tv ? tv.col : [0, 0, 0]); }
    gl.disable(gl.CULL_FACE); gl.uniform1i(RP.u.uFl, 1); gl.bindTexture(gl.TEXTURE_2D, rm.t[1]); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.enable(gl.CULL_FACE); gl.uniform1i(RP.u.uFl, 0); gl.bindTexture(gl.TEXTURE_2D, rm.t[0]); gl.bindVertexArray(rm.v); ROOM.g.forEach((n, i) => { if (!on[i]) return; /* the wall behind the slats is a single sheet: draw both its faces, or the city shows through */ if (i === 4) gl.disable(gl.CULL_FACE); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, rm.off[i]); if (i === 4) gl.enable(gl.CULL_FACE); });
    gl.disable(gl.CULL_FACE); if (tv) tvDraw(K); gl.clear(gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0);
  }
  function prog(v, f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); } gl.linkProgram(p); let U = null; const look_ = () => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw gl.getProgramInfoLog(p) || 'shader'; const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } return u; }; return { p, get u() { return U || (U = look_()); } }; }

  /* ---- geometry: one smooth subdivision of the base mesh, in the same order as tools/build_model.py */
  const i16s = s => new Int16Array(bytes(s).buffer), u16s = s => new Uint16Array(bytes(s).buffer), i8s = s => new Int8Array(bytes(s).buffer);
  let TOPO; const NB = BODY.n;
  function topo() {
    if (TOPO) return TOPO; const raw = u16s(BODY.f), NF = raw.length / 4, F = new Uint16Array(NF * 4); for (let i = 0; i < NF; i++) for (let k = 0; k < 4; k++) F[i * 4 + k] = raw[k * NF + i];
    const map = new Map(), E = [], FE = new Uint32Array(NF * 4); for (let i = 0; i < NF; i++) for (let k = 0; k < 4; k++) { const a = F[i * 4 + k], b = F[i * 4 + (k + 1) % 4], key = a < b ? a * 65536 + b : b * 65536 + a; let e = map.get(key); if (e == null) { e = E.length / 2; map.set(key, e); E.push(Math.min(a, b), Math.max(a, b)); } FE[i * 4 + k] = e; }
    const NE = E.length / 2, NS = NB + NE + NF, val = new Uint8Array(NB), T = new Uint16Array(NF * 24); for (let i = 0; i < NF * 4; i++) val[F[i]]++;
    for (let i = 0, o = 0; i < NF; i++) for (let k = 0; k < 4; k++) { const a = F[i * 4 + k], b = NB + FE[i * 4 + k], c = NB + NE + i, d = NB + FE[i * 4 + (k + 3) % 4]; T[o++] = a; T[o++] = b; T[o++] = c; T[o++] = a; T[o++] = c; T[o++] = d; }
    return TOPO = { F, E: Uint16Array.from(E), FE, NE, NF, NS, val, T };
  }
  /* values at the base points, w per point -> values at the fine points */
  function subdiv(v, w) {
    const { F, E, FE, NE, NF, NS, val } = topo(), o = new Float32Array(NS * w), fo = (NB + NE) * w, eo = NB * w, ef = new Float32Array(NE * w), vf = new Float32Array(NB * w), ve = new Float32Array(NB * w);
    for (let i = 0; i < NF; i++) for (let c = 0; c < w; c++) { const s = (v[F[i * 4] * w + c] + v[F[i * 4 + 1] * w + c] + v[F[i * 4 + 2] * w + c] + v[F[i * 4 + 3] * w + c]) / 4; o[fo + i * w + c] = s; for (let k = 0; k < 4; k++) { ef[FE[i * 4 + k] * w + c] += s; vf[F[i * 4 + k] * w + c] += s; } }
    for (let i = 0; i < NE; i++) { const a = E[i * 2], b = E[i * 2 + 1]; for (let c = 0; c < w; c++) { const m = (v[a * w + c] + v[b * w + c]) / 2; o[eo + i * w + c] = m / 2 + ef[i * w + c] / 4; ve[a * w + c] += m; ve[b * w + c] += m; } }
    for (let i = 0; i < NB; i++) { const n = val[i]; for (let c = 0; c < w; c++) o[i * w + c] = vf[i * w + c] / n / n + 2 * ve[i * w + c] / n / n + (n - 3) / n * v[i * w + c]; }
    return o;
  }
  const unplane = (a, w, s) => { const n = a.length / w, o = new Float32Array(a.length); for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) o[i * w + c] = a[c * n + i] / s; return o; };
  const dense = (q, s) => { const i = u16s(q.i), d = unplane(i8s(q.d), 3, s), o = new Float32Array(NB * 3); i.forEach((v, k) => { for (let c = 0; c < 3; c++) o[v * 3 + c] = d[k * 3 + c]; }); return o; };
  function normals(P, T) { const n = new Float32Array(P.length); for (let i = 0; i < T.length; i += 3) { const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z; } for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; } return n; }
  let WT; function weights() {
    if (WT) return WT; const bi = bytes(BODY.bi), bw = bytes(BODY.bw), d = new Float32Array(NB * NBN); for (let i = 0; i < NB; i++) for (let k = 0; k < 4; k++) d[i * NBN + bi[k * NB + i]] += bw[k * NB + i] / 255;
    return WT = pack(subdiv(d, NBN));
  }
  function pack(d) { const n = d.length / NBN, I = new Uint8Array(n * 4), W = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { let s = 0; const t = [0, 0, 0, 0], id = [0, 0, 0, 0]; for (let b = 0; b < NBN; b++) { const w = d[i * NBN + b]; if (w > t[3]) { let k = 3; while (k > 0 && w > t[k - 1]) { t[k] = t[k - 1]; id[k] = id[k - 1]; k--; } t[k] = w; id[k] = b; } } for (const w of t) s += w; let sum = 0; for (let k = 0; k < 4; k++) { I[i * 4 + k] = id[k]; W[i * 4 + k] = Math.round(t[k] / s * 255); sum += W[i * 4 + k]; } W[i * 4] += 255 - sum; } return { I, W }; }
  function vao(g) {
    const v = gl.createVertexArray(); gl.bindVertexArray(v); const n = g.P.length / 3, put = (l, a, w, t, nz) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, w, t, nz, 0, 0); };
    const u8 = (f, w) => { const o = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) o[i * 4 + c] = clamp(f[i * w + c]) * 255; return o; };
    put(0, g.P, 3, gl.FLOAT, false); put(1, g.N, 3, gl.FLOAT, false); put(2, g.I, 4, gl.UNSIGNED_BYTE, false); put(3, g.W, 4, gl.UNSIGNED_BYTE, true); if (g.A) put(4, g.A, 4, gl.FLOAT, false); if (g.C) put(5, u8(g.C, 3), 4, gl.UNSIGNED_BYTE, true); if (g.M) put(6, g.M, 3, gl.FLOAT, false); if (g.G) { put(7, g.G.p, 3, gl.FLOAT, false); put(8, g.G.n, 3, gl.FLOAT, false); put(9, g.G.a, 4, gl.FLOAT, false); put(10, g.G.b, 4, gl.FLOAT, false); put(11, g.G.t, 3, gl.FLOAT, false); }
    const share = g.share || v, sets = { v, ix: {} }; return Object.assign(sets, { add(k, T) { const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, T, gl.STATIC_DRAW); sets.ix[k] = { b, n: T.length }; return sets; } }).add('all', g.T);
  }
  const SEX = {}; function sex(g) {
    if (SEX[g]) return SEX[g]; const s = BODY.sex[g], r = { curl: subdiv(dense(s.curl, 2500), 3), lid: subdiv(dense(s.lid, 8000), 3), ao: subdiv(Float32Array.from(bytes(s.ao), v => v / 255), 1), hair: Float32Array.from(i8s(s.hair), v => v / 127), tint: subdiv(unplane(bytes(s.tint), 3, 255), 3), llid: unplane(i8s(s.llid), 3, 8000), gar: {} };
    r.M = r.curl.map((v, i) => v + r.lid[i]); for (const k in s.gar) { const q = s.gar[k], i = u16s(q.i), j = u16s(q.j); r.gar[k] = { i, j, t: Float32Array.from(bytes(q.t), v => v / 255), T: Uint16Array.from(unplane(u16s(q.tri), 3, 1)), e: bytes(q.e), w: bytes(q.w), hide: bytes(q.hide) }; } return SEX[g] = r;
  }
  /* an athlete's build: shoulders, arms, chest and back filled out by a few millimetres along the skin, waist a touch narrower, jaw a little firmer */
  function athlete(P, T, J, E) {
    const N = normals(P, T), g = (x, w) => Math.exp(-(x * x) / (w * w)), at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], A = 'rl'.split('').flatMap(k => { const S = J[k + '-shoulder'], E = J[k + '-elbow'], H = J[k + '-hand']; return [[S, sub(E, S), 0], [E, sub(H, E), 1]]; }), m = J.mouth;
    for (let i = 0; i < P.length / 3; i++) {
      const q = at(i), n = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], y = q[1], z = Math.abs(q[2]); let d = 0;
      for (const [o, v, fore] of A) { if (q[2] * v[2] < 0) continue; const L = dot(v, v), t = dot(sub(q, o), v) / L; if (t < -.35 || t > 1.1) continue; const c = sub(q, add(o, v, t)), l = len(c); if (l > .095) continue; const u = nrm(v), out = nrm(sub([0, 1, 0], mul(u, u[1]))), f = Math.max(0, n[0]), b = Math.max(0, -n[0]), up = Math.max(0, dot(n, out)), dn = Math.max(0, -dot(n, out)), w = sm(l, .095, .070);
        if (fore) d += w * g(t - .20, .20) * (.0042 + .0025 * up); else d += w * (g(t - .14, .19) * (.0030 + .0085 * up + .0030 * f) + g(t - .56, .19) * f * .0085 + g(t - .44, .22) * (b * .0070 + dn * .0045)); }
      if (y > 1.0 && y < 1.62 && z < .21) { const f = sm(n[0], .1, .7), b = sm(-n[0], .1, .7); d += f * g(y - 1.335, .050) * g(z - .085, .060) * .0075 + b * g(y - 1.30, .11) * g(z - .10, .055) * .0060 + sm(z, .10, .16) * g(y - 1.24, .075) * .0065 + g(y - (J['r-clavicle'][1] + .03), .035) * g(z - .075, .045) * sm(n[1], .2, .7) * .0085 - g(y - 1.09, .055) * .0035; if (z < .075) d += g(y - 1.50, .035) * .0035; }
      if (m && y > m[1] - .06 && y < m[1] + .06) d += g(y - (m[1] - .008), .016) * g(z - .056, .012) * g(q[0] - (m[0] - .055), .022) * .0030 - g(y - (m[1] + .016), .014) * g(z - .047, .012) * g(q[0] - (m[0] - .025), .020) * .0018;
      if (d) for (let c = 0; c < 3; c++) P[i * 3 + c] += n[c] * d;
      /* the face: slimmer cheeks and nose, a clean jaw, the corners of the mouth a hair higher. The eyes are left alone */
      if (y > E[1] - .125 && y < E[1] - .004 && q[0] > .02) { const e = E[1] - y, side = sm(q[0], .025, .075), jaw = sm(e, .010, .060) * (1 - sm(e, .100, .122)) * side, nose = g(e - .036, .017) * (1 - sm(z, .012, .030)) * sm(q[0], .118, .134); P[i * 3 + 2] *= (1 - .085 * jaw) * (1 - .17 * nose); P[i * 3 + 1] += .0016 * g(e - .063, .008) * g(z - .023, .008) * sm(q[0], .09, .115) - .0022 * g(e - .100, .014) * sm(q[0], .08, .11); }
    }
    return P;
  }
  function mesh(k) {
    if (meshes[k]) return meshes[k]; const { T, NS } = topo(), B = BODY.bodies[k], X = sex(k[0]), P0 = subdiv(unplane(i16s(B.p), 3, 16000), 3), P = k[0] === 'm' ? athlete(P0, T, B.J, B.eyer) : P0, N = normals(P, T), W = weights(), A = new Float32Array(NS * 4);
    for (let i = 0; i < NS; i++) { A[i * 4] = X.ao[i]; A[i * 4 + 1] = X.hair[i]; }
    const m = { P, body: vao({ P, N, I: W.I, W: W.W, A, C: X.tint, M: X.M, T }), gar: {} }, ht = []; for (let i = 0; i < T.length; i += 3) if (X.hair[T[i]] > -.12 && X.hair[T[i + 1]] > -.12 && X.hair[T[i + 2]] > -.12 && P[T[i] * 3 + 1] > B.h - .34) ht.push(T[i], T[i + 1], T[i + 2]);
    m.body.add('hair', Uint16Array.from(ht)); for (const tp of X.gar.tee ? ['top', 'tee'] : ['top']) for (const s of ['long', 'short']) { const a = X.gar[tp].hide, b = X.gar[s].hide, shin = k[0] === 'm' && s === 'long' ? [B.J['l-ankle'][1] + .062, B.J['l-knee'][1] + .14] : null, hid = i => (a[i >> 3] | b[i >> 3]) >> (i & 7) & 1 || (shin && P[i * 3 + 1] > shin[0] && P[i * 3 + 1] < shin[1]), o = []; /* nothing under a trouser leg is drawn, so no shin can show through in a deep fold */ for (let i = 0; i < T.length; i += 3) if (!(hid(T[i]) && hid(T[i + 1]) && hid(T[i + 2]))) o.push(T[i], T[i + 1], T[i + 2]); m.body.add(tp + s, Uint16Array.from(o)); const F = topo().F, c = []; /* from afar, and for the shadow, the coarse body is enough: a quarter of the points */ for (let i = 0; i < F.length; i += 4) if (!(hid(F[i]) && hid(F[i + 1]) && hid(F[i + 2]) && hid(F[i + 3]))) c.push(F[i], F[i + 1], F[i + 2], F[i], F[i + 2], F[i + 3]); m.body.add('lo' + tp + s, Uint16Array.from(c)); }
    /* sewn when first worn */ for (const s in X.gar) { let c = null; Object.defineProperty(m.gar, s, { get: () => c || (c = garment(X, X.gar[s], P, N, W, unplane(i8s(B.gar[s]), 3, 4000), k[0] === 'm' ? s : '', B.J)) }); }
    m.eyes = ['r', 'l'].map(s => eyeball(B['eye' + s])); m.lash = lashes(B, X); m.bun = bun(B, P, X); for (const [k2, q] of [['str', 1], ['strLo', 4]]) { let c = null; Object.defineProperty(m, k2, { get: () => c || (c = strands(B, X, P, N, T, ht, q)) }); } return meshes[k] = m;
  }
  /* cloth: cut from the fine body surface, lifted off it, with a folded hem */
  /* how clothes hang. Jogging pants: roomy at the thigh, stacked above a tight ribbed cuff. T-shirt: falls straight from the chest and the shoulder blades instead of following the waist, with an open sleeve. */
  function drape(kind, g, base, p, nb, I, Wt, J) {
    const n = g.i.length, leg = kind === 'long' || kind === 'short', add_ = new Float32Array(n), hip = J['l-upper-leg'], kn = J['l-knee'], an = J['l-ankle'], sh = J['l-shoulder'], hang = kind === 'top' || kind === 'tee' ? hull(g, p, J) : null;
    const arm = v => { let a = 0; for (let k = 0; k < 4; k++) { const b = I[v * 4 + k]; if ((b >= 6 && b <= 11) || (b >= 16 && b <= 21)) a += Wt[v * 4 + k] / 255; } return a; };
    for (let v = 0; v < n; v++) {
      const y = p[v * 3 + 1], z = Math.abs(p[v * 3 + 2]), e = g.e[v] / 2000;
      if (leg) { const inner = 1 - sm(z, .0, .055) * 1, crotch = sm(y, hip[1] - .16, hip[1] - .03), top = sm(y, hip[1] + .02, hip[1] + .085); let o = lerp(.013, .017, 1 - sm(y, kn[1], hip[1])); if (kind === 'long') { const c = y < kn[1] ? e : 9; o = lerp(o, .021, 1 - sm(y, an[1] + .06, kn[1] - .02)); o += .007 * Math.exp(-(((c - .072) / .022) ** 2)); o = lerp(.0012, o, sm(c, .046, .064)); } else o += .008 * (1 - sm(y, kn[1] + .02, hip[1])); add_[v] = o * (1 - crotch * inner * .9) * (1 - .85 * top); }
      else { const a = arm(v), s = sm(a, .25, .8), end = 1 - sm(e, 0, .10); add_[v] = lerp(.004 + hang[v] * sm(e, .0, .02) + 0, .0045 + .0055 * end, s) * (y > sh[1] + .02 ? .3 : 1); }
    }
    /* cloth does not follow every hollow of the body: iron it out before lifting it */
    { const T = g.T, A = new Float32Array(n * 3), C = new Float32Array(n); for (let r = 0; r < (leg ? 3 : 9); r++) { A.fill(0); C.fill(0); for (let i = 0; i < T.length; i++) { const a = T[i], b = T[i % 3 === 2 ? i - 2 : i + 1]; for (let c = 0; c < 3; c++) { A[a * 3 + c] += p[b * 3 + c]; A[b * 3 + c] += p[a * 3 + c]; } C[a]++; C[b]++; } for (let v = 0; v < n; v++) { const w = .5 * sm(g.e[v] / 2000, .004, .02) * (leg ? 1 : 1 - .6 * sm(arm(v), .2, .7)); if (w) for (let c = 0; c < 3; c++) p[v * 3 + c] = lerp(p[v * 3 + c], A[v * 3 + c] / C[v], w); } } }
    /* smooth the lift so no point stands out */
    const T = g.T, acc = new Float32Array(n), cn = new Float32Array(n); for (let r = 0; r < 6; r++) { acc.fill(0); cn.fill(0); for (let i = 0; i < T.length; i++) { const a = T[i], b = T[i % 3 === 2 ? i - 2 : i + 1]; acc[a] += add_[b]; acc[b] += add_[a]; cn[a]++; cn[b]++; } for (let v = 0; v < n; v++) add_[v] = add_[v] * .5 + .5 * acc[v] / (cn[v] || 1); }
    for (let v = 0; v < n; v++) for (let c = 0; c < 3; c++) p[v * 3 + c] += nb[v * 3 + c] * add_[v];
    /* behind, the cloth spans from side to side instead of sinking in */
    if (leg) { const B0 = 24, y0 = hip[1] - .15, y1 = hip[1] + .09, X0 = new Float32Array(B0).fill(9); for (let v = 0; v < n; v++) { const y = p[v * 3 + 1], z = Math.abs(p[v * 3 + 2]); if (y < y0 || y > y1 || z < .035 || z > .10) continue; const i = Math.min(B0 - 1, Math.floor((y - y0) / (y1 - y0) * B0)); X0[i] = Math.min(X0[i], p[v * 3]); } for (let r = 0; r < 3; r++) { const c = X0.slice(); for (let i = 0; i < B0; i++) { const a = c[Math.max(0, i - 1)], b = c[Math.min(B0 - 1, i + 1)]; X0[i] = (a + b + 2 * c[i]) / 4; } }
      for (let v = 0; v < n; v++) { const y = p[v * 3 + 1], z = Math.abs(p[v * 3 + 2]); if (y < y0 || y > y1 || z > .085 || nb[v * 3] > .35 || p[v * 3] > hip[0]) continue; const f = clamp((y - y0) / (y1 - y0) * B0 - .5, 0, B0 - 1.001), i = Math.floor(f), tx_ = lerp(X0[i], X0[i + 1], f - i) + .008 * (1 - sm(z, 0, .05)) + .10 * z * z / .085, w = sm(y, y0, y0 + .05) * (1 - sm(z, .05, .085)); if (tx_ < p[v * 3]) p[v * 3] = lerp(p[v * 3], tx_, w); } }
    if (kind === 'long') for (let v = 0; v < n; v++) { const e = g.e[v] / 2000, k = p[v * 3 + 1] < kn[1] ? 1 - sm(e, .046, .066) : 0; if (k) for (let c = 0; c < 3; c++) p[v * 3 + c] = lerp(p[v * 3 + c], base[v * 3 + c] + nb[v * 3 + c] * .0034, k); }
    /* the hem of a shirt hangs from the trunk: it does not ride up the thigh with the leg */
    if (!leg) for (let v = 0; v < n; v++) { const keep = .45 * sm(p[v * 3], .02, .08); let give = 0, pel = -1; for (let k = 0; k < 4; k++) { const b = I[v * 4 + k]; if (b === 12 || b === 22) { const w = Math.round(Wt[v * 4 + k] * keep); give += Wt[v * 4 + k] - w; Wt[v * 4 + k] = w; } else if (b === 0) pel = k; } if (!give) continue; if (pel < 0) { let q = 0; for (let k = 1; k < 4; k++) if (Wt[v * 4 + k] < Wt[v * 4 + q]) q = k; give += Wt[v * 4 + q]; I[v * 4 + q] = 0; Wt[v * 4 + q] = 0; pel = q; } Wt[v * 4 + pel] += give; if (Wt[v * 4] === 0) { let q = pel; [I[v * 4], I[v * 4 + q]] = [I[v * 4 + q], I[v * 4]]; [Wt[v * 4], Wt[v * 4 + q]] = [Wt[v * 4 + q], Wt[v * 4]]; } }
  }
  /* how far the cloth stands off the waist when it falls straight from the widest place above to the widest place below */
  function hull(g, p, J) {
    const n = g.i.length, A = 40, H = 28, y0 = J['l-upper-leg'][1] + .02, y1 = J['l-shoulder'][1] - .10, cx = (J['spine-3'][0] + J.pelvis[0]) / 2, R = new Float32Array(A * H), o = new Float32Array(n), za = J['l-shoulder'][2], at = v => { const x = p[v * 3] - cx, z = p[v * 3 + 2]; return [((Math.atan2(z, x) / Math.PI / 2 + 1) % 1) * A, (p[v * 3 + 1] - y0) / (y1 - y0) * (H - 1), Math.hypot(x, z)]; };
    for (let v = 0; v < n; v++) { const [a, h, r] = at(v); if (h < -.5 || h > H - .5 || Math.abs(p[v * 3 + 2]) > Math.abs(za) + .01) continue; const i = clamp(Math.round(h), 0, H - 1) * A + Math.floor(a) % A; R[i] = Math.max(R[i], r); }
    for (let a = 0; a < A; a++) { let last = 0; for (let h = 0; h < H; h++) { if (R[h * A + a]) last = R[h * A + a]; else R[h * A + a] = last; } for (let h = H - 1; h >= 0; h--) { if (R[h * A + a]) last = R[h * A + a]; else R[h * A + a] = last; } }
    const C = R.slice(); for (let a = 0; a < A; a++) for (let h = 0; h < H; h++) for (let i = 0; i < h; i++) for (let j = h + 1; j < H; j++) { const r = lerp(R[i * A + a], R[j * A + a], (h - i) / (j - i)); if (r > C[h * A + a]) C[h * A + a] = r; }
    for (let v = 0; v < n; v++) { const [a, h] = at(v), hh = clamp(h, 0, H - 1), h0 = Math.min(H - 2, Math.floor(hh)), f = hh - h0, k = a - .5, a0 = (Math.floor(k) + A) % A, a1 = (a0 + 1) % A, g_ = k - Math.floor(k), D_ = (i, b) => C[i * A + b] - R[i * A + b]; const q = lerp(lerp(D_(h0, a0), D_(h0, a1), g_), lerp(D_(h0 + 1, a0), D_(h0 + 1, a1), g_), f), low_ = 1 - sm(hh / (H - 1), .1, .95); o[v] = h > H - .5 ? 0 : clamp(q * .50, 0, .022) + .005 * low_; }
    return o;
  }
  function garment(X, g, P, N, W, d, kind, J) {
    const n = g.i.length, cnt = new Map(), T = g.T, key = (a, b) => a * 65536 + b; for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 3; k++) cnt.set(key(T[i + k], T[i + (k + 1) % 3]), 1);
    const rim = []; for (const e of cnt.keys()) { const a = Math.floor(e / 65536), b = e % 65536; if (!cnt.has(key(b, a))) rim.push(a, b); }
    const m = n + rim.length * 2, p = new Float32Array(m * 3), I = new Uint8Array(m * 4), Wt = new Uint8Array(m * 4), A = new Float32Array(m * 4), base = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) {
      const i = g.i[v], j = g.j[v], t = g.t[v]; for (let c = 0; c < 3; c++) { base[v * 3 + c] = lerp(P[i * 3 + c], P[j * 3 + c], t); p[v * 3 + c] = base[v * 3 + c] + d[v * 3 + c] + lerp(N[i * 3 + c], N[j * 3 + c], t) * .0032; }
      const w = {}; for (let k = 0; k < 4; k++) { w[W.I[i * 4 + k]] = (w[W.I[i * 4 + k]] || 0) + W.W[i * 4 + k] * (1 - t); w[W.I[j * 4 + k]] = (w[W.I[j * 4 + k]] || 0) + W.W[j * 4 + k] * t; } const s = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), q = s.reduce((a, b) => a + b[1], 0); let z = 0; s.forEach(([b, x], k) => { I[v * 4 + k] = +b; Wt[v * 4 + k] = Math.round(x / q * 255); z += Wt[v * 4 + k]; }); Wt[v * 4] += 255 - z;
      A[v * 4] = lerp(X.ao[i], X.ao[j], t); A[v * 4 + 1] = g.e[v] / 255; A[v * 4 + 2] = g.w[v] / 255;
    }
    if (kind) { const nb = new Float32Array(n * 3); for (let v = 0; v < n; v++) for (let c = 0; c < 3; c++) nb[v * 3 + c] = lerp(N[g.i[v] * 3 + c], N[g.j[v] * 3 + c], g.t[v]); drape(kind, g, base, p, nb, I, Wt, J); }
    const nn = new Float32Array(m * 3); nn.set(normals(p.subarray(0, n * 3), T)); const idx = Array.from(T); let o = n;
    for (let r = 0; r < rim.length; r += 2) { const a = rim[r], b = rim[r + 1], e = [0, 1, 2].map(c => p[b * 3 + c] - p[a * 3 + c]), na = [0, 1, 2].map(c => nn[a * 3 + c]), out = nrm(cross(e, na)); for (const [v, f] of [[a, 0], [b, 0], [b, 1], [a, 1]]) { for (let c = 0; c < 3; c++) { p[o * 3 + c] = f ? base[v * 3 + c] + (p[v * 3 + c] - base[v * 3 + c]) * .08 : p[v * 3 + c]; nn[o * 3 + c] = out[c]; } for (let c = 0; c < 4; c++) { I[o * 4 + c] = I[v * 4 + c]; Wt[o * 4 + c] = Wt[v * 4 + c]; A[o * 4 + c] = A[v * 4 + c]; } A[o * 4] *= f ? .22 : .5; o++; } idx.push(o - 4, o - 1, o - 2, o - 4, o - 2, o - 3); }
    return vao({ P: p, N: nn, I, W: Wt, A, T: Uint16Array.from(idx), G: weave(n, m, p, nn, I, Wt, T, rim, J, kind) });
  }
  /* what the cloth shader needs to know about the weave: where a point lies along and around the limb, and how fast each bone's pull changes across the cloth.
     From the second it can tell, in any posture, where the cloth is squeezed, stretched or twisted, and put the folds there. */
  function weave(n, m, p, nn, I, Wt, T, rim, J, kind) {
    const G = { p: new Float32Array(m * 3), n: new Float32Array(m * 3), a: new Float32Array(m * 4), b: new Float32Array(m * 4), t: new Float32Array(m * 3) }, up = [0, 1, 0], get = (a, v) => [a[v * 3], a[v * 3 + 1], a[v * 3 + 2]], set = (a, v, q) => { a[v * 3] = q[0]; a[v * 3 + 1] = q[1]; a[v * 3 + 2] = q[2]; }, leg = kind === 'long' || kind === 'short';
    const ax = {}; if (J) for (const x of 'rl') { const d = nrm(sub(J[x + '-shoulder'], J[x + '-elbow'])); ax[x] = { d, k: nrm(cross(d, up)), an: Math.acos(clamp(d[1], -1, 1)), o: J[x + '-shoulder'] }; }
    const nb = Array.from({ length: n }, () => []), seen = new Set(); for (let i = 0; i < T.length; i++) { const a = T[i], b = T[i % 3 === 2 ? i - 2 : i + 1], k = a < b ? a * 65536 + b : b * 65536 + a; if (seen.has(k)) continue; seen.add(k); nb[a].push(b); nb[b].push(a); }
    const D_ = new Float32Array(n * NBN); for (let v = 0; v < n; v++) for (let k = 0; k < 4; k++) D_[v * NBN + I[v * 4 + k]] += Wt[v * 4 + k] / 255;
    let ga = new Float32Array(n * NBN), gb = new Float32Array(n * NBN);
    for (let v = 0; v < n; v++) {
      const q = get(p, v), N_ = get(nn, v); let s = 0; if (!leg && J) { for (let k = 0; k < 4; k++) { const b = I[v * 4 + k]; if ((b >= 6 && b <= 11) || (b >= 16 && b <= 21)) s += Wt[v * 4 + k] / 255; } s = sm(s, .15, .85); }
      const A = ax[q[2] > 0 ? 'r' : 'l']; let t2 = up, M = null; if (s && A) { t2 = mv(axis(A.k, -A.an * s), up); if (dot(t2, A.d) < up[1] * A.d[1] - 1e-3) t2 = mv(axis(A.k, A.an * s), up), M = axis(A.k, -A.an * s); else M = axis(A.k, A.an * s); }
      set(G.p, v, M ? add(A.o, mv(M, sub(q, A.o))) : q); set(G.n, v, M ? mv(M, N_) : N_); t2 = nrm(sub(t2, mul(N_, dot(t2, N_)))); const t1 = cross(t2, N_); set(G.t, v, t2);
      let a = 1e-9, b = 0, c = 1e-9; const L = nb[v]; for (const w of L) { const e = sub(get(p, w), q), x = dot(e, t1), y = dot(e, t2); a += x * x; b += x * y; c += y * y; } const dt = a * c - b * b || 1e-12;
      for (const w of L) { const e = sub(get(p, w), q), x = dot(e, t1), y = dot(e, t2), u = (c * x - b * y) / dt, z = (a * y - b * x) / dt; for (let k = 0; k < NBN; k++) { const d = D_[w * NBN + k] - D_[v * NBN + k]; if (d) { ga[v * NBN + k] += u * d; gb[v * NBN + k] += z * d; } } }
    }
    for (let r = 0; r < 3; r++) { const A = new Float32Array(ga.length), B = new Float32Array(gb.length); for (let v = 0; v < n; v++) { const L = nb[v], f = .5 / (L.length || 1); for (let k = 0; k < NBN; k++) { let x = ga[v * NBN + k] * .5, y = gb[v * NBN + k] * .5; for (const w of L) { x += ga[w * NBN + k] * f; y += gb[w * NBN + k] * f; } A[v * NBN + k] = x; B[v * NBN + k] = y; } } ga = A; gb = B; }
    for (let v = 0; v < n; v++) { let x = 0, y = 0; for (let k = 0; k < 4; k++) { const b = I[v * 4 + k], on = Wt[v * 4 + k] > 0 ? 1 : 0; G.a[v * 4 + k] = ga[v * NBN + b] * on; G.b[v * 4 + k] = gb[v * NBN + b] * on; x += G.a[v * 4 + k]; y += G.b[v * 4 + k]; } G.a[v * 4] -= x; G.b[v * 4] -= y; }
    let o = n; for (let r = 0; r < rim.length; r += 2) for (const v of [rim[r], rim[r + 1], rim[r + 1], rim[r]]) { for (const [a, w] of [[G.p, 3], [G.n, 3], [G.t, 3], [G.a, 4], [G.b, 4]]) for (let c = 0; c < w; c++) a[o * w + c] = a[v * w + c]; o++; }
    return G;
  }
  const headed = n => { const I = new Uint8Array(n * 4).fill(BI.head), W = new Uint8Array(n * 4); for (let i = 0; i < n; i++) W[i * 4] = 255; return { I, W }; };
  function ball(U, V, f) { const P = [], T = []; for (let i = 0; i <= V; i++) for (let j = 0; j <= U; j++) P.push(f(i / V * Math.PI, j / U * Math.PI * 2)); for (let i = 0; i < V; i++) for (let j = 0; j < U; j++) { const a = i * (U + 1) + j, b = a + U + 1; T.push(a, b, b + 1, a, b + 1, a + 1); } return { P, T: Uint16Array.from(T) }; }
  function eyeball(e) { const g = ball(24, 16, (a, b) => [Math.cos(a), Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)]), n = g.P.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), A = new Float32Array(n * 4); g.P.forEach((d, i) => { const r = e[3] * (d[0] > .86 ? 1.0 + .22 * (d[0] - .86) : 1); for (let c = 0; c < 3; c++) { P[i * 3 + c] = e[c] + d[c] * r; N[i * 3 + c] = d[c]; A[i * 4 + c] = d[c]; } }); return vao(Object.assign({ P, N, A, T: g.T }, headed(n))); }
  function lashes(B, X) { const P = unplane(i16s(B.lash), 3, 16000), n = P.length / 3, uv = unplane(bytes(BODY.lash.uv), 2, 255), A = new Float32Array(n * 4), T = u16s(BODY.lash.t), k = bytes(BODY.lash.k); for (let i = 0; i < n; i++) { A[i * 4 + 1] = uv[i * 2]; A[i * 4 + 2] = k[i] === 1 ? .55 + uv[i * 2 + 1] * .45 : uv[i * 2 + 1]; } return vao(Object.assign({ P, N: normals(P, T), A, M: X.llid, T }, headed(n))); }
  /* short hair, strand by strand: a few thousand on top that lift, lean and gather in locks, and a close crop that thins out down the sides. Brows are laid the same way. */
  function strands(B, X, P, N, T, hts, thin = 1) {
    let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, g3 = () => [rnd() - .5, rnd() - .5, rnd() - .5], at = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]], top = B.h + .02, cx = B.J.head[0] - .035, sets = [];
    const pick = (tris, n, ok) => { const cum = []; let s = 0; for (let i = 0; i < tris.length; i += 3) { const a = at(P, tris[i]), u = cross(sub(at(P, tris[i + 1]), a), sub(at(P, tris[i + 2]), a)); s += len(u); cum.push(s); } const out = []; for (let k = 0; k < n; k++) { const r = rnd() * s; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = lo + hi >> 1; cum[m] < r ? lo = m + 1 : hi = m; } let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = [1 - u - v, u, v], I = [tris[lo * 3], tris[lo * 3 + 1], tris[lo * 3 + 2]]; let p = [0, 0, 0], nn = [0, 0, 0], h = 0; I.forEach((i, c) => { p = add(p, at(P, i), w[c]); nn = add(nn, at(N, i), w[c]); h += X.hair[i] * w[c]; }); const o = ok(p, nrm(nn), h * .1588); if (o) out.push(o); } return out; };
    const build = (L, w = 1) => { if (thin > 1) L = L.map(s => Object.assign({}, s, { w: s.w * w, c: s.c.length > 5 ? s.c.filter((_, i) => i % 2 === 0) : s.c })); const Pp = [], Tn = [], A = [], C = [], F = []; for (const s of L) { const n = s.c.length, b = Pp.length / 3; for (let i = 0; i < n; i++) { const d = nrm(sub(s.c[Math.min(n - 1, i + 1)], s.c[Math.max(0, i - 1)])), k = i / (n - 1); for (const e of [-1, 1]) { Pp.push(...s.c[i]); Tn.push(...d); C.push(...s.n); A.push(e, k, s.r, s.w * (1 - .72 * k)); } if (i) { const a = b + i * 2; F.push(a - 2, a - 1, a, a - 1, a + 1, a); } } } const f = v => new Float32Array(v), m = Pp.length / 3; return strandVao(f(Pp), f(Tn), f(C), f(A), Uint16Array.from(F), m); };
    const zone = p => { const t = top - p[1]; return { t, up: 1 - sm(t, .050, .112), fr: sm(p[0] - cx, -.03, .075) }; };
    /* how far the skin is from the middle of the skull in every direction, so long hair can lie on the head instead of flying off it */
    const mid = [cx + .036, top - .118, 0], NA = 72, NB = 36, R = new Float32Array(NA * NB), cell = v => { const r = len(v), a = (Math.atan2(v[2], v[0]) / 6.28318 + 1) % 1 * NA, b = Math.acos(clamp(v[1] / r, -1, 1)) / 3.14159 * NB; return [a, b, r]; };
    for (let i = 0; i < P.length / 3; i++) if (P[i * 3 + 1] > B.eyer[1] + .012 && P[i * 3 + 1] < B.h + .05) { const [a, b, r] = cell(sub(at(P, i), mid)), k = Math.min(NB - 1, b | 0) * NA + (a | 0) % NA; if (r < .15) R[k] = Math.max(R[k], r); }
    for (let n = 0; n < 40; n++) { const Q = R.slice(); for (let b = 0; b < NB; b++) for (let a = 0; a < NA; a++) if (!R[b * NA + a]) { let s = 0, c = 0; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const y = b + j; if (y < 0 || y >= NB) continue; const v = R[y * NA + (a + i + NA) % NA]; if (v) { s += v; c++; } } if (c) Q[b * NA + a] = s / c; } R.set(Q); }
    { const Q = R.slice(); for (let b = 0; b < NB; b++) for (let a = 0; a < NA; a++) { let s = 0, c = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const y = b + j; if (y < 0 || y >= NB) continue; s += Q[y * NA + (a + i + NA) % NA]; c++; } R[b * NA + a] = s / c; } }
    const skull = v => { const [a, b] = cell(v), x = a - .5 + NA, y = clamp(b - .5, 0, NB - 1.001), i = x | 0, j = y | 0, f = x - i, g = y - j, q = (m, n) => R[Math.min(NB - 1, n) * NA + m % NA]; return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), g); };
    /* a textured crop with a taper: hair turns out from the crown, runs forward and falls to one side over the forehead. Every lock has its own lean, length and height, and the hairs in it end together */
    const whorl = add(mid, nrm([-.62, .78, .10]), .10), tang = (v, n) => nrm(sub(v, mul(n, dot(v, n)))), locks = pick(hts, 430, (p, n, h) => { const z = zone(p); if (h < .0005 || z.up < .03) return null; const s = rnd(), fr = z.fr; return { p, n, h, z, turn: (rnd() - .5) * (.75 - .2 * fr), l: (.026 + .020 * z.up + .006 * fr) * (.78 + .44 * rnd()) * (.62 + .38 * sm(h, 0, .02)), up: (.0045 + .0125 * z.up * (.35 + .65 * rnd())) * (1 - .35 * fr * (1 - sm(h, .004, .030))), wave: rnd() * 6.28, s }; });
    const lay = (p, k) => { const o = [p], S = 8, ds = k.l / S; let q = p, r0 = len(sub(p, mid)) - skull(sub(p, mid)); for (let i = 1; i <= S; i++) { const t = i / S, u = nrm(sub(q, mid)), out = tang(sub(q, whorl), u), side = cross(u, out), sweep = k.z.fr * k.z.up, d = nrm(add(add(add(add(out, [.55 * k.z.up, 0, 0]), [0, 0, 1], -.62 * sweep), side, k.turn + .16 * Math.sin(k.wave + t * 4.2)), [0, -1, 0], .30 * t)); q = add(q, tang(d, u), ds); const v = sub(q, mid), hgt = Math.max(.0008, r0 * (1 - t)) + k.up * (1 - (1 - t) ** 3.2) * (1 - .52 * t * t); q = add(mid, nrm(v), skull(v) + hgt); o.push(q); } return o; };
    for (const k of locks) k.c = lay(k.p, k);
    const near = p => { let m = null, d = 9; for (const k of locks) { const e = (k.p[0] - p[0]) ** 2 + (k.p[1] - p[1]) ** 2 + (k.p[2] - p[2]) ** 2; if (e < d) { d = e; m = k; } } return m; };
    const crop = pick(hts, 10500 / thin | 0, (p, n, h) => {
      const z = zone(p), edge = sm(h, 0, .010); if (z.up < .03 || h < .0002 || rnd() > .35 + .65 * z.up * (.5 + .5 * edge)) return null; const m = near(p); if (!m) return null;
      const w = .80 + .24 * rnd(), own = lay(p, Object.assign({}, m, { l: m.l * w, up: m.up * (.55 + .5 * rnd()), turn: m.turn + (rnd() - .5) * .22 })), off = mul(g3(), .0042); return { c: own.map((v, i) => { const k = i / 8, q = .78 * k * k * (3 - 2 * k), a = k * 8 * w, j = Math.min(7, a | 0), e = add(add(mul(m.c[j], 1 - (a - j)), m.c[j + 1], a - j), off, k); return add(mul(v, 1 - q), e, q); }), n: nrm(add(n, g3(), .30)), r: .55 * m.s + .45 * rnd(), w: .00058 + .00030 * rnd() };
    });
    const hem = pick(hts, 26000 / thin | 0, (p, n, h) => { const z = zone(p); if (h < -.004 || h > .012 || z.fr < .75 || z.up < .15) return null; const m = near(p); if (!m) return null; const own = lay(p, Object.assign({}, m, { l: .019 + .014 * rnd() + .004 * m.s, up: .0022 + .0035 * rnd(), turn: m.turn * .6 + (rnd() - .5) * .3 })); return { c: own, n: nrm(add(n, g3(), .30)), r: .5 * m.s + .4 * rnd(), w: .00060 + .00025 * rnd() }; });
    const sides = pick(hts, 15500 / thin | 0, (p, n, h) => {
      const z = zone(p); if (z.up > .9) return null; const f = sm(h, .0, .014), low = sm(z.t, .098, .168); if (rnd() > (.25 + .75 * f) * (1 - .25 * low)) return null; if (h < (.0022 + .010 * low) * rnd()) return null; const l = (.0030 + .0060 * (1 - low) + .009 * z.up) * (.75 + .5 * rnd()), d = nrm(add(add(add(mul(n, .26), [0, -1, 0], .85), [-1, 0, 0], .42 + .3 * z.up), g3(), .34)); return { c: [p, add(add(p, d, l * .5), n, l * .04), add(add(p, d, l), n, -l * .16)], n, r: rnd() * .8, w: (.00040 + .00020 * rnd()) * (1 - .80 * low) };
    });
    const F = [], ey = [B.eyer, B.eyel]; for (let i = 0; i < T.length; i += 3) { const y = P[T[i] * 3 + 1], x = P[T[i] * 3]; if (x > ey[0][0] - .03 && y > ey[0][1] + .006 && y < ey[0][1] + .040 && Math.abs(P[T[i] * 3 + 2]) < .062) F.push(T[i], T[i + 1], T[i + 2]); }
    const brow = pick(F, 15000 / (thin > 1 ? 2 : 1) | 0, (p, n) => {
      const e = p[2] > 0 ? ey[0] : ey[1], s = Math.sign(p[2]) || 1, x = (Math.abs(p[2]) - Math.abs(e[2])) / .024, y = p[1] - (e[1] + .0150 + .0022 * (1 - ((x - .30) / 1.05) ** 2) * 1.5 - .0022); if (x < -.98 || x > 1.2) return null; const w = .0036 * (1 - sm(x, .25, 1.2) * .74) * sm(x, -1.1, -.55); if (Math.abs(y) > w || rnd() > 1.05 - (Math.abs(y) / w) ** 2 * .75 - (x < -.5 ? .5 : 0)) return null;
      const u = sm(x, -.95, -.1), d = nrm(add(add([0, lerp(.95, -.30, u) - Math.sign(y) * .25 * u, s * lerp(.35, 1, u)], n, .16), g3(), .35)), dd = nrm(sub(d, mul(n, dot(d, n) - .14))), l = .0062 * (.7 + .6 * rnd()); return { c: [p, add(p, dd, l * .5), add(add(p, dd, l), n, -l * .10)], n, r: rnd() * .6, w: .00017 + .00009 * rnd() };
    });
    return [build(crop.concat(hem.slice(0, 3200 / thin | 0)), 2.1), build(sides, 2.4), build(brow.slice(0, 1050 / (thin > 1 ? 2 : 1) | 0), 1.25)];
  }
  function strandVao(P, N, C, A, T, n) { const h = headed(n), v = gl.createVertexArray(); gl.bindVertexArray(v); const put = (l, a, w, t, z) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, w, t, z, 0, 0); }; put(0, P, 3, gl.FLOAT, false); put(1, N, 3, gl.FLOAT, false); put(2, h.I, 4, gl.UNSIGNED_BYTE, false); put(3, h.W, 4, gl.UNSIGNED_BYTE, true); put(4, A, 4, gl.FLOAT, false); put(5, C, 3, gl.FLOAT, false); const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, T, gl.STATIC_DRAW); gl.bindVertexArray(null); return { v, ix: { all: { b, n: T.length } } }; }
  /* a bun: a soft coil, with the direction of the hair along the coil */
  function bun(B, P, X) {
    const j = B.J.head, top = B.h; let best = null, bd = 9; for (let i = 0; i < P.length; i += 3) { if (P[i + 1] < top - .2 || Math.abs(P[i + 2]) > .004) continue; const d = Math.abs(P[i + 1] - (top - .088)) + (P[i] > j[0] ? 1 : 0); if (d < bd) { bd = d; best = [P[i], P[i + 1], 0]; } }
    const ax = nrm([-1, .42, 0]), u = [0, 0, 1], w = cross(ax, u), c = add(best, ax, .017), R = .0335, r = .0185, n1 = 96, n2 = 20, pts = [], T = [], A = [], Q = [];
    /* core */ const g = ball(28, 16, (a, b) => add(add(mul(ax, Math.cos(a) * .026), u, Math.sin(a) * Math.cos(b) * .030), w, Math.sin(a) * Math.sin(b) * .030)); g.P.forEach(q => { pts.push(add(c, q)); A.push(.5, .2, .3, 0); Q.push(u); }); T.push(...g.T);
    /* coil: two turns rising to the tip */ const t0 = pts.length; for (let i = 0; i <= n1; i++) { const s = i / n1, a = s * Math.PI * 4.3, rr = lerp(R, .006, s ** 1.5), h = lerp(-.010, .020, s), q = add(add(add(c, ax, h), u, Math.cos(a) * rr), w, Math.sin(a) * rr), rad = nrm(sub(q, add(c, ax, h))), tube = lerp(r, .011, s) * sm(s, -.06, .05) * (1 - .6 * sm(s, .9, 1)); const dir = nrm(add(add([0, 0, 0], u, -Math.sin(a)), w, Math.cos(a))); for (let k = 0; k <= n2; k++) { const b = k / n2 * Math.PI * 2, p = add(add(q, rad, Math.cos(b) * tube), ax, Math.sin(b) * tube); pts.push(p); A.push(clamp(.62 + .38 * Math.cos(b - .6)), k / n2, s * 4, 0); Q.push(dir); } }
    for (let i = 0; i < n1; i++) for (let k = 0; k < n2; k++) { const a = t0 + i * (n2 + 1) + k, b = a + n2 + 1; T.push(a, b, b + 1, a, b + 1, a + 1); }
    const p = new Float32Array(pts.flat()), t = Uint16Array.from(T), N = normals(p, t), n = pts.length; return Object.assign(vao(Object.assign({ P: p, N, A: new Float32Array(A), C: new Float32Array(Q.flat().map(v => v * .5 + .5)), T: t }, headed(n))), { at: add(best, ax, .004), ax });
  }
  /* props: bolster (a firm pillow), block, wall */
  function prop(q) {
    const id = q.k + (q.w || ''); propBuf = propBuf || {}; if (propBuf[id]) return propBuf[id]; const P = [], T = [];
    const ring = (n, f) => { for (let i = 0; i < n; i++) P.push(...f(i / n * Math.PI * 2)); };
    if (q.k === 'bolster') { const S = 40, X = [[-.33, .004], [-.332, .05], [-.326, .082], [-.31, .098], [-.15, .104], [.15, .104], [.31, .098], [.326, .082], [.332, .05], [.33, .004]]; for (const [x, r] of X) ring(S, a => [x, Math.sin(a) * r * .82, Math.cos(a) * r * 1.2]); for (let j = 0; j < X.length - 1; j++) for (let i = 0; i < S; i++) { const a = j * S + i, b = j * S + (i + 1) % S; T.push(a, b, a + S, b, b + S, a + S); } }
    else { const [a, b, c] = q.k === 'block' ? [.115, .075, .06] : [.03, .95, .62]; for (const [ax, u, v] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [-1, 1]) { const e = [a, b, c], o = P.length / 3; for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[ax] = s * e[ax]; p[u] = i * e[u]; p[v] = k * e[v]; P.push(...p); } s > 0 ? T.push(o, o + 1, o + 2, o, o + 2, o + 3) : T.push(o, o + 2, o + 1, o, o + 3, o + 2); } }
    const p = new Float32Array(P), t = Uint16Array.from(T), n = p.length / 3, W = new Uint8Array(n * 4); for (let i = 0; i < n; i++) W[i * 4] = 255; return propBuf[id] = vao({ P: p, N: normals(p, t), I: new Uint8Array(n * 4), W, A: new Float32Array(n * 4).fill(1), T: t });
  }
  const SZ = 2048;
  function init() {
    if (gl || failed) return !failed;
    try {
      cv = document.createElement('canvas'); gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); if (!gl) throw 'no webgl2';
      PR = prog(VS, FS); SH = prog(DS, DF); FL = prog(FV, FF);
      sm2 = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, sm2); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SZ, SZ); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      cmp = gl.createSampler(); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.samplerParameteri(cmp, k, v);
      smF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, smF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sm2, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-4, 0, -4, -4, 0, 4, 4, 0, 4, -4, 0, -4, 4, 0, 4, 4, 0, -4]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); FL.v = v;
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; meshes = {}; propBuf = null; rm = null; kept = null; KP = null; FB = null; TP = tvm = null; });
    } catch (e) { failed = true; gl = null; console.warn('3D view unavailable', e); }
    return !failed;
  }
  const mat4 = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  const view = (x, y, z, e) => [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
  function camera(cam, asp) {
    const el = cam.el * D, ya = cam.yaw * D, d = cam.dist, eye = add(cam.at, [Math.sin(ya) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(ya) * Math.cos(el) * d]);
    const z = nrm(sub(eye, cam.at)), x = nrm(cross([0, 1, 0], z)), y = cross(z, x), f = 1 / Math.tan(cam.fov * D / 2), n = .2, fr = 30;
    return { eye, x, y, z, f, m: mat4([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (fr + n) / (n - fr), -1, (cam.sx || 0) * 0, 0, 2 * fr * n / (n - fr), 0], view(x, y, z, eye)) };
  }
  const pts = j => [j.p, j.q, [j.p[0], j.p[1] + .18, j.p[2]], [j.q[0], j.q[1] + .12, j.q[2]], j.crown, add(j.head, j.H[0], .12), j.rL.m, j.lL.m, j.rL.e, j.lL.e, j.rA.m, j.lA.m, add(j.rA.e, j.rd, .18), add(j.lA.e, j.ld, .18), add(j.rL.e, j.rt, .2), add(j.lL.e, j.lt, .2)];
  function fit(poses, cam, asp, pad = 1.12, more) {
    let all = []; for (const s of poses) { const j = s.bones ? s : solve(s); all.push(...pts(j)); if (s.wall != null) all.push([s.wall, 1, 0]); } all.push(...all.map(p => [p[0], 0, p[2]])); if (more) all.push(...more);
    const c = { yaw: cam.yaw, el: cam.el, fov: 22, dist: 6, at: [0, .6, 0] };
    for (let k = 0; k < 5; k++) {
      const K = camera(c, asp); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of all) { const q = sub(p, K.eye), w = -dot(q, K.z), x = dot(q, K.x) / w, y = dot(q, K.y) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const r = .08 / c.dist; x0 -= r; x1 += r; y0 -= r; y1 += r; c.at = add(add(c.at, K.x, (x0 + x1) / 2 * c.dist), K.y, (y0 + y1) / 2 * c.dist); const h = Math.tan(c.fov * D / 2); c.dist *= Math.max((y1 - y0) / 2 / h, (x1 - x0) / 2 / (h * asp)) * pad;
    }
    c.dist = Math.max(c.dist, 3); return c;
  }
  function boneData(j) { const o = new Float32Array(BODY.bones.length * 8); BODY.bones.forEach((n, i) => { const b = j.bones[n], q = quat(b.R), t = sub(b.o, mv(b.R, b.ro)), [x, y, z, w] = q; o.set(q, i * 8); o.set([.5 * (t[0] * w + t[1] * z - t[2] * y), .5 * (-t[0] * z + t[1] * w + t[2] * x), .5 * (t[0] * y - t[1] * x + t[2] * w), -.5 * (t[0] * x + t[1] * y + t[2] * z)], i * 8 + 4); }); return o; }
  const propBone = (p, yaw) => { const o = new Float32Array(BODY.bones.length * 8), q = quat(axis([0, 1, 0], (yaw || 0) * D)), [x, y, z, w] = q, t = p; o.set(q, 0); o.set([.5 * (t[0] * w + t[1] * z - t[2] * y), .5 * (-t[0] * z + t[1] * w + t[2] * x), .5 * (t[0] * y - t[1] * x + t[2] * w), -.5 * (t[0] * x + t[1] * y + t[2] * z)], 4); return o; };

  /* eleven capsules stand in for the body wherever soft contact shade is needed */
  const GRP = { pelvis: 0, sp1: 0, sp2: 1, chest: 1, neck: 2, head: 2 }; 'rl'.split('').forEach((s, i) => { const o = 3 + i * 4; Object.assign(GRP, { [s + 'clav']: 1, [s + 'uar0']: o, [s + 'uar']: o, [s + 'far']: o + 1, [s + 'far1']: o + 1, [s + 'hand']: o + 1, [s + 'thigh']: o + 2, [s + 'shin']: o + 3, [s + 'foot']: o + 3, [s + 'toe']: o + 3 }); });
  const NEAR = { 0: [0, 1, 5, 9], 1: [0, 1, 2, 3, 7], 2: [1, 2], 3: [1, 3, 4], 4: [3, 4], 5: [0, 5, 6], 6: [5, 6], 7: [1, 7, 8], 8: [7, 8], 9: [0, 9, 10], 10: [9, 10] };
  const MASK = Int32Array.from(BODY.bones, b => { let m = (1 << CAPN) - 1; for (const c of NEAR[GRP[b]]) m &= ~(1 << c); return m; });
  function capsules(j) {
    const a = new Float32Array(CAPN * 4), b = new Float32Array(CAPN * 4), f = look.body[0] === 'f' ? .93 : 1, put = (i, p, q, r, s) => { a.set([...p, r * f], i * 4); b.set([...q, s * f], i * 4); };
    put(0, add(j.p, j.P[1], -.03), add(j.p, j.P[1], .12), .125, .11); put(1, j.mid, j.q, .115, .125); put(2, j.head, add(j.head, j.H[1], .05), .088, .088);
    ['r', 'l'].forEach((s, i) => { const o = 3 + i * 4, A = j[s + 'A'], L = j[s + 'L']; put(o, A.a, A.m, .045, .038); put(o + 1, A.m, add(A.e, j[s + 'd'], .10), .036, .026); put(o + 2, L.a, L.m, .082, .054); put(o + 3, L.m, add(L.e, j[s + 't'], .06), .05, .038); }); return { a, b };
  }
  let warming = false; function warm() {
    if (warming || !BODY.f) return; warming = true; const slv = () => look.body[0] === 'm' && look.slv !== 'top' ? 'tee' : 'top', M = () => mesh(look.body), steps = [() => init(), () => topo(), () => weights(), () => sex(look.body[0]), () => M(), () => M().gar[slv()], () => M().gar[look.leg], () => look.hair === 'side' && M().strLo, () => PR.u && SH.u && FL.u, () => fabInit(), () => roomInit(), () => rm && RP.u && CP.u];
    const idle = f => self.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 60), next = () => { const f = steps.shift(); if (!f || failed) return; try { f(); } catch (e) { console.warn('warm', e); return; } setTimeout(() => idle(next), 90); }; idle(next);
  }
  let stand = null; /* the canvas that is standing in for the shared one: while a practice runs, what is drawn is what is shown */
  function mount(c) { if (!c) { if (stand) { cv.remove(); cv.removeAttribute('style'); } stand = null; return; } if (!init()) return; stand = { at: c, last: null }; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1'; c.after(cv); }
  function draw(target, s, cam, opt = {}) {
    if (!BODY.f || !init() || !gl) return null; /* the body arrives after the first screen */ const w = target.width, h = target.height; if (!w || !h) return null;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const j = s.bones ? s : solve(s), K = camera(cam, w / h), M = mesh(look.body), bd = boneData(j), cp = capsules(j), c = [(j.p[0] + j.q[0]) / 2, .5, (j.p[2] + j.q[2]) / 2], male = look.body[0] === 'm', slv = male && look.slv !== 'top' ? 'tee' : 'top', X = BODY.bodies[look.body], pose = j.s || s;
    const la = (cam.yaw + (opt.room && roomPics ? -72 : th.side || -60)) * D, L = nrm([Math.sin(la) * .85, th.high || 1.0, Math.cos(la) * .85]), ra = (cam.yaw + (th.back || 150)) * D, RL = nrm([Math.sin(ra), .42, Math.cos(ra)]);
    const lz = L, lx = nrm(cross([0, 1, 0], lz)), ly = cross(lz, lx), R = 1.6, S = mat4([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -1 / 3, 0, 0, 0, 0, 1], view(lx, ly, lz, c));
    const props = (pose.prop || []).map(q => ({ m: prop(q), b: propBone(q.p, q.yaw), c: th.prop })); if (pose.wall != null && K.eye[0] - pose.wall < Math.abs(K.eye[2]) * .5) props.push({ m: prop({ k: 'wall' }), b: propBone([pose.wall + .03, .95, 0]), c: th.wall });
    const eyes = opt.eyes == null ? .12 : Math.max(.12, opt.eyes), mor = [eyes, j.curl ? j.curl.r : .6, j.curl ? j.curl.l : .6], crown = [X.J.head[0] - .035, X.h + .02, .012], hair = look.hair, sty = hair === 'side' ? 1 : 0, layers = { side: [20, .017], short: [14, .016], curls: [16, .034], none: [4, .0028] }[hair];
    const grain = .42 * 2 * Math.tan(cam.fov * D / 2) / h * cam.dist, far = grain > .0008, coarse = grain > .0005, lo = coarse ? 'lo' : ''; const geo = (m, k) => { gl.bindVertexArray(m.v); const x = m.ix[k || 'all']; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, x.b); gl.drawElements(gl.TRIANGLES, x.n, gl.UNSIGNED_SHORT, 0); };
    /* shadow map */
    gl.bindFramebuffer(gl.FRAMEBUFFER, smF); gl.viewport(0, 0, SZ, SZ); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(SH.p); let U = SH.u;
    gl.uniformMatrix4fv(U.uS, false, S); gl.uniform1f(U.uBreath, opt.breath || 0); gl.uniform3fv(U.uMor, mor); gl.uniform4fv(U.uB, bd); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2);
    gl.uniform1f(U.uSty, sty); gl.uniform1i(U.uPart, 0); geo(M.body, 'lo' + slv + look.leg); geo(M.gar[slv]); geo(M.gar[look.leg]); if (hair === 'bun') geo(M.bun); if (hair !== 'none') { gl.uniform1i(U.uPart, 3); gl.uniform3fv(U.uComb, hair === 'bun' ? M.bun.at : crown); gl.uniform1f(U.uLayer, hair === 'bun' ? -1 : .6); gl.uniform1f(U.uThick, layers ? layers[1] : 0); geo(M.body, 'hair'); }
    gl.uniform1i(U.uPart, 2); gl.uniform1f(U.uBreath, 0); for (const p of props) { gl.uniform4fv(U.uB, p.b); geo(p.m); } gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sm2); gl.bindSampler(1, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sm2); gl.bindSampler(0, cmp);
    const bw = look.skin === 'clay', lights = p => { gl.uniform1i(p.u.uT, 0); gl.uniform1i(p.u.uD, 1); gl.uniform3fv(p.u.uL, L); gl.uniform3fv(p.u.uRL, RL); gl.uniform3fv(p.u.uKey, mul(th.key, th.keyI * (opt.room && roomPics ? .86 : 1))); gl.uniform3fv(p.u.uFill, opt.room && tv ? add(mul(th.fill, th.fillI * .72), mul(tv.col, .22)) : mul(th.fill, th.fillI)); gl.uniform3fv(p.u.uRim, mul(th.rim, th.rimI)); gl.uniform3fv(p.u.uEye, K.eye); gl.uniformMatrix4fv(p.u.uM, false, K.m); gl.uniformMatrix4fv(p.u.uS, false, S); gl.uniform4fv(p.u.uCa, cp.a); gl.uniform4fv(p.u.uCb, cp.b); gl.uniform1f(p.u.uSat, 1); };
    const inRoom = opt.room && roomPics; if (inRoom) { roomInit(); roomShow(K, w, h, cam.fov); }
    if (opt.floor !== false) {
      gl.useProgram(FL.p); lights(FL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); const b = opt.matBox || [-.98, .92, -.34, .34];
      gl.uniform3fv(FL.u.uFloor, hex(th.floor)); gl.uniform3fv(FL.u.uMat, hex(th.mat)); gl.uniform4f(FL.u.uBox, (b[0] + b[1]) / 2, (b[2] + b[3]) / 2, opt.mat === false ? 0 : (b[1] - b[0]) / 2, opt.mat === false ? 0 : (b[3] - b[2]) / 2); gl.uniform1f(FL.u.uA, inRoom ? 0 : th.floorA); gl.uniform1f(FL.u.uRing, opt.ring == null ? -1 : opt.ring); gl.uniform3fv(FL.u.uRingC, hex(th.accent || '#e5484d').map(v => v ** (1 / 2.2))); gl.uniform2f(FL.u.uC, 0, 0);
      gl.bindVertexArray(FL.v); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.disable(gl.BLEND);
    }
    gl.enable(gl.DEPTH_TEST); gl.useProgram(PR.p); lights(PR); U = PR.u; const part = (k, col) => { gl.uniform1i(U.uPart, k); if (col) gl.uniform3fv(U.uCol, col); }, flex = (a, b, lo, hi) => sm(Math.acos(clamp(dot(nrm(a), nrm(b)), -1, 1)), lo, hi), leg = n => [j[n + 'L'].m, j[n + 'L'].a, j[n + 'L'].e], kn = n => { const [m, a, e] = leg(n); return flex(sub(m, a), sub(e, m), .5, 1.9); }, hp = n => { const [m, a] = leg(n); return flex(sub(m, a), mul(j.P[1], -1), .5, 1.7); };
    fabInit(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, FB.a); gl.bindSampler(4, null); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, FB.h); gl.bindSampler(5, null); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(U.uFab, 4); gl.uniform1i(U.uFabH, 5); gl.uniform1f(U.uFabK, 1.0);
    gl.uniform4fv(U.uB, bd); gl.uniform1iv(U.uMask, MASK); gl.uniform1f(U.uBreath, opt.breath || 0); gl.uniform3fv(U.uMor, mor); gl.uniform3fv(U.uER, X.eyer.slice(0, 3)); gl.uniform3fv(U.uEL, X.eyel.slice(0, 3)); gl.uniform1f(U.uBrow, male ? 1 : 0); gl.uniform1f(U.uLips, male ? .2 : .75); gl.uniform1f(U.uAo, .9); gl.uniform3fv(U.uTvP, tvp); gl.uniform3fv(U.uTvC, inRoom && tv ? tv.col : [0, 0, 0]); gl.uniform1f(U.uSty, sty); gl.uniform1f(U.uEnv, inRoom ? 1 : 0); gl.uniform3fv(U.uComb, hair === 'bun' ? M.bun.at : crown);
    const hc = hex(bw && look.hairc === '#2a211d' ? '#1c1a19' : look.hairc || '#1d1613'); gl.uniform3fv(U.uHairC, hc); gl.uniform4f(U.uFold, kn('r'), kn('l'), hp('r'), hp('l')); const q = X.J['r-knee'], g = X.J['r-upper-leg']; gl.uniform3f(U.uKn, q[0], q[1], q[2]); gl.uniform3f(U.uHp, g[0], g[1], g[2]);
    gl.uniform1f(U.uSat, bw ? .0 : 1); gl.uniform1f(U.uLayer, hair === 'bun' ? -1 : 0); part(0, hex(SKINS[look.skin] || SKINS.clay)); geo(M.body, lo + slv + look.leg);
    part(5); for (const e of M.eyes) geo(e); part(6); geo(M.lash);
    gl.uniform1f(U.uSat, 1); part(1, hex(look.bot)); gl.uniform1f(U.uCloth, 2); gl.uniform1f(U.uWaist, male ? 0 : 1); geo(M.gar[look.leg]); part(1, hex(look.top)); gl.uniform1f(U.uCloth, 1); gl.uniform1f(U.uWaist, 0); geo(M.gar[slv]); gl.uniform1f(U.uSat, bw ? .25 : 1);
    /* hair fades into the skin at its edge */
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); part(3); gl.uniform3fv(U.uComb, hair === 'bun' ? M.bun.at : crown); gl.uniform3fv(U.uBunX, hair === 'bun' ? M.bun.ax : nrm([-.5, 1, .1]));
    if (sty) { /* from far a hair is thinner than a pixel, so hairs add up instead of hiding each other */ const px = .42 * 2 * Math.tan(cam.fov * D / 2) / h; part(7); gl.uniform1f(U.uPx, px); gl.depthMask(!far); for (const x of coarse ? M.strLo : M.str) geo(x); gl.depthMask(true); } else if (layers) { gl.uniform1f(U.uThick, layers[1]); for (let i = 0; i < layers[0]; i++) { gl.uniform1f(U.uLayer, i / (layers[0] - 1)); geo(M.body, 'hair'); } } else { geo(M.body, 'hair'); }
    gl.disable(gl.BLEND); if (hair === 'bun') { part(4); geo(M.bun); }
    gl.uniform1f(U.uSat, 1); part(2); gl.uniform1f(U.uBreath, 0); for (const p of props) { gl.uniform3fv(U.uCol, hex(p.c)); gl.uniform4fv(U.uB, p.b); geo(p.m); }
    gl.bindVertexArray(null); if (stand && stand.at === target) { stand.last = [target, s, cam, opt]; return { j }; } const x = target.getContext('2d'); x.clearRect(0, 0, w, h); x.drawImage(cv, 0, 0); if (stand && stand.last && stand.at.isConnected) draw(...stand.last); return { j };
  }
  return { mount, warm, setTv: o => { tv = o; }, get tv() { return tv; }, tvBox, tvPts, tvYaw, tvFront, align, shift, set bake(v) { BAKE = v; }, com, bearing, tip, full, blend, tween, state, steps: (a, b) => { let n = 0; for (const k of 'rl') { if (a[k].df && b[k].df && len(sub(a[k].an, b[k].an)) > .2) n++; } return n; }, apart: (a, b) => { let m = len(sub(a.p, b.p)); for (const n of 'rl') m = Math.max(m, len(sub(a[n].an, b[n].an)) * .8, len(sub(a[n].wr, b[n].wr)) * .6); const q = quat(mm(a.P, tr(b.P))); return Math.max(m, 2 * Math.acos(Math.min(1, Math.abs(q[3]))) * .5); }, alive, contacts, mirror, solve, fit, draw, roomLoad, fabLoad, get cloth() { return !!fabPic; }, get room() { return !!roomPics; }, setTheme, setLook, frame, SKINS, get look() { return look; }, get ok() { return init(); } };
})();
