/* How a practice is put together. Pure functions, no DOM.
   Time is counted in breaths; one breath is the athlete's own (default 10 seconds: 4 in, 6 out). */
const METHODS = {
  w: { n: ['Kích hoạt', 'Prime'], o: 'Vinyasa', mins: [6, 10], def: 10, br: 3, lo: 3, hi: 4, flow: 5, what: ['Động, ngắn, trước khi tập', 'Dynamic and short, before training'],
    about: ['Không giữ thế lâu. Giãn tĩnh dài ngay trước khi tập có thể làm giảm lực.', 'No long holds. Long static stretching right before training can cost you power.'] },
  h: { n: ['Nền tảng', 'Foundation'], o: 'Hatha yoga', mins: [20, 30, 45], def: 30, br: 7, lo: 5, hi: 10, flow: 7, what: ['Đứng, ngồi, nằm. Cho ngày không tập', 'Standing, seated, lying. For a day off'],
    about: ['Sức và độ dẻo trong cùng một buổi. Kinh Yoga gọi đó là sthira và sukha: vững mà không gồng.', 'Strength and range in one session. The Yoga Sutras call it sthira and sukha: steady without strain.'] },
  y: { n: ['Giãn sâu', 'Deep hold'], o: 'Yin yoga', mins: [12, 20, 30, 45], def: 12, br: 15, lo: 10, hi: 24, flow: 8, what: ['Ít thế, giữ lâu, nhả cơ', 'Few shapes, long holds, muscles off'],
    about: ['Vào tới điểm căng đầu tiên thì dừng. Giữ. Để thời gian làm phần còn lại.', 'Stop at the first point of tension. Hold. Let time do the rest.'] },
  r: { n: ['Phục hồi', 'Recover'], o: 'Restorative yoga', mins: [12, 25, 40], def: 12, br: 24, lo: 14, hi: 40, flow: 8, what: ['Gối và sàn giữ hết, bạn chỉ thở', 'Props and floor hold you, you breathe'],
    about: ['Không có cảm giác kéo giãn. Thấy căng thì kê thêm. Cần một gối ôm hoặc hai gối ngủ.', 'No stretch at all. If you feel one, add support. You need a bolster or two bed pillows.'] },
  p: { n: ['Hạ nhịp', 'Downshift'], o: 'Pranayama', mins: [6, 12], def: 12, what: ['Chỉ thở. Hơi ra dài hơn hơi vào', 'Breath only. Out longer than in'],
    about: ['Quan sát, thở đều, rồi kéo dài hơi ra. Không nín thở.', 'Watch it, even it out, then lengthen the exhale. No holding.'] },
  n: { n: ['Tắt máy', 'Shut down'], o: 'Yoga nidra', mins: [12, 20], def: 12, what: ['Nằm yên, quét từng phần cơ thể', 'Lie still, scan the body part by part'],
    about: ['Cho đêm tập muộn hoặc khi đã cạn sức. Ngủ quên giữa chừng cũng được.', 'For late finishes or an empty tank. Falling asleep halfway is fine.'] }
};
/* the one practice this app is built around: twelve minutes, last thing before sleep */
const LAST = 12;
/* ar: what the training asks most of, 0-1.  len: usual length in hours.  The first nine are offered first. */
const KINDS = {
  run: { n: ['Chạy', 'Running'], ar: { calf: 1, ham: .9, hip: .8, quad: .7, ankle: .6 }, len: 1 },
  gyml: { n: ['Gym, thân dưới', 'Gym, lower body'], ar: { quad: 1, ham: .9, hip: 1, low: .6 }, len: 1.25 },
  gymu: { n: ['Gym, thân trên', 'Gym, upper body'], ar: { sho: 1, tsp: 1, wrist: .4, low: .3 }, len: 1.25 },
  gym: { n: ['Gym toàn thân', 'Gym, full body'], ar: { hip: .7, tsp: .7, sho: .7, ham: .6, quad: .6, low: .5 }, len: 1.25 },
  ball: { n: ['Bóng rổ', 'Basketball'], ar: { hip: .9, ankle: 1, calf: .9, quad: .8, sho: .5, tsp: .4 }, len: 1.75 },
  foot: { n: ['Bóng đá', 'Football'], ar: { hip: 1, ham: 1, calf: .8, ankle: .8, quad: .8, low: .4 }, len: 1.75 },
  racket: { n: ['Cầu lông', 'Badminton'], ar: { sho: 1, calf: .9, ankle: .7, hip: .7, tsp: .8, wrist: .6 }, len: 1.5 },
  pilates: { n: ['Pilates', 'Pilates'], ar: { low: .8, hip: .8, tsp: .5, sho: .4 }, len: 1 },
  swim: { n: ['Bơi', 'Swimming'], ar: { sho: 1, tsp: 1, hip: .3 }, len: 1 },
  bike: { n: ['Đạp xe', 'Cycling'], ar: { hip: 1, quad: .9, ham: .6, tsp: .6, low: .6 }, len: 1.25 },
  volley: { n: ['Bóng chuyền', 'Volleyball'], ar: { sho: 1, quad: .9, ankle: .8, low: .6, tsp: .6, wrist: .4 }, len: 1.5 },
  tennis: { n: ['Tennis, pickleball', 'Tennis, pickleball'], ar: { sho: 1, tsp: .9, hip: .8, wrist: .7, calf: .6 }, len: 1.5 },
  box: { n: ['Boxing, võ', 'Boxing, martial arts'], ar: { sho: 1, hip: .9, tsp: .8, wrist: .6, calf: .5 }, len: 1.25 },
  hiit: { n: ['HIIT, CrossFit', 'HIIT, CrossFit'], ar: { quad: .9, hip: .8, sho: .8, ham: .7, calf: .6, low: .5 }, len: 1 },
  dance: { n: ['Nhảy, zumba', 'Dance, zumba'], ar: { hip: 1, calf: .9, ankle: .8, low: .5, quad: .5 }, len: 1.25 },
  climb: { n: ['Leo núi trong nhà', 'Climbing'], ar: { wrist: 1, sho: 1, tsp: .8, hip: .6 }, len: 1.75 },
  walk: { n: ['Đi bộ, trekking', 'Walking, hiking'], ar: { calf: .9, hip: .7, quad: .6, ankle: .6, low: .4 }, len: 1.5 },
  other: { n: ['Môn khác', 'Something else'], ar: { hip: .6, tsp: .5, ham: .5, low: .4 }, len: 1 }
};

const ENGINE = (() => {
  /* ---- moving between postures ---- */
  const NEU = { cres: 'stand', open: 'hk', lowl: 'hk', half: 'hk', liz: 'hk', pigeon: 'table', dog: 'table', cobra: 'prone', sphinx: 'prone' }, BYPOS = { stand: 'stand', kneel: 'table', seat: 'seat', floor: 'seat', supine: 'supine', prone: 'prone', lunge: 'hk' };
  const neutral = id => NEU[id] || BYPOS[POSE[id].pos], EDGES = {}; for (const k in BETWEEN) { const [a, b] = k.split('>'); (EDGES[a] = EDGES[a] || []).push(b); }
  function walk(a, b) { const q = [[a]], seen = { [a]: 1 }; while (q.length) { const p = q.shift(), l = p[p.length - 1]; if (l === b) return p; for (const n of EDGES[l] || []) if (!seen[n]) { seen[n] = 1; q.push([...p, n]); } } return [a, b]; }
  /* neutral shapes to pass through, and the words for each part */
  function path(prev, next) {
    const b = neutral(next.id); if (!prev) return { via: [b], say: [] }; const a = neutral(prev.id), via = walk(a, b), say = []; for (let i = 1; i < via.length; i++) say.push(BETWEEN[via[i - 1] + '>' + via[i]]);
    if (a === b && prev.id === next.id && prev.side === next.side) return { via: [], say: [] }; return { via, say };
  }
  /* people need longer to change level than to change side: about six seconds a part, never under ten */
  function moveSecs(prev, next) { const p = path(prev, next); if (!prev) return 20; if (prev.id === next.id && prev.side && next.side) return 14; if (!p.via.length) return 4; return Math.max(12, 6 + p.say.length * 7 + (POSE[next.id].still ? 8 : 4)); }
  const settle = 1.5;
  const staySecs = (s, bl) => s.k === 'nidra' ? s.secs : s.br * bl;
  function time(steps, bl = 10) { let t = 0; steps.forEach((s, i) => { t += moveSecs(steps[i - 1], s) + (s.k === 'pose' ? settle * bl : 0) + staySecs(s, bl); }); return t; }

  /* ---- what suits this person today ---- */
  function blocked(id, c) {
    const m = POSE[id]; if ((c.block || []).includes(id)) return 'off';
    for (const a of c.hurt || []) if ((m.sx[a] || 0) >= 1 || (m.ar[a] || 0) >= .8) return 'hurt:' + a;
    for (const a of c.protect || []) if ((m.sx[a] || 0) >= 2 || (c.rehab && (m.sx[a] || 0) >= 1)) return 'protect:' + a;
    if (c.rehab && Object.values(m.sx).some(v => v > 1)) return 'rehab'; return '';
  }
  /* slots in the order they are practised; p says which matter most when time is short */
  const PLAN = {
    w: [[['cat'], 1], [['thread', 'puppy', 'bird'], 4], [['lowl', 'half'], 2], [['reach'], 1], [['side'], 3], [['horse', 'chair', 'war2', 'cres'], 3], [['tree', 'war3'], 5]],
    h: [[['cat', 'child'], 1], [['thread', 'puppy', 'bird'], 5], [['lowl', 'half', 'liz'], 2], [['dog'], 7], [['reach'], 8], [['side'], 4], [['war2', 'horse', 'chair', 'cres'], 4], [['tri', 'open', 'fold'], 7], [['tree', 'war3', 'tada'], 3], [['squat', 'fold'], 9], [['sphinx', 'cobra'], 3], [['child'], 3, 'back'], [['pasch', 'bfly', 'pigeon'], 3], [['bridge'], 8], [['fig4', 'ham'], 6], [['twist'], 1]],
    y: [[['child', 'puppy'], 4], [['sphinx'], 2], [['half', 'liz', 'lowl'], 5], [['pigeon', 'toes'], 7], [['bfly', 'pasch'], 1], [['fig4', 'ham'], 2], [['ham', 'fig4'], 6], [['twist'], 1]],
    r: [[['schild', 'sphinx'], 3], [['rbfly'], 1], [['twist'], 4], [['wall'], 1]]
  };
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  const sides = (id, br) => POSE[id].s ? [{ k: 'pose', id, side: 'R', br }, { k: 'pose', id, side: 'L', br }] : [{ k: 'pose', id, side: '', br }];

  /* c: {m method, mins, bl, focus{area:weight}, tight[], hurt[], protect[], rehab, block[], recent{id:days}, seed} */
  function build(c) {
    const bl = c.bl || 10, T = c.mins * 60, M = c.mins <= LAST && 'yr'.includes(c.m) ? Object.assign({}, METHODS[c.m], c.m === 'y' ? { br: 10, lo: 8 } : { br: 16, lo: 11 }) : METHODS[c.m];
    if (c.m === 'p') {
      const b = Math.max(12, Math.round(T / bl) - 2), a = Math.round(b * .25), z = Math.round(b * .2), e = Math.round(b * .2);
      return { m: 'p', mins: c.mins, last: c.last, steps: [{ k: 'breath', id: 'sit', side: '', br: a, pat: 'own' }, { k: 'breath', id: 'sit', side: '', br: e, pat: 'even' }, { k: 'breath', id: 'sit', side: '', br: b - a - z - e, pat: 'long' }, { k: 'breath', id: 'sit', side: '', br: z, pat: 'own', quiet: 1 }] };
    }
    if (c.m === 'n') return { m: 'n', mins: c.mins, last: c.last, steps: c.last ? [{ k: 'nidra', id: 'rest', side: '', br: 0, secs: T - 20 }] : [{ k: 'nidra', id: 'rest', side: '', br: 0, secs: T - 40 }, { k: 'close', id: 'sit', side: '', br: 3 }] };
    const need = { hip: .5, tsp: .5, ham: .4, low: .4, sho: .3, calf: .25, ankle: .25, quad: .3 }; for (const a in c.focus || {}) need[a] = (need[a] || 0) + c.focus[a]; for (const a of c.tight || []) need[a] = (need[a] || 0) + 1;
    const score = id => { const m = POSE[id]; let v = 0; for (const a in m.ar) v += (need[a] || 0) * m.ar[a]; const ago = (c.recent || {})[id]; if (ago != null && ago < 2) v -= .35; for (const a of c.protect || []) v -= (m.sx[a] || 0) * .3; return v + hash((c.seed || '') + id) * .45; };
    const slots = PLAN[c.m].map(([ids, p, tag], i) => ({ ids: ids.filter(x => !blocked(x, c)), p, i, tag })).filter(s => s.ids.length);
    /* in a short last set there is room for two or three shapes, so the ones that reach today's target go first */
    if (c.mins <= LAST && 'yr'.includes(c.m)) { const top = Object.keys(c.focus || {}).sort((a, b) => c.focus[b] - c.focus[a]).slice(0, 2), hit = id => top.reduce((v, a, i) => v + (POSE[id].ar[a] || 0) * (i ? 1 : 1.2), 0); if (top.length) { slots.forEach(s => { s.ids = s.ids.slice().sort((a, b) => hit(b) - hit(a)); s.hit = hit(s.ids[0]); }); slots.sort((a, b) => b.hit - a.hit || a.p - b.p).forEach((s, i) => { s.p = i; }); c = Object.assign({}, c, { aim: hit }); } }
    const open = c.m === 'r' ? { k: 'arrive', id: 'rest', side: '', br: 6 } : { k: 'arrive', id: 'sit', side: '', br: c.m === 'w' ? 4 : c.mins >= 30 ? 9 : c.mins <= LAST ? 6 : 7 };
    /* at least an eighth of every practice is lying still */
    const restBr = c.m === 'w' ? 0 : Math.max(c.mins <= LAST ? 12 : 15, Math.round(T * .13 / bl));
    const tail = c.m === 'w' ? [{ k: 'close', id: 'tada', side: '', br: 4 }] : [{ k: 'rest', id: 'rest', side: '', br: restBr }, ...(c.last ? [] : [{ k: 'close', id: 'sit', side: '', br: 3 }])]; /* the last set of the day ends lying down: nobody should have to sit up again */
    const stay = id => POSE[id].kind === 'flow' ? M.flow : M.br, used = new Set(), pick = [];
    const join = () => { const x = pick.slice().sort((a, b) => a.i - b.i), out = [open]; for (const q of x) out.push(...sides(q.id, q.br)); return [...out, ...tail]; };
    for (const s of slots.slice().sort((a, b) => a.p - b.p || a.i - b.i)) {
      if (s.tag === 'back' && !pick.some(q => q.id === 'cobra' || q.id === 'sphinx')) continue;
      const id = s.ids.filter(x => !used.has(x)).sort((a, b) => c.aim ? c.aim(b) - c.aim(a) || score(b) - score(a) : score(b) - score(a))[0]; if (!id) continue;
      const q = { i: s.i, id, br: s.tag === 'back' ? Math.min(6, M.br) : stay(id), fix: s.tag === 'back' }; pick.push(q); used.add(id);
      if (time(join(), bl) > T + 25) { pick.pop(); used.delete(id); }
    }
    /* give what is left to the stays first, then to the final rest */
    for (let g = 0; g < 300; g++) {
      const d = T - time(join(), bl); if (d < bl) break; const cand = pick.filter(q => !q.fix && q.br < (POSE[q.id].kind === 'flow' ? M.flow + 3 : M.hi) && bl * (POSE[q.id].s ? 2 : 1) <= d + 3).sort((a, b) => a.br - b.br)[0];
      if (cand) cand.br++; else if (tail[0].k === 'rest' && tail[0].br < restBr * 2.2) tail[0].br++; else if (open.br < 14) open.br++; else break;
    }
    for (let g = 0; g < 60 && time(join(), bl) > T + 25; g++) { const q = pick.filter(x => x.br > M.lo).sort((a, b) => b.br - a.br)[0]; if (!q) break; q.br--; }
    return { m: c.m, mins: c.mins, last: c.last, steps: join() };
  }
  function swaps(id, c, used = []) { const m = POSE[id], sim = o => { let d = 0, x = 0, y = 0; for (const a of AREA_IDS) { const p = m.ar[a] || 0, q = o.ar[a] || 0; d += p * q; x += p * p; y += q * q; } return x && y ? d / Math.sqrt(x * y) : 0; }; return POSES.filter(o => o.id !== id && !used.includes(o.id) && !['rest', 'sit', 'tada'].includes(o.id) && !blocked(o.id, c)).sort((a, b) => sim(b) + (b.pos === m.pos ? .25 : 0) - sim(a) - (a.pos === m.pos ? .25 : 0)).slice(0, 4).map(o => o.id); }

  /* ---- reading training ---- */
  const strip = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  /* the named sports come first: "vai", "chan" and the like also turn up inside other titles */
  const WORDSK = [['pilates', /\b(pilates|reformer)\b/], ['ball', /\b(basketball|bong ro|pickup|scrimmage|hoops?|3x3)\b/], ['foot', /\b(bong da|da bong|football|soccer|futsal|phui|san 5|san 7)\b/], ['volley', /\b(volleyball|bong chuyen)\b/], ['racket', /\b(cau long|badminton)\b/], ['tennis', /\b(tennis|quan vot|pickleball|squash|padel|bong ban|table tennis|ping pong)\b/], ['swim', /\b(swim|swimming|boi|boi loi|pool)\b/], ['bike', /\b(bike|cycling|cycle|ride|dap xe|xe dap|spin|spinning)\b/], ['box', /\b(boxing|kickbox\w*|muay|mma|bjj|jiu|judo|karate|taekwondo|vovinam|vo|quyen anh|dam boc)\b/], ['climb', /\b(climb|climbing|bouldering|leo nui trong nha|leo tuong)\b/], ['walk', /\b(walk|walking|hike|hiking|trek|trekking|di bo|leo nui|leo doi)\b/], ['hiit', /\b(hiit|crossfit|tabata|hyrox|circuit|bootcamp|nhay day)\b/], ['dance', /\b(dance|dancing|zumba|aerobics?|ballet|nhay|khieu vu)\b/], ['run', /\b(run|running|chay|chay bo|jog|jogging|tempo|interval|long run|fartlek|marathon|half|5k|10k|21k|42k|track)\b/], ['gyml', /\b(lower|legs?|leg day|squat|deadlift|than duoi|chan|mong|dui|glutes?)\b/], ['gymu', /\b(upper|push|pull|chest|back day|arms?|than tren|nguc|vai|lung|tay|xo)\b/], ['gym', /\b(gym|lift|lifting|weights?|strength|full body|ta|the luc|toan than)\b/]];
  function parse(title) {
    const x = strip(title).replace(/\[[^\]]*\]/g, ' '); let k = 'other'; for (const [id, re] of WORDSK) if (re.test(x)) { k = id; break; }
    const l = /\b(long (run|ride)|chay dai|interval|bien toc|tempo|race|dau|match|game|nang|heavy|max|hard|test|thi)\b/.test(x) || /\b(1[2-9]|[2-9]\d) ?k/.test(x) ? 3 : /\b(easy|nhe|recovery|hoi phuc|light|zone 2|z2|deload)\b/.test(x) ? 1 : 2; return { k, l };
  }
  const hm = t => t ? +t.slice(0, 2) + +t.slice(3) / 60 : null, load = d => d.length ? Math.max(...d.map(x => x.l)) + (d.length > 1 ? 1 : 0) : 0;
  const focusOf = list => { const f = {}; for (const x of list) { const a = (KINDS[x.k] || KINDS.other).ar; for (const k in a) f[k] = Math.max(f[k] || 0, a[k] * (.6 + .2 * x.l)); } return f; };

  /* one last set a night. days: training lists, one per day */
  const ends = d => Math.max(0, ...d.map(x => x.t ? hm(x.t) + (KINDS[x.k] || KINDS.other).len : 0));
  function week(days) {
    const L = days.map(load); return days.map((d, i) => {
      const prev = L[i - 1] || 0, next = L[i + 1] || 0, f = focusOf(d), N = (m, why, g = f) => ({ m, mins: LAST, why, f: g });
      if (!d.length) return next >= 3 ? N('p', 'eve', {}) : prev >= 3 ? N('y', 'after', focusOf(days[i - 1])) : days.some(x => x.length) ? N('y', 'free', prev ? focusOf(days[i - 1]) : {}) : i % 7 === 3 ? N('p', 'none', {}) : i % 7 === 6 ? N('r', 'none', {}) : N('y', 'none', {});
      return ends(d) >= 22 ? N('n', 'late') : L[i] >= 3 ? N('r', 'hard') : N('y', L[i] === 2 ? 'mid' : 'easy');
    });
  }
  /* training still ahead within two and a half hours: a short primer is worth offering */
  function primer(list, h, done) { const x = list.filter(x => x.t && hm(x.t) > h && hm(x.t) - h <= 2.5).sort((a, b) => hm(a.t) - hm(b.t))[0]; return x && !done.includes('w') ? { m: 'w', mins: hm(x.t) - h < .5 ? 6 : 10, why: 'before', f: focusOf([x]), next: x } : null; }
  return { build, week, primer, ends, parse, path, moveSecs, staySecs, time, settle, blocked, swaps, neutral, focusOf, load, hm };
})();

/* every shape the body passes through from one posture to the next. Changing the front leg in a lunge goes through hands and knees, as a person would: nobody swaps both legs at once. */
function WAY(from, prev, next, via) {
  const keys = [from], part = [], N = (q, f) => f ? FIG.mirror(q) : q; let last = null;
  via.forEach((n, i) => { const f = i === 0 ? (prev ? prev.f : next.f) : next.f; for (const k of (i && ROUTE[via[i - 1] + '>' + n]) || []) { keys.push(N(THROUGH[k], f)); part.push(i); } keys.push(N(NEUTRAL[n], f)); part.push(i); last = { n, f }; });
  if (last && last.n === 'hk' && last.f !== next.f && next.m && next.m.s && ENGINE.neutral(next.m.id) === 'hk') { const i = via.length - 1; keys.push(N(NEUTRAL.table, next.f), N(NEUTRAL.hk, next.f)); part.push(i, i); }
  keys.push(next.A); part.push(via.length); return { keys: FIG.align(keys), part };
}
